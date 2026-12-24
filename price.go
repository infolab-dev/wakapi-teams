package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

type rate struct {
	Team                  int
	Model, Effective      string
	Input, Output, Cached float64
	Remove                bool
}

func (d rate) valid() bool {
	_, e := time.Parse(time.DateOnly, d.Effective)
	return e == nil && d.Team > 0 && strings.TrimSpace(d.Model) != "" && len(d.Model) <= 128 && d.Input >= 0 && d.Output >= 0 && d.Cached >= 0 && d.Input <= 1e6 && d.Output <= 1e6 && d.Cached <= 1e6
}
func (a *app) price(w http.ResponseWriter, r *http.Request, user string) {
	var d rate
	if json.NewDecoder(r.Body).Decode(&d) != nil || !d.valid() {
		problem(w, 400)
		return
	}
	args := []any{d.Team, user, d.Model, d.Effective}
	q := `DELETE FROM prices p USING teams t WHERE t.id=$1 AND t.owner_name=$2 AND p.team=t.id AND p.model=$3 AND p.effective=$4::text::date`
	if !d.Remove {
		q = `INSERT INTO prices SELECT id,$3,$4::text::date,$5,$6,$7 FROM teams WHERE id=$1 AND owner_name=$2 ON CONFLICT(team,model,effective) DO UPDATE SET input=$5,output=$6,cached=$7`
		args = append(args, d.Input, d.Output, d.Cached)
	}
	n, e := a.db.Exec(r.Context(), q, args...)
	if e != nil {
		problem(w, 503)
		return
	}
	if n.RowsAffected() == 0 {
		problem(w, 403)
		return
	}
	send(w, 200, true)
}
