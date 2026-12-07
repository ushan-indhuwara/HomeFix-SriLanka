# HomeFix Backend

The JavaScript backend is in [node-server](./node-server/README.md) and uses Node.js, Express, and MongoDB. It shares the current `homefix` Atlas database collections and API response format. Admin profiles are integrated into the MongoDB `users` collection and exposed by the Node API; there is no separate Prisma/SQL profile service. The Java Spring Boot backend remains in [java-server](./java-server/README.md) as a fallback during the switch.

## Switching to Node.js

Install dependencies and run `node-server/run-node-backend.ps1`. It starts on port 8081 by default so Java can stay running for comparison. After verification, stop Java and run `node-server/run-node-backend.ps1 -Port 8080`; Vite already proxies `/api` to port 8080.

---

## Worker Profile API

Standalone Express/TypeScript backend for HomeFix-SriLanka's worker profiles. It uses PostgreSQL, Prisma, Zod validation, and JWT bearer authentication. The existing repository is a frontend-only Vite application, so this backend does not add login or password storage; integrate it with the account/authentication service before deployment.

### Architecture and data model

HTTP routes call controllers, controllers validate requests and call the worker service, and the service uses the Prisma repository for database operations.

- `User` holds only the account ID, email, and role needed for relationships and authorization. It has no password field. Merge these identity fields/relations into the existing account model when integrating an auth service.
- `WorkerProfile.userId` is a unique foreign key to `User.id` (one account to zero-or-one worker profile). Deleting a referenced account is restricted rather than silently deleting worker data.
- `WorkerProfile.email` is the worker's professional contact email; account email remains on `User`.
- `WorkerServiceCategory` is a join table between workers and `ServiceCategory`; a worker can have multiple categories, with one marked primary.
- `rating` and `totalReviews` are read-only profile values, initialized to zero; a later reviews module should own their updates.
- `DELETE /api/workers/profile/me` performs soft deactivation. It retains profile data for audit/history and hides the profile from public lookups.
- NIC, phone, email, address, date of birth, and gender are omitted from public profile responses.

Apply the migration and seed the initial categories:

```powershell
cd backend
Copy-Item .env.example .env
## Set DATABASE_URL and JWT_SECRET in .env
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

For production, set secrets through the deployment environment, run `npm run db:deploy`, build with `npm run build`, then start with `npm start`. The authentication service must issue HS256 access tokens signed with the same `JWT_SECRET`, with the account UUID in `sub`. Authorization uses the current role from the database rather than a role claim in the token. The corresponding `User` row must already exist.

The auth/account service provisions the `User` identity and role (for local development, create a row with a UUID, email, and `WORKER` role before testing protected routes); this API does not provide signup or password handling.

Run schema validation tests with `npm test` and static checks with `npm run lint`.

### Authentication and authorization

Send `Authorization: Bearer <access-token>` for protected operations. Missing/invalid/expired tokens return `401`; authenticated users without the required role receive `403`.

- Worker profile create/read-own/update/deactivate routes require the `WORKER` role and bind to the token subject; clients cannot supply a different owner ID.
- Public worker lookup is unauthenticated and returns only active profiles with non-sensitive fields.
- Admin routes require the `ADMIN` role. They can read full profiles and moderate profile/verification status.

### Endpoints

| Method | Path | Access | Behavior |
| --- | --- | --- | --- |
| `POST` | `/api/workers/profile` | Worker | Create the caller's profile (`201`) |
| `GET` | `/api/workers/profile/me` | Worker | Read the caller's private profile |
| `PUT` | `/api/workers/profile/me` | Worker | Update the caller's profile |
| `DELETE` | `/api/workers/profile/me` | Worker | Soft-deactivate the caller's profile |
| `GET` | `/api/workers/{workerId}` | Public | Read an active worker's public profile |
| `GET` | `/api/admin/workers/{workerId}` | Admin | Read a full profile, including private fields |
| `PATCH` | `/api/admin/workers/{workerId}` | Admin | Change profile and/or verification status |

### Validation and response conventions

Create requests require all professional, contact, identity, location, category, and rate fields. Update requests accept any non-empty subset of those fields; unknown fields are rejected. Values are checked for email format, Sri Lankan mobile/NIC format, ISO date, supported gender/availability/rate enums, alphabetic city name, one of Sri Lanka's 25 districts, active service category IDs, 0â€“80 years of experience, a positive rate in LKR no greater than 99,999,999.99, 1â€“10 distinct categories, and a primary category included in the selected categories. Category changes require both the category list and primary category. Description length is 20â€“2000 characters. Email is normalized to lowercase.

Responses use `{ "success": true, "message": "...", "data": ... }` for successful reads/writes. Errors use `{ "success": false, "message": "...", "errors": [...] }` for validation details. Unique conflicts return `409`, validation errors `400`, missing records `404`, and unexpected errors `500`.

### Postman examples

Set `baseUrl` (for example `http://localhost:3000`) and `workerToken`/`adminToken` environment variables in Postman.

Create profile â€” `POST {{baseUrl}}/api/workers/profile`, bearer token `{{workerToken}}`, JSON body:

```json
{
  "fullName": "Example Worker",
  "profilePhotoUrl": "https://example.com/profile.jpg",
  "phoneNumber": "+94771234567",
  "email": "worker@example.com",
  "nic": "199012345678",
  "dateOfBirth": "1990-05-14",
  "gender": "MALE",
  "address": "12 Main Street, Peradeniya",
  "city": "Kandy",
  "district": "Kandy",
  "serviceCategoryIds": [1, 2],
  "primaryServiceCategoryId": 1,
  "skills": ["Pipe fitting", "Leak repair"],
  "yearsOfExperience": 5,
  "professionalDescription": "Experienced plumbing professional serving homes in the Kandy area.",
  "rateAmount": 2500,
  "rateUnit": "HOURLY",
  "availabilityStatus": "AVAILABLE"
}
```

Read own profile â€” `GET {{baseUrl}}/api/workers/profile/me`, bearer token `{{workerToken}}`.

Public lookup â€” `GET {{baseUrl}}/api/workers/1` (no token). A public response looks like:

```json
{
  "success": true,
  "message": "Worker profile retrieved successfully",
  "data": {
    "workerId": 1,
    "fullName": "Example Worker",
    "profilePhotoUrl": "https://example.com/profile.jpg",
    "city": "Kandy",
    "district": "Kandy",
    "serviceCategory": "Plumbing",
    "serviceCategories": ["Plumbing", "Electrical"],
    "skills": ["Pipe fitting", "Leak repair"],
    "yearsOfExperience": 5,
    "professionalDescription": "Experienced plumbing professional serving homes in the Kandy area.",
    "rateAmount": 2500,
    "rateUnit": "HOURLY",
    "availabilityStatus": "AVAILABLE",
    "verificationStatus": "PENDING",
    "rating": 0,
    "totalReviews": 0,
    "createdAt": "2026-10-07T00:00:00.000Z",
    "updatedAt": "2026-10-07T00:00:00.000Z"
  }
}
```

Update own profile â€” `PUT {{baseUrl}}/api/workers/profile/me`, bearer token `{{workerToken}}`, JSON body:

```json
{
  "city": "Peradeniya",
  "availabilityStatus": "BUSY",
  "rateAmount": 3000
}
```

Deactivate own profile â€” `DELETE {{baseUrl}}/api/workers/profile/me`, bearer token `{{workerToken}}`.

Verify a worker â€” `PATCH {{baseUrl}}/api/admin/workers/1`, bearer token `{{adminToken}}`, JSON body:

```json
{
  "verificationStatus": "VERIFIED"
}
```
