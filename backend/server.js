/**
 * Tech Hub — single Express server for the whole team.
 *
 * Every member's routes are defined below, in one clearly marked block per member (spec: routes live in server.js). Route logic lives
 * in controllers/ (+ services/ for external APIs), models in models/.
 * Members whose line says "PLACEHOLDER" still answer 501 Not Implemented.
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const config = require('./config');
const { connectDB } = require('./config/db');
const Paper = require('./models/Paper');
const {
  startPaperSyncScheduler,
} = require('./services/papers/paperSyncScheduler');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    database: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown',
  });
});

// Controllers (logic lives in controllers/, services/, validators/, models/)
const papersController = require('./controllers/papersController');
// const modelsController = require('./controllers/modelsController');             // Member 2
const listsController = require('./controllers/listsController');
// const accountsController = require('./controllers/accountsController');         // Member 5
// const authController = require('./controllers/authController');                 // Member 5
// const landingController = require('./controllers/landingController');          // Member 6
// const profileListsController = require('./controllers/profileListsController'); // Member 7

// Temporary handler for routes that are not built yet: answers 501 for ANY method/sub-path
// under the prefix. Each owner REPLACES their stub line with real app.get/post/put/delete routes.
const notImplemented = (message) => (req, res) =>
  res.status(501).json({ success: false, error: { status: 501, code: 'NOT_IMPLEMENTED', message } });

// ===== Member 1 — Research Papers (arXiv) — IMPLEMENTED ====================
app.get('/api/papers', papersController.getPapers);
// `*` (not `:id`) so old-style ids that contain a slash also work: /api/papers/hep-th/9901001
app.get('/api/papers/*', papersController.getPaperById);

// ===== Member 2 — AI Models (Hugging Face API) — PLACEHOLDER ===============
// Suggested: GET /api/models (search / limit / pagination), GET /api/models/:id
app.use('/api/models', notImplemented('Member 2: AI Models (Hugging Face API) is not implemented yet.'));

// ===== Member 3 — Lists collection, main collection (CRUD) — PLACEHOLDER ==
// Spec: GET /api/lists (+ at least one filter, e.g. ?category=), GET /api/lists/:id,
//       POST /api/lists, PUT /api/lists/:id, DELETE /api/lists/:id.
// 400 for missing data or a wrong id, 404 if not found (throw ApiError, see utils/ApiError.js).
app.get(
 '/api/lists',
 listsController.getLists
);

app.get(
 '/api/lists/:id',
 listsController.getListById
);

app.post(
 '/api/lists',
 listsController.createList
);

app.put(
 '/api/lists/:id',
 listsController.updateList
);

app.delete(
 '/api/lists/:id',
 listsController.deleteList
);
// ===== Member 5 — Accounts collection (second collection) — PLACEHOLDER ===
// Spec: GET all (Community Users page) + POST create. Never return password hashes.
app.use('/api/accounts', notImplemented('Member 5: Accounts collection (second collection) is not implemented yet.'));
// Member 5 — Authentication. Suggested: POST /api/auth/signup, POST /api/auth/login
app.use('/api/auth', notImplemented('Member 5: Authentication (sign-up / login) is not implemented yet.'));

// ===== Member 6 — Landing page data — PLACEHOLDER (optional) ===============
// The landing page may simply call GET /api/lists; delete this line if no endpoint of its own is needed.
app.use('/api/landing', notImplemented('Member 6: Landing Page data is not implemented yet.'));

// ===== Member 7 — Profile: manage lists (create, edit, delete) — PLACEHOLDER (optional) ===
// Mostly reuses /api/lists; use this prefix only if the Profile page needs its own endpoints.
app.use('/api/profile/lists', notImplemented('Member 7: Profile — manage lists (create, edit, delete) is not implemented yet.'));

// Members 4 (Community Listing/Details) and 5 (Community Users) mainly work in the
// frontend and consume /api/lists and /api/accounts.

// Unknown /api/... paths -> JSON 404
app.use('/api', notFoundHandler);

//---------------------------------------------------------------------
// login signup pages

app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/api/users", require("./routes/auth"));

// ---------------------------------------------------------------------------
// Frontend (static files) — open http://localhost:<PORT>/ after `npm run dev`
// ---------------------------------------------------------------------------
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use(errorHandler);

// ---------------------------------------------------------------------------
async function start() {
  if (config.skipDb) {
    console.warn('[db] SKIP_DB=true — starting WITHOUT MongoDB. Only database-free endpoints will work.');
  } else {
    try {
      await connectDB();
      await Paper.createIndexes();
      console.log('[db] Paper indexes are ready');
      startPaperSyncScheduler();
    } catch (err) {
      console.error(`[db] Could not connect to MongoDB at ${config.mongoUri}: ${err.message}`);
      console.error('[db] Start MongoDB, or set SKIP_DB=true in .env to run without it (papers only).');
      process.exit(1);
    }
  }

  app.listen(config.port, () => {
    console.log(`[server] Tech Hub running at http://localhost:${config.port}`);
  });
}

if (require.main === module) start();

module.exports = app; // exported for tests
