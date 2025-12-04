const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, get, run } = require('../config/database-sqlite');
const { authenticateToken, requireAdmin, requireStudent } = require('../middleware/auth');

const router = express.Router();

// Get all quizzes
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT q.*, u.name as created_by_name,
             COUNT(qu.id) as question_count
      FROM quizzes q
      LEFT JOIN users u ON q.created_by = u.id
      LEFT JOIN questions qu ON q.id = qu.quiz_id
      GROUP BY q.id, u.name
      ORDER BY q.created_at DESC
    `);

    res.json({ quizzes: result.rows });
  } catch (error) {
    console.error('Get quizzes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get quiz by ID with questions
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const quizId = req.params.id;

    // Get quiz details
    const quizResult = await pool.query(`
      SELECT q.*, u.name as created_by_name
      FROM quizzes q
      LEFT JOIN users u ON q.created_by = u.id
      WHERE q.id = $1
    `, [quizId]);

    if (quizResult.rows.length === 0) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    // Get questions for the quiz
    const questionsResult = await pool.query(`
      SELECT id, text, choices, correct_choice_id
      FROM questions
      WHERE quiz_id = $1
      ORDER BY id
    `, [quizId]);

    const quiz = quizResult.rows[0];
    quiz.questions = questionsResult.rows;

    res.json({ quiz });
  } catch (error) {
    console.error('Get quiz error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new quiz (admin only)
router.post('/', [
  authenticateToken,
  requireAdmin,
  body('title').trim().isLength({ min: 1 }).withMessage('Title is required'),
  body('description').optional().trim(),
  body('questions').isArray({ min: 1 }).withMessage('At least one question is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, description, questions } = req.body;

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Create quiz
      const quizResult = await client.query(
        'INSERT INTO quizzes (title, description, created_by) VALUES ($1, $2, $3) RETURNING id',
        [title, description, req.user.id]
      );

      const quizId = quizResult.rows[0].id;

      // Insert questions
      for (const question of questions) {
        await client.query(
          'INSERT INTO questions (quiz_id, text, choices, correct_choice_id) VALUES ($1, $2, $3, $4)',
          [quizId, question.text, JSON.stringify(question.choices), question.correct_choice_id]
        );
      }

      await client.query('COMMIT');

      res.status(201).json({
        message: 'Quiz created successfully',
        quizId
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Create quiz error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Attempt quiz (students only)
router.post('/:id/attempt', [
  authenticateToken,
  requireStudent,
  body('answers').isArray().withMessage('Answers array is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const quizId = req.params.id;
    const { answers } = req.body;

    // Check if user already attempted this quiz
    const existingAttempt = await pool.query(
      'SELECT id FROM quiz_attempts WHERE user_id = $1 AND quiz_id = $2',
      [req.user.id, quizId]
    );

    if (existingAttempt.rows.length > 0) {
      return res.status(400).json({ error: 'Quiz already attempted' });
    }

    // Get quiz questions
    const questionsResult = await pool.query(
      'SELECT id, correct_choice_id FROM questions WHERE quiz_id = $1',
      [quizId]
    );

    if (questionsResult.rows.length === 0) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    const questions = questionsResult.rows;
    let correctCount = 0;

    // Calculate score
    answers.forEach(answer => {
      const question = questions.find(q => q.id === answer.question_id);
      if (question && question.correct_choice_id === answer.choice_id) {
        correctCount++;
      }
    });

    const score = Math.round((correctCount / questions.length) * 100);

    // Save attempt
    const attemptResult = await pool.query(
      'INSERT INTO quiz_attempts (user_id, quiz_id, score, correct_count, total_questions) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [req.user.id, quizId, score, correctCount, questions.length]
    );

    res.json({
      message: 'Quiz submitted successfully',
      attemptId: attemptResult.rows[0].id,
      score,
      correctCount,
      totalQuestions: questions.length
    });
  } catch (error) {
    console.error('Quiz attempt error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's quiz attempts
router.get('/attempts/my', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT qa.*, q.title as quiz_title, q.description as quiz_description
      FROM quiz_attempts qa
      JOIN quizzes q ON qa.quiz_id = q.id
      WHERE qa.user_id = $1
      ORDER BY qa.attempted_at DESC
    `, [req.user.id]);

    res.json({ attempts: result.rows });
  } catch (error) {
    console.error('Get attempts error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get quiz statistics (admin only)
router.get('/:id/stats', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const quizId = req.params.id;

    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) as total_attempts,
        AVG(score) as average_score,
        MAX(score) as highest_score,
        MIN(score) as lowest_score
      FROM quiz_attempts
      WHERE quiz_id = $1
    `, [quizId]);

    const attemptsResult = await pool.query(`
      SELECT u.name, qa.score, qa.attempted_at
      FROM quiz_attempts qa
      JOIN users u ON qa.user_id = u.id
      WHERE qa.quiz_id = $1
      ORDER BY qa.score DESC, qa.attempted_at ASC
    `, [quizId]);

    res.json({
      stats: statsResult.rows[0],
      attempts: attemptsResult.rows
    });
  } catch (error) {
    console.error('Get quiz stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;