# Changelog

Published versions are identified by Git tags and GitHub Releases. There have
been no versioned releases yet.

## Unreleased

- Simplify distribution to one Task Tie app image plus PostgreSQL.
- Keep signup, login, and private per-account task/project/tag workspaces; add a
  separate public demo mode with a finite signup budget and a sample-data warning.
- Add an optional free Render deployment profile with external PostgreSQL and no
  automatic production deployment.
- Add pull-request CI and explicit semantic-versioned release automation for
  Docker Hub, with a version-pinned Compose download.
