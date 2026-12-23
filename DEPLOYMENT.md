# Tech Hub — Deployment Guide

This document describes the production deployment of **Tech Hub**, including its hosting architecture, environment variables, Cloudinary profile-image storage, deployment workflow, and production checks.

## Production Architecture

Tech Hub uses separate hosting services for the frontend, backend, database, and profile-image storage.

| Application part      | Service          | Purpose                                                                                             |
| --------------------- | ---------------- | --------------------------------------------------------------------------------------------------- |
| Frontend              | Cloudflare Pages | Hosts the static HTML, CSS, and JavaScript application.                                             |
| Backend               | Vercel           | Hosts the Node.js/Express API as serverless functions.                                              |
| Database              | MongoDB Atlas    | Stores application data, including user profile information and Cloudinary image references.        |
| Profile image storage | Cloudinary       | Stores uploaded profile images. The backend saves each image's secure URL and public ID in MongoDB. |

**Live frontend:** https://tech-hub-733.pages.dev/

The production backend URL is configured in `frontend/js/config.js` and in the Vercel project. Use the actual URL configured there when testing or documenting API requests.

### Request flow

1. A user opens the frontend hosted on Cloudflare Pages.
2. Frontend JavaScript sends API requests to the Vercel backend.
3. The Express application handles the request and connects to MongoDB Atlas when database access is needed.
4. For profile-image uploads, the authenticated frontend sends the selected image to the backend as `multipart/form-data`.
5. The backend validates the image, then uploads it to Cloudinary using server-side credentials.
6. After a successful upload, the backend saves the Cloudinary `secure_url` and `public_id` in the user's MongoDB document.
7. When a user replaces their profile image, the backend deletes the previous Cloudinary image only after the new image has been successfully saved in MongoDB.

The browser must never receive the Cloudinary API secret.

### Backend deployment files

- `backend/server.js` defines the Express application, middleware, routes, and local development startup.
- `backend/api/index.js` is the Vercel serverless entry point.
- `backend/vercel.json` contains the Vercel routing configuration.

---

## 1. Cloudflare Pages — Frontend

The frontend is a static HTML/CSS/JavaScript application and does not require a frontend build step.

### Current production project

- **Production URL:** https://tech-hub-733.pages.dev/

### Project configuration

- **Root directory:** `frontend`
- **Build command:** leave empty when no build step is configured.
- **Build output directory:** use the configured static output directory for this project; for the current static frontend, the `frontend` directory is the project root.

### Important frontend paths

- Landing page: `frontend/pages/index.html`
- API configuration: `frontend/js/config.js`
- Root redirect rules: `frontend/_redirects`

The `frontend/_redirects` file is used to serve the landing page at `/`. Other page routes remain under `/pages/`, for example:

- `/pages/models.html`
- `/pages/papers.html`
- `/pages/login.html`

---

## 2. Vercel — Backend

The backend is a Node.js/Express application deployed on Vercel.

### Project configuration

- **Root directory:** `backend`
- **Framework preset:** `Other`
- **Build command:** use the project's Vercel configuration; do not add an unrelated frontend build command.
- **Serverless entry point:** `backend/api/index.js`
- **Routing configuration:** `backend/vercel.json`

The Express app is defined in `backend/server.js`. Vercel routes requests through the serverless entry point.

After each backend deployment, confirm that the deployment completed successfully and test the health endpoint and the API routes used by the frontend.

---

## 3. MongoDB Atlas — Database

Tech Hub uses its existing MongoDB Atlas cluster and database. Do not create a second database solely for deployment.

### Connection setup

1. Open the MongoDB Atlas project containing the Tech Hub cluster.
2. Confirm that the application database user exists.
3. Open **Database → Connect → Drivers**.
4. Copy the Node.js connection string.
5. Make sure the URI points to the intended database, `techhub`.
6. Add the connection string to the backend environment variables as `MONGODB_URI`.

### Network Access

Vercel serverless functions may connect from changing outbound IP addresses. MongoDB Atlas Network Access must therefore allow connections from the deployed backend.

For a simple free-tier setup, `0.0.0.0/0` allows connections from any IP address. This is broad access, not a preferred security boundary. If it is used:

- Use a strong database password.
- Give the application database user only the permissions it needs.
- Never expose the connection string in frontend code or GitHub.
- Use a more restrictive networking option if one is available for the deployment.

---

## 4. Environment Variables

Backend environment variables are configured in two places:

- **Local development:** `backend/.env`
- **Production:** Vercel → Project → Settings → Environment Variables

Use `backend/.env.example` as the reference for variable names. Keep real credentials in environment settings only.

### Required production variables

| Variable        | Purpose                                                              |
| --------------- | -------------------------------------------------------------------- |
| `MONGODB_URI` | MongoDB Atlas connection string, including the `techhub` database. |
| `JWT_SECRET`  | Secret used to sign and verify authentication tokens.                |
| `CORS_ORIGIN` | Allowed frontend origin.                                             |
| `NODE_ENV`    | Set to `production` in the Vercel production environment.          |

### Cloudinary configuration — profile images

Tech Hub uses Cloudinary for persistent profile-image storage. Profile images are uploaded by the backend; they are not stored as browser-only previews or as base64 data in MongoDB.

The authenticated upload endpoint is:

```http
PUT /api/profile/avatar
```

The frontend sends the image as `multipart/form-data` using the `avatar` field and includes the user's JWT in the Authorization header:

```http
Authorization: Bearer <JWT>
```

#### Upload validation

- Supported formats: JPG, JPEG, PNG, and WEBP.
- Maximum file size: 5 MB.
- Authentication is required.
- The backend validates the uploaded file before sending it to Cloudinary.

#### Data storage and replacement behavior

- Cloudinary stores the actual image file.
- MongoDB stores the image's `secure_url` in the user's `avatar` field and its Cloudinary `public_id` in `avatarPublicId`.
- When replacing an image, the backend uploads the new image and updates MongoDB first.
- If the database update fails, the newly uploaded Cloudinary image is deleted as cleanup.
- The previous Cloudinary image is deleted only after the database update succeeds.
- The default local avatar is not deleted.

#### Required Cloudinary environment variables

Add these variables to `backend/.env` for local development and to **Vercel → Project → Settings → Environment Variables** for production:

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Use the real values from the Cloudinary dashboard in the hosting environment. Keep only empty or clearly marked placeholder values in `backend/.env.example`.

**Security requirements:**

- `CLOUDINARY_API_SECRET` must remain on the backend.
- Never put Cloudinary credentials in frontend JavaScript or Cloudflare Pages frontend configuration.
- Never commit real Cloudinary credentials to GitHub.
- Do not log secrets or include them in screenshots, issue reports, or documentation.
- Redeploy the backend after adding or changing Vercel environment variables so the deployment uses the new values.

The implementation has passed syntax checks and local multipart-parser sanity checks. A real authenticated upload/delete test against Cloudinary must still be performed in the deployed environment.

### Optional variables

| Variable                      | Usage                                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `PORT`                      | Local development only; the backend defaults to port `5000`. Do not configure it as a required Vercel variable. |
| `SKIP_DB`                   | Development-only mode if supported by the current backend configuration. Do not enable it in production.          |
| `ARXIV_API_URL`             | Optional arXiv API URL override.                                                                                  |
| `ARXIV_TIMEOUT_MS`          | Optional arXiv request timeout.                                                                                   |
| `ARXIV_RETRIES`             | Optional arXiv retry count.                                                                                       |
| `ARXIV_MIN_INTERVAL_MS`     | Optional arXiv request interval.                                                                                  |
| `ARXIV_CACHE_TTL_MS`        | Optional arXiv cache duration.                                                                                    |
| `ARXIV_DEFAULT_CATEGORIES`  | Optional default arXiv categories.                                                                                |
| `OPENALEX_API_URL`          | Optional OpenAlex API URL override.                                                                               |
| `OPENALEX_API_KEY`          | Optional OpenAlex API key.                                                                                        |
| `OPENALEX_TIMEOUT_MS`       | Optional OpenAlex request timeout.                                                                                |
| `OPENALEX_RETRIES`          | Optional OpenAlex retry count.                                                                                    |
| `OPENALEX_MIN_INTERVAL_MS`  | Optional OpenAlex request interval.                                                                               |
| `HUGGINGFACE_API_URL`       | Optional Hugging Face API URL override.                                                                           |
| `HUGGINGFACE_TIMEOUT_MS`    | Optional Hugging Face request timeout.                                                                            |
| `HUGGINGFACE_CACHE_TTL_MS`  | Optional Hugging Face cache duration.                                                                             |
| `HUGGINGFACE_DEFAULT_LIMIT` | Optional default result limit.                                                                                    |
| `HUGGINGFACE_MAX_LIMIT`     | Optional maximum result limit.                                                                                    |

The backend's current configuration and `backend/.env.example` are the source of truth for supported optional variables and their defaults. Do not add optional variables to Vercel unless the application needs an override.

### Local `.env` example

A local `backend/.env` can follow this structure:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/techhub
JWT_SECRET=replace_with_a_long_random_local_secret
CORS_ORIGIN=http://127.0.0.1:5500

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Use your actual local database configuration. If you use Atlas for local development, put the Atlas URI in `MONGODB_URI` instead.

---

## 5. CORS Configuration

The backend configures CORS in `backend/server.js` using `CORS_ORIGIN`.

For production, the allowed origin must match the deployed frontend origin exactly:

```env
CORS_ORIGIN=https://tech-hub-733.pages.dev
```

The origin includes the scheme (`https://`) and domain, but normally does not include a trailing slash or a page path.

If a Cloudflare preview deployment needs to access the API, add its origin only if it is intentionally trusted and supported by the current CORS configuration.

Do not use an unrestricted allow-all CORS policy for the production API.

---

## 6. Deployment and Redeployment Workflow

The frontend and backend are separate hosting projects, even though they use the same GitHub repository.

### When backend files change

Changes under `backend/` may require a new Vercel deployment.

Examples include:

- Express routes or middleware.
- Database models or connection logic.
- Authentication changes.
- Cloudinary configuration or upload functionality.
- Backend environment-variable usage.

After pushing the intended changes to the connected deployment branch:

1. Open the Vercel project.
2. Check that a deployment was triggered for the expected commit.
3. Wait for the deployment to finish successfully.
4. Open the health endpoint.
5. Test the affected API route and feature.

If automatic Git deployments are disabled or the deployment did not start, trigger a deployment manually from the Vercel dashboard.

### When frontend files change

Changes under `frontend/` may require a new Cloudflare Pages deployment.

Examples include:

- HTML, CSS, or JavaScript changes.
- Frontend API configuration changes.
- Profile upload UI changes.
- Redirect or static asset changes.

After pushing the intended changes:

1. Open the Cloudflare Pages project.
2. Confirm the deployment uses the expected commit.
3. Wait for the deployment to complete.
4. Open the production URL and test the changed page.

### When environment variables change

Environment-variable changes do not require a code commit, but the relevant hosting service must apply the new values to a new deployment/runtime.

- Backend variables belong in Vercel.
- Do not add private backend secrets to Cloudflare Pages frontend variables.
- Redeploy the backend after changing Vercel variables.

---

## 7. Post-deployment Verification

After deploying the backend and frontend, verify the following.

### General application checks

- Open the production frontend.
- Confirm that pages load and static assets are available.
- Confirm that the frontend can reach the production API.
- Test login and authenticated profile access.
- Check the browser console and backend deployment logs for errors.

### Cloudinary profile-image checks

Using a logged-in test account:

1. Upload a JPG, PNG, or WEBP image smaller than 5 MB.
2. Confirm that the profile avatar updates after a successful response.
3. Refresh the page and confirm that the image remains visible.
4. Open another page that displays the user's avatar and confirm it uses the saved image.
5. Replace the image and confirm the new image is displayed.
6. Check the Cloudinary dashboard to confirm the previous image is removed after a successful replacement.
7. Try an unsupported file type and a file larger than 5 MB; both should be rejected.
8. Test the upload endpoint without a valid JWT; it should return `401 Unauthorized`.

Do not treat the Cloudinary integration as fully verified until these live checks have passed.

---

## 8. Troubleshooting

### Frontend cannot connect to the backend

- Confirm the production API base URL in `frontend/js/config.js`.
- Confirm the Vercel deployment is successful.
- Check that `CORS_ORIGIN` exactly matches `https://tech-hub-733.pages.dev`.
- Inspect the browser console and the Vercel function logs.

### MongoDB connection fails

- Confirm that `MONGODB_URI` is set in Vercel.
- Confirm that the URI targets the `techhub` database.
- Check the database username and password.
- Check MongoDB Atlas Network Access rules.

### Vercel returns 404 for API routes

- Confirm that the Vercel project root directory is `backend`.
- Confirm that `backend/api/index.js` and `backend/vercel.json` are present.
- Review the Vercel deployment logs and routing configuration.

### Authentication fails after deployment

- Confirm that `JWT_SECRET` is configured in Vercel.
- Confirm that the frontend sends the JWT using the expected Authorization header.
- Check whether the browser is using an old or expired token.

### Cloudinary upload fails

- Confirm that `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are set in the Vercel backend project.
- Confirm that the backend was redeployed after the variables were added or changed.
- Check Vercel function logs for the error without exposing secret values.
- Confirm that the request includes a valid JWT and uses the `avatar` multipart field.
- Confirm that the image is JPG, JPEG, PNG, or WEBP and is no larger than 5 MB.
- Check the Cloudinary dashboard for upload activity and account limits.

### Profile image does not persist after refresh

- Confirm that the upload request returned success.
- Confirm that the backend saved the Cloudinary URL and public ID to the user's MongoDB document.
- Check the browser network response and backend logs.
- Confirm that the profile page reads the saved `avatar` value rather than relying only on a local preview.

---

## 9. Security Checklist

Before considering the deployment ready:

- Keep `.env` files out of GitHub.
- Keep real secrets only in local environment files or hosting-provider environment settings.
- Use a strong `JWT_SECRET`.
- Use a database user with only the permissions required by the application.
- Avoid broad MongoDB network access where a safer supported option is available.
- Keep Cloudinary API credentials on the backend only.
- Require authentication for profile-image uploads.
- Enforce image type and size validation on the backend.
- Do not trust client-provided Cloudinary public IDs.
- Review hosting logs to ensure they do not expose credentials or sensitive user data.
- Keep dependencies updated deliberately; avoid applying breaking dependency upgrades without testing.

---

## 10. Platform Documentation

- [Cloudflare Pages documentation](https://developers.cloudflare.com/pages/)
- [Vercel documentation](https://vercel.com/docs)
- [MongoDB Atlas documentation](https://www.mongodb.com/docs/atlas/)
- [Cloudinary documentation](https://cloudinary.com/documentation)
