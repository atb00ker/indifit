# ADR-005: Authentication With rsauth

## Status

Accepted

## Context

Contributors sign in, keep sessions and hold roles. Authentication is easy to get subtly wrong: password storage, session tokens, lockout, rate limits and role checks all need care. [rsauth](https://github.com/atb00ker/rsauth) is our shared library for it, on the same stack: sqlx, Postgres, axum and utoipa.

## Decision

Indifit uses rsauth and writes no password handling, session tokens, sign-in providers or account administration itself. It is pinned to a commit until rsauth publishes a release.

- Reading the catalog needs no account. Contributing does.
- The build has the `password` (OPAQUE) and `oidc` methods. `AUTH_METHODS` turns them on.
- `rsauth::migrate` runs before our migrations, at startup and in `server migrate`.
- Our tables reference `auth.users (id)`. There is no second user table.
- rsauth's routes are at `/api/auth` and `/api/admin`, and its guard is in front of every route that needs an account.
- `Caller` in `packages/middleware` turns rsauth's user into the `Actor` of the core, so handlers and services do not name rsauth types. The services check the role ([ADR-007](./007-reviewed-contributions.md)).
- A web client uses `@rsauth/contracts` for the types and paths of those routes.

## Consequences

### Positive

- Security fixes land once and arrive with a new commit.
- A disabled account or a lost role takes effect with the next request.

### Negative

- The database has an `auth` schema with its own history.
- `oidc` builds aws-lc-rs, which needs a C compiler.

### Neutral

- A sign-in method that rsauth lacks is added there.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Our own authentication | Security-sensitive code that drifts from the other projects |
| Only a hosted identity provider | Someone who hosts Indifit may not have one |

## References

- [rsauth integration guide](https://github.com/atb00ker/rsauth/blob/main/docs/integration.md)
- [ADR-002: Database Migrations and Local Seed](./002-database-migrations-and-seed.md)
