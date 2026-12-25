package httpapi

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/infolab-dev/wakapi-teams/backend/internal/config"
)

func TestLoginRequest(t *testing.T) {
	for _, test := range []struct {
		body loginRequest
		ok   bool
	}{
		{loginRequest{Key: "12345678"}, true},
		{loginRequest{Username: "alex", Password: "secret"}, true},
		{loginRequest{Key: "short"}, false},
		{loginRequest{Username: "alex"}, false},
		{loginRequest{Key: "12345678", Username: "alex", Password: "secret"}, false},
		{loginRequest{}, false},
	} {
		if test.body.valid() != test.ok {
			t.Fatalf("%+v", test.body)
		}
	}
}

func TestIdentify(t *testing.T) {
	wakapi := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/login":
			if err := r.ParseForm(); err != nil || r.Form.Get("username") != "alex" || r.Form.Get("password") != "secret1" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			http.SetCookie(w, &http.Cookie{Name: wakapiCookie, Value: "session-alex"})
			http.Redirect(w, r, "/summary", http.StatusFound)
		case r.URL.Path == "/api/compat/wakatime/v1/users/current":
			key, err := base64.StdEncoding.DecodeString(strings.TrimPrefix(r.Header.Get("Authorization"), "Basic "))
			cookie, _ := r.Cookie(wakapiCookie)
			if (err == nil && string(key) == "api-key-1") || (cookie != nil && cookie.Value == "session-alex") {
				w.Header().Set("Content-Type", "application/json")
				_, _ = w.Write([]byte(`{"data":{"id":"alex"}}`))
				return
			}
			w.WriteHeader(http.StatusUnauthorized)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer wakapi.Close()
	a := app{cfg: config.Config{Wakapi: wakapi.URL}}
	req := httptest.NewRequest(http.MethodPost, "/api/login", nil)

	if user, code := a.identify(req, loginRequest{Key: "api-key-1"}); user != "alex" || code != 0 {
		t.Fatal("api key", user, code)
	}
	if user, code := a.identify(req, loginRequest{Username: "alex", Password: "secret1"}); user != "alex" || code != 0 {
		t.Fatal("password", user, code)
	}
	if _, code := a.identify(req, loginRequest{Key: "wrong-key"}); code != 401 {
		t.Fatal("bad key", code)
	}
	if _, code := a.identify(req, loginRequest{Username: "alex", Password: "nope"}); code != 401 {
		t.Fatal("bad password", code)
	}
}
