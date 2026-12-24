package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/base64"

	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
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
	if d.Action == "schedule" && a.schedule() != nil {
		problem(w, 503)
		return
	}
	send(w, 200, map[string]string{"token": token})
}
func (a *app) scheduledReport(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(r.URL.Query().Get("team"))
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || len(token) != 43 {
		problem(w, 401)
		return
	}
	var owner string
	e := a.db.QueryRow(r.Context(), "SELECT owner_name FROM teams JOIN integrations ON team=id WHERE id=$1 AND digest=$2 AND expires>now()", id, digest(token)).Scan(&owner)
	if e != nil {
		problem(w, 401)
		return
	}
	a.report(w, r, owner)
}
func (a *app) schedule() error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_, err := a.db.Exec(ctx, `INSERT INTO editions(team,ending,days)
 SELECT team,CASE WHEN cadence=7 THEN date_trunc('week',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date ELSE (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date END,cadence
 FROM integrations WHERE cadence>0 ON CONFLICT DO NOTHING;
 DELETE FROM editions WHERE ending<current_date-90;
 DELETE FROM sessions WHERE expires<=now();
 UPDATE integrations SET digest=null,expires=null WHERE expires<=now();
 DELETE FROM audit WHERE created<now()-interval '180 days';`)
	return err
}
func (a *app) worker(ctx context.Context) {
	for {
		if a.schedule() != nil {
			slog.Error("schedule unavailable")
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(15 * time.Minute):
		}
	}
}
