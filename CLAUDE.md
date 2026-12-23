# Indifit Development

Indifit: nutrition, ingredients and independent test results of food sold in India. [Requirements](docs/product/requirements.md) and their [coverage](docs/product/coverage.md) are in `docs/product/`.

Before starting a substantial task, check the current [DotMCP development working agreement](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md) and its linked rules and skills on the default branch. Follow the guidance relevant to the task alongside the user’s latest instructions and this repository’s instructions. If DotMCP is unavailable, use the owner’s reviewed brief and local guidance, and report the access limitation.

Start with the [DotMCP development working agreement](https://github.com/atb00ker/dotmcp/blob/main/development/CLAUDE.md). Follow its links for the current task, including planning, review and shipping. This file maps those steps to the workspace. When private DotMCP access is unavailable, use the owner's reviewed brief and the repository's own instructions.

## Workspace

| Area | Local guidance |
| --- | --- |
| Layers and dependencies | [Architecture](.claude/skills/architecture/SKILL.md), [ADR-001](docs/adr/001-domain-driven-design.md) and [boundary checks](boundaries.config.mjs) |
| Domain features | [Add a domain](.claude/skills/add-domain/SKILL.md) in `packages/core`, implement ports in `packages/database` and wire services in `apps/api` |
| Food data | [Data sources and licenses](docs/data-sources.md), [ADR-006](docs/adr/006-open-food-data.md) and readers in `packages/datasets` |
| Evidence and moderation | [ADR-007](docs/adr/007-reviewed-contributions.md) and [nutrition guidance](docs/nutrition-guidance.md) |
| Extension | [Guide](apps/extension/README.md) and [ADR-009](docs/adr/009-shop-extension.md). Shared look and components are in `packages/ui` |
| Android app | [Guide](apps/apk/README.md) and [ADR-010](docs/adr/010-android-app.md). It shows `apps/web` |
| HTTP and shared types | [API response patterns](.claude/skills/api-response-patterns/SKILL.md), [contract generation](docs/adr/004-contracts-and-type-sharing.md) and [Bruno tests](.claude/skills/bruno-tests/SKILL.md) |
| Authentication | [RSAuth integration](.claude/rules/rsauth.md) in `packages/middleware` |
| Database and runtime | [SQLx migrations](.claude/rules/migrations.md), [container deployment](docs/deployment-container.md) and [environment variables](docs/env.md) |
| Logs and errors | [Structured logging](.claude/rules/structured-logging.md) and [error messages](.claude/skills/dotted-error-messages/SKILL.md) |
| Web and assets | [Page titles](.claude/rules/document-titles.md), [shared styles](.claude/rules/shared-css-styles.md), [illustrations](.claude/skills/undraw-illustrations/SKILL.md) and [brand assets](.claude/skills/brand-kit/SKILL.md) |
| Install and offline use | [Progressive web app](docs/pwa.md): list every path the server answers in `serverPaths` |
| Maintenance | [Version files and migration hook](.claude/skills/version-bump/SKILL.md), [dependency updates](docs/dependency-updates.md) and [template conventions](https://github.com/atb00ker/template-rust-init/blob/main/docs/template/README.md) |

The [package map](README.md#package-map) describes the checkout. Read applicable [path rules](.claude/rules/) for the files you touch. The API uses port 3000 and the web dev server uses 4000 by default.

## Local Checks

Select checks using [DotMCP's verification guidance](https://github.com/atb00ker/dotmcp/blob/main/development/skills/run-checks/SKILL.md) and the repository's [CI path selection](scripts/ci-scope.sh). Run commands from the workspace root.

| Change | Commands |
| --- | --- |
| Markdown, rules or skills | `pnpm check:markdown` and `pnpm exec markdownlint ".claude/**/*.md"` for hidden instructions. Verify changed links and examples. |
| Rust | `cargo fmt --all --check`, `cargo clippy --workspace --all-targets --all-features -- -D warnings`, `bash scripts/lint-rust-imports.sh`, `cargo test --workspace`, `pnpm boundaries` |
| Web | `pnpm check:all`, `pnpm type-check`, `pnpm test`, `pnpm --filter @indifit/web --filter @indifit/extension build` |
| Contracts | `make contracts` regenerates `packages/contracts/ts/generated/`. Review new files, update the Zod validators and check API and web consumers. |
| Database or API behavior | `bash scripts/with-env.sh apps/api/.env.local cargo test --workspace -- --ignored` runs PostgreSQL tests. `bash scripts/test-bruno.sh` runs API tests. Both create throwaway databases. |
| Integrated workspace or dependency changes | `make check` formats files, runs lint, type checks, tests and boundaries. CI regenerates TypeScript bindings to check for drift. After a dependency change, `make audit` checks advisories, licenses and sources against [`deny.toml`](deny.toml); the Security workflow runs it too. |

Use `make help` to discover optional targets in this checkout. The [Android app](apps/apk/README.md) is a Cargo workspace of its own and needs the Android SDK. Consult [platform scope](https://github.com/atb00ker/dotmcp/blob/main/development/rules/PLATFORMS.md) before starting platform work.

After a Biome upgrade, run `pnpm biome migrate --write` if fields are deprecated. Keep the local schema path in `biome.json`.

## Indifit Rules

- An unknown amount is `None`, never zero. A product without a test is `untested`, never passed.
- An uncertain match is `possible`. Only a barcode or a reviewed link confirms one.
- The extension sends only product pages of the supported shops, without tracking parts, to the server the person chose.
- Add data only when its license allows it, and name the source.
- Nothing a contributor sends is public before approval, except from trusted contributors and moderators.

## Local Safeguards

- [Claude permissions](.claude/settings.json) govern local commands. `make setup`, `make dev` and `make dev-api` start infrastructure. Setup also migrates and seeds. Starting the server can apply migrations. Keep configured database changes and resets under developer control. `make clean` deletes the database volume.
- Husky runs [staged checks](.husky/pre-commit) and the [push guard](.husky/pre-push). Refresh the cached default after a branch change with `git remote set-head origin --auto`. The [local deletion helper](scripts/delete-merged-branch) requires verified ancestry. Follow [DotMCP shipping](https://github.com/atb00ker/dotmcp/blob/main/development/skills/ship-change/SKILL.md) for rebased changes.
