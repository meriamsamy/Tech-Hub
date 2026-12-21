const mongoose = require("mongoose");
const List = require("../models/List");
const User = require("../models/User");
const Review = require("../models/Review");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

async function removeListDependencies(listId) {
  const id = String(listId);
  await Promise.all([
    User.updateMany(
      {},
      { $pull: { savedItems: { itemType: "List", externalId: id } } }
    ),
    Review.deleteMany({ targetType: "List", targetId: id }),
  ]);
}

// Authentication middleware req.user (or req.userId).
function getCurrentUserId(req) {
  const id = req.user?._id || req.user?.id || req.userId;
  if (!id || !mongoose.isValidObjectId(id)) {
    throw new ApiError(401, "You must be logged in to manage your lists.");
  }
  return id;
}

const editableFields = ["title", "description", "category", "visibility", "items"];

function validateListInput(body, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) errors.push("title is required.");
  }
  if (!partial || body.description !== undefined) {
    if (typeof body.description !== "string" || !body.description.trim()) errors.push("description is required.");
  }
  if (!partial || body.category !== undefined) {
    if (!["Models", "Papers", "Mixed"].includes(body.category)) {
      errors.push("category must be Models, Papers, or Mixed.");
    }
  }
  if (body.visibility !== undefined && !["public", "private"].includes(body.visibility)) {
    errors.push("visibility must be public or private.");
  }
  if (body.items !== undefined) {
    if (!Array.isArray(body.items)) errors.push("items must be an array.");
    else body.items.forEach((item, index) => {
      if (!item || typeof item.name !== "string" || !item.name.trim()) errors.push(`items[${index}].name is required.`);
      if (!item || typeof item.type !== "string" || !item.type.trim()) errors.push(`items[${index}].type is required.`);
      if (!item || typeof item.link !== "string" || !item.link.trim()) errors.push(`items[${index}].link is required.`);
    });
  }
  if (errors.length) throw new ApiError(400, errors.join(" "));
}

function pickEditableFields(body) {
  return Object.fromEntries(editableFields.filter((key) => body[key] !== undefined).map((key) => [key, body[key]]));
}

// GET /api/profile/lists — the signed-in user's public + private lists
const getMyLists = asyncHandler(async (req, res) => {
  const owner = getCurrentUserId(req);
  const lists = await List.find({ owner }).sort({ updatedAt: -1 });
  res.json({ success: true, data: lists });
});

// GET /api/profile/lists/:id — only the owner can view their list here
const getMyListById = asyncHandler(async (req, res) => {
  const owner = getCurrentUserId(req);
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid list ID.");
  const list = await List.findOne({ _id: req.params.id, owner });
  if (!list) throw new ApiError(404, "List not found.");
  res.json({ success: true, data: list });
});

// POST /api/profile/lists
const createMyList = asyncHandler(async (req, res) => {
  const owner = getCurrentUserId(req);
  validateListInput(req.body || {});
  const list = await List.create({ ...pickEditableFields(req.body), owner });
  res.status(201).json({ success: true, data: list });
});

// PUT /api/profile/lists/:id
const updateMyList = asyncHandler(async (req, res) => {
  const owner = getCurrentUserId(req);
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid list ID.");
  validateListInput(req.body || {}, { partial: true });
  const updates = pickEditableFields(req.body || {});
  if (!Object.keys(updates).length) throw new ApiError(400, "No editable fields were provided.");
  const list = await List.findOneAndUpdate(
    { _id: req.params.id, owner },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!list) throw new ApiError(404, "List not found.");
  res.json({ success: true, data: list });
});

// DELETE /api/profile/lists/:id
const deleteMyList = asyncHandler(async (req, res) => {
  const owner = getCurrentUserId(req);
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "Invalid list ID.");
  const list = await List.findOneAndDelete({ _id: req.params.id, owner });
  if (!list) throw new ApiError(404, "List not found.");
  await removeListDependencies(list._id);
  res.json({ success: true, message: "List deleted successfully." });
});

module.exports = { getMyLists, getMyListById, createMyList, updateMyList, deleteMyList };
