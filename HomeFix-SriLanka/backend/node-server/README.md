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
- Open requests expire 30 days after submission; quotation `expiresAt` values are enforced and active quotations are expired automatically. The expiry worker runs at startup and every five minutes; drafts do not expire.
- Customers and the assigned provider can exchange booking messages with `GET` and `POST /api/bookings/{id}/messages`. Message history is paginated (`limit` 1–100, `before` message ID); message content is limited to 2,000 characters.
- Step 2 account features are included: terms/privacy acceptance (current version `v1.0`), saved locations, favourite providers, forgotten/reset passwords with a 15-minute token, and password-confirmed account anonymization.
- In-app notifications cover quotations, booking status, provider verification and complaint outcomes; users can list and mark their own notifications as read.
- Manual location fallback is available without a Google Maps key: `GET /api/locations/districts` returns Sri Lanka districts and common city suggestions, while `POST /api/locations/validate` canonicalizes a district and validates optional latitude/longitude against Sri Lanka's bounding box. City names remain free text so smaller local areas are supported; this is not geocoding or an exact administrative-boundary check.
- Uploads use private local storage in `HOMEFIX_UPLOAD_DIR` (default `private-uploads`, outside static hosting). The API detects JPEG/PNG/PDF from file signatures, enforces a 5 MiB limit, and stores randomized filenames. Request photos and portfolio uploads accept JPEG/PNG; verification evidence accepts JPEG/PNG/PDF and is served only to its owner or an Admin. Uploaded files can be submitted as `multipart/form-data` using the `file` field:
  - `POST /api/uploads/request-photos` (Customer)
  - `POST /api/uploads/portfolio` (Provider)
  - `POST /api/uploads/verification-evidence` (Provider)
  - `GET /api/uploads/{id}` (owner/Admin; approved portfolio images are public; matching providers can read request photos)
  The returned URL can be attached to a request or provider profile only by its uploader and for the matching upload purpose.
- Online payments are not included.

The root frontend proxy still points at port `8080`; keep Java running there until you have verified this API, or use the separate `8081` port for the checks above.
