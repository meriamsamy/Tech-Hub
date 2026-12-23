const mongoose = require("mongoose");
const User = require("../models/User");
const List = require("../models/List");
const Follow = require("../models/Follow");
const { cloudinary, ensureCloudinaryConfigured } = require("../config/cloudinary");

const SAVED_ITEM_TYPES = ["Paper", "Model", "List"];
const LIST_SOURCE = "Community";

function toPlainSavedItem(item) {
  if (!item) return item;
  return typeof item.toObject === "function" ? item.toObject() : item;
}

// Lists live in MongoDB, so enrich saved list snapshots with their current
// title, description, category, and item count. Existing Paper/Model saved
// items are returned untouched.
async function enrichSavedItemsWithLists(savedItems) {
  const items = (Array.isArray(savedItems) ? savedItems : []).map(
    toPlainSavedItem
  );

  const listIds = [
    ...new Set(
      items
        .filter((item) => item.itemType === "List")
        .map((item) => String(item.externalId || ""))
        .filter((id) => mongoose.isValidObjectId(id))
    ),
  ];

  const listsById = new Map();

  if (listIds.length) {
    const lists = await List.find({ _id: { $in: listIds } });

    (lists || []).forEach((list) => {
      if (list && list._id) {
        listsById.set(String(list._id), list);
      }
    });
  }

  return items.map((item) => {
    if (item.itemType !== "List") return item;

    const list = listsById.get(String(item.externalId));
    const listId = String(item.externalId || "");

    if (!list) {
      return {
        ...item,
        description: "This list is no longer available.",
        category: "",
        itemCount: 0,
        unavailable: true,
      };
    }

    return {
      ...item,
      title: list.title,
      description: list.description,
      category: list.category,
      itemCount: Array.isArray(list.items) ? list.items.length : 0,
      visibility: list.visibility,
      url: `/pages/list-details.html?id=${encodeURIComponent(listId)}`,
    };
  });
}

// GET current user's profile
exports.getMyProfile = async (req, res) => {
  try {
    const [followersCount, followingCount] = await Promise.all([
      Follow.countDocuments({ following: req.user._id }),
      Follow.countDocuments({ follower: req.user._id }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        role: req.user.role,
        bio: req.user.bio,
        avatar: req.user.avatar,
        followersCount,
        followingCount,
      },
    });
  } catch (error) {
    console.error("Get profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get profile",
    });
  }
};

// UPDATE current user's profile
exports.updateMyProfile = async (req, res) => {
  try {
    const { username, bio } = req.body;
    const updates = {};

    if (username !== undefined) {
      if (!username.trim()) {
        return res.status(400).json({
          success: false,
          message: "Username cannot be empty",
        });
      }

      updates.username = username.trim();
    }

    if (bio !== undefined) {
      updates.bio = bio.trim();
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      data: {
        id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        bio: updatedUser.bio,
        avatar: updatedUser.avatar,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update profile",
    });
  }
};
function uploadAvatarBufferToCloudinary(buffer, userId) {
  return new Promise((resolve, reject) => {
    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "techhub/avatars",
        resource_type: "image",
        public_id: `user_${String(userId)}_${uniqueSuffix}`,
        overwrite: false,
        invalidate: true,
        transformation: [{ width: 512, height: 512, crop: "fill", gravity: "face" }],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

async function deleteCloudinaryImage(publicId) {
  if (typeof publicId !== "string" || !publicId.trim()) return;
  try {
    await cloudinary.uploader.destroy(publicId.trim(), { resource_type: "image" });
  } catch (err) {
    // Log only safe metadata; never log secrets.
    console.error("Cloudinary old avatar cleanup failed:", err && err.message ? err.message : "unknown error");
  }
}

// UPDATE current user's profile avatar (Cloudinary)
exports.updateMyAvatar = async (req, res) => {
  let uploadedPublicId = "";

  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please select an image file to upload.",
      });
    }

    ensureCloudinaryConfigured();

    const currentUser = await User.findById(req.user._id).select("avatar avatarPublicId");
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const previousPublicId = currentUser.avatarPublicId || "";
    const previousAvatar = currentUser.avatar || "";

    const uploadResult = await uploadAvatarBufferToCloudinary(req.file.buffer, req.user._id);
    uploadedPublicId = uploadResult && uploadResult.public_id ? uploadResult.public_id : "";
    const secureUrl = uploadResult && uploadResult.secure_url ? uploadResult.secure_url : "";

    if (!uploadedPublicId || !secureUrl) {
      if (uploadedPublicId) {
        await deleteCloudinaryImage(uploadedPublicId);
      }
      return res.status(502).json({
        success: false,
        message: "Image upload failed. Please try again.",
      });
    }

    let updatedUser;
    try {
      updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        {
          $set: {
            avatar: secureUrl,
            avatarPublicId: uploadedPublicId,
          },
        },
        { new: true, runValidators: true }
      ).select("-password");
    } catch (dbError) {
      // DB update failed after upload; clean up newly uploaded image when possible.
      await deleteCloudinaryImage(uploadedPublicId);
      throw dbError;
    }

    if (!updatedUser) {
      await deleteCloudinaryImage(uploadedPublicId);
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Delete previous Cloudinary image only after DB update succeeds.
    if (previousPublicId && previousPublicId !== uploadedPublicId) {
      await deleteCloudinaryImage(previousPublicId);
    } else if (!previousPublicId && previousAvatar && previousAvatar.includes("res.cloudinary.com")) {
      // Legacy case: Cloudinary URL exists but no stored public ID. Safe no-op.
    }

    res.status(200).json({
      success: true,
      message: "Profile picture updated successfully.",
      data: {
        id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        bio: updatedUser.bio,
        avatar: updatedUser.avatar,
        avatarPublicId: updatedUser.avatarPublicId || "",
      },
    });
  } catch (error) {
    if (error && error.code === "CLOUDINARY_CONFIG_MISSING") {
      return res.status(500).json({
        success: false,
        message: "Image upload is not configured on the server.",
      });
    }

    if (uploadedPublicId) {
      // Best-effort cleanup for unexpected failures after upload.
      await deleteCloudinaryImage(uploadedPublicId);
    }

    console.error("Update avatar error:", error && error.message ? error.message : error);

    res.status(502).json({
      success: false,
      message: "Failed to upload profile picture. Please try again.",
    });
  }
};

// GET current user's saved items
exports.getMySavedItems = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("savedItems");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let items = await enrichSavedItemsWithLists(user.savedItems);
    const { itemType, externalId } = req.query || {};

    if (itemType !== undefined) {
      if (typeof itemType !== "string" || !SAVED_ITEM_TYPES.includes(itemType)) {
        return res.status(400).json({
          success: false,
          message: "itemType must be Paper, Model, or List.",
        });
      }

      items = items.filter((item) => item.itemType === itemType);
    }

    if (externalId !== undefined) {
      if (typeof externalId !== "string" || !externalId.trim()) {
        return res.status(400).json({
          success: false,
          message: "externalId must be a non-empty string.",
        });
      }

      const trimmedExternalId = externalId.trim();

      if (
        itemType === "List" &&
        !mongoose.isValidObjectId(trimmedExternalId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid list ID.",
        });
      }

      items = items.filter(
        (item) => String(item.externalId) === trimmedExternalId
      );
    }

    res.status(200).json({
      success: true,
      data: items,
    });
  } catch (error) {
    console.error("Get saved items error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get saved items",
    });
  }
};
// ADD an item to current user's saved items
exports.addSavedItem = async (req, res) => {
  try {
    const { itemType, externalId, source, title, url } = req.body || {};

    if (
      typeof itemType !== "string" ||
      !SAVED_ITEM_TYPES.includes(itemType)
    ) {
      return res.status(400).json({
        success: false,
        message: "itemType must be Paper, Model, or List",
      });
    }

    let item;

    if (itemType === "List") {
      if (
        typeof externalId !== "string" ||
        !externalId.trim() ||
        !mongoose.isValidObjectId(externalId.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid list ID is required",
        });
      }

      const list = await List.findById(externalId.trim());

      if (!list) {
        return res.status(404).json({
          success: false,
          message: "List not found",
        });
      }

      if (list.visibility !== "public") {
        return res.status(403).json({
          success: false,
          message: "Only public community lists can be added to favorites",
        });
      }

      const listId = String(list._id || externalId.trim());

      // Derive list metadata on the server; do not trust client-provided titles
      // or URLs when saving a community list.
      item = {
        itemType: "List",
        externalId: listId,
        source: LIST_SOURCE,
        title: list.title,
        url: `/pages/list-details.html?id=${encodeURIComponent(listId)}`,
      };
    } else {
      if (
        typeof externalId !== "string" ||
        !externalId.trim() ||
        typeof source !== "string" ||
        !source.trim() ||
        typeof title !== "string" ||
        !title.trim() ||
        typeof url !== "string" ||
        !url.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid item information is required",
        });
      }

      item = {
        itemType,
        externalId: externalId.trim(),
        source: source.trim(),
        title: title.trim(),
        url: url.trim(),
      };
    }

    // Add only if this item is not already saved. The conditional single
    // document update is atomic, so concurrent requests cannot duplicate it.
    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        savedItems: {
          $not: {
            $elemMatch: {
              itemType: item.itemType,
              externalId: item.externalId,
              source: item.source,
            },
          },
        },
      },
      {
        $push: { savedItems: item },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select("savedItems");

    if (!user) {
      const existingUser = await User.findById(req.user._id);

      if (!existingUser) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Item is already saved",
        alreadySaved: true,
      });
    }

    res.status(201).json({
      success: true,
      message: "Item saved successfully",
      data: user.savedItems,
    });
  } catch (error) {
    console.error("Add saved item error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to save item",
    });
  }
};
// REMOVE an item from current user's saved items
exports.removeSavedItem = async (req, res) => {
  try {
    const { itemType, externalId, source } = req.query;

    if (
      typeof itemType !== "string" ||
      !SAVED_ITEM_TYPES.includes(itemType) ||
      typeof externalId !== "string" ||
      !externalId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid item information is required",
      });
    }

    const pullFilter = {
      itemType,
      externalId: externalId.trim(),
    };

    if (itemType === "List") {
      if (!mongoose.isValidObjectId(pullFilter.externalId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid list ID.",
        });
      }

      if (typeof source === "string" && source.trim()) {
        pullFilter.source = source.trim();
      }
    } else {
      if (typeof source !== "string" || !source.trim()) {
        return res.status(400).json({
          success: false,
          message: "Valid item information is required",
        });
      }

      pullFilter.source = source.trim();
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $pull: {
          savedItems: pullFilter,
        },
      },
      { new: true }
    ).select("savedItems");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Item removed successfully",
      data: user.savedItems,
    });
  } catch (error) {
    console.error("Remove saved item error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove item",
    });
  }
};

// ==========================================
// GET Another User's Public Profile
// ==========================================

exports.getUserProfileById = async (req, res) => {

    try {

        const user = await User.findById(req.params.id)
            .select("username bio role avatar createdAt");

        if (!user) {

            return res.status(404).json({
                success: false,
                message: "User not found"
            });

        }

        const [followersCount, followingCount] = await Promise.all([
            Follow.countDocuments({ following: user._id }),
            Follow.countDocuments({ follower: user._id }),
        ]);

        res.status(200).json({

            success: true,

            data: {
                id: user._id,
                username: user.username,
                bio: user.bio,
                role: user.role,
                avatar: user.avatar,
                createdAt: user.createdAt,
                followersCount,
                followingCount,
            }

        });

    } catch (error) {

        console.error("Get public profile error:", error);

        if (error.name === "CastError") {

            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });

        }

        res.status(500).json({
            success: false,
            message: "Failed to get user profile"
        });

    }

};