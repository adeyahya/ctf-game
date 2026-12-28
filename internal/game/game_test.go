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
