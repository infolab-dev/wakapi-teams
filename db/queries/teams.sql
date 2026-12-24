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
