const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const data = require('./data');

async function seed() {
  await connectDB();

const List = require('./models/List');

await List.deleteMany({});
await List.insertMany(data.lists);

console.log(`[seed] Inserted ${data.lists.length} lists`);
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
