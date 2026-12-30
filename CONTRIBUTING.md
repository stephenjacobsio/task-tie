# Contributing

Use GitHub Flow: create short-lived `feature/*`, `fix/*`, or `chore/*` branches
from current `main`, make focused changes, run the checks in the README, and
open a pull request. Wait for CI before merging. No long-lived develop/release
branches are used.

Use Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`,
`chore:`, `ci:`, `build:`, or `perf:`. Add an optional scope (e.g.
`fix(auth): preserve secure session`). Mark breaking changes with `!` or a
`BREAKING CHANGE:` footer. Include reproduction steps, test evidence, and
upgrade or data impacts in each PR.

Do not commit secrets, database backups, or personal demo data. Publishing is
independent of merging; see [RELEASING.md](RELEASING.md).
