package httpapi

import (
	"github.com/infolab-dev/wakapi-teams/internal/store"

	"crypto/rand"
	"encoding/base64"

	"net/http"
	"strconv"
	"strings"
)

func (a *app) integrate(w http.ResponseWriter, r *http.Request, u string) {
	var d struct {
		Team, Days int
		Action     string
	}
	if decode(r, &d) != nil {
		problem(w, 400)
		return
	}
	var sql, token string
	args := []any{d.Team, u}
	switch d.Action {
	case "issue":
		secret := make([]byte, 32)
		if _, e := rand.Read(secret); e != nil {
			problem(w, 503)
			return
		}
		token = base64.RawURLEncoding.EncodeToString(secret)
		sql = `INSERT INTO integrations(team,digest,expires) SELECT id,$3,now()+interval '30 days' FROM teams WHERE id=$1 AND owner_name=$2
 ON CONFLICT(team) DO UPDATE SET digest=excluded.digest,expires=excluded.expires`
		args = append(args, digest(token))
	case "revoke":
		sql = "UPDATE integrations SET digest=null,expires=null FROM teams WHERE id=$1 AND team=id AND owner_name=$2"
	case "schedule":
		if d.Days != 0 && d.Days != 1 && d.Days != 7 {
			problem(w, 400)
			return
		}
		sql = `INSERT INTO integrations(team,cadence) SELECT id,$3 FROM teams WHERE id=$1 AND owner_name=$2 ON CONFLICT(team) DO UPDATE SET cadence=excluded.cadence`
		args = append(args, d.Days)
	default:
		problem(w, 400)
		return
	}
	n, e := a.db.Exec(r.Context(), sql, args...)
	if e != nil {
		problem(w, 503)
		return
	}
	if n.RowsAffected() == 0 {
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
	owner, e := store.New(a.db).IntegrationOwner(r.Context(), store.IntegrationOwnerParams{ID: int32(id), Digest: digest(token)})
	if e != nil {
		problem(w, 401)
		return
	}
	a.report(w, r, owner)
}
