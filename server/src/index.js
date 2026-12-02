require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const User = require('./models/User');

// Creates the first admin account when the server starts, if there is no admin yet.
// Set ADMIN_MATRIC and ADMIN_PASSWORD (and optionally ADMIN_NAME, ADMIN_EMAIL) in the server settings.
// After the admin exists this does nothing, so it is safe to leave in place.
async function ensureAdmin() {
  try {
    if (await User.exists({ role: 'admin' })) return;
    const password = process.env.ADMIN_PASSWORD;
    if (!password) {
      console.log('No admin account yet. Set ADMIN_MATRIC and ADMIN_PASSWORD to create one automatically.');
      return;
    }
    if (password.length < 8) {
      console.error('ADMIN_PASSWORD is too short (use at least 8 characters). Admin not created.');
      return;
    }
    const matricNo = (process.env.ADMIN_MATRIC || 'ADMIN001').trim().toUpperCase();
    await User.create({
      fullName: process.env.ADMIN_NAME || 'CBT Administrator',
      matricNo,
      email: process.env.ADMIN_EMAIL || 'admin@yabatech.edu.ng',
      password,
      role: 'admin',
      department: 'Computer Science',
    });
    console.log(`Admin account created. Log in at /admin/login with matric number ${matricNo}`);
  } catch (err) {
    console.error('Could not create the admin account:', err.message);
  }
}

if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
  console.error('Missing JWT_SECRET or MONGO_URI. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();

const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/questions', require('./routes/questions'));
app.use('/api/tests', require('./routes/tests'));
app.use('/api/results', require('./routes/results'));
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// In production, serve the built React app from the same server (../client/dist)
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'File is too large (max 2MB)' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(ensureAdmin)
  .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });

