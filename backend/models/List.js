const mongoose = require("mongoose");

const listSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      enum: ["Models", "Papers", "Books", "Mixed"],
    },
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "private",
    },

    items: [
      {
        name: {
          type: String,
          required: true,
        },

        type: {
          type: String,
          required: true,
        },

        link: {
          type: String,
          required: true,
        },
      },
    ],

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("List", listSchema);
