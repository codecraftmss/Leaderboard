const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireStudent } = require('../middleware/auth');

const router = express.Router();

// Daily check-in
router.post('/checkin', [
  authenticateToken,
  requireStudent,
  body('date').optional().isISO8601().withMessage('Valid date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const checkInDate = req.body.date || new Date().toISOString().split('T')[0];

    // Check if already checked in today
    const existingCheckIn = await pool.query(
      'SELECT id FROM attendance WHERE user_id = $1 AND date = $2',
      [req.user.id, checkInDate]
    );

    if (existingCheckIn.rows.length > 0) {
      return res.status(400).json({ error: 'Already checked in for this date' });
    }

    // Record attendance
    await pool.query(
      'INSERT INTO attendance (user_id, date, present) VALUES ($1, $2, true)',
      [req.user.id, checkInDate]
    );

    // Update streak
    await updateStreak(req.user.id, checkInDate);

    res.json({
      message: 'Check-in successful',
      date: checkInDate
    });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's attendance record
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    let query = `
      SELECT date, present, created_at
      FROM attendance
      WHERE user_id = $1
    `;
    let params = [req.user.id];

    if (start_date && end_date) {
      query += ' AND date BETWEEN $2 AND $3';
      params.push(start_date, end_date);
    }

    query += ' ORDER BY date DESC';

    const result = await pool.query(query, params);

    // Calculate attendance percentage
    const totalDays = result.rows.length;
    const presentDays = result.rows.filter(record => record.present).length;
    const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    res.json({
      records: result.rows,
      stats: {
        totalDays,
        presentDays,
        attendancePercentage
      }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get attendance statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { period = '30' } = req.query; // Default to last 30 days
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_days,
        COUNT(CASE WHEN present = true THEN 1 END) as present_days,
        ROUND(
          COUNT(CASE WHEN present = true THEN 1 END) * 100.0 / COUNT(*), 2
        ) as attendance_percentage
      FROM attendance
      WHERE user_id = $1 AND date >= $2
    `, [req.user.id, startDate.toISOString().split('T')[0]]);

    const stats = result.rows[0];

    res.json({
      period: parseInt(period),
      stats: {
        totalDays: parseInt(stats.total_days),
        presentDays: parseInt(stats.present_days),
        attendancePercentage: parseFloat(stats.attendance_percentage) || 0
      }
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to update streak
const updateStreak = async (userId, checkInDate) => {
  try {
    const streakResult = await pool.query(
      'SELECT streak_count, last_active_date FROM streaks WHERE user_id = $1',
      [userId]
    );

    if (streakResult.rows.length === 0) {
      // Initialize streak
      await pool.query(
        'INSERT INTO streaks (user_id, streak_count, last_active_date) VALUES ($1, 1, $2)',
        [userId, checkInDate]
      );
    } else {
      const { streak_count, last_active_date } = streakResult.rows[0];
      const lastActive = new Date(last_active_date);
      const currentDate = new Date(checkInDate);
      const daysDiff = Math.floor((currentDate - lastActive) / (1000 * 60 * 60 * 24));

      let newStreakCount = streak_count;

      if (daysDiff === 1) {
        // Consecutive day - increment streak
        newStreakCount = streak_count + 1;
      } else if (daysDiff > 1) {
        // Gap in days - reset streak
        newStreakCount = 1;
      }
      // If daysDiff === 0, it's the same day, don't change streak

      await pool.query(
        'UPDATE streaks SET streak_count = $1, last_active_date = $2, updated_at = CURRENT_TIMESTAMP WHERE user_id = $3',
        [newStreakCount, checkInDate, userId]
      );
    }
  } catch (error) {
    console.error('Update streak error:', error);
  }
};

module.exports = router;