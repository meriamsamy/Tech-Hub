const mongoose = require("mongoose");
const User = require("../models/User");
const List = require("../models/List");
const Follow = require("../models/Follow");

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