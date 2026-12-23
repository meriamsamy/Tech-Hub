const mongoose = require("mongoose");

const savedItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ["Paper", "Model", "List"],
      required: true,
    },
    externalId: {
      type: String,
      required: true,
      trim: true,
    },
    source: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    bio: { type: String, default: "", maxlength: 200 },
    avatar: { type: String, default: "/assets/img/coolglassesedited.jpeg" },
    avatarPublicId: { type: String, default: "" },
    role: { type: String, enum: ["member", "admin"], default: "member" },
    resetToken: String,
    resetTokenExpires: Date,

    // User's saved papers, AI models, and community lists
    savedItems: {
      type: [savedItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);