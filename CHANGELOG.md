# Changelog

Published versions are identified by Git tags and GitHub Releases.

## Unreleased

- Optional authenticator-app 2FA with local QR enrollment, one-time recovery codes, replay protection and session revocation.

## 0.2.0 — Task organization and quick workflows

- Consolidate list/board layout, completed tasks, sorting and filters into a compact View popover with instant changes and one reset.
- Add per-view sorting, grouping and date/priority filters while retaining project sections and existing themes. View preferences are scoped to the account and browser.
- Add persistent project sections, grouped lists and an optional drag-and-drop board; section deletion retains tasks. No additional hosting services.
- Add global task and project search, with keyboard access, title ranking, and matching across notes and tags.
- Add quick task capture from the sidebar and N shortcut, preserving the selected project/date and full task editor.
- Favorite projects and tags with one-click starred shortcuts, saved per account. Existing data remains unchanged.

## 0.1.0 — Initial release

- Simplify distribution to one Task Tie app image plus PostgreSQL.
- Keep signup, login, and private per-account task/project/tag workspaces; add a
  separate public demo mode with a finite signup budget and a sample-data warning.
- Add an optional free Render deployment profile with external PostgreSQL and no
  automatic production deployment.
- Add pull-request CI and explicit semantic-versioned release automation for
  Docker Hub, with a version-pinned Compose download.
- Support a main-only manual release request in GitHub Actions, which validates
  and tests source before creating the version tag.
- Include the MVP's Inbox, Today, Upcoming, projects, priorities, due dates,
  notes, recurring tasks, calendar, tags, and light/dark themes.
