<p align="center">
  <img src=".github/assets/wordmark.svg" width="390" alt="Wakapi Teams">
</p>
<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/infolab-dev/wakapi-teams?color=6554df"></a>
  <a href="go.mod"><img alt="Go version" src="https://img.shields.io/github/go-mod/go-version/infolab-dev/wakapi-teams?logo=go"></a>
  <a href="frontend/package.json"><img alt="React" src="https://img.shields.io/badge/React-19-20232a?logo=react"></a>
  <a href="compose.yaml"><img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-4169e1?logo=postgresql&amp;logoColor=white"></a>
  <a href="https://github.com/infolab-dev/wakapi-teams/commits/main"><img alt="Latest commit" src="https://img.shields.io/github/last-commit/infolab-dev/wakapi-teams"></a>
</p>
<h3 align="center">Self-hosted team dashboards for Wakapi</h3>
<p align="center">
  <a href="https://teams.example.org">Sign in</a> ·
  <a href="#features">Features</a> ·
  <a href="#setup">Setup</a> ·
  <a href="#api">API</a> ·
  <a href="docs/operations.ru.md">Документация</a> ·
  <a href="https://github.com/infolab-dev/wakapi-teams/issues">Issues</a>
</p>
<p align="center">
  <img src=".github/assets/dashboard.png" width="900" alt="A sample team dashboard showing active hours, AI usage and activity by day">
  <br><sub>Example data · The dashboard interface is in Russian.</sub>
</p>

Wakapi Teams is an independent companion to [Wakapi](https://github.com/muety/wakapi). Keep your existing editor plugins and heartbeat endpoint. Teams reads a limited database view and stores membership, consent and report settings in its own PostgreSQL database.

<a id="features"></a>
## 🚀 Features

- **Consent and roles.** Invite by Wakapi username. Members choose which projects to share and whether leads and observers can see their activity.
- **Team activity.** Compare periods, filter by person or project and explore languages, editors and daily activity.
- **AI analytics.** Review model usage, token coverage and line changes. Set dated prices to estimate costs.
- **Git insights.** Compare commits, merges and time to first response across [configured repositories](docs/git.ru.md).
- **Reports.** Save personal filters and goals, download CSV or read scheduled summaries inside Teams.

<a id="setup"></a>
## 📦 Setup

The Gin API and River worker share one Go binary. Compose runs Goose and River migrations before starting both processes. See [architecture](docs/architecture.ru.md), [OpenAPI](docs/openapi.yaml) and [SQL queries](backend/db/queries).

The default deployment targets Linux amd64, Docker Compose, Go 1.27.5+ and Node.js 22. It expects a PostgreSQL-backed Wakapi 2.20.0 installation with a Docker network named `wakapi_default` and database host `wakapi-db-1`. Adjust [compose.yaml](compose.yaml) for other names.

### 1. Prepare the source

Clone this repository. From its root, connect to **the existing Wakapi database** as its owner. Create a dedicated role once, set a random hex password at the prompt, then load the [read-only view](scripts/source.sql).

```sh
git clone https://github.com/infolab-dev/wakapi-teams.git
cd wakapi-teams
docker exec -it wakapi-db-1 psql -U wakapi -d wakapi
```

```sql
CREATE ROLE teams_reader LOGIN CONNECTION LIMIT 8;
\password teams_reader
\q
```

```sh
docker exec -i wakapi-db-1 psql -X -1 -v ON_ERROR_STOP=1 -U wakapi -d wakapi < scripts/source.sql
cp .env.example .env
chmod 600 .env
```

### 2. Configure the instance

| Variable | Value |
|---|---|
| `OWNER` | Existing Wakapi username allowed to create teams |
| `WAKAPI_URL` | Trusted Wakapi HTTPS origin used to validate keys |
| `PUBLIC_URL` | Exact Teams HTTPS origin, without a trailing slash |
| `DB_PASSWORD` | New random hex password for the Teams database |
| `READER_PASSWORD` | Password set for the source role above |
| `PUBLIC_REPOSITORY` | Optional default public repository, e.g. `github:owner/repo` |
| `GIT_SOURCES` | JSON array of per-team repositories. See [configuration examples](docs/git.ru.md) |

Use separate passwords, for example two independent runs of `openssl rand -hex 32`. Keep the environment file outside version control.

### 3. Build and start

```sh
sh scripts/build.sh
docker compose up -d --wait
curl -fsS http://127.0.0.1:13001/api/health
```

Proxy your Teams HTTPS origin to that loopback port. Preserve the Host and Origin headers. Authentication uses a Secure cookie. Sign in with the owner's Wakapi API key, create a team and invite an existing user. Teams does not store that key.

## 🔀 Git providers

| Service | Hosted | Self-managed | First response |
|---|---|---|---|
| GitHub | GitHub.com | — | Submitted review |
| GitLab | GitLab.com | Yes, including subgroups | Non-system comment |
| Bitbucket | Cloud | — | Comment, approval or change request |
| Gitea | Gitea.com | Yes | Submitted review |

Owners can select a repository in the dashboard. Credentials stay on the server. Configure a read-only token for private repositories. Use the installation root without an API suffix for self-managed instances.

```dotenv
GIT_SOURCES='[{"id":"web","team":7,"provider":"gitlab","instance":"https://git.example.org","repo":"org/group/web"},{"id":"cli","team":7,"provider":"gitea","instance":"https://code.example.org","repo":"org/cli"}]'
```

The report requests one page per list, up to 100 items per page, and samples the latest five change requests for response time. See [the provider guide](docs/git.ru.md) for authentication and limitations.

<a id="api"></a>
## 🔌 API and exports

Owners can issue a read-only token for one team in **Расписание и доступ к API**. It expires after 30 days and can be revoked sooner.

```sh
curl -fsS -H "Authorization: Bearer $TEAMS_TOKEN" \
  "$PUBLIC_URL/api/v1/report?team=$TEAM_ID&days=7"
```

Use 1–90 days and add `&period=previous` for the prior period. Reports use UTC+7. CSV downloads reflect the selected filters.

## ❓ FAQ

**Do I need a WakaTime subscription?** No. Your clients continue to send activity to Wakapi.

**Why do totals differ from Wakapi?** Teams counts gaps of up to 120 seconds between consecutive events, clips intervals at midnight and applies sharing rules. These estimates describe activity and should not be used as a measure of productivity.

**What can the service read?** The database view exposes project and activity metadata for the installation. The app enforces membership and sharing restrictions. File paths, source code and prompt contents are excluded from the view. Treat the service host as trusted infrastructure.

## 🧪 Development

See [Contributing](CONTRIBUTING.md), [architecture](docs/architecture.ru.md), [requirements](docs/requirements.ru.md) and the [roadmap](docs/plan.ru.md).

A push to `main` runs the checks and deploys the production release. Pull requests run the checks only. The production GitHub environment holds the SSH settings; the server `.env` stays in place.

## 🙏 Acknowledgments

Thanks to [Wakapi](https://github.com/muety/wakapi) and the [WakaTime plugin community](https://github.com/wakatime) for the tracking ecosystem.

## 📄 License

[MIT](LICENSE) · Wakapi Teams contributors. Upstream projects retain their own licenses.
