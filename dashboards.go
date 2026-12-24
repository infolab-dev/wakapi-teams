package main

import (
	"encoding/json"
	"net/http"
	"strings"
)

type dashboard struct {
	Team, Days, Hours     int
	Name, Person, Project string
	Remove                bool
}

func (d dashboard) valid() bool {
	return d.Team > 0 && d.Name != "" && len(d.Name) <= 128 && len(d.Person) <= 128 && len(d.Project) <= 512 && (d.Remove || ((d.Days == 7 || d.Days == 14 || d.Days == 30 || d.Days == 90) && d.Hours >= 0 && d.Hours <= 100000))
}
func (a *app) dashboard(w http.ResponseWriter, r *http.Request, user string) {
	var d dashboard
	if json.NewDecoder(r.Body).Decode(&d) != nil {
		problem(w, 400)
		return
	}
	d.Name = strings.TrimSpace(d.Name)
	if !d.valid() {
		problem(w, 400)
		return
	}
	sql := "DELETE FROM dashboards WHERE team=$1 AND username=$2 AND name=$3"
	args := []any{d.Team, user, d.Name}
	if !d.Remove {
		sql = `INSERT INTO dashboards SELECT team,username,$3,$4,$5,$6,$7 FROM members
 WHERE team=$1 AND username=$2 AND joined IS NOT NULL
 ON CONFLICT(team,username,name) DO UPDATE SET days=$4,person=$5,project=$6,hours=$7`
		args = append(args, d.Days, d.Person, d.Project, d.Hours)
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
	send(w, 200, true)
}
