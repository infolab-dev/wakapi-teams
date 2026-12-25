package analytics

import (
	"context"
	"net/http"
	"time"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Service struct{ DB, Source *pgxpool.Pool }

type Activity struct {
	User         string `json:"User"`
	Day          string `json:"Day"`
	Project      string `json:"Project"`
	Editor       string `json:"Editor"`
	Language     string `json:"Language"`
	Category     string `json:"Category"`
	Model        string `json:"Model"`
	Seconds      int64  `json:"Seconds"`
	Events       int64  `json:"Events"`
	InputTokens  int64  `json:"InputTokens"`
	OutputTokens int64  `json:"OutputTokens"`
	CachedTokens int64  `json:"CachedTokens"`
	AIChanges    int64  `json:"AIChanges"`
	HumanChanges int64  `json:"HumanChanges"`
	TokenEvents  int64  `json:"TokenEvents"`
}

type Query struct {
	Team   int
	Days   int
	Period string
	Ending string
	Now    time.Time
	Admin  bool
	Scope  string
}

type Result struct {
	From  time.Time  `json:"from"`
	To    time.Time  `json:"to"`
	Users []string   `json:"users"`
	Rows  []Activity `json:"rows"`
}

type Fault struct{ Code int }

func (f Fault) Error() string { return http.StatusText(f.Code) }

func Window(now time.Time, days int) (time.Time, time.Time) {
	loc := time.FixedZone("ICT", 7*3600)
	t := now.In(loc)
	return time.Date(t.Year(), t.Month(), t.Day()+1-days, 0, 0, 0, 0, loc).UTC(), now.UTC()
}

func WeekWindow(now time.Time) (time.Time, time.Time) {
	loc := time.FixedZone("ICT", 7*3600)
	t := now.In(loc)
	offset := (int(t.Weekday()) + 6) % 7
	start := time.Date(t.Year(), t.Month(), t.Day()-offset, 0, 0, 0, 0, loc)
	return start.UTC(), now.UTC()
}

const activitySQL = `
WITH members AS (SELECT * FROM unnest($1::text[], $2::timestamp[], $5::text[]) m(username,since,scope)),
ordered AS (
 SELECT scope,user_id, time, project,editor,language,category,ai_model,ai_input_tokens,ai_output_tokens,ai_cached_input_tokens,ai_line_changes,human_line_changes,
 lead(time) over(partition by user_id order by time,id) AS following
 FROM teams_stats.events JOIN members ON username=user_id
 WHERE time >= $3 AND time >= since AND time < $4
), intervals AS (
 SELECT *, (time + interval '7 hours')::date AS local_day,
 CASE WHEN following - time <= interval '120 seconds' THEN
 extract(epoch from least(following,date_trunc('day',time+interval '7 hours')+interval '17 hours')-time) ELSE 0 END AS duration
 FROM ordered WHERE scope='*' OR project=ANY(string_to_array(scope,',')))
 SELECT user_id,local_day::text,coalesce(nullif(project,''),'Без проекта'),
 coalesce(nullif(editor,''),'Не указан'),coalesce(nullif(language,''),'Не указан'),
 coalesce(category,''),round(sum(duration))::bigint,count(*),
 coalesce(ai_model,''),
 coalesce(sum(ai_input_tokens),0)::bigint,coalesce(sum(ai_output_tokens),0)::bigint,
 coalesce(sum(ai_cached_input_tokens),0)::bigint,
 coalesce(sum(abs(ai_line_changes::numeric)),0)::bigint,coalesce(sum(abs(human_line_changes::numeric)),0)::bigint,
 count(*) filter (where ai_input_tokens>0 or ai_output_tokens>0 or ai_cached_input_tokens>0)
 FROM intervals GROUP BY 1,2,3,4,5,6,9 ORDER BY 2,1 LIMIT 50001`

const adminSQL = `
WITH ordered AS (
 SELECT user_id, time, project,editor,language,category,ai_model,ai_input_tokens,ai_output_tokens,ai_cached_input_tokens,ai_line_changes,human_line_changes,
 lead(time) over(partition by user_id order by time,id) AS following
 FROM teams_stats.events
 WHERE time >= $1 AND time < $2
), intervals AS (
 SELECT *, (time + interval '7 hours')::date AS local_day,
 CASE WHEN following - time <= interval '120 seconds' THEN
 extract(epoch from least(following,date_trunc('day',time+interval '7 hours')+interval '17 hours')-time) ELSE 0 END AS duration
 FROM ordered)
 SELECT user_id,local_day::text,coalesce(nullif(project,''),'Без проекта'),
 coalesce(nullif(editor,''),'Не указан'),coalesce(nullif(language,''),'Не указан'),
 coalesce(category,''),round(sum(duration))::bigint,count(*),
 coalesce(ai_model,''),
 coalesce(sum(ai_input_tokens),0)::bigint,coalesce(sum(ai_output_tokens),0)::bigint,
 coalesce(sum(ai_cached_input_tokens),0)::bigint,
 coalesce(sum(abs(ai_line_changes::numeric)),0)::bigint,coalesce(sum(abs(human_line_changes::numeric)),0)::bigint,
 count(*) filter (where ai_input_tokens>0 or ai_output_tokens>0 or ai_cached_input_tokens>0)
 FROM intervals GROUP BY 1,2,3,4,5,6,9 ORDER BY 2,1 LIMIT 50001`

func (a Service) Build(ctx context.Context, user string, q Query) (Result, error) {
	if q.Team < 0 || q.Team > 2147483647 || q.Days < 1 || q.Days > 90 {
		return Result{}, Fault{400}
	}
	if q.Scope != "" && q.Scope != "all" {
		return Result{}, Fault{400}
	}
	if q.Scope == "all" && (!q.Admin || q.Team != 0) {
		return Result{}, Fault{403}
	}
	now := q.Now
	if now.IsZero() {
		now = time.Now()
	}
	start, end := Window(now, q.Days)
	if q.Period == "previous" {
		end = start
		start = start.AddDate(0, 0, -q.Days)
	}
	if q.Ending != "" {
		if q.Team == 0 {
			return Result{}, Fault{400}
		}
		allowed, err := store.New(a.DB).EditionAllowed(ctx, store.EditionAllowedParams{
			ID: int32(q.Team), Ending: q.Ending, Days: int32(q.Days), Admin: q.Admin, Username: user,
		})
		if err != nil || !allowed {
			return Result{}, Fault{403}
		}
		d, e := time.Parse(time.DateOnly, q.Ending)
		if e != nil {
			return Result{}, Fault{400}
		}
		end = d.Add(-7 * time.Hour)
		start = end.AddDate(0, 0, -q.Days)
	}
	names := []string{}
	scopes := []string{}
	since := []time.Time{}
	if q.Team == 0 && q.Scope == "all" {
		return a.collect(ctx, adminSQL, start, end, nil, nil)
	}
	if q.Team == 0 {
		names = append(names, user)
		scopes = append(scopes, "*")
		since = append(since, start)
	} else {
		if _, e := store.New(a.DB).MemberRole(ctx, store.MemberRoleParams{Team: int32(q.Team), Username: user}); e != nil && !q.Admin {
			return Result{}, Fault{403}
		}
		members, e := store.New(a.DB).VisibleMembers(ctx, store.VisibleMembersParams{ID: int32(q.Team), Username: user, Admin: q.Admin})
		if e != nil {
			return Result{}, Fault{503}
		}
		for _, member := range members {
			if !member.Since.Valid {
				return Result{}, Fault{503}
			}
			joined := member.Since.Time
			scope := member.Projects
			if q.Admin || joined.Before(start) {
				joined = start
			}
			if q.Admin {
				scope = "*"
			}
			names = append(names, member.Username)
			scopes = append(scopes, scope)
			since = append(since, joined.UTC())
		}
		if len(names) == 0 && !q.Admin {
			role, e := store.New(a.DB).MemberRole(ctx, store.MemberRoleParams{Team: int32(q.Team), Username: user})
			if e != nil || role != "lead" {
				return Result{}, Fault{403}
			}
		}
	}
	return a.collect(ctx, activitySQL, start, end, []any{names, since, start, end, scopes}, names)
}

func (a Service) collect(ctx context.Context, sql string, start, end time.Time, args []any, names []string) (Result, error) {
	if args == nil {
		args = []any{start, end}
	}
	events, e := a.Source.Query(ctx, sql, args...)
	if e != nil {
		return Result{}, Fault{502}
	}
	defer events.Close()
	list := []Activity{}
	seen := map[string]bool{}
	for _, name := range names {
		seen[name] = true
	}
	for events.Next() {
		var x Activity
		if events.Scan(&x.User, &x.Day, &x.Project, &x.Editor, &x.Language, &x.Category, &x.Seconds, &x.Events, &x.Model, &x.InputTokens, &x.OutputTokens, &x.CachedTokens, &x.AIChanges, &x.HumanChanges, &x.TokenEvents) != nil {
			return Result{}, Fault{502}
		}
		list = append(list, x)
		if names == nil && !seen[x.User] {
			seen[x.User] = true
			names = append(names, x.User)
		}
	}
	if events.Err() != nil {
		return Result{}, Fault{502}
	}
	if len(list) > 50000 {
		return Result{}, Fault{413}
	}
	if names == nil {
		names = []string{}
	}
	return Result{From: start, To: end, Users: names, Rows: list}, nil
}
