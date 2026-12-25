package httpapi

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
	"github.com/infolab-dev/wakapi-teams/backend/internal/teams"
	"github.com/jackc/pgx/v5"
)

const cookieName = "__Host-teams"

func digest(s string) []byte { d := sha256.Sum256([]byte(s)); return d[:] }
func problem(w http.ResponseWriter, code int) {
	send(w, code, map[string]string{"error": http.StatusText(code)})
}
func (a *app) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Key string `json:"key"`
	}
	if decode(r, &body) != nil || len(body.Key) < 8 {
		problem(w, 400)
		return
	}
	req, e := http.NewRequestWithContext(r.Context(), "GET", a.cfg.Wakapi+"/api/compat/wakatime/v1/users/current", nil)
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
	var info struct {
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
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
	e = store.New(a.db).CreateSession(r.Context(), store.CreateSessionParams{Digest: digest(token), Username: info.Data.ID})
	if e != nil {
		problem(w, 503)
		return
	}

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
	user, e := store.New(a.db).SessionUser(r.Context(), d)
	return user, d, e
}
func (a *app) me(w http.ResponseWriter, r *http.Request, user string) {
	teamsJSON, e := store.New(a.db).ProfileTeams(r.Context(), user)
	if e == nil {
		send(w, 200, map[string]any{"user": user, "teams": json.RawMessage(teamsJSON), "admin": user == a.cfg.Owner})
		return
	}
	problem(w, 503)
}

func (a *app) change(w http.ResponseWriter, r *http.Request, u string) {
	var c teams.Change
	if decode(r, &c) != nil || c.Team < 0 || c.Team > 2147483647 {
		problem(w, 400)
		return
	}
	c.Value = strings.TrimSpace(c.Value)
	if len(c.Value) > 120 || strings.ContainsAny(c.Value, "\r\n\x00") {
		problem(w, 400)
		return
	}
	switch err := teams.Apply(r.Context(), a.db, a.cfg.Owner, u, c); {
	case err == nil:
		send(w, 200, true)
	case errors.Is(err, teams.ErrDenied):
		problem(w, 403)
	case errors.Is(err, teams.ErrConflict):
		problem(w, 409)
	case errors.Is(err, teams.ErrWrite):
		problem(w, 500)
	default:
		problem(w, 503)
	}
}
