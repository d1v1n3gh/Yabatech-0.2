const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const Course = require('../models/Course');
const TheoryQuestion = require('../models/TheoryQuestion');
const TheoryAttempt = require('../models/TheoryAttempt');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, escapeRegex } = require('../utils/helpers');

const router = express.Router();
router.use(auth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const RATINGS = { full: 1, partial: 0.5, missed: 0 };
const MAX_ANSWER_CHARS = 3000;
const isId = (v) => mongoose.isValidObjectId(v);
const oid = (v) => new mongoose.Types.ObjectId(String(v));
const round1 = (n) => Math.round(n * 10) / 10;

function cleanTheory(src) {
  const str = (v) => String(v ?? '').trim();
  const data = {
    questionText: str(src.questionText),
    modelAnswer: str(src.modelAnswer),
    explanation: str(src.explanation),
  };
  if (!data.questionText) return { error: 'The question is required' };
  if (!data.modelAnswer) return { error: 'The model answer is required' };
  const marksRaw = str(src.maxMarks);
  const marks = marksRaw === '' ? 1 : Number(marksRaw);
  if (!Number.isFinite(marks) || marks < 0.5 || marks > 100 || Math.round(marks * 2) !== marks * 2) {
    return { error: 'Marks must be from 0.5 to 100, in steps of 0.5' };
  }
  data.maxMarks = marks;
  const year = str(src.year);
  if (year) {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1980 || y > 2100) return { error: 'Year must be a valid year' };
    data.year = y;
  }
  return { data };
}

// ======================= ADMIN =======================
// (defined first so "/admin/..." is never read as an id)

router.get(
  '/admin/questions',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (isId(req.query.courseId)) filter.courseId = req.query.courseId;
    if (req.query.search) filter.questionText = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [questions, total] = await Promise.all([
      TheoryQuestion.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('courseId', 'courseCode courseTitle')
        .lean(),
      TheoryQuestion.countDocuments(filter),
    ]);
    res.json({ questions, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.post(
  '/admin/questions',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    if (!isId(courseId) || !(await Course.exists({ _id: courseId }))) {
      return res.status(400).json({ message: 'Choose a course' });
    }
    const { error, data } = cleanTheory(req.body);
    if (error) return res.status(400).json({ message: error });
    const question = await TheoryQuestion.create({ ...data, courseId });
    res.status(201).json({ question });
  })
);

// Bulk upload from CSV (columns: questionText, modelAnswer, maxMarks, year, explanation)
router.post(
  '/admin/bulk',
  requireRole('admin'),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    if (!isId(courseId) || !(await Course.exists({ _id: courseId }))) {
      return res.status(400).json({ message: 'Choose the course these questions belong to' });
    }
    if (!req.file) return res.status(400).json({ message: 'Attach a CSV file' });
    let records;
    try {
      records = parse(req.file.buffer, {
        columns: (header) => header.map((h) => String(h).trim().toLowerCase().replace(/[\s_-]/g, '')),
        skip_empty_lines: true,
        bom: true,
        trim: true,
        relax_column_count: true,
      });
    } catch (err) {
      return res.status(400).json({ message: `Could not read the CSV file: ${err.message}` });
    }
    if (!records.length) return res.status(400).json({ message: 'The CSV file has no rows' });
    if (!('questiontext' in records[0]) || !('modelanswer' in records[0])) {
      return res.status(400).json({ message: 'CSV needs the columns: questionText, modelAnswer, maxMarks, year, explanation' });
    }
    const docs = [];
    const errors = [];
    records.forEach((r, i) => {
      const { error, data } = cleanTheory({
        questionText: r.questiontext,
        modelAnswer: r.modelanswer,
        maxMarks: r.maxmarks ?? r.marks,
        year: r.year,
        explanation: r.explanation,
      });
      if (error) errors.push({ row: i + 2, message: error });
      else docs.push({ ...data, courseId });
    });
    if (docs.length) await TheoryQuestion.insertMany(docs);
    res.status(201).json({ inserted: docs.length, skipped: errors.length, errors: errors.slice(0, 50) });
  })
);

router.put(
  '/admin/questions/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Question not found' });
    const { courseId } = req.body || {};
    if (!isId(courseId) || !(await Course.exists({ _id: courseId }))) {
      return res.status(400).json({ message: 'Choose a course' });
    }
    const { error, data } = cleanTheory(req.body);
    if (error) return res.status(400).json({ message: error });
    const update = { ...data, courseId };
    if (data.year === undefined) update.$unset = { year: 1 };
    const question = await TheoryQuestion.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json({ question });
  })
);

router.delete(
  '/admin/questions/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Question not found' });
    const q = await TheoryQuestion.findByIdAndDelete(req.params.id);
    if (!q) return res.status(404).json({ message: 'Question not found' });
    res.json({ message: 'Question deleted' });
  })
);

// ======================= STUDENT =======================

// Courses that have theory questions, with this student's own progress
router.get(
  '/courses',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const [counts, mine, courses] = await Promise.all([
      TheoryQuestion.aggregate([{ $group: { _id: '$courseId', total: { $sum: 1 } } }]),
      TheoryAttempt.aggregate([
        { $match: { userId: req.user._id } },
        {
          $group: {
            _id: '$courseId',
            attempts: { $sum: 1 },
            earned: { $sum: '$marks' },
            possible: { $sum: '$maxMarks' },
            questions: { $addToSet: '$questionId' },
          },
        },
      ]),
      Course.find().sort({ level: 1, courseCode: 1 }).lean(),
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.total]));
    const mineMap = new Map(mine.map((m) => [String(m._id), m]));
    res.json({
      courses: courses
        .filter((c) => countMap.has(String(c._id)))
        .map((c) => {
          const m = mineMap.get(String(c._id));
          return {
            _id: c._id,
            courseCode: c.courseCode,
            courseTitle: c.courseTitle,
            level: c.level,
            semester: c.semester,
            total: countMap.get(String(c._id)),
            seen: m ? m.questions.length : 0,
            attempts: m ? m.attempts : 0,
            percentage: m && m.possible ? round1((m.earned / m.possible) * 100) : null,
          };
        }),
    });
  })
);

// A random question for this course. Ones the student has not tried come first.
router.get(
  '/next',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { courseId } = req.query;
    if (!isId(courseId)) return res.status(400).json({ message: 'Choose a course' });
    const course = await Course.findById(courseId).lean();
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const total = await TheoryQuestion.countDocuments({ courseId });
    if (!total) return res.status(404).json({ message: 'No theory questions for this course yet' });

    const seenIds = await TheoryAttempt.distinct('questionId', { userId: req.user._id, courseId });
    const exclude = String(req.query.exclude || '');
    const notExcluded = isId(exclude) ? { _id: { $ne: oid(exclude) } } : {};

    let pool = await TheoryQuestion.aggregate([
      { $match: { courseId: oid(courseId), _id: { $nin: seenIds }, ...notExcluded } },
      { $sample: { size: 1 } },
    ]);
    const allDone = pool.length === 0 && seenIds.length >= total;
    if (!pool.length) {
      // everything has been tried: start another round
      pool = await TheoryQuestion.aggregate([{ $match: { courseId: oid(courseId), ...notExcluded } }, { $sample: { size: 1 } }]);
      if (!pool.length) pool = await TheoryQuestion.aggregate([{ $match: { courseId: oid(courseId) } }, { $sample: { size: 1 } }]);
    }
    const q = pool[0];
    res.json({
      question: { _id: q._id, questionText: q.questionText, maxMarks: q.maxMarks, year: q.year || null },
      course: { _id: course._id, courseCode: course.courseCode, courseTitle: course.courseTitle },
      progress: { total, seen: seenIds.length, newRound: allDone },
    });
  })
);

// The model answer is only fetched when the student asks to see it
router.get(
  '/questions/:id/answer',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Question not found' });
    const q = await TheoryQuestion.findById(req.params.id).lean();
    if (!q) return res.status(404).json({ message: 'Question not found' });
    res.json({ modelAnswer: q.modelAnswer, explanation: q.explanation || '', maxMarks: q.maxMarks });
  })
);

// Save the student's own mark: full, partial (half) or missed
router.post(
  '/attempts',
  requireRole('student'),
  asyncHandler(async (req, res) => {
    const { questionId, rating } = req.body || {};
    if (!isId(questionId) || !(rating in RATINGS)) return res.status(400).json({ message: 'Invalid answer' });
    const q = await TheoryQuestion.findById(questionId).lean();
    if (!q) return res.status(404).json({ message: 'Question not found' });
    const attempt = await TheoryAttempt.create({
      userId: req.user._id,
      courseId: q.courseId,
      questionId: q._id,
      answerText: String(req.body.answerText || '').slice(0, MAX_ANSWER_CHARS),
      rating,
      maxMarks: q.maxMarks,
      marks: q.maxMarks * RATINGS[rating],
    });
    res.status(201).json({ marks: attempt.marks, maxMarks: attempt.maxMarks });
  })
);

module.exports = router;
