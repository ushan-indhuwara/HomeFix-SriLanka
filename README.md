# HomeFix Sri Lanka

A Vite + React frontend with a MongoDB-backed Express API for a home-services marketplace.

## Frontend

- Use Node.js 22.12+ or 20.19+ for the Vite frontend.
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
- `src/pages/` – Home, account, requests, quotations, bookings, feedback, and administrator pages
- `backend/` – Express + MongoDB backend
- `backend/models/` – Mongoose schemas for users, categories, requests, quotations, bookings, reviews, complaints, and audit logs

## Marketplace pages

The frontend uses hash navigation and the existing API:

- Explore service categories and providers from the Home page.
- Customers can manage service requests, review quotations, and track bookings.
- Service providers can respond to open requests, manage quotations and bookings, and maintain their provider profile.
- Signed-in users can update their account, write reviews, and submit support complaints.
- Administrators can review provider verification, manage categories and account access, resolve complaints, moderate reviews, and inspect audit activity.

Sign in with an account that has the corresponding role to access protected workflows. Administrator accounts must be provisioned through the backend; public registration does not create administrator accounts.

## Notes

- The project is wired for local development.
- The backend keeps MongoDB credentials and JWT secrets out of the frontend and Git history.
