package analytics

import (
	"github.com/infolab-dev/wakapi-teams/internal/response"
	"github.com/infolab-dev/wakapi-teams/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"strconv"
	"time"
)

type Service struct{ DB, Source *pgxpool.Pool }
type Activity struct {
	User, Day, Project, Editor, Language, Category, Model                         string
	InputTokens, OutputTokens, CachedTokens, AIChanges, HumanChanges, TokenEvents int64
	Seconds, Events                                                               int64
}

func Window(now time.Time, days int) (time.Time, time.Time) {
	loc := time.FixedZone("ICT", 7*3600)
	t := now.In(loc)
	return time.Date(t.Year(), t.Month(), t.Day()+1-days, 0, 0, 0, 0, loc).UTC(), now.UTC()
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

func (a Service) Report(w http.ResponseWriter, r *http.Request, user string) {
	ctx := r.Context()
	id, _ := strconv.Atoi(r.URL.Query().Get("team"))
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	if id <= 0 || id > 2147483647 || days < 1 || days > 90 {
		response.Problem(w, 400)
		return
	}
	start, end := Window(time.Now(), days)
	if r.URL.Query().Get("period") == "previous" {
		end = start
		start = start.AddDate(0, 0, -days)
	}
	if x := r.URL.Query().Get("ending"); x != "" {
		var allowed bool
		if a.DB.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM editions e JOIN teams t ON t.id=e.team WHERE e.team=$1 AND t.owner_name=$2 AND ending::text=$3 AND days=$4)", id, user, x, days).Scan(&allowed) != nil || !allowed {
			response.Problem(w, 403)
			return
		}
		d, e := time.Parse(time.DateOnly, x)
		if e != nil {
			response.Problem(w, 400)
			return
		}
		end = d.Add(-7 * time.Hour)
		start = end.AddDate(0, 0, -days)
	}
	// A delegated viewer can only see contributions after explicit consent.
	viewer, e := store.New(a.DB).MemberRole(ctx, store.MemberRoleParams{Team: int32(id), Username: user})
	if e != nil {
		response.Problem(w, 403)
		return
	}
	rows, e := a.DB.Query(ctx, `SELECT m.username,
 CASE WHEN t.owner_name=$2 OR m.username=$2 THEN m.joined ELSE greatest(m.joined,m.delegated_at) END,
 t.owner_name=m.username AND m.username=$2,m.projects
 FROM members m JOIN teams t ON t.id=m.team
 JOIN members v ON v.team=m.team AND v.username=$2 AND v.joined IS NOT NULL
 WHERE t.id=$1 AND m.joined IS NOT NULL AND m.role<>'viewer'
 AND (t.owner_name=$2 OR m.username=$2 OR (v.role IN ('viewer','lead') AND m.delegated_at IS NOT NULL))
 ORDER BY m.username`, id, user)
	if e != nil {
		response.Problem(w, 503)
		return
	}
	defer rows.Close()
	names := []string{}
	scopes := []string{}
	since := []time.Time{}
	for rows.Next() {
		var name, scope string
		var joined time.Time
		var owner bool
		if rows.Scan(&name, &joined, &owner, &scope) != nil {
			response.Problem(w, 503)
			return
		}
		if owner || joined.Before(start) {
			joined = start
		}
		names = append(names, name)
		scopes = append(scopes, scope)
		since = append(since, joined.UTC())
	}
	if rows.Err() != nil {
		response.Problem(w, 503)
		return
	}
	if len(names) == 0 && viewer != "viewer" {
		response.Problem(w, 403)
		return
	}
	events, e := a.Source.Query(ctx, activitySQL, names, since, start, end, scopes)
	if e != nil {
		response.Problem(w, 502)
		return
	}
	defer events.Close()
	list := []Activity{}
	for events.Next() {
		var x Activity
		if events.Scan(&x.User, &x.Day, &x.Project, &x.Editor, &x.Language, &x.Category, &x.Seconds, &x.Events, &x.Model, &x.InputTokens, &x.OutputTokens, &x.CachedTokens, &x.AIChanges, &x.HumanChanges, &x.TokenEvents) != nil {
			response.Problem(w, 502)
			return
		}
		list = append(list, x)
	}
	if events.Err() != nil {
		response.Problem(w, 502)
		return
	}
	if len(list) > 50000 {
		response.Problem(w, 413)
		return
	}
	response.Send(w, 200, map[string]any{"rows": list, "users": names, "from": start, "to": end})
}
