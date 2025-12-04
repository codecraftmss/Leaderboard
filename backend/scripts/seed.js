const bcrypt = require('bcryptjs');
const { pool } = require('./config/database');

const seedData = async () => {
  try {
    console.log('Starting seed data creation...');

    // Create admin user
    const adminPasswordHash = await bcrypt.hash('admin123', 12);
    const adminResult = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      ['Admin User', 'admin@eduleaderboard.com', adminPasswordHash, 'admin']
    );
    const adminId = adminResult.rows[0].id;

    // Create demo students
    const students = [
      { name: 'Riya Sharma', email: 'riya@example.com', password: 'student123' },
      { name: 'Aditya Kumar', email: 'aditya@example.com', password: 'student123' },
      { name: 'Priya Patel', email: 'priya@example.com', password: 'student123' },
      { name: 'Rahul Singh', email: 'rahul@example.com', password: 'student123' },
      { name: 'Sneha Gupta', email: 'sneha@example.com', password: 'student123' }
    ];

    const studentIds = [];
    for (const student of students) {
      const passwordHash = await bcrypt.hash(student.password, 12);
      const result = await pool.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
        [student.name, student.email, passwordHash, 'student']
      );
      studentIds.push(result.rows[0].id);
    }

    // Initialize streaks for all students
    for (const studentId of studentIds) {
      await pool.query(
        'INSERT INTO streaks (user_id, streak_count, last_active_date) VALUES ($1, $2, $3)',
        [studentId, Math.floor(Math.random() * 15) + 1, new Date().toISOString().split('T')[0]]
      );
    }

    // Create sample quizzes
    const quizzes = [
      {
        title: 'JavaScript Fundamentals',
        description: 'Test your knowledge of basic JavaScript concepts',
        questions: [
          {
            text: 'What is the correct way to declare a variable in JavaScript?',
            choices: ['var name = "John"', 'variable name = "John"', 'v name = "John"', 'declare name = "John"'],
            correct_choice_id: 0
          },
          {
            text: 'Which method is used to add an element to the end of an array?',
            choices: ['push()', 'pop()', 'shift()', 'unshift()'],
            correct_choice_id: 0
          },
          {
            text: 'What does the === operator do?',
            choices: ['Assigns a value', 'Compares values and types', 'Compares only values', 'Checks if undefined'],
            correct_choice_id: 1
          }
        ]
      },
      {
        title: 'React Basics',
        description: 'Basic React concepts and components',
        questions: [
          {
            text: 'What is JSX?',
            choices: ['A JavaScript library', 'A syntax extension for JavaScript', 'A CSS framework', 'A database'],
            correct_choice_id: 1
          },
          {
            text: 'Which hook is used to manage state in functional components?',
            choices: ['useEffect', 'useState', 'useContext', 'useReducer'],
            correct_choice_id: 1
          }
        ]
      }
    ];

    const quizIds = [];
    for (const quiz of quizzes) {
      const quizResult = await pool.query(
        'INSERT INTO quizzes (title, description, created_by) VALUES ($1, $2, $3) RETURNING id',
        [quiz.title, quiz.description, adminId]
      );
      const quizId = quizResult.rows[0].id;
      quizIds.push(quizId);

      // Insert questions
      for (const question of quiz.questions) {
        await pool.query(
          'INSERT INTO questions (quiz_id, text, choices, correct_choice_id) VALUES ($1, $2, $3, $4)',
          [quizId, question.text, JSON.stringify(question.choices), question.correct_choice_id]
        );
      }
    }

    // Create sample quiz attempts
    for (let i = 0; i < studentIds.length; i++) {
      const studentId = studentIds[i];
      
      // Random quiz attempts
      for (const quizId of quizIds) {
        const correctCount = Math.floor(Math.random() * 3) + 1; // 1-3 correct answers
        const totalQuestions = quizId === quizIds[0] ? 3 : 2; // Based on quiz
        const score = Math.round((correctCount / totalQuestions) * 100);

        await pool.query(
          'INSERT INTO quiz_attempts (user_id, quiz_id, score, correct_count, total_questions) VALUES ($1, $2, $3, $4, $5)',
          [studentId, quizId, score, correctCount, totalQuestions]
        );
      }
    }

    // Create sample attendance records (last 30 days)
    const today = new Date();
    for (let i = 0; i < 30; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      for (const studentId of studentIds) {
        // Random attendance (80% chance of being present)
        const present = Math.random() > 0.2;
        await pool.query(
          'INSERT INTO attendance (user_id, date, present) VALUES ($1, $2, $3)',
          [studentId, dateStr, present]
        );
      }
    }

    // Create sample projects
    const projectTitles = [
      'E-commerce Website',
      'Mobile App Design',
      'Data Analysis Project',
      'Machine Learning Model',
      'Web Scraping Tool',
      'API Development',
      'Database Design',
      'UI/UX Portfolio'
    ];

    for (let i = 0; i < studentIds.length; i++) {
      const studentId = studentIds[i];
      const numProjects = Math.floor(Math.random() * 3) + 1; // 1-3 projects per student

      for (let j = 0; j < numProjects; j++) {
        const title = projectTitles[Math.floor(Math.random() * projectTitles.length)];
        const statuses = ['pending', 'approved', 'rejected'];
        const status = statuses[Math.floor(Math.random() * statuses.length)];

        await pool.query(
          'INSERT INTO projects (user_id, title, description, status) VALUES ($1, $2, $3, $4)',
          [studentId, title, `Description for ${title}`, status]
        );
      }
    }

    console.log('Seed data created successfully!');
    console.log('Admin credentials: admin@eduleaderboard.com / admin123');
    console.log('Student credentials: riya@example.com / student123 (and similar for others)');
    
  } catch (error) {
    console.error('Error creating seed data:', error);
    throw error;
  }
};

// Run seed if called directly
if (require.main === module) {
  seedData()
    .then(() => {
      console.log('Seeding completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = seedData;