package main

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestGitProviders(t *testing.T) {
	for _, repo := range []string{"github:test/example", "gitlab:test/example"} {
		from, _ := time.Parse(time.DateOnly, "2026-01-01")
		s, e := collect(repo, from, from.AddDate(0, 0, 1), func(url string, d any) error {
			data := `[{"number":12,"iid":12,"created_at":"2026-01-01T01:00:00Z","merged_at":"2026-01-01T06:00:00Z"}]`
			if strings.Contains(url, "commits?") {
				data = `[{},{"author":{"type":"Bot"}}]`
			}
			if strings.Contains(url, "/12/") {
				data = `[{"user":{"login":"reviewer"},"author":{"username":"reviewer"},"created_at":"2026-01-01T03:00:00Z","submitted_at":"2026-01-01T03:00:00Z"}]`
			}
			return json.Unmarshal([]byte(data), d)
		})
		if e != nil || s.Commits != 1 || s.MeanReviewHours != 2 || s.MeanMergeHours != 5 {
			t.Fatal(s, e)
		}
	}
}
