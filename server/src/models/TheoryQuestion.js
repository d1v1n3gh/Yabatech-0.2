const mongoose = require('mongoose');

// Theory questions are separate from the multiple choice Question collection.
// Students answer them by themselves and mark themselves against the model answer.
const theoryQuestionSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    questionText: { type: String, required: true, trim: true },
    modelAnswer: { type: String, required: true, trim: true },
    maxMarks: { type: Number, default: 1, min: 0.5, max: 100 },
    explanation: { type: String, default: '', trim: true },
    year: { type: Number, min: 1980, max: 2100 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TheoryQuestion', theoryQuestionSchema);
