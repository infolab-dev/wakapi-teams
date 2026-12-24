# Contributing

Use a feature branch and describe the user-visible outcome in your pull request. Include tests for new providers, changes to permissions and reporting calculations. Keep credentials and real activity out of fixtures, logs and screenshots.

Run `sh ops/build.sh` for a clean frontend build, Go tests, vet and cost calculation checks. With PostgreSQL tools in PATH, `sh ops/check-db.sh` starts an isolated local cluster, exercises access rules, and checks a dump and restore. Refresh the synthetic screenshot with `node ops/preview.mjs` after building, using a local Chrome installation.

The release and live browser scripts target a specific deployment. They are unnecessary for local development.
