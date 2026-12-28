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
