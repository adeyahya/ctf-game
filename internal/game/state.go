package game

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"time"

	"github.com/adeyahya/blueroom/internal/level"
)

// The data model is Room -> Player -> Instance from day one, even though solo
// play only ever has one room and one player. Multiplayer adds rows, not a
// redesign. See ROADMAP.md.

// Room groups players who share or race the same levels.
type Room struct {
	ID      string   `json:"id"`
	Players []string `json:"players"`
}

// Player is a person at the keyboard.
type Player struct {
	ID       string                    `json:"id"`
	Name     string                    `json:"name"`
	Progress map[string]*LevelProgress `json:"progress"` // by level id
}

// LevelProgress is one player's record for one level, per role and course.
type LevelProgress struct {
	Roles       map[level.RoleName]*RoleProgress `json:"roles"`
	LessonsDone []string                         `json:"lessonsDone,omitempty"`
}

// RoleProgress is what a player has done on one side of a level.
type RoleProgress struct {
	Completed   bool      `json:"completed"`
	CompletedAt time.Time `json:"completedAt,omitempty"`
	Score       int       `json:"score"`
	FlagsFound  []string  `json:"flagsFound"`
	HintsShown  int       `json:"hintsShown"`
}

// Instance is a running copy of a level. Its secrets live only here and in
// the containers, and are replaced on every start or reset.
type Instance struct {
	LevelID   string            `json:"levelId"`
	Role      level.RoleName    `json:"role"`
	RoomID    string            `json:"roomId"`
	PlayerID  string            `json:"playerId"`
	StartedAt time.Time         `json:"startedAt"`
	Passwords map[string]string `json:"passwords"` // "service/user" -> password
	Flags     map[string]string `json:"flags"`     // flag id -> value
}

// State is everything persisted to disk.
type State struct {
	Rooms   map[string]*Room   `json:"rooms"`
	Players map[string]*Player `json:"players"`
	Active  *Instance          `json:"active,omitempty"`
}

const (
	soloRoom   = "solo"
	soloPlayer = "local"
)

func newState() *State {
	return &State{
		Rooms:   map[string]*Room{soloRoom: {ID: soloRoom, Players: []string{soloPlayer}}},
		Players: map[string]*Player{soloPlayer: {ID: soloPlayer, Name: "You", Progress: map[string]*LevelProgress{}}},
	}
}

func loadState(path string) (*State, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return newState(), nil
	}
	if err != nil {
		return nil, err
	}
	st := newState()
	if err := json.Unmarshal(raw, st); err != nil {
		return nil, err
	}
	return st, nil
}

func (st *State) save(path string) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(st, "", "  ")
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func (st *State) levelProgress(playerID, levelID string) *LevelProgress {
	p := st.Players[playerID]
	lp := p.Progress[levelID]
	if lp == nil {
		lp = &LevelProgress{Roles: map[level.RoleName]*RoleProgress{}}
		p.Progress[levelID] = lp
	}
	if lp.Roles == nil {
		lp.Roles = map[level.RoleName]*RoleProgress{}
	}
	return lp
}

func (st *State) roleProgress(playerID, levelID string, role level.RoleName) *RoleProgress {
	lp := st.levelProgress(playerID, levelID)
	rp := lp.Roles[role]
	if rp == nil {
		rp = &RoleProgress{FlagsFound: []string{}}
		lp.Roles[role] = rp
	}
	return rp
}
