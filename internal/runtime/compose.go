// Package runtime drives Docker through the docker compose CLI.
//
// Shelling out keeps the orchestrator dependency-free and means every level
// is a plain compose project you can also inspect by hand:
//
//	docker compose -p br-<level> -f levels/<level>/compose.yaml ps
package runtime

import (
	"bytes"
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// Project is one level's compose project.
type Project struct {
	Name string // compose project name, e.g. br-ssh-front-door
	File string // absolute path to compose.yaml
}

// NewProject builds the project for a level directory.
func NewProject(levelID, levelDir, composeFile string) (Project, error) {
	abs, err := filepath.Abs(filepath.Join(levelDir, composeFile))
	if err != nil {
		return Project{}, err
	}
	return Project{Name: "br-" + levelID, File: abs}, nil
}

// Up builds (if needed) and starts the given services. Optional env entries
// are passed to docker compose for variable substitution in compose.yaml.
func (p Project) Up(ctx context.Context, services []string, env map[string]string) error {
	args := append([]string{"up", "-d", "--build", "--wait"}, services...)
	_, err := p.compose(ctx, env, args...)
	return err
}

// Down removes containers, networks and anonymous volumes.
func (p Project) Down(ctx context.Context) error {
	_, err := p.compose(ctx, nil, "down", "--volumes", "--remove-orphans", "--timeout", "2")
	return err
}

// ExecResult is the outcome of a command run inside a service.
type ExecResult struct {
	ExitCode int
	Output   string
}

// Exec runs a shell script inside a running service as root. Extra args are
// passed as $1, $2, ... so values never need quoting into the script.
func (p Project) Exec(ctx context.Context, service, script string, args ...string) (ExecResult, error) {
	full := append([]string{"exec", "-T", "-u", "root", service, "sh", "-c", script, "blueroom"}, args...)
	cmd := exec.CommandContext(ctx, "docker", append(p.base(), full...)...)
	var out bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &out
	err := cmd.Run()
	res := ExecResult{Output: strings.TrimSpace(out.String())}
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			res.ExitCode = ee.ExitCode()
			return res, nil
		}
		return res, fmt.Errorf("docker exec %s: %w", service, err)
	}
	return res, nil
}

func (p Project) base() []string {
	return []string{"compose", "-p", p.Name, "-f", p.File}
}

func (p Project) compose(ctx context.Context, env map[string]string, args ...string) (string, error) {
	cmd := exec.CommandContext(ctx, "docker", append(p.base(), args...)...)
	if len(env) > 0 {
		cmd.Env = os.Environ()
		for k, v := range env {
			cmd.Env = append(cmd.Env, k+"="+v)
		}
	}
	var out bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &out
	if err := cmd.Run(); err != nil {
		return out.String(), fmt.Errorf("docker compose %s: %w\n%s", args[0], err, tail(out.String(), 40))
	}
	return out.String(), nil
}

func tail(s string, lines int) string {
	parts := strings.Split(strings.TrimRight(s, "\n"), "\n")
	if len(parts) > lines {
		parts = parts[len(parts)-lines:]
	}
	return strings.Join(parts, "\n")
}
