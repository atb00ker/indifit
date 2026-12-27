<!-- markdownlint-disable MD033 MD041 -->

<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo/svg/indifit-lockup-white.svg" />
    <img src="docs/brand/logo/svg/indifit-lockup.svg" width="280" alt="Indifit" />
  </picture>
</h1>

</div>

Nutrition, ingredients and independent test results of food sold in India, easy to find before buying. The [requirements](./docs/product/requirements.md) describe the product, and [coverage](./docs/product/coverage.md) says what works today.

The web app searches fresh and packaged food by name, brand or barcode, also with the camera. A product shows its ingredients, nutrition, and tests and news linked to their sources. People send products, corrections and reports, and moderators review them. Browser extensions and the Android app are [open issues](https://github.com/atb00ker/indifit/issues).

---

## Prerequisites

- Rust stable (see `rust-toolchain.toml`; rustup installs it on first build)
- Node.js 22 (see `.nvmrc`) and pnpm 10
- Docker (for the local Postgres database)
- Make (optional, recommended)
- Optional: [`watchexec`](https://github.com/watchexec/watchexec) (`cargo install --locked watchexec-cli`) to restart the API on change

---

## Quick Start

```bash
make setup          # install, copy .env.local files, start Postgres, migrate + seed
make dev            # Postgres, API on :3000 + web on :4000
```

The API applies pending PostgreSQL migrations before listening. For manual deployment, see [migration settings](./docs/deployment-container.md#migrations).

Open <http://localhost:4000>. Reading needs no account. To become the administrator, open <http://localhost:4000/register> and enter the setup token that the API logs at its first start. In `local`, the OpenAPI document is at <http://localhost:3000/doc> and Swagger UI at <http://localhost:3000/ui>.

Fill the catalog with the fresh foods. [Data sources](./docs/data-sources.md) explains the packaged ones.

```bash
bash scripts/with-env.sh apps/api/.env.local cargo run -p indifit-api -- import fresh-foods
```

For a single app:

```bash
make dev-api        # starts Postgres, API only on :3000
make dev-web        # web only on :4000
```

---

## Make Commands

| Command | Description |
| --- | --- |
| `make install` | Install pnpm and Cargo dependencies |
| `make update` | Update dependencies within semver ranges |
| `make update-latest` | Update pnpm dependencies to latest stable; bump Cargo versions in `Cargo.toml` by hand |
| `make setup` | Install, copy env, start DB, migrate, seed |
| `make dev` | Start Postgres, then run API + web in parallel |
| `make dev-api` | Start Postgres, then run the API only |
| `make dev-web` | Run the web dev server only |
| `make migrate` | Apply migrations and optional readonly grants |
| `make seed` | Apply local SQL seed files |
| `make migrations` | Scaffold a migration pair (`name=create_widgets`) |
| `make contracts` | Regenerate TypeScript bindings from the Rust contracts |
| `pnpm db:stop` / `pnpm db:reset` | Stop or reset the Postgres container |
| `make test` | Rust and TypeScript unit tests |
| `make check` | Format, lint, type-check, run unit tests, and check dependency boundaries |
| `make audit` | Dependency advisories, licenses, and sources by `deny.toml`, plus `pnpm audit --prod` (needs [cargo-deny](https://github.com/EmbarkStudios/cargo-deny) and the network; the Security workflow runs the same) |
| `make build` | Release binaries + production bundles of the web app and the extensions |
| `make clean` | Wipe build output, dependencies, and the database volume |

Use `make help` to list targets available in this checkout, including optional native builds when present. The individual app READMEs cover their build prerequisites.

After `make update` or `make update-latest`, run `make check` to catch breaking changes. New versions do not wait before `1.0.0`; [dependency updates](./docs/dependency-updates.md) says how the wait comes back.

See [local checks](CLAUDE.md#local-checks) for Postgres and Bruno integration tests.

---

## Package Map

| Path | Package | Responsibility |
| --- | --- | --- |
| `apps/api` | `indifit-api` | axum HTTP server, composition root, OpenAPI routes, and the migration, import and export commands |
| `apps/web` | `@indifit/web` | Rsbuild and React Router SPA |
| `apps/apk` | `indifit-apk` | [Android app](./apps/apk/README.md), a Tauri shell around the web app |
| `apps/extension` | `@indifit/extension` | [Extension](./apps/extension/README.md) for Chrome and Firefox |
| `packages/ui` | `@indifit/ui` | Look, formats and shared components of the clients |
| `packages/core` | `indifit-core` | Domain entities, services, ports, shared errors and types |
| `packages/database` | `indifit-database` | Postgres pool, env, migrations, seed, sqlx repositories |
| `packages/datasets` | `indifit-datasets` | Readers for the open food data |
| `packages/middleware` | `indifit-middleware` | CORS, the signed-in caller ([rsauth](./docs/adr/005-authentication-with-rsauth.md)), error handler, request id, request logger |
| `packages/logger` | `indifit-logger` | tracing subscriber (readable locally, JSON elsewhere) |
| `packages/contracts` | `indifit-contracts` + `@indifit/contracts` | Shared DTOs: OpenAPI schemas, TypeScript bindings, Zod schemas |

---

## Environment Variables

See [docs/env.md](./docs/env.md) for the full reference. `make setup` copies `apps/api/.env.sample` to `apps/api/.env.local`.

---

## Documentation

- **Architecture**: [docs/adr/001-domain-driven-design.md](./docs/adr/001-domain-driven-design.md) (layering, dependency rules, adding a domain end to end)
- **Rust backend stack**: [docs/adr/003-rust-backend-stack.md](./docs/adr/003-rust-backend-stack.md)
- **Contracts shared with the web app**: [docs/adr/004-contracts-and-type-sharing.md](./docs/adr/004-contracts-and-type-sharing.md)
- **Migrations and seed**: [docs/adr/002-database-migrations-and-seed.md](./docs/adr/002-database-migrations-and-seed.md)
- **Authentication**: [docs/adr/005-authentication-with-rsauth.md](./docs/adr/005-authentication-with-rsauth.md)
- **Food data**: [data sources and licenses](./docs/data-sources.md), [nutrition guidance](./docs/nutrition-guidance.md), [ADR-006](./docs/adr/006-open-food-data.md)
- **Contributions and evidence**: [ADR-007](./docs/adr/007-reviewed-contributions.md)
- **Environment variables**: [docs/env.md](./docs/env.md)
- **Data on the server**: [docs/server-data.md](./docs/server-data.md) (every stored field, and who reads it)
- **OpenAPI / Swagger**: [docs/openapi.md](./docs/openapi.md)
- [Deploy the API container](./docs/deployment-container.md) with PostgreSQL and a reverse proxy for TLS
- **Shared conventions** (what flows from this template to other repos, and how): [docs/template/README.md](https://github.com/atb00ker/template-rust-init/blob/main/docs/template/README.md)
- [Agent instructions](./CLAUDE.md) for local commands, hooks, path rules and the shared DotMCP working agreement

---

## License

The code is under the [MIT License](./LICENSE). Food data and photos keep the licenses of their [sources](./docs/data-sources.md).

See [BRANDING.md](BRANDING.md) for logo and icon reuse, including in forks.
