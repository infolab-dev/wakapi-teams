package analytics

import (
	"context"
	"sort"
	"time"
)

type Developer struct {
	Username string `json:"username"`
	Seconds  int64  `json:"seconds"`
	AIShare  *int   `json:"aiShare"`
}

func (a Service) Developers(ctx context.Context, now time.Time) ([]Developer, error) {
	if now.IsZero() {
		now = time.Now()
	}
	rows, err := a.Source.Query(ctx, `SELECT DISTINCT user_id FROM teams_stats.events WHERE user_id <> '' ORDER BY 1`)
	if err != nil {
		return nil, Fault{502}
	}
	defer rows.Close()
	names := []string{}
	for rows.Next() {
		var name string
		if rows.Scan(&name) != nil {
			return nil, Fault{502}
		}
		names = append(names, name)
	}
	if rows.Err() != nil {
		return nil, Fault{502}
	}
	start, end := WeekWindow(now)
	report, err := a.collect(ctx, adminSQL, start, end, nil, nil)
	if err != nil {
		return nil, err
	}
	seconds := map[string]int64{}
	coding := map[string]int64{}
	ai := map[string]int64{}
	for _, row := range report.Rows {
		seconds[row.User] += row.Seconds
		if row.Category == "coding" || row.Category == "ai coding" {
			coding[row.User] += row.Seconds
		}
		if row.Category == "ai coding" {
			ai[row.User] += row.Seconds
		}
	}
	list := make([]Developer, 0, len(names))
	for _, name := range names {
		item := Developer{Username: name, Seconds: seconds[name]}
		if coding[name] > 0 {
			share := int((100 * ai[name]) / coding[name])
			item.AIShare = &share
		}
		list = append(list, item)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Seconds != list[j].Seconds {
			return list[i].Seconds > list[j].Seconds
		}
		return list[i].Username < list[j].Username
	})
	return list, nil
}
