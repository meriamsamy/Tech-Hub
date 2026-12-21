/**
 * Community social features API tests.
 * Exercises the real Express app with in-memory model mocks:
 * - List comments reuse /api/reviews with targetType=List
 * - Only authenticated users can comment, only authors can delete
 * - List favorites reuse /api/profile/saved-items with itemType=List
 * - Duplicate favorites are rejected and favorites are per-user
 * - Existing Paper saved items continue to work
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const User = require("../models/User");
const List = require("../models/List");
const Review = require("../models/Review");

const LIST_ID = "64b7f0a1c2d3e4f5a6b7c8d1";
const PRIVATE_LIST_ID = "64b7f0a1c2d3e4f5a6b7c8d2";
const MISSING_LIST_ID = "64b7f0a1c2d3e4f5a6b7c8d9";

const baseLists = [
  {
    _id: LIST_ID,
    title: "Agentic AI Starter Pack",
    description: "A public list of useful agentic AI resources.",
    category: "Mixed",
    visibility: "public",
    items: [
      { name: "DeepSeek R1", type: "AI Model", link: "https://example.com/r1" },
      { name: "ReAct Paper", type: "Research Paper", link: "https://example.com/react" },
    ],
  },
  {
    _id: PRIVATE_LIST_ID,
    title: "Private Drafts",
    description: "Not public yet.",
    category: "Models",
    visibility: "private",
    items: [],
  },
];

let users;
let lists;
let reviews;
let reviewCounter = 0;

function makeUsers() {
  return {
    "64b7f0a1c2d3e4f5a6b7c8a1": {
      _id: "64b7f0a1c2d3e4f5a6b7c8a1",
      username: "Alice",
      email: "alice@example.com",
      role: "member",
      bio: "Alice bio",
      avatar: "/assets/img/alice.jpeg",
      savedItems: [],
    },
    "64b7f0a1c2d3e4f5a6b7c8a2": {
      _id: "64b7f0a1c2d3e4f5a6b7c8a2",
      username: "Bob",
      email: "bob@example.com",
      role: "member",
      bio: "Bob bio",
      avatar: "/assets/img/bob.jpeg",
      savedItems: [],
    },
  };
}

function cloneUser(user) {
  if (!user) return null;

  return {
    ...user,
    savedItems: user.savedItems.map((item) => ({ ...item })),
  };
}

function resolveQuery(value) {
  const promise = Promise.resolve(value);

  return {
    select: async () => value,
    then: (onFulfilled, onRejected) => promise.then(onFulfilled, onRejected),
    catch: (onRejected) => promise.catch(onRejected),
  };
}

function matchesValues(item, filter) {
  return Object.entries(filter || {}).every(
    ([key, value]) => String(item[key] ?? "") === String(value)
  );
}

User.findById = (id) => {
  const user = users[String(id)];
  return resolveQuery(user ? cloneUser(user) : null);
};

User.findOneAndUpdate = (filter, update) => {
  const user = users[String(filter._id)];

  if (!user) return resolveQuery(null);

  const elemMatch = filter?.savedItems?.$not?.$elemMatch;
  const duplicate = elemMatch
    ? user.savedItems.some((item) => matchesValues(item, elemMatch))
    : false;

  if (duplicate) return resolveQuery(null);

  const pushedItem = update?.$push?.savedItems;

  if (pushedItem) {
    user.savedItems.push({ ...pushedItem });
  }

  return resolveQuery({
    savedItems: user.savedItems.map((item) => ({ ...item })),
  });
};

User.findByIdAndUpdate = (id, update) => {
  const user = users[String(id)];

  if (!user) return resolveQuery(null);

  const pullFilter = update?.$pull?.savedItems;

  if (pullFilter) {
    user.savedItems = user.savedItems.filter(
      (item) => !matchesValues(item, pullFilter)
    );
  }

  return resolveQuery({
    savedItems: user.savedItems.map((item) => ({ ...item })),
  });
};

User.updateMany = async (_filter, update) => {
  const pullFilter = update?.$pull?.savedItems;

  if (pullFilter) {
    Object.values(users).forEach((user) => {
      user.savedItems = user.savedItems.filter(
        (item) => !matchesValues(item, pullFilter)
      );
    });
  }
};

List.findById = async (id) =>
  lists.find((list) => String(list._id) === String(id)) || null;

List.find = async (filter) => {
  if (filter?._id?.$in) {
    const ids = filter._id.$in.map(String);
    return lists.filter((list) => ids.includes(String(list._id)));
  }

  return lists.slice();
};

function createReviewDoc(data) {
  return {
    _id: `review-${++reviewCounter}`,
    targetType: data.targetType,
    targetId: String(data.targetId),
    rating: Number(data.rating) || 0,
    comment: data.comment || "",
    author: data.author,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    async populate() {
      const authorId = String(
        this.author && this.author._id ? this.author._id : this.author
      );
      const user = users[authorId];

      this.author = user
        ? { _id: user._id, username: user.username, avatar: user.avatar }
        : { _id: authorId, username: null, avatar: null };

      return this;
    },
    async deleteOne() {
      reviews = reviews.filter((item) => item._id !== this._id);
    },
  };
}

function populatedReviewCopy(doc) {
  const authorId = String(
    doc.author && doc.author._id ? doc.author._id : doc.author
  );
  const user = users[authorId];

  return {
    ...doc,
    author: user
      ? { _id: user._id, username: user.username, avatar: user.avatar }
      : { _id: authorId, username: null, avatar: null },
  };
}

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

    return Promise.resolve(matching.map(populatedReviewCopy));
  },
});

Review.create = async (data) => {
  const doc = createReviewDoc(data);
  reviews.push(doc);
  return doc;
};

Review.findById = async (id) =>
  reviews.find((review) => review._id === id) || null;

Review.deleteMany = async (filter) => {
  reviews = reviews.filter(
    (review) =>
      !(
        review.targetType === filter.targetType &&
        review.targetId === filter.targetId
      )
  );
};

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

function authHeaders(userId, includeJson = false) {
  const headers = { Authorization: `Bearer ${tokenFor(userId)}` };

  if (includeJson) headers["Content-Type"] = "application/json";

  return headers;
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
  users = makeUsers();
  lists = baseLists.map((list) => ({
    ...list,
    items: list.items.map((item) => ({ ...item })),
  }));
  reviews = [];
  reviewCounter = 0;
});

test("list comments require authentication and validate list, content, and rating", async () => {
  const unauthenticated = await request("/api/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetType: "List",
      targetId: LIST_ID,
      comment: "Guest comment",
    }),
  });

  assert.equal(unauthenticated.status, 401);

  const empty = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: LIST_ID,
      comment: "   ",
    }),
  });

  assert.equal(empty.status, 400);

  const rated = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: LIST_ID,
      rating: 4,
      comment: "Should not rate a list",
    }),
  });

  assert.equal(rated.status, 400);

  const invalidId = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: "not-a-valid-id",
      comment: "Bad ID",
    }),
  });

  assert.equal(invalidId.status, 400);

  const missingList = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: MISSING_LIST_ID,
      comment: "Missing list",
    }),
  });

  assert.equal(missingList.status, 404);
});

test("list comments show author username and avatar and stay tied to the correct list", async () => {
  const created = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: LIST_ID,
      comment: "Great starting point!",
    }),
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.data.targetType, "List");
  assert.equal(created.body.data.targetId, LIST_ID);
  assert.equal(created.body.data.author.username, "Alice");
  assert.equal(created.body.data.author.avatar, "/assets/img/alice.jpeg");

  // Another user can read the comment and sees Alice's details.
  const fetched = await request(
    `/api/reviews?targetType=List&targetId=${LIST_ID}`
  );

  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.data.length, 1);
  assert.equal(fetched.body.data[0].comment, "Great starting point!");
  assert.equal(fetched.body.data[0].author.username, "Alice");
  assert.equal(fetched.body.data[0].author.avatar, "/assets/img/alice.jpeg");

  // Comments on another list are not mixed in.
  const otherList = await request(
    `/api/reviews?targetType=List&targetId=${PRIVATE_LIST_ID}`
  );

  assert.equal(otherList.status, 200);
  assert.equal(otherList.body.data.length, 0);
});

test("list comment deletion is restricted to the author", async () => {
  const created = await request("/api/reviews", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({
      targetType: "List",
      targetId: LIST_ID,
      comment: "Alice owns this comment",
    }),
  });

  const commentId = created.body.data.id;

  const forbidden = await request(`/api/reviews/${commentId}`, {
    method: "DELETE",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a2"),
  });

  assert.equal(forbidden.status, 403);
  assert.equal(reviews.length, 1);

  const unauthenticated = await request(`/api/reviews/${commentId}`, {
    method: "DELETE",
  });

  assert.equal(unauthenticated.status, 401);

  const ownerEdit = await request(`/api/reviews/${commentId}`, {
    method: "DELETE",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1"),
  });

  assert.equal(ownerEdit.status, 200);
  assert.equal(reviews.length, 0);
});

test("list favorites are authenticated, enriched, and not duplicated", async () => {
  const unauth = await request("/api/profile/saved-items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  assert.equal(unauth.status, 401);

  const invalid = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: "bad-id" }),
  });

  assert.equal(invalid.status, 400);

  const privateList = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: PRIVATE_LIST_ID }),
  });

  assert.equal(privateList.status, 403);

  const first = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  assert.equal(first.status, 201);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.length, 1);

  const duplicate = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.body.alreadySaved, true);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.length, 1);

  const savedList = await request(
    `/api/profile/saved-items?itemType=List&externalId=${LIST_ID}`,
    { headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1") }
  );

  assert.equal(savedList.status, 200);
  assert.equal(savedList.body.data.length, 1);
  assert.equal(savedList.body.data[0].title, "Agentic AI Starter Pack");
  assert.equal(savedList.body.data[0].category, "Mixed");
  assert.equal(savedList.body.data[0].itemCount, 2);
  assert.match(savedList.body.data[0].description, /public list/i);
});

test("different users have independent list favorites and removal keeps others intact", async () => {
  await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  const bobSaved = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a2", true),
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  assert.equal(bobSaved.status, 201);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.length, 1);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a2"].savedItems.length, 1);

  const aliceRemove = await request(
    `/api/profile/saved-items?itemType=List&externalId=${LIST_ID}`,
    {
      method: "DELETE",
      headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1"),
    }
  );

  assert.equal(aliceRemove.status, 200);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.length, 0);
  assert.equal(users["64b7f0a1c2d3e4f5a6b7c8a2"].savedItems.length, 1);

  const aliceSaved = await request(
    `/api/profile/saved-items?itemType=List&externalId=${LIST_ID}`,
    { headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1") }
  );

  assert.equal(aliceSaved.status, 200);
  assert.equal(aliceSaved.body.data.length, 0);

  const bobSavedList = await request(
    `/api/profile/saved-items?itemType=List&externalId=${LIST_ID}`,
    { headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a2") }
  );

  assert.equal(bobSavedList.status, 200);
  assert.equal(bobSavedList.body.data.length, 1);
});

test("existing Paper saved items keep working alongside List favorites", async () => {
  const paperPayload = {
    itemType: "Paper",
    externalId: "paper-123",
    source: "arxiv",
    title: "A Useful Paper",
    url: "https://arxiv.org/abs/1234.5678",
  };

  const savedPaper = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify(paperPayload),
  });

  assert.equal(savedPaper.status, 201);

  const savedList = await request("/api/profile/saved-items", {
    method: "POST",
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1", true),
    body: JSON.stringify({ itemType: "List", externalId: LIST_ID }),
  });

  assert.equal(savedList.status, 201);

  const allSaved = await request("/api/profile/saved-items", {
    headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1"),
  });

  assert.equal(allSaved.status, 200);
  assert.equal(allSaved.body.data.length, 2);
  assert.equal(
    allSaved.body.data.filter((item) => item.itemType === "Paper").length,
    1
  );
  assert.equal(
    allSaved.body.data.filter((item) => item.itemType === "List").length,
    1
  );

  const removed = await request(
    `/api/profile/saved-items?itemType=Paper&externalId=paper-123&source=arxiv`,
    {
      method: "DELETE",
      headers: authHeaders("64b7f0a1c2d3e4f5a6b7c8a1"),
    }
  );

  assert.equal(removed.status, 200);
  assert.equal(
    users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.filter(
      (item) => item.itemType === "Paper"
    ).length,
    0
  );
  assert.equal(
    users["64b7f0a1c2d3e4f5a6b7c8a1"].savedItems.filter(
      (item) => item.itemType === "List"
    ).length,
    1
  );
});
