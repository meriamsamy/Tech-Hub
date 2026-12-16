const bcrypt = require("bcryptjs");
const User = require("../models/User");

const users = [
  { username: "Nour", email: "nour@example.com", bio: "Loves reading NLP papers." },
  { username: "Omar", email: "omar@example.com", bio: "Computer vision hobbyist." },
  { username: "Salma", email: "salma@example.com", bio: "Fine-tuning small models." },
  { username: "Youssef", email: "youssef@example.com", bio: "Data science student." },
  { username: "Mariam", email: "mariam@example.com", bio: "Interested in Business ethics." },
  { username: "Mariam", email: "secondmariamtest@example.com", bio: "Cool"},
  { username: "Lins", email: "cool@example.com", bio: "Awesome"},
  { username: "Meriam", email: "nodupes@gmail.com", bio: "Amazing"},
  { username: "Moun", email: "nodupes@example.com", bio: "Fire"},
  { username: "Menna", email: "weeeeeeeeeeee@gmail.com", bio: "Fantastic"},
  { username: "Nour", email: "iranoutofideas@example.com", bio: "Super great"}
];

module.exports = async function seedUsers() {
  await User.deleteMany({});
  const hashed = await bcrypt.hash("password123", 10);
  await User.insertMany(users.map((u) => ({ ...u, password: hashed })));
  console.log(`Seeded ${users.length} users (password: password123)`);
};