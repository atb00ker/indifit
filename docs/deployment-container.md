# Container Deployment

The [API image](../apps/api/Dockerfile) runs a static Rust server as UID and GID `10001`. The `scratch` image contains only `/server` and a CA bundle. It needs PostgreSQL and an external reverse proxy for HTTPS. The proxy also serves the web bundle.

## Build and Run

Build from the repository root after reviewing the embedded SQL in `packages/database/migrations/`.

```bash
docker build -f apps/api/Dockerfile -t indifit-api .
```

Create the PostgreSQL database first. Store the [API environment](./env.md) outside the repository, for example in a protected `/etc/indifit/api.env` file. Set `ENVIRONMENT=production`, set `AUTH_PUBLIC_URL` to the address people open, supply your own `AUTH_*` secrets and `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. Use a hostname reachable from the container. PostgreSQL TLS verification defaults to on in production. For a private CA, mount its certificate read-only and set `DB_SSL_ROOT_CERT` to the path inside the container.

For a reverse proxy running on the host, publish the HTTP port on loopback.

```bash
docker run -d --name indifit-api --read-only \
  --env-file /etc/indifit/api.env \
  -p 127.0.0.1:3000:3000 indifit-api
curl --fail http://127.0.0.1:3000/health/ready
```

Run the probe once the server logs `api.server.listening`. Terminate TLS at the proxy and forward requests to `http://127.0.0.1:3000`. For a proxy in Docker, use a shared private network and forward to `http://indifit-api:3000` without publishing the port. Keep the API off the public network.

The server closes a connection that has not sent its request headers within 10 seconds, holds at most 1,024 connections at once (more wait to be accepted), and answers `408` with `REQUEST_TIMEOUT` when a request, including reading its body, takes longer than 30 seconds (`Limits` in `apps/api/src/helpers/serve.rs`, `REQUEST_TIMEOUT` in `packages/middleware/src/deadline.rs`). Change those values for long uploads or busy servers; the proxy's own timeouts should not be shorter.

## Migrations

By default (`AUTO_MIGRATE=true`), startup applies pending [migrations](./adr/002-database-migrations-and-seed.md) under a PostgreSQL advisory lock before binding the HTTP port. The database account needs schema migration privileges. Back up persistent data before upgrading. Startup never seeds data or changes roles.

To use an API account without schema privileges, run a one-off command with separate migration credentials before starting each release.

```bash
docker run --rm --read-only --env-file /etc/indifit/migrate.env indifit-api migrate
```

This invokes `/server migrate` and exits. Supply the same database and environment settings as the API with a user allowed to apply SQL. Only set `DB_READONLY_USER` and `DB_READONLY_PASSWORD` on this command if you also want to manage the readonly role.

Set `AUTO_MIGRATE=false` in the API environment and grant the runtime user `SELECT` on `_sqlx_migrations` alongside its application permissions. This mode requires an exact match between successful migration records and the embedded versions and checksums. Missing history, a mismatch or a database failure stops startup before the server listens.

## Food Data

An empty server has no products. Load them with one-off commands, and [share the database](./data-sources.md#share-the-database) when the server is public.

```bash
docker run --rm --read-only --env-file /etc/indifit/api.env indifit-api import fresh-foods
docker run --rm --read-only --env-file /etc/indifit/api.env \
  -v /srv/food:/food:ro indifit-api import open-food-facts /food/products.csv.gz
```

## Health Checks

Probe the server from the host or proxy. The runtime image has no shell or HTTP client.

| Probe | Path |
| --- | --- |
| Liveness | `GET /health` |
| Readiness | `GET /health/ready` returns `503` if PostgreSQL becomes unreachable after startup |

On `SIGTERM` the server stops accepting connections, gives in-flight requests 8 seconds to finish, drops the rest and closes the pool. `docker stop` kills a container after 10 seconds, so raise its `--time` together with `Limits::shutdown` in `apps/api/src/helpers/serve.rs`.

## Web App

```bash
pnpm install --frozen-lockfile
pnpm --filter @indifit/web build
```

Serve `apps/web/dist` and the API from [one address](./adr/008-one-address-for-every-client.md): the proxy forwards `/api` and `/health` to the API and answers everything else from the files, with a fallback to `index.html` for client-side routes. [pwa.md](pwa.md#serving-it) has the headers that the installed web app needs. The web app, the extensions and the Android app all use this address. For example with nginx:

```nginx
location ~ ^/(api|health)(/|$) {
    proxy_pass http://127.0.0.1:3000;
}

location / {
    root /srv/indifit/web;
    try_files $uri /index.html;
}
```
