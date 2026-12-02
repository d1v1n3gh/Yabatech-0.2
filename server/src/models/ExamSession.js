const mongoose = require('mongoose');
const { Schema } = mongoose;

// A full timed paper: Section A (objective), Section B (true/false), Section C (theory).
// Everything is copied in when the exam starts, so editing questions later cannot change a running exam.
// The server owns the clock (expiresAt).
const objSchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    questionText: { type: String, required: true },
    options: [{ _id: false, key: String, text: String }], // already shuffled (objective) or True/False
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const theorySchema = new Schema(
  {
    questionId: { type: Schema.Types.ObjectId, required: true },
    questionText: { type: String, required: true },
    modelAnswer: { type: String, required: true },
    explanation: { type: String, default: '' },
    maxMarks: { type: Number, required: true },
  },
  { _id: false }
);

const examSessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  courseCode: { type: String, required: true },
  courseTitle: { type: String, required: true },
  objective: [objSchema],
  trueFalse: [objSchema],
  theory: [theorySchema],
  answers: { type: Schema.Types.Mixed, default: {} }, // objective/tf: 'A'..'D'; theory: typed text
  ratings: { type: Schema.Types.Mixed, default: {} }, // theory: 'full' | 'partial' | 'missed'
  durationMins: { type: Number, required: true },
  startedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  // active = writing; submitted = waiting for the student to mark the theory; marked = finished
  status: { type: String, enum: ['active', 'submitted', 'marked'], default: 'active', index: true },
  submittedAt: Date,
  markedAt: Date,
  objectiveScore: { type: Number, default: 0 },
  trueFalseScore: { type: Number, default: 0 },
  theoryScore: { type: Number, default: 0 },
  score: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
});

module.exports = mongoose.model('ExamSession', examSessionSchema);
