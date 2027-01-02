# Indifit Architecture

## Catalog and Entry Points

The Rust server and PostgreSQL are authoritative for foods, product identifiers, nutrient values, ingredients, source references, images and moderated changes. Serve web assets and the API under the instance's single address. The Android shell loads the same catalog; camera support and an ordinary manual input both feed the same barcode matching rule. The shopping extension has supported-site adapters and uses the selected server to confirm a candidate before rendering an alert.

## Contribution and Provenance

Separate published products from pending submissions. Record authorship, supplied evidence, status and reviewer decisions. Use RSAuth roles for sign-in and review. Trusted contributor behavior remains an explicit administrative choice. A withdrawn or rejected submission never silently changes the public catalog. Validate product photos, preview them and retain the accepted record's provenance. Keep datasets and published evidence distinct from user-managed credentials and private moderation context.

Normalize identifiers at ingest, preserve quantities and units and calculate human-readable reference shares for display. Catalog imports validate records independently and avoid ambiguous matches. Exports carry the public facts and sources without exposing private state. Provide a clear unknown result for product or barcode misses. Do not fetch arbitrary addresses or treat shop listings as a nutrition or safety authority.

## Verification

Check malformed identifiers, scanner permission refusal, multiple candidate products, source conflicts, missing nutrients and labeled values outside thresholds. Verify pending, withdrawn, accepted and rejected contributions against the public read. Exercise every shop adapter on confirmed and ambiguous matches. Check backups and deployment authorization before public launch.

See [Features](FEATURE.md) for precise behavior and [the companion document](IDEA.md) for its context.
