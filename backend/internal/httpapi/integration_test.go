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
 INSERT INTO teams_stats.events
 SELECT 20000+i, user_id, now() at time zone 'UTC', 'own', 'IDE', 'Go', 'coding', 'model', 0,0,0,0,1
 FROM generate_series(1,20) i CROSS JOIN (VALUES ('one'),('two'),('lead')) AS people(user_id);
 INSERT INTO teams(name,owner_name) VALUES('alpha','one'),('beta','two');
 INSERT INTO members(team,username,role,joined,projects)
 VALUES(1,'one','lead',now(),'*'),(2,'two','lead',now(),'*'),
 (1,'pending','lead',null,'*'),(1,'lead','lead',now(),'*'),
 (1,'member','member',now()-interval '2 hours','visible');
 `)
	if e != nil {
		t.Fatal(e)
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
	code, rows := report("member", 1)
	if code != 200 || len(rows) == 0 {
		t.Fatal("member report", code)
	}
	var n int64
	for _, x := range rows {
		if x.Project != "visible" || x.User != "member" {
			t.Fatal("member saw another person or project")
		}
		n += x.Events
	}
	if n < 3599 || n > 3602 {
		t.Fatal("member window", n)
	}
	code, rows = report("lead", 1)
	seen := map[string]bool{}
	for _, x := range rows {
		seen[x.User] = true
	}
	if code != 200 || !seen["member"] || !seen["one"] || seen["two"] {
		t.Fatal("lead scope", code, seen)
	}
	for _, x := range rows {
		if x.User == "member" && x.Project == "hidden" {
			t.Fatal("lead saw a hidden project")
		}
	}
	if code, rows = report("one", 2); code != 200 || len(rows) == 0 {
		t.Fatal("admin cross-team", code)
	}
	code, rows = report("one", 0)
	for _, x := range rows {
		if x.User != "one" {
			t.Fatal("admin personal report leaked", x.User)
		}
	}
	if code != 200 || len(rows) == 0 {
		t.Fatal("admin personal report", code)
	}
	overview := func(actor string) (int, []analytics.Activity) {
		r := httptest.NewRequest("GET", "/api/report?days=7&team=0&scope=all", nil)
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
	if code, _ = overview("member"); code != 403 {
		t.Fatal("member installation report", code)
	}
	code, rows = overview("one")
	seen = map[string]bool{}
	hidden := false
	for _, x := range rows {
		seen[x.User] = true
		if x.User == "member" && x.Project == "hidden" {
			hidden = true
		}
	}
	if code != 200 || !seen["member"] || !seen["one"] || !seen["two"] || !seen["lead"] || !hidden {
		t.Fatal("admin overview", code, seen, hidden)
	}
	w := httptest.NewRecorder()
	a.listDevelopers(w, httptest.NewRequest("GET", "/", nil), "member")
	if w.Code != 403 {
		t.Fatal("member listed developers", w.Code)
	}
	w = httptest.NewRecorder()
	a.listDevelopers(w, httptest.NewRequest("GET", "/", nil), "one")
	var developers []analytics.Developer
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &developers) != nil {
		t.Fatal("admin developers", w.Code)
	}
	found := map[string]bool{}
	for _, item := range developers {
		found[item.Username] = true
	}
	if !found["member"] || !found["one"] || !found["two"] || !found["lead"] {
		t.Fatal("developer list", found)
	}
	w = httptest.NewRecorder()
	a.avatar(w, httptest.NewRequest("GET", "/?user=member", nil), "member")
	if w.Code != 403 {
		t.Fatal("member avatar", w.Code)
	}
	w = httptest.NewRecorder()
	a.changeAdmin(w, httptest.NewRequest("POST", "/", strings.NewReader(`{"action":"grant","username":"lead"}`)), "one")
	if w.Code != 200 {
		t.Fatal("grant admin", w.Code)
	}
	if !a.isAdmin(ctx, "lead") {
		t.Fatal("granted admin missing")
	}
	if code, rows = overview("lead"); code != 200 || len(rows) == 0 {
		t.Fatal("granted admin overview", code)
	}
	w = httptest.NewRecorder()
	a.listAdmins(w, httptest.NewRequest("GET", "/", nil), "member")
	if w.Code != 403 {
		t.Fatal("member listed admins", w.Code)
	}
	code, rows = report("member", 0)
	for _, x := range rows {
		if x.User != "member" {
			t.Fatal("personal report leaked", x.User)
		}
	}
	if code != 200 || len(rows) == 0 {
		t.Fatal("personal report", code)
	}
	code, rows = report("one", 1)
	hidden = false
	for _, x := range rows {
		if x.User == "member" && x.Project == "hidden" {
			hidden = true
		}
	}
	if code != 200 || !hidden {
		t.Fatal("admin team projects", code, hidden)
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
				if c, _ := report("lead", 1); c != 200 {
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
	code, rows = report("lead", 1)
	for _, x := range rows {
		if x.User == "member" {
			t.Fatal("revocation")
		}
	}
	if code != 200 || len(rows) == 0 {
		t.Fatal("lead remains", code)
	}
}
