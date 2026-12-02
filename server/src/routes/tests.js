const express = require('express');
const mongoose = require('mongoose');
const Course = require('../models/Course');
const Question = require('../models/Question');
const TestSession = require('../models/TestSession');
const { auth, requireRole } = require('../middleware/auth');
const { asyncHandler, shuffle } = require('../utils/helpers');
const { finalizeSession, GRACE_MS, LETTERS } = require('../services/testService');

const router = express.Router();
router.use(auth, requireRole('student'));

const QUESTION_COUNTS = [10, 20, 40];
const DURATIONS = [10, 20, 30];

const isExpiredForGood = (s) => Date.now() > s.expiresAt.getTime() + GRACE_MS;

// Start a new test: random questions, shuffled order, shuffled options.
router.post(
  '/start',
  asyncHandler(async (req, res) => {
    const { courseId } = req.body || {};
    const n = Number(req.body?.numQuestions);
    const mins = Number(req.body?.durationMins);
    if (!QUESTION_COUNTS.includes(n)) return res.status(400).json({ message: 'Choose 10, 20 or 40 questions' });
    if (!DURATIONS.includes(mins)) return res.status(400).json({ message: 'Choose 10, 20 or 30 minutes' });
    if (!mongoose.isValidObjectId(courseId)) return res.status(400).json({ message: 'Choose a course' });

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ message: 'Course not found' });

    // One running test per student. Tests abandoned long ago are graded automatically first.
    const existing = await TestSession.findOne({ userId: req.user._id, status: 'active' });
    if (existing) {
      if (isExpiredForGood(existing)) await finalizeSession(existing, null);
      else
        return res.status(409).json({
          message: 'You have an unfinished test. Resume it before starting a new one.',
          sessionId: existing._id,
        });
    }

    const available = await Question.countDocuments({ courseId: course._id, type: { $ne: 'tf' } });
    if (!available) return res.status(400).json({ message: 'No questions have been added for this course yet' });

    const size = Math.min(n, available);
    const picked = await Question.aggregate([{ $match: { courseId: course._id, type: { $ne: 'tf' } } }, { $sample: { size } }]);

    const questions = shuffle(picked).map((q) => ({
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

    const startedAt = new Date();
    try {
      const session = await TestSession.create({
        userId: req.user._id,
        courseId: course._id,
        courseCode: course.courseCode,
        courseTitle: course.courseTitle,
        questions,
        answers: {},
        durationSec: mins * 60,
        startedAt,
        expiresAt: new Date(startedAt.getTime() + mins * 60 * 1000),
      });
      res.status(201).json({ sessionId: session._id, totalQuestions: size });
    } catch (err) {
      if (err.code === 11000) {
        const running = await TestSession.findOne({ userId: req.user._id, status: 'active' });
        return res.status(409).json({
          message: 'You have an unfinished test. Resume it before starting a new one.',
          sessionId: running?._id,
        });
      }
      throw err;
    }
  })
);

// Is there a running test? (used for the "Resume" banner)
router.get(
  '/active',
  asyncHandler(async (req, res) => {
    const session = await TestSession.findOne({ userId: req.user._id, status: 'active' });
    if (!session) return res.json({ active: null });
    if (isExpiredForGood(session)) {
      await finalizeSession(session, null);
      return res.json({ active: null });
    }
    res.json({
      active: {
        sessionId: session._id,
        courseCode: session.courseCode,
        courseTitle: session.courseTitle,
        expiresAt: session.expiresAt,
        serverNow: new Date(),
        totalQuestions: session.questions.length,
      },
    });
  })
);

// Load a test (used on first open AND after a page refresh). Never includes correct answers.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Test not found' });
    const session = await TestSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Test not found' });

    if (session.status === 'active' && isExpiredForGood(session)) {
      const result = await finalizeSession(session, null);
      return res.json({ status: 'submitted', resultId: result?._id });
    }
    if (session.status === 'submitted') {
      const result = await finalizeSession(session, null); // returns the stored result
      return res.json({ status: 'submitted', resultId: result?._id });
    }

    res.json({
      id: session._id,
      status: session.status,
      courseCode: session.courseCode,
      courseTitle: session.courseTitle,
      durationSec: session.durationSec,
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
      serverNow: new Date(),
      answers: session.answers || {},
      questions: session.questions.map((q) => ({
        id: q.questionId,
        text: q.questionText,
        options: q.options.map((o) => ({ key: o.key, text: o.text })),
      })),
    });
  })
);

// Save one answer as the student picks it, so a refresh never loses progress.
router.put(
  '/:id/answer',
  asyncHandler(async (req, res) => {
    const { questionId, selected } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(questionId) || !LETTERS.includes(selected)) {
      return res.status(400).json({ message: 'Invalid answer' });
    }
    const out = await TestSession.updateOne(
      {
        _id: req.params.id,
        userId: req.user._id,
        status: 'active',
        expiresAt: { $gt: new Date() },
        'questions.questionId': questionId,
      },
      { $set: { [`answers.${questionId}`]: selected } }
    );
    if (!out.matchedCount) return res.status(409).json({ message: 'This test is no longer accepting answers' });
    res.json({ ok: true });
  })
);

// Submit (manual or auto when the timer hits 0). Grading happens here, on the server.
router.post(
  '/:id/submit',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Test not found' });
    const session = await TestSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Test not found' });

    const result = await finalizeSession(session, req.body?.answers);
    if (!result) return res.status(500).json({ message: 'Could not save your result. Please try again.' });
    res.json({ resultId: result._id });
  })
);

module.exports = router;
