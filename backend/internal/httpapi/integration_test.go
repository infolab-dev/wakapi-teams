package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	migrations "github.com/infolab-dev/wakapi-teams/backend/db"
	"github.com/infolab-dev/wakapi-teams/backend/internal/analytics"
	"github.com/infolab-dev/wakapi-teams/backend/internal/config"
	"github.com/infolab-dev/wakapi-teams/backend/internal/jobs"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestIsolation(t *testing.T) {
	dsn := os.Getenv("TEAMS_TEST_DSN")
	if dsn == "" {
		t.Skip("run sh scripts/check-db.sh")
	}
	ctx := context.Background()
	db, e := pgxpool.New(ctx, dsn)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	if db.Config().ConnConfig.Database != "teams_qa" {
		t.Fatal("expected isolated database")
	}
	a := app{db: db, source: db, cfg: config.Config{Owner: "one"}}
	if e = migrations.Migrate(ctx, db); e != nil {
		t.Fatal(e)
	}
	if e = migrations.Migrate(ctx, db); e != nil {
		t.Fatal(e)
	}
	workerCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- jobs.Run(workerCtx, db) }()
	for {
		var complete bool
		if err := db.QueryRow(ctx, "SELECT EXISTS(SELECT FROM river_job WHERE kind='teams_maintenance' AND state='completed')").Scan(&complete); err != nil {
			t.Fatal(err)
		}
		if complete {
			break
		}
		select {
		case err := <-done:
			t.Fatalf("worker exited before completion: %v", err)
		case <-time.After(100 * time.Millisecond):
		}
	}
	cancel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	_, e = db.Exec(ctx, `
 SET TIME ZONE 'UTC';
 CREATE SCHEMA teams_stats;
 CREATE TABLE teams_stats.events AS
 SELECT i AS id,'member'::text AS user_id,(now() at time zone 'UTC')-interval '1 second'*i AS time,
 CASE WHEN i%2=0 THEN 'visible' ELSE 'hidden' END AS project,
 'IDE' AS editor,'Go' AS language,'coding' AS category,'model' AS ai_model,
 1 AS ai_input_tokens,0 AS ai_output_tokens,0 AS ai_cached_input_tokens,0 AS ai_line_changes,1 AS human_line_changes
 FROM generate_series(1,10000) i;
 INSERT INTO teams(name,owner_name) VALUES('alpha','one'),('beta','two');
 INSERT INTO members(team,username,role,joined,projects)
 VALUES(1,'one','member',now(),'*'),(2,'two','member',now(),'*'),
 (1,'pending','lead',null,'*'),(1,'viewer','viewer',now(),'*'),
 (1,'member','member',now()-interval '2 hours','visible');
 `)
	if e != nil {
		t.Fatal(e)
	}
	a.cfg.GitSources = `[{"id":"demo","team":1,"provider":"gitlab","repo":"demo/api","instance":"https://lab.invalid","token":"not-for-browser"}]`
	for _, tc := range []struct {
		actor, path string
		code        int
		visible     bool
	}{
		{"one", "team=1&list=1", 200, true},
		{"viewer", "team=1&list=1", 403, false},
		{"two", "team=2&list=1", 200, false},
		{"one", "team=2&list=1", 403, false},
		{"two", "team=2&source=demo&days=7", 404, false},
	} {
		rec := httptest.NewRecorder()
		a.gitReport(rec, httptest.NewRequest("GET", "/api/git?"+tc.path, nil), tc.actor)
		if rec.Code != tc.code || strings.Contains(rec.Body.String(), "not-for-browser") || strings.Contains(rec.Body.String(), "demo/api") != tc.visible {
			t.Fatal("bad repository access", tc)
		}
	}
	report := func(actor string, id int) (int, []analytics.Activity) {
		r := httptest.NewRequest("GET", fmt.Sprintf("/api/report?days=7&team=%d", id), nil)
		w := httptest.NewRecorder()
		a.report(w, r, actor)
		var x struct{ Rows []analytics.Activity }
		if w.Code == 200 {
			if e := json.Unmarshal(w.Body.Bytes(), &x); e != nil {
				t.Error(e)
			}
		}
		return w.Code, x.Rows
	}
	for _, user := range []string{"two", "pending", "stranger"} {
		if code, _ := report(user, 1); code != 403 {
			t.Fatalf("%s %d", user, code)
		}
	}
	if code, rows := report("viewer", 1); code != 200 || len(rows) != 0 {
		t.Fatal("unexpected delegated data", code)
	}
	for _, u := range []string{"member", "one"} {
		code, rows := report(u, 1)
		if code != 200 || len(rows) == 0 {
			t.Fatal("report", code)
		}
		var n int64
		for _, x := range rows {
			if x.Project != "visible" || x.User != "member" {
				t.Fatal("privacy")
			}
			n += x.Events
		}
		if n < 3599 || n > 3602 {
			t.Fatal("consent date", n)
		}
	}
	_, e = db.Exec(ctx, "UPDATE members SET delegated_at=now()-interval '1 hour' WHERE username='member'")
	if e != nil {
		t.Fatal(e)
	}
	code, rows := report("viewer", 1)
	var n int64
	for _, x := range rows {
		n += x.Events
	}
	if code != 200 || n < 1799 || n > 1801 {
		t.Fatal("delegated window", code, n)
	}
	for _, body := range []string{`{"action":"delete","team":1}`, `{"action":"invite","team":1,"value":"stranger","role":"lead"}`, `{"action":"remove","team":1,"value":"one"}`} {
		w := httptest.NewRecorder()
		a.change(w, httptest.NewRequest("POST", "/", strings.NewReader(body)), "member")
		if w.Code != 409 {
			t.Fatal("unauthorized mutation", w.Code)
		}
	}
	before := time.Now()
	var wg sync.WaitGroup
	for i := 0; i < 10; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := 0; j < 5; j++ {
				if c, _ := report("one", 1); c != 200 {
					t.Error(c)
				}
			}
		}()
	}
	wg.Wait()
	t.Log("50 queries over 10000 events", time.Since(before))
	_, e = db.Exec(ctx, "DELETE FROM members WHERE username='member'")
	if e != nil {
		t.Fatal(e)
	}
	if code, rows := report("one", 1); code != 200 || len(rows) != 0 {
		t.Fatal("revocation")
	}
}
