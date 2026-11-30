# JUMLAGE local backend

The Compose stack runs Directus 12.7.0 and PostgreSQL 17.12. Directus is published on `127.0.0.1:8055`. PostgreSQL is available to Directus as `database:5432` on an internal Docker network, with no host port.

See [backend operations](../docs/BACKEND.md) to install, verify, or restore the Phase 1 CMS schema after starting the services.

## First-time setup

Start Docker Desktop with the Linux engine and run the commands below from this `infrastructure/` directory. Host port 8055 must be available.

If `.env` is missing, copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD`, `DIRECTUS_SECRET`, and `DIRECTUS_ADMIN_PASSWORD` to independent random values, and set `DIRECTUS_ADMIN_EMAIL` to the initial administrator's email. In PowerShell, use this expression separately for each secret and save the values only in `.env`.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Compose reads `.env` for interpolation. Keep `.env` private and share only `.env.example`. Run `docker compose config --quiet` to validate the configuration without rendering credentials. Shell variables of the same name take precedence over `.env`.

PostgreSQL uses its variables to initialize a fresh database volume. Directus uses the administrator variables during its first bootstrap. Editing `.env` after initialization does not update existing credentials. Change the administrator password in Data Studio, and rotate an existing database password in PostgreSQL before updating the Compose configuration and recreating the services.

## Start and access Directus

```sh
docker compose up -d --wait
docker compose ps
```

Open [Directus Data Studio](http://localhost:8055/admin/) and sign in with the administrator credentials from the initial setup. Public registration starts disabled in **Settings → Project Settings → User Registration**. Keep it disabled and leave the Public policy without access to private records or files. Browser CORS is limited to the Astro development origins `http://localhost:4321` and `http://127.0.0.1:4321`.

## Stop or restart

```sh
docker compose stop
docker compose up -d --wait
```

Use `docker compose down` to remove the containers and networks while keeping the data volumes. Use `docker compose restart` to restart the running services with their existing configuration. After a configuration edit, use `docker compose up -d --wait` to apply the change.

## Persistent storage

- `jumlage_postgres_data` stores the Directus database, including accounts, settings, and file metadata.
- `jumlage_directus_uploads` stores uploaded file contents.

Both named volumes survive restarts and `docker compose down`. Keep both volumes for a complete backup. `docker compose down --volumes` deletes both volumes and all local CMS data.

## Health and logs

```sh
docker compose ps
docker compose logs --tail=100 database directus
docker compose logs -f directus
```

PostgreSQL's health check runs a SQL query over TCP against the configured database. Directus waits for PostgreSQL to be healthy, then its own container check probes `/server/ping`. Use the administrator-authenticated `/server/health` endpoint to check Directus dependencies.
