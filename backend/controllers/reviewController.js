const mongoose = require("mongoose");
const Review = require("../models/Review");
const List = require("../models/List");

const TARGET_TYPES = {
  model: "Model",
  paper: "Paper",
  list: "List",
};

function normalizeTargetType(value) {
  if (typeof value !== "string") return null;

  return TARGET_TYPES[value.trim().toLowerCase()] || null;
}

function formatAuthor(author) {
  if (!author) return null;

  if (typeof author === "object") {
    const id = author._id ?? author.id;

    return {
      _id: id ? String(id) : null,
      id: id ? String(id) : null,
      username: author.username || null,
      avatar: author.avatar || null,
    };
  }

  return {
    _id: String(author),
    id: String(author),
    username: null,
    avatar: null,
  };
}

function formatReview(review) {
  const item =
    review && typeof review.toObject === "function"
      ? review.toObject()
      : review;

  if (!item) return null;

  const id = item._id ?? item.id;

  return {
    _id: id ? String(id) : null,
    id: id ? String(id) : null,
    targetType: item.targetType,
    targetId: item.targetId != null ? String(item.targetId) : "",
    rating: Number(item.rating) || 0,
    comment: typeof item.comment === "string" ? item.comment : "",
    author: formatAuthor(item.author),
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
  };
}

// GET /api/reviews?targetType=Model&targetId=...
// targetId is optional for listing all reviews of a content type.
exports.getReviews = async (req, res) => {
  try {
    const targetType = normalizeTargetType(req.query.targetType);

    if (!targetType) {
      return res.status(400).json({
        success: false,
        message: "targetType must be Model, Paper, or List.",
      });
    }

    const filter = { targetType };
    const { targetId } = req.query;

    if (targetId !== undefined) {
      if (typeof targetId !== "string" || !targetId.trim()) {
        return res.status(400).json({
          success: false,
          message: "targetId must be a non-empty string.",
        });
      }

      const trimmedTargetId = targetId.trim();

      if (targetType === "List") {
        if (!mongoose.isValidObjectId(trimmedTargetId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid list ID.",
          });
        }

        const list = await List.findById(trimmedTargetId);

        if (!list) {
          return res.status(404).json({
            success: false,
            message: "List not found.",
          });
        }

        filter.targetId = String(list._id ?? trimmedTargetId);
      } else {
        filter.targetId = trimmedTargetId;
      }
    }

    const reviews = await Review.find(filter)
      .populate("author", "username avatar")
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      data: reviews.map(formatReview).filter(Boolean),
    });
  } catch (error) {
    console.error("Get reviews error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get reviews.",
    });
  }
};

// POST /api/reviews
exports.createReview = async (req, res) => {
  try {
    const { targetType: rawTargetType, targetId, rating, comment } =
      req.body || {};

    const targetType = normalizeTargetType(rawTargetType);

    if (!targetType) {
      return res.status(400).json({
        success: false,
        message: "targetType must be Model, Paper, or List.",
      });
    }

    if (typeof targetId !== "string" || !targetId.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid targetId is required.",
      });
    }

    const trimmedTargetId = targetId.trim();

    if (comment !== undefined && comment !== null && typeof comment !== "string") {
      return res.status(400).json({
        success: false,
        message: "Comment must be a string.",
      });
    }

    const trimmedComment = typeof comment === "string" ? comment.trim() : "";

    if (trimmedComment.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Comment cannot be longer than 2000 characters.",
      });
    }

    // List comments reuse the Review collection with targetType "List".
    if (targetType === "List") {
      if (!mongoose.isValidObjectId(trimmedTargetId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid list ID.",
        });
      }

      if (
        rating !== undefined &&
        rating !== null &&
        rating !== "" &&
        Number(rating) !== 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Ratings are not supported for list comments.",
        });
      }

      if (!trimmedComment) {
        return res.status(400).json({
          success: false,
          message: "Please write a comment before submitting.",
        });
      }

      const list = await List.findById(trimmedTargetId);

      if (!list) {
        return res.status(404).json({
          success: false,
          message: "List not found.",
        });
      }

      const review = await Review.create({
        targetType: "List",
        targetId: String(list._id ?? trimmedTargetId),
        rating: 0,
        comment: trimmedComment,
        author: req.user._id,
      });

      await review.populate("author", "username avatar");

      return res.status(201).json({
        success: true,
        message: "Comment posted successfully.",
        data: formatReview(review),
      });
    }

    const numericRating =
      rating === undefined || rating === null || rating === ""
        ? 0
        : Number(rating);

    if (!Number.isFinite(numericRating) || numericRating < 0 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be a number between 0 and 5.",
      });
    }

    if (numericRating === 0 && !trimmedComment) {
      return res.status(400).json({
        success: false,
        message: "Please add a rating or a comment.",
      });
    }

    const review = await Review.create({
      targetType,
      targetId: trimmedTargetId,
      rating: numericRating,
      comment: trimmedComment,
      author: req.user._id,
    });

    await review.populate("author", "username avatar");

    res.status(201).json({
      success: true,
      message: "Review submitted successfully.",
      data: formatReview(review),
    });
  } catch (error) {
    console.error("Create review error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to submit review.",
    });
  }
};

// DELETE /api/reviews/:id
exports.deleteReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }

    const authorId =
      review.author && review.author._id
        ? review.author._id
        : review.author;

    if (!authorId || String(authorId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own reviews and comments.",
      });
    }

    await review.deleteOne();

    res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
    });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }

    console.error("Delete review error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete review.",
    });
  }
};
