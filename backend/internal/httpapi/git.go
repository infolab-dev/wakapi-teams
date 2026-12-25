package httpapi

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/analytics"
	"github.com/infolab-dev/wakapi-teams/backend/internal/git"
	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
)

func (a *app) gitReport(w http.ResponseWriter, r *http.Request, user string) {
	q := r.URL.Query()
	id, _ := strconv.Atoi(q.Get("team"))
	if id < 1 || id > 2147483647 {
		problem(w, 403)
		return
	}
	if ok, err := store.New(a.db).IsOwner(r.Context(), store.IsOwnerParams{ID: int32(id), OwnerName: user}); err != nil || !ok {
		problem(w, 403)
		return
	}
	sources, e := git.Sources(id, a.cfg.GitSources, a.cfg.PublicRepository)
	if e != nil {
		send(w, 503, map[string]string{"error": "config"})
		return
	}
	if q.Get("list") == "1" {
		choices := []git.Choice{}
		for _, s := range sources {
			base, _ := s.Base()
			u, _ := url.Parse(base)
			choices = append(choices, git.Choice{ID: s.ID, Provider: s.Provider, Repo: s.Repo, Host: u.Host})
		}
		send(w, 200, choices)
		return
	}
	days, _ := strconv.Atoi(q.Get("days"))
	if days < 1 || days > 90 {
		problem(w, 400)
		return
	}
	for _, s := range sources {
		if s.ID != q.Get("source") && !(q.Get("source") == "" && s.ID == "default") {
			continue
		}
		ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
		defer cancel()
		start, end := analytics.Window(time.Now(), days)
		stats, e := a.cache.Summary(id, s, start, func() (git.Stats, error) {
			partial := false
			result, err := git.Collect(s, start, end, s.Fetch(ctx, &partial))
			result.Truncated = result.Truncated || partial
			return result, err
		})
		if e != nil {
			code := git.Failure("upstream")
			errors.As(e, &code)
			send(w, 502, map[string]string{"error": string(code)})
			return
		}

		send(w, 200, stats)
		return
	}
	problem(w, 404)
}
