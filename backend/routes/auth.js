const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Follow = require("../models/Follow");
const authMiddleware = require("../middleware/authMiddleware");
const followController = require("../controllers/followController");

const router = express.Router();

const public_fields = "username bio avatar role createdAt";

const {
    getUserProfileById
} = require("../controllers/profileController");

const RESET_PAGE_URL =
  process.env.RESET_PAGE_URL ||
  "http://localhost:3000/Tech-Hub-main/pages/resetpass.html";

// Hash reset tokens before storing them
const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// Generate JWT token for authenticated users
const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment variables");
  }

  return jwt.sign(
    { userId: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Format user data returned to the frontend
const formatUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  bio: user.bio,
  avatar: user.avatar,
});

// Get all users
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (typeof req.query.search === "string" && req.query.search) {
      const safe = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.username = new RegExp(safe, "i");
    }

    const users = await User.find(filter)
      .select(public_fields)
      .sort({ createdAt: -1 });

    // Optionally enrich with follow status/counts for the signed-in viewer.
    let currentUserId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        currentUserId = String(decoded.userId);
      } catch (_) {
        // Ignore invalid token; respond as guest.
      }
    }

    const userIds = users.map((u) => u._id);

    const [followerCounts, followingCounts, myFollows] = await Promise.all([
      Follow.aggregate([
        { $match: { following: { $in: userIds } } },
        { $group: { _id: "$following", count: { $sum: 1 } } },
      ]),
      Follow.aggregate([
        { $match: { follower: { $in: userIds } } },
        { $group: { _id: "$follower", count: { $sum: 1 } } },
      ]),
      currentUserId
        ? Follow.find({ follower: currentUserId, following: { $in: userIds } }).select("following")
        : Promise.resolve([]),
    ]);

    const followersMap = new Map(followerCounts.map((x) => [String(x._id), x.count]));
    const followingMap = new Map(followingCounts.map((x) => [String(x._id), x.count]));
    const myFollowingSet = new Set(myFollows.map((f) => String(f.following)));

    const data = users.map((u) => ({
      _id: u._id,
      username: u.username,
      bio: u.bio,
      avatar: u.avatar,
      role: u.role,
      createdAt: u.createdAt,
      followersCount: followersMap.get(String(u._id)) || 0,
      followingCount: followingMap.get(String(u._id)) || 0,
      isFollowing: currentUserId ? myFollowingSet.has(String(u._id)) : false,
      isSelf: currentUserId ? String(u._id) === currentUserId : false,
    }));

    res.json(data);
  } catch (err) {
    console.error("Get users error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Create user (Signup)
router.post("/", async (req, res) => {
  try {
    const { username, email, password, bio } = req.body || {};

    // Validate input
    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length < 8
    ) {
      return res.status(400).json({
        error: "Username, email and a password of 8+ characters are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if email already exists
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({
        error: "An account with this email already exists",
      });
    }

    // Hash password
    const hashed = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      username: username.trim(),
      email: normalizedEmail,
      password: hashed,
      bio,
    });

    // Generate token immediately after signup
    const token = generateToken(user);

    // Return token and user data
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: formatUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        error: "An account with this email already exists",
      });
    }

    if (err.name === "ValidationError") {
      return res.status(400).json({ error: err.message });
    }

    console.error("Signup error:", err);

    res.status(500).json({ error: "Server error" });
  }
});

// Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        error: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        error: "No account exists with this email",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        error: "Incorrect password",
      });
    }

    // Generate JWT token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: formatUser(user),
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Forgot password
router.post("/forgotpass", async (req, res) => {
  try {
    const { email } = req.body || {};

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ error: "Email is required" });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const user = await User.findOneAndUpdate(
      { email: email.trim().toLowerCase() },
      {
        resetToken: hashToken(token),
        resetTokenExpires: new Date(Date.now() + 15 * 60 * 1000),
      }
    );

    if (!user) {
      return res.status(404).json({
        error: "No account exists with this email",
      });
    }

    console.log(
      `\nPassword reset link for ${user.email} (valid 15 min):\n${RESET_PAGE_URL}?token=${token}\n`
    );

    res.json({ message: "Reset link created" });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Reset password
router.post("/resetpass", async (req, res) => {
  try {
    const { token, password } = req.body || {};

    if (typeof token !== "string" || !token) {
      return res.status(400).json({
        error: "Reset link is invalid or has expired",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters",
      });
    }

    const hashed = await bcrypt.hash(password, 10);

    const user = await User.findOneAndUpdate(
      {
        resetToken: hashToken(token),
        resetTokenExpires: { $gt: new Date() },
      },
      {
        $set: { password: hashed },
        $unset: { resetToken: "", resetTokenExpires: "" },
      }
    );

    if (!user) {
      return res.status(400).json({
        error: "Reset link is invalid or has expired",
      });
    }

    res.json({ message: "Password updated" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Server error" });
  }
});
// Follow system
router.post("/:id/follow", authMiddleware, followController.followUser);
router.delete("/:id/follow", authMiddleware, followController.unfollowUser);
router.get("/:id/followers", followController.getFollowers);
router.get("/:id/following", followController.getFollowing);
router.get("/:id/follow-status", authMiddleware, followController.getFollowStatus);

router.get("/:id", getUserProfileById);
module.exports = router;