// Dependency boundaries between workspace crates, checked by `pnpm boundaries`
// (scripts/boundaries.mjs). Cargo already limits a crate to what its Cargo.toml lists; these
// rules stop the wrong entries from being added there.
//
// `from` is a crate name; `to` lists crates it must not depend on directly (normal or build
// dependencies; dev-dependencies are only compiled for tests and are not checked).
// `only` lists everything a crate may depend on, so a new dependency fails until it is approved.

/** @type {{ forbidden: { name: string, severity: "error" | "warn", comment: string, from: string, to?: string[], only?: string[] }[] }} */
export default {
  forbidden: [
    {
      name: "core-approved-only",
      severity: "error",
      comment:
        "packages/core may depend on these crates only. Put IO, frameworks and SDKs behind a port in an adapter crate; only the owner approves a new one (DotMCP domain-driven-design skill)",
      from: "indifit-core",
      only: ["async-trait", "jiff", "serde", "serde_json", "thiserror", "url", "uuid"],
    },
    {
      name: "core-no-infrastructure",
      severity: "error",
      comment:
        "packages/core must not depend on database, apps, contracts, or HTTP/database/logging implementations",
      from: "indifit-core",
      to: [
        "indifit-api",
        "indifit-contracts",
        "indifit-database",
        "indifit-datasets",
        "indifit-logger",
        "indifit-middleware",
        "axum",
        "hyper",
        "image",
        "rsauth",
        "sqlx",
        "tower",
        "tower-http",
        "tracing-subscriber",
        "utoipa",
      ],
    },
    {
      name: "database-no-apps",
      severity: "error",
      comment: "packages/database must not depend on apps or HTTP crates",
      from: "indifit-database",
      to: ["indifit-api", "indifit-middleware", "axum", "tower-http", "utoipa"],
    },
    {
      name: "datasets-no-infrastructure",
      severity: "error",
      comment: "packages/datasets only reads files into records: no apps, database, or HTTP",
      from: "indifit-datasets",
      to: ["indifit-api", "indifit-database", "axum", "hyper", "rsauth", "sqlx"],
    },
    {
      name: "middleware-no-database",
      severity: "error",
      comment: "packages/middleware must not depend on packages/database",
      from: "indifit-middleware",
      to: ["indifit-database", "sqlx"],
    },
    {
      name: "logger-no-database",
      severity: "error",
      comment: "packages/logger must not depend on packages/database",
      from: "indifit-logger",
      to: ["indifit-database", "sqlx"],
    },
    {
      name: "contracts-no-infrastructure",
      severity: "error",
      comment: "packages/contracts must stay transport-agnostic (no database, apps, axum, or sqlx)",
      from: "indifit-contracts",
      to: ["indifit-api", "indifit-core", "indifit-database", "axum", "sqlx"],
    },
  ],
};
