const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    bio: { type: String, default: "", maxlength: 200 },
    avatar: { type: String, default: "/Tech-Hub-main/assets/img/coolglassesedited.png" },
    role: { type: String, enum: ["member", "admin"], default: "member" },
    resetToken: String,          // hashed one-time token for "forgot password"
    resetTokenExpires: Date,     // token stops working after this time
  },
  { timestamps: true }           // adds createdAt / updatedAt automatically
);

module.exports = mongoose.model("User", userSchema);