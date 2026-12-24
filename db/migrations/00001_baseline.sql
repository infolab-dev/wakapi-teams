-- +goose Up
CREATE TABLE IF NOT EXISTS sessions (
 digest bytea PRIMARY KEY, username text NOT NULL, expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS teams (
 id serial PRIMARY KEY, name text NOT NULL, owner_name text NOT NULL, unique(owner_name,name)
);
CREATE TABLE IF NOT EXISTS members (
 team int REFERENCES teams ON DELETE CASCADE, username text NOT NULL,
 joined timestamptz, PRIMARY KEY(team,username)
);
ALTER TABLE teams ADD COLUMN IF NOT EXISTS organization text NOT NULL DEFAULT 'Основная';
ALTER TABLE members ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member' CHECK(role in ('member','lead','viewer'));
ALTER TABLE members ADD COLUMN IF NOT EXISTS projects text NOT NULL DEFAULT '*';
ALTER TABLE members ADD COLUMN IF NOT EXISTS delegated_at timestamptz;
CREATE TABLE IF NOT EXISTS audit (
 id bigserial PRIMARY KEY,team int NOT NULL REFERENCES teams ON DELETE CASCADE,
 actor text NOT NULL,action text NOT NULL,target text NOT NULL,created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS dashboards (
 team int, username text, name text, days int NOT NULL, person text NOT NULL,
 project text NOT NULL, hours int NOT NULL, PRIMARY KEY(team,username,name),
 FOREIGN KEY(team,username) REFERENCES members ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS prices (
 team int REFERENCES teams ON DELETE CASCADE, model text NOT NULL,
 effective date NOT NULL, input float8 NOT NULL, output float8 NOT NULL, cached float8 NOT NULL,
 PRIMARY KEY (team,model,effective)
);
CREATE TABLE IF NOT EXISTS integrations (
 team int PRIMARY KEY REFERENCES teams ON DELETE CASCADE,
 digest bytea UNIQUE,expires timestamptz, cadence int NOT NULL DEFAULT 0 CHECK(cadence IN (0,1,7))
);
CREATE TABLE IF NOT EXISTS editions (
 team int REFERENCES teams ON DELETE CASCADE,
 ending date NOT NULL,days int NOT NULL,PRIMARY KEY(team,ending,days)
);
