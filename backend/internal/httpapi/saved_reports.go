package httpapi

import (
	"net/http"
	"strings"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
)

type savedReport struct {
	Team    int    `json:"team"`
	Days    int    `json:"days"`
	Hours   int    `json:"hours"`
	Name    string `json:"name"`
	Person  string `json:"person"`
	Project string `json:"project"`
	Remove  bool   `json:"remove"`
}

func (d savedReport) valid() bool {
	return d.Team > 0 && d.Name != "" && len(d.Name) <= 128 && len(d.Person) <= 128 && len(d.Project) <= 512 && (d.Remove || ((d.Days == 7 || d.Days == 14 || d.Days == 30 || d.Days == 90) && d.Hours >= 0 && d.Hours <= 100000))
}
func (a *app) dashboard(w http.ResponseWriter, r *http.Request, user string) {
	var d savedReport
	if decode(r, &d) != nil {
		problem(w, 400)
		return
	}
	d.Name = strings.TrimSpace(d.Name)
	if !d.valid() {
		problem(w, 400)
		return
	}
	q := store.New(a.db)
	var n int64
	var e error
	if d.Remove {
		n, e = q.DeleteSavedReport(r.Context(), store.DeleteSavedReportParams{Team: int32(d.Team), Username: user, Name: d.Name})
	} else {
		n, e = q.SaveSavedReport(r.Context(), store.SaveSavedReportParams{
			Team: int32(d.Team), Username: user, Name: d.Name, Days: int32(d.Days), Person: d.Person, Project: d.Project, Hours: int32(d.Hours),
		})
	}
	if e != nil {
		problem(w, 503)
		return
	}
	if n == 0 {
		problem(w, 403)
		return
	}
	send(w, 200, true)
}
