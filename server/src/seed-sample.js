// Run with: npm run seed:sample   (optional, for trying the portal)
// Adds two SAMPLE courses with 10 questions each. Nothing is added unless you run this.
// Delete them from the admin panel when you start adding your real past questions.
require('dotenv').config();
const connectDB = require('./config/db');
const Course = require('./models/Course');
const Question = require('./models/Question');

const COURSES = [
  { courseCode: 'COM 111', courseTitle: 'Introduction to Computing', level: 'ND1', semester: 'First' },
  { courseCode: 'COM 112', courseTitle: 'Introduction to Computer Programming', level: 'ND1', semester: 'Second' },
];

// [question, A, B, C, D, correct, explanation]
const SAMPLES = {
  'COM 111': [
    ['Which part of the computer is regarded as its "brain"?', 'Monitor', 'CPU', 'Keyboard', 'Printer', 'B', 'The Central Processing Unit (CPU) executes instructions and controls the other components.'],
    ['Which of these is an input device?', 'Monitor', 'Speaker', 'Keyboard', 'Projector', 'C', 'A keyboard sends data into the computer, so it is an input device.'],
    ['How many bits make one byte?', '4', '8', '16', '32', 'B', 'One byte is made up of 8 bits.'],
    ['RAM is described as volatile memory because it...', 'cannot be written to', 'loses its content when power is off', 'stores data permanently', 'is slower than a hard disk', 'B', 'RAM needs power to hold data; its contents disappear when the computer is switched off.'],
    ['Which of the following is system software?', 'Microsoft Word', 'Operating system', 'Web browser', 'Video game', 'B', 'An operating system manages hardware and provides services to other programs, so it is system software.'],
    ['What is the binary equivalent of the decimal number 10?', '1010', '1001', '1100', '0110', 'A', '10 = 8 + 2, which is 1010 in binary.'],
    ['Which of these is an output device?', 'Scanner', 'Mouse', 'Microphone', 'Monitor', 'D', 'A monitor displays information from the computer, so it is an output device.'],
    ['What is the smallest unit of data in a computer?', 'Byte', 'Bit', 'Nibble', 'Word', 'B', 'A bit (binary digit) is either 0 or 1 and is the smallest unit of data.'],
    ['A program that translates a whole high-level program into machine code at once is called a...', 'Compiler', 'Interpreter', 'Assembler', 'Editor', 'A', 'A compiler translates the entire source program before it is run; an interpreter translates line by line.'],
    ['Which of these is a web browser?', 'Windows', 'Google Chrome', 'Linux', 'Oracle', 'B', 'Google Chrome is a web browser used to access websites.'],
  ],
  'COM 112': [
    ['A step-by-step procedure for solving a problem is called a/an...', 'Algorithm', 'Compiler', 'Variable', 'Syntax', 'A', 'An algorithm is a finite, ordered set of steps for solving a problem.'],
    ['In a flowchart, the diamond-shaped symbol represents...', 'Start or stop', 'Input or output', 'Decision', 'Process', 'C', 'The diamond is used for decisions, where the flow branches on yes/no.'],
    ['Which of the following is a looping construct?', 'while', 'switch', 'return', 'import', 'A', '"while" repeats a block of code as long as its condition is true.'],
    ['An error caused by breaking the rules of a programming language is a...', 'Logic error', 'Syntax error', 'Runtime error', 'Hardware error', 'B', 'Syntax errors occur when the code does not follow the rules of the language.'],
    ['A variable is best described as...', 'a named storage location for data', 'a type of loop', 'an output device', 'a programming language', 'A', 'A variable is a named location in memory that holds a value that can change.'],
    ['Which operator is used to test equality in C, Java and JavaScript?', '=', '==', '=>', '!=', 'B', '"=" assigns a value, while "==" compares two values for equality.'],
    ['In C, the index of the first element of an array is...', '1', '0', '-1', 'any number', 'B', 'Array indexing in C starts at 0.'],
    ['Pseudocode is...', 'machine code', 'an informal, English-like description of an algorithm', 'a type of compiler', 'a database language', 'B', 'Pseudocode describes an algorithm in plain, structured language without strict syntax.'],
    ['Which data type is normally used to store whole numbers?', 'float', 'char', 'int', 'string', 'C', '"int" stores integers (whole numbers).'],
    ['The process of finding and fixing errors in a program is called...', 'Compiling', 'Debugging', 'Linking', 'Formatting', 'B', 'Debugging means locating and correcting bugs in a program.'],
  ],
};

async function run() {
  await connectDB();
  for (const c of COURSES) {
    let course = await Course.findOne({ courseCode: c.courseCode });
    if (!course) course = await Course.create(c);
    const count = await Question.countDocuments({ courseId: course._id });
    if (count > 0) {
      console.log(`${c.courseCode} already has questions, skipped`);
      continue;
    }
    const docs = (SAMPLES[c.courseCode] || []).map(([questionText, a, b, cc, d, correctAnswer, explanation]) => ({
      courseId: course._id,
      questionText,
      optionA: a,
      optionB: b,
      optionC: cc,
      optionD: d,
      correctAnswer,
      explanation,
    }));
    if (docs.length) await Question.insertMany(docs);
    console.log(`${c.courseCode}: added ${docs.length} sample questions`);
  }
  console.log('Sample content added');
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
