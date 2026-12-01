// Run with: npm run seed
// Creates the first admin account and nothing else. No courses, questions, students or results are invented.
require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');

async function run() {
  await connectDB();

  // Admin account
  const matricNo = (process.env.ADMIN_MATRIC || 'ADMIN001').toUpperCase();
  let admin = await User.findOne({ matricNo });
  if (!admin) {
    await User.create({
      fullName: process.env.ADMIN_NAME || 'CBT Administrator',
      matricNo,
      email: process.env.ADMIN_EMAIL || 'admin@yabatech.edu.ng',
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
      role: 'admin',
      department: 'Computer Science',
    });
    console.log(`Admin created -> login with ${matricNo} / ${process.env.ADMIN_PASSWORD || 'Admin@12345'}`);
  } else {
    console.log(`Admin ${matricNo} already exists`);
  }

  console.log('Seed complete');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
