const express = require('express');
const { db } = require('../db/database');
const { verifyToken } = require('../middleware/auth');
const { adminOnly } = require('../middleware/adminOnly');

const router = express.Router();
router.use(verifyToken, adminOnly);

router.get('/stats', (req, res) => {
  const totalUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role != 'admin'").get();
  const activeUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role != 'admin' AND is_active = 1").get();
  const profilesCreated = db.prepare('SELECT COUNT(*) as count FROM profiles WHERE synthesized_profile IS NOT NULL').get();
  const jobAnalyses = db.prepare('SELECT COUNT(*) as count FROM job_analyses').get();

  res.json({
    totalUsers: totalUsers.count,
    activeUsers: activeUsers.count,
    profilesCreated: profilesCreated.count,
    jobAnalyses: jobAnalyses.count,
  });
});

router.get('/users', (req, res) => {
  const users = db.prepare(
    "SELECT u.id, u.email, u.name, u.role, u.is_active, u.created_at, p.synthesized_profile IS NOT NULL as has_profile FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.role != 'admin' ORDER BY u.created_at DESC"
  ).all();
  res.json({ users });
});

router.put('/users/:id/deactivate', (req, res) => {
  const { id } = req.params;
  const user = db.prepare("SELECT id, role FROM users WHERE id = ?").get(id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.role === 'admin') return res.status(400).json({ error: 'Cannot deactivate admin' });

  db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(id);
  res.json({ success: true });
});

router.put('/users/:id/activate', (req, res) => {
  const { id } = req.params;
  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  db.prepare('UPDATE users SET is_active = 1 WHERE id = ?').run(id);
  res.json({ success: true });
});

module.exports = router;
