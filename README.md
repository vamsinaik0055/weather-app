# Weather — Full-Stack Weather App & Private Analytics Dashboard

A modern, responsive **Weather** application built with **React + Vite**, **Node.js + Express**, and **MongoDB Atlas**. Public visitors see clean real-time weather conditions, automatic browser location detection, city search with autocomplete, and hourly/7-day forecasts, while the website owner has a private, authentication-protected analytics dashboard at `/admin/login`.

---

## Key Features

- **Public Weather Website:**
  - Real-time current weather, 8 atmospheric metrics (humidity, wind speed, wind direction, UV index, visibility, pressure, sunrise, sunset), 12-hour hourly outlook, and 7-day forecast powered by **Open-Meteo**.
  - Automatic browser location permission checking (`Enable My Location`), reverse geocoding via **BigDataCloud**, and clear fallback screens for denied, unavailable, or unsupported location states.
  - Debounced city search with autocomplete suggestions, disambiguation for cities with similar names, recent search history, `°C` / `°F` switching, and **Light / Dark Mode**.
- **Privacy-Compliant Visitor Analytics:**
  - Optional consent banner (`/privacy` policy + interactive withdrawal and self-deletion controls).
  - Server-side consent gate rejecting unconsented analytics (`403`) and stripping disallowed metadata (never collects passwords, files, or raw GPS coordinates for analytics).
  - 90-day automatic data retention and manual deletion controls.
- **Private Admin Dashboard (`/admin/login` → `/admin/dashboard`):**
  - `bcryptjs` password hashing, signed HTTP-only JWT session cookies, login rate limiting, and protected API routes.
  - 8 real MongoDB KPI summary cards, 7 Recharts analytics charts, searchable/filterable/sortable/paginated visitor table, Visitor Details view (`/admin/visitors/:visitorId`), and formula-safe CSV export.

---

## Technology Stack

- **Frontend:** React 19, Vite 6, React Router 7, Lucide React, Recharts, CSS3
- **Backend:** Node.js, Express 5, Mongoose 9, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `express-validator`
- **Database:** MongoDB Atlas
- **Hosting:** Vercel (Frontend), Render / Railway (Backend), MongoDB Atlas (Database)

---

## Project Structure

```text
device-weather/
├── frontend/                  # React + Vite frontend (deploy to Vercel)
│   ├── src/
│   │   ├── components/        # Reusable weather UI, consent banner, admin charts/tables
│   │   ├── hooks/             # useTheme, useAutoLocation, useRecentSearches, useAnalyticsConsent
│   │   ├── pages/             # HomePage, PrivacyPolicyPage, AdminLoginPage, AdminDashboardPage, VisitorDetailsPage, ErrorPage, NotFoundPage
│   │   ├── services/          # weatherApi, locationService, analyticsApi, authApi, adminApi
│   │   ├── styles/            # Weather Blue light & dark theme CSS
│   │   ├── utils/             # weatherCodes, weatherFormatters, deviceDetector
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json            # SPA rewrites & security headers
│   └── package.json
├── backend/                   # Node.js + Express REST API (deploy to Render / Railway)
│   ├── config/                # env.js, db.js
│   ├── controllers/           # health, auth, analytics, consent, search, admin, visitor
│   ├── middleware/            # authMiddleware, errorHandler, rateLimiter, requireDatabase, validateRequest
│   ├── models/                # AdminUser, Visitor, AnalyticsEvent, ConsentRecord, WeatherSearch
│   ├── routes/                # REST API routers
│   ├── scripts/               # seedAdmin.js, testDb.js
│   ├── services/              # retentionService.js
│   ├── tests/                 # api.test.js
│   ├── .env.example
│   ├── render.yaml
│   ├── server.js
│   └── package.json
├── client/                    # Preserved earlier prototype folder
├── .gitignore
└── README.md
```

---

## Local Setup & Installation

### 1. Install Dependencies

Open two terminals (or run sequentially):

```powershell
cd D:\Project\device-weather\backend
npm install

cd D:\Project\device-weather\frontend
npm install
```

### 2. Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/weather?retryWrites=true&w=majority
DATA_RETENTION_DAYS=90
JWT_SECRET=<generate-a-random-64-char-hex-secret>
JWT_EXPIRES_IN=8h
COOKIE_NAME=weather_admin_session
ADMIN_SEED_USERNAME=admin
ADMIN_SEED_EMAIL=admin@example.com
ADMIN_SEED_PASSWORD=<strong-password-min-10-chars>
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Seed Initial Admin Account & Verify Database

From `D:\Project\device-weather\backend`:

```powershell
npm run test:db
npm run seed:admin
```

### 4. Run Locally

Terminal 1 (Backend):
```powershell
cd D:\Project\device-weather\backend
npm run dev
```

Terminal 2 (Frontend):
```powershell
cd D:\Project\device-weather\frontend
npm run dev
```

- Public Weather App: `http://localhost:5173`
- Privacy Policy: `http://localhost:5173/privacy`
- Private Admin Login: `http://localhost:5173/admin/login`
- Backend Health Check: `http://localhost:5000/api/health`

---

## Testing Commands

```powershell
# Backend integration & security tests
cd D:\Project\device-weather\backend
npm test

# Frontend production build check
cd D:\Project\device-weather\frontend
npm run build
```

---

## API Endpoints Summary

| Endpoint | Method | Access | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Server & database health status |
| `/api/consent` | `POST` | Public | Save visitor analytics consent (`granted` / `declined` / `withdrawn`) |
| `/api/consent/:visitorId` | `GET` / `DELETE` | Public (self ID) | Look up consent or delete own analytics data |
| `/api/analytics/events` | `POST` | Consent-gated | Store consented device/interaction event |
| `/api/weather-searches` | `POST` | Consent-gated | Log consented city-level search |
| `/api/auth/login` | `POST` | Public (rate-limited) | Admin login (sets HTTP-only cookie) |
| `/api/auth/logout` | `POST` | Public | Clears admin session cookie |
| `/api/auth/me` | `GET` | Admin | Verifies active admin session |
| `/api/admin/stats` | `GET` | Admin | Dashboard KPIs & Recharts data |
| `/api/admin/export/csv` | `GET` | Admin | Download filtered CSV report |
| `/api/admin/retention/cleanup` | `POST` | Admin | Purge records older than retention days |
| `/api/visitors` | `GET` | Admin | Search, filter, sort, paginate visitors |
| `/api/visitors/:visitorId` | `GET` / `DELETE` | Admin | View visitor details or delete record |

---

## Production Deployment Guide

### Step 1: MongoDB Atlas
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access and copy the `mongodb+srv://...` connection string.
3. Configure Network Access to allow your backend host (or `0.0.0.0/0` if dynamic cloud IPs are used, protected by strong DB credentials).

### Step 2: Backend Deployment (Render / Railway)
1. Push this repository to GitHub (confirm `.env` is ignored by `.gitignore`).
2. Create a **New Web Service** on Render (can use `backend/render.yaml`) or Railway with Root Directory set to `backend`.
3. Set Build Command: `npm install`, Start Command: `npm start`.
4. Add production environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<at-least-32-chars-random-secret>`
   - `CORS_ORIGIN=https://<your-vercel-domain>` (e.g., `https://weather.vercel.app` or your assigned `.vercel.app` URL)
   - `DATA_RETENTION_DAYS=90`
5. Run `npm run seed:admin` once (via Render Shell or locally pointing `MONGODB_URI` to Atlas) to create the initial admin account.
6. Verify `https://<your-backend-domain>/api/health` returns `200` with `"database": "connected"`.

### Step 3: Frontend Deployment (Vercel)
1. Import the GitHub repository in [Vercel](https://vercel.com/) with **Root Directory** set to `frontend`.
2. Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-backend-domain>/api`
4. Deploy and verify the production site, city search, Geolocation permission, `/privacy`, and `/admin/login`.
5. Update `CORS_ORIGIN` on the backend to match your exact live Vercel `https://` domain so HTTP-only admin cookies work seamlessly over HTTPS.

### Step 4: Domain Configuration (`Vercel → Project → Settings → Domains`)
- **Availability Check:** `https://weather.vercel.app` was checked and is **already claimed** by an existing Vercel deployment (`HTTP 200`, title `"Weather App"`), so it is not available for connection.
- **Connecting an Available Domain:**
  1. Open your project in **Vercel → Project → Settings → Domains**.
  2. Add an available `.vercel.app` subdomain (e.g., `weather-<your-name>.vercel.app`) or your own custom domain (e.g., `weather.yourdomain.com`).
  3. If using a custom domain, add the `A` / `CNAME` DNS record shown in Vercel and wait for Vercel to issue the TLS/HTTPS certificate automatically.
  4. Update `CORS_ORIGIN` on your backend host to include the exact final `https://` URL, then verify HTTPS, weather search, Geolocation, and `/admin/login` on the final domain.

### Two-Domain Separation Setup (Public Weather vs. Private Admin)

You can deploy two separate Vercel projects from the same `frontend/` directory:

1. **Public Weather Project** (e.g., `https://weather-app-three-phi-74.vercel.app` or `https://skyweather-naik.vercel.app`):
   - `VITE_API_BASE_URL=https://weather-backend-11bb.onrender.com/api`
   - `VITE_SITE_MODE=public`
   - `VITE_PUBLIC_SITE_URL=https://<your-public-domain>`
   - Generates indexable `robots.txt`, `sitemap.xml`, canonical tags, and returns 404 on `/admin*`.
2. **Private Admin Project** (e.g., `https://weathernaik.vercel.app`):
   - `VITE_API_BASE_URL=https://weather-backend-11bb.onrender.com/api`
   - `VITE_SITE_MODE=admin`
   - `VITE_PUBLIC_SITE_URL=https://<your-public-domain>`
   - Shows Admin Sign In at `/`, serves `Disallow: /` in `robots.txt` + `noindex, nofollow, noarchive` meta tags, and omits `sitemap.xml`.
3. **Render Backend `CORS_ORIGIN`:**
   - Set comma-separated allowed origins including every active domain:
     `https://weather-app-three-phi-74.vercel.app,https://weathernaik.vercel.app` (plus your new public domain once assigned).
