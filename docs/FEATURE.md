# Indifit Features

## Scope and Shared Rules

Indifit helps people in India identify fresh and packaged foods and read ingredients, nutrients and source-linked evidence before buying. Shoppers use the public web or Android catalog or a Chrome or Firefox extension on supported shop product pages. Signed-in users can contribute. Managers and administrators review; administrators also decide who is a trusted contributor. Each independently hosted instance provides its web app and API at one public address. Public evidence records distinguish source claims, uncertainty and moderation, and nutrition hints do not make a safety finding.

## Feature Index

| ID | Outcome | Status | Applies to |
| --- | --- | --- | --- |
| [F-001](#f-001-search-and-filter-the-catalog) | Search and filter the catalog | Supported | Public web, Android and API readers |
| [F-002](#f-002-scan-or-enter-a-barcode) | Scan or enter a barcode | Supported | Web and Android users with a supported browser or camera |
| [F-003](#f-003-read-product-facts-nutrition-and-provenance) | Read product facts, nutrition and provenance | Supported | Public web, Android and API readers |
| [F-004](#f-004-put-nutrition-amounts-in-everyday-context) | Put nutrition amounts in everyday context | Supported | Public catalog readers |
| [F-005](#f-005-read-independent-test-results-and-news) | Read independent test results and news | Supported | Public web, Android and API readers |
| [F-006](#f-006-configure-the-shopping-extension) | Configure the shopping extension | Supported | Chrome 120+ and Firefox 140+ |
| [F-007](#f-007-see-an-alert-only-for-a-confirmed-product) | See an alert only for a confirmed product | Supported | Extension users on the supported shops |
| [F-008](#f-008-use-the-android-app-or-installed-browser-shell) | Use the Android app or installed browser shell | Supported | Android and web users |
| [F-009](#f-009-sign-in-and-prepare-a-submission) | Sign in and prepare a submission | Supported | Hosted contributors |
| [F-010](#f-010-upload-and-preview-a-product-photo) | Upload and preview a product photo | Supported | Signed-in contributors and moderators |
| [F-011](#f-011-review-changes-and-designate-trusted-contributors) | Review changes and designate trusted contributors | Supported | Managers and administrators |
| [F-012](#f-012-correct-misleading-reports-and-wrong-matches) | Correct misleading reports and wrong matches | Supported | Moderators |
| [F-013](#f-013-import-and-export-the-public-catalog) | Import and export the public catalog | Supported | Operators and public readers of source information |
| [F-014](#f-014-establish-public-launch-moderation-and-request-limits) | Establish public launch moderation and request limits | Required | Operators and the product owner before public launch |

## Identify and Understand Food

### F-001 Search and filter the catalog

**Supported** for Public web, Android and API readers.

Find fresh foods or packaged products by name, alternate names including Hindi, brand and barcode. Search tolerates small spelling mistakes. Filter by kind, category, data source, or tests (any or failed). Ranked results put better matches first; blank query orders by name. A page allows 1–50 entries with offsets up to 10,000. Search uses up to eight normalized words. A product is a specific brand, name and pack size; a barcode identifies at most one variant. Open a result to see exact product details. Unknown filter codes fail rather than broadening the results.

**Acceptance.** Find branded noodles despite a small typo, filter to packaged products and open one pack size. Verify the nearby pack size has its own record and that unknown filters produce an input error.

### F-002 Scan or enter a barcode

**Supported** for Web and Android users with a supported browser or camera.

Open Scan and authorize camera access, or search by typing a barcode. The scanner locally decodes EAN-13, EAN-8, UPC-A and UPC-E and sends the recognized lookup string to the current Indifit origin. A picture is not transmitted to find a barcode. A known code opens its variant; a missing barcode or permission failure leaves a route to manual lookup. Barcodes require supported format and check digit validation.

**Acceptance.** Scan a valid EAN barcode assigned to one variant and open that exact record. Deny camera access and find it using typed lookup instead.

### F-003 Read product facts, nutrition and provenance

**Supported** for Public web, Android and API readers.

Show name, brand, photo if available, description, alternate names, pack size, barcode, ingredients, serving basis, macro- and micronutrients and source credit. Values may be supplied per 100 g or 100 ml and per serving where size is known, with the nutrient's unit. A serving must be above zero and at most 2,000 in the corresponding base units. Reject implausible or contradictory nutrient inputs; show missing data as unknown. Keep product versions with reasons and distinguish fresh from packaged food. Show retailer matches for Amazon.in, BigBasket, Blinkit, Flipkart, JioMart and Zepto when a reviewed link exists. The nutrition and evidence remain usable without visiting a shop.

**Acceptance.** Open a drink with a 250 ml serving and unknown iron. Fat is displayed in its proper unit and can show the serving calculation; iron is unknown and is not included as zero.

### F-004 Put nutrition amounts in everyday context

**Supported** for Public catalog readers.

Use the UK front-of-pack guidance for relative nutrient levels and the Indian label references for daily shares. For packaged products, mark the named nutrients low at or below the first number and high above the second. The sodium thresholds convert salt to sodium by dividing by 2.5, and the large-portion exceptions do not apply. Intermediate amounts are medium. Use food thresholds per 100 g and drink thresholds per 100 ml. Fresh foods receive no levels.

| Nutrient | Food low/high cutoffs | Drink low/high cutoffs |
| --- | --- | --- |
| Fat | 3 g / 17.5 g | 1.5 g / 8.75 g |
| Saturated fat | 1.5 g / 5 g | 0.75 g / 2.5 g |
| Sugars | 5 g / 22.5 g | 2.5 g / 11.25 g |
| Sodium | 120 mg / 600 mg | 120 mg / 300 mg |

Daily shares compare energy, fat, saturated fat, trans fat, added sugar and sodium to the average adult Indian label references of 2,000 kcal, 67 g, 22 g, 2 g, 50 g and 2,000 mg respectively. Display shares per standard basis and known serving. Unknown values have no share or level. Use the references as context without drawing diagnosis or safety conclusions.

**Acceptance.** A packaged food with 3 g fat per 100 g shows Low; at 17.5 g it shows Medium; above 17.5 g it shows High. A fresh food with the same fat value has no level.

### F-005 Read independent test results and news

**Supported** for Public web, Android and API readers.

Read reports on a product and browse the cross-product report feed, newest first, filtered by Test or News and Positive, Negative, Mixed or Neutral classification. Open a standalone report page with the tested sample, publisher, source verdict, tester, original link, Report A Mistake and Share. Current conclusive pass results yield Passed, and a conclusive failure yields Failed when there is no pass. A current pass and current failure yield Conflicting. A product with no current test is Untested, while tests without a conclusive direction can yield Inconclusive. Only current tests affect the summary; news and outdated tests do not. A reported source verdict is not an independent Indifit safety claim.

**Acceptance.** Add a positive news item to an untested product and see it stay Untested. Publish a pass and a failure and see Conflicting, with both original source links separately available.

## Use Indifit While Shopping

### F-006 Configure the shopping extension

**Supported** for Chrome 120+ and Firefox 140+.

Load the unpacked Chrome package or load the Firefox archive as a temporary add-on, which Firefox removes when it closes. Choose an Indifit origin and approve access to that origin. Use HTTPS except for a server on the same device. A successful change discards the former server’s permission when no longer needed and drops outdated match data. A failed connection or authorization releases the newly requested permission and retains the previous server. A lookup can time out after 20 seconds. Support Amazon.in, BigBasket, Blinkit, Flipkart, JioMart and Zepto product URLs. The extension sends the stripped product address, title and an unambiguous barcode to the chosen origin; search, carts and checkout do not trigger lookups. The configured server sees the IP address and the product; a remote credited image host sees relevant image requests. A failed lookup updates the panel with an unavailable state. The popup and in-page alert share the extension UI inside its isolated frame.

**Acceptance.** Open an Amazon product page, verify its tracking parameters are omitted, then open the cart and verify it sends no product lookup.

### F-007 See an alert only for a confirmed product

**Supported** for Extension users on the supported shops.

Confirm an exact barcode or reviewed listing URL. If a title alone suggests one or a few candidates, mark the icon and label the result a possible match. Show facts only after the shopper chooses a candidate. A confirmed product with current news or a test can display an automatic popover. With no current report, nutrition and the complete product link are still available through the icon. Closing the alert lasts until the browser closes for the same product page. When the shop swaps products on the same page, discard a stale old barcode and check the new product. Empty or mismatched results stay unconfirmed.

**Acceptance.** Open a matched listing with a failure, close the popover and revisit the listing in the same browser session; the popup stays dismissed but the panel can still open. A listing with title-only similarity displays possible choices without a test claim.

### F-008 Use the Android app or installed browser shell

**Supported** for Android and web users.

Android 8 and newer bundles the web screens, asks for the server on first launch, accepts HTTPS or a same-device development origin, and ends the old server session when changing it. Workflow APKs use a new debug signature per build, so replacing one requires uninstalling the previous test build. The native app is Android; web remains the cross-platform surface. The shell opens external links in the browser and requests camera access for scanning. Android supports the password flow; OpenID Connect uses the browser. Android cloud backup is disabled for its session data. A compatible browser can install the web app from HTTPS or localhost. The service worker falls back to the cached shell when the server is unavailable, returns 5xx, or takes over three seconds. Catalog requests still require the instance. A release notice offers reload and never interrupts a draft automatically.

**Acceptance.** Open the installed shell offline and see the interface with an unavailable catalog request. Reconnect, search and open a source link. Change the native app's server and verify the old session is cleared.

## Contribute and Moderate

### F-009 Sign in and prepare a submission

**Supported** for Hosted contributors.

Sign in or register through the instance's configured RSAuth methods. Web can use the configured OpenID provider. A first administrator completes the instance setup flow. Account settings provide session, password and appearance controls as applicable. Contributors can submit a new product, correction, test or news report, store listing or a problem. New contributions give source evidence, and the form discloses the facts and image licenses before submission. The contributor can inspect their submissions, status and review outcome and withdraw their own pending submission. Withdrawal returns 204 on success, 422 when it has already been decided and 404 for another contributor’s submission; unreviewed content is restricted to them and moderators. Ordinary submissions have a 50/day limit, with 500/day for trusted authors.

**Acceptance.** From an ordinary account, submit a product that does not exist. It appears pending to its author and remains absent from public search.

### F-010 Upload and preview a product photo

**Supported** for Signed-in contributors and moderators.

Upload JPEG, PNG or WebP bytes up to 8 MiB, with a daily allowance of 50 photos per account. Decode and rewrite as JPEG without embedded metadata. Owner or moderator previews an unpublished upload with private, no-store access. Attach the photo to a submission within one day or unused upload cleanup can remove it. Public access is available after publication and only while the attached product is public. The server serves 404 after hiding the product; previous public images could remain in a browser cache for up to one day. Unsupported or invalid media returns an input error; oversized uploads return 413.

**Acceptance.** Upload a photo that contains EXIF fields. Before review, anonymous access gives 404 and its owner can preview the rewritten photo. Approve the submission and verify the public product image carries no EXIF metadata.

### F-011 Review changes and designate trusted contributors

**Supported** for Managers and administrators.

List pending submissions and inspect their details. Approve atomically to publish, or reject with the recorded decision. Product corrections specify the revision they were based on; a stale revision cannot be approved and requires resubmission against current data. Show historical revisions and the reasons publicly. Trusted contributors and moderators auto-publish eligible submissions and these are identified as automatic. Problems always wait for manual review. Administrators inspect contribution counts (approved and rejected) and grant or revoke trust; a numeric threshold does not grant trust automatically. Non-owners cannot read another person's pending contribution.

**Acceptance.** Submit two corrections from the same published revision and approve one. The other approval fails against the changed product. Grant a contributor trust and verify their next eligible change is marked automatic, while their problem report is still pending.

### F-012 Correct misleading reports and wrong matches

**Supported** for Moderators.

Mark outdated reports when the formulation changes; keep them marked and visible without contributing to the current test summary. Retract a report or hide a product with a recorded reason. A wrong shop match can be reported as a problem; a moderator can remove the reviewed linkage and prevent further confirmation from that link. Retain moderation records and avoid silently rewriting evidence. A revised product's changes remain accessible through authorized public history while the product is visible.

**Acceptance.** Mark the only failing result for a prior recipe outdated and see the corresponding status retained with that report while the current product summary no longer counts it. Remove an erroneous shop link and check the same address is no longer confirmed by that link.

### F-013 Import and export the public catalog

**Supported** for Operators and public readers of source information.

Import the 152 selected USDA SR Legacy fresh food records and products sold in India from the Open Food Facts compressed CSV export. Refresh existing imported entries without replacing contributor corrections or revealing hidden items. Preserve source attributions and show source licenses. USDA amounts are typical for the source region; Indian varieties may differ. Open Food Facts values may be incomplete or old, and contradictory amounts are skipped. The public JSON Lines export has one public product per line and excludes accounts, submissions and reports. Publish an adapted Open Food Facts database under its ODbL obligations; its contents are DbCL 1.0 and photos CC BY-SA. The project has no suitable open license for the documented Indian Food Composition Tables or derived Indian Nutrient Databank and uses neither; contributor facts use ODbL and photos use CC BY-SA 4.0.

**Acceptance.** Correct a sourced item and hide another, refresh the source import and export. The corrected item remains corrected and the hidden item is absent. No private submission or account appears in the export.

### F-014 Establish public launch moderation and request limits

**Required** for Operators and the product owner before public launch.

Apply rate limits to public search, store listing matches and photo delivery at the reverse proxy and verify configured authentication and contribution limits. Require configured administrator and moderator MFA, and exercise a complete database and matching authentication-secret restore. Define a policy for handling reports about brands, an accessible correction request path, ownership of moderation and retraction turnaround. Provide appropriate submission terms for user-contributed data and images. The owner’s policy and deployment review remain outstanding. Additional photo screening depends on contribution volume.

**Acceptance.** A configured public endpoint rejects requests after exceeding its chosen quota and resumes when the quota resets. The application explains where an affected party can request a correction and an eligible reviewer can record the decision.

## Open Questions

- F-006 and F-007 need checks on real retailer pages in Chrome and Firefox. Which shops and browser releases are supported when their markup or product URL changes?
- F-014 depends on the owner selecting published moderation policy, service limits and terms. What detail may a public retraction show?
- Photo recognition as an input remains deferred. Barcode, search and reviewed listing URLs are the current matching surfaces.
- Android and web have independent catalog search. Which physical devices and accessibility levels should be release gates?
