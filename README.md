# HomeFix Sri Lanka

A Vite + React frontend with a MongoDB-backed Express API for a home-services marketplace.

## Frontend

- Install frontend dependencies and run the app:
  npm install
  npm run dev

- Frontend environment variables are defined in `.env`:
  VITE_API_URL=http://localhost:5000/api

## Backend

- Install backend dependencies and start the API:
  cd backend
  npm install
  npm run dev

- Environment setup is in `backend/.env` and `backend/.env.example`.
- Seed default service categories:
  cd backend
  npm run seed:categories

- API health check:
  http://localhost:5000/api/health

## Project structure

- `src/` – existing React frontend
- `src/services/api.js` – frontend API client
- `backend/` – Express + MongoDB backend
- `backend/models/` – Mongoose schemas for users, categories, requests, quotations, bookings, reviews, complaints, and audit logs

## Notes

- The project is wired for local development.
- The backend keeps MongoDB credentials and JWT secrets out of the frontend and Git history.
