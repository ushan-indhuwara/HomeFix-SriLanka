# HomeFix Sri Lanka frontend

## Run with Docker

Install and start Docker Desktop, then run from this directory:

```sh
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). Stop the container with `Ctrl+C`, or run `docker compose down` in another terminal.

The frontend can call a separately hosted backend by setting `VITE_API_BASE_URL` before building. For example, create a `.env` file in this directory with:

```env
VITE_API_BASE_URL=https://your-api.example.com
```

Then rebuild with `docker compose up --build`. Leave the value empty when no backend is configured.

## Run without Docker

```sh
npm ci
npm run dev
```
