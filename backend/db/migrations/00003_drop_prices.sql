-- +goose Up
DROP TABLE IF EXISTS prices;
-- +goose Down
CREATE TABLE IF NOT EXISTS prices (
 team int REFERENCES teams ON DELETE CASCADE, model text NOT NULL,
 effective date NOT NULL, input float8 NOT NULL, output float8 NOT NULL, cached float8 NOT NULL,
 PRIMARY KEY (team,model,effective)
);
