const mongoose = require('mongoose');

// One row each time a student answers a theory question and marks themselves.
const theoryAttemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'TheoryQuestion', required: true },
  answerText: { type: String, default: '' },
  rating: { type: String, enum: ['full', 'partial', 'missed'], required: true },
  maxMarks: { type: Number, required: true },
  marks: { type: Number, required: true }, // maxMarks x 1, x 0.5 or x 0
  date: { type: Date, default: Date.now },
});

module.exports = mongoose.model('TheoryAttempt', theoryAttemptSchema);
