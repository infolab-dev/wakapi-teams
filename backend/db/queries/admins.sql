-- name: IsAdmin :one
SELECT EXISTS(SELECT 1 FROM admins WHERE username=$1);
-- name: ListAdmins :many
SELECT username FROM admins ORDER BY username;
-- name: GrantAdmin :execrows
INSERT INTO admins(username, granted_by) VALUES ($1, $2) ON CONFLICT DO NOTHING;
-- name: RevokeAdmin :execrows
DELETE FROM admins WHERE username=$1;
