# CookieYes Auth Service — Server

A modular JWT authentication API built with Node.js and Express. Supports registration, email/password login, and password reset. Pairs with the React app in [`../client`](../client).

## Stack

- Express
- MongoDB + Mongoose
- JWT (short-lived access token + httpOnly refresh token cookie)
- bcryptjs for password hashing
- nodemailer for password reset emails
- express-validator, helmet, cors, express-rate-limit

## Project structure

```
src/
  config/        # env + database connection
  models/        # Mongoose schemas
  controllers/   # route handlers (business logic)
  routes/        # Express routers
  middlewares/   # auth guard, validation, error handling
  validators/    # express-validator rules
  utils/         # ApiError, asyncHandler, JWT + email helpers
server.js        # entry point
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in the values:
   ```bash
   cp .env.example .env
   ```
   - `MONGO_URI` — needs a running MongoDB instance (local install, Docker, or Atlas).
   - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` — generate with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`.
   - `SMTP_*` — SMTP credentials for sending password reset emails. In development, reset links are also logged to the console, so SMTP isn't required to test the flow locally.
3. Start MongoDB if it isn't already running, e.g. `brew services start mongodb-community` or `docker run -d -p 27017:27017 mongo`.
4. Run the server:
   ```bash
   npm run dev   # with nodemon
   npm start     # plain node
   ```
5. The API now runs at `http://localhost:5000`. Start the client (see [`../client/README.md`](../client/README.md)) and open `http://localhost:5173/login`.

## API

| Method | Route                              | Auth required | Description |
|--------|-------------------------------------|----------------|--------------|
| POST   | `/api/auth/register`                | No  | Create an account |
| POST   | `/api/auth/login`                   | No  | Log in, returns access token + sets refresh cookie |
| POST   | `/api/auth/refresh-token`           | Refresh cookie | Issue a new access token |
| POST   | `/api/auth/logout`                  | No  | Clears the refresh cookie |
| GET    | `/api/auth/me`                      | Yes (Bearer access token) | Current user profile |
| POST   | `/api/auth/forgot-password`         | No  | Sends a password reset email |
| POST   | `/api/auth/reset-password/:token`   | No  | Sets a new password using the emailed token |

### Auth model

- **Access token**: short-lived JWT (15m default), returned in the JSON response body and sent by the client as `Authorization: Bearer <token>`.
- **Refresh token**: longer-lived JWT (7d default), stored as an `httpOnly`, `sameSite=lax` cookie — never exposed to client-side JS. Used only to mint new access tokens via `/refresh-token`.
- **Password reset tokens**: a random token is emailed to the user; only its SHA-256 hash is stored in the database with an expiry, so a leaked database doesn't hand out valid reset links.

## Notes

- Email-only login as requested: no username, no social login — just email + password.
- `/api/auth/forgot-password` always returns the same generic message whether or not the email exists, to avoid leaking which emails are registered.
