# Task Tie

A simple, self-hosted task manager for organizing tasks, projects, and daily plans.

## Features

- Inbox, Today, Upcoming, and custom projects
- Task priorities, due dates, notes, and recurring tasks
- Calendar with future recurring occurrences
- Tags and task filtering
- Account signup and login
- Light and dark modes

**Stack:** C# / ASP.NET Core, React, PostgreSQL, and Docker Compose.

## Run locally

Install Docker Desktop (or Docker Engine with Docker Compose), then run:

```bash
git clone https://github.com/stephenjacobsio/task-tie.git
cd task-tie
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080) and create an account.

To stop the application:

```bash
docker compose down
```

Tasks and accounts are saved between restarts. The default setup is intended for local use, not public hosting.

## Develop and build

Install the .NET 10 SDK, Node.js 22+, and PostgreSQL. Start PostgreSQL locally and create a database and user. Use your local connection details below.

**Backend** (terminal 1):

```bash
cd api
Authentication__AllowInsecureLocalCookies=true \
ConnectionStrings__TaskTie='Host=localhost;Database=tasktie;Username=tasktie;Password=your_password' \
dotnet run --urls http://localhost:5030
```

**Frontend** (terminal 2, from the repository root):

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

**Build and test** (from the repository root):

```bash
dotnet build api/TaskTie.Api.csproj
npm --prefix frontend test
npm --prefix frontend run build
```

For the API integration test, run the API against a disposable database, then run `TASKTIE_TEST_DB_DISPOSABLE=1 python3 api/smoke_test.py`.

## License

MIT
