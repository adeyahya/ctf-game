package web

import (
	"testing"

	"github.com/adeyahya/blueroom/internal/level"
)

func TestSSHCommand(t *testing.T) {
	tests := []struct {
		name  string
		entry level.Entry
		want  string
	}{
		{
			name:  "direct",
			entry: level.Entry{Service: "target", Host: "127.0.0.1", Port: 2201, User: "admin"},
			want:  "ssh -p 2201 admin@127.0.0.1",
		},
		{
			name: "jump default port",
			entry: level.Entry{
				Service: "target", Host: "target", Port: 22, User: "admin",
				Jump: &level.Jump{Service: "jump", Host: "127.0.0.1", Port: 2201, User: "jump"},
			},
			want: "ssh -J jump@127.0.0.1:2201 admin@target",
		},
		{
			name: "jump custom port",
			entry: level.Entry{
				Service: "target", Host: "target", Port: 2222, User: "admin",
				Jump: &level.Jump{Service: "jump", Host: "127.0.0.1", Port: 2201, User: "jump"},
			},
			want: "ssh -J jump@127.0.0.1:2201 -p 2222 admin@target",
		},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := sshCommand(tc.entry); got != tc.want {
				t.Errorf("sshCommand() = %q, want %q", got, tc.want)
			}
		})
	}
}
