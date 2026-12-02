const express = require('express');
const mongoose = require('mongoose');
const Course = require('../models/Course');
const Question = require('../models/Question');
const TheoryQuestion = require('../models/TheoryQuestion');
const ExamSession = require('../models/ExamSession');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, shuffle } = require('../utils/helpers');

const router = express.Router();
router.use(auth, requireRole('student'));

const MINUTES = [15, 30, 60, 90, 120, 150, 180]; // 180 minutes (3 hours) is the longest
const GRACE_MS = 15 * 1000;
const MAX_ANSWER_CHARS = 3000;
const RATINGS = { full: 1, partial: 0.5, missed: 0 };
const PAPER = { objective: 20, trueFalse: 20, theory: 5 }; // the usual paper
const isId = (v) => mongoose.isValidObjectId(v);
const oid = (v) => new mongoose.Types.ObjectId(String(v));
const round1 = (n) => Math.round(n * 10) / 10;

const clampCount = (v, max) => {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
};

// Marks for sections A and B (one mark each). Worked out from the stored answers any time it is needed.
function autoScores(s) {
  const a = s.answers || {};
  const count = (list) => list.filter((q) => a[String(q.questionId)] === q.correctAnswer).length;
  return { objectiveScore: count(s.objective), trueFalseScore: count(s.trueFalse) };
}
const totalMarksOf = (s) => s.objective.length + s.trueFalse.length + s.theory.reduce((n, q) => n + q.maxMarks, 0);

async function saveFinal(s) {
  const { objectiveScore, trueFalseScore } = autoScores(s);
  const totalMarks = totalMarksOf(s);
  const score = objectiveScore + trueFalseScore + s.theoryScore;
  await ExamSession.updateOne(
    { _id: s._id },
    {
      $set: {
        status: 'marked',
        markedAt: new Date(),
        objectiveScore,
        trueFalseScore,
        totalMarks,
        score,
        percentage: totalMarks ? round1((score / totalMarks) * 100) : 0,
      },
    }
  );
}

// Close the writing phase. Only the first call wins, so a double-click or auto-submit race does it once.
async function closeWriting(s, finalAnswers, endedAt) {
  const set = { status: 'submitted', submittedAt: endedAt };
  if (finalAnswers && typeof finalAnswers === 'object' && Date.now() <= s.expiresAt.getTime() + GRACE_MS) {
    const known = new Map();
    for (const q of [...s.objective, ...s.trueFalse]) known.set(String(q.questionId), 'choice');
    for (const q of s.theory) known.set(String(q.questionId), 'text');
    for (const [qid, v] of Object.entries(finalAnswers)) {
      const kind = known.get(qid);
      if (kind === 'choice' && ['A', 'B', 'C', 'D'].includes(v)) set[`answers.${qid}`] = v;
      if (kind === 'text' && typeof v === 'string') set[`answers.${qid}`] = v.slice(0, MAX_ANSWER_CHARS);
    }
  }
  const updated = await ExamSession.findOneAndUpdate({ _id: s._id, status: 'active' }, { $set: set }, { new: true });
  const current = updated || (await ExamSession.findById(s._id));
  // No theory questions in this paper: nothing left to mark, so finish straight away
  if (updated && !updated.theory.length) {
    await saveFinal(updated);
    return ExamSession.findById(s._id);
  }
  return current;
}

async function settle(s) {
  if (s.status === 'active' && Date.now() >= s.expiresAt.getTime() + GRACE_MS) return closeWriting(s, null, s.expiresAt);
  return s;
}

const summary = (s) => ({
  _id: s._id,
  courseCode: s.courseCode,
  courseTitle: s.courseTitle,
  status: s.status,
  durationMins: s.durationMins,
  startedAt: s.startedAt,
  counts: { objective: s.objective.length, trueFalse: s.trueFalse.length, theory: s.theory.length },
  score: s.score,
  totalMarks: s.totalMarks,
  percentage: s.percentage,
});

// What can be set for each course
router.get(
  '/options',
  asyncHandler(async (req, res) => {
    const [courses, obj, tf, th] = await Promise.all([
      Course.find().sort({ courseCode: 1 }).lean(),
      Question.aggregate([{ $match: { type: { $ne: 'tf' } } }, { $group: { _id: '$courseId', n: { $sum: 1 } } }]),
      Question.aggregate([{ $match: { type: 'tf' } }, { $group: { _id: '$courseId', n: { $sum: 1 } } }]),
      TheoryQuestion.aggregate([{ $group: { _id: '$courseId', n: { $sum: 1 } } }]),
    ]);
    const map = (arr) => new Map(arr.map((x) => [String(x._id), x.n]));
    const [o, t, h] = [map(obj), map(tf), map(th)];
    res.json({
      minutes: MINUTES,
      paper: PAPER,
      courses: courses
        .map((c) => ({
          _id: c._id,
          courseCode: c.courseCode,
          courseTitle: c.courseTitle,
          objective: o.get(String(c._id)) || 0,
          trueFalse: t.get(String(c._id)) || 0,
          theory: h.get(String(c._id)) || 0,
        }))
        .filter((c) => c.objective + c.trueFalse + c.theory > 0),
    });
  })
);

router.post(
  '/start',
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    const durationMins = Number(req.body?.durationMins);
    if (!isId(courseId)) return res.status(400).json({ message: 'Choose a course' });
    if (!MINUTES.includes(durationMins)) return res.status(400).json({ message: 'Choose a time from 15 minutes to 3 hours' });
    const want = {
      objective: clampCount(req.body?.objective ?? PAPER.objective, 100),
      trueFalse: clampCount(req.body?.trueFalse ?? PAPER.trueFalse, 100),
      theory: clampCount(req.body?.theory ?? PAPER.theory, 20),
    };
    if (!want.objective && !want.trueFalse && !want.theory) return res.status(400).json({ message: 'Choose at least one question' });

    let running = await ExamSession.findOne({ userId: req.user._id, status: 'active' });
    if (running) running = await settle(running);
    if (running && running.status === 'active') {
      return res.status(409).json({ message: 'You already have an exam running. Go back to it first.', sessionId: running._id });
    }

    const course = await Course.findById(courseId).lean();
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const sample = (Model, match, n) => (n ? Model.aggregate([{ $match: match }, { $sample: { size: n } }]) : []);
    const [obj, tf, th] = await Promise.all([
      sample(Question, { courseId: course._id, type: { $ne: 'tf' } }, want.objective),
      sample(Question, { courseId: course._id, type: 'tf' }, want.trueFalse),
      sample(TheoryQuestion, { courseId: course._id }, want.theory),
    ]);
    if (!obj.length && !tf.length && !th.length) {
      return res.status(400).json({ message: 'No questions have been added for this course yet' });
    }

    const objective = shuffle(obj).map((q) => ({
      questionId: q._id,
      questionText: q.questionText,
      options: shuffle([
        { key: 'A', text: q.optionA },
        { key: 'B', text: q.optionB },
        { key: 'C', text: q.optionC },
        { key: 'D', text: q.optionD },
      ]),
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    }));
    const trueFalse = shuffle(tf).map((q) => ({
      questionId: q._id,
      questionText: q.questionText,
      options: [
        { key: 'A', text: 'True' },
        { key: 'B', text: 'False' },
      ],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    }));
    const theory = shuffle(th).map((q) => ({
      questionId: q._id,
      questionText: q.questionText,
      modelAnswer: q.modelAnswer,
      explanation: q.explanation || '',
      maxMarks: q.maxMarks,
    }));

    const now = Date.now();
    const session = await ExamSession.create({
      userId: req.user._id,
      courseId: course._id,
      courseCode: course.courseCode,
      courseTitle: course.courseTitle,
      objective,
      trueFalse,
      theory,
      durationMins,
      startedAt: new Date(now),
      expiresAt: new Date(now + durationMins * 60 * 1000),
    });
    session.totalMarks = totalMarksOf(session);
    await session.save();
    res.status(201).json({ sessionId: session._id });
  })
);

// An exam the student can go back to (writing, or waiting to be marked)
router.get(
  '/active',
  asyncHandler(async (req, res) => {
    let s = await ExamSession.findOne({ userId: req.user._id, status: { $in: ['active', 'submitted'] } }).sort({ startedAt: -1 });
    if (s) s = await settle(s);
    if (!s || s.status === 'marked') return res.json({ exam: null });
    res.json({ exam: { _id: s._id, status: s.status, courseCode: s.courseCode, remainingSec: Math.max(0, Math.round((s.expiresAt - Date.now()) / 1000)) } });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await ExamSession.find({ userId: req.user._id, status: 'marked' }).sort({ startedAt: -1 }).limit(50).lean();
    res.json({ exams: list.map(summary) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Exam not found' });
    let s = await ExamSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!s) return res.status(404).json({ message: 'Exam not found' });
    s = await settle(s);
    const base = { ...summary(s), answers: s.answers || {} };

    if (s.status === 'active') {
      // Never send correct answers or model answers while the exam is running
      const pub = (q) => ({ id: q.questionId, text: q.questionText, options: q.options.map((o) => ({ key: o.key, text: o.text })) });
      return res.json({
        exam: {
          ...base,
          remainingSec: Math.max(0, Math.round((s.expiresAt - Date.now()) / 1000)),
          objective: s.objective.map(pub),
          trueFalse: s.trueFalse.map(pub),
          theory: s.theory.map((q) => ({ id: q.questionId, text: q.questionText, maxMarks: q.maxMarks })),
        },
      });
    }
    const review = (q) => ({
      id: q.questionId,
      text: q.questionText,
      options: q.options.map((o) => ({ key: o.key, text: o.text })),
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    });
    const auto = s.status === 'marked' ? { objectiveScore: s.objectiveScore, trueFalseScore: s.trueFalseScore } : autoScores(s);
    res.json({
      exam: {
        ...base,
        ...auto,
        totalMarks: totalMarksOf(s),
        theoryScore: s.theoryScore,
        ratings: s.ratings || {},
        objective: s.objective.map(review),
        trueFalse: s.trueFalse.map(review),
        theory: s.theory.map((q) => ({ id: q.questionId, text: q.questionText, maxMarks: q.maxMarks, modelAnswer: q.modelAnswer, explanation: q.explanation })),
      },
    });
  })
);

// Save one answer as it is picked or typed
router.put(
  '/:id/answer',
  asyncHandler(async (req, res) => {
    const { questionId, value } = req.body || {};
    if (!isId(req.params.id) || !isId(questionId) || typeof value !== 'string') return res.status(400).json({ message: 'Invalid answer' });
    const s = await ExamSession.findOne({ _id: req.params.id, userId: req.user._id, status: 'active' }).select('objective trueFalse theory expiresAt');
    if (!s || Date.now() >= s.expiresAt.getTime() + GRACE_MS) return res.status(409).json({ message: 'Time is up. This answer was not saved.' });

    const id = String(questionId);
    const isChoice = [...s.objective, ...s.trueFalse].some((q) => String(q.questionId) === id);
    const isText = s.theory.some((q) => String(q.questionId) === id);
    if (isChoice && !['A', 'B', 'C', 'D'].includes(value)) return res.status(400).json({ message: 'Invalid answer' });
    if (!isChoice && !isText) return res.status(400).json({ message: 'Invalid answer' });

    await ExamSession.updateOne(
      { _id: s._id, status: 'active' },
      { $set: { [`answers.${id}`]: isChoice ? value : value.slice(0, MAX_ANSWER_CHARS) } }
    );
    res.json({ saved: true });
  })
);

router.post(
  '/:id/submit',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Exam not found' });
    const s = await ExamSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!s) return res.status(404).json({ message: 'Exam not found' });
    if (s.status === 'active') await closeWriting(s, req.body?.answers, new Date());
    res.json({ submitted: true });
  })
);

// The student marks every theory question: full, partial (half) or missed
router.post(
  '/:id/mark',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) return res.status(404).json({ message: 'Exam not found' });
    let s = await ExamSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!s) return res.status(404).json({ message: 'Exam not found' });
    s = await settle(s);
    if (s.status === 'active') return res.status(409).json({ message: 'Finish writing first' });
    if (s.status === 'marked') return res.status(409).json({ message: 'This exam is already marked' });

    const ratings = req.body?.ratings || {};
    const clean = {};
    let theoryScore = 0;
    for (const q of s.theory) {
      const r = ratings[String(q.questionId)];
      if (!Object.prototype.hasOwnProperty.call(RATINGS, r)) return res.status(400).json({ message: 'Mark every theory question before you finish' });
      clean[String(q.questionId)] = r;
      theoryScore += q.maxMarks * RATINGS[r];
    }
    const locked = await ExamSession.findOneAndUpdate({ _id: s._id, status: 'submitted' }, { $set: { ratings: clean, theoryScore } }, { new: true });
    if (!locked) return res.status(409).json({ message: 'This exam is already marked' });
    await saveFinal(locked);
    const done = await ExamSession.findById(s._id);
    res.json({ score: done.score, totalMarks: done.totalMarks, percentage: done.percentage });
  })
);

module.exports = router;
