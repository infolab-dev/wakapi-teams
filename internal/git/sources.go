package git

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"

	"strings"
)

// Only the operator controls destinations and credentials. HTTP clients select
// a configured source by ID. Never marshal the raw configuration into a response.
type Source struct {
	ID       string `json:"id"`
	Provider string `json:"provider"`
	Repo     string `json:"repo"`
	Instance string `json:"instance"`
	Team     int    `json:"team"`
	Token    string `json:"token"`
	Email    string `json:"email"`
}
type Choice struct {
	ID       string `json:"ID"`
	Provider string `json:"Provider"`
	Repo     string `json:"Repo"`
	Host     string `json:"Host"`
}

var segment = regexp.MustCompile("^[A-Za-z0-9_][A-Za-z0-9_.-]*$")
var errConfig = errors.New("invalid Git configuration")

func (s Source) Base() (string, error) {
	parts := strings.Split(s.Repo, "/")
	if !segment.MatchString(s.ID) || len(parts) < 2 || (len(parts) != 2 && s.Provider != "gitlab") || s.Team < 0 {
		return "", errConfig
	}
	for _, p := range parts {
		if !segment.MatchString(p) {
			return "", errConfig
		}
	}
	if strings.ContainsAny(s.Token+s.Email, "\r\n") || s.Email != "" && (s.Provider != "bitbucket" || s.Token == "" || strings.Contains(s.Email, ":")) {
		return "", errConfig
	}
	host := strings.TrimSuffix(s.Instance, "/")
	if s.Instance != "" {
		if s.Provider != "gitlab" && s.Provider != "gitea" {
			return "", errConfig
		}
		u, e := url.Parse(host)
		if e != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.ForceQuery || strings.ContainsAny(host, "#%\\") {
			return "", errConfig
		}
		if u.Path != "" {
			for _, p := range strings.Split(strings.TrimPrefix(u.Path, "/"), "/") {
				if !segment.MatchString(p) {
					return "", errConfig
				}
			}
		}
	}
	switch s.Provider {
	case "github":
		return "https://api.github.com/repos/" + s.Repo, nil
	case "gitlab":
		if host == "" {
			host = "https://gitlab.com"
		}
		return host + "/api/v4/projects/" + url.PathEscape(s.Repo), nil
	case "gitea":
		if host == "" {
			host = "https://gitea.com"
		}
		return host + "/api/v1/repos/" + s.Repo, nil
	case "bitbucket":
		return "https://api.bitbucket.org/2.0/repositories/" + s.Repo, nil
	}
	return "", errConfig
}
func Sources(team int, raw, legacy string) ([]Source, error) {
	var all []Source
	if raw != "" {
		d := json.NewDecoder(strings.NewReader(raw))
		d.DisallowUnknownFields()
		if d.Decode(&all) != nil || d.Decode(new(any)) != io.EOF {
			return nil, errConfig
		}
	}
	if legacy != "" {
		provider, repo, _ := strings.Cut(legacy, ":")
		all = append([]Source{{ID: "default", Provider: provider, Repo: repo}}, all...)
	}
	seen := map[string]bool{}
	out := []Source{}
	for _, s := range all {
		if _, e := s.Base(); e != nil || seen[s.ID] || (s.Token != "" || s.Instance != "") && s.Team == 0 {
			return nil, errConfig
		}
		seen[s.ID] = true
		if s.Team == 0 || s.Team == team {
			out = append(out, s)
		}
	}
	return out, nil
}
func (s Source) authorize(req *http.Request) {
	if s.Token == "" {
		return
	}
	switch s.Provider {
	case "gitlab":
		req.Header.Set("PRIVATE-TOKEN", s.Token)
	case "gitea":
		req.Header.Set("Authorization", "token "+s.Token)
	case "bitbucket":
		if s.Email != "" {
			req.SetBasicAuth(s.Email, s.Token)
			return
		}
		fallthrough
	default:
		req.Header.Set("Authorization", "Bearer "+s.Token)
	}
}

type Failure string

func (e Failure) Error() string { return string(e) }
func (s Source) Fetch(ctx context.Context, partial *bool) fetchFunc {
	base, _ := s.Base()
	client := http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return func(endpoint string, out any) error {
		if base == "" || !strings.HasPrefix(endpoint, base+"/") {
			return errConfig
		}
		req, e := http.NewRequestWithContext(ctx, "GET", endpoint, nil)
		if e != nil {
			return e
		}
		req.Header.Set("User-Agent", "Wakapi-Teams")
		s.authorize(req)
		res, e := client.Do(req)
		if e != nil {
			return e
		}
		defer res.Body.Close()
		switch res.StatusCode {
		case 200:
		case 401, 403:
			if res.Header.Get("X-RateLimit-Remaining") == "0" {
				return Failure("rate")
			}
			return Failure("access")
		case 429:
			return Failure("rate")
		case 404:
			return Failure("missing")
		default:
			return Failure("upstream")
		}
		if strings.Contains(res.Header.Get("Link"), "rel=\"next\"") || res.Header.Get("X-Next-Page") != "" {
			*partial = true
		}
		return json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(out)
	}
}
