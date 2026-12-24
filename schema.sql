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
