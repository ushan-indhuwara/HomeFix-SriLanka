# HomeFix Node.js API

Express + MongoDB version of the HomeFix REST API. It uses the same `homefix` database and collections as `backend/java-server`; it does not seed, clear, or migrate existing records. The Java server is kept as a fallback.

## Requirements

- Node.js 20 or newer
- MongoDB Atlas network access allowed for this computer

Install packages once from this folder:

```powershell
npm install
```

Start the API using `backend/node-server/.env` (it contains the Atlas credentials and JWT secret):

```powershell
.\run-node-backend.ps1
```

It uses port `8081` by default so it can run beside the Java API on `8080`. Check it in another PowerShell window:

```powershell
Invoke-RestMethod http://localhost:8081/api/health
Invoke-RestMethod http://localhost:8081/api/services | ConvertTo-Json -Depth 5
```

After you stop the Java server, start Node on port `8080` so the existing Vite `/api` proxy continues to work:

```powershell
.\run-node-backend.ps1 -Port 8080
```

To create the first administrator without starting the HTTP server, set
`HOMEFIX_ADMIN_EMAIL` and `HOMEFIX_ADMIN_PASSWORD` in `.env`, then run:

```powershell
npm run bootstrap:admin
```

The bootstrap is idempotent: an existing account with the configured email is
left unchanged. The same bootstrap also runs automatically on API startup.

To insert synthetic QA accounts and provider profiles, select the dedicated
test database and run:

```powershell
$env:MONGODB_DB_NAME = 'homefix_test'
npm run seed:test-accounts
```

It creates two synthetic service categories, two customers, and two providers;
prints generated passwords once; and stores only password hashes. Provider
profiles start as `PENDING` and need admin approval before appearing in public
provider search. The script refuses other databases unless explicitly allowed.
To put QA data in the active `homefix` database, explicitly opt in:

```powershell
$env:MONGODB_DB_NAME = 'homefix'
$env:HOMEFIX_ALLOW_MAIN_DATABASE_TEST_SEED = 'true'
npm run seed:test-accounts
```


To populate a clearly isolated demo marketplace for the homepage and dashboard, use
`homefix_demo` (the seed script refuses to write to any other database):

```powershell
$env:MONGODB_DB_NAME = 'homefix_demo'
npm run seed:demo
```

The seed is repeatable and creates three demo customers, four approved demo
professionals, eight open customer requests, and twelve completed demo bookings
with sample reviews. Demo reviews and profiles are labeled in the UI. Demo
accounts use `HomeFixDemo!2026`; customers are `demo.customer@example.test`,
`demo.customer2@example.test`, and `demo.customer3@example.test`. Provider
accounts are `demo.electrician@example.test`, `demo.plumber@example.test`,
`demo.ac@example.test`, and `demo.cleaner@example.test`.
The OpenAPI 3 specification is in [openapi.json](./openapi.json).

## Local Docker and performance check

The Compose stack uses its own MongoDB container and the isolated
`homefix_performance_test` database. It does not use the Atlas URI in `.env`.
Generate a temporary JWT key and start the services from this folder:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$env:HOMEFIX_JWT_SECRET = [Convert]::ToBase64String($bytes)
docker compose up --build -d
```

After the API health check passes, seed 10,000 synthetic provider profiles and
run 100 concurrent clients (10 searches each). The test refuses non-local MongoDB
or API URLs and only deletes records with its private synthetic user ID prefix:

```powershell
$env:MONGODB_URI = 'mongodb://127.0.0.1:27018'
$env:MONGODB_DB_NAME = 'homefix_performance_test'
$env:HOMEFIX_PERFORMANCE_CONFIRM = 'YES'
$env:HOMEFIX_PERFORMANCE_API_URL = 'http://127.0.0.1:8081'
npm run performance:test
```

The script reports p50/p95/p99/max search latency and exits unsuccessfully if
p95 is not below 3 seconds. This is a local baseline, not a production or
100-user distributed-load result. Stop the local services with
`docker compose down`; use `docker compose down -v` only when intentionally
removing the local MongoDB and upload volumes.

## Compatibility

- Uses the current MongoDB database name, collections, and ObjectId strings.
- Keeps the Java API response envelope: `{ success, message, data }`.
- Reuses the Java API's HS256 JWT format and BCrypt password hashes. The launcher generates a fresh signing key for each run, so sign in again after switching backend processes.
- Emits structured request logs with a validated `X-Request-Id`; request/error logs omit query strings and raw error messages to avoid recording credentials or tokens.
- Stores Admin profile data as an embedded document on the MongoDB user record and serves it through Admin-only `/api/admin/profile` endpoints.
- Includes auth, services, provider profiles/search, service requests, quotations, bookings, reviews, complaints, audit and core admin endpoints.
- `GET /api/providers` supports `categoryId` or comma-separated `categoryIds`, `area` or comma-separated `areas`, rating and price ranges, experience ranges, and `availability`.
  Sort with `sort=rating|price|experience` and optional `order=asc|desc` (defaults: rating descending, price ascending, experience descending).
- Customers can save incomplete request drafts with `POST /api/requests/drafts`, update them with `PATCH /api/requests/{id}`, and submit them with `POST /api/requests/{id}/submit`. Open requests accept quotations until booked, cancelled, or expired.
- Approved providers can see and quote requests in their service categories when the provider's business map pin is within 50 km straight-line distance of the request pin. Existing profiles must add a map pin to receive radius-matched requests; exact customer pins remain hidden from unbooked providers.
- Open requests expire 30 days after submission; quotation `expiresAt` values are enforced and active quotations are expired automatically. The expiry worker runs at startup and every five minutes; drafts do not expire.
- Customers and the assigned provider can exchange booking messages with `GET` and `POST /api/bookings/{id}/messages`. Message history is paginated (`limit` 1–100, `before` message ID); message content is limited to 2,000 characters.
- Step 2 account features are included: terms/privacy acceptance (current version `v1.0`), saved locations, favourite providers, forgotten/reset passwords with a 15-minute token, and password-confirmed account anonymization.
- In-app notifications cover quotations, booking status, provider verification and complaint outcomes; users can list and mark their own notifications as read.
- Manual location fallback is available without a Google Maps key: `GET /api/locations/districts` returns Sri Lanka districts and common city suggestions, while `POST /api/locations/validate` canonicalizes a district and validates optional latitude/longitude against Sri Lanka's bounding box. City names remain free text so smaller local areas are supported; this is not geocoding or an exact administrative-boundary check.
- Admin review hide/restore actions recalculate the provider's average rating and visible review count immediately.
- Admin user management supports `accountStatus` values `ACTIVE`, `WARNED`, and `SUSPENDED`; each moderation transition records the reason, Admin ID, and timestamp. Account deletion sets `DEACTIVATED`, which cannot be reactivated through the Admin moderation endpoint.
- `GET /api/admin/dashboard` reports total users, customers, providers, requests, bookings, completed jobs, pending provider verifications, and complaints.
- Admin search endpoints are capped at the newest 100 results: providers accept `status`, `search`, `area`, `categoryId`; requests accept `status`, `search`, `area`, `categoryId`; bookings accept `status` and `search`; complaints accept `status`, `targetType`, `search`; reviews accept `visible`, `rating`, `providerId`, `search`; audit logs accept `action`, `actorId`, `targetType`, `search`, `from`, and `to`. `GET /api/admin/requests` and `GET /api/admin/bookings` are Admin-only.
- Uploads use private local storage in `HOMEFIX_UPLOAD_DIR` (default `private-uploads`, outside static hosting). The API detects JPEG/PNG/PDF from file signatures, enforces a 5 MiB limit, and stores randomized filenames. Request photos and portfolio uploads accept JPEG/PNG; verification evidence accepts JPEG/PNG/PDF and is served only to its owner or an Admin. Uploaded files can be submitted as `multipart/form-data` using the `file` field:
  - `POST /api/uploads/request-photos` (Customer)
  - `POST /api/uploads/portfolio` (Provider)
  - `POST /api/uploads/verification-evidence` (Provider)
  - `GET /api/uploads/{id}` (owner/Admin; approved portfolio images are public; matching providers can read request photos)
  The returned URL can be attached to a request or provider profile only by its uploader and for the matching upload purpose.
- Payments are recorded in the `payments` MongoDB collection with statuses `PENDING`, `PAID`, `FAILED`, and `REFUNDED`. Customers start a booking checkout, confirm or report the payment-provider result, and can download a receipt after a successful payment. Customers or administrators can refund paid payments. Payment history is private to customers and assigned providers.
- `CARD`, `MOBILE_WALLET`, and `BANK_TRANSFER` are payment methods only. HomeFix never accepts or stores card details or secrets. Set `HOMEFIX_PAYMENT_PROVIDER` to identify the external provider name (default `SIMULATED`); provider checkout and webhook integration must supply `providerPaymentId` values and should verify provider signatures before changing payment status.

The root frontend proxy still points at port `8080`; keep Java running there until you have verified this API, or use the separate `8081` port for the checks above.
