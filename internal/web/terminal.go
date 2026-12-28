package web

import (
	"encoding/json"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os/exec"
	"strings"
	"sync"

	"github.com/creack/pty"
	"github.com/gorilla/websocket"
)

var terminalUpgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	CheckOrigin: func(r *http.Request) bool {
		origin := r.Header.Get("Origin")
		if origin == "" {
			return true
		}
		u, err := url.Parse(origin)
		if err != nil {
			return false
		}
		host := u.Hostname()
		if host == "localhost" {
			return true
		}
		ip := net.ParseIP(host)
		return ip != nil && ip.IsLoopback()
	},
}

type resizeMsg struct {
	Type string `json:"type"`
	Cols uint16 `json:"cols"`
	Rows uint16 `json:"rows"`
}

// terminalWS upgrades to a WebSocket and attaches an interactive PTY running
// `docker compose exec -it` inside the active level's entry container.
func (s *Server) terminalWS(w http.ResponseWriter, r *http.Request) {
	target, err := s.g.ActiveTerminalTarget()
	if err != nil {
		writeErr(w, err)
		return
	}

	conn, err := terminalUpgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("terminal ws upgrade: %v", err)
		return
	}
	defer conn.Close()

	workDir := "/home/" + target.User
	if target.User == "root" {
		workDir = "/root"
	}

	cmd := exec.Command(
		"docker", "compose",
		"-p", target.Project.Name,
		"-f", target.Project.File,
		"exec", "-it",
		"-u", target.User,
		"-w", workDir,
		"-e", "TERM=xterm-256color",
		target.Service,
		"/bin/bash", "-l",
	)

	ptmx, err := pty.StartWithSize(cmd, &pty.Winsize{Cols: 100, Rows: 28})
	if err != nil {
		_ = conn.WriteMessage(websocket.TextMessage, []byte("\r\n[Blue Room] Failed to start terminal: "+err.Error()+"\r\n"))
		return
	}

	var closeOnce sync.Once
	cleanup := func() {
		closeOnce.Do(func() {
			_ = ptmx.Close()
			if cmd.Process != nil {
				_ = cmd.Process.Kill()
			}
		})
	}
	defer func() {
		cleanup()
		_ = cmd.Wait()
	}()

	// Stream PTY output -> WebSocket
	var writeMu sync.Mutex
	done := make(chan struct{})
	go func() {
		defer close(done)
		buf := make([]byte, 4096)
		for {
			n, rerr := ptmx.Read(buf)
			if n > 0 {
				writeMu.Lock()
				werr := conn.WriteMessage(websocket.BinaryMessage, buf[:n])
				writeMu.Unlock()
				if werr != nil {
					return
				}
			}
			if rerr != nil {
				if rerr != io.EOF {
					// Normal when container stops or PTY closes.
				}
				return
			}
		}
	}()

	// Stream WebSocket input -> PTY (plus JSON resize control messages)
	for {
		msgType, data, rerr := conn.ReadMessage()
		if rerr != nil {
			break
		}
		if msgType == websocket.TextMessage && strings.HasPrefix(string(data), `{"type":"resize"`) {
			var rm resizeMsg
			if json.Unmarshal(data, &rm) == nil && rm.Cols > 0 && rm.Rows > 0 {
				_ = pty.Setsize(ptmx, &pty.Winsize{Cols: rm.Cols, Rows: rm.Rows})
				continue
			}
		}
		if _, werr := ptmx.Write(data); werr != nil {
			break
		}
	}

	cleanup()
	<-done
}
