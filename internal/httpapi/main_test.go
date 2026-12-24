package httpapi

import (
	"github.com/infolab-dev/wakapi-teams/internal/analytics"
	"net/http/httptest"
	"testing"
	"time"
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
func TestWindow(t *testing.T) {
	now := time.Date(2026, 12, 31, 17, 30, 0, 0, time.UTC)
	start, end := analytics.Window(now, 7)
	if end.Sub(start) != 144*time.Hour+30*time.Minute {
		t.Fatal(start, end)
	}
}
func TestGoal(t *testing.T) {
	d := dashboard{Team: 1, Days: 7, Name: "a"}
	if !d.valid() {
		t.Fatal("basic view")
	}
	d.Hours = -1
	if d.valid() {
		t.Fatal("negative goal")
	}
}
