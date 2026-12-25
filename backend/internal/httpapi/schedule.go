package httpapi

import (
	"crypto/rand"
	"encoding/base64"
	"net/http"
	"strconv"
	"strings"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
)

func (a *app) integrate(w http.ResponseWriter, r *http.Request, u string) {
	var d struct {
		Team   int    `json:"team"`
		Days   int    `json:"days"`
		Action string `json:"action"`
	}
	if decode(r, &d) != nil {
		problem(w, 400)
		return
	}
	q := store.New(a.db)
	admin := a.isAdmin(r.Context(), u)
	var n int64
	var e error
	token := ""
	switch d.Action {
	case "issue":
		secret := make([]byte, 32)
		if _, err := rand.Read(secret); err != nil {
			problem(w, 503)
			return
		}
		token = base64.RawURLEncoding.EncodeToString(secret)
		n, e = q.IssueToken(r.Context(), store.IssueTokenParams{ID: int32(d.Team), Username: u, Admin: admin, Digest: digest(token)})
	case "revoke":
		n, e = q.RevokeToken(r.Context(), store.RevokeTokenParams{ID: int32(d.Team), Username: u, Admin: admin})
	case "schedule":
		if d.Days != 0 && d.Days != 1 && d.Days != 7 {
			problem(w, 400)
			return
		}
		n, e = q.SetCadence(r.Context(), store.SetCadenceParams{ID: int32(d.Team), Username: u, Admin: admin, Cadence: int32(d.Days)})
	default:
		problem(w, 400)
		return
	}
	if e != nil {
		problem(w, 503)
		return
	}
	if n == 0 {
		problem(w, 403)
		return
	}
	if d.Action == "schedule" && store.New(a.db).CreateEditions(r.Context()) != nil {
		problem(w, 503)
		return
	}
	send(w, 200, map[string]string{"token": token})
}
func (a *app) scheduledReport(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.URL.Query().Get("team"))
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || id < 1 || id > 2147483647 || len(token) != 43 {
		problem(w, 401)
		return
	}
	owner, e := store.New(a.db).IntegrationOwner(r.Context(), store.IntegrationOwnerParams{Team: int32(id), Digest: digest(token)})
	if e != nil {
		problem(w, 401)
		return
	}
	a.report(w, r, owner)
}
