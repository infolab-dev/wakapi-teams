#!/bin/sh
set -eu
: "${TEAMS_SSH_HOST:?set TEAMS_SSH_HOST}"
: "${TEAMS_DEPLOY_PATH:?set TEAMS_DEPLOY_PATH}"
: "${TEAMS_PUBLIC_URL:?set TEAMS_PUBLIC_URL}"
test -z "$(git status --porcelain)"
sh scripts/build.sh
test -z "$(git status --porcelain)"
git push origin HEAD:main
rev=$(git rev-parse HEAD)
tar -czf - teams compose.yaml | ssh "$TEAMS_SSH_HOST" "set -eu; umask 077; cd '$TEAMS_DEPLOY_PATH'; mkdir -p releases/$rev; tar xzf - -C releases/$rev; chmod 755 releases/$rev/teams; sudo docker compose --env-file .env -f releases/$rev/compose.yaml up -d --wait --wait-timeout 120; curl -fsS http://127.0.0.1:13001/api/health | grep $rev; ln -sfn releases/$rev current"
curl -fsS --retry 3 "$TEAMS_PUBLIC_URL/api/health" | grep "$rev"
