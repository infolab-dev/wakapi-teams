package git

import (
	"fmt"
	"sort"
	"strings"
	"time"
)

type gitActor struct {
	Login, Username, Type, UUID string
	AccountID                   string `json:"account_id"`
}

func (x gitActor) bot() bool {
	return x.Type == "Bot" || strings.HasSuffix(x.Login, "[bot]") || strings.HasSuffix(x.Username, "_bot")
}
func (x gitActor) identity() string {
	for _, v := range []string{x.UUID, x.AccountID, x.Login, x.Username} {
		if v != "" {
			return v
		}
	}
	return ""
}

type pull struct {
	Number, IID  int
	User, Author gitActor
	Created      time.Time  `json:"created_at"`
	Merged       *time.Time `json:"merged_at"`
	State        string
}
type review struct {
	User, Author gitActor
	System       bool
	Submitted    time.Time `json:"submitted_at"`
	Created      time.Time `json:"created_at"`
	State        string
}
type Stats struct {
	Repo            string  `json:"Repo"`
	Commits         int     `json:"Commits"`
	Opened          int     `json:"Opened"`
	Merged          int     `json:"Merged"`
	MergeSample     int     `json:"MergeSample"`
	Reviewed        int     `json:"Reviewed"`
	Sample          int     `json:"Sample"`
	MeanMergeHours  float64 `json:"MeanMergeHours"`
	MeanReviewHours float64 `json:"MeanReviewHours"`
	Truncated       bool    `json:"Truncated"`
}
type fetchFunc func(string, any) error

func Collect(s Source, start, end time.Time, get fetchFunc) (Stats, error) {
	stats := Stats{Repo: s.Provider + ":" + s.Repo}
	base, e := s.Base()
	if e != nil {
		return stats, e
	}
	var pulls []pull
	lab := s.Provider == "gitlab"
	tea := s.Provider == "gitea"
	bb := s.Provider == "bitbucket"
	if bb {
		pulls, e = bitbucket(base, start, end, get, &stats)
		if e != nil {
			return stats, e
		}
	} else {
		commits := "/commits"
		changes := "/pulls?state=all&sort=created&direction=desc&per_page=100"
		if lab {
			commits = "/repository/commits"
			changes = "/merge_requests?state=all&order_by=created_at&sort=desc&per_page=100"
		}
		commits += "?per_page=100&since=" + start.Format(time.RFC3339) + "&until=" + end.Format(time.RFC3339)
		if tea {
			commits = "/commits?limit=100&stat=false&files=false&verification=false"
			changes = "/pulls?state=all&sort=recentupdate&limit=100"
		}
		var cs []struct {
			Author  gitActor
			Created time.Time
			Commit  struct{ Committer struct{ Date time.Time } }
		}
		if e = get(base+commits, &cs); e != nil {
			return stats, e
		}
		for _, c := range cs {
			if tea {
				at := c.Commit.Committer.Date
				if at.IsZero() {
					at = c.Created
				}
				if at.Before(start) || !at.Before(end) {
					continue
				}
			}
			if !c.Author.bot() {
				stats.Commits++
			}
		}
		if e = get(base+changes, &pulls); e != nil {
			return stats, e
		}
		stats.Truncated = len(cs) >= 100 || len(pulls) >= 100
	}
	sort.SliceStable(pulls, func(i, j int) bool { return pulls[i].Created.After(pulls[j].Created) })
	for _, p := range pulls {
		if p.Created.Before(start) || !p.Created.Before(end) || p.User.bot() || p.Author.bot() {
			continue
		}
		stats.Opened++
		if p.Merged != nil || p.State == "MERGED" {
			stats.Merged++
			if p.Merged != nil && !p.Merged.Before(p.Created) {
				stats.MergeSample++
				stats.MeanMergeHours += p.Merged.Sub(p.Created).Hours()
			}
		}
		if stats.Sample >= 5 {
			continue
		}
		var reviews []review
		if bb {
			reviews, e = bitbucketActivity(base, p.Number, get, &stats)
		} else {
			endpoint := fmt.Sprintf("/pulls/%d/reviews?per_page=100", p.Number)
			if tea {
				endpoint = fmt.Sprintf("/pulls/%d/reviews?limit=100", p.Number)
			}
			if lab {
				endpoint = fmt.Sprintf("/merge_requests/%d/notes?sort=asc&order_by=created_at&per_page=100", p.IID)
			}
			e = get(base+endpoint, &reviews)
		}
		if e != nil {
			return stats, e
		}
		stats.Sample++
		var first time.Time
		for _, v := range reviews {
			if v.System || v.User.bot() || v.Author.bot() || strings.EqualFold(v.State, "PENDING") || strings.EqualFold(v.State, "REQUEST_REVIEW") {
				continue
			}
			at, actor, author := v.Submitted, v.User.identity(), p.User.identity()
			if lab {
				at, actor, author = v.Created, v.Author.identity(), p.Author.identity()
			}
			if actor == "" || actor == author || at.Before(p.Created) || !at.Before(end) {
				continue
			}
			if first.IsZero() || at.Before(first) {
				first = at
			}
		}
		if !first.IsZero() {
			stats.Reviewed++
			stats.MeanReviewHours += first.Sub(p.Created).Hours()
		}
	}
	if stats.MergeSample > 0 {
		stats.MeanMergeHours /= float64(stats.MergeSample)
	}
	if stats.Reviewed > 0 {
		stats.MeanReviewHours /= float64(stats.Reviewed)
	}
	return stats, nil
}

type bitPage[T any] struct {
	Values []T
	Next   string
}

func bitbucket(base string, start, end time.Time, get fetchFunc, s *Stats) ([]pull, error) {
	var commits bitPage[struct {
		Date   time.Time
		Author struct{ User gitActor }
	}]
	if e := get(base+"/commits?pagelen=100", &commits); e != nil {
		return nil, e
	}
	for _, c := range commits.Values {
		if !c.Date.Before(start) && c.Date.Before(end) && !c.Author.User.bot() {
			s.Commits++
		}
	}
	var changes bitPage[struct {
		ID      int
		State   string
		Author  gitActor
		Created time.Time  `json:"created_on"`
		Closed  *time.Time `json:"closed_on"`
	}]
	if e := get(base+"/pullrequests?state=OPEN&state=MERGED&state=DECLINED&state=SUPERSEDED&sort=-created_on&pagelen=100", &changes); e != nil {
		return nil, e
	}
	s.Truncated = commits.Next != "" || changes.Next != ""
	var out []pull
	for _, c := range changes.Values {
		p := pull{Number: c.ID, User: c.Author, Created: c.Created, State: c.State}
		if c.State == "MERGED" {
			p.Merged = c.Closed
		}
		out = append(out, p)
	}
	return out, nil
}
func bitbucketActivity(base string, id int, get fetchFunc, s *Stats) ([]review, error) {
	type action struct {
		User    gitActor
		Date    time.Time
		Created time.Time `json:"created_on"`
		Deleted bool
	}
	var page bitPage[struct {
		Approval, Comment *action
		Change            *action `json:"changes_requested"`
	}]
	if e := get(fmt.Sprintf("%s/pullrequests/%d/activity?pagelen=100", base, id), &page); e != nil {
		return nil, e
	}
	s.Truncated = s.Truncated || page.Next != ""
	var out []review
	for _, v := range page.Values {
		for _, a := range []*action{v.Approval, v.Comment, v.Change} {
			if a == nil || a.Deleted {
				continue
			}
			at := a.Date
			if at.IsZero() {
				at = a.Created
			}
			out = append(out, review{User: a.User, Submitted: at})
		}
	}
	return out, nil
}
