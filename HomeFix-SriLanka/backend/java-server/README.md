# HomeFix Sri Lanka API

This Java 17 / Spring Boot REST API is retained as a fallback implementation. The Node.js API in `backend/node-server` is the current backend described by `backend/README.md` and used by Docker Compose. Both APIs use MongoDB, but the Node API also includes account terms, password reset, drafts, uploads, in-app notifications and booking messages.

## Requirements

- JDK 17 or newer
- Maven 3.6.3 or newer
- MongoDB Community or MongoDB Atlas

## Configure and run (PowerShell)

From `HomeFix-SriLanka/backend/java-server`:

```powershell
$env:SPRING_DATA_MONGODB_URI = "mongodb://localhost:27017/homefix"
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$env:HOMEFIX_JWT_SECRET = [Convert]::ToBase64String($bytes)
$env:HOMEFIX_FRONTEND_ORIGIN = "http://localhost:5173"
mvn spring-boot:run
```

`HOMEFIX_JWT_SECRET` is required. Generate a new random value for each environment and keep it outside source control. The API refuses to start without a valid Base64 secret containing at least 32 bytes. MongoDB must be reachable at the configured URI; `/api/health` pings MongoDB and returns `503` if the database is unavailable.

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `SPRING_DATA_MONGODB_URI` | `mongodb://localhost:27017/homefix` | MongoDB connection URI |
| `HOMEFIX_JWT_SECRET` | Required | Base64-encoded random secret, at least 32 decoded bytes |
| `HOMEFIX_JWT_TTL_SECONDS` | `7200` | Bearer-token lifetime; minimum 60 seconds |
| `HOMEFIX_FRONTEND_ORIGIN` | `http://localhost:5173` | Exact allowed browser origin for CORS |
| `HOMEFIX_ADMIN_EMAIL` | Unset | Optional initial administrator email; must be set with password |
| `HOMEFIX_ADMIN_PASSWORD` | Unset | Initial administrator password, at least 12 characters; no default |
| `PORT` | `8080` | API listening port |

Set both initial-admin variables only for first-time bootstrap. The account is created if the email does not exist; the bootstrap does not promote or replace an existing account. Public registration accepts only `CUSTOMER` and `PROVIDER`. Remove the bootstrap variables after initialization.

MongoDB indexes are created by Spring Data at startup. Booking acceptance is an atomic conditional update of the owning request document, which stores the selected quotation and booking together; only one concurrent acceptance can win. A unique request/provider index limits each provider to one revisable quotation per request, and a unique booking index limits reviews to one per completed booking.

## Frontend

From the Vite project directory `HomeFix-SriLanka`:

```powershell
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:8080` during development. For a separately hosted API, set `VITE_API_BASE_URL` to its origin and configure the backend CORS origin to the exact frontend origin. Build and lint the frontend with `npm run build` and `npm run lint`.

## API conventions

- API base path: `/api`
- JSON responses use `{ "success": true|false, "message": "...", "data": ... }`.
- Protected calls require `Authorization: Bearer <accessToken>`.
- Access tokens expire; there is no server-side session or token-refresh endpoint. Sign out by clearing the client token.
- Passwords use BCrypt. Login and registration are limited to 10 attempts per client IP per minute.
- User roles are checked at the API boundary. Current account activation and role are checked for every bearer-authenticated request.
- Request addresses are visible to the owning customer and the selected provider after booking; eligible providers see only the request area before booking.
- Public provider responses contain approved profiles only and omit account IDs, decision reasons, and verification evidence. Evidence references are limited to the provider and administrator endpoints.

## Endpoint overview

### Public

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API and MongoDB health |
| `POST` | `/api/auth/register` | Register a customer or provider and return a bearer token |
| `POST` | `/api/auth/login` | Sign in and return a bearer token |
| `GET` | `/api/services` | List active categories |
| `GET` | `/api/providers?categoryId=&area=&availability=&minRating=` | Search approved active providers |
| `GET` | `/api/providers/{id}` | View an approved public provider profile |
| `GET` | `/api/providers/{providerId}/reviews` | List visible reviews for an approved provider |

### Authenticated account and customer

| Method | Path | Purpose |
| --- | --- | --- |
| `GET`, `PUT` | `/api/auth/me` | View or update the signed-in account's permitted profile fields |
| `POST` | `/api/requests` | Create a service request with location, contact preference, schedule, and optional photo URLs |
| `GET` | `/api/requests/mine` | List the customer's requests |
| `GET` | `/api/requests/{id}` | View a request when authorized |
| `POST` | `/api/requests/{id}/cancel` | Cancel an open request with a reason |
| `GET` | `/api/requests/{id}/quotations` | Compare quotations for the customer's request |
| `POST` | `/api/quotations/{id}/accept` | Atomically accept one valid quotation and create its booking |
| `GET` | `/api/bookings/mine` | List the signed-in customer's bookings |
| `PATCH` | `/api/bookings/{id}/status` | Confirm completion, report an issue, or cancel where allowed |
| `POST` | `/api/reviews` | Review a completed booking once |
| `POST`, `GET` | `/api/complaints`, `/api/complaints/mine` | Submit a complaint or list the reporter's complaints |

### Provider

| Method | Path | Purpose |
| --- | --- | --- |
| `POST`, `PUT` | `/api/providers/profile` | Create or update a profile and submit/resubmit for verification |
| `GET` | `/api/providers/profile/me` | View the provider's own profile and verification decision |
| `GET` | `/api/provider/requests` | List open requests matching approved categories and service areas |
| `POST` | `/api/requests/{id}/quotations` | Submit or revise a quotation (LKR, scope, schedule, notes, expiry) |
| `GET` | `/api/provider/quotations` | List the provider's quotations |
| `POST` | `/api/quotations/{id}/withdraw` | Withdraw an unaccepted quotation |
| `GET` | `/api/bookings/mine` | List the provider's bookings |
| `PATCH` | `/api/bookings/{id}/status` | Advance a booking through permitted provider states |

### Administrator

All `/api/admin/**` paths require an `ADMIN` bearer token.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/services` | Create a service category |
| `PUT` | `/api/admin/services/{id}` | Update category name, description, slug, or order |
| `PATCH` | `/api/admin/services/{id}/active` | Activate or deactivate a category |
| `GET` | `/api/admin/providers` | Review non-approved applications and restricted evidence references |
| `PUT` | `/api/admin/providers/{id}/verification` | Approve, reject, or request changes with a recorded reason |
| `GET` | `/api/admin/dashboard` | Basic user, request, booking, verification, and complaint counts |
| `GET` | `/api/admin/users` | Search accounts |
| `PATCH` | `/api/admin/users/{id}` | Change role/active state with an audit reason |
| `GET` | `/api/admin/complaints` | List complaints |
| `PUT` | `/api/admin/complaints/{id}` | Record investigation/outcome history |
| `GET` | `/api/admin/reviews` | Search reviews for moderation |
| `PATCH` | `/api/admin/reviews/{id}/visibility` | Hide or restore a review with reason and moderator history |
| `GET` | `/api/admin/audit` | Read recent audit events, optionally filtered by action |

Booking state transitions are enforced server-side and every change records actor, time, and reason. Providers can move `CONFIRMED → SCHEDULED → IN_PROGRESS → AWAITING_CUSTOMER_CONFIRMATION`; customers may then confirm `COMPLETED` or mark `DISPUTED`. Cancellation is limited to defined pre-completion states and requires a reason.

## MVP integration boundaries

- Online payments, refunds, invoices, payroll, automated provider approval, native apps, and route optimization are not implemented.
- Image upload/object storage, maps, and email/SMS delivery are not configured. Request-photo, portfolio, and evidence fields accept URLs/references only; the API does not fetch files or create upload links. Verification evidence is returned only by authenticated provider-own/admin endpoints. Use private storage and restricted links before deploying real evidence.
- Location remains a manually entered area/address. No external API key or sample customer/provider records are required.
- Notifications and in-app messaging are not integrated yet; database state is authoritative.
- Node-specific Admin profile endpoints are implemented in `backend/node-server`; they are not mounted by this Java service.
