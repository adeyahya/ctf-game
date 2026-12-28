package level

import (
	"os"
	"path/filepath"
	"testing"
)

// Every shipped level must load, and every file it names must exist.
func TestShippedLevelsLoad(t *testing.T) {
	levels, err := LoadAll(filepath.Join("..", "..", "levels"))
	if err != nil {
		t.Fatal(err)
	}
	if len(levels) == 0 {
		t.Fatal("no levels found")
	}
	for _, lv := range levels {
		if _, err := os.Stat(filepath.Join(lv.Dir, lv.Compose)); err != nil {
			t.Errorf("%s: compose file: %v", lv.ID, err)
		}
		for name, r := range lv.Roles {
			files := append([]string{r.Briefing, r.Debrief}, r.Hints...)
			for _, f := range files {
				if f == "" {
					t.Errorf("%s/%s: empty text file reference", lv.ID, name)
					continue
				}
				if _, err := lv.ReadText(f); err != nil {
					t.Errorf("%s/%s: %v", lv.ID, name, err)
				}
			}
		}
		if lv.Course != nil {
			for _, ls := range lv.Course.Lessons {
				if _, err := lv.ReadText(ls.Body); err != nil {
					t.Errorf("%s/course/%s: %v", lv.ID, ls.ID, err)
				}
			}
		}
		for _, doc := range lv.Docs {
			if _, err := lv.ReadText(doc.Body); err != nil {
				t.Errorf("%s/docs/%s: %v", lv.ID, doc.ID, err)
			}
		}
	}
}

func TestValidateRejectsRoleWithoutWinCondition(t *testing.T) {
	lv := &Level{ID: "x", Title: "x", Roles: map[RoleName]*Role{
		Defender: {Entry: Entry{Service: "s", Port: 1, User: "u"}},
	}}
	if err := lv.validate(); err == nil {
		t.Fatal("want error for a role with no checks and no flags")
	}
}

func TestValidateJumpDefaults(t *testing.T) {
	lv := &Level{
		ID:    "x",
		Title: "x",
		Roles: map[RoleName]*Role{
			Defender: {
				Entry: Entry{
					Service: "target",
					User:    "admin",
					Jump:    &Jump{Service: "jump", Port: 2201},
				},
				Checks: []Check{{ID: "c1", Name: "c1", Kind: Security, Service: "target", Run: "true"}},
			},
		},
	}
	if err := lv.validate(); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	e := lv.Roles[Defender].Entry
	if e.Host != "target" || e.Port != 22 {
		t.Errorf("got entry host=%q port=%d, want target:22", e.Host, e.Port)
	}
	if e.Jump.Host != "127.0.0.1" || e.Jump.User != "jump" {
		t.Errorf("got jump host=%q user=%q, want 127.0.0.1 / jump", e.Jump.Host, e.Jump.User)
	}
}

func TestLoadWordlist(t *testing.T) {
	dir := t.TempDir()
	wlDir := filepath.Join(dir, "wordlists")
	if err := os.MkdirAll(wlDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(wlDir, "common.txt"), []byte("# comment\n\nalpha\n  beta \r\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	lv := &Level{Dir: dir}

	words, err := lv.LoadWordlist("wordlist:wordlists/common.txt")
	if err != nil {
		t.Fatalf("LoadWordlist failed: %v", err)
	}
	if len(words) != 2 || words[0] != "alpha" || words[1] != "beta" {
		t.Fatalf("got %v, want [alpha beta]", words)
	}

	for _, bad := range []string{"file:wordlists/common.txt", "wordlist:../etc/passwd", "wordlist:/etc/passwd", "wordlist:missing.txt"} {
		if _, err := lv.LoadWordlist(bad); err == nil {
			t.Errorf("want error for %q", bad)
		}
	}
}
