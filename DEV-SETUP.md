# StudyNest — Development Setup

## Quick Start (Recommended)

```bash
# Install dependencies (first time only)
npm install
cd backend && npm install && cp .env.local .env
# Edit backend/.env with your credentials
cd ..

# Start both services
npm run start:dev

# Verify everything is healthy
npm run health

# Stop when done
npm run stop:dev
```

Frontend opens at `http://localhost:5175`. Backend API at `http://localhost:3001`.

---

## Manual Start

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev   # nodemon auto-reload
# or: npm start  (production-style, no reload)
```

**Terminal 2 — Frontend:**
```bash
npm run dev
```

---

## Port Reference

| Service    | Port  | URL                       |
|------------|-------|---------------------------|
| Frontend   | 5175  | http://localhost:5175      |
| Backend API| 3001  | http://localhost:3001      |
| MongoDB    | 27017 | localhost:27017            |
| Redis      | 6379  | localhost:6379 (optional) |

Vite proxies `/api` and `/socket.io` → `http://localhost:3001` automatically.

---

## Health Checks

```bash
# Service health (shows DB + Redis status)
curl http://localhost:3001/health/ready

# Startup health
curl http://localhost:3001/health/startup

# Or use the npm script
npm run health
```

A healthy response looks like: `{ "success": true, "data": { "status": "healthy", ... } }`

---

## Troubleshooting

### "Request failed with status code 500"
Backend is not running or crashed.
```bash
npm run stop:dev && npm run start:dev
```

### "EADDRINUSE: address already in use :::3001"
Another process holds the port.
```bash
lsof -ti:3001 | xargs kill -9
# Then restart
npm run start:dev
```

### Frontend shows proxy errors
1. Confirm backend is running: `curl http://localhost:3001/health/ready`
2. Check `vite.config.ts` — proxy target must be `http://localhost:3001`

### Nuclear reset (everything broken)
```bash
pkill -f node
pkill -f vite
npm run start:dev
```

---

## Available Scripts

### Root directory

| Command              | Description                          |
|----------------------|--------------------------------------|
| `npm run dev`        | Start frontend only (Vite)           |
| `npm run build`      | Production build → `dist/`           |
| `npm run lint`       | ESLint (frontend)                    |
| `npm run preview`    | Preview production build             |
| `npm run start:dev`  | Start frontend + backend together    |
| `npm run stop:dev`   | Stop all dev processes               |
| `npm run health`     | Check service health                 |
| `npm run audit:i18n` | Find missing translation keys        |

### Backend (`cd backend`)

| Command          | Description                         |
|------------------|-------------------------------------|
| `npm start`      | Production start                    |
| `npm run dev`    | Start with nodemon (auto-reload)    |
| `npm test`       | Run integration tests (Jest)        |
| `npm run lint`   | ESLint (backend)                    |

---

## Environment Files

### `backend/.env` (required)
Copy from `backend/.env.local` and fill in your credentials:

```env
PORT=3001
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017/studynest
MONGODB_DB_NAME=studynest_production

JWT_SECRET=<random-min-32-chars>
JWT_REFRESH_SECRET=<random-min-32-chars>
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d
SESSION_SECRET=<random-min-32-chars>
CSRF_SECRET=<random-min-32-chars>

CORS_ORIGIN=http://localhost:5175

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash
GEMINI_IMAGE_MODEL=gemini-2.0-flash

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=...
EMAIL_PASS=...
EMAIL_FROM=StudyNest <your-email@gmail.com>

# Optional
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

### `.env` (frontend, optional)
```env
VITE_API_BASE_URL=http://localhost:3001
VITE_GOOGLE_CLIENT_ID=your-google-client-id
```

Redis (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) is optional — the server degrades gracefully without it.

---

## Linting and Tests

Before committing:
```bash
npm run lint              # frontend
cd backend && npm run lint  # backend
cd backend && npm test      # integration tests
```
