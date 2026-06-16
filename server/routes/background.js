const express = require('express');
const { db } = require('../db/database');
const { verifyToken } = require('../middleware/auth');
const { chatMessage, synthesizeProfile } = require('../services/claude');

const router = express.Router();
router.use(verifyToken);

function getOrCreateProfile(userId) {
  let profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
  if (!profile) {
    db.prepare('INSERT INTO profiles (user_id, conversation) VALUES (?, ?)').run(userId, '[]');
    profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
  }
  return profile;
}

router.get('/conversation', (req, res) => {
  const profile = getOrCreateProfile(req.user.id);
  res.json({ conversation: JSON.parse(profile.conversation) });
});

router.post('/message', async (req, res) => {
  const { message } = req.body;
  if (!message?.trim()) return res.status(400).json({ error: 'Message is required' });

  const profile = getOrCreateProfile(req.user.id);
  const history = JSON.parse(profile.conversation);

  history.push({ role: 'user', content: message.trim() });

  try {
    const reply = await chatMessage(history);
    history.push({ role: 'assistant', content: reply });

    db.prepare(
      'UPDATE profiles SET conversation = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
    ).run(JSON.stringify(history), req.user.id);

    res.json({ reply, messageCount: history.length });
  } catch (err) {
    console.error('Claude error:', err);
    res.status(502).json({ error: 'Failed to get response from AI. Check your API key.' });
  }
});

router.post('/start', async (req, res) => {
  const profile = getOrCreateProfile(req.user.id);
  const history = JSON.parse(profile.conversation);

  if (history.length > 0) {
    return res.json({ reply: null, conversation: history });
  }

  try {
    const opener = await chatMessage([
      { role: 'user', content: "Hi, I'm ready to build my profile." }
    ]);

    const newHistory = [
      { role: 'user', content: "Hi, I'm ready to build my profile." },
      { role: 'assistant', content: opener }
    ];

    db.prepare(
      'UPDATE profiles SET conversation = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
    ).run(JSON.stringify(newHistory), req.user.id);

    res.json({ reply: opener, conversation: newHistory });
  } catch (err) {
    console.error('Claude error:', err);
    res.status(502).json({ error: 'Failed to start conversation. Check your API key.' });
  }
});

router.post('/synthesize', async (req, res) => {
  const profile = getOrCreateProfile(req.user.id);
  const history = JSON.parse(profile.conversation);

  const userMessages = history.filter(m => m.role === 'user').length;
  if (userMessages < 6) {
    return res.status(400).json({ error: 'Please answer more questions before saving your profile.' });
  }

  try {
    const synthesized = await synthesizeProfile(history);

    db.prepare(
      'UPDATE profiles SET synthesized_profile = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
    ).run(synthesized, req.user.id);

    res.json({ synthesizedProfile: synthesized });
  } catch (err) {
    console.error('Synthesize error:', err);
    res.status(502).json({ error: 'Failed to synthesize profile. Check your API key.' });
  }
});

router.delete('/reset', (req, res) => {
  db.prepare(
    'UPDATE profiles SET conversation = ?, synthesized_profile = NULL, updated_at = datetime(\'now\') WHERE user_id = ?'
  ).run('[]', req.user.id);
  res.json({ success: true });
});

module.exports = router;
