const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Course = require('../models/Course');
const Question = require('../models/Question');
const Result = require('../models/Result');
const TestSession = require('../models/TestSession');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, escapeRegex } = require('../utils/helpers');

const router = express.Router();
router.use(auth, requireRole('admin'));

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [totalQuestions, totalStudents, totalTests, testerIds, courses, perCourse] = await Promise.all([
      Question.countDocuments(),
      User.countDocuments({ role: 'student' }),
      Result.countDocuments(),
      Result.distinct('userId'),
      Course.find().sort({ courseCode: 1 }).lean(),
      Question.aggregate([{ $group: { _id: '$courseId', count: { $sum: 1 } } }]),
    ]);
    const map = new Map(perCourse.map((c) => [String(c._id), c.count]));
    res.json({
      totalQuestions,
      totalStudents,
      studentsWhoTested: testerIds.length,
      totalTests,
      totalCourses: courses.length,
      questionsPerCourse: courses.map((c) => ({
        courseId: c._id,
        courseCode: c.courseCode,
        courseTitle: c.courseTitle,
        count: map.get(String(c._id)) || 0,
      })),
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    // Only students with at least one submitted test (a saved Result) are listed.
    // Every figure below is calculated from those Results, so it always matches what students see.
    const perStudent = await Result.aggregate([
      {
        $group: {
          _id: '$userId',
          testsTaken: { $sum: 1 },
          averageScore: { $avg: '$percentage' },
          bestScore: { $max: '$percentage' },
          lastTestAt: { $max: '$date' },
        },
      },
    ]);
    const statMap = new Map(perStudent.map((s) => [String(s._id), s]));

    const filter = { role: 'student', _id: { $in: perStudent.map((s) => s._id) } };
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ fullName: rx }, { matricNo: rx }, { email: rx }];
    }

    const [users, totalRegistered] = await Promise.all([
      User.find(filter).lean(),
      User.countDocuments({ role: 'student' }),
    ]);

    const rows = users
      .map((u) => {
        const s = statMap.get(String(u._id));
        return {
          _id: u._id,
          fullName: u.fullName,
          matricNo: u.matricNo,
          email: u.email,
          department: u.department,
          createdAt: u.createdAt,
          testsTaken: s.testsTaken,
          averageScore: Math.round(s.averageScore * 10) / 10,
          bestScore: s.bestScore,
          lastTestAt: s.lastTestAt,
        };
      })
      .sort((a, b) => new Date(b.lastTestAt) - new Date(a.lastTestAt)); // most recent test first

    res.json({ users: rows, totalRegistered, totalWhoTested: perStudent.length });
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'User not found' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role !== 'student') return res.status(403).json({ message: 'Only student accounts can be deleted here' });
    await Promise.all([
      Result.deleteMany({ userId: user._id }),
      TestSession.deleteMany({ userId: user._id }),
      user.deleteOne(),
    ]);
    res.json({ message: 'Student deleted' });
  })
);

module.exports = router;
