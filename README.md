# AgriBasket AI

## Current architecture

- Frontend: vanilla HTML/CSS/JavaScript served from `public/`.
- API: Node.js 22+ and Express 4.
- Authentication: Firebase Authentication email/password; API verifies Firebase ID tokens.
- Data: Firebase Firestore through a server-only Firebase Admin SDK repository.
- AI: deterministic Node.js calculations; optional OpenRouter intent classification from the backend.
- Checked-in hosting configuration: Firebase Hosting serves `public/` and rewrites `/api/**` to the Cloud Run service `agribasket-api` in `us-central1`. The Dockerfile packages the Express API and static frontend for Cloud Run. No Render deployment configuration is checked into this repository; a separate manual Render deployment would need its own setup.

Firestore collections are `users/{uid}`, `products/{productId}`, `orders/{orderId}` (items embedded), `stockReceipts/{receiptId}`, `deliveries/{deliveryId}`, and optional `stockLots/{lotId}`. User and order links use Firebase UIDs. Firestore rules deny direct client access; the API uses the Admin SDK.

## Audit findings

| Feature | Frontend | Backend | Database | Status | Required fix / limitation |
|---|---|---|---|---|---|
| Customer registration and login | Forms use API; no demo passwords | Firebase Auth REST flow; customer-only signup | User profile in Firestore | Partially implemented | Enable Email/Password, configure API key/credentials, then run end-to-end account tests. |
| Staff authorization | Role-specific views | ID-token verification and operations/delivery custom claims | Staff profile and claims | Partially implemented | Provision staff with `npm run set-role -- <email> <operations\|delivery>`; verify in the configured project. |
| Profile management | View/edit forms | Own-profile authorization; Auth-managed email/password; deletion waits for terminal orders and anonymizes retained order/delivery records | `users/{uid}`, `orders`, `deliveries` | Partially implemented | Live Firebase verification remains. Email verification, password reset UI, and recurring schedule/cutoff automation are not complete. |
| Product catalogue and admin CRUD | Catalogue and operator add/edit/unavailable controls | Public read; operator-only mutations | `products/{productId}` | Partially implemented | Every sellable product now needs a verified non-negative integer `stockQuantity`; existing products must be reconciled with a physical count before ordering is enabled. |
| Basket and price calculation | Quantity controls and totals | Server re-reads current product prices and stock inside the order transaction | Product docs; no persistent basket | Partially implemented | Unknown stock now blocks checkout. Basket remains browser-session state; payments are not integrated. |
| Orders and delivery creation | Checkout and history; idempotency key | Transactionally stores order, items, and queued stop; rejects invalid quantities; transitions are constrained | `orders`, `deliveries`, product stock | Partially implemented | Requires Firebase integration testing and real numeric stock. No payment processing. |
| Delivery schedule preference | Customer selects one-time, weekly, bi-weekly, or monthly at checkout | The selected value is stored on the order | `schedule` on order | Partially implemented | Each checkout creates one order. There are no pause/skip controls, recurring order scheduler, delivery cutoff enforcement, or future-cycle generator. |
| Procurement and receipts | Live recommendation table and receipt form | Deterministic recommendations; operator-only receipt writes | Product stock and `stockReceipts` | Partially implemented | Numeric inventory and per-product procurement constraints are not present in the supplied SQL fixture; purchasing remains approval-only/manual. |
| Delivery updates | Operations assigns a courier; courier sees assigned stops only | Assignment is checked on reads and status updates; only dispatched assigned stops can be completed | `deliveries` and matching `orders` | Partially implemented | Existing unassigned stops need assignment. Coordinates, proof-of-delivery, and optimized routing are not implemented. |
| Sales reports/export | Report and CSV download | Delivered-order aggregates, limited to 1,000 recent orders | `orders` and `products` | Partially implemented | Validate against production data; larger reporting needs paginated/aggregated reporting. |
| Forecasting | Procurement view | Four-week mean/ceiling forecast; requires activity in at least two weeks | Recent orders | Partially implemented | No forecast is returned when history is insufficient; not statistically validated for seasonality. |
| Inventory/spoilage | Risk panel | Low-stock detection and 14-day expiry checks | Numeric product stock; optional `stockLots` | Partially implemented | Lot expiry analysis reads optional `stockLots`, but no supported receipt-to-lot workflow or FIFO depletion/restoration exists. Do not treat lot quantities as current on-hand stock until those workflows are implemented. |
| Personalized basket | Budget-based suggestions | Purchase-history-ranked deterministic basket, budget capped | Customer orders and products | Partially implemented | No explicit dietary/preferences profile or nutrition constraints. |
| Bangla/English business assistant | Admin question form | Authorized data retrieval; deterministic answers; optional model classification with local fallback | Firestore business records | Partially implemented | Only supported intents are answered; results are limited by the source data. OpenRouter is not required for local intent fallback. |
| File uploads | None found | None | Firebase Storage not required | Missing | Add only if product/customer upload functionality is requested. |
| Data migration | No migration UI | No legacy database export available | Supplied SQL is schema/demo rows only | Blocked | Obtain a valid old-database export/backup before migrating real customer/order data. |
| Deployment | Hosting configuration added | Cloud Run Dockerfile/config added | Firebase project configuration is portable | Partially implemented | Cloud resources, IAM, secrets, billing approval, and a deployment have not been performed. |

### Audit and security notes

- `database.sql` defines tables and contains sample products, staff rows, receipts, and delivery rows. It is not a full export of the expired FreeSQL database. The ZIP files contain project-source copies, not a database backup.
- No old database connection or migration script was executed. No customer data was changed or tested.
- The legacy SQL schema stores passwords as plaintext, and legacy source/archive files contain old database credentials. Those credentials were not used. Do not reuse the sample accounts/passwords; rotate or disable any still-active database credentials and remove old archives from any shared repository.
- The OpenRouter key pasted in the request must be revoked and replaced. It is not present in this code. Keep the replacement only in local environment/Secret Manager.
- No production Firebase account, Firestore data, Authentication users, OpenRouter request, or deployment was accessed from this workspace.

## Recent code review fixes

The `ux-and-product-management-fixes` branch contains these targeted changes:

- Firebase Hosting now rewrites `/api/**` to the documented Cloud Run service `agribasket-api` in `us-central1`.
- The browser uses same-origin `/api` requests when hosted, avoiding the old hardcoded Render API URL.
- Inventory risk analysis reports already-expired lots, reads Firestore Timestamp expiry values, recognizes both camelCase and snake_case expiry fields, and includes zero-stock products in its low-stock alerts.
- The Operations inventory panel identifies the affected products and distinguishes out-of-stock from low-stock records.
- Personalized basket suggestions use completed purchases only, exclude inactive or zero-stock products, and cap suggested quantities at recorded stock.
- Demand forecasting counts delivered orders only and checks history separately for each product before returning a forecast.
- Procurement pack sizes, safety stock, and minimum/maximum quantities must be whole numbers.
- Customer registration and profile updates accept only the subscription plans, schedules, and delivery areas offered by the interface.
- Product details can be edited without inventing an unverified stock count; the editor uses a mobile-friendly form.
- A stale or unavailable product in a customer's basket is identified and must be removed or corrected before checkout.
- Catalogue category filters are built from active product data, so operator-created categories remain discoverable.
- Courier failure reports use an in-app reason form instead of a browser prompt; failed delivery retries do not deduct stock again.
- Delivery stops are grouped by their recorded delivery area, not an inferred Route A/Route B label.
- Failed deliveries remain open for account-deletion checks until Operations retries them or closes the order after confirming the returned goods; closing restores stock.
- Customer order history shows courier failure reasons and displays the real order status; pause/skip controls are removed because recurring orders are not active.
- Courier completion is rejected if its linked order is missing, mismatched, or not in the Dispatched state.
- Failed token refresh clears the expired session and returns the user to sign-in instead of leaving a stale signed-in interface.
- Temporary profile API failures no longer erase a saved login session; the UI returns to guest mode with a retry message while retaining the token, and clears the session only for authorization failures.
- Operations order-status updates validate and save optional outcome notes instead of referencing an undeclared variable.
- Failed deliveries remain non-terminal for account deletion until Operations retries them or closes them after checking returned stock.
- Assigning a legacy delivery stop now writes its matching order ID, so courier completion can validate the delivery/order link.
- Local AI intent matching checks demand-forecast phrases before the broader high-demand/top-products rule.
- If courier choices fail to load, Operations can still see the delivery stops.
- Only the assigned courier can complete a dispatched delivery; the linked order and delivery status are updated together.
- Basket and procurement recommendations reject malformed stock counts instead of treating fractional or negative counts as unlimited stock.
- Stock receipt inputs require a non-empty supplier and safe integer quantities; malformed existing stock counts are rejected.
- Cancellation restocking avoids writing totals outside JavaScript's safe integer range.
- Product edits use Firestore transactions so concurrent checkouts and stock receipts do not silently overwrite stock deductions.
- Demand forecasts and procurement recommendations reject unsafe cumulative unit totals; sales revenue is aggregated using validated cents.
- Guest users can browse the catalogue without a signed-in profile.
- Customer order history presents cancellations clearly, escapes displayed product data, and safely encodes record IDs in UI actions.

- Orders now require a recorded safe-integer stock quantity; the customer catalogue blocks products with unknown or zero stock.
- New products require an opening stock count, and demo seed products carry explicitly marked demo quantities.
- Delivery stops are assigned to Firebase delivery-role accounts. Courier reads and delivery updates are restricted to the assigned UID; operations can reassign queued or dispatched stops.
- Orders cannot move to Dispatched until a courier is assigned. Repeated requests with the same idempotency key return the existing order with HTTP 200.
- Added `/healthz` for Render liveness checks, API no-store/security headers, and basic login/registration throttles.

These changes are source-level fixes only. Automated tests do not prove live Firebase behavior or the Render deployment. Render health, Firebase Auth, Firestore permissions, real stock counts, and live order/delivery flows still need checks against the deployed service.

## Local setup

1. In Firebase Console, enable **Authentication → Email/Password** and create a Firestore database in the chosen region.
2. Copy `.env.example` to `.env`. Set `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY`. For local Admin SDK access, set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file outside the project. Never commit that file or `.env`.
3. Install and run:

   ```sh
   npm install
   npm test
   npm start
   ```

   To create demo products in a non-production project, set `SEED_DEMO_DATA=true` in `.env`, then run `npm run seed`. The script creates only missing products; it does not create users, orders, stock counts, or sales. Reset the flag afterward.
4. Create customer accounts through the UI. To grant staff privileges, run:

   ```sh
   npm run set-role -- staff@example.com operations
   npm run set-role -- courier@example.com delivery
   ```

   The target user must already have registered and have a Firestore profile. The script revokes existing sessions after changing the role, so the user must sign in again to receive the updated custom claims.

## Render deployment configuration

The project is intended to run as one Render web service. Render serves `public/` and the Express API from the same origin, so the browser uses relative `/api` URLs. Configure the Render service as follows:

- Runtime: Node.js 22 or the included Dockerfile.
- Build command: `npm ci`.
- Start command: `npm start`.
- Health check path: `/healthz` (liveness only; it does not depend on Firestore).
- Required environment variables: `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `GOOGLE_APPLICATION_CREDENTIALS`.
- For product photo uploads, create/enable a Firebase Storage bucket and set `FIREBASE_STORAGE_BUCKET` to its bucket name (without the `gs://` prefix). Grant the Render service account permission to create and read objects in that bucket. The upload API stores JPG/PNG/WebP photos up to 5 MB and returns Firebase download URLs.
- For `GOOGLE_APPLICATION_CREDENTIALS`, use a Render secret file containing a Firebase service-account JSON key and set the variable to that mounted file path. Never commit the JSON key.
- Optional: `OPENROUTER_API_KEY` and `OPENROUTER_MODELS`. Store the key as a Render secret, never in frontend code or Git.
- Optional: `CORS_ORIGINS` only when a separate frontend origin needs API access. Same-origin Render hosting does not require CORS.

The `/api/health` endpoint checks Firestore connectivity and returns HTTP 503 when Firestore is unavailable. The `/healthz` endpoint is intended for Render's process health check. The included `Dockerfile` uses Node.js 22 and starts the same Express application.

`firestore.rules` denies direct client reads and writes; the backend uses Firebase Admin SDK. Deploy the rules and indexes to the Firebase project separately if you change them. No Firebase Hosting or Cloud Run deployment is required for the Render setup. The existing `firebase.json` Cloud Run rewrite is legacy configuration and is not used by the Render service.

The AI assistant uses OpenRouter only when both the key and model list are configured. The model classifies the question into a supported intent; the API builds the answer from Firestore records. The model does not receive business records. If model calls fail or are not configured, local English/Bangla intent matching is used.

Login and registration throttles, plus the AI assistant limit, are process-local. They reduce basic abuse on a single Render instance but are not shared across multiple instances. Add a shared Redis-backed rate limiter before enabling horizontal scaling. Operations Managers can upload product photos from a phone or computer; the browser resizes them before sending them to the authenticated API, and the server validates file signatures before saving them to Firebase Storage.

## Legacy data migration

The supplied `database.sql` is a demo schema/fixture, not an export of the expired remote database. Do not import its demo passwords/users as real accounts. If a valid export is later obtained, first store a protected backup and transform data into the collections above. Firebase Auth migration cannot safely reuse plaintext passwords; require customer password resets unless valid Firebase-compatible password hashes are available. No live legacy rows have been migrated.

## Moving to another Firebase project

1. Obtain authorization in both Firebase projects and create Firestore in a compatible location.
2. Back up/export the source Firestore database to a protected Cloud Storage bucket, then import it into the target project. Example commands (exports/imports can incur charges):

   ```sh
   gcloud firestore export gs://BUCKET/agribasket-backup --project SOURCE_PROJECT
   gcloud firestore import gs://BUCKET/agribasket-backup --project TARGET_PROJECT
   ```

3. Export/import Firebase Authentication users using Firebase CLI/Admin tools and the source project's password-hash parameters. If source records have plaintext passwords rather than compatible hashes, do not migrate them; require password resets.
4. Product photos are stored in Firebase Storage. When migrating projects, copy the exact source bucket to the target bucket with a Cloud Storage transfer/`gcloud storage rsync`, preserving object metadata and download-token metadata.
5. Deploy `firestore.rules` and `firestore.indexes.json` to the target. Re-enable Email/Password, set authorized domains, and review API-key restrictions.
6. Update `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, Cloud Run service-account IAM, OpenRouter Secret Manager configuration, Hosting project selection, and Cloud Run deployment. The business logic and collection names do not need project-specific edits.
7. Verify login, role claims, customer isolation, product stock, orders, deliveries, and AI data access in the target; then revoke source credentials only after sign-off.

## Tests

`npm test` runs deterministic AI, inventory, courier-ownership, health, and API authorization tests. GitHub Actions also runs `node --check` on the frontend, backend, scripts, and test files. These checks do not contact Firebase, OpenRouter, or the expired SQL database. Live Firebase CRUD/auth, real stock transactions, and deployment remain unverified until Firebase resources and credentials are configured.
