const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

// Create SQLite database
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Database initialization
const initializeDatabase = async () => {
  try {
    console.log('Initializing SQLite database...');

    // Create tables
    await new Promise((resolve, reject) => {
      db.serialize(() => {
        // Users table
        db.run(`
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'student',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Quizzes table
        db.run(`
          CREATE TABLE IF NOT EXISTS quizzes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            created_by INTEGER REFERENCES users(id),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Questions table
        db.run(`
          CREATE TABLE IF NOT EXISTS questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            quiz_id INTEGER REFERENCES quizzes(id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            choices TEXT NOT NULL,
            correct_choice_id INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Quiz attempts table
        db.run(`
          CREATE TABLE IF NOT EXISTS quiz_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id),
            quiz_id INTEGER REFERENCES quizzes(id),
            score INTEGER NOT NULL DEFAULT 0,
            correct_count INTEGER NOT NULL DEFAULT 0,
            total_questions INTEGER NOT NULL DEFAULT 0,
            attempted_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Attendance table
        db.run(`
          CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id),
            date DATE NOT NULL,
            present BOOLEAN DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, date)
          )
        `);

        // Projects table
        db.run(`
          CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id),
            title TEXT NOT NULL,
            description TEXT,
            status TEXT DEFAULT 'pending',
            submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            reviewed_at DATETIME,
            reviewed_by INTEGER REFERENCES users(id)
          )
        `);

        // Streaks table
        db.run(`
          CREATE TABLE IF NOT EXISTS streaks (
            user_id INTEGER PRIMARY KEY REFERENCES users(id),
            streak_count INTEGER DEFAULT 0,
            last_active_date DATE DEFAULT CURRENT_DATE,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `, (err) => {
          if (err) {
            console.error('Error creating streaks table:', err);
            reject(err);
          } else {
            console.log('Database tables created successfully');
            resolve();
          }
        });
      });
    });

    // Insert seed data
    await insertSeedData();
    
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
};

const insertSeedData = async () => {
  try {
    // Check if data already exists
    const userCount = await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
        if (err) reject(err);
        else resolve(row.count);
      });
    });

    if (userCount > 0) {
      console.log('Seed data already exists, skipping...');
      return;
    }

    console.log('Inserting seed data...');

    // Insert admin user
    const adminPasswordHash = await bcrypt.hash('admin123', 12);
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        ['Admin User', 'admin@eduleaderboard.com', adminPasswordHash, 'admin'],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    // Insert demo students
    const students = [
      { name: 'Riya Sharma', email: 'riya@example.com' },
      { name: 'Aditya Kumar', email: 'aditya@example.com' },
      { name: 'Priya Patel', email: 'priya@example.com' },
      { name: 'Rahul Singh', email: 'rahul@example.com' },
      { name: 'Sneha Gupta', email: 'sneha@example.com' }
    ];

    const studentPasswordHash = await bcrypt.hash('student123', 12);
    const studentIds = [];

    for (const student of students) {
      const studentId = await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
          [student.name, student.email, studentPasswordHash, 'student'],
          function(err) {
            if (err) reject(err);
            else resolve(this.lastID);
          }
        );
      });
      studentIds.push(studentId);

      // Initialize streak
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO streaks (user_id, streak_count, last_active_date) VALUES (?, ?, ?)',
          [studentId, Math.floor(Math.random() * 15) + 1, new Date().toISOString().split('T')[0]],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    // Create sample quizzes
    const quiz1Id = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO quizzes (title, description, created_by) VALUES (?, ?, ?)',
        ['JavaScript Fundamentals', 'Test your knowledge of basic JavaScript concepts', 1],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    const quiz2Id = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO quizzes (title, description, created_by) VALUES (?, ?, ?)',
        ['React Basics', 'Basic React concepts and components', 1],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    // Insert sample questions
    const questions = [
      { quiz_id: quiz1Id, text: 'What is the correct way to declare a variable in JavaScript?', choices: JSON.stringify(['var name = "John"', 'variable name = "John"', 'v name = "John"', 'declare name = "John"']), correct_choice_id: 0 },
      { quiz_id: quiz1Id, text: 'Which method is used to add an element to the end of an array?', choices: JSON.stringify(['push()', 'pop()', 'shift()', 'unshift()']), correct_choice_id: 0 },
      { quiz_id: quiz1Id, text: 'What does the === operator do?', choices: JSON.stringify(['Assigns a value', 'Compares values and types', 'Compares only values', 'Checks if undefined']), correct_choice_id: 1 },
      { quiz_id: quiz2Id, text: 'What is JSX?', choices: JSON.stringify(['A JavaScript library', 'A syntax extension for JavaScript', 'A CSS framework', 'A database']), correct_choice_id: 1 },
      { quiz_id: quiz2Id, text: 'Which hook is used to manage state in functional components?', choices: JSON.stringify(['useEffect', 'useState', 'useContext', 'useReducer']), correct_choice_id: 1 }
    ];

    for (const question of questions) {
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO questions (quiz_id, text, choices, correct_choice_id) VALUES (?, ?, ?, ?)',
          [question.quiz_id, question.text, question.choices, question.correct_choice_id],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    // Create sample quiz attempts
    const attempts = [
      { user_id: studentIds[0], quiz_id: quiz1Id, score: 100, correct_count: 3, total_questions: 3 },
      { user_id: studentIds[0], quiz_id: quiz2Id, score: 50, correct_count: 1, total_questions: 2 },
      { user_id: studentIds[1], quiz_id: quiz1Id, score: 67, correct_count: 2, total_questions: 3 },
      { user_id: studentIds[1], quiz_id: quiz2Id, score: 100, correct_count: 2, total_questions: 2 },
      { user_id: studentIds[2], quiz_id: quiz1Id, score: 33, correct_count: 1, total_questions: 3 },
      { user_id: studentIds[3], quiz_id: quiz1Id, score: 100, correct_count: 3, total_questions: 3 },
      { user_id: studentIds[4], quiz_id: quiz1Id, score: 67, correct_count: 2, total_questions: 3 }
    ];

    for (const attempt of attempts) {
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO quiz_attempts (user_id, quiz_id, score, correct_count, total_questions) VALUES (?, ?, ?, ?, ?)',
          [attempt.user_id, attempt.quiz_id, attempt.score, attempt.correct_count, attempt.total_questions],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    // Create sample attendance records
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      for (const studentId of studentIds) {
        const present = Math.random() > 0.2;
        await new Promise((resolve, reject) => {
          db.run(
            'INSERT OR IGNORE INTO attendance (user_id, date, present) VALUES (?, ?, ?)',
            [studentId, dateStr, present ? 1 : 0],
            (err) => {
              if (err) reject(err);
              else resolve();
            }
          );
        });
      }
    }

    // Create sample projects
    const projects = [
      { user_id: studentIds[0], title: 'E-commerce Website', description: 'A full-stack e-commerce application built with React and Node.js', status: 'approved' },
      { user_id: studentIds[0], title: 'Mobile App Design', description: 'UI/UX design for a mobile fitness tracking app', status: 'pending' },
      { user_id: studentIds[1], title: 'Data Analysis Project', description: 'Analysis of sales data using Python and pandas', status: 'approved' },
      { user_id: studentIds[1], title: 'Machine Learning Model', description: 'Predictive model for customer churn analysis', status: 'rejected' },
      { user_id: studentIds[2], title: 'Web Scraping Tool', description: 'Tool to scrape product information from e-commerce sites', status: 'approved' },
      { user_id: studentIds[3], title: 'API Development', description: 'RESTful API for a task management system', status: 'pending' },
      { user_id: studentIds[4], title: 'Database Design', description: 'Database schema design for a library management system', status: 'approved' }
    ];

    for (const project of projects) {
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO projects (user_id, title, description, status) VALUES (?, ?, ?, ?)',
          [project.user_id, project.title, project.description, project.status],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    console.log('Seed data inserted successfully!');
    console.log('Admin credentials: admin@eduleaderboard.com / admin123');
    console.log('Student credentials: riya@example.com / student123');

  } catch (error) {
    console.error('Error inserting seed data:', error);
    throw error;
  }
};

// SQLite query wrapper
const query = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

module.exports = {
  db,
  initializeDatabase,
  query,
  get,
  run
};
