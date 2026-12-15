/**
 * `npm run seed` — fills MongoDB with the project's starting data.
 *
 * STATUS: structure only. The Lists model and seed data belong to Member 3,
 * so for now this script connects, reports that there is nothing to seed,
 * and exits normally. It does NOT insert anything yet.
 */
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const data = require('./data');

async function seed() {
  await connectDB();

  // TODO (Member 3): replace this block with
  //   const List = require('./models/List');
  //   await List.deleteMany({});
  //   await List.insertMany(data.lists);
  //   console.log(`[seed] Inserted ${data.lists.length} lists`);
  if (data.lists.length === 0) {
    console.warn('[seed] Nothing was seeded: data.js has no lists yet (Member 3 must implement the Lists seed).');
  }

  // TODO (Member 5, optional): seed a few Accounts if the team wants demo users.

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('[seed] Failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
