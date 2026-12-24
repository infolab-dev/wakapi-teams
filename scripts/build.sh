#!/bin/sh
set -eu
npm ci --prefix web --no-audit --no-fund
npm run build --prefix web
npm test --prefix web
npm run test:e2e --prefix web
go test ./...
go vet ./...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -tags nomsgpack -trimpath -ldflags "-s -w -X main.version=$(git rev-parse HEAD)" -o teams ./cmd/teams
