# AgriBasket AI

## Current architecture

- Frontend: vanilla HTML/CSS/JavaScript served from `public/`.
- API: Node.js 22+ and Express 4.
- Authentication: Firebase Authentication email/password; API verifies Firebase ID tokens.
- Data: Firebase Firestore through a server-only Firebase Admin SDK repository.
- AI: deterministic Node.js calculations; optional OpenRouter intent classification from the backend.
- Hosting: Firebase Hosting with an `/api/**` rewrite to Cloud Run (`agribasket-api`, `us-central1`).

Firestore collections are `users/{uid}`, `products/{productId}`, `orders/{orderId}` (items embedded), `stockReceipts/{receiptId}`, `deliveries/{deliveryId}`, and optional `stockLots/{lotId}`. User and order links use Firebase UIDs. Firestore rules deny direct client access; the API uses the Admin SDK.

## Audit findings

| Feature | Frontend | Backend | Database | Status | Required fix / limitation |
|---|---|---|---|---|---|
| Customer registration and login | Forms use API; no demo passwords | Firebase Auth REST flow; customer-only signup | User profile in Firestore | Partially implemented | Enable Email/Password, configure API key/credentials, then run end-to-end account tests. |
| Staff authorization | Role-specific views | ID-token verification and operations/delivery custom claims | Staff profile and claims | Partially implemented | Provision staff with `npm run set-role -- <email> <operations\|delivery>`; verify in the configured project. |
| Profile management | View/edit forms | Own-profile authorization; Auth-managed email/password | `users/{uid}` | Partially implemented | Live Firebase verification remains. Recurring schedule/cutoff fields are not automated. |
| Product catalogue and admin CRUD | Catalogue and operator add/edit/unavailable controls | Public read; operator-only mutations | `products/{productId}` | Partially implemented | Seed/configure Firestore and verify operator access. Numeric stock is optional and must be entered from trusted inventory records. |
| Basket and price calculation | Quantity controls and totals | Server re-reads current product prices and recomputes totals | Product docs; no persistent basket | Partially implemented | Stock is enforced/decremented only where a numeric `stockQuantity` exists; basket is browser-session state. |
| Orders and delivery creation | Checkout and history; idempotency key | Transactionally stores order, items, and queued stop; rejects invalid quantities; transitions are constrained | `orders`, `deliveries`, product stock | Partially implemented | Requires Firebase integration testing and real numeric stock. No payment processing. |
| Subscription pause/skip | Controls persist order-cycle flags | Own-order authorization | `cycleStatus` on order | Partially implemented | No recurring order scheduler, delivery cutoff enforcement, or future-cycle generator exists. |
| Procurement and receipts | Live recommendation table and receipt form | Deterministic recommendations; operator-only receipt writes | Product stock and `stockReceipts` | Partially implemented | Numeric inventory and per-product procurement constraints are not present in the supplied SQL fixture; purchasing remains approval-only/manual. |
| Delivery updates | Courier stop controls and required failure reason | Delivery-role-only updates; only dispatched stops can complete | `deliveries` and matching `orders` | Partially implemented | All delivery-role accounts can see all stops; individual courier assignment, coordinates, and proof-of-delivery are not implemented. Stops are grouped by area only. |
| Sales reports/export | Report and CSV download | Delivered-order aggregates, limited to 1,000 recent orders | `orders` and `products` | Partially implemented | Validate against production data; larger reporting needs paginated/aggregated reporting. |
| Forecasting | Procurement view | Four-week mean/ceiling forecast; requires activity in at least two weeks | Recent orders | Partially implemented | No forecast is returned when history is insufficient; not statistically validated for seasonality. |
| Inventory/spoilage | Risk panel | Low-stock detection and 14-day expiry checks | Numeric product stock; optional `stockLots` | Partially implemented | No spoilage estimate without actual lot quantities and expiry dates. |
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

The `audit-fixes-2026-11` branch contains these targeted changes:

- Firebase Hosting now rewrites `/api/**` to the documented Cloud Run service `agribasket-api` in `us-central1`.
- The browser uses same-origin `/api` requests when hosted, avoiding the old hardcoded Render API URL.
- Inventory risk analysis now reports already-expired stock lots as `expired`, instead of silently omitting them.
- Personalized basket suggestions now exclude inactive or zero-stock products and cap suggested quantities at recorded stock.
- Regression tests cover expired lots and stock-limited recommendations.
- Demand forecasting now counts delivered orders only, avoiding inflated demand from orders that are still being prepared or dispatched.
- Basket and procurement recommendations reject malformed stock counts instead of treating fractional or negative counts as unlimited stock.
- Stock receipt inputs require a non-empty supplier and safe integer quantities; malformed existing stock counts are rejected.
- Cancellation restocking avoids writing totals outside JavaScript's safe integer range.

These changes are source-level fixes only. Automated tests, live Firebase behavior, Cloud Run deployment, and the hosted website have not been executed or verified in this review environment.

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

   The target user must already have registered and have a Firestore profile. They must refresh/sign in again to receive updated custom claims.

## Firebase and deployment configuration

- `firebase.json` hosts only `public/` and rewrites `/api/**` to Cloud Run service `agribasket-api` in `us-central1`.
- `.gcloudignore` excludes local environment files, SQL fixtures, and source ZIP archives from Cloud Build uploads.
- `firestore.rules` denies all direct client reads/writes. Deploy it with `firestore.indexes.json`.
- Run the API on Cloud Run using the included `Dockerfile`. Give its service account only the Firestore access and Firebase Authentication Admin permissions required by the API.
- Set `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `CORS_ORIGINS` as Cloud Run environment configuration. Put the replacement `OPENROUTER_API_KEY` in Secret Manager, not a Docker build argument or browser setting.
- `OPENROUTER_MODELS` is an optional comma-separated model fallback list. No model is called unless both the key and model list are configured. The API validates the model's JSON intent and falls back to local English/Bangla keyword classification if all configured models fail. The model receives only the question for intent classification, not business records. API answers are generated from Firestore results. Model pricing/availability is not guaranteed; configure only models you have approved.
- AI request limiting is in-memory per API instance. Use a shared rate limiter before scaling horizontally.
- No Firebase Storage feature exists in the source, so no Storage bucket/rules were added.

Before deploying, manually approve any required billing, enable Cloud Run/Firestore/Auth/Cloud Build APIs, grant IAM, and create the replacement OpenRouter secret in Secret Manager. In PowerShell, set the project ID and deploy:

```powershell
$env:FIREBASE_PROJECT_ID = "agribusketai"
gcloud run deploy agribasket-api --source . --region us-central1 --project $env:FIREBASE_PROJECT_ID --allow-unauthenticated
firebase deploy --only firestore:rules,firestore:indexes,hosting --project $env:FIREBASE_PROJECT_ID
```

Configure the Cloud Run service environment (`FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `CORS_ORIGINS` set to the exact deployed Hosting origin(s)); mount `OPENROUTER_API_KEY` from Secret Manager only if using OpenRouter. Public Cloud Run invocation is needed for the Hosting rewrite; API business routes still require Firebase ID tokens. No URL is available until these account actions and deployment are completed.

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
4. No Storage files are currently used. If Storage is added later, copy the exact source bucket to the target bucket with a Cloud Storage transfer/`gcloud storage rsync`, preserving object metadata and access policy.
5. Deploy `firestore.rules` and `firestore.indexes.json` to the target. Re-enable Email/Password, set authorized domains, and review API-key restrictions.
6. Update `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, Cloud Run service-account IAM, OpenRouter Secret Manager configuration, Hosting project selection, and Cloud Run deployment. The business logic and collection names do not need project-specific edits.
7. Verify login, role claims, customer isolation, product stock, orders, deliveries, and AI data access in the target; then revoke source credentials only after sign-off.

## Tests

`npm test` runs deterministic AI unit tests and verifies anonymous requests cannot access protected API routes. These tests do not contact Firebase, OpenRouter, or the expired SQL database. Live Firebase CRUD/auth, real stock transactions, and deployment remain unverified until Firebase resources and credentials are configured.
