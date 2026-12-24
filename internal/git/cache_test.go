package git

import (
	"errors"
	"testing"
	"time"
)

func TestSummaryCache(t *testing.T) {
	c, err := NewCache()
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	var calls int
	fetch := func() (Stats, error) { calls++; return Stats{Commits: calls}, nil }
	s := Source{Provider: "github", ID: "default", Repo: "org/example"}
	start := time.Unix(123, 0)
	check := func(team int, when time.Time, want int) {
		t.Helper()
		v, e := c.Summary(team, s, when, fetch)
		if e != nil || v.Commits != want {
			t.Fatalf("got %v %v want %d", v, e, want)
		}
		c.data.Wait()
	}
	check(1, start, 1)
	check(1, start, 1)
	check(2, start, 2)
	check(1, start.Add(time.Hour), 3)
	s.Token = "rotated"
	check(1, start, 4)
	_, _ = c.Summary(3, s, start, func() (Stats, error) { return Stats{}, errors.New("upstream") })
	c.data.Wait()
	_, _ = c.Summary(3, s, start, func() (Stats, error) { return Stats{Truncated: true}, nil })
	c.data.Wait()
	check(3, start, 5)
}
