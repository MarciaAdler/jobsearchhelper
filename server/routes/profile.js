const express = require('express');
const { db } = require('../db/database');
const { verifyToken } = require('../middleware/auth');
const { editProfileByChat } = require('../services/claude');

const router = express.Router();
router.use(verifyToken);

router.get('/', (req, res) => {
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!profile) return res.json({ profile: null });

  const conversation = JSON.parse(profile.conversation);
  const userMessageCount = conversation.filter(m => m.role === 'user').length;

  res.json({
    profile: {
      synthesizedProfile: profile.synthesized_profile,
      conversationLength: userMessageCount,
      updatedAt: profile.updated_at,
      createdAt: profile.created_at,
    }
  });
});

router.put('/', (req, res) => {
  const { synthesizedProfile } = req.body;
  if (synthesizedProfile === undefined) {
    return res.status(400).json({ error: 'synthesizedProfile is required' });
  }

  const existing = db.prepare('SELECT id FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!existing) {
    db.prepare(
      'INSERT INTO profiles (user_id, conversation, synthesized_profile) VALUES (?, ?, ?)'
    ).run(req.user.id, '[]', synthesizedProfile);
  } else {
    db.prepare(
      'UPDATE profiles SET synthesized_profile = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
    ).run(synthesizedProfile, req.user.id);
  }

  res.json({ success: true });
});

router.post('/edit-chat', async (req, res) => {
  const { message, currentProfile } = req.body;
  if (!message?.trim()) return res.status(400).json({ error: 'message is required' });
  if (!currentProfile?.trim()) return res.status(400).json({ error: 'currentProfile is required' });

  try {
    const updatedProfile = await editProfileByChat(message.trim(), currentProfile);
    res.json({ updatedProfile });
  } catch (err) {
    console.error('Profile edit error:', err);
    res.status(502).json({ error: 'Failed to apply edit. Check your Claude connection.' });
  }
});

module.exports = router;
