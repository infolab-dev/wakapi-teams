package httpapi

import (
	"crypto/md5"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/analytics"
)

func validUsername(name string) bool {
	return name != "" && len(name) <= 255 && !strings.ContainsAny(name, "\r\n\x00")
}

func (a *app) listDevelopers(w http.ResponseWriter, r *http.Request, user string) {
	if !a.isAdmin(r.Context(), user) {
		problem(w, 403)
		return
	}
	list, err := analytics.Service{DB: a.db, Source: a.source}.Developers(r.Context(), time.Time{})
	if err != nil {
		var fault analytics.Fault
		if errors.As(err, &fault) {
			problem(w, fault.Code)
			return
		}
		problem(w, 503)
		return
	}
	send(w, 200, list)
}

func (a *app) avatar(w http.ResponseWriter, r *http.Request, user string) {
	if !a.isAdmin(r.Context(), user) {
		problem(w, 403)
		return
	}
	name := strings.TrimSpace(r.URL.Query().Get("user"))
	if !validUsername(name) {
		problem(w, 400)
		return
	}
	sum := md5.Sum([]byte(name))
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, a.cfg.Wakapi+"/api/avatar/"+hex.EncodeToString(sum[:])+".svg", nil)
	if err != nil {
		problem(w, 503)
		return
	}
	res, err := wakapiClient().Do(req)
	if err != nil {
		problem(w, 502)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		problem(w, 502)
		return
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, 256<<10))
	if err != nil {
		problem(w, 502)
		return
	}
	kind := res.Header.Get("Content-Type")
	if kind == "" || !strings.HasPrefix(kind, "image/") {
		kind = "image/svg+xml"
	}
	w.Header().Set("Content-Type", kind)
	w.WriteHeader(200)
	_, _ = w.Write(body)
}
