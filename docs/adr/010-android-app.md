# ADR-010: Android App

## Status

Accepted

## Context

Shoppers in a store have a phone, and the barcode scanner matters most there. The web app already has every screen in a phone layout. A second set of native screens would have to follow each change of it.

## Decision

- **The Android app is the web app** in a [Tauri](https://v2.tauri.app) shell. It brings the pages with it, so they open without waiting for the server.
- **It asks for a server** at its first start and keeps the address on the device ([ADR-008](./008-one-address-for-every-client.md)). Another server means another session, so changing it signs the person out.
- **The API allows one other origin**: the one Tauri gives to its pages. Requests carry a token in a header and never cookies.
- **HTTPS only**, except for a server on the same device.
- **The shell does little**: it opens links in the browser and keeps the page clear of the system bars. It has no commands of its own, and it asks only for the network and, when the scanner opens, the camera.
- **No backups by Android**, because they would copy the session token to the cloud.

## Consequences

### Positive

- One code base for the screens, and new features reach both at once.
- The scanner reads barcodes on the phone. No picture leaves it.

### Negative

- Signing in through OpenID Connect works only in the browser, since the provider sends people back to the server's address.
- The app looks like the web app and not like Android.

### Neutral

- CI signs with a throwaway key, so Android does not install one build over another. Whoever publishes the app brings a real key.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Installable web app only | Works, but people look for an app, and Android limits the camera and storage of web pages more |
| Native screens in Kotlin | A second code base for the same screens |
| A shell that opens the server's own pages | Nothing to show without a connection, and any server could reach the shell |

## References

- [ADR-008: One Address for Every Client](./008-one-address-for-every-client.md)
