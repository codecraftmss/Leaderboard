const express = require('express');
const { body, validationResult } = require('express-validator');
const { pool } = require('../config/database');
const { authenticateToken, requireAdmin, requireStudent } = require('../middleware/auth');

const router = express.Router();

// Submit project (students only)
router.post('/', [
  authenticateToken,
  requireStudent,
  body('title').trim().isLength({ min: 1 }).withMessage('Title is required'),
  body('description').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, description } = req.body;

    const result = await pool.query(
      'INSERT INTO projects (user_id, title, description, status) VALUES ($1, $2, $3, $4) RETURNING id',
      [req.user.id, title, description, 'pending']
    );

    res.status(201).json({
      message: 'Project submitted successfully',
      projectId: result.rows[0].id
    });
  } catch (error) {
    console.error('Submit project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's projects
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, title, description, status, submitted_at, reviewed_at
      FROM projects
      WHERE user_id = $1
      ORDER BY submitted_at DESC
    `, [req.user.id]);

    res.json({ projects: result.rows });
  } catch (error) {
    console.error('Get my projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all projects (admin only)
router.get('/all', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    let query = `
      SELECT p.*, u.name as student_name, u.email as student_email,
             reviewer.name as reviewed_by_name
      FROM projects p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN users reviewer ON p.reviewed_by = reviewer.id
    `;
    
    let params = [];
    let paramCount = 0;

    if (status) {
      query += ` WHERE p.status = $${++paramCount}`;
      params.push(status);
    }

    query += ' ORDER BY p.submitted_at DESC';

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM projects p JOIN users u ON p.user_id = u.id';
    let countParams = [];
    let countParamCount = 0;

    if (status) {
      countQuery += ` WHERE p.status = $${++countParamCount}`;
      countParams.push(status);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);

    res.json({
      projects: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Get all projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update project status (admin only)
router.put('/:id/status', [
  authenticateToken,
  requireAdmin,
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected'),
  body('feedback').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const projectId = req.params.id;
    const { status, feedback } = req.body;

    // Check if project exists
    const projectResult = await pool.query(
      'SELECT id, status FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (projectResult.rows[0].status !== 'pending') {
      return res.status(400).json({ error: 'Project has already been reviewed' });
    }

    // Update project status
    await pool.query(
      'UPDATE projects SET status = $1, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = $2 WHERE id = $3',
      [status, req.user.id, projectId]
    );

    res.json({
      message: `Project ${status} successfully`,
      projectId
    });
  } catch (error) {
    console.error('Update project status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get project statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT 
        COUNT(*) as total_projects,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_projects,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_projects,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_projects
      FROM projects
    `;
    let params = [];

    // If not admin, only show user's projects
    if (req.user.role !== 'admin') {
      query += ' WHERE user_id = $1';
      params.push(req.user.id);
    }

    const result = await pool.query(query, params);
    const stats = result.rows[0];

    res.json({
      stats: {
        totalProjects: parseInt(stats.total_projects),
        pendingProjects: parseInt(stats.pending_projects),
        approvedProjects: parseInt(stats.approved_projects),
        rejectedProjects: parseInt(stats.rejected_projects)
      }
    });
  } catch (error) {
    console.error('Get project stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;