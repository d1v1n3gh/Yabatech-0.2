const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({
  _id: u._id,
  fullName: u.fullName,
  matricNo: u.matricNo,
  email: u.email,
  role: u.role,
  department: u.department,
  createdAt: u.createdAt,
  lastLoginAt: u.lastLoginAt,
  loginCount: u.loginCount,
});

// Student self-registration. The role is always "student" - admins are created with `npm run seed`.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { fullName, matricNo, email, password, department } = req.body || {};
    if (!fullName?.trim() || !matricNo?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Full name, matric number, email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ message: 'Enter a valid email address' });
    }

    try {
      const user = await User.create({
        fullName,
        matricNo,
        email,
        password,
        department: department?.trim() || 'Computer Science',
        role: 'student',
      });
      res.status(201).json({ token: signToken(user), user: publicUser(user) });
    } catch (err) {
      if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0];
        const label = field === 'email' ? 'email address' : 'matric number';
        return res.status(409).json({ message: `An account with this ${label} already exists` });
      }
      throw err;
    }
  })
);

async function login(req, res, role) {
  const { matricNo, password } = req.body || {};
  if (!matricNo?.trim() || !password) {
    return res.status(400).json({ message: 'Matric number and password are required' });
  }
  const user = await User.findOne({ matricNo: matricNo.trim().toUpperCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid matric number or password' });
  }
  if (user.role !== role) {
    return res.status(403).json({
      message: role === 'student' ? 'This is an admin account. Use the admin login.' : 'This login is for administrators only.',
    });
  }
  const previousLogin = user.lastLoginAt;
  user.lastLoginAt = new Date();
  user.loginCount = (user.loginCount || 0) + 1;
  await user.save();
  res.json({ token: signToken(user), user: { ...publicUser(user), lastLoginAt: previousLogin } });
}

router.post('/login', asyncHandler((req, res) => login(req, res, 'student')));
router.post('/admin/login', asyncHandler((req, res) => login(req, res, 'admin')));

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
