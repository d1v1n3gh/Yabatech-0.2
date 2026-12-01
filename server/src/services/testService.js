const Result = require('../models/Result');
const TestSession = require('../models/TestSession');

const PASS_MARK = 50;
const GRACE_MS = 20 * 1000; // time allowed for the browser's auto-submit to arrive after expiry
const LETTERS = ['A', 'B', 'C', 'D'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findResultBySession(sessionId) {
  for (let i = 0; i < 8; i++) {
    const r = await Result.findOne({ sessionId });
    if (r) return r;
    await sleep(250); // another request may still be writing it
  }
  return null;
}

/**
 * Grades a session ON THE SERVER and stores the Result.
 * Safe to call more than once: only the first call grades, later calls return the same Result.
 */
async function finalizeSession(session, finalAnswers) {
  if (session.status === 'submitted') return findResultBySession(session._id);

  const now = new Date();
  const set = { status: 'submitted', submittedAt: now };

  // Accept the browser's last answers only while the test is running (plus a short grace).
  const withinGrace = now.getTime() <= session.expiresAt.getTime() + GRACE_MS;
  if (finalAnswers && typeof finalAnswers === 'object' && withinGrace) {
    const valid = new Set(session.questions.map((q) => String(q.questionId)));
    for (const [qid, sel] of Object.entries(finalAnswers)) {
      if (valid.has(qid) && LETTERS.includes(sel)) set[`answers.${qid}`] = sel;
    }
  }

  // Atomic switch active -> submitted so a double-click / auto-submit race grades only once.
  const updated = await TestSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    { $set: set },
    { new: true }
  );
  if (!updated) return findResultBySession(session._id);

  const answers = updated.answers || {};
  let score = 0;
  const detail = updated.questions.map((q) => {
    const selected = answers[String(q.questionId)] || null;
    const isCorrect = selected === q.correctAnswer;
    if (isCorrect) score += 1;
    return { questionId: q.questionId, selected, isCorrect };
  });

  const total = updated.questions.length;
  const percentage = total ? Math.round((score / total) * 1000) / 10 : 0;
  const endMs = Math.min(now.getTime(), updated.expiresAt.getTime());
  const timeSpent = Math.max(0, Math.round((endMs - updated.startedAt.getTime()) / 1000));

  try {
    return await Result.create({
      userId: updated.userId,
      courseId: updated.courseId,
      courseCode: updated.courseCode,
      courseTitle: updated.courseTitle,
      sessionId: updated._id,
      score,
      totalQuestions: total,
      percentage,
      passed: percentage >= PASS_MARK,
      answers: detail,
      timeSpent,
      date: now,
    });
  } catch (err) {
    if (err.code === 11000) return findResultBySession(updated._id);
    // Could not save the result: re-open the session so the student can try submitting again.
    await TestSession.updateOne({ _id: updated._id }, { $set: { status: 'active' } });
    throw err;
  }
}

module.exports = { finalizeSession, PASS_MARK, GRACE_MS, LETTERS };
