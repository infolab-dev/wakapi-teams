package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestGitProviders(t *testing.T) {
	for _, provider := range []string{"github", "gitlab", "gitea", "bitbucket"} {
		t.Run(provider, func(t *testing.T) {
			from, _ := time.Parse(time.DateOnly, "2026-01-01")
			src := gitSource{ID: "demo", Provider: provider, Repo: "test/example"}
			prefix := map[string]string{"github": "https://api.github.com/repos/test/example", "gitlab": "https://forge.invalid/git/api/v4/projects/test%2Fsub%2Fexample", "gitea": "https://forge.invalid/git/api/v1/repos/test/example", "bitbucket": "https://api.bitbucket.org/2.0/repositories/test/example"}[provider]
			if provider == "gitlab" || provider == "gitea" {
				src.Instance = "https://forge.invalid/git/"
			}
			if provider == "gitlab" {
				src.Repo = "test/sub/example"
			}
			calls := 0
			s, e := collectSource(src, from, from.AddDate(0, 0, 1), func(endpoint string, d any) error {
				if !strings.HasPrefix(endpoint, prefix+"/") {
					t.Fatal(endpoint)
				}
				calls++
				data := `[{"number":12,"iid":12,"user":{"login":"me"},"author":{"username":"me"},"created_at":"2026-01-01T01:00:00Z","merged_at":"2026-01-01T06:00:00Z"}]`
				if strings.Contains(endpoint, "commits?") {
					data = `[{"created":"2026-01-01T01:00:00Z"},{"author":{"type":"Bot"},"created":"2026-01-01T01:00:00Z"}]`
				}
				if strings.Contains(endpoint, "/12/") {
					data = `[{"user":{"login":"me"},"author":{"username":"me"},"created_at":"2026-01-01T02:00:00Z","submitted_at":"2026-01-01T02:00:00Z"},{"user":{"login":"reviewer"},"author":{"username":"reviewer"},"created_at":"2026-01-01T03:00:00Z","submitted_at":"2026-01-01T03:00:00Z"}]`
				}
				if provider == "bitbucket" {
					switch {
					case strings.Contains(endpoint, "/commits?"):
						data = `{"values":[{"date":"2026-01-01T01:00:00Z"},{"date":"2025-01-01T01:00:00Z"}],"next":"https://unused.invalid/"}`
					case strings.Contains(endpoint, "/12/activity?"):
						data = `{"values":[{"approval":{"user":{"uuid":"other"},"date":"2026-01-01T04:00:00Z"}},{"comment":{"user":{"uuid":"reviewer"},"created_on":"2026-01-01T03:00:00Z"}},{"comment":{"user":{"uuid":"me"},"created_on":"2026-01-01T02:00:00Z"}}]}`
					default:
						data = `{"values":[{"id":12,"author":{"uuid":"me"},"state":"MERGED","created_on":"2026-01-01T01:00:00Z","closed_on":"2026-01-01T06:00:00Z"}]}`
					}
				}
				return json.Unmarshal([]byte(data), d)
			})
			if e != nil || calls != 3 || s.Commits != 1 || s.Merged != 1 || s.MeanReviewHours != 2 || s.MeanMergeHours != 5 || s.Truncated != (provider == "bitbucket") {
				t.Fatal(s, e)
			}
		})
	}
}
func TestSourceScope(t *testing.T) {
	t.Setenv("PUBLIC_REPOSITORY", "github:a/b")
	t.Setenv("GIT_SOURCES", `[{"id":"work","team":7,"provider":"gitlab","instance":"https://forge.invalid","repo":"org/x","token":"fixture"}]`)
	a, e := gitSources(7)
	if e != nil || len(a) != 2 {
		t.Fatal(e)
	}
	b, e := gitSources(8)
	if e != nil || len(b) != 1 || b[0].ID != "default" {
		t.Fatal("team isolation")
	}
	for _, bad := range []string{"http://forge.invalid", "https://u:p@forge.invalid", "https://forge.invalid/?key=1", "https://forge.invalid/a/../foo", "https://forge.invalid/%2e%2e"} {
		s := a[1]
		s.Instance = bad
		if _, e = s.base(); e == nil {
			t.Fatal(bad)
		}
	}
	for _, config := range []string{`[{"id":"work","provider":"github","repo":"org/x","token":"fixture"}]`, `[{"id":"default","provider":"github","repo":"org/x"}]`, `[{"id":"work","provider":"gitlab","repo":"org/../x"}]`} {
		t.Setenv("GIT_SOURCES", config)
		if _, e := gitSources(7); e == nil {
			t.Fatal("invalid configuration accepted")
		}
	}
}

type mockTransport func(*http.Request) (*http.Response, error)

func (f mockTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestGitCredentials(t *testing.T) {
	old := http.DefaultTransport
	defer func() { http.DefaultTransport = old }()
	for _, provider := range []string{"github", "gitlab", "gitea", "bitbucket"} {
		s := gitSource{ID: "work", Team: 1, Provider: provider, Repo: "org/repo", Token: "fixture"}
		if provider == "bitbucket" {
			s.Email = "bot@example.org"
		}
		base, _ := s.base()
		calls := 0
		http.DefaultTransport = mockTransport(func(r *http.Request) (*http.Response, error) {
			calls++
			if !strings.HasPrefix(r.URL.String(), base+"/") {
				t.Fatal("unexpected destination")
			}
			switch provider {
			case "bitbucket":
				u, p, ok := r.BasicAuth()
				if !ok || u != s.Email || p != s.Token {
					t.Fatal(provider)
				}
			case "gitlab":
				if r.Header.Get("PRIVATE-TOKEN") != s.Token {
					t.Fatal(provider)
				}
			case "github":
				if r.Header.Get("Authorization") != "Bearer fixture" {
					t.Fatal(provider)
				}
			case "gitea":
				if r.Header.Get("Authorization") != "token fixture" {
					t.Fatal(provider)
				}
			}
			return &http.Response{StatusCode: 302, Header: http.Header{"Location": []string{"https://example.invalid/redirect"}}, Body: io.NopCloser(strings.NewReader(""))}, nil
		})
		var partial bool
		if e := s.fetch(context.Background(), &partial)(base+"/commits", nil); e == nil || calls != 1 {
			t.Fatal("redirect was not blocked")
		}
	}
}
