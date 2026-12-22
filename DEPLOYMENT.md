# Tech Hub Deployment Guide (Free Tier)

This guide prepares and deploys **Tech Hub** using only free-tier services:

- **Frontend:** Cloudflare Pages (Free)
- **Backend:** Vercel (Free / Hobby)
- **Database:** MongoDB Atlas (Free Tier / M0)
- **Image storage:** No new integration (current app does not implement persistent server-side image uploads)

> No paid plans, no automatic deployment, and no GitHub changes are required by this guide.

---

## 1) Project Deployment Architecture

- **Frontend (static):** `frontend/` (HTML/CSS/JS). Hosted on Cloudflare Pages.
- **Backend (Node/Express API):** `backend/` (Express + Mongoose). Hosted on Vercel Functions.
- **Database:** MongoDB Atlas. Connected by backend via `MONGODB_URI`.
- **External APIs (server-side):** Hugging Face (models), arXiv/OpenAlex (papers). No frontend secret keys required.

Request flow:
1. User opens the Cloudflare Pages site (`frontend`).
2. Frontend JS calls the Vercel backend API (`https://<your-vercel-project>.vercel.app/api/...`).
3. Backend (Vercel Function) connects to MongoDB Atlas (cached connection on warm invocations) and handles the request.

### Vercel backend shape (this repo)
- `backend/server.js` defines the existing Express app, routes, middleware, and local-dev startup.
- `backend/api/index.js` is the Vercel serverless entry point. It ensures MongoDB is connected (cached) and forwards requests to the Express app.
- `backend/vercel.json` rewrites all incoming requests to `/api` so the Express app receives the original route (including `/api/...`).

---

## 2) Required Environment Variables (Backend / Vercel)

Set these in **Vercel > Project > Settings > Environment Variables**.

### Required
| Variable | Required | Example / Notes |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string (includes DB user/password). **This is the only MongoDB env var used by the app.** |
| `JWT_SECRET` | Yes | Long random secret (e.g. 32+ chars). Used to sign/verify auth tokens. |
| `CORS_ORIGIN` | Yes (production) | Your Cloudflare Pages origin, e.g. `https://tech-hub.pages.dev`. Comma-separated if you need multiple origins. |

### Optional
| Variable | Required | Example / Notes |
|---|---|---|
| `NODE_ENV` | Optional | `production` recommended. |
| `PORT` | Local dev only | Used by local `npm run dev` / `node server.js` (default `5000`). Vercel provides the runtime port; do not set this on Vercel. |
| `SKIP_DB` | Dev only | `true` starts local server without DB (only DB-free endpoints like papers work). Do **not** use in production. |

### Optional (existing external API tuning)
| Variable | Required | Notes |
|---|---|---|
| `ARXIV_API_URL` | No | Default: `https://export.arxiv.org/api/query` |
| `ARXIV_TIMEOUT_MS` | No | Default in code |
| `ARXIV_RETRIES` | No | Default in code |
| `ARXIV_MIN_INTERVAL_MS` | No | Default in code |
| `ARXIV_CACHE_TTL_MS` | No | Default in code |
| `ARXIV_DEFAULT_CATEGORIES` | No | Default in code |
| `OPENALEX_API_URL` | No | Default: `https://api.openalex.org` |
| `OPENALEX_API_KEY` | No | Optional |
| `OPENALEX_TIMEOUT_MS` | No | Default in code |
| `OPENALEX_RETRIES` | No | Default in code |
| `OPENALEX_MIN_INTERVAL_MS` | No | Default in code |
| `HUGGINGFACE_API_URL` | No | Default: `https://huggingface.co/api/models` |
| `HUGGINGFACE_TIMEOUT_MS` | No | Default in code |
| `HUGGINGFACE_CACHE_TTL_MS` | No | Default in code |
| `HUGGINGFACE_DEFAULT_LIMIT` | No | Default in code |
| `HUGGINGFACE_MAX_LIMIT` | No | Default in code |

**Important:** Do not commit `.env` files or secrets. The repository already ignores `.env`.

---

## 3) MongoDB Atlas Free Cluster Setup (M0)

Use your **existing** MongoDB Atlas cluster/database (do not create a new cluster or database for this migration).

1. Open MongoDB Atlas and select the existing project/cluster used by Tech Hub.
2. Confirm a database user exists for the app (or create one if needed).
3. In **Network Access**, configure IP access so Vercel can connect:
   - Vercel serverless functions use dynamic IPs. For a simple free-tier setup, allow `0.0.0.0/0` (access from anywhere) and keep a strong DB password.
   - If you later use a fixed egress/IP solution (paid/advanced), you can restrict this.
4. In **Database > Connect > Drivers**, copy the Node.js connection string.
5. Make sure the URI includes the correct database name (`techhub`) and credentials.
   - Example format:
     ```txt
     mongodb+srv://<username>:<password>@<cluster>.mongodb.net/techhub?retryWrites=true&w=majority
     ```
6. Set this value as `MONGODB_URI` in Vercel (and in local `backend/.env` for local dev).

**Local dev note:** The app keeps local default behavior. If `MONGODB_URI` is not set, it defaults to `mongodb://127.0.0.1:27017/techhub`.

---

## 4) Vercel Backend Configuration (from GitHub)

Create a Vercel project (Free/Hobby) from your GitHub repo (manual setup in Vercel UI; do not auto-change/deploy from code in this repo).

### Recommended Vercel settings (based on this repo)
- **Project type:** Node.js / Other (Express app served via Vercel Function)
- **Root Directory:** `backend`
- **Framework Preset:** `Other`
- **Build Command:** leave default / not required (Vercel installs dependencies automatically)
- **Output Directory:** leave empty
- **Install Command:** leave default (`npm install`)

### Why these values
- The backend lives in `backend/` and has its own `package.json`.
- `backend/api/index.js` exports the serverless handler for Vercel.
- `backend/vercel.json` rewrites requests to `/api` so existing Express routes (e.g. `/api/health`, `/api/papers`) work.
- Local dev remains available with `npm run dev` (runs `nodemon server.js`).

### Vercel environment variables
Add at least:
- `MONGODB_URI` (existing Atlas connection string)
- `JWT_SECRET`
- `CORS_ORIGIN=https://<your-cloudflare-pages-domain>`
- `NODE_ENV=production` (recommended)

### Health check
After deploy, verify:
- `https://<your-vercel-project>.vercel.app/api/health`
- Expected JSON includes `"success": true` and DB status.

---

## 5) Cloudflare Pages Configuration (Frontend)

Create a Cloudflare Pages project (Free) from the same repo (manual setup in Cloudflare UI).

### Recommended Cloudflare Pages settings (static frontend)
- **Framework preset:** None
- **Root directory:** `frontend` (recommended)
- **Build command:** *(leave empty / none)*
- **Build output directory:** *(leave empty)* when Root directory is `frontend`
  - If you keep repository root as the Pages root instead, set **Build output directory** to `frontend`.

This project has no frontend build system (plain HTML/CSS/JS), so no build step is needed.

### Routing note (important)
- The landing page file is `frontend/pages/index.html`.
- A small `frontend/_redirects` file is included to serve `/pages/index.html` at `/` on Cloudflare Pages.
- Existing page URLs still work (e.g. `/pages/models.html`, `/pages/login.html`).

### Frontend-to-backend URL (manual one-time config)
After your Vercel backend URL is known, update the placeholder in:
- `frontend/js/config.js`

Set:
```js
var PRODUCTION_API_BASE = "https://<your-vercel-project>.vercel.app/api";
```

This file is the **single frontend API configuration point** (local uses localhost, production uses this URL).

Then redeploy the frontend on Cloudflare Pages.

---

## 6) Image Storage (Current State)

- **No Cloudinary integration is added** as part of this deployment prep.
- The current app does **not** implement persistent server-side image uploads.
- Profile avatar "upload" in the UI is a client-side preview only (not saved to backend storage).
- Existing avatar URLs/default avatar behavior remains unchanged.

If real server-side image uploads are added in the future, Cloudinary (free tier) can be used with environment variables (no secrets committed).

---

## 7) CORS Configuration

Backend CORS is configured in `backend/server.js` using `CORS_ORIGIN`:

- Set `CORS_ORIGIN` to your Cloudflare Pages frontend origin (example: `https://tech-hub.pages.dev`).
- Multiple origins can be comma-separated.
- Non-browser/no-Origin requests are allowed (useful for health checks/curl).
- In development (`NODE_ENV` not `production`), localhost origins are allowed for convenience.
- In production, do not use open/allow-all CORS; configure `CORS_ORIGIN` explicitly.

Example:
```env
CORS_ORIGIN=https://tech-hub.pages.dev
```

If you use Cloudflare preview URLs and need them temporarily, add them as comma-separated values (or test with the production Pages domain).

---

## 8) Local Development vs Production Configuration

### Local development (unchanged workflow)
Backend (`backend/.env`):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/techhub
JWT_SECRET=your_local_secret
# CORS_ORIGIN is optional locally
```

Run backend:
```bash
cd backend
npm install
npm run dev
```

Frontend:
- Open the static frontend (e.g. Live Server) and use the existing pages under `frontend/pages/`.
- `frontend/js/config.js` automatically uses `http://localhost:5000/api` on localhost.

### Production
- Vercel runs the backend as serverless functions with `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN` (and optional `NODE_ENV`).
- Cloudflare Pages serves `frontend/`.
- `frontend/js/config.js` uses the configured Vercel production API URL for non-localhost hosts.

---

## 9) Testing Instructions (After Deployment)

### Backend (Vercel)
1. Open `https://<your-vercel-project>.vercel.app/api/health`
   - Expect success JSON and DB connected status.
2. Test a public data endpoint:
   - `https://<your-vercel-project>.vercel.app/api/papers?page=1&limit=5`
   - `https://<your-vercel-project>.vercel.app/api/models?page=1&limit=5`

### Frontend (Cloudflare Pages)
1. Open `https://<your-project>.pages.dev/`
2. Confirm landing page loads assets/CSS/JS correctly.
3. Test navigation across pages (Models, Papers, Community, Login/Signup/Profile).
4. Test login/signup against deployed backend.
5. Test authenticated features (save items, follow, reviews/lists where applicable).
6. Confirm browser console/network calls go to the Vercel backend (not localhost).

### CORS check
- If API calls fail with CORS errors, confirm `CORS_ORIGIN` exactly matches the frontend origin (scheme + domain, no trailing slash).

---

## 10) Common Deployment Errors and Solutions

### 1. `CORS` error in browser console
**Symptom:** Fetch blocked by CORS policy.
**Fix:** Set `CORS_ORIGIN` on Vercel to the exact Cloudflare Pages origin (e.g. `https://tech-hub.pages.dev`). Redeploy.

### 2. Backend returns DB connection error (503)
**Symptom:** API returns `DATABASE_UNAVAILABLE` or Vercel logs show MongoDB connection failure.
**Fixes:**
- Verify `MONGODB_URI` is correct (username/password/cluster/db name).
- URL-encode special characters in the password if needed.
- In Atlas Network Access, allow Vercel connections (for free-tier simplicity, `0.0.0.0/0`).

### 3. Frontend loads but API calls go to localhost
**Symptom:** Network requests target `http://localhost:5000/...` on deployed site.
**Fix:** Update `frontend/js/config.js` `PRODUCTION_API_BASE` to your real Vercel URL and redeploy Cloudflare Pages.

### 4. Vercel 404 on API routes
**Symptom:** `/api/health` or other routes return 404.
**Fixes:**
- Confirm Vercel **Root Directory** is set to `backend`.
- Confirm `backend/vercel.json` and `backend/api/index.js` are deployed.
- Redeploy after changing root directory/settings.

### 5. Auth works locally but not in production
**Symptom:** Login fails or tokens invalid after deploy.
**Fixes:**
- Ensure `JWT_SECRET` is set on Vercel.
- Confirm frontend is calling the correct backend URL.
- Check Vercel function logs for errors.

### 6. Forgot Password link points to localhost
**Symptom:** Reset password link is not production-ready.
**Status/Fix:** Production-ready password reset links are a **future improvement**. The current reset-link generation was intentionally left unchanged during this deployment prep. Existing local behavior remains as-is.

### 7. Paper sync scheduler not running continuously on Vercel
**Symptom:** Background periodic paper sync does not run on a fixed interval in production.
**Explanation:** Vercel serverless functions are not long-lived processes, so the in-process `setInterval` scheduler used for local/persistent server runs is not started in the Vercel entry point. Existing paper API routes and stored data remain functional; local `npm run dev` / `node server.js` still runs the scheduler as before.

---

## 11) Future Improvement (Not implemented now)

- **Forgot Password / Reset Password production links:** currently left unchanged by request. A future update can make the reset-page URL configurable for production.
- **Persistent server-side image uploads:** not implemented currently. If added later, Cloudinary (free tier) can be used with environment variables.
- **Scheduled paper sync on serverless:** if needed later, move periodic sync to a platform scheduler/cron that calls a protected endpoint (separate feature; not added now).
