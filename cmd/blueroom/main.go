// Command blueroom runs the orchestrator and web UI.
//
//	go run ./cmd/blueroom            # http://127.0.0.1:8080
package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/adeyahya/blueroom/internal/game"
	"github.com/adeyahya/blueroom/internal/level"
	"github.com/adeyahya/blueroom/internal/web"
	"github.com/adeyahya/blueroom/webui"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "listen address (keep it on loopback for solo play)")
	levelsDir := flag.String("levels", "levels", "directory of level folders")
	statePath := flag.String("state", "data/state.json", "where progress is saved")
	flag.Parse()

	if host, _, err := net.SplitHostPort(*addr); err == nil {
		if ip := net.ParseIP(host); ip == nil || !ip.IsLoopback() {
			log.Printf("warning: listening on %s exposes level controls and passwords to your network", *addr)
		}
	}

	levels, err := level.LoadAll(*levelsDir)
	if err != nil {
		log.Fatalf("load levels: %v", err)
	}
	if len(levels) == 0 {
		log.Fatalf("no levels found in %s", *levelsDir)
	}
	g, err := game.New(levels, *statePath)
	if err != nil {
		log.Fatal(err)
	}

	srv := &http.Server{
		Addr:              *addr,
		Handler:           web.New(g, webui.FS()),
		ReadHeaderTimeout: 10 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdown)
	}()

	log.Printf("Blue Room: %d level(s) loaded, open http://%s", len(levels), *addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	log.Print("stopped. Running levels keep running; stop them from the UI or with docker compose down.")
}
