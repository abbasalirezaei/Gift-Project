# Gift Project

A guide to running the Persian celebration and gift-card web app locally. Docker runs PostgreSQL, Redis for background jobs, MinIO for file storage, and Mailpit for local email testing. Run the API and web app in separate terminals.

## Daily Development

If you have already set up the project, start Docker Desktop. Open a terminal in the project root (the directory containing `compose.yaml`) and run:

```powershell
docker compose up -d --wait postgres mailpit
pnpm dev:api
```

Keep this terminal open. In a second terminal, run:

```powershell
pnpm dev:web
```

1. On the [registration page](http://127.0.0.1:3000/register), enter a display name, email address, and password. If you previously signed in using an email code, use that email address to set a password.
2. Read the verification code in the local [Mailpit inbox](http://127.0.0.1:8025) and complete registration. Then sign in with your email and password on the [login page](http://127.0.0.1:3000/login).
3. Create a celebration from the [dashboard](http://127.0.0.1:3000/dashboard). To try out a card, save it as a draft, preview it, and publish it with link-only access.

## First-Time Setup

On Windows, open PowerShell in the project root. This project uses Node.js 22.15 and pnpm 12.21.0. Docker Desktop must be running with the Linux container engine.

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

For a fresh installation, change the local `GIFT_DB_PASSWORD` and `GIFT_STORAGE_SECRET_KEY` values in `.env`. Generate a separate key for `AUTH_SECRET` using the command below and add its output to the same file. If you already have a `.env` file, add the Redis and MinIO settings from `.env.example` as well. The `.env` file contains secrets and must remain on your local machine. The SMTP settings in `.env.example` are preconfigured for local Mailpit.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Prepare the database and local services:

```powershell
docker compose up -d --wait postgres redis minio mailpit
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

Now start the API and web app using `pnpm dev:api` and `pnpm dev:web`, as described in Daily Development. After pulling changes to the database models, regenerate the Prisma Client and apply migrations before starting the app.

## Health Checks and Shutdown

To access [site administration](http://127.0.0.1:3000/admin), find the administrator account ID in the local database's `User` table and add it to `ADMIN_USER_IDS` in `.env`. Separate multiple IDs with commas, then restart the API.

- `docker compose ps` should show PostgreSQL, Redis, MinIO, and Mailpit as `healthy`.
- The local MinIO console is available at [http://127.0.0.1:9001](http://127.0.0.1:9001). Use the username and password from `.env`.
- After starting the API, the [API and database health check](http://127.0.0.1:4000/api/health) should return `{"status":"ok"}`.
- In development, interactive API documentation is available in [Swagger UI](http://127.0.0.1:4000/api/docs), and the OpenAPI specification is available [here](http://127.0.0.1:4000/api/openapi.json). These endpoints are disabled in production.
- For sign-in testing, open the site using `127.0.0.1` so the URL matches the default `WEB_ORIGIN` setting.
- If `db:generate` fails on Windows with an `EPERM` error for the Prisma engine file, stop this project's API with `Ctrl+C`, run the command again, and restart the API.
- To stop the app, press `Ctrl+C` in both terminals. Run `docker compose stop postgres mailpit` to stop local services while preserving database data.
