# Tech Hub

**Faculty of Computers and Data Science, Alexandria University** · Web Programming · Fall 2026 · Phase 2

**Tech Hub** is a social platform for the AI and programming community, inspired by Goodreads and Letterboxd but specialised in our field. It brings **AI models** (DeepSeek, Claude, Llama and more), **research papers** and **programming books** together in one website.

A visitor creates an account, discovers content, and organises it into personal lists such as *"Want to learn"* and *"Finished"*. Members write reviews and ratings and interact with each other, so the platform works like a social network for technical and AI content.

Every model, paper or book has its own details page with a link to the **original source**. Tech Hub does not host the content itself: users follow the link to read the paper or use the model. Our goal is to make it easier to **discover, organise and share** technical content.

---

## Team Members

| # | Full Name | Student ID | Main Contribution |
|---|-----------|------------|-------------------|
| 1 | Mariem Gaber | 2403247940 | Research Papers: arXiv + OpenAlex integration, search, sync scheduler, `/api/papers` |
| 2 | Mariem Usama | 2402245940 | AI Models page (Hugging Face) |
| 3 | Menna Sobhe | 2403245508 | Lists collection: model, seed data, CRUD API (`/api/lists`) |
| 4 | Nourallah Muhammed | 2403244094 | Community listing and list details pages (frontend) |
| 5 | Lina Ahmed | 2403244007 | Accounts and authentication: signup, login, password reset, Community Users page |
| 6 | Meriam Samy | 2403244673 | Landing page |
| 7 | Moun Reda | 2403243158 | Profile page: manage lists (create, edit, delete) |

---

## Tech Stack

### Front-end
- **HTML5** and **CSS3**, with one stylesheet per page and per component, and a shared `themes.css` for **light / dark** mode
- **Vanilla JavaScript (ES6+)**: all data comes from the API through `fetch()`; navbar, footer and search/filter are reusable components
- Theme choice saved in `localStorage`

### Back-end
- **Node.js** (18+) and **Express 4**
- **MongoDB Atlas** with **Mongoose 8**
- **bcryptjs** for password hashing and **crypto** for one-time password-reset tokens
- **fast-xml-parser** to read the arXiv feed
- **cors**, **dotenv**, **nodemon**
- External data sources: **arXiv API** and **OpenAlex API**
- Tests with the built-in **`node --test`** runner

---

## Database

The project uses MongoDB Atlas with three Mongoose models.

| Collection | Role | Main fields |
|------------|------|-------------|
| `lists` | Main collection shown by the app | `title`*, `description`*, `category`* (Models, Papers, Books, Mixed), `items[]` (`name`, `type`, `link`), `owner`, `createdAt`, `updatedAt` |
| `users` | Second collection, created by visitors through the signup form | `username`*, `email`* (unique), `password`* (hashed), `bio`, `avatar`, `role` (member, admin), `createdAt`, `updatedAt` |
| `papers` | Research papers synced from arXiv and OpenAlex | title, authors, abstract, categories, dates, source links |

\* required field

All changes are saved permanently in MongoDB Atlas and stay after the server restarts.

---

## How to Run

### 1. What to install

- **[Node.js](https://nodejs.org/)** version 18 or newer (npm is included)
- **MongoDB**: we use a free **[MongoDB Atlas](https://www.mongodb.com/atlas)** cluster. Create a cluster, add a database user, and allow your IP address under *Network Access*. Copy the connection string (**Connect → Drivers**).
  You can also use a local MongoDB Community Server instead (`mongodb://127.0.0.1:27017/techhub`).

### 2. Get the project

```bash
git clone https://github.com/meriamsamy/Tech-Hub.git
cd Tech-Hub/backend
```

> Run all npm commands inside the `backend/` folder. The Express server also serves the `frontend/` folder, so there is nothing else to start.

### 3. Environment variables

Create a `.env` file in `backend/` from the example (`.env` is listed in `.gitignore` and is never uploaded):

```bash
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Then set at least these two values:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<db_user>:<db_password>@<your-cluster>.mongodb.net/techhub?retryWrites=true&w=majority
```

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `5000` | Port the server listens on |
| `MONGODB_URI` | **Yes** | `mongodb://127.0.0.1:27017/techhub` | MongoDB Atlas (or local) connection string |
| `SKIP_DB` | No | `false` | Development only: start without a database |
| `RESET_PAGE_URL` | No | local reset page | Base URL used in the password-reset link |
| `ARXIV_API_URL` | No | `https://export.arxiv.org/api/query` | arXiv endpoint |
| `ARXIV_TIMEOUT_MS` | No | `10000` | arXiv request timeout |
| `ARXIV_RETRIES` | No | `1` | Extra attempts after a network or 5xx error |
| `ARXIV_MIN_INTERVAL_MS` | No | `3000` | Minimum gap between arXiv requests |
| `ARXIV_CACHE_TTL_MS` | No | `600000` | arXiv response cache lifetime |
| `ARXIV_DEFAULT_CATEGORIES` | No | `cs.AI,cs.LG,cs.CL,cs.CV,cs.NE,stat.ML` | Categories used when none is requested |
| `OPENALEX_API_URL` | No | `https://api.openalex.org` | OpenAlex endpoint |
| `OPENALEX_API_KEY` | No | empty | Optional OpenAlex key |
| `OPENALEX_TIMEOUT_MS` | No | `10000` | OpenAlex request timeout |
| `OPENALEX_RETRIES` | No | `1` | Extra attempts after an error |
| `OPENALEX_MIN_INTERVAL_MS` | No | `1000` | Minimum gap between OpenAlex requests |
| `PAPER_SYNC_ENABLED` | No | `true` | Turn the periodic paper sync on or off |
| `PAPER_SYNC_INTERVAL_MS` | No | `21600000` (6 h) | How often papers are synced |
| `PAPER_SYNC_LIMIT` | No | `5` | Papers fetched per sync run |

### 4. Install, seed and run

```bash
npm install        # install dependencies
npm run seed       # fill the database with lists and demo users
npm run dev        # start the server with auto-reload
```

Open **http://localhost:5000/pages/index.html** in your browser.

Other commands:

```bash
npm start          # run without nodemon
npm test           # run the tests
```

### Demo accounts

`npm run seed` clears the `lists` and `users` collections and fills them again with realistic data, including demo members such as `nour@example.com` and `omar@example.com`. Every demo account uses the password **`password123`**.

---

## API Routes

Base URL: `http://localhost:5000`. All responses are JSON. Errors use clear status codes: **400** for missing data or a wrong id, **404** when something is not found, **409** for a duplicate email, and **401** for a wrong password. Unknown `/api/...` paths return a JSON 404.

### System

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/health` | Server status and database connection state |

### Lists (main collection)

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/lists` | Get all lists. Filter with `?category=Models`, `Papers`, `Books` or `Mixed` |
| GET | `/api/lists/:id` | Get one list by id |
| POST | `/api/lists` | Add a list. Required: `title`, `description`, `category` |
| PUT | `/api/lists/:id` | Edit a list |
| DELETE | `/api/lists/:id` | Delete a list |

### Users (second collection) and Authentication

Available under both `/api/users` and `/api/auth`.

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/users` | Get all members for the Community page. Optional `?search=` filters by username. Passwords are never returned |
| POST | `/api/users` | Create an account. Body: `username`, `email`, `password` (8+ characters), optional `bio` |
| POST | `/api/users/login` | Log in with `email` and `password` |
| POST | `/api/users/forgotpass` | Create a one-time reset token that is valid for 15 minutes |
| POST | `/api/users/resetpass` | Set a new password with `token` and `password`. Each token works only once |

### Research Papers

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/papers` | Search and list papers with pagination. Query: `q`, `category` (for example `cs.LG`, a comma-separated list, or `all`), `page`, `limit` (1 to 50), `sortBy` (`relevance`, `submittedDate`, `lastUpdatedDate`), `sortOrder` (`ascending`, `descending`) |
| GET | `/api/papers/:arxivId` | Get one paper by its arXiv id, for example `1706.03762` |

---

## Screenshots

Main page (Research Papers) in light and dark mode.

### Light mode

![Tech Hub light mode](docs/lightmode_web.jpeg)

### Dark mode

![Tech Hub dark mode](docs/darkmode_web.jpeg)
