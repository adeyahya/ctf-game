// Package level loads scenario definitions from the levels directory.
//
// A level is one vulnerable environment that can be played from two sides:
// the defender hardens it, the attacker tries to get in. Each role has its own
// briefing, hints, debrief and win condition.
package level

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"gopkg.in/yaml.v3"
)

// RoleName is "defender" or "attacker".
type RoleName string

const (
	Defender RoleName = "defender"
	Attacker RoleName = "attacker"
)

// Level is the parsed level.yaml plus the folder it came from.
type Level struct {
	ID      string `yaml:"id" json:"id"`
	Title   string `yaml:"title" json:"title"`
	Tier    int    `yaml:"tier" json:"tier"`
	Summary string `yaml:"summary" json:"summary"`
	Compose string `yaml:"compose" json:"-"`

	// Credentials are set to fresh random passwords every time an instance
	// starts, so nothing about a running level can be memorised in advance.
	Credentials []Credential `yaml:"credentials" json:"-"`

	// Flags are written into the containers with fresh random values on start.
	// Both roles get the same flags; only the attacker scores them.
	Flags []Flag `yaml:"flags" json:"-"`

	Roles map[RoleName]*Role `yaml:"roles" json:"roles"`

	// Course is an optional pre-play primer teaching the concepts behind this
	// level before the player starts a container.
	Course *Course `yaml:"course,omitempty" json:"-"`

	Dir string `yaml:"-" json:"-"`
}

// Course is an optional set of interactive lessons for a level.
type Course struct {
	Title   string   `yaml:"title" json:"title"`
	Summary string   `yaml:"summary" json:"summary"`
	Lessons []Lesson `yaml:"lessons" json:"lessons"`
}

// Lesson is one bite-sized step in a level's optional course.
type Lesson struct {
	ID      string `yaml:"id" json:"id"`
	Title   string `yaml:"title" json:"title"`
	Minutes int    `yaml:"minutes" json:"minutes"`
	Visual  string `yaml:"visual,omitempty" json:"visual,omitempty"`
	Body    string `yaml:"body" json:"-"`
	Quiz    *Quiz  `yaml:"quiz,omitempty" json:"quiz,omitempty"`
}

// Quiz is a quick self-check at the end of a lesson.
type Quiz struct {
	Question string   `yaml:"question" json:"question"`
	Options  []string `yaml:"options" json:"options"`
	Answer   int      `yaml:"answer" json:"answer"`
	Explain  string   `yaml:"explain" json:"explain"`
}

// Credential is an account whose password is randomised per instance.
type Credential struct {
	Service string `yaml:"service"`
	User    string `yaml:"user"`
	// Show tells the UI to display this password to the player of the given
	// role. Empty means the password is never shown.
	ShowTo RoleName `yaml:"show_to"`
	// PasswordFrom optionally selects the per-instance password from a source
	// instead of random hex, e.g. "wordlist:wordlists/common.txt".
	PasswordFrom string `yaml:"password_from,omitempty"`
}

// Flag is a secret placed in a container for the attacker to capture.
type Flag struct {
	ID      string `yaml:"id" json:"id"`
	Name    string `yaml:"name" json:"name"`
	Points  int    `yaml:"points" json:"points"`
	Service string `yaml:"service" json:"-"`
	Path    string `yaml:"path" json:"-"`
	Owner   string `yaml:"owner" json:"-"`
	Mode    string `yaml:"mode" json:"-"`
}

// Role is one side of a level.
type Role struct {
	// Status is "ready" or "draft". A draft role can be started but its win
	// path is not finished yet; the UI says so.
	Status   string   `yaml:"status" json:"status"`
	Briefing string   `yaml:"briefing" json:"-"`
	Debrief  string   `yaml:"debrief" json:"-"`
	Hints    []string `yaml:"hints" json:"-"`
	Points   int      `yaml:"points" json:"points"`

	// Services lists the compose services this role needs running.
	Services []string `yaml:"services" json:"-"`

	// Entry is where the player connects.
	Entry Entry `yaml:"entry" json:"entry"`

	// Checks decide whether a defender has won. Every check must pass.
	Checks []Check `yaml:"checks" json:"-"`

	// Scored is true when the role wins by capturing flags.
	Scored bool `yaml:"scored" json:"scored"`
}

// Jump describes an SSH bastion host exposed on loopback that forwards into
// the internal lab network via `ssh -J`.
type Jump struct {
	Service string `yaml:"service" json:"service"`
	Host    string `yaml:"host" json:"host"`
	Port    int    `yaml:"port" json:"port"`
	User    string `yaml:"user" json:"user"`
}

// Entry is the SSH endpoint a role starts from.
type Entry struct {
	Service string `yaml:"service" json:"service"`
	Host    string `yaml:"host" json:"host"`
	Port    int    `yaml:"port" json:"port"`
	User    string `yaml:"user" json:"user"`
	Jump    *Jump  `yaml:"jump,omitempty" json:"jump,omitempty"`
}

// CheckKind separates "is it secure" from "does it still work".
type CheckKind string

const (
	Security CheckKind = "security"
	Service  CheckKind = "service"
)

// Check is a shell snippet run inside a service. Exit code 0 means pass.
type Check struct {
	ID      string    `yaml:"id"`
	Name    string    `yaml:"name"`
	Kind    CheckKind `yaml:"kind"`
	Service string    `yaml:"service"`
	Run     string    `yaml:"run"`
	// Fail is shown to the player when the check does not pass. It should
	// describe the symptom, not the fix.
	Fail string `yaml:"fail"`
}

// LoadAll reads every levels/*/level.yaml under root, sorted by tier then id.
func LoadAll(root string) ([]*Level, error) {
	matches, err := filepath.Glob(filepath.Join(root, "*", "level.yaml"))
	if err != nil {
		return nil, err
	}
	var levels []*Level
	seen := map[string]bool{}
	for _, path := range matches {
		lv, err := Load(path)
		if err != nil {
			return nil, err
		}
		if seen[lv.ID] {
			return nil, fmt.Errorf("%s: duplicate level id %q", path, lv.ID)
		}
		seen[lv.ID] = true
		levels = append(levels, lv)
	}
	sort.Slice(levels, func(i, j int) bool {
		if levels[i].Tier != levels[j].Tier {
			return levels[i].Tier < levels[j].Tier
		}
		return levels[i].ID < levels[j].ID
	})
	return levels, nil
}

// Load reads and validates one level.yaml.
func Load(path string) (*Level, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var lv Level
	if err := yaml.Unmarshal(raw, &lv); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	lv.Dir = filepath.Dir(path)
	if lv.Compose == "" {
		lv.Compose = "compose.yaml"
	}
	if err := lv.validate(); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	return &lv, nil
}

func (lv *Level) validate() error {
	if lv.ID == "" || lv.Title == "" {
		return fmt.Errorf("id and title are required")
	}
	if len(lv.Roles) == 0 {
		return fmt.Errorf("at least one role is required")
	}
	for name, r := range lv.Roles {
		if name != Defender && name != Attacker {
			return fmt.Errorf("unknown role %q", name)
		}
		if r.Entry.Jump != nil {
			if r.Entry.Jump.Service == "" || r.Entry.Jump.Port == 0 {
				return fmt.Errorf("role %s: jump entry needs service and port", name)
			}
			if r.Entry.Jump.Host == "" {
				r.Entry.Jump.Host = "127.0.0.1"
			}
			if r.Entry.Jump.User == "" {
				r.Entry.Jump.User = "jump"
			}
			if r.Entry.Service == "" || r.Entry.User == "" {
				return fmt.Errorf("role %s: entry needs service and user", name)
			}
			if r.Entry.Host == "" {
				r.Entry.Host = r.Entry.Service
			}
			if r.Entry.Port == 0 {
				r.Entry.Port = 22
			}
		} else {
			if r.Entry.Service == "" || r.Entry.Port == 0 || r.Entry.User == "" {
				return fmt.Errorf("role %s: entry needs service, port and user", name)
			}
			if r.Entry.Host == "" {
				r.Entry.Host = "127.0.0.1"
			}
		}
		if r.Status == "" {
			r.Status = "ready"
		}
		if !r.Scored && len(r.Checks) == 0 {
			return fmt.Errorf("role %s: needs checks or scored: true", name)
		}
		for _, c := range r.Checks {
			if c.Kind != Security && c.Kind != Service {
				return fmt.Errorf("role %s: check %s: kind must be security or service", name, c.ID)
			}
		}
	}
	for _, c := range lv.Credentials {
		if c.Service == "" || c.User == "" {
			return fmt.Errorf("credential needs service and user")
		}
		if c.PasswordFrom != "" {
			if _, err := lv.LoadWordlist(c.PasswordFrom); err != nil {
				return fmt.Errorf("credential %s/%s: %w", c.Service, c.User, err)
			}
		}
	}
	for _, f := range lv.Flags {
		if f.Service == "" || f.Path == "" {
			return fmt.Errorf("flag %s: service and path are required", f.ID)
		}
	}
	if lv.Course != nil {
		if lv.Course.Title == "" || len(lv.Course.Lessons) == 0 {
			return fmt.Errorf("course requires title and at least one lesson")
		}
		seenLesson := map[string]bool{}
		for _, ls := range lv.Course.Lessons {
			if ls.ID == "" || ls.Title == "" || ls.Body == "" {
				return fmt.Errorf("course lesson requires id, title and body")
			}
			if seenLesson[ls.ID] {
				return fmt.Errorf("duplicate course lesson id %q", ls.ID)
			}
			seenLesson[ls.ID] = true
			if ls.Quiz != nil {
				if ls.Quiz.Question == "" || len(ls.Quiz.Options) < 2 || ls.Quiz.Answer < 0 || ls.Quiz.Answer >= len(ls.Quiz.Options) {
					return fmt.Errorf("course lesson %s: invalid quiz", ls.ID)
				}
			}
		}
	}
	return nil
}

// LoadWordlist parses a password_from spec of the form "wordlist:<relpath>" and
// returns its non-empty, non-comment lines.
func (lv *Level) LoadWordlist(spec string) ([]string, error) {
	const prefix = "wordlist:"
	if !strings.HasPrefix(spec, prefix) {
		return nil, fmt.Errorf("unsupported password_from %q (expected wordlist:<path>)", spec)
	}
	rel := strings.TrimSpace(strings.TrimPrefix(spec, prefix))
	if rel == "" || filepath.IsAbs(rel) {
		return nil, fmt.Errorf("invalid wordlist path %q", rel)
	}
	full := filepath.Join(lv.Dir, rel)
	if check, err := filepath.Rel(lv.Dir, full); err != nil || strings.HasPrefix(check, "..") {
		return nil, fmt.Errorf("wordlist path %q escapes level directory", rel)
	}
	raw, err := os.ReadFile(full)
	if err != nil {
		return nil, fmt.Errorf("read wordlist %s: %w", rel, err)
	}
	var words []string
	for _, line := range strings.Split(string(raw), "\n") {
		w := strings.TrimSpace(line)
		if w == "" || strings.HasPrefix(w, "#") {
			continue
		}
		words = append(words, w)
	}
	if len(words) == 0 {
		return nil, fmt.Errorf("wordlist %s has no entries", rel)
	}
	return words, nil
}

// ReadText returns a markdown file that belongs to the level.
func (lv *Level) ReadText(name string) (string, error) {
	if name == "" {
		return "", nil
	}
	b, err := os.ReadFile(filepath.Join(lv.Dir, name))
	return string(b), err
}
