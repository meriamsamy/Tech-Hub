const User = require("../models/User");

// GET current user's profile
exports.getMyProfile = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        role: req.user.role,
        bio: req.user.bio,
        avatar: req.user.avatar,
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

    res.status(200).json({
      success: true,
      data: user.savedItems,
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
      !["Paper", "Model"].includes(itemType) ||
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

    const item = {
      itemType,
      externalId: externalId.trim(),
      source: source.trim(),
      title: title.trim(),
      url: url.trim(),
    };

    // Add only if this item is not already saved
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
      !["Paper", "Model"].includes(itemType) ||
      typeof externalId !== "string" ||
      !externalId.trim() ||
      typeof source !== "string" ||
      !source.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid item information is required",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $pull: {
          savedItems: {
            itemType,
            externalId: externalId.trim(),
            source: source.trim(),
          },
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

        res.status(200).json({

            success: true,

            data: {
                id: user._id,
                username: user.username,
                bio: user.bio,
                role: user.role,
                avatar: user.avatar,
                createdAt: user.createdAt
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