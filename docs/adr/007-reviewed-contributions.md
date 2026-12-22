# ADR-007: Reviewed Contributions

## Status

Accepted

## Context

People add products, photos, corrections and test reports. A wrong entry can harm a brand or a shopper, and review has to work with few moderators. Tests can disagree, and recipes change.

## Decision

- Every change is a submission: a product, a correction, a report, a shop page or a problem. It is private to its author and the moderators until it is approved. Approval publishes it in the same transaction.
- Roles come from RSAuth: a user contributes, a manager moderates, and an administrator also decides whom to trust. The list of contributors shows how many submissions of each were approved and rejected.
- Changes of trusted contributors and moderators are published at once and marked as automatic. A problem always waits for a person.
- A correction names the revision it is based on. If the product changed since, the moderator cannot approve it. Every earlier revision stays public with the reason of the change.
- A report names its publisher and the original address, and a test also names who tested. The verdict is the one of the source.
- Tests of a product are summed up as `untested`, `passed`, `failed`, `conflicting` or `inconclusive`. One pass and one failure are `conflicting`. News never counts as a test.
- When a recipe changes, a moderator marks older reports as outdated. They stay visible and no longer count.
- A wrong match is reported as a problem. A moderator removes the link of the shop page.
- Moderators hide products and retract reports with a reason, and nothing is deleted.
- Photos are decoded and written again, without their metadata. A photo that nobody submits is deleted.
- A person sends at most 50 submissions and 50 photos a day, a trusted one 500 submissions.

## Consequences

### Positive

- Nothing unreviewed looks like evidence.
- Disagreement is visible instead of averaged.

### Negative

- Corrections to a busy product may have to be sent again.

### Neutral

- Reviews are per submission. There is no voting.

## Alternatives Considered

| Alternative | Why rejected |
| --- | --- |
| Publish first, review later | A false failure could spread before anyone looks |
| Trust people automatically after some approvals | Easy to farm. The history informs an administrator instead |
| One score per product | Hides who tested what, and makes missing tests look like a result |

## References

- [ADR-005: Authentication With rsauth](./005-authentication-with-rsauth.md)
- [Requirements](../product/requirements.md)
