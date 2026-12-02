const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const Question = require('../models/Question');
const Course = require('../models/Course');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, escapeRegex } = require('../utils/helpers');

const router = express.Router();
router.use(auth, requireRole('admin'));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const DIFFICULTIES = ['easy', 'medium', 'hard'];

// Validates one question (used by the form and by each CSV row).
// Two kinds: 'mcq' (four options) and 'tf' (True/False; correctAnswer may be True, False, T, F, A or B).
function cleanQuestion(src) {
  const str = (v) => String(v ?? '').trim();
  const rawType = str(src.type).toLowerCase().replace(/[\s_/-]/g, '');
  const looksTF = !str(src.optionC) && !str(src.optionD) && /^(true|false|t|f)$/i.test(str(src.correctAnswer));
  const isTF = ['tf', 'truefalse', 'trueorfalse', 'alternative'].includes(rawType) || (!rawType && looksTF);

  const data = {
    type: isTF ? 'tf' : 'mcq',
    questionText: str(src.questionText),
    optionA: isTF ? 'True' : str(src.optionA),
    optionB: isTF ? 'False' : str(src.optionB),
    optionC: isTF ? '' : str(src.optionC),
    optionD: isTF ? '' : str(src.optionD),
    correctAnswer: str(src.correctAnswer).toUpperCase(),
    explanation: str(src.explanation),
  };
  if (isTF) {
    const a = data.correctAnswer;
    data.correctAnswer = a === 'TRUE' || a === 'T' || a === 'A' ? 'A' : a === 'FALSE' || a === 'F' || a === 'B' ? 'B' : a;
    if (!data.questionText) return { error: 'questionText is required' };
    if (!['A', 'B'].includes(data.correctAnswer)) return { error: 'For a true/false question, correctAnswer must be True or False' };
  } else {
    for (const k of ['questionText', 'optionA', 'optionB', 'optionC', 'optionD']) {
      if (!data[k]) return { error: `${k} is required` };
    }
    if (!['A', 'B', 'C', 'D'].includes(data.correctAnswer)) {
      return { error: 'correctAnswer must be A, B, C or D' };
    }
  }
  const year = str(src.year);
  if (year) {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1980 || y > 2100) return { error: 'year must be a valid year' };
    data.year = y;
  }
  const diff = str(src.difficulty).toLowerCase();
  data.difficulty = DIFFICULTIES.includes(diff) ? diff : 'medium';
  return { data };
}

// List (filter by course, search text, paginate)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = {};
    if (req.query.courseId) {
      if (!mongoose.isValidObjectId(req.query.courseId)) return res.json({ questions: [], total: 0, page: 1, pages: 1 });
      filter.courseId = req.query.courseId;
    }
    if (req.query.search) filter.questionText = new RegExp(escapeRegex(req.query.search.trim()), 'i');

    const [questions, total] = await Promise.all([
      Question.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('courseId', 'courseCode courseTitle')
        .lean(),
      Question.countDocuments(filter),
    ]);
    res.json({ questions, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

// Bulk upload from CSV. Defined before /:id routes.
router.post(
  '/bulk',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    if (!mongoose.isValidObjectId(courseId) || !(await Course.exists({ _id: courseId }))) {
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

    const required = ['questiontext', 'correctanswer'];
    const missing = required.filter((k) => !(k in records[0]));
    if (missing.length) {
      return res.status(400).json({
        message: 'CSV is missing columns. Expected: type, questionText, optionA, optionB, optionC, optionD, correctAnswer, explanation',
      });
    }

    const docs = [];
    const errors = [];
    records.forEach((r, i) => {
      const { error, data } = cleanQuestion({
        type: r.type,
        questionText: r.questiontext,
        optionA: r.optiona,
        optionB: r.optionb,
        optionC: r.optionc,
        optionD: r.optiond,
        correctAnswer: r.correctanswer,
        explanation: r.explanation,
        year: r.year,
        difficulty: r.difficulty,
      });
      if (error) errors.push({ row: i + 2, message: error }); // +2: header is row 1
      else docs.push({ ...data, courseId });
    });

    if (docs.length) await Question.insertMany(docs);
    res.status(201).json({ inserted: docs.length, skipped: errors.length, errors: errors.slice(0, 50) });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    if (!mongoose.isValidObjectId(courseId) || !(await Course.exists({ _id: courseId }))) {
      return res.status(400).json({ message: 'Choose a valid course' });
    }
    const { error, data } = cleanQuestion(req.body || {});
    if (error) return res.status(400).json({ message: error });
    const question = await Question.create({ ...data, courseId });
    res.status(201).json({ question });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Question not found' });
    const { courseId } = req.body || {};
    if (!mongoose.isValidObjectId(courseId) || !(await Course.exists({ _id: courseId }))) {
      return res.status(400).json({ message: 'Choose a valid course' });
    }
    const { error, data } = cleanQuestion(req.body || {});
    if (error) return res.status(400).json({ message: error });
    const update = { ...data, courseId };
    if (data.year === undefined) update.$unset = { year: 1 }; // lets the admin clear the year
    const question = await Question.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json({ question });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Question not found' });
    const q = await Question.findByIdAndDelete(req.params.id);
    if (!q) return res.status(404).json({ message: 'Question not found' });
    res.json({ message: 'Question deleted' });
  })
);

module.exports = router;
