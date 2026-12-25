# Contributing

Use a feature branch and describe the user-visible outcome in your pull request. Include tests for new providers, changes to permissions and reporting calculations. Keep credentials and real activity out of fixtures, logs and screenshots.

Run `sh scripts/build.sh` for a clean frontend build, Vitest, Playwright, Go tests, vet and cost calculation checks. For UI work against a local API, `npm --prefix frontend run dev` proxies `/api` to `TEAMS_API` or `http://127.0.0.1:8080`. With PostgreSQL tools in PATH, `sh scripts/check-db.sh` starts an isolated local cluster, exercises access rules, and checks a dump and restore. Write a local synthetic screenshot to `test-results/dashboard.png` with `node scripts/preview.mjs` after building, using a local Chrome installation.

The release and live browser scripts target a specific deployment. They are unnecessary for local development.
