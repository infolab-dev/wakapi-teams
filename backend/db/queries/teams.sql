-- name: SessionUser :one
SELECT username FROM sessions WHERE digest=$1 AND expires>now();
-- name: CreateSession :exec
INSERT INTO sessions (digest, username, expires) VALUES ($1,$2,now()+interval '12 hours');
-- name: EndSession :exec
DELETE FROM sessions WHERE digest=$1;
-- name: MemberRole :one
SELECT role FROM members WHERE team=$1 AND username=$2 AND joined IS NOT NULL;
-- name: IntegrationOwner :one
SELECT m.username FROM integrations i
JOIN teams t ON t.id=i.team
JOIN members m ON m.team=t.id AND m.joined IS NOT NULL AND m.role='lead'
WHERE i.team=$1 AND i.digest=$2 AND i.expires>now()
ORDER BY (m.username=t.owner_name) DESC, m.username
LIMIT 1;
-- name: LogAction :exec
INSERT INTO audit(team,actor,action,target) VALUES ($1,$2,$3,$4);
-- name: CreateEditions :exec
INSERT INTO editions(team,ending,days)
 SELECT team,CASE WHEN cadence=7 THEN date_trunc('week',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date ELSE (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date END,cadence
 FROM integrations WHERE cadence>0 ON CONFLICT DO NOTHING;
-- name: RemoveOldEditions :exec
DELETE FROM editions WHERE ending<current_date-90;
-- name: RemoveExpiredSessions :exec
DELETE FROM sessions WHERE expires<=now();
-- name: RemoveExpiredTokens :exec
UPDATE integrations SET digest=null,expires=null WHERE expires<=now();
-- name: RemoveOldAudit :exec
DELETE FROM audit WHERE created<now()-interval '180 days';
-- name: ProfileTeams :one
SELECT coalesce(json_agg(x ORDER BY id),'[]')::text FROM
 (SELECT t.id,t.name,t.owner_name AS owner,
  coalesce(m.joined, CASE WHEN sqlc.arg(admin)::boolean THEN now() END) AS joined,
  t.organization,
  CASE WHEN sqlc.arg(admin)::boolean THEN 'lead' ELSE m.role END AS role,
  coalesce(m.projects, '*') AS projects,
 (SELECT json_agg(d ORDER BY name) FROM dashboards d WHERE d.team=t.id AND d.username=sqlc.arg(username)) AS views,
 CASE WHEN sqlc.arg(admin)::boolean OR m.role='lead' THEN (SELECT cadence FROM integrations WHERE team=t.id) END AS cadence,
 CASE WHEN sqlc.arg(admin)::boolean OR m.role='lead' THEN (SELECT expires FROM integrations WHERE team=t.id) END AS expires,
 CASE WHEN sqlc.arg(admin)::boolean OR m.role='lead' THEN (SELECT json_agg(ed ORDER BY ending DESC) FROM (SELECT ending,days FROM editions WHERE team=t.id ORDER BY ending DESC LIMIT 12) ed) END AS editions,
 CASE WHEN sqlc.arg(admin)::boolean OR m.role='lead' THEN (SELECT json_agg(a ORDER BY a.id DESC) FROM (SELECT id,actor,action,target,created FROM audit WHERE team=t.id ORDER BY id DESC LIMIT 50) a) END AS history,
 CASE WHEN m.joined IS NOT NULL OR sqlc.arg(admin)::boolean THEN (SELECT json_agg(json_build_object('user',n.username,'active',n.joined IS NOT NULL,'role',n.role) ORDER BY n.username)
 FROM members n WHERE n.team=t.id AND (n.joined IS NOT NULL OR sqlc.arg(admin)::boolean OR m.role='lead')) END AS members
 FROM teams t
 LEFT JOIN members m ON t.id=m.team AND m.username=sqlc.arg(username)
 WHERE m.username IS NOT NULL OR sqlc.arg(admin)::boolean) x;
-- name: CreateTeam :execrows
WITH t AS (INSERT INTO teams(name,owner_name) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id)
 INSERT INTO members(team,username,role,joined) SELECT id,$2,'lead',now() FROM t;
-- name: UpdateOrganization :execrows
UPDATE teams SET organization=sqlc.arg(organization) WHERE id=sqlc.arg(id) AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members WHERE members.team=teams.id AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
 )
);
-- name: UpdateProjects :execrows
UPDATE members SET projects=$3 WHERE team=$1 AND username=$2 AND joined IS NOT NULL;
-- name: InviteMember :execrows
INSERT INTO members(team,username,role)
SELECT sqlc.arg(id), sqlc.arg(invitee), sqlc.arg(role)
WHERE sqlc.arg(role) IN ('member','lead') AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members actor WHERE actor.team=sqlc.arg(id) AND actor.username=sqlc.arg(username) AND actor.joined IS NOT NULL AND actor.role='lead'
 )
) ON CONFLICT DO NOTHING;
-- name: AcceptInvite :execrows
UPDATE members SET joined=now(),projects=$3 WHERE team=$1 AND username=$2 AND joined IS NULL;
-- name: RemoveMember :execrows
DELETE FROM members m
WHERE m.team=sqlc.arg(id) AND m.username=sqlc.arg(target)
AND (
 m.joined IS NULL OR m.role<>'lead' OR (
  SELECT count(*) FROM members x WHERE x.team=m.team AND x.role='lead' AND x.joined IS NOT NULL
 ) > 1
)
AND (
 m.username=sqlc.arg(username)
 OR sqlc.arg(admin)::boolean
 OR EXISTS (
  SELECT 1 FROM members v WHERE v.team=m.team AND v.username=sqlc.arg(username) AND v.joined IS NOT NULL AND v.role='lead'
 )
);
-- name: DeleteTeam :execrows
DELETE FROM teams WHERE id=sqlc.arg(id) AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members WHERE members.team=teams.id AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
 )
);
-- name: EditionAllowed :one
SELECT EXISTS(
 SELECT 1 FROM editions e
 WHERE e.team=sqlc.arg(id) AND e.ending::text=sqlc.arg(ending)::text AND e.days=sqlc.arg(days)
 AND (
  sqlc.arg(admin)::boolean OR EXISTS (
   SELECT 1 FROM members WHERE members.team=e.team AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
  )
 )
);
-- name: VisibleMembers :many
SELECT m.username, m.joined::timestamptz AS since, m.projects
FROM members m
WHERE m.team=sqlc.arg(id) AND m.joined IS NOT NULL
AND (
 m.username=sqlc.arg(username)
 OR sqlc.arg(admin)::boolean
 OR EXISTS (
  SELECT 1 FROM members v WHERE v.team=m.team AND v.username=sqlc.arg(username) AND v.joined IS NOT NULL AND v.role='lead'
 )
)
ORDER BY m.username;
-- name: DeleteSavedReport :execrows
DELETE FROM dashboards WHERE team=$1 AND username=$2 AND name=$3;
-- name: SaveSavedReport :execrows
INSERT INTO dashboards (team,username,name,days,person,project,hours)
 SELECT members.team,members.username,$3,$4,$5,$6,$7 FROM members
 WHERE members.team=$1 AND members.username=$2 AND members.joined IS NOT NULL
 ON CONFLICT(team,username,name) DO UPDATE SET days=$4,person=$5,project=$6,hours=$7;
-- name: IssueToken :execrows
INSERT INTO integrations(team,digest,expires)
SELECT id, sqlc.arg(digest), now()+interval '30 days' FROM teams WHERE id=sqlc.arg(id) AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members WHERE members.team=teams.id AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
 )
)
ON CONFLICT(team) DO UPDATE SET digest=excluded.digest,expires=excluded.expires;
-- name: RevokeToken :execrows
UPDATE integrations SET digest=null,expires=null WHERE integrations.team=sqlc.arg(id) AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members WHERE members.team=integrations.team AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
 )
);
-- name: SetCadence :execrows
INSERT INTO integrations(team,cadence)
SELECT id, sqlc.arg(cadence) FROM teams WHERE id=sqlc.arg(id) AND (
 sqlc.arg(admin)::boolean OR EXISTS (
  SELECT 1 FROM members WHERE members.team=teams.id AND members.username=sqlc.arg(username) AND members.joined IS NOT NULL AND members.role='lead'
 )
)
ON CONFLICT(team) DO UPDATE SET cadence=excluded.cadence;
