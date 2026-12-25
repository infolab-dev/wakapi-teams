package jobs

import (
	"context"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/riverqueue/river"
	"github.com/riverqueue/river/riverdriver/riverpgxv5"
)

type MaintenanceArgs struct{}

func (MaintenanceArgs) Kind() string { return "teams_maintenance" }

type maintenance struct {
	river.WorkerDefaults[MaintenanceArgs]
	db *pgxpool.Pool
}

func (w *maintenance) Work(ctx context.Context, _ *river.Job[MaintenanceArgs]) error {
	tx, err := w.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	q := store.New(tx)
	for _, run := range []func(context.Context) error{q.CreateEditions, q.RemoveOldEditions, q.RemoveExpiredSessions, q.RemoveExpiredTokens, q.RemoveOldAudit} {
		if err := run(ctx); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}
func Run(ctx context.Context, pool *pgxpool.Pool) error {
	workers := river.NewWorkers()
	river.AddWorker(workers, &maintenance{db: pool})
	client, err := river.NewClient(riverpgxv5.New(pool), &river.Config{
		Workers: workers, Queues: map[string]river.QueueConfig{river.QueueDefault: {MaxWorkers: 1}},
		PeriodicJobs: []*river.PeriodicJob{river.NewPeriodicJob(river.PeriodicInterval(15*time.Minute), func() (river.JobArgs, *river.InsertOpts) { return MaintenanceArgs{}, nil }, &river.PeriodicJobOpts{RunOnStart: true})},
	})
	if err != nil {
		return err
	}
	if err = client.Start(ctx); err != nil {
		return err
	}
	<-ctx.Done()
	shutdown, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	return client.Stop(shutdown)
}
