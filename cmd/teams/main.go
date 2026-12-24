package main

import (
	"context"
	"github.com/infolab-dev/wakapi-teams/internal/config"
	"github.com/infolab-dev/wakapi-teams/internal/httpapi"
	"github.com/jackc/pgx/v5/pgxpool"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

var version = "local"

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if len(os.Args) > 1 && os.Args[1] == "health" {
		c := http.Client{Timeout: 3 * time.Second}
		r, e := c.Get("http://127.0.0.1:8080/api/health")
		if e != nil || r.StatusCode != 200 {
			os.Exit(1)
		}
		r.Body.Close()
		return
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()
	if err := run(ctx); err != nil {
		slog.Error("backend stopped", "stage", err.Error())
		os.Exit(1)
	}
}
func run(ctx context.Context) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := pgxpool.New(ctx, cfg.Database)
	if err != nil {
		return httpapi.ErrDB
	}
	defer db.Close()
	src, err := pgxpool.New(ctx, cfg.Source)
	if err != nil {
		return httpapi.ErrDB
	}
	defer src.Close()
	return httpapi.Serve(ctx, cfg, db, src, version)
}
