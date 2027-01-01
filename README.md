# Task Tie

A simple, self-hosted task manager for organizing tasks, projects, and daily plans.

## Features

- Inbox, Today, Upcoming, and custom projects
- Task priorities, due dates, notes, recurring tasks, and calendar
- Tags and task filtering
- Favorite projects and tags using the star next to their names. Pinned shortcuts appear in the sidebar, sync with your signed-in account, and never copy or move tasks.
- Project sections and optional board view with drag-and-drop task moves; use the editor to move tasks with a keyboard
- Compact View menu with instant changes: switch project list/board layouts, toggle completed tasks, filter by tag, and sort by due date, priority, name or creation date; group cross-project task lists by project, due date or priority; filter by due date and priority. Preferences are remembered per account and view in the current browser. Project lists and boards retain their section grouping.
- Global task/project search (Ctrl/Cmd+K), including notes and tags
- Quick task capture (N or sidebar Add task); press Enter to save or choose More options
- Account signup, login, and private per-account workspaces
- Optional authenticator-app two-factor authentication (TOTP) with single-use recovery codes
- Light and dark modes

**Architecture:** The React frontend and ASP.NET Core API run together in one app
container. PostgreSQL runs separately and is not published on the host network.
Tasks, projects, tags, accounts, password hashes and encrypted authenticator seeds
live in the database; session encryption keys are stored in a separate named
volume. HTTPS is required for public hosting. No cloud service is needed for local development or self-hosting.

## Self-host with Docker Compose

Install Docker Desktop (or Docker Engine and Compose). Download the Compose bundle
from [GitHub Releases](https://github.com/stephenjacobsio/task-tie/releases),
extract it, and open that directory:

```bash
cp .env.example .env
# Edit .env and set POSTGRES_PASSWORD to your own strong password.
docker compose up -d
```

Visit [http://localhost:8080](http://localhost:8080), select **Create an account**,
and sign in. The same port is reachable over your trusted private LAN. PostgreSQL
is not exposed. Never forward the plain HTTP port to the Internet; for a public
installation put HTTPS in front of the app, block direct public access to port
8080, set `ALLOW_INSECURE_LOCAL_COOKIES=false` and `TRUST_HTTPS_PROXY=true`.
The trusted proxy must overwrite incoming forwarded headers; do not enable this
setting when clients can reach the app directly.

The Compose file pulls the published image from
[Docker Hub](https://hub.docker.com/r/rootiovo/task-tie). A release bundle pins
an exact version in its `.env.example`. The source checkout defaults to
`latest` for convenience. Before the first published release, build from the
source checkout instead:

```bash
git clone https://github.com/stephenjacobsio/task-tie.git
cd task-tie
cp .env.example .env
# Set POSTGRES_PASSWORD in .env.
docker compose -f compose.yaml -f compose.build.yaml up -d --build
```

To stop Task Tie, run `docker compose down`. Do not use `down -v` on a real
installation; it deletes the database and session volumes.


### Copy-and-paste Compose example

If you prefer to create the files yourself, save this as `compose.yaml` (the same
configuration is in [the repository](compose.yaml)). It runs Task Tie and a private
PostgreSQL database with persistent volumes and health checks.

```yaml
services:
  tasktie:
    image: ${TASKTIE_IMAGE:-rootiovo/task-tie}:${TASKTIE_VERSION:-latest}
    ports:
      - "${TASKTIE_PORT:-8080}:8080"
    environment:
      ConnectionStrings__TaskTie: Host=database;Database=tasktie;Username=tasktie
      Database__Password: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
      ASPNETCORE_FORWARDEDHEADERS_ENABLED: "${TRUST_HTTPS_PROXY:-false}"
      Authentication__AllowInsecureLocalCookies: "${ALLOW_INSECURE_LOCAL_COOKIES:-true}"
      Authentication__KeysPath: /app/keys
    volumes:
      - tasktie_keys:/app/keys
    depends_on:
      database:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "--fail", "http://localhost:8080/api/health"]
      interval: 10s
      timeout: 5s
      retries: 12
    restart: unless-stopped
  database:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB: tasktie
      POSTGRES_USER: tasktie
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
    volumes:
      - tasktie_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U tasktie -d tasktie"]
      interval: 5s
      timeout: 5s
      retries: 12
    restart: unless-stopped
volumes:
  tasktie_data:
  tasktie_keys:
```

In the same directory, create a `.env` file with your own strong database password
and the version you want to run (use a published release tag without the `v`):

```dotenv
POSTGRES_PASSWORD=replace-with-your-own-strong-password
TASKTIE_VERSION=0.2.0
```

Start the services with `docker compose up -d` and open
[http://localhost:8080](http://localhost:8080). Keep the same database password
and volumes when upgrading. Do not commit your `.env` file.

### Account security

Open the avatar menu → **Security settings** → **Set up two-factor authentication**.
Confirm your password, scan the QR code locally with a TOTP-compatible authenticator
(e.g. Apple Passwords, Google Authenticator, Microsoft Authenticator or Aegis), and enter
its six-digit code. Save the ten one-time recovery codes privately; they cannot be
retrieved later. On your next sign-in, enter your password, then an authenticator code
or an unused recovery code. A newly used authenticator code cannot be reused; wait
for the app's next code if necessary.

To turn 2FA off, open Security settings and confirm your password and a fresh
authenticator code or a recovery code. Enabling or disabling 2FA invalidates
other signed-in sessions. The first upgrade introducing this feature also requires
existing sessions to sign in again; accounts and workspace data are retained.

No external QR service, email service, or subscription is required. Docker Compose
already persists the ASP.NET Data Protection keys in `tasktie_keys`; keep and
privately back up this volume **along with** the PostgreSQL database. A database
backup alone cannot restore encrypted authenticator secrets. On a native or
ephemeral host, configure a durable `Authentication__KeysPath` or a stable private
`Authentication__MfaKey` containing 32 random bytes encoded as Base64 (generate
with `openssl rand -base64 32`). Never share or reset this secret independently of
the database. If neither is configured, enrollment is unavailable. Recovery codes
can still be used if an encrypted authenticator key becomes unavailable, but
keep a secure backup to prevent account lockout.

### Upgrade or rollback

1. Back up PostgreSQL (e.g. `docker compose exec -T database pg_dump -U tasktie tasktie > tasktie-backup.sql`).
2. Keep your existing `.env` password and named volumes; set `TASKTIE_VERSION` to the new exact release.
3. Run `docker compose pull && docker compose up -d --remove-orphans`.

The new Compose file replaces the older split frontend/API containers but retains
the `tasktie_data` and `tasktie_keys` volume names. Use the same Compose project
name (normally the directory name). Never change PostgreSQL's major version as
part of a routine app upgrade. PostgreSQL ignores password initialization settings
for an existing data volume, so use your original password (including an old
local-development default if applicable) until you rotate it in PostgreSQL.

On rollback, pin the earlier exact image only if the database schema is compatible.
After using project sections or 2FA, restore a matching backup before downgrading
to an image that does not understand these features. Never downgrade to an image
without 2FA while it remains enabled, because the older app only checks passwords.
If it is not, restore the matching backup; never delete the live database as a
rollback shortcut.

## Develop locally

Install the .NET 10 SDK, Node.js 22+, and PostgreSQL 17. Docker is optional; use
a native local PostgreSQL installation or start only the database with Compose.
Choose a disposable database for tests.

```bash
git clone https://github.com/stephenjacobsio/task-tie.git
cd task-tie
cp .env.example .env
# Edit .env with a password; start just PostgreSQL bound to your own machine.
docker compose -f compose.yaml -f compose.dev.yaml up -d database
```

For local PostgreSQL, create a database named `tasktie` and a login role named
`tasktie` that owns it. Use your own local connection details below. The API
initializes and upgrades its schema idempotently at startup; no separate EF
migration command is required by this project. Legacy unowned task/project rows
are preserved and are never silently assigned to a new signup.

**Backend** (terminal 1, from the root):

```bash
Authentication__AllowInsecureLocalCookies=true \
Authentication__KeysPath="$HOME/.tasktie-dev-keys" \
ConnectionStrings__TaskTie='Host=localhost;Database=tasktie;Username=tasktie;Password=your_password' \
dotnet run --project api/TaskTie.Api.csproj --urls http://localhost:5030
```

**Frontend** (terminal 2):

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Visit [http://localhost:5173](http://localhost:5173). Vite forwards `/api`
to localhost:5030, so hot reload and .NET debugger breakpoints do not require a
prebuilt image.

**Build and test** (repository root):

```bash
dotnet build api/TaskTie.Api.csproj
npm --prefix frontend test
npm --prefix frontend run build
python3 .github/scripts/test_release.py
```

API integration tests create synthetic accounts and tasks, exercise registration,
CSRF, login and workspace isolation, and verify calendar, recurrence, projects,
tags, and clearing completed tasks. The Compose smoke below also checks 2FA
enrollment, recovery codes, replay protection and restarts. Run them only against a disposable database:

```bash
TASKTIE_TEST_DB_DISPOSABLE=1 python3 api/smoke_test.py
```

For an optional real-browser 2FA smoke, run the app against a disposable local
database with persistent encryption configured, then run (Chrome/Chromium
installed locally; set the executable path for your system):

```bash
TASKTIE_TEST_DB_DISPOSABLE=1 TASKTIE_UI_BASE=http://localhost:5173 \
CHROMIUM_PATH=/usr/bin/chromium npm --prefix frontend run test:browser
```

The browser test creates a dedicated test account, verifies QR setup, recovery-code
download, second-step sign-in and disabling 2FA. It does not access public services.

To test the exact production packaging on a computer with Docker:

```bash
docker build --build-arg VERSION=0.0.0-dev -t task-tie:ci .
APP_VERSION=0.0.0-dev TASKTIE_IMAGE=task-tie TASKTIE_VERSION=ci \
bash .github/scripts/compose-smoke.sh
```

This creates and cleans up only temporary test containers and volumes.

## Optional public portfolio demo (Render)

`render.yaml` is an optional configuration for a free Docker web service built
from repository source. Deployments are manual, and GitHub CI/releases do not
deploy it. Use a **separate, empty** external PostgreSQL database (for example,
a free managed PostgreSQL project you control). Never point it at personal
account data. Set the secret `ConnectionStrings__TaskTie` in the host dashboard
using an Npgsql connection string, for example:

```text
Host=YOUR_DATABASE_HOST;Port=5432;Database=YOUR_DATABASE;Username=YOUR_USER;Password=YOUR_PASSWORD;SSL Mode=VerifyFull
```

Keep credentials out of source control. The demo uses HTTPS-only auth/CSRF cookies;
new accounts are private and capped at 100, with existing authentication rate
limits and per-account workspace request limits. The demo displays a sample-data warning. Accounts use unverified email
identifiers and have no password recovery, so do not enter sensitive information
or reuse a password. To use optional 2FA on the ephemeral free host, keep the
`Authentication__MfaKey` secret stable. The Blueprint generates it automatically
once; for a manually configured existing service set it in Render's Environment
settings before enabling 2FA. If no persistent encryption key is configured,
existing password-only accounts continue to work, but new authenticator enrollment
is disabled. A free web instance may sleep, and app restarts may require
re-authentication because the free host has no persistent session-key volume.
The external database persists independently, subject to its provider's limits.

## Contributing and releases

Use short-lived branches and pull requests into `main`. CI builds and tests each
PR and main commit but does not publish releases. See [CONTRIBUTING.md](CONTRIBUTING.md),
[RELEASING.md](RELEASING.md), and [CHANGELOG.md](CHANGELOG.md) for the conventions
and the explicit release process (GitHub Actions button or annotated Git tag).

## License

MIT
