const express = require('express');
const { pool } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get leaderboard (top 10 students)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const result = await pool.query(`
      WITH user_scores AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          -- MCQ Score (correct answers * 1)
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          -- Attendance Score (percentage * 0.5)
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = true THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          -- Project Score (completed projects * 20)
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          -- Streak Score (streak days * 5)
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.role = 'student'
        GROUP BY u.id, u.name, u.email, s.streak_count
      ),
      ranked_users AS (
        SELECT 
          id,
          name,
          email,
          mcq_points,
          attendance_points,
          project_points,
          streak_points,
          (mcq_points + attendance_points + project_points + streak_points) as total_points,
          DENSE_RANK() OVER (ORDER BY (mcq_points + attendance_points + project_points + streak_points) DESC) as rank
        FROM user_scores
      )
      SELECT 
        rank,
        name,
        email,
        mcq_points,
        attendance_points,
        project_points,
        streak_points,
        total_points
      FROM ranked_users
      ORDER BY total_points DESC, name ASC
      LIMIT $1
    `, [limit]);

    // Add medal emojis for top 3
    const leaderboard = result.rows.map((user, index) => {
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

    res.json({ leaderboard });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user's rank and progress
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(`
      WITH user_scores AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          -- MCQ Score (correct answers * 1)
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          -- Attendance Score (percentage * 0.5)
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = true THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          -- Project Score (completed projects * 20)
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          -- Streak Score (streak days * 5)
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.id = $1
        GROUP BY u.id, u.name, u.email, s.streak_count
      ),
      all_ranked_users AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          -- MCQ Score
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          -- Attendance Score
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = true THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
              ELSE 0 
            END, 0
          ) as attendance_points,
          -- Project Score
          COALESCE(COUNT(CASE WHEN p.status = 'approved' THEN 1 END) * 20, 0) as project_points,
          -- Streak Score
          COALESCE(s.streak_count * 5, 0) as streak_points
        FROM users u
        LEFT JOIN quiz_attempts qa ON u.id = qa.user_id
        LEFT JOIN attendance a ON u.id = a.user_id
        LEFT JOIN projects p ON u.id = p.user_id
        LEFT JOIN streaks s ON u.id = s.user_id
        WHERE u.role = 'student'
        GROUP BY u.id, u.name, u.email, s.streak_count
      ),
      ranked_users AS (
        SELECT 
          id,
          name,
          email,
          mcq_points,
          attendance_points,
          project_points,
          streak_points,
          (mcq_points + attendance_points + project_points + streak_points) as total_points,
          DENSE_RANK() OVER (ORDER BY (mcq_points + attendance_points + project_points + streak_points) DESC) as rank
        FROM all_ranked_users
      )
      SELECT 
        rank,
        name,
        email,
        mcq_points,
        attendance_points,
        project_points,
        streak_points,
        total_points
      FROM ranked_users
      WHERE id = $1
    `, [userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found in leaderboard' });
    }

    const user = result.rows[0];

    // Get next rank user's points for progress calculation
    const nextRankResult = await pool.query(`
      WITH all_ranked_users AS (
        SELECT 
          u.id,
          u.name,
          u.email,
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = true THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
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
      ),
      ranked_users AS (
        SELECT 
          id,
          name,
          email,
          (mcq_points + attendance_points + project_points + streak_points) as total_points,
          DENSE_RANK() OVER (ORDER BY (mcq_points + attendance_points + project_points + streak_points) DESC) as rank
        FROM all_ranked_users
      )
      SELECT total_points
      FROM ranked_users
      WHERE rank = $1
      LIMIT 1
    `, [user.rank - 1]);

    const nextRankPoints = nextRankResult.rows.length > 0 ? nextRankResult.rows[0].total_points : user.total_points;
    const pointsToNextRank = Math.max(0, nextRankPoints - user.total_points);

    // Generate motivational message
    let motivationalMessage = '';
    if (user.rank === 1) {
      motivationalMessage = '🏆 You\'re the champion! Keep up the excellent work!';
    } else if (user.rank <= 3) {
      motivationalMessage = `🎉 Amazing! You're in ${user.rank === 2 ? '2nd' : '3rd'} place!`;
    } else {
      motivationalMessage = `Keep going — ${pointsToNextRank} points to next rank!`;
    }

    res.json({
      user: {
        rank: user.rank,
        name: user.name,
        email: user.email,
        totalPoints: user.total_points,
        breakdown: {
          mcqPoints: user.mcq_points,
          attendancePoints: user.attendance_points,
          projectPoints: user.project_points,
          streakPoints: user.streak_points
        },
        progress: {
          pointsToNextRank,
          nextRankPoints,
          progressPercentage: nextRankPoints > user.total_points ? 
            Math.round((user.total_points / nextRankPoints) * 100) : 100
        },
        motivationalMessage
      }
    });
  } catch (error) {
    console.error('Get user rank error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get leaderboard statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const statsResult = await pool.query(`
      WITH user_scores AS (
        SELECT 
          u.id,
          u.name,
          COALESCE(SUM(qa.correct_count), 0) as mcq_points,
          COALESCE(
            CASE 
              WHEN COUNT(a.id) > 0 THEN 
                ROUND((COUNT(CASE WHEN a.present = true THEN 1 END) * 100.0 / COUNT(a.id)) * 0.5, 2)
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
        GROUP BY u.id, u.name, s.streak_count
      )
      SELECT 
        COUNT(*) as total_students,
        AVG(mcq_points + attendance_points + project_points + streak_points) as average_points,
        MAX(mcq_points + attendance_points + project_points + streak_points) as highest_points,
        MIN(mcq_points + attendance_points + project_points + streak_points) as lowest_points
      FROM user_scores
    `);

    const stats = statsResult.rows[0];

    res.json({
      stats: {
        totalStudents: parseInt(stats.total_students),
        averagePoints: Math.round(parseFloat(stats.average_points) || 0),
        highestPoints: parseInt(stats.highest_points) || 0,
        lowestPoints: parseInt(stats.lowest_points) || 0
      }
    });
  } catch (error) {
    console.error('Get leaderboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;