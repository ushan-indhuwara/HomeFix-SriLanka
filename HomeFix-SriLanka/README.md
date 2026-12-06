# HomeFix Sri Lanka frontend

## Run with Docker

Create a `.env` file in this directory with the MongoDB connection and a private JWT signing key:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/?appName=HomeFix
MONGODB_DB_NAME=homefix
HOMEFIX_JWT_SECRET=<base64-encoded-random-secret-at-least-32-bytes>
```

Keep those values private. Install and start Docker Desktop, then run from this directory:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). Compose starts the Node API and frontend together, routes `/api` calls through Nginx, and stores private uploads in a named Docker volume. Check [http://localhost:8080/api/health](http://localhost:8080/api/health) for API and database health. Stop with `Ctrl+C`, or run `docker compose down` in another terminal.

To use a separately hosted backend instead of the Compose API, set `VITE_API_BASE_URL` before building:

```env
VITE_API_BASE_URL=https://your-api.example.com
```

Then rebuild with `docker compose up --build`. Leave the value empty when no backend is configured.

## Run without Docker

```sh
npm ci
npm run dev
```
