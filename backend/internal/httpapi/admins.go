package httpapi

import (
	"net/http"
	"strings"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
)

func (a *app) listAdmins(w http.ResponseWriter, r *http.Request, user string) {
	if !a.isAdmin(r.Context(), user) {
		problem(w, 403)
		return
	}
	extra, err := store.New(a.db).ListAdmins(r.Context())
	if err != nil {
		problem(w, 503)
		return
	}
	list := []map[string]any{{"username": a.cfg.Owner, "owner": true}}
	for _, name := range extra {
		if name != a.cfg.Owner {
			list = append(list, map[string]any{"username": name, "owner": false})
		}
	}
	send(w, 200, list)
}

func (a *app) changeAdmin(w http.ResponseWriter, r *http.Request, user string) {
	if !a.isAdmin(r.Context(), user) {
		problem(w, 403)
		return
	}
	var body struct {
		Action   string `json:"action"`
		Username string `json:"username"`
	}
	if decode(r, &body) != nil {
		problem(w, 400)
		return
	}
	name := strings.TrimSpace(body.Username)
	if name == "" || len(name) > 255 || strings.ContainsAny(name, "\r\n\x00") {
		problem(w, 400)
		return
	}
	q := store.New(a.db)
	switch body.Action {
	case "grant":
		if name == a.cfg.Owner {
			send(w, 200, true)
			return
		}
		if _, err := q.GrantAdmin(r.Context(), store.GrantAdminParams{Username: name, GrantedBy: user}); err != nil {
			problem(w, 503)
			return
		}
	case "revoke":
		if name == a.cfg.Owner {
			problem(w, 409)
			return
		}
		if _, err := q.RevokeAdmin(r.Context(), name); err != nil {
			problem(w, 503)
			return
		}
	default:
		problem(w, 400)
		return
	}
	send(w, 200, true)
}
