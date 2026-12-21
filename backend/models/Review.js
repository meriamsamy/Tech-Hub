const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    targetType: {
      type: String,
      enum: ["Model", "Paper", "List"],
      required: true,
    },

    targetId: {
      type: String,
      required: true,
      trim: true,
    },

    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },

    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ targetType: 1, targetId: 1, createdAt: 1 });

module.exports = mongoose.model("Review", reviewSchema);
