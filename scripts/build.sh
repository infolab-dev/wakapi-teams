#!/bin/sh
set -eu
npm ci --prefix frontend --no-audit --no-fund
npm run build --prefix frontend
npm test --prefix frontend
npm run test:e2e --prefix frontend
go test ./...
go vet ./...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -tags nomsgpack -trimpath -ldflags "-s -w -X main.version=$(git rev-parse HEAD)" -o teams ./backend/cmd/teams
