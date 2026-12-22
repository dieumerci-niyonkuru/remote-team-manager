# Deploying RemoTeam

RemoTeam ships as **one Docker image** (`Dockerfile.prod`). The image holds the website (React), the API (Django) and the live connections for chat and notifications (Daphne). It needs two services next to it:

- **PostgreSQL**, for all data.
- **Redis**, so live updates reach everyone. Without Redis, live updates only work while there is a single server process.

On start, the image waits for the database, applies migrations, collects static files and starts the server on `$PORT` (default 8080). `GET /api/health/` answers `200` when it is up.

## Choose where to host it

| Host | What you deploy | Files in this repo | Good for |
|---|---|---|---|
| [Railway](#railway) | Whole app, one service | `railway.toml` | Quickest start; the current live site |
| [Render](#render) | Whole app, database and Redis together | `render.yaml` | One-click setup from the repository |
| [Fly.io](#flyio) | Whole app, close to your users | `fly.toml` | A region near East Africa (Johannesburg) |
| [Heroku](#heroku) | Whole app (container stack) | `heroku.yml` | Teams already on Heroku |
| [Your own server](#your-own-server) | Everything, including HTTPS | `docker-compose.prod.yml` | Full control and fixed monthly cost |
| [Netlify or Vercel](#website-on-netlify-or-vercel) | The website only, API elsewhere | `netlify.toml`, `vercel.json` | Serving the website from a CDN |

## Settings

Set these as environment variables on the host. Never commit real values.

| Variable | Needed | What it is |
|---|---|---|
| `SECRET_KEY` | Yes | A long random value. Make one with `python -c "import secrets; print(secrets.token_urlsafe(50))"`. The app refuses to start without it when `DEBUG` is off. |
| `DATABASE_URL` | Yes | PostgreSQL address, e.g. `postgres://user:pass@host:5432/db`. Most hosts fill it in for you. |
| `REDIS_URL` | Yes, for live chat | Redis address, e.g. `redis://host:6379/0`. |
| `DEBUG` | No | Leave it unset or `False` in production. On Railway, Render, Fly.io and Heroku it is off by default. |
| `ALLOWED_HOSTS` | Custom domains | The addresses people use, comma separated. Railway, Render, Fly.io and Heroku addresses are added automatically. |
| `CSRF_TRUSTED_ORIGINS` | Custom domains | The same addresses with `https://` in front (used by the admin site). |
| `FRONTEND_URL` | Custom domains | The website address used in emails (invitations, password resets). Defaults to the platform address. |
| `SEED_DEMO_DATA` | Recommended | `false` for a real team. When `true` (the default in `start.sh`), demo accounts with a **public password** are created on every start. |
| `EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | For email | Your SMTP server. Without them, emails are only written to the log. |
| `CONTACT_RECIPIENT_EMAIL` | No | Where the website's contact form is sent. |
| `GEMINI_API_KEY` | For AI | Turns on the AI assistant, AI search answers and candidate screening. |
| `AWS_STORAGE_BUCKET_NAME`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_ENDPOINT_URL`, `AWS_S3_REGION_NAME` | Recommended | An S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2...) for uploaded files. See [Uploaded files](#uploaded-files). |
| `SENTRY_DSN` | No | Error reports to Sentry. |

## Railway

The live site runs here. `railway.toml` builds `Dockerfile.prod` and checks `/api/health/`.

1. Create a project from this GitHub repository.
2. Add the **PostgreSQL** and **Redis** plugins. Railway passes `DATABASE_URL` and `REDIS_URL` to the app.
3. Under **Variables**, set `SECRET_KEY` and `SEED_DEMO_DATA=false`, plus email and AI keys if you use them.
4. Under **Settings > Networking**, generate a domain. Railway sets `RAILWAY_PUBLIC_DOMAIN`, which the app trusts on its own.
5. Deploy. Each push to `main` deploys again.

## Render

1. In the Render dashboard choose **New > Blueprint** and pick this repository. `render.yaml` creates the web service, a PostgreSQL database and a Redis-compatible store, and generates `SECRET_KEY`.
2. Fill in the values marked "sync: false" (AI key, email, bucket) when Render asks for them.
3. Render deploys on each push to `main`. The address is `https://<name>.onrender.com`.

## Fly.io

1. Install `flyctl` and sign in.
2. `fly launch --no-deploy --copy-config --name <your-app-name>`. This keeps `fly.toml` and sets your app name.
3. `fly postgres create`, then `fly postgres attach <db-name>`. This sets `DATABASE_URL`.
4. `fly redis create`, then `fly secrets set REDIS_URL=<the URL it prints>`.
5. `fly secrets set SECRET_KEY=<long random value>`, plus email and AI keys if you use them.
6. `fly deploy`. The address is `https://<your-app-name>.fly.dev`.

## Heroku

```bash
heroku create <app-name>
heroku stack:set container
heroku addons:create heroku-postgresql:essential-0
heroku addons:create heroku-redis:mini
heroku config:set SECRET_KEY=<long random value> SEED_DEMO_DATA=false FRONTEND_URL=https://<app-name>.herokuapp.com
git push heroku main
```

`heroku.yml` builds `Dockerfile.prod` and runs `start.sh`.

## Your own server

On any Linux server with Docker and a domain whose DNS points at the server:

```bash
git clone <this repository> remoteam && cd remoteam
cp .env.production.example .env.production   # fill in DOMAIN, SECRET_KEY, POSTGRES_PASSWORD...
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

This starts PostgreSQL, Redis, the app and Caddy. Caddy gets an HTTPS certificate for `DOMAIN` automatically. Uploaded files and the database live in Docker volumes, so they survive restarts and updates.

- **Background jobs (optional):** the daily digest email and time-tracker reminders need a worker. Add `--profile worker` to the command above to start one.
- **Updates:** `git pull`, then run the same `up -d --build` command again.
- **Backups:** `docker compose -f docker-compose.prod.yml exec db pg_dump -U remoteam remoteam > backup.sql`. Also copy the `media` and `private_media` volumes.

## Website on Netlify or Vercel

To serve the website from a CDN and run the API somewhere else (one of the hosts above):

- **Netlify:** `netlify.toml` builds the site, forwards `/api/*` to the API, and sets `VITE_WS_HOST` so the browser opens live connections straight to the API (Netlify cannot forward them). Change both addresses to your API's address.
- **Vercel:** `vercel.json` builds the site and forwards `/api/*` and `/media/*`. In the Vercel project settings, add the environment variable `VITE_WS_HOST=<your API host, no https://>`, then redeploy.
- On the API, add the website's address to `CORS_ALLOWED_ORIGINS`, and set `FRONTEND_URL` to it so links in emails open the website.

## Uploaded files

Files people upload (chat attachments, avatars, documents) are saved on the server's disk by default. Railway, Render, Fly.io and Heroku **erase that disk on every deploy**. For a real team, either:

- set the `AWS_*` variables to use a bucket (recommended on those hosts), or
- use [your own server](#your-own-server), where the files are kept in Docker volumes.

Candidate CVs and documents from AI Candidate Screening are stored in `private_media/`, which is never served directly: people can only open them through the API, after a permission check. On your own server they stay in the `private_media` volume. On hosts that erase the disk, keep this folder on a persistent disk (set `PRIVATE_MEDIA_ROOT` to a path on it).

## After the first deploy

1. Open `https://<your address>/api/health/`. It should answer `{"status": "ok"...}`.
2. Create your admin account from the host's shell: `python manage.py createsuperuser`.
3. Sign up on the website, create a workspace and invite a teammate. If email is set up, check that the invitation arrives.
4. Open Chat in two browsers as two people and send a message. It should appear in the other window straight away.
5. Upload a file, deploy again, and check the file still opens.

## When something goes wrong

| What you see | What to check |
|---|---|
| The app stops at start with "SECRET_KEY must be set" | Set `SECRET_KEY` (see [Settings](#settings)). |
| "Bad Request (400)" on every page | Add your address to `ALLOWED_HOSTS`. |
| The admin site says "CSRF verification failed" | Add `https://<your address>` to `CSRF_TRUSTED_ORIGINS`. |
| Chat messages only show after a refresh | Check `REDIS_URL`. If the website is on Netlify or Vercel, check `VITE_WS_HOST`. |
| Uploaded files disappear after a deploy | Set up a bucket (see [Uploaded files](#uploaded-files)). |
| Invitations never arrive | Check the email settings; without them, emails only appear in the log. |
| People can sign in as demo users | Set `SEED_DEMO_DATA=false` and delete the demo workspace. |
