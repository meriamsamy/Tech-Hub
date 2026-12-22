# Tech Hub Deployment Guide (Free Tier)

This guide prepares and deploys **Tech Hub** using only free-tier services:

- **Frontend:** Cloudflare Pages (Free)
- **Backend:** Render Web Service (Free)
- **Database:** MongoDB Atlas (Free Tier / M0)
- **Image storage:** No new integration (current app does not implement persistent server-side image uploads)

> No paid plans, no automatic deployment, and no GitHub changes are required by this guide.

---

## 1) Project Deployment Architecture

- **Frontend (static):** `frontend/` (HTML/CSS/JS). Hosted on Cloudflare Pages.
- **Backend (Node/Express API):** `backend/` (Express + Mongoose). Hosted on Render.
- **Database:** MongoDB Atlas. Connected by backend via `MONGODB_URI`.
- **External APIs (server-side):** Hugging Face (models), arXiv/OpenAlex (papers). No frontend secret keys required.

Request flow:
1. User opens Cloudflare Pages site (`frontend`).
2. Frontend JS calls the Render backend API (`https://<your-render-service>.onrender.com/api/...`).
3. Backend reads/writes MongoDB Atlas and calls external APIs as needed.

---

## 2) Required Environment Variables (Backend / Render)

Set these in **Render > Your Service > Environment**.

### Required
| Variable | Required | Example / Notes |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string (includes DB user/password). **This is the only MongoDB env var used by the app.** |
| `JWT_SECRET` | Yes | Long random secret (e.g. 32+ chars). Used to sign/verify auth tokens. |
| `CORS_ORIGIN` | Yes (production) | Your Cloudflare Pages origin, e.g. `https://tech-hub.pages.dev`. Comma-separated if you need multiple origins (e.g. Pages preview + production). |

### Optional / Platform-provided
| Variable | Required | Example / Notes |
|---|---|---|
| `PORT` | No (Render provides it) | Render injects `PORT` automatically. App uses `process.env.PORT || 5000`. |
| `NODE_ENV` | Optional | `production` recommended. |
| `SKIP_DB` | Dev only | `true` starts server without DB (only DB-free endpoints like papers work). Do **not** use in production. |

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

1. Create/sign in to MongoDB Atlas (free account).
2. Create a **free** project (if needed).
3. Click **Build a Database** / **Create** and choose **M0 (Free)**.
4. Choose a provider/region (free tier options shown by Atlas).
5. Create a database user (username + strong password).
6. In **Network Access**, add an IP allow rule:
   - For quick testing, you can temporarily allow `0.0.0.0/0` (allows access from anywhere). This is easier for Render but less restrictive.
   - Prefer tighter access when possible.
7. In **Database > Connect > Drivers**, copy the Node.js connection string.
8. Replace `<password>` and include the database name (`techhub`) in the URI.
   - Example format:
     ```txt
     mongodb+srv://<username>:<password>@<cluster>.mongodb.net/techhub?retryWrites=true&w=majority
     ```
9. Set this value as `MONGODB_URI` in Render (and in local `backend/.env` for local dev).

**Local dev note:** The app keeps local default behavior. If `MONGODB_URI` is not set, it defaults to `mongodb://127.0.0.1:27017/techhub`.

---

## 4) Render Web Service Configuration (Backend)

Create a **Web Service** on Render (Free) from your GitHub repo (manual setup in Render UI; do not auto-deploy from this repo by code changes).

### Recommended Render settings (based on this repo)
- **Service type:** Web Service
- **Root Directory:** `backend`
- **Runtime:** Node
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Instance Type:** Free

### Why these values
- `backend/package.json` contains:
  - `"start": "node server.js"`
  - `"dev": "nodemon server.js"`
  - Node engine: `>=18`
- The backend server entry is `backend/server.js`.
- The server binds to `0.0.0.0` and uses `process.env.PORT || 5000`.

### Render environment variables
Add at least:
- `MONGODB_URI`
- `JWT_SECRET`
- `CORS_ORIGIN=https://<your-cloudflare-pages-domain>`
- `NODE_ENV=production` (recommended)

### Health check
After deploy, verify:
- `https://<your-render-service>.onrender.com/api/health`
- Expected JSON includes `"status":"ok"` (and DB status when connected).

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
After your Render backend URL is known, update the placeholder in:
- `frontend/js/config.js`

Set:
```js
var PRODUCTION_API_BASE = "https://<your-render-service>.onrender.com/api";
```

This file is the **single frontend API configuration point** (local uses localhost, production uses this URL).

Then redeploy the frontend on Cloudflare Pages.

---

## 6) Image Storage (Current State)

- **No Cloudinary integration is added** as part of this deployment prep.
- The current app does **not** implement persistent server-side image uploads.
- Profile avatar "upload" in the UI is a client-side preview only (not saved to backend storage).
- Existing avatar URLs/default avatar behavior remains unchanged.

If real server-side image uploads are added in the future, Cloudinary (free tier) can be integrated then using environment variables (no secrets committed).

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
- Render runs backend with `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN` (and Render-provided `PORT`).
- Cloudflare Pages serves `frontend/`.
- `frontend/js/config.js` uses the configured Render production API URL for non-localhost hosts.

---

## 9) Testing Instructions (After Deployment)

### Backend (Render)
1. Open `https://<your-render-service>.onrender.com/api/health`
   - Expect success JSON and DB connected status.
2. Test a public data endpoint:
   - `https://<your-render-service>.onrender.com/api/papers?page=1&limit=5`
   - `https://<your-render-service>.onrender.com/api/models?page=1&limit=5`

### Frontend (Cloudflare Pages)
1. Open `https://<your-project>.pages.dev/`
2. Confirm landing page loads assets/CSS/JS correctly.
3. Test navigation across pages (Models, Papers, Community, Login/Signup/Profile).
4. Test login/signup against deployed backend.
5. Test authenticated features (save items, follow, reviews/lists where applicable).
6. Confirm browser console/network calls go to the Render backend (not localhost).

### CORS check
- If API calls fail with CORS errors, confirm `CORS_ORIGIN` exactly matches the frontend origin (scheme + domain, no trailing slash).

---

## 10) Common Deployment Errors and Solutions

### 1. `CORS` error in browser console
**Symptom:** Fetch blocked by CORS policy.
**Fix:** Set `CORS_ORIGIN` on Render to the exact Cloudflare Pages origin (e.g. `https://tech-hub.pages.dev`). Redeploy/restart service.

### 2. Backend starts but DB fails
**Symptom:** Render logs show MongoDB connection failure.
**Fixes:**
- Verify `MONGODB_URI` is correct (username/password/cluster/db name).
- URL-encode special characters in the password if needed.
- In Atlas Network Access, allow Render to connect (temporarily `0.0.0.0/0` for testing).

### 3. Frontend loads but API calls go to localhost
**Symptom:** Network requests target `http://localhost:5000/...` on deployed site.
**Fix:** Update `frontend/js/config.js` `PRODUCTION_API_BASE` to your real Render URL and redeploy Cloudflare Pages.

### 4. Frontend shows 404 on root
**Symptom:** `/` not found, but `/pages/index.html` works.
**Fix:** Ensure Cloudflare Pages is serving the `frontend` directory and that `frontend/_redirects` is deployed.

### 5. Render build/start fails
**Symptom:** Build cannot find package.json or start script.
**Fix:** Use Render Root Directory = `backend`, Build Command = `npm install`, Start Command = `npm start`.

### 6. Auth works locally but not in production
**Symptom:** Login fails or tokens invalid after deploy.
**Fixes:**
- Ensure `JWT_SECRET` is set on Render.
- Confirm frontend is calling the correct backend URL.
- Check Render logs for errors.

### 7. Forgot Password link points to localhost
**Symptom:** Reset password link is not production-ready.
**Status/Fix:** Production-ready password reset links are a **future improvement**. The current reset-link generation was intentionally left unchanged during this deployment prep. Existing local behavior remains as-is.

---

## 11) Future Improvement (Not implemented now)

- **Forgot Password / Reset Password production links:** currently left unchanged by request. A future update can make the reset-page URL configurable for production.
- **Persistent server-side image uploads:** not implemented currently. If added later, Cloudinary (free tier) can be used with environment variables.
