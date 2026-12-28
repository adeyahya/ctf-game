package game

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/adeyahya/blueroom/internal/level"
)

func TestPasswordForWordlistAndRandom(t *testing.T) {
	dir := t.TempDir()
	wlPath := filepath.Join(dir, "common.txt")
	want := []string{"alpha", "beta", "gamma", "delta"}
	if err := os.WriteFile(wlPath, []byte("alpha\nbeta\ngamma\ndelta\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	lv := &level.Level{Dir: dir}

	seen := map[string]bool{}
	for range 30 {
		pw, err := passwordFor(lv, level.Credential{
			Service:      "target",
			User:         "deploy",
			PasswordFrom: "wordlist:common.txt",
		})
		if err != nil {
			t.Fatalf("passwordFor wordlist: %v", err)
		}
		if !slices.Contains(want, pw) {
			t.Fatalf("password %q not in wordlist %v", pw, want)
		}
		seen[pw] = true
	}
	if len(seen) < 2 {
		t.Errorf("expected random selection across wordlist, only saw %v", seen)
	}

	hexPw, err := passwordFor(lv, level.Credential{Service: "target", User: "admin"})
	if err != nil {
		t.Fatalf("passwordFor random: %v", err)
	}
	if len(hexPw) != 18 {
		t.Errorf("got hex password len %d, want 18", len(hexPw))
	}
}

func TestCompleteLessonPersists(t *testing.T) {
	statePath := filepath.Join(t.TempDir(), "state.json")
	lv := &level.Level{
		ID:    "front-door",
		Title: "The Front Door",
		Course: &level.Course{
			Title: "Primer",
			Lessons: []level.Lesson{
				{ID: "l1", Title: "Lesson 1", Body: "a.md"},
				{ID: "l2", Title: "Lesson 2", Body: "b.md"},
			},
		},
	}
	g, err := New([]*level.Level{lv}, statePath)
	if err != nil {
		t.Fatal(err)
	}
	done, err := g.CompleteLesson("front-door", "l1")
	if err != nil {
		t.Fatalf("CompleteLesson: %v", err)
	}
	if len(done) != 1 || done[0] != "l1" {
		t.Fatalf("got %v, want [l1]", done)
	}
	// Idempotent duplicate completion
	done, err = g.CompleteLesson("front-door", "l1")
	if err != nil || len(done) != 1 {
		t.Fatalf("duplicate CompleteLesson got %v, err=%v", done, err)
	}
	if _, err := g.CompleteLesson("front-door", "missing"); err != ErrNotFound {
		t.Fatalf("want ErrNotFound for unknown lesson, got %v", err)
	}
	// Reload from disk
	g2, err := New([]*level.Level{lv}, statePath)
	if err != nil {
		t.Fatal(err)
	}
	if got := g2.LessonsDone("front-door"); len(got) != 1 || got[0] != "l1" {
		t.Fatalf("reloaded LessonsDone = %v, want [l1]", got)
	}
}

func TestNotebookPersistsPerSide(t *testing.T) {
	statePath := filepath.Join(t.TempDir(), "state.json")
	g, err := New(nil, statePath)
	if err != nil {
		t.Fatal(err)
	}
	saved, err := g.SaveNotebook(level.Attacker, Notebook{
		Content: "Suspect alias: Nyx",
		Clues:   []Clue{{ID: "c1", Label: "Incident", Value: "INC-4092", Chapter: "Ch. 1"}},
	})
	if err != nil {
		t.Fatalf("SaveNotebook: %v", err)
	}
	if saved.Content != "Suspect alias: Nyx" || len(saved.Clues) != 1 {
		t.Fatalf("unexpected saved notebook: %+v", saved)
	}
	// Defender notebook stays independent.
	if def := g.Notebook(level.Defender); def.Content != "" || len(def.Clues) != 0 {
		t.Fatalf("expected empty defender notebook, got %+v", def)
	}
	// Reload from disk.
	g2, err := New(nil, statePath)
	if err != nil {
		t.Fatal(err)
	}
	got := g2.Notebook(level.Attacker)
	if got.Content != "Suspect alias: Nyx" || len(got.Clues) != 1 || got.Clues[0].Value != "INC-4092" {
		t.Fatalf("reloaded notebook = %+v", got)
	}
}

func TestMultiStageEvidenceAndRating(t *testing.T) {
	statePath := filepath.Join(t.TempDir(), "state.json")
	lv := &level.Level{
		ID:    "case-x",
		Title: "Case X",
		Flags: []level.Flag{
			{
				ID:              "s1",
				Name:            "Stage 1",
				NameID:          "Tahap 1",
				Points:          100,
				Stage:           1,
				CaseInsensitive: true,
				Service:         "target",
				AnswerCmd:       "echo INC-7721",
				UnlockDispatchID: &level.DispatchMessage{
					From: "Chief", Channel: "#ops", Time: "02:30", Text: "Stage 2 terbuka!",
				},
			},
			{
				ID:        "s2",
				Name:      "Stage 2",
				Points:    150,
				Stage:     2,
				Service:   "target",
				AnswerCmd: "echo 48200",
			},
		},
		Roles: map[level.RoleName]*level.Role{
			level.Attacker: {Scored: true, Points: 250},
		},
	}
	g, err := New([]*level.Level{lv}, statePath)
	if err != nil {
		t.Fatal(err)
	}
	g.state.Active = &Instance{
		LevelID:  "case-x",
		Role:     level.Attacker,
		RoomID:   soloRoom,
		PlayerID: soloPlayer,
		Flags:    map[string]string{"s1": "INC-7721", "s2": "48200"},
	}

	// Submitting Stage 2 before Stage 1 must fail and increment WrongAttempts.
	res, err := g.SubmitFlag("case-x", "s2", "48200", "id")
	if err != nil || res.Correct || res.WrongAttempts != 1 {
		t.Fatalf("expected locked stage 2 rejection with 1 wrong attempt, got %+v err=%v", res, err)
	}

	// Stage 1 case-insensitive match succeeds and returns localized unlock dispatch.
	res, err = g.SubmitFlag("case-x", "s1", "  inc-7721 ", "id")
	if err != nil || !res.Correct || res.FlagName != "Tahap 1" || res.UnlockDispatch == nil || res.Completed {
		t.Fatalf("expected stage 1 pass with unlock dispatch, got %+v err=%v", res, err)
	}

	// Now Stage 2 is unlocked and completes the level.
	res, err = g.SubmitFlag("case-x", "s2", "48200", "id")
	if err != nil || !res.Correct || !res.Completed {
		t.Fatalf("expected stage 2 completion, got %+v err=%v", res, err)
	}
}
