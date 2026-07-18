const express = require('express');
const { db } = require('../db/database');
const { verifyToken } = require('../middleware/auth');
const {
  evaluateJobMatch,
  gapChatMessage,
  reEvaluateWithGaps,
  appendGapInfoToProfile,
} = require('../services/claude');

const router = express.Router();
router.use(verifyToken);

router.post('/', async (req, res) => {
  const { jobDescription, jobTitle, company } = req.body;
  if (!jobDescription?.trim()) {
    return res.status(400).json({ error: 'Job description is required' });
  }

  const profile = db.prepare('SELECT synthesized_profile FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!profile?.synthesized_profile) {
    return res.status(400).json({ error: 'Please complete your background profile first' });
  }

  try {
    const analysis = await evaluateJobMatch(
      profile.synthesized_profile,
      jobDescription,
      jobTitle,
      company
    );

    const result = db.prepare(
      'INSERT INTO job_analyses (user_id, job_title, company, job_description, match_analysis) VALUES (?, ?, ?, ?, ?)'
    ).run(req.user.id, jobTitle || null, company || null, jobDescription, JSON.stringify(analysis));

    res.json({ id: result.lastInsertRowid, analysis });
  } catch (err) {
    console.error('Job match error:', err);
    res.status(502).json({ error: 'Failed to evaluate job match. Check your Claude connection.' });
  }
});

router.get('/history', (req, res) => {
  const analyses = db.prepare(
    'SELECT id, job_title, company, match_analysis, created_at FROM job_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 10'
  ).all(req.user.id);

  res.json({
    analyses: analyses.map(a => ({
      ...a,
      match_analysis: JSON.parse(a.match_analysis || 'null'),
    }))
  });
});

// Load a single saved evaluation (with job description for gap chat)
router.get('/:id', (req, res) => {
  const evaluation = db.prepare(
    'SELECT id, job_title, company, job_description, match_analysis, created_at FROM job_analyses WHERE id = ? AND user_id = ?'
  ).get(req.params.id, req.user.id);

  if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

  res.json({
    evaluation: {
      ...evaluation,
      match_analysis: JSON.parse(evaluation.match_analysis || 'null'),
    }
  });
});

// One message in a gap-addressing conversation
router.post('/:id/gap-chat', async (req, res) => {
  const { conversationHistory = [], message } = req.body;

  const evaluation = db.prepare(
    'SELECT job_description, match_analysis FROM job_analyses WHERE id = ? AND user_id = ?'
  ).get(req.params.id, req.user.id);

  if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

  const analysis = JSON.parse(evaluation.match_analysis || '{}');
  const gaps = analysis.gaps || [];

  if (gaps.length === 0) {
    return res.status(400).json({ error: 'This evaluation has no gaps to address' });
  }

  // Build history including the new user message if provided
  const history = message?.trim()
    ? [...conversationHistory, { role: 'user', content: message.trim() }]
    : conversationHistory;

  try {
    const reply = await gapChatMessage(history, gaps, evaluation.job_description);
    res.json({ reply, history: [...history, { role: 'assistant', content: reply }] });
  } catch (err) {
    console.error('Gap chat error:', err);
    res.status(502).json({ error: 'Failed to get response. Check your Claude connection.' });
  }
});

// Finish gap chat: re-evaluate and optionally update profile
router.post('/:id/gap-complete', async (req, res) => {
  const { conversationHistory = [], updateProfile = false } = req.body;

  const evaluation = db.prepare(
    'SELECT job_description, match_analysis FROM job_analyses WHERE id = ? AND user_id = ?'
  ).get(req.params.id, req.user.id);

  if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

  const profile = db.prepare('SELECT synthesized_profile FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!profile?.synthesized_profile) {
    return res.status(400).json({ error: 'No profile found' });
  }

  const originalAnalysis = JSON.parse(evaluation.match_analysis || '{}');
  const originalGaps = originalAnalysis.gaps || [];
  const originalScore = typeof originalAnalysis.score === 'number' ? originalAnalysis.score : 0;

  try {
    const updatedAnalysis = await reEvaluateWithGaps(
      profile.synthesized_profile,
      evaluation.job_description,
      conversationHistory,
      originalGaps,
      originalScore
    );

    // Save the updated analysis back to this evaluation
    db.prepare(
      'UPDATE job_analyses SET match_analysis = ? WHERE id = ? AND user_id = ?'
    ).run(JSON.stringify(updatedAnalysis), req.params.id, req.user.id);

    let profileUpdated = false;
    if (updateProfile) {
      const newProfile = await appendGapInfoToProfile(
        profile.synthesized_profile,
        conversationHistory,
        evaluation.job_description
      );
      db.prepare(
        'UPDATE profiles SET synthesized_profile = ?, updated_at = datetime(\'now\') WHERE user_id = ?'
      ).run(newProfile, req.user.id);
      profileUpdated = true;
    }

    res.json({ updatedAnalysis, profileUpdated });
  } catch (err) {
    console.error('Gap complete error:', err);
    res.status(502).json({ error: 'Failed to re-evaluate. Check your Claude connection.' });
  }
});

module.exports = router;
