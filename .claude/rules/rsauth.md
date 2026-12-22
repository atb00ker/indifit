---
paths:
  - "packages/middleware/src/auth.rs"
  - "**/*auth*"
  - "**/*session*"
  - "**/*password*"
---

# RSAuth Integration

For account features, follow [DotMCP security](https://github.com/atb00ker/dotmcp/blob/main/development/rules/SECURITY.md) and the [RSAuth integration guide](https://github.com/atb00ker/rsauth/blob/main/docs/integration.md).

[ADR-005](../../docs/adr/005-authentication-with-rsauth.md) describes the integration. Handlers behind the guard take `Caller` from `packages/middleware`, and services check the role with `Actor::require`. Keep provider types out of `packages/core`. Reference `auth.users (id)` for account relationships.
