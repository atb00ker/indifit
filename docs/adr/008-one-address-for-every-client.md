# ADR-008: One Address for Every Client

## Status

Accepted

## Context

Anybody can run an Indifit server. The web app knew its API from a build setting, so each server needed its own build. The extension and the Android app ship as one build for everybody, and they need both the API and the pages of the web app.

## Decision

- A server has **one address**. It serves the API under `/api` and the web app everywhere else.
- The web app calls the address it came from. It has no setting for the API.
- The extension and the Android app ask the person for that one address. Only `https` is allowed, except for a server on the same device.

## Consequences

### Positive

- One build works with every server, and a person enters one address.
- The web app needs no CORS and no build settings.

### Negative

- The web app and the API cannot live on different hosts.

### Neutral

- The reverse proxy, which HTTPS needs anyway, splits the paths. The dev server does the same.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Two addresses in every client | People would have to know and enter both |
| The API tells the address of its web app | One more setting for operators, without a use besides this |
| One fixed public server | There is none, and the project is self-hosted |

## References

- [Container deployment](../deployment-container.md#web-app)
- [ADR-009: Shop Extension](./009-shop-extension.md)
