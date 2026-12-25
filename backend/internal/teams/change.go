package teams

import (
	"context"
	"errors"
	"strings"

	"github.com/infolab-dev/wakapi-teams/backend/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Change struct {
	Action string `json:"action"`
	Value  string `json:"value"`
	Role   string `json:"role"`
	Team   int    `json:"team"`
}

var (
	ErrDenied   = errors.New("team change denied")
	ErrConflict = errors.New("team change conflict")
	ErrWrite    = errors.New("team change write failed")
	ErrStore    = errors.New("team change store failed")
)

func Apply(ctx context.Context, pool *pgxpool.Pool, owner, user string, c Change) error {
	c.Value = strings.TrimSpace(c.Value)
	tx, err := pool.Begin(ctx)
	if err != nil {
		return ErrStore
	}
	defer tx.Rollback(ctx)
	q := store.New(tx)
	n, err := mutate(ctx, q, owner, user, c)
	if err != nil {
		return ErrWrite
	}
	if n == 0 {
		if !allowed(owner, user, c) {
			return ErrDenied
		}
		return ErrConflict
	}
	if c.Action != "delete" && c.Action != "create" {
		target := c.Value
		if c.Action == "privacy" || c.Action == "accept" || c.Action == "share" || c.Action == "unshare" {
			target = user
		}
		if err = q.LogAction(ctx, store.LogActionParams{Team: int32(c.Team), Actor: user, Action: c.Action, Target: target}); err != nil {
			return ErrStore
		}
	}
	if tx.Commit(ctx) != nil {
		return ErrStore
	}
	return nil
}

func allowed(owner, user string, c Change) bool {
	switch c.Action {
	case "create":
		return user == owner && c.Value != ""
	case "org":
		return c.Value != ""
	case "share", "unshare", "delete":
		return true
	case "privacy":
		return c.Value != ""
	case "invite":
		role := c.Role
		if role == "" {
			role = "member"
		}
		return (role == "member" || role == "lead" || role == "viewer") && c.Value != "" && c.Value != user
	case "accept":
		return c.Value != ""
	case "remove":
		return true
	}
	return false
}

func mutate(ctx context.Context, q *store.Queries, owner, user string, c Change) (int64, error) {
	id := int32(c.Team)
	switch c.Action {
	case "create":
		if user != owner || c.Value == "" {
			return 0, nil
		}
		return q.CreateTeam(ctx, store.CreateTeamParams{Name: c.Value, Username: user})
	case "org":
		if c.Value == "" {
			return 0, nil
		}
		return q.UpdateOrganization(ctx, store.UpdateOrganizationParams{ID: id, OwnerName: user, Organization: c.Value})
	case "share":
		return q.ShareAccess(ctx, store.ShareAccessParams{Team: id, Username: user})
	case "unshare":
		return q.UnshareAccess(ctx, store.UnshareAccessParams{Team: id, Username: user})
	case "privacy":
		if c.Value == "" {
			return 0, nil
		}
		return q.UpdateProjects(ctx, store.UpdateProjectsParams{Team: id, Username: user, Projects: c.Value})
	case "invite":
		role := c.Role
		if role == "" {
			role = "member"
		}
		if role != "member" && role != "lead" && role != "viewer" || c.Value == "" || c.Value == user {
			return 0, nil
		}
		return q.InviteMember(ctx, store.InviteMemberParams{ID: id, OwnerName: user, Username: c.Value, Role: role})
	case "accept":
		if c.Value == "" {
			return 0, nil
		}
		return q.AcceptInvite(ctx, store.AcceptInviteParams{Team: id, Username: user, Projects: c.Value})
	case "remove":
		return q.RemoveMember(ctx, store.RemoveMemberParams{ID: id, OwnerName: user, Username: c.Value})
	case "delete":
		return q.DeleteTeam(ctx, store.DeleteTeamParams{ID: id, OwnerName: user})
	}
	return 0, nil
}
