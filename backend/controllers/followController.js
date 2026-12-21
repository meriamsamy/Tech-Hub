const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Follow = require("../models/Follow");
const User = require("../models/User");

const PUBLIC_USER_FIELDS = "username bio avatar role createdAt";
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

function getOptionalUserId(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded?.userId ? String(decoded.userId) : null;
  } catch (_) {
    return null;
  }
}

function parsePagination(req) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit, 10) || DEFAULT_LIMIT));
  return { page, limit, skip: (page - 1) * limit };
}

async function getTargetUser(id) {
  if (!isValidId(id)) return { error: "Invalid user ID", status: 400 };
  const user = await User.findById(id).select("_id");
  if (!user) return { error: "User not found", status: 404 };
  return { user };
}

exports.followUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const currentUserId = String(req.user._id);

    if (!isValidId(targetId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    if (currentUserId === String(targetId)) {
      return res.status(400).json({ success: false, message: "You cannot follow yourself" });
    }

    const target = await User.findById(targetId).select("_id");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    try {
      await Follow.create({ follower: req.user._id, following: target._id });
    } catch (err) {
      // Duplicate follow (unique index) -> treat as already following.
      if (err.code !== 11000) throw err;
    }

    const [followersCount, followingCount, isFollowing] = await Promise.all([
      Follow.countDocuments({ following: target._id }),
      Follow.countDocuments({ follower: req.user._id }),
      Follow.exists({ follower: req.user._id, following: target._id }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        isFollowing: Boolean(isFollowing),
        followersCount,
        followingCount,
      },
    });
  } catch (error) {
    console.error("Follow user error:", error);
    return res.status(500).json({ success: false, message: "Failed to follow user" });
  }
};

exports.unfollowUser = async (req, res) => {
  try {
    const targetId = req.params.id;
    const currentUserId = String(req.user._id);

    if (!isValidId(targetId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    if (currentUserId === String(targetId)) {
      return res.status(400).json({ success: false, message: "You cannot unfollow yourself" });
    }

    const target = await User.findById(targetId).select("_id");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    await Follow.deleteOne({ follower: req.user._id, following: target._id });

    const [followersCount, followingCount, isFollowing] = await Promise.all([
      Follow.countDocuments({ following: target._id }),
      Follow.countDocuments({ follower: req.user._id }),
      Follow.exists({ follower: req.user._id, following: target._id }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        isFollowing: Boolean(isFollowing),
        followersCount,
        followingCount,
      },
    });
  } catch (error) {
    console.error("Unfollow user error:", error);
    return res.status(500).json({ success: false, message: "Failed to unfollow user" });
  }
};

exports.getFollowers = async (req, res) => {
  try {
    const targetId = req.params.id;
    const { error, status, user } = await getTargetUser(targetId);
    if (error) return res.status(status).json({ success: false, message: error });

    const { page, limit, skip } = parsePagination(req);
    const currentUserId = getOptionalUserId(req);

    const [follows, total] = await Promise.all([
      Follow.find({ following: user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("follower", PUBLIC_USER_FIELDS),
      Follow.countDocuments({ following: user._id }),
    ]);

    const users = follows.map((f) => f.follower).filter(Boolean);
    const ids = users.map((u) => u._id);

    let myFollowingSet = new Set();
    if (currentUserId && ids.length) {
      const mine = await Follow.find({ follower: currentUserId, following: { $in: ids } }).select("following");
      myFollowingSet = new Set(mine.map((f) => String(f.following)));
    }

    const followers = users.map((u) => ({
      id: u._id,
      username: u.username,
      bio: u.bio,
      role: u.role,
      avatar: u.avatar,
      createdAt: u.createdAt,
      isFollowing: currentUserId ? myFollowingSet.has(String(u._id)) : false,
      isSelf: currentUserId ? String(u._id) === currentUserId : false,
    }));

    return res.status(200).json({
      success: true,
      data: followers,
      count: total,
      page,
      limit,
      hasMore: skip + followers.length < total,
    });
  } catch (error) {
    console.error("Get followers error:", error);
    return res.status(500).json({ success: false, message: "Failed to get followers" });
  }
};

exports.getFollowing = async (req, res) => {
  try {
    const targetId = req.params.id;
    const { error, status, user } = await getTargetUser(targetId);
    if (error) return res.status(status).json({ success: false, message: error });

    const { page, limit, skip } = parsePagination(req);
    const currentUserId = getOptionalUserId(req);

    const [follows, total] = await Promise.all([
      Follow.find({ follower: user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("following", PUBLIC_USER_FIELDS),
      Follow.countDocuments({ follower: user._id }),
    ]);

    const users = follows.map((f) => f.following).filter(Boolean);
    const ids = users.map((u) => u._id);

    let myFollowingSet = new Set();
    if (currentUserId && ids.length) {
      const mine = await Follow.find({ follower: currentUserId, following: { $in: ids } }).select("following");
      myFollowingSet = new Set(mine.map((f) => String(f.following)));
    }

    const following = users.map((u) => ({
      id: u._id,
      username: u.username,
      bio: u.bio,
      role: u.role,
      avatar: u.avatar,
      createdAt: u.createdAt,
      isFollowing: currentUserId ? myFollowingSet.has(String(u._id)) : false,
      isSelf: currentUserId ? String(u._id) === currentUserId : false,
    }));

    return res.status(200).json({
      success: true,
      data: following,
      count: total,
      page,
      limit,
      hasMore: skip + following.length < total,
    });
  } catch (error) {
    console.error("Get following error:", error);
    return res.status(500).json({ success: false, message: "Failed to get following list" });
  }
};

exports.getFollowStatus = async (req, res) => {
  try {
    const targetId = req.params.id;
    const currentUserId = String(req.user._id);

    if (!isValidId(targetId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const target = await User.findById(targetId).select("_id");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const [isFollowing, followersCount, followingCount] = await Promise.all([
      Follow.exists({ follower: req.user._id, following: target._id }),
      Follow.countDocuments({ following: target._id }),
      Follow.countDocuments({ follower: target._id }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        isFollowing: Boolean(isFollowing),
        isSelf: currentUserId === String(target._id),
        followersCount,
        followingCount,
      },
    });
  } catch (error) {
    console.error("Get follow status error:", error);
    return res.status(500).json({ success: false, message: "Failed to get follow status" });
  }
};

// Helper for enriching user/profile responses with follow counts.
exports.getFollowCounts = async (userId) => {
  const [followersCount, followingCount] = await Promise.all([
    Follow.countDocuments({ following: userId }),
    Follow.countDocuments({ follower: userId }),
  ]);
  return { followersCount, followingCount };
};
