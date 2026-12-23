/**
 * Tech Hub — single Express server for the whole team.
 *
 * Every member's routes are defined below, in one clearly marked block per member.
 * Route logic lives in controllers/ (+ services/ for external APIs),
 * models in models/.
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

const {
  notFoundHandler,
  errorHandler,
} = require('./middleware/errorHandler');

const app = express();

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (no Origin header) such as curl/server-to-server.
    if (!origin) return callback(null, true);

    const configuredOrigins = config.corsOrigins;
    const isLocalhostOrigin =
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

    if (configuredOrigins.length > 0) {
      if (configuredOrigins.includes(origin) || (config.env !== 'production' && isLocalhostOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    }

    // No CORS_ORIGIN configured: keep local development easy; restrict in production.
    if (config.env !== 'production' || isLocalhostOrigin) {
      return callback(null, true);
    }

    return callback(null, false);
  },
};

app.use(cors(corsOptions));
app.use(express.json());

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    database:
      ['disconnected', 'connected', 'connecting', 'disconnecting'][
        mongoose.connection.readyState
      ] || 'unknown',
  });
});

// Controllers
const papersController = require('./controllers/papersController');
const modelsController = require('./controllers/modelsController');
const listsController = require('./controllers/listsController');
const profileListsController = require('./controllers/profileListsController');
const profileController = require('./controllers/profileController');
const avatarUpload = require('./middleware/avatarUpload');

// Authentication middleware
const authMiddleware = require('./middleware/authMiddleware');

// ---------------------------------------------------------------------------
// Reviews and Comments (AI Models + Research Papers)
// ---------------------------------------------------------------------------

const reviewsRouter = require('./routes/reviews');

app.use('/api/reviews', reviewsRouter);

// ---------------------------------------------------------------------------
// Member 1 — Research Papers (arXiv)
// ---------------------------------------------------------------------------

app.get('/api/papers', papersController.getPapers);

app.get('/api/papers/*', papersController.getPaperById);

// ---------------------------------------------------------------------------
// Member 2 — AI Models (Hugging Face API)
// ---------------------------------------------------------------------------

app.get('/api/models/details', modelsController.getModelById);

app.get('/api/models', modelsController.getModels);

// ---------------------------------------------------------------------------
// Member 3 — Lists collection (CRUD)
// ---------------------------------------------------------------------------

app.get('/api/lists', listsController.getLists);

app.get('/api/lists/:id', listsController.getListById);

app.post('/api/lists', listsController.createList);

app.put('/api/lists/:id', listsController.updateList);

app.delete('/api/lists/:id', listsController.deleteList);

// ---------------------------------------------------------------------------
// Member 5 — Accounts and Authentication
// ---------------------------------------------------------------------------

const accountsRouter = require('./routes/auth');

app.use('/api/users', accountsRouter);
app.use('/api/auth', accountsRouter);

// ---------------------------------------------------------------------------
// Member 7 — Profile
// All profile routes require authentication.
// authMiddleware identifies the signed-in user and sets req.user.
// ---------------------------------------------------------------------------
// Get another user's public profile (no authentication required)
app.get('/api/users/:id', profileController.getUserProfileById);

app.use('/api/profile', authMiddleware);

// Get the signed-in user's profile
app.get('/api/profile', profileController.getMyProfile);

// Update the signed-in user's profile
app.put('/api/profile', profileController.updateMyProfile);

// Update the signed-in user's profile picture (Cloudinary upload)
app.put('/api/profile/avatar', avatarUpload, profileController.updateMyAvatar);

// Get the signed-in user's lists
app.get('/api/profile/lists', profileListsController.getMyLists);

// Get one of the signed-in user's lists
app.get('/api/profile/lists/:id', profileListsController.getMyListById);

// Create a list for the signed-in user
app.post('/api/profile/lists', profileListsController.createMyList);

// Update one of the signed-in user's lists
app.put('/api/profile/lists/:id', profileListsController.updateMyList);

// Delete one of the signed-in user's lists
app.delete('/api/profile/lists/:id', profileListsController.deleteMyList);

// Get the signed-in user's saved items
app.get(
  '/api/profile/saved-items',
  profileController.getMySavedItems
);

// Save an item to the signed-in user's profile
app.post(
  '/api/profile/saved-items',
  profileController.addSavedItem
);

// Remove an item from the signed-in user's profile
app.delete(
  '/api/profile/saved-items',
  profileController.removeSavedItem
);

// ---------------------------------------------------------------------------
// Frontend static files
// ---------------------------------------------------------------------------

app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Unknown /api/... paths -> JSON 404
app.use('/api', notFoundHandler);

// Error handler
app.use(errorHandler);

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

async function start() {
  if (config.skipDb) {
    console.warn(
      '[db] SKIP_DB=true — starting WITHOUT MongoDB. Only database-free endpoints will work.'
    );
  } else {
    try {
      await connectDB();

      await Paper.createIndexes();

      console.log('[db] Paper indexes are ready');

      startPaperSyncScheduler();
    } catch (err) {
      console.error(`[db] Could not connect to MongoDB: ${err.message}`);

      console.error(
        '[db] Start MongoDB, or set SKIP_DB=true in .env to run without it (papers only).'
      );

      process.exit(1);
    }
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`[server] Tech Hub running on port ${config.port}`);
  });
}

if (require.main === module) start();

module.exports = app;
