package main

import (
	"net/http/httptest"
	"testing"
)

func TestReadiness(t *testing.T) {
	w := httptest.NewRecorder()
	(&app{}).routes().ServeHTTP(w, httptest.NewRequest("GET", "/api/health", nil))
	if w.Code != 503 {
		t.Fatal(w.Code)
	}
}
func TestGuards(t *testing.T) {
	for _, test := range []struct {
		method, path string
		want         int
	}{{"GET", "/api/me", 401}, {"POST", "/api/team", 403}, {"POST", "/api/login", 403}, {"GET", "/api/report", 401}} {
		w := httptest.NewRecorder()
		(&app{}).routes().ServeHTTP(w, httptest.NewRequest(test.method, test.path, nil))
		if w.Code != test.want {
			t.Fatalf("%s: %d", test.path, w.Code)
		}
	}
	t.Setenv("OWNER", "one")
	if q, _ := mutation(change{Action: "create", Value: "x"}, "two"); q != "" {
		t.Fatal("creation escaped owner check")
	}
}
