package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type gitActor struct{ Login, Username, Type string }

func (x gitActor) bot() bool {
	return x.Type == "Bot" || strings.HasSuffix(x.Login, "[bot]") || strings.HasSuffix(x.Username, "_bot")
}

type pull struct {
	Number, IID  int
	User, Author gitActor
	Created      time.Time  `json:"created_at"`
	Merged       *time.Time `json:"merged_at"`
}
type review struct {
	User      gitActor
	Author    gitActor
	System    bool
	Submitted time.Time `json:"submitted_at"`
	Created   time.Time `json:"created_at"`
}
type gitStats struct {
	Repo                                      string
	Commits, Opened, Merged, Reviewed, Sample int
	MeanMergeHours, MeanReviewHours           float64
	Truncated                                 bool
}
type fetchFunc func(string, any) error

var repoPattern = regexp.MustCompile(`^(github|gitlab):[a-zA-Z0-9_][a-zA-Z0-9_.-]*/[a-zA-Z0-9_][a-zA-Z0-9_.-]*$`)

func collect(repo string, start, end time.Time, get fetchFunc) (gitStats, error) {
	s := gitStats{Repo: repo}
	if !repoPattern.MatchString(repo) {
		return s, errors.New("invalid repository")
	}
	kind, path, _ := strings.Cut(repo, ":")
	lab := kind == "gitlab"
	base := "https://api.github.com/repos/" + path
	commits := "/commits"
	changes := "/pulls?state=all&sort=created&direction=desc&per_page=100"
	if lab {
		base = "https://gitlab.com/api/v4/projects/" + url.PathEscape(path)
		commits = "/repository/commits"
		changes = "/merge_requests?state=all&order_by=created_at&sort=desc&per_page=100"
	}
	var cs []struct{ Author gitActor }
	if err := get(base+commits+"?per_page=100&since="+start.Format(time.RFC3339)+"&until="+end.Format(time.RFC3339), &cs); err != nil {
		return s, err
	}
	for _, c := range cs {
		if !c.Author.bot() {
			s.Commits++
		}
	}
	var pulls []pull
	if err := get(base+changes, &pulls); err != nil {
		return s, err
	}
	s.Truncated = len(cs) == 100 || len(pulls) == 100
	for _, p := range pulls {
		if p.Created.Before(start) || !p.Created.Before(end) || p.User.bot() || p.Author.bot() {
			continue
		}
		s.Opened++
		if p.Merged != nil {
			s.Merged++
			s.MeanMergeHours += p.Merged.Sub(p.Created).Hours()
		}
		if s.Sample >= 5 {
			continue
		}
		endpoint := fmt.Sprintf("/pulls/%d/reviews?per_page=100", p.Number)
		if lab {
			endpoint = fmt.Sprintf("/merge_requests/%d/notes?sort=asc&order_by=created_at&per_page=100", p.IID)
		}
		var reviews []review
		if err := get(base+endpoint, &reviews); err != nil {
			return s, err
		}
		s.Sample++
		for _, v := range reviews {
			if v.System || v.User.bot() || v.Author.bot() {
				continue
			}
			at := v.Submitted
			if lab {
				if v.Author.Username == p.Author.Username {
					continue
				}
				at = v.Created
			} else if v.User.Login == p.User.Login {
				continue
			}
			if at.Before(p.Created) {
				continue
			}
			s.Reviewed++
			s.MeanReviewHours += at.Sub(p.Created).Hours()
			break
		}
	}
	if s.Merged > 0 {
		s.MeanMergeHours /= float64(s.Merged)
	}
	if s.Reviewed > 0 {
		s.MeanReviewHours /= float64(s.Reviewed)
	}
	return s, nil
}
func (a *app) gitReport(w http.ResponseWriter, r *http.Request, user string) {
	id, _ := strconv.Atoi(r.URL.Query().Get("team"))
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	if days < 1 || days > 90 {
		problem(w, 400)
		return
	}
	var ok bool
	if a.db.QueryRow(r.Context(), "SELECT EXISTS(SELECT 1 FROM teams WHERE id=$1 AND owner_name=$2)", id, user).Scan(&ok) != nil || !ok {
		problem(w, 403)
		return
	}
	repo := os.Getenv("PUBLIC_REPOSITORY")
	if repo == "" {
		problem(w, 404)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
	defer cancel()
	client := http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	fetch := func(endpoint string, out any) error {
		req, err := http.NewRequestWithContext(ctx, "GET", endpoint, nil)
		if err != nil {
			return err
		}
		req.Header.Set("User-Agent", "Wakapi-Teams")
		res, err := client.Do(req)
		if err != nil {
			return err
		}
		defer res.Body.Close()
		if res.StatusCode != 200 {
			return errors.New("git service unavailable")
		}
		return json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(out)
	}
	from, to := window(time.Now(), days)
	stats, err := collect(repo, from, to, fetch)
	if err != nil {
		problem(w, 502)
		return
	}
	send(w, 200, stats)
}
