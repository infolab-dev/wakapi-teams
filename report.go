package main

import (
	"net/http"
	"strconv"
	"time"
)

type activity struct {
	User, Day, Project, Editor, Language, Category, Model                         string
	InputTokens, OutputTokens, CachedTokens, AIChanges, HumanChanges, TokenEvents int64
	Seconds, Events                                                               int64
}

func window(now time.Time, days int) (time.Time, time.Time) {
	loc := time.FixedZone("ICT", 7*3600)
	t := now.In(loc)
	return time.Date(t.Year(), t.Month(), t.Day()+1-days, 0, 0, 0, 0, loc).UTC(), now.UTC()
}

const activitySQL = `
WITH members AS (SELECT * FROM unnest($1::text[], $2::timestamp[]) m(username,since)),
ordered AS (
 SELECT user_id, time, project,editor,language,category,ai_model,ai_input_tokens,ai_output_tokens,ai_cached_input_tokens,ai_line_changes,human_line_changes,
 lead(time) over(partition by user_id order by time,id) AS following
 FROM teams_stats.events JOIN members ON username=user_id
 WHERE time >= $3 AND time >= since AND time < $4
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

func (a *app) report(w http.ResponseWriter, r *http.Request, user string) {
	ctx := r.Context()
	id, _ := strconv.Atoi(r.URL.Query().Get("team"))
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	if id <= 0 || days < 1 || days > 90 {
		problem(w, 400)
		return
	}
	start, end := window(time.Now(), days)
	if r.URL.Query().Get("period") == "previous" {
		end = start
		start = start.AddDate(0, 0, -days)
	}
	// Only the owner sees other members. Pending invitations never grant access.
	rows, e := a.db.Query(ctx, `SELECT m.username, m.joined, t.owner_name=m.username
 FROM members m JOIN teams t ON t.id=m.team WHERE t.id=$1 AND m.joined IS NOT NULL
 AND (t.owner_name=$2 OR m.username=$2) ORDER BY m.username`, id, user)
	if e != nil {
		problem(w, 503)
		return
	}
	defer rows.Close()
	names := []string{}
	since := []time.Time{}
	for rows.Next() {
		var name string
		var joined time.Time
		var owner bool
		if rows.Scan(&name, &joined, &owner) != nil {
			problem(w, 503)
			return
		}
		if owner || joined.Before(start) {
			joined = start
		}
		names = append(names, name)
		since = append(since, joined.UTC())
	}
	if rows.Err() != nil {
		problem(w, 503)
		return
	}
	if len(names) == 0 {
		problem(w, 403)
		return
	}
	events, e := a.source.Query(ctx, activitySQL, names, since, start, end)
	if e != nil {
		problem(w, 502)
		return
	}
	defer events.Close()
	list := []activity{}
	for events.Next() {
		var x activity
		if events.Scan(&x.User, &x.Day, &x.Project, &x.Editor, &x.Language, &x.Category, &x.Seconds, &x.Events, &x.Model, &x.InputTokens, &x.OutputTokens, &x.CachedTokens, &x.AIChanges, &x.HumanChanges, &x.TokenEvents) != nil {
			problem(w, 502)
			return
		}
		list = append(list, x)
	}
	if events.Err() != nil {
		problem(w, 502)
		return
	}
	if len(list) > 50000 {
		problem(w, 413)
		return
	}
	send(w, 200, map[string]any{"rows": list, "users": names, "from": start, "to": end})
}
