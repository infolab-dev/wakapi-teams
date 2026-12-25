-- +goose Up
UPDATE members SET role='member' WHERE role='viewer';
UPDATE members m SET role='lead'
FROM teams t
WHERE m.team=t.id AND m.username=t.owner_name AND m.joined IS NOT NULL;
ALTER TABLE members DROP CONSTRAINT IF EXISTS members_role_check;
ALTER TABLE members ADD CONSTRAINT members_role_check CHECK (role IN ('member','lead'));
-- +goose Down
ALTER TABLE members DROP CONSTRAINT IF EXISTS members_role_check;
ALTER TABLE members ADD CONSTRAINT members_role_check CHECK (role IN ('member','lead','viewer'));
