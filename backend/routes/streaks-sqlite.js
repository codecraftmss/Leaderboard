const express = require('express');
const { query, get, run } = require('../config/database-sqlite');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Update streak heartbeat
router.post('/heartbeat', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    // Check if user has checked in today
    const attendance = await get(
      'SELECT id FROM attendance WHERE user_id = ? AND date = ?',
      [userId, today]
    );

    if (!attendance) {
      return res.status(400).json({ 
        error: 'Please check in first to update your streak',
        message: 'Daily check-in required to maintain streak'
      });
    }

    // Get current streak
    const streak = await get(
      'SELECT streak_count, last_active_date FROM streaks WHERE user_id = ?',
      [userId]
    );

    if (!streak) {
      // Initialize streak
      await run(
        'INSERT INTO streaks (user_id, streak_count, last_active_date) VALUES (?, 1, ?)',
        [userId, today]
      );

      res.json({
        message: 'Streak initialized',
        streakCount: 1,
        lastActiveDate: today
      });
    } else {
      const { streak_count, last_active_date } = streak;
      const lastActive = new Date(last_active_date);
      const currentDate = new Date(today);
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

      await run(
        'UPDATE streaks SET streak_count = ?, last_active_date = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
        [newStreakCount, today, userId]
      );

      res.json({
        message: 'Streak updated',
        streakCount: newStreakCount,
        lastActiveDate: today,
        daysDiff
      });
    }
  } catch (error) {
    console.error('Streak heartbeat error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's streak information
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const streak = await get(
      'SELECT streak_count, last_active_date, updated_at FROM streaks WHERE user_id = ?',
      [userId]
    );

    if (!streak) {
      return res.json({
        streakCount: 0,
        lastActiveDate: null,
        updatedAt: null,
        badges: []
      });
    }

    const { streak_count, last_active_date, updated_at } = streak;

    // Calculate badges based on streak milestones
    const badges = [];
    if (streak_count >= 7) badges.push({ name: 'Week Warrior', days: 7 });
    if (streak_count >= 30) badges.push({ name: 'Monthly Master', days: 30 });
    if (streak_count >= 100) badges.push({ name: 'Century Champion', days: 100 });
    if (streak_count >= 365) badges.push({ name: 'Year Legend', days: 365 });

    res.json({
      streakCount: streak_count,
      lastActiveDate: last_active_date,
      updatedAt: updated_at,
      badges
    });
  } catch (error) {
    console.error('Get streak error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get streak leaderboard
router.get('/leaderboard', authenticateToken, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const leaderboard = await query(`
      SELECT u.name, s.streak_count, s.last_active_date
      FROM streaks s
      JOIN users u ON s.user_id = u.id
      WHERE s.streak_count > 0
      ORDER BY s.streak_count DESC, s.last_active_date DESC
      LIMIT ?
    `, [limit]);

    res.json({ leaderboard });
  } catch (error) {
    console.error('Get streak leaderboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get streak statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user's streak stats
    const userStreak = await get(
      'SELECT streak_count, last_active_date FROM streaks WHERE user_id = ?',
      [userId]
    );

    // Get global stats
    const globalStats = await get(`
      SELECT 
        COUNT(*) as total_users_with_streaks,
        AVG(streak_count) as average_streak,
        MAX(streak_count) as highest_streak
      FROM streaks
      WHERE streak_count > 0
    `);

    res.json({
      userStreak: {
        streakCount: userStreak ? userStreak.streak_count : 0,
        lastActiveDate: userStreak ? userStreak.last_active_date : null
      },
      globalStats: {
        totalUsersWithStreaks: parseInt(globalStats.total_users_with_streaks),
        averageStreak: parseFloat(globalStats.average_streak) || 0,
        highestStreak: parseInt(globalStats.highest_streak) || 0
      }
    });
  } catch (error) {
    console.error('Get streak stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
