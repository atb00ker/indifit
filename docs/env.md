# Environment Variables

`make setup` copies `apps/api/.env.sample` to `apps/api/.env.local` when that file is missing. The web app and the extension have no settings: the server gives both the web app and the API from [one address](./adr/008-one-address-for-every-client.md).

Rust binaries read the process environment only. `scripts/with-env.sh <file> <command>` loads a file first (variables already set in the shell win), which is how `make dev`, `make migrate`, `make seed`, and the [Postgres tests](../CLAUDE.md#local-checks) use `apps/api/.env.local`.

Invalid or missing variables stop the process with a dotted key and every offending name, for example `api.config.env.invalid ENVIRONMENT, PORT`.

## API (`apps/api/.env.local`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ENVIRONMENT` | Yes | none | `local`, `development`, `staging`, or `production` |
| `HOST` | No | `127.0.0.1` | Bind address (`0.0.0.0` in containers) |
| `PORT` | No | `3000` | HTTP port |
| `LOG_LEVEL` | No | `info` | `debug`, `info`, `warn`, or `error` |
| `AUTH_PUBLIC_URL` | Yes | none | The address people open, such as `https://indifit.example`, without a path. `http://` works for localhost only. Every sign-in is made for it, so with another value nobody can sign in |
| `AUTH_ENCRYPTION_KEY` | Yes | none | 32 random bytes in base64url (`openssl rand -base64 32 \| tr '+/' '-_'`). Encrypts names. Keep it as long as the database |
| `AUTH_OPAQUE_SETUP` | With `password` | none | The server's secret for password sign-in, from rsauth's `opaque-setup` example. A new one invalidates every password |
| `AUTH_SETUP_TOKEN` | No | generated and logged once | Whoever registers first with it becomes the administrator |
| `AUTH_REGISTRATION` | No | `off` | `open` lets everyone register, `pending` waits for an approval |
| `AUTH_METHODS` | No | `password` | `password`, `oidc` or both |
| `AUTO_MIGRATE` | No | `true` | Apply pending migrations before listening. `false` requires [manually applied migrations](./deployment-container.md#migrations) and only verifies their history |
| `DB_HOST` | Yes | none | Postgres host |
| `DB_PORT` | Yes | none | Postgres port |
| `DB_NAME` | Yes | none | Postgres database name |
| `DB_USER` | Yes | none | Postgres username |
| `DB_PASSWORD` | Yes | none | Postgres password (inject from your secret store outside `local`) |
| `DATABASE_URL` | Tests only | none | The [Postgres tests](../CLAUDE.md#local-checks) create throwaway databases on this server. The API does not read it |
| `DB_SSL` | No | off for `local`, on elsewhere | `true` or `false`; overrides the default |
| `DB_SSL_ROOT_CERT` | No | bundled Mozilla roots | PEM file with the CA that signed the server certificate (for example a cloud provider bundle) |
| `DB_READONLY_USER` | No | `<DB_NAME>_readonly` | Override the reporting role name. Use at most 63 ASCII letters, digits or underscores, starting with a letter or underscore. Names starting with `pg_` are reserved |
| `DB_READONLY_PASSWORD` | No | none | Set on the manual migration command to enable reporting access. Omit both reporting settings to skip role management |

With SSL on, connections use `verify-full`: the certificate must chain to a trusted root and match `DB_HOST`.

## Migrate and Seed Binaries

The local `migrate` binary and `server migrate` apply migrations even when `AUTO_MIGRATE=false`. Only these manual commands use `DB_READONLY_*`. See [reporting access](./deployment-container.md#reporting-access) before enabling it on an existing database.

The manual commands and `seed` use the database connection settings above. Only `seed` reads `SEED_*` variables.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ENVIRONMENT` | Yes | none | `seed` refuses to run in `production` |
| `LOG_LEVEL` | No | `info` | Log level |
| `SEED_DIR` | No | `packages/database/seed` | Root folder that holds seed folders |
| `SEED_SKIP_IF_POPULATED` | No | none | `1` enables `SEED_SKIP_QUERY` |
| `SEED_SKIP_QUERY` | No | none | SQL returning one boolean; `true` skips seed |

## Authentication

rsauth reads the `AUTH_*` variables. Its [reference](https://github.com/atb00ker/rsauth/blob/main/docs/reference.md) has all of them, with those of `oidc`. The secrets in `.env.sample` are public, so the server refuses them outside `local`.

`GET` routes of the catalog, `POST /api/v1/listings/match`, `/`, `/health` and `/health/ready` need no account. In `local`, `/doc` and `/ui` are open too; elsewhere they do not exist ([OpenAPI](./openapi.md)).

## Web

The web dev server sends `/api` to `http://localhost:3000`, or to `API_URL` when it is set.

With `oidc`, register `https://<web address>/auth/callback` at the provider as the redirect address of a public client with PKCE. The provider must allow requests from the web app's origin.
