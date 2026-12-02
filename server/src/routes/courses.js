const express = require('express');
const mongoose = require('mongoose');
const Course = require('../models/Course');
const Question = require('../models/Question');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, escapeRegex } = require('../utils/helpers');

const router = express.Router();
router.use(auth);

const LEVELS = ['ND1', 'ND2', 'HND1', 'HND2'];
const SEMESTERS = ['First', 'Second'];

function cleanCourse(body) {
  const courseCode = String(body.courseCode || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const courseTitle = String(body.courseTitle || '').trim();
  const { level, semester } = body;
  if (!courseCode || !courseTitle) return { error: 'Course code and title are required' };
  if (!LEVELS.includes(level)) return { error: 'Choose a valid level' };
  if (!SEMESTERS.includes(semester)) return { error: 'Choose a valid semester' };
  return { data: { courseCode, courseTitle, level, semester } };
}

// Any logged-in user: list courses (with number of questions available), optional ?search=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ courseCode: rx }, { courseTitle: rx }];
    }
    const [courses, counts] = await Promise.all([
      Course.find(filter).sort({ level: 1, courseCode: 1 }).lean(),
      Question.aggregate([{ $match: { type: { $ne: 'tf' } } }, { $group: { _id: '$courseId', count: { $sum: 1 } } }]),
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json({
      courses: courses.map((c) => ({ ...c, questionCount: countMap.get(String(c._id)) || 0 })),
    });
  })
);

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { error, data } = cleanCourse(req.body || {});
    if (error) return res.status(400).json({ message: error });
    try {
      const course = await Course.create(data);
      res.status(201).json({ course });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ message: 'A course with this code already exists' });
      throw err;
    }
  })
);

router.put(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Course not found' });
    const { error, data } = cleanCourse(req.body || {});
    if (error) return res.status(400).json({ message: error });
    try {
      const course = await Course.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
      if (!course) return res.status(404).json({ message: 'Course not found' });
      res.json({ course });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ message: 'A course with this code already exists' });
      throw err;
    }
  })
);

// Deleting a course also deletes its questions (past results keep a snapshot of the course name).
router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Course not found' });
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return res.status(404).json({ message: 'Course not found' });
    const { deletedCount } = await Question.deleteMany({ courseId: course._id });
    res.json({ message: 'Course deleted', deletedQuestions: deletedCount });
  })
);

module.exports = router;
