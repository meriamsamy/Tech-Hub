<div align="center">

 # Tech Hub

🌐 **Website:** [Tech Hub](https://tech-hub-733.pages.dev/)

## 🎥 Project Demo

<div align="center">
  <video src="https://github.com/user-attachments/assets/e68acc82-8493-42d5-b0bf-fdd790aa3f81" width="100%" controls>
  </video>
</div>

**Faculty of Computers and Data Science, Alexandria University** — Web Programming

Tech Hub is a social platform for the AI and Computer Science community, inspired by Goodreads and Letterboxd. It brings AI models, research papers, and community lists into one place so students and developers can discover useful resources, organize them, and share what they find.
</div>

Users can:

- Discover AI models and research papers.
- Save content they like.
- Create personal lists to organize content.
- Write reviews and ratings.
- Explore community members and their public profiles.
- Follow other users and see followers/following lists.

Computer Science books are also planned as a future content type.

---

## Key Features

### Currently implemented

- **Accounts & authentication:** sign up, log in, and log out with JWT-based authentication.
- **AI Models (Hugging Face):** browse models from Hugging Face with search, filters, sorting, pagination-style loading, and a “Load More Models” button.
- **Model details:** open a model card to see more details (description/images when available), ratings/comments, and a link to the original Hugging Face model page.
- **Research Papers (arXiv + OpenAlex):** browse papers stored in the Tech Hub database, with search, category filters, sorting, and pagination.
- **Community lists:** browse public lists, open list details, and save public lists to favorites.
- **Personal lists:** create, edit, and delete your own lists from your profile (public/private visibility).
- **Saved items:** save AI models, papers, and public community lists for quick access.
- **Reviews & ratings:** add ratings and comments for models and papers.
- **Profiles & social:** view your profile and other users’ public profiles, follow/unfollow users, and view followers/following.
- **Light/Dark theme:** theme toggle across pages, with the choice saved in the browser.

---

## Tech Stack

### Frontend

- **HTML5**, **CSS3** (shared styles + page/component styles)
- **Vanilla JavaScript (ES6+)** using `fetch()` to call the backend API
- Theme preference saved in `localStorage`

### Backend

- **Node.js** (18+) + **Express 4**
- **MongoDB** with **Mongoose 8**
- **JWT** (`jsonwebtoken`) for authentication
- **bcryptjs** for password hashing
- **fast-xml-parser** for arXiv feed parsing
- **cors**, **dotenv**, **nodemon**
- **Cloudinary SDK** for profile image uploads and cloud storage.

### External data sources

- **Hugging Face API** (AI models)
- **arXiv API** + **OpenAlex API** (research papers)

---

## Deployment
Tech Hub is deployed using the free tiers of cloud hosting services, providing the infrastructure needed to run the application without paid hosting plans.     
Tech Hub is deployed using cloud hosting services:

| Application Part | Service          | Purpose                                                           |
| ---------------- | ---------------- | ----------------------------------------------------------------- |
| Frontend         | Cloudflare Pages | Hosts the static frontend (HTML, CSS, and JavaScript),	Unlimited static requests & bandwidth, up to 500 builds/month.            |
| Backend          | Vercel           | Hosts the Node.js and Express API,100 GB data transfer/month, 1 million function invocations/month.                                |
| Database         | MongoDB Atlas    | Stores users, lists, papers, reviews, and other application data,512 MB database storage. |
| Profile Images   | Cloudinary       | Stores uploaded user profile images,	25 monthly credits (shared between storage, bandwidth & transformations).                              |

### Deployment Workflow

- The project source code is maintained on GitHub.
- The frontend is deployed on Cloudflare Pages and served as a static website.
- The backend is deployed separately on Vercel.
- MongoDB Atlas provides the production database.
- Cloudinary is integrated for profile image uploads and storage.
- Environment variables are configured through the hosting platforms to keep sensitive credentials out of the source code.

The frontend communicates with the backend through the deployed API URL.

**Live Website:** https://tech-hub-733.pages.dev/

---

## How Tech Hub Works

- **AI models** are fetched from Hugging Face through the backend and shown in the app. Tech Hub does not host the model files.
- **Research papers** are collected from arXiv/OpenAlex, normalized, and stored in MongoDB. The Papers page reads from the database so users can search and browse stored papers.
- **User-created data** (accounts, lists, follows, saved items, reviews) is stored in MongoDB.
- For models and papers, Tech Hub provides details and links to the original source.

---

## Database & Data Storage

Tech Hub uses MongoDB (Mongoose models). In development it can run with a local MongoDB URI; in deployment it can use MongoDB Atlas.

- The project is configured to work with MongoDB Atlas. MongoDB Atlas free tier (**M0**) provides **512 MB** storage (cluster tier depends on the deployment you use).
- The current code uses these main collections:

| Collection  | What it stores                                                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `users`   | User accounts (username, email, hashed password, bio, avatar, role), reset-token fields, saved items, timestamps                       |
| `lists`   | User-created lists (title, description, category, visibility, items, owner, timestamps)                                                |
| `papers`  | Research papers synced/stored from arXiv and OpenAlex (title, authors, abstract, dates, categories, source IDs/links, sync timestamps) |
| `reviews` | Ratings and comments for a target item (model/paper/list), author, timestamps                                                          |
| `follows` | Follow relationships (follower, following, timestamps)                                                                                 |

### Paper data note (verified)

- At the time of inspection, the local project database contained **1,712 papers** in the `papers` collection (counted with `Paper.countDocuments()`).
- This number can change as papers are synced from arXiv/OpenAlex.
- This is the number of stored paper records in the database (not the same as “every API result ever returned”).

---

## User Data & Privacy

This section describes what the current code stores and shows.

### What we store about a user

Based on the `User` schema and auth/profile code, Tech Hub stores:

- **Username**
- **Email address** (stored in lowercase, unique)
- **Password (hashed)** — the app stores a bcrypt hash, not the plain-text password
- **Bio** (optional, short text)
- **Role** (`member` or `admin`, default `member`)
- **Saved items** (items the user saved: paper/model/list references like type, source, external ID, title, URL)
- **Password reset fields** (reset token hash and expiry) when a reset is requested
- **Account timestamps** (`createdAt`, `updatedAt`)
- **Avatar/profile picture:** The default avatar is used when no image is uploaded. Uploaded profile images are stored in Cloudinary, while their secure URLs and public IDs are saved in MongoDB.

The app also stores related user activity in other collections:

- **Lists** you create (and their visibility/items)
- **Reviews/comments** you write
- **Follow relationships** (who follows whom)

### What is visible to others

- Public profile info shown by the app includes: **username, bio, avatar, role, join date, followers/following counts** (and public profile content such as public lists when viewed).
- Community Users page shows public user cards (username, bio, avatar, role, follow counts/status).
- **Email, password hash, reset token fields, and saved-items data** are not shown on public profile/user cards.

### What is private / protected

- **Passwords are never stored as plain text.** They are hashed with bcrypt before saving.
- Password reset tokens are generated randomly and **stored as hashed values**; reset links expire (15 minutes).
- Authenticated API routes require a **JWT Bearer token**.
- The frontend stores the login token in `localStorage` (and also stores basic user info returned by login/signup for UI use). Logging out removes these stored auth values.

### Important note

- Tech Hub is a student project. The README only describes behavior implemented in the code (for example, password hashing and token-based auth). It does not claim extra security/compliance features that are not implemented.

---

## External APIs

### Research Papers: arXiv + OpenAlex

- Tech Hub uses **arXiv** and **OpenAlex** to find and sync research-paper metadata.
- Synced papers are **stored in MongoDB**.
- The Papers API/page reads from stored paper data and supports search, filters, sorting, and pagination.
- A background sync scheduler can run periodically (configurable by environment variables).

### AI Models: Hugging Face

- Tech Hub fetches model data from the **Hugging Face API** through the backend.
- The backend requests models in pages (default limit 20, max 50 per request; the Models page requests 50 at a time).
- The frontend uses **cursor-based loading** and a **“Load More Models”** button to fetch more results.
- Model details (including README-based description/images when available) are fetched when a model is opened.
- **AI model records are not stored in MongoDB** by the current implementation (they are fetched from Hugging Face). Users can still save model references in their profile saved items.

---

## Future Features

- **Settings page** (account/app settings).
- **Computer Science books** as a new content category.
- **Password Reset Email Integration:** Add email delivery for password reset links to complete the password recovery experience.
- More improvements over time (for example, better discovery and profile features).

---

## Team Members

| # | Full Name          | Main Contribution                                         | Tasks                                                                                                                     |
| - | ------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1 | Mariem Gaber       | Research Papers(backend & frontend)                       | Research Papers: arXiv + OpenAlex integration, search, sync scheduler, `/api/papers`                                    |
| 2 | Mariem Usama       | AI Models(backend & frontend)                             | AI Models page (Hugging Face)                                                                                             |
| 3 | Menna Sobhe        | Lists Collection(backend)                                 | Created the Lists model and seed data, implemented CRUD API routes                                                        |
| 4 | Nourallah Muhammed | Community Pages(frontend) &theme toggle                   | Community listing and list details pages (frontend) & theme.js                                                            |
| 5 | Lina Ahmed         | Accounts & Authentication ,users page(backend & frontend) | Accounts and authentication: signup, login, password reset and Community Users page                                      |
| 6 | Meriam Samy        | Landing Page(backend & frontend)                          | Landing Page, Navbar, Footer, Profile-Authentication Integration with sign up, Reviews, Followers & Following, deployment |
| 7 | Moun Reda          | Profile Page(backend & frontend)                          | Developed profile functionality and implemented creating, editing, and deleting personal lists.                           |

---

## Installation & Setup

### 1. Requirements

- **[Node.js](https://nodejs.org/)** version 18 or newer (npm included)
- **MongoDB** (local) or a **MongoDB Atlas** cluster

### 2. Get the project

```bash
git clone https://github.com/meriamsamy/Tech-Hub.git
cd Tech-Hub/backend
```

> Run backend commands inside the `backend/` folder. The Express server also serves the `frontend/` folder.

### 3. Environment variables

Create a `.env` file in `backend/` from the example (`.env` is ignored by git):

```bash
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Set at least:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/techhub
JWT_SECRET=put_a_long_random_secret_here
```

For MongoDB Atlas, replace `MONGODB_URI` with your Atlas connection string.

### 4. Install, seed, and run

> ``npm run seed`` is intended for development and testing only. It resets and repopulates the database with demo data, so running it in production may overwrite existing data. Do not run this command on a production database

```bash
npm install
npm eerun seed
npm run dev
```

Other commands:

```bash
npm start
npm test
```

### Demo accounts

> npm run seed is intended for development and testing only. It resets and repopulates the database with demo data, so running it in production may overwrite existing data. Do not run this command on a production database

`npm run seed` resets and seeds demo data (lists/users). Demo users include:

- `nour@example.com`
- `omar@example.com`

Password for demo accounts: **`password123`**

---

## Environment Variables

| Variable                      | Required                | Default                                                      | Description                                         |
| ----------------------------- | ----------------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| `PORT`                      | No                      | `5000`                                                     | Port the server listens on                          |
| `MONGODB_URI`               | Yes (for DB features)   | `mongodb://127.0.0.1:27017/techhub`                        | MongoDB connection string                           |
| `JWT_SECRET`                | Yes (for auth)          | none                                                         | Secret used to sign JWT tokens                      |
| ``CLOUDINARY_CLOUD_NAME``     | yes (for avatar upload) | none                                                         | Cloudinary cloud name                               |
| ``CLOUDINARY_API_KEY``        | yes (for avatar upload) | none                                                         | Cloudinary cloud API Key                            |
| ``CLOUDINARY_API_SECRET``     | yes (for avatar upload) | none                                                         | Cloudinary cloud API Secret                         |
| `RESET_PAGE_URL`            | No                      | `http://localhost:3000/Tech-Hub-main/pages/resetpass.html` | Base URL used in password-reset link                |
| `SKIP_DB`                   | No                      | `false`                                                    | Dev only: start without DB (DB-free endpoints only) |
| `ARXIV_API_URL`             | No                      | `https://export.arxiv.org/api/query`                       | arXiv endpoint                                      |
| `ARXIV_TIMEOUT_MS`          | No                      | `10000`                                                    | arXiv request timeout                               |
| `ARXIV_RETRIES`             | No                      | `1`                                                        | Extra arXiv retry attempts                          |
| `ARXIV_MIN_INTERVAL_MS`     | No                      | `3000`                                                     | Minimum gap between arXiv requests                  |
| `ARXIV_CACHE_TTL_MS`        | No                      | `600000`                                                   | arXiv cache lifetime                                |
| `ARXIV_DEFAULT_CATEGORIES`  | No                      | `cs.AI,cs.LG,cs.CL,cs.CV,cs.NE,stat.ML`                    | Default arXiv categories                            |
| `OPENALEX_API_URL`          | No                      | `https://api.openalex.org`                                 | OpenAlex endpoint                                   |
| `OPENALEX_API_KEY`          | No                      | empty                                                        | Optional OpenAlex API key                           |
| `OPENALEX_TIMEOUT_MS`       | No                      | `10000`                                                    | OpenAlex request timeout                            |
| `OPENALEX_RETRIES`          | No                      | `1`                                                        | Extra OpenAlex retry attempts                       |
| `OPENALEX_MIN_INTERVAL_MS`  | No                      | `1000`                                                     | Minimum gap between OpenAlex requests               |
| `PAPER_SYNC_ENABLED`        | No                      | `true`                                                     | Enable/disable periodic paper sync                  |
| `PAPER_SYNC_INTERVAL_MS`    | No                      | `21600000` (6h)                                            | Paper sync interval                                 |
| `PAPER_SYNC_LIMIT`          | No                      | `5`                                                        | Papers fetched per source per sync run              |
| `HUGGINGFACE_API_URL`       | No                      | `https://huggingface.co/api/models`                        | Hugging Face models endpoint                        |
| `HUGGINGFACE_TIMEOUT_MS`    | No                      | `10000`                                                    | Hugging Face request timeout                        |
| `HUGGINGFACE_CACHE_TTL_MS`  | No                      | `300000`                                                   | Hugging Face cache lifetime                         |
| `HUGGINGFACE_DEFAULT_LIMIT` | No                      | `20`                                                       | Default models limit                                |
| `HUGGINGFACE_MAX_LIMIT`     | No                      | `50`                                                       | Max models limit per request                        |

---

## Running the Project

1. Start MongoDB (local) or make sure your Atlas URI is correct.
2. From `backend/`, run `npm run dev`.
3. Open index.html OR `Open http://localhost:5000 in your browser.`

The backend serves both the API (`/api/...`) and the frontend files.

---

## API Routes (Summary)

Base URL: `http://localhost:5000` (JSON responses).

### System

- `GET /api/health` — server and database status

### Authentication & Users

- `POST /api/users` (or `/api/auth`) — create account
- `POST /api/users/login` — log in
- `POST /api/users/forgotpass` — create password reset link/token
- `POST /api/users/resetpass` — reset password with token
- `GET /api/users` — list users (supports `?search=`)
- `GET /api/users/:id` — public user profile
- `POST /api/users/:id/follow` — follow user (auth required)
- `DELETE /api/users/:id/follow` — unfollow user (auth required)
- `GET /api/users/:id/followers` — followers list
- `GET /api/users/:id/following` — following list
- `GET /api/users/:id/follow-status` — follow status (auth required)

### Profile (auth required)

- `GET /api/profile` — current user profile
- `PUT /api/profile` — update profile
- `GET /api/profile/saved-items` — get saved items
- `POST /api/profile/saved-items` — save an item
- `DELETE /api/profile/saved-items` — remove a saved item
- `GET /api/profile/lists` — my lists
- `GET /api/profile/lists/:id` — one of my lists
- `POST /api/profile/lists` — create my list
- `PUT /api/profile/lists/:id` — update my list
- `DELETE /api/profile/lists/:id` — delete my list
- `PUT /api/profile/avatar` — upload or replace the current user's profile image (auth required, multipart/form-data, max 5MB).

### Lists

- `GET /api/lists` — get lists (optional `?category=Models|Papers|Mixed`)
- `GET /api/lists/:id` — get one list
- `POST /api/lists` — create list
- `PUT /api/lists/:id` — update list
- `DELETE /api/lists/:id` — delete list

### Research Papers

- `GET /api/papers` — search/list stored papers (`q`, `category`, `page`, `limit`, `sortBy`, `sortOrder`)
- `GET /api/papers/:arxivId` — get one paper by arXiv ID

### AI Models

- `GET /api/models` — list models from Hugging Face (supports search/filter/sort/cursor/limit)
- `GET /api/models/details?modelId=OWNER/MODEL` — model details (metadata + README description/images when available)

### Reviews

- `GET /api/reviews` — get reviews/comments for a target
- `POST /api/reviews` — create review/comment (auth required)
- `DELETE /api/reviews/:id` — delete review/comment (auth required)

---
