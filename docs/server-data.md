# Data on the Server

What an Indifit server stores, field by field, and who can read it. This page follows the schema and the code as of December 2026. Accounts and sessions are in [RSAuth's page](https://github.com/atb00ker/rsauth/blob/main/docs/server-data.md).

Nothing in Indifit is encrypted end to end. The catalog is public, and what people send is meant for moderators and then for everybody. There is no diary of meals and no other private record.

## Fields

| Table | Content | Who reads it |
| --- | --- | --- |
| `products` | Name, brand, barcode, ingredients, nutrition, source, picture address | Everybody, unless a moderator hid it |
| `product_revisions` | Earlier versions with the reason of the change | Everybody |
| `reports` | Tests and news with publisher, verdict, date and address | Everybody |
| `listings` | Pages of a product in shops | Everybody |
| `photos` | Pictures without metadata, and who uploaded them | Everybody once a product uses one. A photo that nobody submits is deleted |
| `submissions` | A proposed change, its author, the decision, the moderator and their note | The author and moderators |
| `trusted_contributors` | Whose changes are published at once, and who decided it | Moderators |

When an account is deleted, its submissions and photos stay without an author.

## Data That Only Passes Through

| Data | What the server sees |
| --- | --- |
| Shop pages from the [extension](./adr/009-shop-extension.md) | Address of the product page, title and barcode, with the network address of the person. Not stored |
| Searches | The words, in the query of the request. Not stored or logged |

Open Food Facts sees the network address of a person when a product has a photo there.

## Where End-to-End Encryption Does Not Apply

| Case | Why |
| --- | --- |
| Catalog, reports and listings | They are public |
| Submissions | A moderator has to read them |
| Usernames | Needed to sign in and to review a contributor's history |

## Leftovers and Copies

- The request log has the method, path, status and duration of each request, never a body or query. The path of a barcode look-up contains the barcode, without the person or their address.
- Backups keep what they had on their day.

## Differences From the Design

None found.
