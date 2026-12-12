#!/bin/bash
# Launch the local kitchen from Finder. Docker keeps the database between runs.
set -eu
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo "Install Docker Desktop and open it once before starting myChef."
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Waiting for Docker Desktop..."
  open -g -a Docker
  for attempt in {1..60}; do
    if docker info >/dev/null 2>&1; then break; fi
    sleep 2
  done
  if ! docker info >/dev/null 2>&1; then
    echo "Docker Desktop is unavailable. Open it, check for startup prompts and try again."
    exit 1
  fi
fi

endpoint="${DOCKER_HOST:-$(docker context inspect "$(docker context show)" --format '{{.Endpoints.docker.Host}}')}"
case "$endpoint" in
  unix://*) ;;
  *) echo "Select a local Docker Desktop context to run myChef on this Mac."; exit 1 ;;
esac

echo "Starting myChef. The first build downloads Node and MySQL."
docker compose -f compose.yaml up -d --wait --wait-timeout 180
port="$(docker compose -f compose.yaml port web 4000)"
if [[ ! "$port" =~ ^127\.0\.0\.1:[0-9]+$ ]]; then
  echo "myChef expected a local web address. Check the Compose port settings."
  exit 1
fi
echo "Open http://$port/"
echo "To stop the app and keep your kitchen, run docker compose down from this folder."
if [[ "${1:-}" != "--no-open" ]]; then
  open "http://$port/"
fi
