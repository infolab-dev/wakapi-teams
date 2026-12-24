#!/bin/sh
set -eu
npm ci --no-audit --no-fund
npm run build
npm test
npm run test:e2e
go test ./...
go vet ./...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -tags nomsgpack -trimpath -ldflags "-s -w -X main.version=$(git rev-parse HEAD)" -o teams ./cmd/teams
