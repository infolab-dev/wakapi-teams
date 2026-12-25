#!/bin/sh
set -eu
# Isolated Unix socket, no TCP listener. Does not access the user's running DB.
dir=$(mktemp -d)
trap 'pg_ctl -D "$dir/data" -m fast stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
initdb -D "$dir/data" --encoding=UTF8 --locale=C -A trust >/dev/null
pg_ctl -D "$dir/data" -o "-k $dir -c listen_addresses='' " -l "$dir/server.log" -w start
export PGHOST="$dir"
createdb teams_qa
TEAMS_TEST_DSN="dbname=teams_qa host=$dir sslmode=disable" go test -v -run TestIsolation -count=1 ./backend/internal/httpapi
pg_dump -Fc -f "$dir/test.dump" teams_qa
createdb restored
pg_restore --exit-on-error -d restored "$dir/test.dump"
test "$(psql -XAt restored -c 'SELECT count(*) FROM teams')" = 2
echo 'Restore OK'
