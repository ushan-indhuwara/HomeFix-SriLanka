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

The script refuses to run against any database other than `homefix_test`.
It creates two customers and two providers, prints their generated passwords
once, and stores only password hashes. Provider profiles start as `PENDING`
and need admin approval before appearing in public provider search.

## Compatibility

- Uses the current MongoDB database name, collections, and ObjectId strings.
- Keeps the Java API response envelope: `{ success, message, data }`.
- Reuses the Java API's HS256 JWT format and BCrypt password hashes. The launcher generates a fresh signing key for each run, so sign in again after switching backend processes.
- Emits structured request logs with a validated `X-Request-Id`; request/error logs omit query strings and raw error messages to avoid recording credentials or tokens.
- Includes auth, services, provider profiles/search, service requests, quotations, bookings, reviews, complaints, audit and core admin endpoints.
- Step 2 account features are included: terms/privacy acceptance (current version `v1.0`), saved locations, favourite providers, forgotten/reset passwords with a 15-minute token, and password-confirmed account anonymization.
- Online payments, uploads, notifications and messaging are not included.

The root frontend proxy still points at port `8080`; keep Java running there until you have verified this API, or use the separate `8081` port for the checks above.
