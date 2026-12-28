.PHONY: run build test check clean-levels

run: build
	./bin/blueroom

build:
	go build -o bin/blueroom ./cmd/blueroom

# Everything that should pass before a commit.
check:
	gofmt -l . | (! grep .) || (echo "run gofmt -w ." && exit 1)
	go vet ./...
	go test ./...
	scripts/check-tokens.sh

test:
	go test ./...

# Remove every Blue Room container and network, even after a crash.
clean-levels:
	docker ps -aq --filter label=com.docker.compose.project | xargs -r docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}} {{.Id}}' \
	  | awk '$$1 ~ /^br-/ {print $$2}' | xargs -r docker rm -f
	docker network ls --format '{{.Name}}' | grep '^br-' | xargs -r docker network rm
