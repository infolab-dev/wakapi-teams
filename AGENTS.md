# Wakapi Teams

These instructions apply to the whole repository. Read [CONTRIBUTING.md](CONTRIBUTING.md)
and [the architecture guide](docs/architecture.ru.md) before changing the design.

## Project layout

- `backend/cmd/teams` builds one Go binary. Its default mode serves the Gin API and embedded React app.
  The `migrate` and `worker` commands run database migrations and River jobs separately.
- `backend/internal/httpapi` owns routes, sessions and access checks. Keep the route definitions
  and [OpenAPI contract](docs/openapi.yaml) in sync.
- `backend/internal/teams` applies membership and consent changes.
- `backend/internal/analytics` calculates reports. Keep time windows, consent boundaries and
  project filters consistent across interactive and scheduled reports.
- `backend/internal/git` contains provider adapters. Use mocked responses for provider tests.
- `backend/internal/jobs` runs periodic work. Make jobs safe to retry and test repeated execution.
- `frontend/` contains the Vite, React and TypeScript sources and `frontend/package.json`. Edit sources directly.
  The build generates `frontend/dist/` and the root `teams` binary. Keep both out of commits.
- `scripts/` holds local build, database checks and the synthetic preview.
  `deploy/` holds the release and live browser scripts.

## Data and access

- Teams owns its PostgreSQL database. Read Wakapi activity only through the restricted
  source view. Never run Teams migrations against the Wakapi database.
- Add numbered Goose migrations in `backend/db/migrations/`. Preserve applied migrations and
  check upgrades from the previous schema as well as fresh installs.
- Edit SQL in `backend/db/queries/`, run `sqlc generate -f backend/sqlc.yaml` and
  `sqlc diff -f backend/sqlc.yaml`, and commit the generated changes in
  `backend/internal/store/` with their source. Use parameterized queries with pgx.
- Check team membership, role and consent on the server. Test denied requests, access
  across teams and revocation. Preserve same-origin checks and secure session cookies.
- Resolve Git destinations from operator configuration. Verify ownership before cache
  access. Keep cached summaries isolated by team, source, credentials and period.
- Use synthetic fixtures. Keep credentials, cookies, private repository names, real
  activity, personal paths and deployment details out of commits, logs and screenshots.
  Document new settings with placeholders in `.env.example`.

## Local verification

Run commands from the repository root. Use the Go version in `go.mod`, Node.js 22
and npm. Install PostgreSQL command-line tools for database checks.

- Format changed Go files with `gofmt`. Follow the existing style for TypeScript and React.
- Run `sh scripts/build.sh` for code changes. It installs locked frontend dependencies,
  builds assets, checks cost calculations, runs Go tests and vet, and builds for Linux amd64.
- Run `sh scripts/check-db.sh` for changes to SQL, permissions, reports or jobs. It creates
  a temporary local cluster and tests isolation, migrations, background work and restore.
- Run `go test -race ./...` for concurrency changes. For UI changes, check desktop
  and mobile layouts with synthetic data. Use `node scripts/preview.mjs` to write a local screenshot under `test-results/`.
- For documentation-only changes, check referenced paths and commands and run
  `git diff --cached --check` after staging.

## Delivery

Keep changes focused. Review the staged diff for unrelated files and sensitive data.
Report the checks performed and any gaps. Follow the requested branch and release workflow.
A push to `main` runs CI and then Production VPS Deploy through the `production` GitHub
environment. Keep the deploy key and server `.env` out of the repository.
`deploy/release.sh` is the manual release. It reads `TEAMS_SSH_HOST`,
`TEAMS_DEPLOY_PATH` and `TEAMS_PUBLIC_URL`. `deploy/browser.mjs`
uses live credentials and creates temporary data. Run these scripts only for authorized
release or live verification tasks.
