const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    // 'mcq' = four options, 'tf' = True/False statement (option A = True, option B = False)
    type: { type: String, enum: ['mcq', 'tf'], default: 'mcq', index: true },
    questionText: { type: String, required: true, trim: true },
    optionA: { type: String, required: true, trim: true },
    optionB: { type: String, required: true, trim: true },
    optionC: { type: String, default: '', trim: true },
    optionD: { type: String, default: '', trim: true },
    correctAnswer: { type: String, enum: ['A', 'B', 'C', 'D'], required: true, uppercase: true }, // for 'tf': A = True, B = False
    explanation: { type: String, default: '', trim: true },
    year: { type: Number },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);
