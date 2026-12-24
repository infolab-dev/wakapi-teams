-- name: SessionUser :one
SELECT username FROM sessions WHERE digest=$1 AND expires>now();
-- name: CreateSession :exec
INSERT INTO sessions (digest, username, expires) VALUES ($1,$2,now()+interval '12 hours');
-- name: EndSession :exec
DELETE FROM sessions WHERE digest=$1;
-- name: IsOwner :one
SELECT EXISTS (SELECT 1 FROM teams WHERE id=$1 AND owner_name=$2);
-- name: MemberRole :one
SELECT role FROM members WHERE team=$1 AND username=$2 AND joined IS NOT NULL;
-- name: IntegrationOwner :one
SELECT t.owner_name FROM teams t JOIN integrations i ON i.team=t.id WHERE t.id=$1 AND i.digest=$2 AND i.expires>now();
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
 (SELECT t.id,t.name,t.owner_name AS owner,m.joined,t.organization,m.role,m.projects,m.delegated_at,
 (SELECT json_agg(d ORDER BY name) FROM dashboards d WHERE d.team=t.id AND d.username=$1) AS views,
 CASE WHEN t.owner_name=$1 THEN (SELECT cadence FROM integrations WHERE team=t.id) END AS cadence,
 CASE WHEN t.owner_name=$1 THEN (SELECT expires FROM integrations WHERE team=t.id) END AS expires,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(ed ORDER BY ending DESC) FROM (SELECT ending,days FROM editions WHERE team=t.id ORDER BY ending DESC LIMIT 12) ed) END AS editions,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(p ORDER BY effective DESC) FROM prices p WHERE p.team=t.id) END AS prices,
 CASE WHEN t.owner_name=$1 THEN (SELECT json_agg(a ORDER BY a.id DESC) FROM (SELECT id,actor,action,target,created FROM audit WHERE team=t.id ORDER BY id DESC LIMIT 50) a) END AS history,
 CASE WHEN m.joined IS NOT NULL THEN (SELECT json_agg(json_build_object('user',n.username,'active',n.joined IS NOT NULL,'role',n.role) ORDER BY n.username)
 FROM members n WHERE n.team=t.id AND (n.joined IS NOT NULL OR t.owner_name=$1)) END AS members
 FROM teams t JOIN members m ON t.id=m.team WHERE m.username=$1) x;
-- name: CreateTeam :execrows
WITH t AS (INSERT INTO teams(name,owner_name) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id)
 INSERT INTO members(team,username,joined) SELECT id,$2,now() FROM t;
-- name: UpdateOrganization :execrows
UPDATE teams SET organization=$3 WHERE id=$1 AND owner_name=$2;
-- name: ShareAccess :execrows
UPDATE members SET delegated_at=now() WHERE team=$1 AND username=$2 AND joined IS NOT NULL AND role<>'viewer';
-- name: UnshareAccess :execrows
UPDATE members SET delegated_at=NULL WHERE team=$1 AND username=$2 AND joined IS NOT NULL AND role<>'viewer';
-- name: UpdateProjects :execrows
UPDATE members SET projects=$3 WHERE team=$1 AND username=$2 AND joined IS NOT NULL;
-- name: InviteMember :execrows
INSERT INTO members(team,username,role) SELECT id,$3,$4 FROM teams t WHERE id=$1 AND (owner_name=$2 OR ($4='member' AND EXISTS(SELECT 1 FROM members WHERE team=t.id AND username=$2 AND joined IS NOT NULL AND role='lead'))) ON CONFLICT DO NOTHING;
-- name: AcceptInvite :execrows
UPDATE members SET joined=now(),projects=$3 WHERE team=$1 AND username=$2 AND joined IS NULL;
-- name: RemoveMember :execrows
DELETE FROM members m USING teams t WHERE m.team=t.id AND t.id=$1 AND m.username=$3 AND m.username<>t.owner_name AND ($2=t.owner_name OR m.username=$2);
-- name: DeleteTeam :execrows
DELETE FROM teams WHERE id=$1 AND owner_name=$2;
-- name: EditionAllowed :one
SELECT EXISTS(SELECT 1 FROM editions e JOIN teams t ON t.id=e.team WHERE e.team=$1 AND t.owner_name=$2 AND ending::text=$3::text AND days=$4);
-- name: VisibleMembers :many
SELECT m.username,
 (CASE WHEN t.owner_name=$2 OR m.username=$2 THEN m.joined ELSE greatest(m.joined,m.delegated_at) END)::timestamptz AS since,
 (t.owner_name=m.username AND m.username=$2)::boolean AS owner,
 m.projects
 FROM members m JOIN teams t ON t.id=m.team
 JOIN members v ON v.team=m.team AND v.username=$2 AND v.joined IS NOT NULL
 WHERE t.id=$1 AND m.joined IS NOT NULL AND m.role<>'viewer'
 AND (t.owner_name=$2 OR m.username=$2 OR (v.role IN ('viewer','lead') AND m.delegated_at IS NOT NULL))
 ORDER BY m.username;
-- name: DeleteSavedReport :execrows
DELETE FROM dashboards WHERE team=$1 AND username=$2 AND name=$3;
-- name: SaveSavedReport :execrows
INSERT INTO dashboards (team,username,name,days,person,project,hours)
 SELECT members.team,members.username,$3,$4,$5,$6,$7 FROM members
 WHERE members.team=$1 AND members.username=$2 AND members.joined IS NOT NULL
 ON CONFLICT(team,username,name) DO UPDATE SET days=$4,person=$5,project=$6,hours=$7;
-- name: DeletePrice :execrows
DELETE FROM prices p USING teams t WHERE t.id=$1 AND t.owner_name=$2 AND p.team=t.id AND p.model=$3 AND p.effective=$4::text::date;
-- name: SavePrice :execrows
INSERT INTO prices (team,model,effective,input,output,cached)
 SELECT id,$3,$4::text::date,$5,$6,$7 FROM teams WHERE id=$1 AND owner_name=$2
 ON CONFLICT(team,model,effective) DO UPDATE SET input=$5,output=$6,cached=$7;
-- name: IssueToken :execrows
INSERT INTO integrations(team,digest,expires) SELECT id,$3,now()+interval '30 days' FROM teams WHERE id=$1 AND owner_name=$2
 ON CONFLICT(team) DO UPDATE SET digest=excluded.digest,expires=excluded.expires;
-- name: RevokeToken :execrows
UPDATE integrations SET digest=null,expires=null FROM teams WHERE id=$1 AND team=id AND owner_name=$2;
-- name: SetCadence :execrows
INSERT INTO integrations(team,cadence) SELECT id,$3 FROM teams WHERE id=$1 AND owner_name=$2 ON CONFLICT(team) DO UPDATE SET cadence=excluded.cadence;
