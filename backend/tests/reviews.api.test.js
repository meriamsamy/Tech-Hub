/**
 * Reviews/comments API tests.
 * Exercises the real Express app with mocked User/Review model methods:
 * - authors are populated with their username
 * - create/delete require authentication
 * - only the owner can delete a review or comment (403 otherwise)
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const User = require("../models/User");
const Review = require("../models/Review");

const users = {
  "user-a": { _id: "user-a", username: "Alice" },
  "user-b": { _id: "user-b", username: "Bob" },
};

let reviews = [];
let reviewCounter = 0;

function createDoc(data) {
  const doc = {
    _id: `review-${++reviewCounter}`,
    targetType: data.targetType,
    targetId: String(data.targetId),
    rating: Number(data.rating) || 0,
    comment: data.comment || "",
    author: data.author,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    async populate() {
      const originalAuthor = this.author && this.author._id
        ? this.author._id
        : this.author;
      const user = users[String(originalAuthor)];
      this.author = user
        ? { _id: user._id, username: user.username }
        : { _id: String(originalAuthor), username: null };
      return this;
    },
    async deleteOne() {
      reviews = reviews.filter((item) => item._id !== this._id);
    },
  };

  return doc;
}

function populatedCopy(doc) {
  const user = users[
    String(doc.author && doc.author._id ? doc.author._id : doc.author)
  ];

  return {
    ...doc,
    author: user
      ? { _id: user._id, username: user.username }
      : { _id: String(doc.author), username: null },
  };
}

User.findById = (id) => ({
  select: async () => users[String(id)] || null,
});

Review.find = (filter) => ({
  populate() {
    return this;
  },
  sort() {
    const matching = reviews.filter((review) => {
      if (review.targetType !== filter.targetType) return false;
      if (filter.targetId && review.targetId !== filter.targetId) return false;
      return true;
    });

    return Promise.resolve(matching.map(populatedCopy));
  },
});

Review.create = async (data) => {
  const doc = createDoc(data);
  reviews.push(doc);
  return doc;
};

Review.findById = async (id) =>
  reviews.find((review) => review._id === id) || null;

const app = require("../server");

let server;
let base;

function tokenFor(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

async function request(route, options = {}) {
  const response = await fetch(`${base}${route}`, options);
  let body = null;

  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return { status: response.status, body };
}

test.before(async () => {
  server = app.listen(0);

  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
  reviews = [];
  reviewCounter = 0;
});

test("creating a review requires authentication", async () => {
  const result = await request("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetType: "Model",
      targetId: "deepseek-ai/DeepSeek-R1",
      rating: 5,
      comment: "Great model",
    }),
  });

  assert.equal(result.status, 401);
  assert.equal(result.body.success, false);
});

test("creating Reviews and comments stores owned authors and returns usernames", async () => {
  const createResult = await request("/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user-a")}`,
    },
    body: JSON.stringify({
      targetType: "Paper",
      targetId: "paper-1",
      rating: 4,
      comment: "Clear and useful paper",
    }),
  });

  assert.equal(createResult.status, 201);
  assert.equal(createResult.body.success, true);
  assert.equal(createResult.body.data.author.username, "Alice");
  assert.equal(createResult.body.data.author.id, "user-a");
  assert.equal(createResult.body.data.rating, 4);
  assert.equal(createResult.body.data.comment, "Clear and useful paper");

  const listResult = await request(
    "/api/reviews?targetType=Paper&targetId=paper-1"
  );

  assert.equal(listResult.status, 200);
  assert.equal(listResult.body.data.length, 1);
  assert.equal(listResult.body.data[0].author.username, "Alice");
});

test("review validation rejects empty feedback", async () => {
  const result = await request("/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user-a")}`,
    },
    body: JSON.stringify({
      targetType: "Model",
      targetId: "model-1",
      rating: 0,
      comment: "   ",
    }),
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.success, false);
});

test("another user cannot delete someone else's review or comment", async () => {
  const created = await request("/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user-a")}`,
    },
    body: JSON.stringify({
      targetType: "Model",
      targetId: "model-1",
      rating: 5,
      comment: "Alice's comment",
    }),
  });

  const reviewId = created.body.data.id;

  const forbidden = await request(`/api/reviews/${reviewId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${tokenFor("user-b")}`,
    },
  });

  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.success, false);
  assert.equal(reviews.length, 1);

  const unauthenticated = await request(`/api/reviews/${reviewId}`, {
    method: "DELETE",
  });

  assert.equal(unauthenticated.status, 401);
  assert.equal(reviews.length, 1);

  const ownerDelete = await request(`/api/reviews/${reviewId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${tokenFor("user-a")}`,
    },
  });

  assert.equal(ownerDelete.status, 200);
  assert.equal(ownerDelete.body.success, true);
  assert.equal(reviews.length, 0);
});

test("reviews are separated by target type and target id", async () => {
  await request("/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user-a")}`,
    },
    body: JSON.stringify({
      targetType: "Model",
      targetId: "shared-id",
      rating: 3,
      comment: "Model feedback",
    }),
  });

  await request("/api/reviews", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenFor("user-b")}`,
    },
    body: JSON.stringify({
      targetType: "Paper",
      targetId: "shared-id",
      rating: 5,
      comment: "Paper feedback",
    }),
  });

  const modelReviews = await request(
    "/api/reviews?targetType=Model&targetId=shared-id"
  );
  const paperReviews = await request(
    "/api/reviews?targetType=Paper&targetId=shared-id"
  );

  assert.equal(modelReviews.body.data.length, 1);
  assert.equal(modelReviews.body.data[0].author.username, "Alice");
  assert.equal(paperReviews.body.data.length, 1);
  assert.equal(paperReviews.body.data[0].author.username, "Bob");
});
