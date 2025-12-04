const express = require('express');
const { query, get } = require('../config/database-sqlite');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get leaderboard (top 10 students)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const leaderboard = await query(`
      WITH user_scores AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = 1 THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.role = 'student'
        GROUP BY u.id, u.name, u.email, s.streak_count
      )
      SELECT 
        id,
        name,
        email,
        mcq_points,
        attendance_points,
        project_points,
        streak_points,
        (mcq_points + attendance_points + project_points + streak_points) as total_points
      FROM user_scores
      ORDER BY total_points DESC, name ASC
      LIMIT ?
    `, [limit]);

    // Add medal emojis for top 3
    const leaderboardWithMedals = leaderboard.map((user, index) => {
      let medal = '';
      if (index === 0) medal = '🥇';
      else if (index === 1) medal = '🥈';
      else if (index === 2) medal = '🥉';
      
      return {
        ...user,
        medal,
        rank: index + 1
      };
    });

    res.json({ leaderboard: leaderboardWithMedals });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user's rank and progress
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await get(`
      WITH user_scores AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = 1 THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.id = ?
        GROUP BY u.id, u.name, u.email, s.streak_count
      ),
      all_ranked_users AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = 1 THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.role = 'student'
        GROUP BY u.id, u.name, u.email, s.streak_count
      )
      SELECT 
        COUNT(*) + 1 as rank,
        us.name,
        us.email,
        us.mcq_points,
        us.attendance_points,
        us.project_points,
        us.streak_points,
        (us.mcq_points + us.attendance_points + us.project_points + us.streak_points) as total_points
      FROM user_scores us
      CROSS JOIN all_ranked_users aru
      WHERE us.id = ? AND aru.total_points > (us.mcq_points + us.attendance_points + us.project_points + us.streak_points)
    `, [userId, userId]);

    if (!user) {
      return res.status(404).json({ error: 'User not found in leaderboard' });
    }

    const totalPoints = user.mcq_points + user.attendance_points + user.project_points + user.streak_points;
    const pointsToNextRank = Math.max(0, 10); // Simplified for now
    const motivationalMessage = user.rank === 1 ? 
      '🏆 You\'re the champion! Keep up the excellent work!' : 
      `Keep going — ${pointsToNextRank} points to next rank!`;

    res.json({
      user: {
        rank: user.rank,
        name: user.name,
        email: user.email,
        totalPoints,
        breakdown: {
          mcqPoints: user.mcq_points,
          attendancePoints: user.attendance_points,
          projectPoints: user.project_points,
          streakPoints: user.streak_points
        },
        progress: {
          pointsToNextRank,
          nextRankPoints: totalPoints + pointsToNextRank,
          progressPercentage: Math.round((totalPoints / (totalPoints + pointsToNextRank)) * 100)
        },
        motivationalMessage
      }
    });
  } catch (error) {
    console.error('Get user rank error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
