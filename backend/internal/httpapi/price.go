package httpapi

import (
	"net/http"
	"strings"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
)

type Price struct {
	Team      int     `json:"team"`
	Model     string  `json:"model"`
	Effective string  `json:"effective"`
	Input     float64 `json:"input"`
	Output    float64 `json:"output"`
	Cached    float64 `json:"cached"`
	Remove    bool    `json:"remove"`
}

func (d Price) valid() bool {
	_, e := time.Parse(time.DateOnly, d.Effective)
	return e == nil && d.Team > 0 && strings.TrimSpace(d.Model) != "" && len(d.Model) <= 128 && d.Input >= 0 && d.Output >= 0 && d.Cached >= 0 && d.Input <= 1e6 && d.Output <= 1e6 && d.Cached <= 1e6
}
func (a *app) price(w http.ResponseWriter, r *http.Request, user string) {
	var d Price
	if decode(r, &d) != nil || !d.valid() {
		problem(w, 400)
		return
	}
	q := store.New(a.db)
	var n int64
	var e error
	if d.Remove {
		n, e = q.DeletePrice(r.Context(), store.DeletePriceParams{ID: int32(d.Team), OwnerName: user, Model: d.Model, Column4: d.Effective})
	} else {
		n, e = q.SavePrice(r.Context(), store.SavePriceParams{ID: int32(d.Team), OwnerName: user, Model: d.Model, Column4: d.Effective, Input: d.Input, Output: d.Output, Cached: d.Cached})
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
