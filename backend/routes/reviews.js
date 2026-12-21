const express = require("express");

const reviewController = require("../controllers/reviewController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Public: read reviews/comments for Models and Papers
router.get("/", reviewController.getReviews);

// Authenticated: create and delete reviews/comments
router.post("/", authMiddleware, reviewController.createReview);
router.delete("/:id", authMiddleware, reviewController.deleteReview);

module.exports = router;
