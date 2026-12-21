const mongoose = require("mongoose");
const Follow = require("../models/Follow");
const User = require("../models/User");

const PUBLIC_USER_FIELDS = "username bio avatar role createdAt";

function isValidId(id) {
  return mongoose.isValidObjectId(id);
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

    const follows = await Follow.find({ following: user._id })
      .sort({ createdAt: -1 })
      .populate("follower", PUBLIC_USER_FIELDS);

    const followers = follows
      .map((f) => f.follower)
      .filter(Boolean)
      .map((u) => ({
        id: u._id,
        username: u.username,
        bio: u.bio,
        role: u.role,
        avatar: u.avatar,
        createdAt: u.createdAt,
      }));

    return res.status(200).json({
      success: true,
      data: followers,
      count: followers.length,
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

    const follows = await Follow.find({ follower: user._id })
      .sort({ createdAt: -1 })
      .populate("following", PUBLIC_USER_FIELDS);

    const following = follows
      .map((f) => f.following)
      .filter(Boolean)
      .map((u) => ({
        id: u._id,
        username: u.username,
        bio: u.bio,
        role: u.role,
        avatar: u.avatar,
        createdAt: u.createdAt,
      }));

    return res.status(200).json({
      success: true,
      data: following,
      count: following.length,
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
