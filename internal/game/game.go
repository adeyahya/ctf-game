// Package game holds the rules: starting levels, checking defenders,
// scoring attackers, and remembering progress.
package game

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/adeyahya/blueroom/internal/level"
	"github.com/adeyahya/blueroom/internal/runtime"
)

var (
	ErrNotFound   = errors.New("not found")
	ErrNoInstance = errors.New("this level is not running")
	ErrWrongRole  = errors.New("that action belongs to the other role")
	ErrHintLocked = errors.New("open the earlier hints first")
)

// Game is safe for concurrent use. Docker work happens under the lock, so
// only one start/verify/reset runs at a time; that is fine for solo play.
type Game struct {
	mu        sync.Mutex
	levels    []*level.Level
	byID      map[string]*level.Level
	statePath string
	state     *State
}

func New(levels []*level.Level, statePath string) (*Game, error) {
	st, err := loadState(statePath)
	if err != nil {
		return nil, fmt.Errorf("load state: %w", err)
	}
	g := &Game{levels: levels, byID: map[string]*level.Level{}, statePath: statePath, state: st}
	for _, lv := range levels {
		g.byID[lv.ID] = lv
	}
	return g, nil
}

func (g *Game) Levels() []*level.Level { return g.levels }

func (g *Game) Level(id string) (*level.Level, error) {
	lv, ok := g.byID[id]
	if !ok {
		return nil, ErrNotFound
	}
	return lv, nil
}

// Progress returns the solo player's record for a level.
func (g *Game) Progress(levelID string) map[level.RoleName]*RoleProgress {
	g.mu.Lock()
	defer g.mu.Unlock()
	lp := g.state.Players[soloPlayer].Progress[levelID]
	if lp == nil {
		return map[level.RoleName]*RoleProgress{}
	}
	return lp.Roles
}

// LessonsDone returns the completed course lesson IDs for a level.
func (g *Game) LessonsDone(levelID string) []string {
	g.mu.Lock()
	defer g.mu.Unlock()
	lp := g.state.Players[soloPlayer].Progress[levelID]
	if lp == nil || len(lp.LessonsDone) == 0 {
		return []string{}
	}
	return slices.Clone(lp.LessonsDone)
}

// CompleteLesson marks an optional course lesson as completed.
func (g *Game) CompleteLesson(levelID, lessonID string) ([]string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	lv, ok := g.byID[levelID]
	if !ok || lv.Course == nil {
		return nil, ErrNotFound
	}
	found := false
	for _, ls := range lv.Course.Lessons {
		if ls.ID == lessonID {
			found = true
			break
		}
	}
	if !found {
		return nil, ErrNotFound
	}
	lp := g.state.levelProgress(soloPlayer, levelID)
	if !slices.Contains(lp.LessonsDone, lessonID) {
		lp.LessonsDone = append(lp.LessonsDone, lessonID)
		if err := g.state.save(g.statePath); err != nil {
			return nil, err
		}
	}
	return slices.Clone(lp.LessonsDone), nil
}

// Active returns the running instance, if any.
func (g *Game) Active() *Instance {
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.state.Active
}

// TerminalTarget describes the container and account for an embedded web PTY.
type TerminalTarget struct {
	Project runtime.Project
	Service string
	User    string
	LevelID string
	Role    level.RoleName
}

// ActiveTerminalTarget returns the compose project, service, and user for the
// currently running instance so the embedded web terminal can attach to it.
func (g *Game) ActiveTerminalTarget() (TerminalTarget, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	inst := g.state.Active
	if inst == nil {
		return TerminalTarget{}, ErrNoInstance
	}
	lv, ok := g.byID[inst.LevelID]
	if !ok {
		return TerminalTarget{}, ErrNotFound
	}
	r, ok := lv.Roles[inst.Role]
	if !ok {
		return TerminalTarget{}, ErrNotFound
	}
	proj, err := runtime.NewProject(lv.ID, lv.Dir, lv.Compose)
	if err != nil {
		return TerminalTarget{}, err
	}
	return TerminalTarget{
		Project: proj,
		Service: r.Entry.Service,
		User:    r.Entry.User,
		LevelID: lv.ID,
		Role:    inst.Role,
	}, nil
}

// Notebook returns the solo player's saved notes and clues for a side.
func (g *Game) Notebook(role level.RoleName) Notebook {
	g.mu.Lock()
	defer g.mu.Unlock()
	if role != level.Defender && role != level.Attacker {
		role = level.Attacker
	}
	nb := g.state.notebook(soloPlayer, role)
	return Notebook{Content: nb.Content, Clues: slices.Clone(nb.Clues)}
}

// SaveNotebook persists manual notes and pinned clues for a side.
func (g *Game) SaveNotebook(role level.RoleName, in Notebook) (Notebook, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if role != level.Defender && role != level.Attacker {
		return Notebook{}, ErrNotFound
	}
	if in.Clues == nil {
		in.Clues = []Clue{}
	}
	nb := g.state.notebook(soloPlayer, role)
	nb.Content = in.Content
	nb.Clues = slices.Clone(in.Clues)
	if err := g.state.save(g.statePath); err != nil {
		return Notebook{}, err
	}
	return Notebook{Content: nb.Content, Clues: slices.Clone(nb.Clues)}, nil
}

// Start tears down whatever is running and starts a fresh instance of the
// level for the given role, with new passwords and flags.
func (g *Game) Start(ctx context.Context, levelID string, role level.RoleName) (*Instance, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	lv, ok := g.byID[levelID]
	if !ok {
		return nil, ErrNotFound
	}
	r, ok := lv.Roles[role]
	if !ok {
		return nil, fmt.Errorf("level %s has no %s role", levelID, role)
	}

	// MVP: one instance at a time, because levels publish fixed host ports.
	if a := g.state.Active; a != nil {
		if err := g.stopLocked(ctx, a); err != nil {
			return nil, err
		}
	}

	proj, err := runtime.NewProject(lv.ID, lv.Dir, lv.Compose)
	if err != nil {
		return nil, err
	}
	_ = proj.Down(ctx) // clear leftovers from a crash
	var env map[string]string
	if r.Entry.Jump != nil {
		env = map[string]string{
			"BR_JUMP_PERMIT_OPEN": fmt.Sprintf("%s:%d", r.Entry.Host, r.Entry.Port),
		}
	}
	if err := proj.Up(ctx, r.Services, env); err != nil {
		return nil, err
	}

	inst := &Instance{
		LevelID: lv.ID, Role: role, RoomID: soloRoom, PlayerID: soloPlayer,
		StartedAt: time.Now(), Passwords: map[string]string{}, Flags: map[string]string{},
	}
	if err := provision(ctx, proj, lv, r, inst); err != nil {
		_ = proj.Down(ctx)
		return nil, err
	}

	g.state.Active = inst
	return inst, g.state.save(g.statePath)
}

func provision(ctx context.Context, proj runtime.Project, lv *level.Level, r *level.Role, inst *Instance) error {
	running := map[string]bool{}
	for _, s := range r.Services {
		running[s] = true
	}
	for _, c := range lv.Credentials {
		if !running[c.Service] {
			continue
		}
		pw, err := passwordFor(lv, c)
		if err != nil {
			return fmt.Errorf("choose password for %s on %s: %w", c.User, c.Service, err)
		}
		res, err := proj.Exec(ctx, c.Service, `printf '%s:%s\n' "$1" "$2" | chpasswd`, c.User, pw)
		if err != nil {
			return err
		}
		if res.ExitCode != 0 {
			return fmt.Errorf("set password for %s on %s: %s", c.User, c.Service, res.Output)
		}
		inst.Passwords[c.Service+"/"+c.User] = pw
	}
	for _, s := range lv.Setup {
		if !running[s.Service] {
			continue
		}
		res, err := proj.Exec(ctx, s.Service, s.Run)
		if err != nil {
			return fmt.Errorf("setup on %s: %w", s.Service, err)
		}
		if res.ExitCode != 0 {
			return fmt.Errorf("setup on %s failed: %s", s.Service, res.Output)
		}
	}
	answerServices := map[string]bool{}
	for _, f := range lv.Flags {
		if !running[f.Service] {
			continue
		}
		if f.AnswerCmd != "" {
			res, err := proj.Exec(ctx, f.Service, f.AnswerCmd)
			if err != nil {
				return fmt.Errorf("evaluate answer for %s: %w", f.ID, err)
			}
			if res.ExitCode != 0 {
				return fmt.Errorf("evaluate answer for %s failed: %s", f.ID, res.Output)
			}
			val := strings.TrimSpace(res.Output)
			if val == "" {
				return fmt.Errorf("evaluate answer for %s returned empty value", f.ID)
			}
			inst.Flags[f.ID] = val
			answerServices[f.Service] = true
			continue
		}
		val := "BR{" + token(16) + "}"
		var res runtime.ExecResult
		var err error
		if f.Place != "" {
			res, err = proj.Exec(ctx, f.Service, f.Place, val)
		} else {
			owner, mode := f.Owner, f.Mode
			if owner == "" {
				owner = "root:root"
			}
			if mode == "" {
				mode = "600"
			}
			res, err = proj.Exec(ctx, f.Service,
				`printf '%s\n' "$1" > "$2" && chown "$3" "$2" && chmod "$4" "$2"`,
				val, f.Path, owner, mode)
		}
		if err != nil {
			return err
		}
		if res.ExitCode != 0 {
			return fmt.Errorf("place flag %s: %s", f.ID, res.Output)
		}
		inst.Flags[f.ID] = val
	}
	for svc := range answerServices {
		_, _ = proj.Exec(ctx, svc, `rm -rf /run/blueroom`)
	}
	return nil
}

// Stop removes the running instance.
func (g *Game) Stop(ctx context.Context) error {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.state.Active == nil {
		return nil
	}
	return g.stopLocked(ctx, g.state.Active)
}

func (g *Game) stopLocked(ctx context.Context, inst *Instance) error {
	lv, ok := g.byID[inst.LevelID]
	if ok {
		proj, err := runtime.NewProject(lv.ID, lv.Dir, lv.Compose)
		if err != nil {
			return err
		}
		if err := proj.Down(ctx); err != nil {
			return err
		}
	}
	g.state.Active = nil
	return g.state.save(g.statePath)
}

// CheckResult is one line of a defender verification.
type CheckResult struct {
	ID     string          `json:"id"`
	Name   string          `json:"name"`
	Kind   level.CheckKind `json:"kind"`
	Passed bool            `json:"passed"`
	Detail string          `json:"detail,omitempty"`
}

// Verdict is the full defender verification.
type Verdict struct {
	Passed  bool          `json:"passed"`
	Results []CheckResult `json:"results"`
}

// Verify runs every check of the active defender instance.
func (g *Game) Verify(ctx context.Context, levelID string) (*Verdict, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	inst, lv, r, err := g.activeFor(levelID)
	if err != nil {
		return nil, err
	}
	if len(r.Checks) == 0 {
		return nil, ErrWrongRole
	}
	proj, err := runtime.NewProject(lv.ID, lv.Dir, lv.Compose)
	if err != nil {
		return nil, err
	}

	v := &Verdict{Passed: true}
	for _, c := range r.Checks {
		cctx, cancel := context.WithTimeout(ctx, 20*time.Second)
		res, err := proj.Exec(cctx, c.Service, c.Run)
		cancel()
		cr := CheckResult{ID: c.ID, Name: c.Name, Kind: c.Kind, Passed: err == nil && res.ExitCode == 0}
		if !cr.Passed {
			cr.Detail = c.Fail
			if err != nil {
				cr.Detail = "Could not reach the " + c.Service + " container. Is it still running? Try Reset."
			}
			v.Passed = false
		}
		v.Results = append(v.Results, cr)
	}

	if v.Passed {
		rp := g.state.roleProgress(inst.PlayerID, lv.ID, inst.Role)
		if !rp.Completed {
			rp.Completed = true
			rp.CompletedAt = time.Now()
			rp.Score = r.Points
		}
		if err := g.state.save(g.statePath); err != nil {
			return nil, err
		}
	}
	return v, nil
}

// FlagResult is the answer to a flag or forensic evidence submission.
type FlagResult struct {
	Correct        bool                   `json:"correct"`
	FlagID         string                 `json:"flagId,omitempty"`
	FlagName       string                 `json:"flagName,omitempty"`
	Points         int                    `json:"points,omitempty"`
	Duplicate      bool                   `json:"duplicate,omitempty"`
	Completed      bool                   `json:"completed"`
	WrongAttempts  int                    `json:"wrongAttempts,omitempty"`
	UnlockDispatch *level.DispatchMessage `json:"unlockDispatch,omitempty"`
}

// IsStageUnlocked reports whether a flag's stage prerequisites have been solved.
func IsStageUnlocked(flags []level.Flag, target level.Flag, found []string) bool {
	if target.Stage <= 1 {
		return true
	}
	for _, other := range flags {
		if other.Stage > 0 && other.Stage < target.Stage && !slices.Contains(found, other.ID) {
			return false
		}
	}
	return true
}

func matchesFlagValue(f level.Flag, want, got string) bool {
	w := strings.TrimSpace(want)
	g := strings.TrimSpace(got)
	if f.CaseInsensitive {
		w = strings.ToLower(w)
		g = strings.ToLower(g)
	}
	return subtle.ConstantTimeCompare([]byte(w), []byte(g)) == 1
}

// SubmitFlag scores an attacker's captured flag or forensic evidence answer.
// flagID may be empty to match any currently unlocked flag.
func (g *Game) SubmitFlag(levelID, flagID, value, lang string) (*FlagResult, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	inst, lv, r, err := g.activeFor(levelID)
	if err != nil {
		return nil, err
	}
	if !r.Scored {
		return nil, ErrWrongRole
	}
	value = strings.TrimSpace(value)
	rp := g.state.roleProgress(inst.PlayerID, lv.ID, inst.Role)

	for _, f := range lv.Flags {
		if flagID != "" && f.ID != flagID {
			continue
		}
		if !IsStageUnlocked(lv.Flags, f, rp.FlagsFound) {
			continue
		}
		want, ok := inst.Flags[f.ID]
		if !ok || !matchesFlagValue(f, want, value) {
			continue
		}
		res := &FlagResult{
			Correct:  true,
			FlagID:   f.ID,
			FlagName: f.LocalizedName(lang),
			Points:   f.Points,
		}
		if slices.Contains(rp.FlagsFound, f.ID) {
			res.Duplicate = true
		} else {
			rp.FlagsFound = append(rp.FlagsFound, f.ID)
			rp.Score += f.Points
			res.UnlockDispatch = f.LocalizedUnlockDispatch(lang)
		}
		if len(rp.FlagsFound) == len(lv.Flags) && !rp.Completed {
			rp.Completed = true
			rp.CompletedAt = time.Now()
		}
		res.Completed = rp.Completed
		res.WrongAttempts = rp.WrongAttempts
		return res, g.state.save(g.statePath)
	}
	rp.WrongAttempts++
	_ = g.state.save(g.statePath)
	return &FlagResult{Correct: false, Completed: rp.Completed, WrongAttempts: rp.WrongAttempts}, nil
}

// RevealHint marks hint n (0-based) as shown and returns it. Hints unlock in
// order, so asking for hint 2 before hint 1 is refused.
func (g *Game) RevealHint(levelID string, role level.RoleName, n int, lang string) (string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	lv, ok := g.byID[levelID]
	if !ok {
		return "", ErrNotFound
	}
	r, ok := lv.Roles[role]
	if !ok || n < 0 || n >= len(r.Hints) {
		return "", ErrNotFound
	}
	rp := g.state.roleProgress(soloPlayer, levelID, role)
	if n > rp.HintsShown {
		return "", ErrHintLocked
	}
	if n == rp.HintsShown {
		rp.HintsShown++
		if err := g.state.save(g.statePath); err != nil {
			return "", err
		}
	}
	return lv.ReadTextLang(r.Hints[n], lang)
}

// ShownHints returns the hints this role has already opened.
func (g *Game) ShownHints(levelID string, role level.RoleName, lang string) ([]string, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	lv, ok := g.byID[levelID]
	if !ok {
		return nil, ErrNotFound
	}
	r, ok := lv.Roles[role]
	if !ok {
		return nil, ErrNotFound
	}
	rp := g.state.roleProgress(soloPlayer, levelID, role)
	var out []string
	for i := 0; i < rp.HintsShown && i < len(r.Hints); i++ {
		t, err := lv.ReadTextLang(r.Hints[i], lang)
		if err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, nil
}

func (g *Game) activeFor(levelID string) (*Instance, *level.Level, *level.Role, error) {
	inst := g.state.Active
	if inst == nil || inst.LevelID != levelID {
		return nil, nil, nil, ErrNoInstance
	}
	lv := g.byID[levelID]
	return inst, lv, lv.Roles[inst.Role], nil
}

// passwordFor chooses a fresh per-instance password for a credential: either a
// random entry from its configured wordlist, or random hex by default.
func passwordFor(lv *level.Level, c level.Credential) (string, error) {
	if c.PasswordFrom == "" {
		return token(9), nil
	}
	words, err := lv.LoadWordlist(c.PasswordFrom)
	if err != nil {
		return "", err
	}
	n, err := rand.Int(rand.Reader, big.NewInt(int64(len(words))))
	if err != nil {
		return "", err
	}
	return words[n.Int64()], nil
}

// token returns n random bytes as lowercase hex.
func token(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}
