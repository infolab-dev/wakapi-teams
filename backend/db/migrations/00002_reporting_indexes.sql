-- +goose Up
CREATE INDEX IF NOT EXISTS members_lookup_user ON members(username,team);
CREATE INDEX IF NOT EXISTS teams_audit_by_id ON audit(team,id DESC);
CREATE INDEX IF NOT EXISTS teams_audit_retention ON audit(created);
-- +goose Down
DROP INDEX IF EXISTS members_lookup_user;
DROP INDEX IF EXISTS teams_audit_by_id;
DROP INDEX IF EXISTS teams_audit_retention;
