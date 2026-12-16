const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const User = require("../models/User");

const router = express.Router();

const public_fields = "username bio avatar role createdAt";

const RESET_PAGE_URL = process.env.RESET_PAGE_URL || "http://localhost:3000/Tech-Hub-main/pages/resetpass.html";
 
// we only store the hash of the reset token, so a leaked database doesn't leak working links
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// get all users
router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (typeof req.query.search === "string" && req.query.search) {
      const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.username = new RegExp(safe, "i");
    }
    const users = await User.find(filter).select(public_fields).sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// create user (signup)
router.post("/", async (req, res) => {
  try {
    const { username, email, password, bio } = req.body || {};
    if (typeof username !== "string" || !username.trim() ||
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || password.length < 8)
      return res.status(400).json({ error: "Username, email and a password of 8+ characters are required" });
 
    if (await User.findOne({ email: email.trim().toLowerCase() }))
      return res.status(409).json({ error: "An account with this email already exists" });
 
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed, bio });
    res.status(201).json({ username: user.username, email: user.email });
  } catch (err) {
    if (err.code === 11000)
      return res.status(409).json({ error: "An account with this email already exists" });
    if (err.name === "ValidationError")
      return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password)
      return res.status(400).json({ error: "Email and password are required" });
 
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user)
      return res.status(404).json({ error: "No account exists with this email" });
 
    if (!(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ error: "Incorrect password" });
 
    res.json({ username: user.username, email: user.email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// forgot password: make a one-time token and send the reset link
router.post("/forgotpass", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (typeof email !== "string" || !email.trim())
      return res.status(400).json({ error: "Email is required" });
 
    const token = crypto.randomBytes(32).toString("hex");
    const user = await User.findOneAndUpdate(
      { email: email.trim().toLowerCase() },
      { resetToken: hashToken(token), resetTokenExpires: new Date(Date.now() + 15 * 60 * 1000) }
    );
    if (!user)
      return res.status(404).json({ error: "No account exists with this email" });
 
    console.log(`\nPassword reset link for ${user.email} (valid 15 min):\n${RESET_PAGE_URL}?token=${token}\n`);
 
    res.json({ message: "Reset link created" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// reset password using the token from the link
router.post("/resetpass", async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== "string" || !token)
      return res.status(400).json({ error: "Reset link is invalid or has expired" });
    if (typeof password !== "string" || password.length < 8)
      return res.status(400).json({ error: "Password must be at least 8 characters" });
 
    const hashed = await bcrypt.hash(password, 10);
    // find + update in one step, and delete the token so the link only works once
    const user = await User.findOneAndUpdate(
      { resetToken: hashToken(token), resetTokenExpires: { $gt: new Date() } },
      { $set: { password: hashed }, $unset: { resetToken: "", resetTokenExpires: "" } }
    );
    if (!user)
      return res.status(400).json({ error: "Reset link is invalid or has expired" });
 
    res.json({ message: "Password updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;

