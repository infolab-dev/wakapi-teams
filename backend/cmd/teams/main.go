package main

import (
	"context"
	"errors"
	"github.com/infolab-dev/wakapi-teams/backend/db"
	"github.com/infolab-dev/wakapi-teams/backend/internal/config"
	"github.com/infolab-dev/wakapi-teams/backend/internal/httpapi"
	"github.com/infolab-dev/wakapi-teams/backend/internal/jobs"
	"github.com/infolab-dev/wakapi-teams/backend/internal/telemetry"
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
	if len(os.Args) > 1 {
		dsn, err := config.DatabaseURL()
		if err != nil {
			return err
		}
		pool, err := pgxpool.New(ctx, dsn)
		if err != nil {
			return config.ErrDatabase
		}
		defer pool.Close()
		switch os.Args[1] {
		case "migrate":
			if db.Migrate(ctx, pool) != nil {
				return errors.New("database migration failed")
			}
			slog.Info("migrations applied", "version", version)
		case "worker":
			if jobs.Run(ctx, pool) != nil {
				return errors.New("worker failed")
			}
		default:
			return errors.New("unknown command")
		}
		return nil
	}
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	db, err := pgxpool.New(ctx, cfg.Database)
	if err != nil {
		return config.ErrDatabase
	}
	defer db.Close()
	src, err := pgxpool.New(ctx, cfg.Source)
	if err != nil {
		return config.ErrDatabase
	}
	defer src.Close()
	if os.Getenv("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT") != "" {
		shutdown, err := telemetry.Setup(ctx, version)
		if err != nil {
			return err
		}
		defer shutdown()
	}
	return httpapi.Serve(ctx, cfg, db, src, version)
}
