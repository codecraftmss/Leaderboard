const express = require('express');
const { body, validationResult } = require('express-validator');
const { query, get, run } = require('../config/database-sqlite');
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

    const result = await run(
      'INSERT INTO projects (user_id, title, description, status) VALUES (?, ?, ?, ?)',
      [req.user.id, title, description, 'pending']
    );

    res.status(201).json({
      message: 'Project submitted successfully',
      projectId: result.id
    });
  } catch (error) {
    console.error('Submit project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's projects
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const projects = await query(`
      SELECT id, title, description, status, submitted_at, reviewed_at
      FROM projects
      WHERE user_id = ?
      ORDER BY submitted_at DESC
    `, [req.user.id]);

    res.json({ projects });
  } catch (error) {
    console.error('Get my projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all projects (admin only)
router.get('/all', [authenticateToken, requireAdmin], async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    let query_sql = `
      SELECT p.*, u.name as student_name, u.email as student_email,
             reviewer.name as reviewed_by_name
      FROM projects p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN users reviewer ON p.reviewed_by = reviewer.id
    `;
    
    let params = [];

    if (status) {
      query_sql += ' WHERE p.status = ?';
      params.push(status);
    }

    query_sql += ' ORDER BY p.submitted_at DESC';

    // Add pagination
    const offset = (page - 1) * limit;
    query_sql += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const projects = await query(query_sql, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM projects p JOIN users u ON p.user_id = u.id';
    let countParams = [];

    if (status) {
      countQuery += ' WHERE p.status = ?';
      countParams.push(status);
    }

    const countResult = await get(countQuery, countParams);
    const totalCount = parseInt(countResult.count);

    res.json({
      projects,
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
    const project = await get('SELECT id, status FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (project.status !== 'pending') {
      return res.status(400).json({ error: 'Project has already been reviewed' });
    }

    // Update project status
    await run(
      'UPDATE projects SET status = ?, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ? WHERE id = ?',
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
    let query_sql = `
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
      query_sql += ' WHERE user_id = ?';
      params.push(req.user.id);
    }

    const stats = await get(query_sql, params);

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
