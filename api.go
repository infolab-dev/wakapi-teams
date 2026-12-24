package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"github.com/jackc/pgx/v5"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

//go:embed schema.sql
var schema string

const cookieName = "__Host-teams"

func digest(s string) []byte { d := sha256.Sum256([]byte(s)); return d[:] }
func problem(w http.ResponseWriter, code int) {
	send(w, code, map[string]string{"error": http.StatusText(code)})
}
func (a *app) login(w http.ResponseWriter, r *http.Request) {
	var body struct{ Key string }
	if json.NewDecoder(r.Body).Decode(&body) != nil || len(body.Key) < 8 {
		problem(w, 400)
		return
	}
	req, e := http.NewRequestWithContext(r.Context(), "GET", os.Getenv("WAKAPI_URL")+"/api/compat/wakatime/v1/users/current", nil)
	if e != nil {
		problem(w, 503)
		return
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte(body.Key)))
	client := http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, e := client.Do(req)
	if e != nil {
		problem(w, 502)
		return
	}
	defer res.Body.Close()
	if res.StatusCode >= 500 {
		problem(w, 502)
		return
	}
	var info struct{ Data struct{ ID string } }
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, 65536)).Decode(&info) != nil || info.Data.ID == "" {
		problem(w, 401)
		return
	}
	secret := make([]byte, 32)
	if _, e = rand.Read(secret); e != nil {
		problem(w, 500)
		return
	}
	token := base64.RawURLEncoding.EncodeToString(secret)
	_, e = a.db.Exec(r.Context(), "INSERT INTO sessions VALUES($1,$2,now()+interval '12 hours')", digest(token), info.Data.ID)
	if e != nil {
		problem(w, 503)
		return
	}
	a.db.Exec(r.Context(), "DELETE FROM sessions WHERE expires<=now()")
	setCookie(w, token, 43200)
	send(w, 200, true)
}
func setCookie(w http.ResponseWriter, s string, age int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: s, Path: "/", HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode, MaxAge: age})
}
func (a *app) session(r *http.Request) (string, []byte, error) {
	c, e := r.Cookie(cookieName)
	if e != nil {
		return "", nil, pgx.ErrNoRows
	}
	d := digest(c.Value)
	var user string
	e = a.db.QueryRow(r.Context(), "SELECT username FROM sessions WHERE digest=$1 AND expires>now()", d).Scan(&user)
	return user, d, e
}
func (a *app) api(w http.ResponseWriter, r *http.Request) {
	if r.Method == "POST" {
		if r.Header.Get("Origin") == "" || r.Header.Get("Origin") != os.Getenv("PUBLIC_URL") || r.Header.Get("Content-Type") != "application/json" {
			problem(w, 403)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 8192)
		if r.URL.Path == "/api/login" {
			a.login(w, r)
			return
		}
	} else if r.Method != "GET" {
		problem(w, 405)
		return
	}
	if r.Method == "GET" && r.URL.Path == "/api/v1/report" {
		a.scheduledReport(w, r)
		return
	}
	user, d, e := a.session(r)
	if errors.Is(e, pgx.ErrNoRows) {
		problem(w, 401)
		return
	}
	if e != nil {
		problem(w, 503)
		return
	}
	ctx := r.Context()
	switch r.Method + " " + r.URL.Path {
	case "POST /api/logout":
		_, e = a.db.Exec(ctx, "DELETE FROM sessions WHERE digest=$1", d)
		if e == nil {
			setCookie(w, "", -1)
			send(w, 200, true)
			return
		}
	case "GET /api/git":
		a.gitReport(w, r, user)
		return
	case "GET /api/report":
		a.report(w, r, user)
		return
	case "GET /api/me":
		var teams []byte
		e = a.db.QueryRow(ctx, `SELECT coalesce(json_agg(x ORDER BY id),'[]') FROM
 (SELECT t.id,t.name,t.owner_name AS owner,m.joined,t.organization,m.role,m.projects,m.delegated_at,
 (SELECT json_agg(d ORDER BY name) FROM dashboards d WHERE d.team=t.id AND d.username=$1) AS views,
 CASE WHEN t.owner_name=$1 THEN (SELECT cadence FROM integrations WHERE team=t.id) END AS cadence,
 CASE WHEN t.owner_name=$1 THEN (SELECT expires FROM integrations WHERE team=t.id) END AS expires,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(ed ORDER BY ending DESC) FROM (SELECT ending,days FROM editions WHERE team=t.id ORDER BY ending DESC LIMIT 12) ed) END AS editions,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(p ORDER BY effective DESC) FROM prices p WHERE p.team=t.id) END AS prices,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(a ORDER BY a.id DESC) FROM (SELECT id,actor,action,target,created FROM audit WHERE team=t.id ORDER BY id DESC LIMIT 50) a) END AS history,
 CASE WHEN m.joined IS NOT NULL THEN (SELECT json_agg(json_build_object('user',n.username,'active',n.joined IS NOT NULL,'role',n.role) ORDER BY n.username)
 FROM members n WHERE n.team=t.id AND (n.joined IS NOT NULL OR t.owner_name=$1)) END AS members
 FROM teams t JOIN members m ON t.id=m.team WHERE m.username=$1) x`, user).Scan(&teams)
		if e == nil {
			send(w, 200, map[string]any{"user": user, "teams": json.RawMessage(teams), "admin": user == os.Getenv("OWNER")})
			return
		}
	case "POST /api/integration":
		a.integrate(w, r, user)
		return
	case "POST /api/price":
		a.price(w, r, user)
		return
	case "POST /api/dashboard":
		a.dashboard(w, r, user)
		return
	case "POST /api/team":
		a.change(w, r, user)
		return
	default:
		problem(w, 404)
		return
	}
	problem(w, 503)
}

type change struct {
	Action, Value, Role string
	Team                int
}

func (a *app) change(w http.ResponseWriter, r *http.Request, u string) {
	var c change
	if json.NewDecoder(r.Body).Decode(&c) != nil {
		problem(w, 400)
		return
	}
	c.Value = strings.TrimSpace(c.Value)
	if len(c.Value) > 120 || strings.ContainsAny(c.Value, "\r\n\x00") {
		problem(w, 400)
		return
	}
	q, args := mutation(c, u)
	if q == "" {
		problem(w, 403)
		return
	}
	tx, e := a.db.Begin(r.Context())
	if e != nil {
		problem(w, 503)
		return
	}
	defer tx.Rollback(r.Context())
	n, e := tx.Exec(r.Context(), q, args...)
	if e != nil {
		problem(w, 500)
		return
	}
	if n.RowsAffected() == 0 {
		problem(w, 409)
		return
	}
	if c.Action != "delete" && c.Action != "create" {
		target := c.Value
		if c.Action == "privacy" || c.Action == "accept" || c.Action == "share" || c.Action == "unshare" {
			target = u
		}
		_, e = tx.Exec(r.Context(), "INSERT INTO audit(team,actor,action,target) VALUES($1,$2,$3,$4)", c.Team, u, c.Action, target)
		if e != nil {
			problem(w, 503)
			return
		}
	}
	if tx.Commit(r.Context()) != nil {
		problem(w, 503)
		return
	}
	send(w, 200, true)
}
func mutation(c change, u string) (string, []any) {
	switch c.Action {
	case "create":
		if u == os.Getenv("OWNER") && c.Value != "" {
			return `WITH t AS (INSERT INTO teams(name,owner_name) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id)
 INSERT INTO members(team,username,joined) SELECT id,$2,now() FROM t`, []any{c.Value, u}
		}
	case "org":
		if c.Value != "" {
			return "UPDATE teams SET organization=$3 WHERE id=$1 AND owner_name=$2", []any{c.Team, u, c.Value}
		}
	case "share", "unshare":
		return "UPDATE members SET delegated_at=CASE WHEN $3 THEN now() ELSE NULL END WHERE team=$1 AND username=$2 AND joined IS NOT NULL AND role<>'viewer'", []any{c.Team, u, c.Action == "share"}
	case "privacy":
		if c.Value != "" {
			return "UPDATE members SET projects=$3 WHERE team=$1 AND username=$2 AND joined IS NOT NULL", []any{c.Team, u, c.Value}
		}
	case "invite":
		if c.Role == "" {
			c.Role = "member"
		}
		if c.Role != "member" && c.Role != "lead" && c.Role != "viewer" {
			return "", nil
		}
		if c.Value != "" && c.Value != u {
			return `INSERT INTO members(team,username,role) SELECT id,$3,$4 FROM teams t WHERE id=$1 AND (owner_name=$2 OR ($4='member' AND EXISTS(SELECT 1 FROM members WHERE team=t.id AND username=$2 AND joined IS NOT NULL AND role='lead'))) ON CONFLICT DO NOTHING`, []any{c.Team, u, c.Value, c.Role}
		}
	case "accept":
		if c.Value == "" {
			return "", nil
		}
		return "UPDATE members SET joined=now(),projects=$3 WHERE team=$1 AND username=$2 AND joined IS NULL", []any{c.Team, u, c.Value}
	case "remove":
		return `DELETE FROM members m USING teams t WHERE m.team=t.id AND t.id=$1 AND m.username=$3 AND m.username<>t.owner_name AND ($2=t.owner_name OR m.username=$2)`, []any{c.Team, u, c.Value}
	case "delete":
		return "DELETE FROM teams WHERE id=$1 AND owner_name=$2", []any{c.Team, u}
	}
	return "", nil
}
func (a *app) migrate() error { _, e := a.db.Exec(context.Background(), schema); return e }
