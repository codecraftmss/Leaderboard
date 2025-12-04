const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, get, run } = require('../config/database-sqlite');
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
    const existingCheckIn = await get(
      'SELECT id FROM attendance WHERE user_id = ? AND date = ?',
      [req.user.id, checkInDate]
    );

    if (existingCheckIn) {
      return res.status(400).json({ error: 'Already checked in for this date' });
    }

    // Record attendance
    await run(
      'INSERT INTO attendance (user_id, date, present) VALUES (?, ?, 1)',
      [req.user.id, checkInDate]
    );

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
    
    let query_sql = `
      SELECT date, present, created_at
      FROM attendance
      WHERE user_id = ?
    `;
    let params = [req.user.id];

    if (start_date && end_date) {
      query_sql += ' AND date BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    query_sql += ' ORDER BY date DESC';

    const records = await query(query_sql, params);

    // Calculate attendance percentage
    const totalDays = records.length;
    const presentDays = records.filter(record => record.present).length;
    const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

    res.json({
      records,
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
    const { period = '30' } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const stats = await get(`
      SELECT 
        COUNT(*) as total_days,
        COUNT(CASE WHEN present = 1 THEN 1 END) as present_days,
        ROUND(
          COUNT(CASE WHEN present = 1 THEN 1 END) * 100.0 / COUNT(*), 2
        ) as attendance_percentage
      FROM attendance
      WHERE user_id = ? AND date >= ?
    `, [req.user.id, startDate.toISOString().split('T')[0]]);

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

module.exports = router;
