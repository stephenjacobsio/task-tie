# TaskTie

A small, self-hosted personal task manager. Capture tasks in Inbox, make simple projects, and see what is due today or upcoming. Each account has its own private workspace. No external integrations or collaboration features.

## Run locally with Docker Compose

Prerequisite: Docker with Compose v2.

```sh
git clone https://github.com/stephenjacobsio/task-tie.git
cd task-tie
docker compose up --build
```

Open **http://localhost:8080**. The PostgreSQL database and API are on the internal Compose network. Only the frontend is published, on the loopback interface. Data survives restarts in a named volume. The default database credentials are for local development only; copy `.env.example` to `.env` and change `POSTGRES_PASSWORD` before the first startup if desired. Stop with `docker compose down`; `docker compose down -v` permanently removes all accounts, tasks, projects, tags and persisted authentication keys.

## Features

- Inbox, Today (including overdue), Upcoming, All tasks, Calendar month view, and custom projects
- Navigate months, view tasks by due date, select days, and add date-prefilled tasks directly from the calendar
- Create, edit, complete, reopen, and delete tasks; optional notes, due dates and priorities
- Delete individual completed tasks or clear all completed tasks across the workspace with confirmation; incomplete tasks and projects are preserved
- Add, rename, recolor or remove projects; deleting a project moves its tasks to Inbox
- Responsive interface, keyboard-accessible editors, `N` shortcut to add tasks
- Light/dark mode follows your system initially and remembers your explicit choice in the browser
- Create, rename, or delete tags; assign multiple tags to a task and filter task lists or Calendar by tag. Removing a tag leaves its tasks intact.
- Daily, weekly and monthly recurring tasks: completing a repeating task advances its due date in place, preserving its project, tags and notes. Missed dates are skipped, monthly repeats clamp to the destination month’s last day (subsequent repeats follow that date).
- Calendar shows the next scheduled occurrence and projects future daily, weekly and monthly repeats across the visible month. Projections are preview-only, with a dashed outline; completing the current occurrence advances the same stored task without creating duplicates. Future projected entries open the series editor and cannot be completed prematurely. Monthly projections assume each occurrence is completed on its scheduled date; missed occurrences can change the forecast. Repeating tasks remain active and are not removed by Clear completed.
- PostgreSQL persistence, email/password registration and sign-in, account menu and sign-out

## Architecture

- `frontend/`: React / Vite SPA. Components render UI, the workspace hook manages server state, `api.js` handles HTTP, and pure date/view helpers are unit tested. Nginx serves the production build and proxies `/api` on the same origin.
- `api/`: ASP.NET Core 10 minimal HTTP API with EF Core and Npgsql. `Program.cs` composes the app, `WorkspaceEndpoints.cs` handles HTTP routes, `Contracts.cs` defines JSON input/output models, `InputValidation.cs` validates and maps requests, and `TaskTieDb.cs` owns relationships and constraints. Authentication and account endpoints are separated from workspace CRUD. SchemaUpgrade upgrades the original local-only schema without assigning anonymous records to a new account.
- `compose.yaml`: one frontend, one API, one PostgreSQL 17 database. Health checks coordinate startup. No Kubernetes, extra services or message bus.

Accounts use ASP.NET Core password hashing, HttpOnly SameSite cookies, CSRF tokens and per-IP sign-in throttling; all task, project and tag operations are scoped by account. Local Compose explicitly allows HTTP cookies on loopback. For production use HTTPS, remove Authentication__AllowInsecureLocalCookies, protect the database and persist encryption keys; email verification and password recovery are not included. Back up any existing database before upgrading. Anonymous legacy records remain intact and inaccessible to new accounts unless explicitly transferred by an administrator.

## Develop and test without building the frontend container

Prerequisites: .NET 10 SDK, Node.js 22 or later, npm, PostgreSQL, and Python 3 for the integration smoke test. Run PostgreSQL separately (or `docker compose up database` and expose its port in a temporary development override). Then:

```sh
# terminal 1 (set connection string for your local PostgreSQL instance)
cd api
Authentication__AllowInsecureLocalCookies=true ConnectionStrings__TaskTie='Host=localhost;Database=tasktie;Username=tasktie;Password=your_password' dotnet run --urls http://localhost:5030

# terminal 2
cd frontend
npm ci
npm run dev
```

Visit http://localhost:5173. Vite proxies API requests to the .NET server. Run `npm test` and `npm run build` in `frontend/`, and `dotnet build api/TaskTie.Api.csproj` in the repo root. With the API running against a disposable development database, run `TASKTIE_TEST_DB_DISPOSABLE=1 python3 api/smoke_test.py` to exercise task/project CRUD, validation, moving tasks back to Inbox on project deletion, account-isolated tag assignment and deletion, recurring dates, duplicate completion requests, CSRF, bulk clearing, and the actual Calendar grouping and future-date projections of recurring task API responses across time zones. Override the default API URL using `TASKTIE_API` if necessary.

## License

MIT; see [LICENSE](LICENSE).
