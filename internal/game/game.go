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
	for _, f := range lv.Flags {
		if !running[f.Service] {
			continue
		}
		val := "BR{" + token(16) + "}"
		owner, mode := f.Owner, f.Mode
		if owner == "" {
			owner = "root:root"
		}
		if mode == "" {
			mode = "600"
		}
		res, err := proj.Exec(ctx, f.Service,
			`printf '%s\n' "$1" > "$2" && chown "$3" "$2" && chmod "$4" "$2"`,
			val, f.Path, owner, mode)
		if err != nil {
			return err
		}
		if res.ExitCode != 0 {
			return fmt.Errorf("place flag %s: %s", f.ID, res.Output)
		}
		inst.Flags[f.ID] = val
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

// FlagResult is the answer to a flag submission.
type FlagResult struct {
	Correct   bool   `json:"correct"`
	FlagID    string `json:"flagId,omitempty"`
	FlagName  string `json:"flagName,omitempty"`
	Points    int    `json:"points,omitempty"`
	Duplicate bool   `json:"duplicate,omitempty"`
	Completed bool   `json:"completed"`
}

// SubmitFlag scores an attacker's captured flag.
func (g *Game) SubmitFlag(levelID, value string) (*FlagResult, error) {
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
		want, ok := inst.Flags[f.ID]
		if !ok || subtle.ConstantTimeCompare([]byte(want), []byte(value)) != 1 {
			continue
		}
		res := &FlagResult{Correct: true, FlagID: f.ID, FlagName: f.Name, Points: f.Points}
		if slices.Contains(rp.FlagsFound, f.ID) {
			res.Duplicate = true
		} else {
			rp.FlagsFound = append(rp.FlagsFound, f.ID)
			rp.Score += f.Points
		}
		if len(rp.FlagsFound) == len(lv.Flags) && !rp.Completed {
			rp.Completed = true
			rp.CompletedAt = time.Now()
		}
		res.Completed = rp.Completed
		return res, g.state.save(g.statePath)
	}
	return &FlagResult{Correct: false, Completed: rp.Completed}, nil
}

// RevealHint marks hint n (0-based) as shown and returns it. Hints unlock in
// order, so asking for hint 2 before hint 1 is refused.
func (g *Game) RevealHint(levelID string, role level.RoleName, n int) (string, error) {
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
	return lv.ReadText(r.Hints[n])
}

// ShownHints returns the hints this role has already opened.
func (g *Game) ShownHints(levelID string, role level.RoleName) ([]string, error) {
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
		t, err := lv.ReadText(r.Hints[i])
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
