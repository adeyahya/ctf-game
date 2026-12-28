.PHONY: run build web dev dev-web test check clean-levels

run: build
	./bin/blueroom

web:
	@test -d webui/node_modules || (cd webui && npm install)
	cd webui && npm run build

# Run Go API (:8080) and Vite HMR (:5173) together; Ctrl+C stops both.
dev: build
	@./bin/blueroom & \
	  GO_PID=$$!; \
	  trap 'kill $$GO_PID 2>/dev/null || true' EXIT INT TERM; \
	  cd webui && npm run dev

# Vite hot-reload dev server only (proxies /api to http://127.0.0.1:8080).
dev-web:
	@test -d webui/node_modules || (cd webui && npm install)
	cd webui && npm run dev

build: web
	go build -o bin/blueroom ./cmd/blueroom

# Everything that should pass before a commit.
check: web
	gofmt -l . | (! grep .) || (echo "run gofmt -w ." && exit 1)
	go vet ./...
	go test ./...
	scripts/check-tokens.sh

test: web
	go test ./...

# Remove every Blue Room container and network, even after a crash.
clean-levels:
	docker ps -aq --filter label=com.docker.compose.project | xargs -r docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}} {{.Id}}' \
	  | awk '$$1 ~ /^br-/ {print $$2}' | xargs -r docker rm -f
	docker network ls --format '{{.Name}}' | grep '^br-' | xargs -r docker network rm
