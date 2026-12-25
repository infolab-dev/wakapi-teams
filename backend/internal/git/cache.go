package git

import (
	"crypto/sha256"
	"encoding/json"
	"time"

	"github.com/dgraph-io/ristretto/v2"
	"golang.org/x/sync/singleflight"
)

type Cache struct {
	data     *ristretto.Cache[string, Stats]
	requests singleflight.Group
}

func NewCache() (*Cache, error) {
	data, err := ristretto.NewCache(&ristretto.Config[string, Stats]{NumCounters: 10000, MaxCost: 1024, BufferItems: 64, IgnoreInternalCost: true})
	if err != nil {
		return nil, err
	}
	return &Cache{data: data}, nil
}
func (c *Cache) Close() { c.data.Close() }

// Include the team even for shared public sources. Never store plaintext credentials.
func cacheKey(team int, s Source, start time.Time) string {
	b, _ := json.Marshal([]any{team, s, start.Unix()})
	digest := sha256.Sum256(b)
	return string(digest[:])
}

func (c *Cache) Summary(team int, s Source, start time.Time, fetch func() (Stats, error)) (Stats, error) {
	key := cacheKey(team, s, start)
	v, err, _ := c.requests.Do(key, func() (any, error) {
		if hit, ok := c.data.Get(key); ok {
			return hit, nil
		}
		stats, err := fetch()
		if err == nil && !stats.Truncated {
			c.data.SetWithTTL(key, stats, 1, 45*time.Second)
		}
		return stats, err
	})
	if err != nil {
		return Stats{}, err
	}
	return v.(Stats), nil
}
