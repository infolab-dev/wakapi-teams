package httpapi

import (
	"github.com/infolab-dev/wakapi-teams/backend/internal/config"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRouting(t *testing.T) {
	a := app{cfg: config.Config{Public: "https://teams.example.org"}}
	h := a.routes()
	for _, test := range []struct {
		method, path, body string
		status             int
	}{
		{"GET", "/", "", 200}, {"GET", "/teams/1", "", 200}, {"POST", "/api/login", `{"key":"short"}`, 400},
		{"POST", "/api/login", `{"key":"a","key":"a"}`, 400}, {"POST", "/api/login", `{"username":"alex"}`, 400},
		{"POST", "/api/login", `{"key":"12345678","username":"alex","password":"secret"}`, 400}, {"GET", "/api/v1/report", "", 401},
		{"POST", "/api/team", "{}", 401}, {"POST", "/api/logout", "{}", 401}, {"GET", "/api/me", "", 401},
		{"GET", "/api/unknown", "", 404}, {"GET", "/api/login", "", 405},
	} {
		r := httptest.NewRequest(test.method, test.path, strings.NewReader(test.body))
		r.Header.Set("Origin", a.cfg.Public)
		r.Header.Set("Content-Type", "application/json; charset=utf-8")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != test.status || w.Header().Get("Content-Security-Policy") == "" {
			t.Errorf("%s: %d", test.path, w.Code)
		}
	}
}
