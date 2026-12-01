const mongoose = require('mongoose');
const { Schema } = mongoose;

const answerSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question' },
    selected: { type: String, default: null }, // 'A'-'D' (original letter) or null if skipped
    isCorrect: { type: Boolean, default: false },
  },
  { _id: false }
);

const resultSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  // Snapshot so history still reads well if a course is renamed or deleted
  courseCode: String,
  courseTitle: String,
  sessionId: { type: Schema.Types.ObjectId, ref: 'TestSession', unique: true },
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  percentage: { type: Number, required: true },
  passed: { type: Boolean, required: true },
  answers: [answerSchema],
  timeSpent: { type: Number, required: true }, // seconds
  date: { type: Date, default: Date.now, index: true },
});

module.exports = mongoose.model('Result', resultSchema);
