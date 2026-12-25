-- +goose Up
CREATE TABLE admins (
 username text PRIMARY KEY,
 granted_by text NOT NULL,
 created timestamptz NOT NULL DEFAULT now()
);
-- +goose Down
DROP TABLE admins;
