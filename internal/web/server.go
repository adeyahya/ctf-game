// Package web serves the JSON API and the embedded UI.
package web

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"slices"
	"strconv"

	"github.com/adeyahya/blueroom/internal/game"
	"github.com/adeyahya/blueroom/internal/level"
)

type Server struct {
	g      *game.Game
	static fs.FS
}

func New(g *game.Game, static fs.FS) http.Handler {
	s := &Server{g: g, static: static}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/levels", s.listLevels)
	mux.HandleFunc("GET /api/levels/{id}", s.getLevel)
	mux.HandleFunc("POST /api/levels/{id}/start", s.start)
	mux.HandleFunc("POST /api/levels/{id}/verify", s.verify)
	mux.HandleFunc("POST /api/levels/{id}/flag", s.flag)
	mux.HandleFunc("POST /api/levels/{id}/hints/{n}", s.hint)
	mux.HandleFunc("POST /api/levels/{id}/course/{lesson}", s.completeLesson)
	mux.HandleFunc("GET /api/notebook", s.getNotebook)
	mux.HandleFunc("PUT /api/notebook", s.putNotebook)
	mux.HandleFunc("GET /api/terminal/ws", s.terminalWS)
	mux.HandleFunc("POST /api/stop", s.stop)
	mux.Handle("GET /", http.FileServerFS(static))
	return sameOrigin(mux)
}

// sameOrigin rejects cross-site POSTs, so a web page you visit cannot start
// or reset containers on your machine.
func sameOrigin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			http.Error(w, "cross-site request refused", http.StatusForbidden)
			return
		}
		next.ServeHTTP(w, r)
	})
}

type levelSummary struct {
	ID          string                                `json:"id"`
	Title       string                                `json:"title"`
	Book        int                                   `json:"book"`
	Tier        int                                   `json:"tier"`
	Summary     string                                `json:"summary"`
	Case        *level.CaseInfo                       `json:"case,omitempty"`
	Roles       map[level.RoleName]string             `json:"roles"` // role -> status
	Alignments  map[level.RoleName]string             `json:"alignments,omitempty"`
	Points      map[level.RoleName]int                `json:"points"` // role -> max points
	Progress    map[level.RoleName]*game.RoleProgress `json:"progress"`
	CourseTotal int                                   `json:"courseTotal,omitempty"`
	CourseDone  int                                   `json:"courseDone,omitempty"`
}

func reqLang(r *http.Request) string {
	switch r.URL.Query().Get("lang") {
	case "en":
		return "en"
	default:
		return "id"
	}
}

func (s *Server) listLevels(w http.ResponseWriter, r *http.Request) {
	lang := reqLang(r)
	var out []levelSummary
	for _, lv := range s.g.Levels() {
		title, summary, cs := lv.LocalizedMeta(lang)
		roles := map[level.RoleName]string{}
		points := map[level.RoleName]int{}
		alignments := map[level.RoleName]string{}
		for name, role := range lv.Roles {
			roles[name] = role.Status
			points[name] = role.Points
			if p := lv.LocalizedPersona(name, lang); p != nil && p.Alignment != "" {
				alignments[name] = p.Alignment
			}
		}
		var cTotal, cDone int
		if lv.Course != nil {
			cTotal = len(lv.Course.Lessons)
			cDone = len(s.g.LessonsDone(lv.ID))
		}
		out = append(out, levelSummary{
			ID: lv.ID, Title: title, Book: lv.Book, Tier: lv.Tier, Summary: summary,
			Case: cs, Roles: roles, Alignments: alignments, Points: points,
			Progress: s.g.Progress(lv.ID), CourseTotal: cTotal, CourseDone: cDone,
		})
	}
	writeJSON(w, map[string]any{"levels": out, "active": publicInstance(s.g.Active(), nil)})
}

type roleDetail struct {
	Status    string             `json:"status"`
	Points    int                `json:"points"`
	Scored    bool               `json:"scored"`
	Entry     level.Entry        `json:"entry"`
	Persona   *level.Persona     `json:"persona,omitempty"`
	Briefing  string             `json:"briefing"`
	Debrief   string             `json:"debrief,omitempty"` // only once completed
	HintCount int                `json:"hintCount"`
	Hints     []string           `json:"hints"`
	Checks    []checkInfo        `json:"checks,omitempty"`
	Flags     []flagInfo         `json:"flags,omitempty"`
	Progress  *game.RoleProgress `json:"progress,omitempty"`
}

type docView struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Category string `json:"category"`
	Body     string `json:"body"`
}

type checkInfo struct {
	Name string          `json:"name"`
	Kind level.CheckKind `json:"kind"`
}

type flagInfo struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Points      int    `json:"points"`
	Stage       int    `json:"stage,omitempty"`
	Prompt      string `json:"prompt,omitempty"`
	Placeholder string `json:"placeholder,omitempty"`
	Locked      bool   `json:"locked,omitempty"`
	Solved      bool   `json:"solved,omitempty"`
}

type courseView struct {
	Title       string       `json:"title"`
	Summary     string       `json:"summary"`
	Lessons     []lessonView `json:"lessons"`
	LessonsDone []string     `json:"lessonsDone"`
}

type lessonView struct {
	ID      string      `json:"id"`
	Title   string      `json:"title"`
	Minutes int         `json:"minutes"`
	Visual  string      `json:"visual,omitempty"`
	Body    string      `json:"body"`
	Quiz    *level.Quiz `json:"quiz,omitempty"`
}

func (s *Server) getLevel(w http.ResponseWriter, r *http.Request) {
	lang := reqLang(r)
	lv, err := s.g.Level(r.PathValue("id"))
	if err != nil {
		writeErr(w, err)
		return
	}
	title, summary, cs := lv.LocalizedMeta(lang)
	progress := s.g.Progress(lv.ID)
	roles := map[level.RoleName]roleDetail{}
	for name, role := range lv.Roles {
		brief, err := lv.ReadTextLang(role.Briefing, lang)
		if err != nil {
			writeErr(w, err)
			return
		}
		hints, err := s.g.ShownHints(lv.ID, name, lang)
		if err != nil {
			writeErr(w, err)
			return
		}
		var personaCopy *level.Persona
		if p := lv.LocalizedPersona(name, lang); p != nil {
			cp := *p
			cp.Dispatch = slices.Clone(p.Dispatch)
			personaCopy = &cp
		}
		var found []string
		if pr := progress[name]; pr != nil {
			found = pr.FlagsFound
		}
		if role.Scored && personaCopy != nil {
			for _, f := range lv.Flags {
				if slices.Contains(found, f.ID) {
					if msg := f.LocalizedUnlockDispatch(lang); msg != nil {
						personaCopy.Dispatch = append(personaCopy.Dispatch, *msg)
					}
				}
			}
		}
		d := roleDetail{
			Status: role.Status, Points: role.Points, Scored: role.Scored, Entry: role.Entry,
			Persona: personaCopy, Briefing: brief, HintCount: len(role.Hints), Hints: hints, Progress: progress[name],
		}
		if d.Hints == nil {
			d.Hints = []string{}
		}
		if p := progress[name]; p != nil && p.Completed {
			if d.Debrief, err = lv.ReadTextLang(role.Debrief, lang); err != nil {
				writeErr(w, err)
				return
			}
		}
		for _, c := range role.Checks {
			d.Checks = append(d.Checks, checkInfo{c.Name, c.Kind})
		}
		if role.Scored {
			for _, f := range lv.Flags {
				unlocked := game.IsStageUnlocked(lv.Flags, f, found)
				solved := slices.Contains(found, f.ID)
				fi := flagInfo{
					ID:          f.ID,
					Name:        f.LocalizedName(lang),
					Points:      f.Points,
					Stage:       f.Stage,
					Placeholder: f.Placeholder,
					Locked:      !unlocked,
					Solved:      solved,
				}
				if unlocked {
					fi.Prompt = f.LocalizedPrompt(lang)
				}
				d.Flags = append(d.Flags, fi)
			}
		}
		roles[name] = d
	}
	var course *courseView
	if lv.Course != nil {
		cv := &courseView{
			Title:       lv.Course.Title,
			Summary:     lv.Course.Summary,
			LessonsDone: s.g.LessonsDone(lv.ID),
		}
		for _, ls := range lv.Course.Lessons {
			body, err := lv.ReadTextLang(ls.Body, lang)
			if err != nil {
				writeErr(w, err)
				return
			}
			cv.Lessons = append(cv.Lessons, lessonView{
				ID: ls.ID, Title: ls.Title, Minutes: ls.Minutes,
				Visual: ls.Visual, Body: body, Quiz: ls.Quiz,
			})
		}
		course = cv
	}
	var docs []docView
	for _, doc := range lv.Docs {
		body, err := lv.ReadTextLang(doc.Body, lang)
		if err != nil {
			writeErr(w, err)
			return
		}
		docs = append(docs, docView{
			ID: doc.ID, Title: doc.Title, Category: doc.Category, Body: body,
		})
	}
	writeJSON(w, map[string]any{
		"id": lv.ID, "title": title, "book": lv.Book, "tier": lv.Tier, "summary": summary,
		"case": cs, "roles": roles, "course": course, "docs": docs,
		"active": publicInstance(s.g.Active(), lv),
	})
}

// activeView is what the UI may know about a running instance: the player's
// own login, never the flags or hidden passwords.
type activeView struct {
	LevelID   string         `json:"levelId"`
	Role      level.RoleName `json:"role"`
	StartedAt string         `json:"startedAt"`
	SSH       string         `json:"ssh,omitempty"`
	Password  string         `json:"password,omitempty"`
}

func publicInstance(inst *game.Instance, lv *level.Level) *activeView {
	if inst == nil {
		return nil
	}
	v := &activeView{LevelID: inst.LevelID, Role: inst.Role, StartedAt: inst.StartedAt.Format("2006-01-02T15:04:05Z07:00")}
	if lv == nil || lv.ID != inst.LevelID {
		return v
	}
	role := lv.Roles[inst.Role]
	e := role.Entry
	v.SSH = sshCommand(e)
	for _, c := range lv.Credentials {
		if c.ShowTo == inst.Role && c.Service == e.Service && c.User == e.User {
			v.Password = inst.Passwords[c.Service+"/"+c.User]
		}
	}
	return v
}

func sshCommand(e level.Entry) string {
	if e.Jump != nil {
		jump := fmt.Sprintf("%s@%s:%d", e.Jump.User, e.Jump.Host, e.Jump.Port)
		if e.Port == 22 {
			return fmt.Sprintf("ssh -J %s %s@%s", jump, e.User, e.Host)
		}
		return fmt.Sprintf("ssh -J %s -p %d %s@%s", jump, e.Port, e.User, e.Host)
	}
	return "ssh -p " + strconv.Itoa(e.Port) + " " + e.User + "@" + e.Host
}

func (s *Server) start(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Role level.RoleName `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	id := r.PathValue("id")
	inst, err := s.g.Start(r.Context(), id, body.Role)
	if err != nil {
		writeErr(w, err)
		return
	}
	lv, _ := s.g.Level(id)
	writeJSON(w, publicInstance(inst, lv))
}

func (s *Server) verify(w http.ResponseWriter, r *http.Request) {
	v, err := s.g.Verify(r.Context(), r.PathValue("id"))
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, v)
}

func (s *Server) flag(w http.ResponseWriter, r *http.Request) {
	var body struct {
		FlagID string `json:"flagId"`
		Flag   string `json:"flag"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&body); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	res, err := s.g.SubmitFlag(r.PathValue("id"), body.FlagID, body.Flag, reqLang(r))
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, res)
}

func (s *Server) hint(w http.ResponseWriter, r *http.Request) {
	n, err := strconv.Atoi(r.PathValue("n"))
	if err != nil {
		http.Error(w, "bad hint number", http.StatusBadRequest)
		return
	}
	role := level.RoleName(r.URL.Query().Get("role"))
	text, err := s.g.RevealHint(r.PathValue("id"), role, n, reqLang(r))
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, map[string]string{"hint": text})
}

func (s *Server) completeLesson(w http.ResponseWriter, r *http.Request) {
	done, err := s.g.CompleteLesson(r.PathValue("id"), r.PathValue("lesson"))
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, map[string]any{"lessonsDone": done})
}

func (s *Server) getNotebook(w http.ResponseWriter, r *http.Request) {
	role := level.RoleName(r.URL.Query().Get("role"))
	writeJSON(w, s.g.Notebook(role))
}

func (s *Server) putNotebook(w http.ResponseWriter, r *http.Request) {
	role := level.RoleName(r.URL.Query().Get("role"))
	var body game.Notebook
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64*1024)).Decode(&body); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	nb, err := s.g.SaveNotebook(role, body)
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, nb)
}

func (s *Server) stop(w http.ResponseWriter, r *http.Request) {
	if err := s.g.Stop(r.Context()); err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, map[string]bool{"ok": true})
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write json: %v", err)
	}
}

func writeErr(w http.ResponseWriter, err error) {
	status := http.StatusInternalServerError
	switch {
	case errors.Is(err, game.ErrNotFound):
		status = http.StatusNotFound
	case errors.Is(err, game.ErrNoInstance), errors.Is(err, game.ErrWrongRole), errors.Is(err, game.ErrHintLocked):
		status = http.StatusConflict
	}
	if status == http.StatusInternalServerError {
		log.Printf("error: %v", err)
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
}
