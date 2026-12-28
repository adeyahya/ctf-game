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
