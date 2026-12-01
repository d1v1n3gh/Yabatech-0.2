const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    courseCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    courseTitle: { type: String, required: true, trim: true },
    level: { type: String, enum: ['ND1', 'ND2', 'HND1', 'HND2'], required: true },
    semester: { type: String, enum: ['First', 'Second'], required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Course', courseSchema);
