// Package web serves the JSON API and the embedded UI.
package web

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net/http"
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
	Tier        int                                   `json:"tier"`
	Summary     string                                `json:"summary"`
	Roles       map[level.RoleName]string             `json:"roles"`  // role -> status
	Points      map[level.RoleName]int                `json:"points"` // role -> max points
	Progress    map[level.RoleName]*game.RoleProgress `json:"progress"`
	CourseTotal int                                   `json:"courseTotal,omitempty"`
	CourseDone  int                                   `json:"courseDone,omitempty"`
}

func (s *Server) listLevels(w http.ResponseWriter, r *http.Request) {
	var out []levelSummary
	for _, lv := range s.g.Levels() {
		roles := map[level.RoleName]string{}
		points := map[level.RoleName]int{}
		for name, role := range lv.Roles {
			roles[name] = role.Status
			points[name] = role.Points
		}
		var cTotal, cDone int
		if lv.Course != nil {
			cTotal = len(lv.Course.Lessons)
			cDone = len(s.g.LessonsDone(lv.ID))
		}
		out = append(out, levelSummary{
			ID: lv.ID, Title: lv.Title, Tier: lv.Tier, Summary: lv.Summary,
			Roles: roles, Points: points, Progress: s.g.Progress(lv.ID),
			CourseTotal: cTotal, CourseDone: cDone,
		})
	}
	writeJSON(w, map[string]any{"levels": out, "active": publicInstance(s.g.Active(), nil)})
}

type roleDetail struct {
	Status    string             `json:"status"`
	Points    int                `json:"points"`
	Scored    bool               `json:"scored"`
	Entry     level.Entry        `json:"entry"`
	Briefing  string             `json:"briefing"`
	Debrief   string             `json:"debrief,omitempty"` // only once completed
	HintCount int                `json:"hintCount"`
	Hints     []string           `json:"hints"`
	Checks    []checkInfo        `json:"checks,omitempty"`
	Flags     []flagInfo         `json:"flags,omitempty"`
	Progress  *game.RoleProgress `json:"progress,omitempty"`
}

type checkInfo struct {
	Name string          `json:"name"`
	Kind level.CheckKind `json:"kind"`
}

type flagInfo struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Points int    `json:"points"`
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
	lv, err := s.g.Level(r.PathValue("id"))
	if err != nil {
		writeErr(w, err)
		return
	}
	progress := s.g.Progress(lv.ID)
	roles := map[level.RoleName]roleDetail{}
	for name, role := range lv.Roles {
		brief, err := lv.ReadText(role.Briefing)
		if err != nil {
			writeErr(w, err)
			return
		}
		hints, err := s.g.ShownHints(lv.ID, name)
		if err != nil {
			writeErr(w, err)
			return
		}
		d := roleDetail{
			Status: role.Status, Points: role.Points, Scored: role.Scored, Entry: role.Entry,
			Briefing: brief, HintCount: len(role.Hints), Hints: hints, Progress: progress[name],
		}
		if d.Hints == nil {
			d.Hints = []string{}
		}
		if p := progress[name]; p != nil && p.Completed {
			if d.Debrief, err = lv.ReadText(role.Debrief); err != nil {
				writeErr(w, err)
				return
			}
		}
		for _, c := range role.Checks {
			d.Checks = append(d.Checks, checkInfo{c.Name, c.Kind})
		}
		if role.Scored {
			for _, f := range lv.Flags {
				d.Flags = append(d.Flags, flagInfo{f.ID, f.Name, f.Points})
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
			body, err := lv.ReadText(ls.Body)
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
	writeJSON(w, map[string]any{
		"id": lv.ID, "title": lv.Title, "tier": lv.Tier, "summary": lv.Summary,
		"roles": roles, "course": course, "active": publicInstance(s.g.Active(), lv),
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
		Flag string `json:"flag"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&body); err != nil {
		http.Error(w, "bad json", http.StatusBadRequest)
		return
	}
	res, err := s.g.SubmitFlag(r.PathValue("id"), body.Flag)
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
	text, err := s.g.RevealHint(r.PathValue("id"), role, n)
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
