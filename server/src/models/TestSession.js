const mongoose = require('mongoose');
const { Schema } = mongoose;

// One attempt at a test. The server owns the clock (expiresAt) and a frozen,
// already-shuffled snapshot of the questions, so refreshing the page, editing
// questions in the admin panel, or tampering in the browser cannot change a running test.
const optionSchema = new Schema(
  {
    key: { type: String, enum: ['A', 'B', 'C', 'D'], required: true }, // original letter
    text: { type: String, required: true },
  },
  { _id: false }
);

const sessionQuestionSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    questionText: { type: String, required: true },
    options: [optionSchema], // already shuffled
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const testSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    courseCode: String,
    courseTitle: String,
    questions: [sessionQuestionSchema],
    answers: { type: Schema.Types.Mixed, default: {} }, // { [questionId]: 'A' | 'B' | 'C' | 'D' }
    durationSec: { type: Number, required: true },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['active', 'submitted'], default: 'active' },
    submittedAt: Date,
  },
  { timestamps: true, minimize: false }
);

// A student can only have one running test at a time.
testSessionSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

module.exports = mongoose.model('TestSession', testSessionSchema);
