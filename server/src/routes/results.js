const express = require('express');
const mongoose = require('mongoose');
const Result = require('../models/Result');
const TestSession = require('../models/TestSession');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(auth, requireRole('student'));

const LIST_FIELDS = 'courseId courseCode courseTitle score totalQuestions percentage passed timeSpent date';

// Dashboard numbers + the 5 most recent results
router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const [agg, recent] = await Promise.all([
      Result.aggregate([
        { $match: { userId: req.user._id } },
        {
          $group: {
            _id: null,
            testsTaken: { $sum: 1 },
            averageScore: { $avg: '$percentage' },
            bestScore: { $max: '$percentage' },
            passed: { $sum: { $cond: ['$passed', 1, 0] } },
          },
        },
      ]),
      Result.find({ userId: req.user._id }).sort({ date: -1 }).limit(5).select(LIST_FIELDS).lean(),
    ]);
    const s = agg[0];
    res.json({
      stats: {
        testsTaken: s?.testsTaken || 0,
        averageScore: s ? Math.round(s.averageScore * 10) / 10 : 0,
        bestScore: s ? s.bestScore : 0,
        passRate: s ? Math.round((s.passed / s.testsTaken) * 100) : 0,
      },
      recent,
    });
  })
);

// Full history (newest first)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const results = await Result.find({ userId: req.user._id }).sort({ date: -1 }).select(LIST_FIELDS).lean();
    res.json({ results });
  })
);

// One result + question-by-question review (with explanations)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Result not found' });
    const result = await Result.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!result) return res.status(404).json({ message: 'Result not found' });

    const session = await TestSession.findById(result.sessionId).lean();
    const answerMap = new Map(result.answers.map((a) => [String(a.questionId), a]));

    const review = (session?.questions || []).map((q, i) => {
      const a = answerMap.get(String(q.questionId));
      return {
        number: i + 1,
        questionText: q.questionText,
        options: q.options, // [{ key, text }] in the order the student saw them
        selected: a?.selected || null,
        correctAnswer: q.correctAnswer,
        isCorrect: !!a?.isCorrect,
        explanation: q.explanation || '',
      };
    });

    const { answers, ...summary } = result;
    res.json({ result: summary, review });
  })
);

module.exports = router;
