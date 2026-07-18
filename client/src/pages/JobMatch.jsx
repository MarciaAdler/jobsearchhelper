import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

function ScoreBadge({ score }) {
  const color =
    score >= 75 ? 'bg-green-100 text-green-700 border-green-200' :
    score >= 50 ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
    'bg-red-100 text-red-700 border-red-200';
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-2xl font-bold border ${color}`}>
      {score}%
    </span>
  );
}

function ScoreDelta({ original, updated }) {
  const delta = updated - original;
  if (delta === 0) return <span className="text-slate-500 text-sm">No change</span>;
  const positive = delta > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold px-2 py-0.5 rounded-full ${
      positive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
    }`}>
      {positive ? '▲' : '▼'} {positive ? '+' : ''}{delta} pts
    </span>
  );
}

// Rough word-overlap check to decide if an original gap is still present in the updated list
function isGapResolved(originalGap, updatedGaps) {
  if (!updatedGaps || updatedGaps.length === 0) return true;
  const stopWords = new Set(['a','an','the','and','or','in','of','to','for','with','is','are','was','were','have','has','that','this','they','their','your','you','not','but','be','can','will','do','at','on','as','it','its','by','from','any','no']);
  const words = str => str.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 2 && !stopWords.has(w));
  const origWords = new Set(words(originalGap));
  return !updatedGaps.some(ug => {
    const ugWords = words(ug);
    const overlap = ugWords.filter(w => origWords.has(w)).length;
    return overlap / Math.max(origWords.size, 1) > 0.3;
  });
}

function ComparisonView({ original, updated, onProfileChoice, profileUpdateLoading, showProfilePrompt, profileUpdated }) {
  const delta = updated.score - original.score;
  const originalGaps = original.gaps || [];
  const updatedGaps = updated.gaps || [];

  // Classify each original gap as resolved or remaining
  const gapStatus = originalGaps.map(g => ({
    text: g,
    resolved: isGapResolved(g, updatedGaps),
  }));
  const resolvedCount = gapStatus.filter(g => g.resolved).length;
  const remainingCount = gapStatus.length - resolvedCount;

  return (
    <div className="space-y-4">
      {/* Score breakdown banner */}
      <div className="card border-brand-200 bg-gradient-to-br from-brand-50 to-slate-50 space-y-5">
        <div>
          <h2 className="font-semibold text-slate-800 text-lg">Updated Score Breakdown</h2>
          <p className="text-sm text-slate-500 mt-0.5">Based on your responses to the gap questions</p>
        </div>

        {/* Score change row */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Before</p>
            <ScoreBadge score={original.score} />
          </div>
          <div className="flex flex-col items-center">
            <span className="text-2xl text-slate-300">→</span>
            <ScoreDelta original={original.score} updated={updated.score} />
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">After</p>
            <ScoreBadge score={updated.score} />
          </div>
          <div className="ml-auto text-right">
            <p className="text-sm font-semibold text-slate-700">{updated.recommendation}</p>
            {delta === 0 && (
              <p className="text-xs text-slate-400 mt-0.5">Score held — gaps weren't fully addressed yet</p>
            )}
          </div>
        </div>

        {/* Why the score changed */}
        <div className="border-t border-brand-100 pt-4">
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Why the score changed</p>
          <p className="text-sm text-slate-700 leading-relaxed">{updated.summary}</p>
        </div>

        {/* Gap-by-gap breakdown */}
        {originalGaps.length > 0 && (
          <div className="border-t border-brand-100 pt-4">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-3">
              Gap breakdown — {resolvedCount} of {originalGaps.length} resolved
            </p>
            <ul className="space-y-2">
              {gapStatus.map((g, i) => (
                <li key={i} className={`flex items-start gap-2.5 text-sm rounded-lg px-3 py-2 ${
                  g.resolved ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'
                }`}>
                  <span className="flex-shrink-0 mt-0.5 font-bold">
                    {g.resolved ? '✓' : '△'}
                  </span>
                  <span className={g.resolved ? 'line-through opacity-70' : ''}>
                    {g.text}
                  </span>
                  <span className="ml-auto flex-shrink-0 text-xs font-medium">
                    {g.resolved ? 'Resolved' : 'Remaining'}
                  </span>
                </li>
              ))}
            </ul>
            {remainingCount > 0 && (
              <p className="text-xs text-slate-400 mt-2">
                {remainingCount} gap{remainingCount !== 1 ? 's' : ''} still showing — keep chatting to address {remainingCount !== 1 ? 'them' : 'it'}.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Side-by-side columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Original */}
        <div className="card border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-600 text-sm uppercase tracking-wide">Original</h3>
            <ScoreBadge score={original.score} />
          </div>
          <p className="text-xs text-slate-500 italic leading-relaxed">{original.recommendation}</p>
          <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-600 leading-relaxed">{original.summary}</div>
          <div>
            <p className="text-xs font-semibold text-green-700 mb-1.5">Strengths</p>
            <ul className="space-y-1">
              {original.strengths?.map((s, i) => (
                <li key={i} className="flex gap-1.5 text-xs text-slate-600">
                  <span className="text-green-500 flex-shrink-0 mt-0.5">✓</span>{s}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-700 mb-1.5">Gaps</p>
            {original.gaps?.length > 0 ? (
              <ul className="space-y-1">
                {original.gaps.map((g, i) => (
                  <li key={i} className="flex gap-1.5 text-xs text-slate-500">
                    <span className="text-amber-400 flex-shrink-0 mt-0.5">△</span>{g}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-green-600">None identified.</p>
            )}
          </div>
        </div>

        {/* Updated */}
        <div className="card border-brand-200 ring-1 ring-brand-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-brand-700 text-sm uppercase tracking-wide">After Gaps</h3>
            <ScoreBadge score={updated.score} />
          </div>
          <p className="text-xs text-brand-600 italic leading-relaxed">{updated.recommendation}</p>
          <div className="bg-brand-50 rounded-lg p-3 text-xs text-slate-700 leading-relaxed">{updated.summary}</div>
          <div>
            <p className="text-xs font-semibold text-green-700 mb-1.5">Strengths</p>
            <ul className="space-y-1">
              {updated.strengths?.map((s, i) => (
                <li key={i} className="flex gap-1.5 text-xs text-slate-700">
                  <span className="text-green-500 flex-shrink-0 mt-0.5">✓</span>{s}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-700 mb-1.5">Remaining Gaps</p>
            {updated.gaps?.length > 0 ? (
              <ul className="space-y-1">
                {updated.gaps.map((g, i) => (
                  <li key={i} className="flex gap-1.5 text-xs text-slate-600">
                    <span className="text-amber-400 flex-shrink-0 mt-0.5">△</span>{g}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-green-600 font-medium">All gaps resolved.</p>
            )}
          </div>
        </div>
      </div>

      {/* Profile update prompt */}
      {showProfilePrompt && !profileUpdated && (
        <div className="card bg-brand-50 border-brand-200 space-y-3">
          <p className="text-sm font-semibold text-brand-800">Update your profile?</p>
          <p className="text-sm text-brand-700">
            Would you like to add the experience you shared to your professional profile so it's reflected in future evaluations?
          </p>
          <div className="flex gap-3">
            <button onClick={() => onProfileChoice(true)} disabled={profileUpdateLoading} className="btn-primary text-sm">
              {profileUpdateLoading ? 'Updating...' : 'Yes, update my profile'}
            </button>
            <button onClick={() => onProfileChoice(false)} disabled={profileUpdateLoading} className="btn-secondary text-sm">
              No thanks
            </button>
          </div>
        </div>
      )}

      {profileUpdated && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm">
          Your profile has been updated with the additional experience you shared.
        </div>
      )}
    </div>
  );
}

function AnalysisCard({ analysis, evalId, onAddressGaps, isUpdated }) {
  return (
    <div className={`card space-y-5 ${isUpdated ? 'ring-2 ring-brand-500' : ''}`}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-800 text-lg">
          {isUpdated ? 'Updated Match Result' : 'Match Result'}
        </h2>
        <ScoreBadge score={analysis.score} />
      </div>

      <div className="bg-slate-50 rounded-lg p-4 text-slate-700 text-sm leading-relaxed">
        {analysis.summary}
      </div>

      <div className="text-sm font-medium text-slate-700">{analysis.recommendation}</div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-green-700 mb-2">Strengths</h3>
          <ul className="space-y-1">
            {analysis.strengths?.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-700">
                <span className="text-green-500 mt-0.5 flex-shrink-0">✓</span>{s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-amber-700 mb-2">Gaps / Considerations</h3>
          {analysis.gaps?.length > 0 ? (
            <ul className="space-y-1">
              {analysis.gaps.map((g, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700">
                  <span className="text-amber-500 mt-0.5 flex-shrink-0">△</span>{g}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-green-600 font-medium">No significant gaps remaining.</p>
          )}
        </div>
      </div>

      {analysis.gaps?.length > 0 && evalId && !isUpdated && (
        <div className="pt-2 border-t border-slate-100">
          <button onClick={onAddressGaps} className="btn-secondary text-sm">
            Address Gaps with AI →
          </button>
          <p className="text-xs text-slate-400 mt-1">
            Chat with the AI to see if your hidden experience can fill these gaps.
          </p>
        </div>
      )}
    </div>
  );
}

export default function JobMatch() {
  const navigate = useNavigate();

  // Evaluation form
  const [form, setForm] = useState({ jobDescription: '', jobTitle: '', company: '' });
  const [result, setResult] = useState(null);
  const [currentEvalId, setCurrentEvalId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // History
  const [history, setHistory] = useState([]);

  // Gap chat
  const [gapMode, setGapMode] = useState(false);
  const [gapConversation, setGapConversation] = useState([]);
  const [gapInput, setGapInput] = useState('');
  const [gapLoading, setGapLoading] = useState(false);
  const [gapStarting, setGapStarting] = useState(false);
  const [gapError, setGapError] = useState('');
  const [canFinishGap, setCanFinishGap] = useState(false);

  // Re-evaluation after gap chat
  const [reEvalLoading, setReEvalLoading] = useState(false);
  const [reEvalResult, setReEvalResult] = useState(null);
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);
  const [profileUpdateLoading, setProfileUpdateLoading] = useState(false);
  const [profileUpdated, setProfileUpdated] = useState(false);

  const [hasProfile, setHasProfile] = useState(true);

  const gapBottomRef = useRef(null);
  const resultRef = useRef(null);

  useEffect(() => {
    api.get('/profile').then(res => {
      if (!res.data.profile?.synthesizedProfile) setHasProfile(false);
    }).catch(() => {});
    refreshHistory();
  }, []);

  useEffect(() => {
    gapBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gapConversation, gapLoading]);

  function refreshHistory() {
    api.get('/job-match/history').then(res => setHistory(res.data.analyses)).catch(() => {});
  }

  // Load a saved evaluation from history
  async function loadEvaluation(id) {
    try {
      const res = await api.get(`/job-match/${id}`);
      const ev = res.data.evaluation;
      setForm({
        jobDescription: ev.job_description,
        jobTitle: ev.job_title || '',
        company: ev.company || '',
      });
      setResult(ev.match_analysis);
      setCurrentEvalId(ev.id);
      setReEvalResult(null);
      setGapMode(false);
      setGapConversation([]);
      setShowProfilePrompt(false);
      setProfileUpdated(false);
      resultRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch {
      setFormError('Failed to load evaluation');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setResult(null);
    setCurrentEvalId(null);
    setGapMode(false);
    setReEvalResult(null);
    setShowProfilePrompt(false);
    setProfileUpdated(false);
    setSubmitting(true);
    try {
      const res = await api.post('/job-match', form);
      setResult(res.data.analysis);
      setCurrentEvalId(res.data.id);
      refreshHistory();
      resultRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to evaluate job match');
    } finally {
      setSubmitting(false);
    }
  }

  // Start the gap addressing chat
  async function startGapChat() {
    setGapMode(true);
    setGapConversation([]);
    setGapError('');
    setCanFinishGap(false);
    setReEvalResult(null);
    setShowProfilePrompt(false);
    setProfileUpdated(false);
    setGapStarting(true);

    try {
      const res = await api.post(`/job-match/${currentEvalId}/gap-chat`, {
        conversationHistory: [],
      });
      setGapConversation(res.data.history);
    } catch (err) {
      setGapError(err.response?.data?.error || 'Failed to start gap chat');
      setGapMode(false);
    } finally {
      setGapStarting(false);
    }
  }

  async function sendGapMessage(e) {
    e.preventDefault();
    if (!gapInput.trim() || gapLoading) return;
    const message = gapInput.trim();
    setGapInput('');
    setGapError('');

    // Optimistically add user message
    const optimisticHistory = [...gapConversation, { role: 'user', content: message }];
    setGapConversation(optimisticHistory);
    setGapLoading(true);

    try {
      const res = await api.post(`/job-match/${currentEvalId}/gap-chat`, {
        conversationHistory: gapConversation,
        message,
      });
      setGapConversation(res.data.history);

      // Enable finish button once we have at least 2 user exchanges
      const userTurns = res.data.history.filter(m => m.role === 'user').length;
      if (userTurns >= 2) setCanFinishGap(true);

      // Also enable if Claude signals completion
      const lastReply = res.data.history[res.data.history.length - 1]?.content || '';
      if (lastReply.toLowerCase().includes('finish & re-evaluate')) setCanFinishGap(true);
    } catch (err) {
      setGapError(err.response?.data?.error || 'Failed to send message');
      setGapConversation(gapConversation); // revert optimistic update
    } finally {
      setGapLoading(false);
    }
  }

  async function finishGapChat() {
    setReEvalLoading(true);
    setGapError('');
    try {
      const res = await api.post(`/job-match/${currentEvalId}/gap-complete`, {
        conversationHistory: gapConversation,
        updateProfile: false,
      });
      setReEvalResult(res.data.updatedAnalysis);
      setShowProfilePrompt(true);
    } catch (err) {
      setGapError(err.response?.data?.error || 'Re-evaluation failed');
    } finally {
      setReEvalLoading(false);
    }
  }

  async function handleProfileChoice(updateProfile) {
    if (!updateProfile) {
      setShowProfilePrompt(false);
      // Keep comparison visible; update result so "Address Gaps" button reflects new score
      setResult(reEvalResult);
      refreshHistory();
      return;
    }

    setProfileUpdateLoading(true);
    try {
      await api.post(`/job-match/${currentEvalId}/gap-complete`, {
        conversationHistory: gapConversation,
        updateProfile: true,
      });
      setProfileUpdated(true);
      setShowProfilePrompt(false);
      setResult(reEvalResult);
      refreshHistory();
    } catch (err) {
      setGapError(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setProfileUpdateLoading(false);
    }
  }

  if (!hasProfile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="card text-center max-w-md">
          <p className="text-slate-600 mb-4">You need to complete your background profile before evaluating jobs.</p>
          <button onClick={() => navigate('/background')} className="btn-primary">Create Background</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold text-brand-700">Job Match Evaluator</h1>
        <div className="flex items-center gap-2">
          {(result || gapMode) && (
            <button
              onClick={() => {
                setForm({ jobDescription: '', jobTitle: '', company: '' });
                setResult(null);
                setCurrentEvalId(null);
                setGapMode(false);
                setReEvalResult(null);
                setShowProfilePrompt(false);
                setProfileUpdated(false);
                setGapConversation([]);
                setFormError('');
                setGapError('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="btn-primary text-sm"
            >
              + Evaluate a New Job
            </button>
          )}
          <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm">Back to Dashboard</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">

        {/* Evaluation form */}
        <div className="card">
          <h2 className="font-semibold text-slate-800 mb-4">Paste a Job Description</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Job Title <span className="text-slate-400">(optional)</span></label>
                <input type="text" className="input-field" placeholder="e.g. Senior Product Manager"
                  value={form.jobTitle} onChange={e => setForm(f => ({ ...f, jobTitle: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Company <span className="text-slate-400">(optional)</span></label>
                <input type="text" className="input-field" placeholder="e.g. Acme Corp"
                  value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Job Description</label>
              <textarea className="input-field h-48 resize-none text-sm" placeholder="Paste the full job description here..."
                value={form.jobDescription} onChange={e => setForm(f => ({ ...f, jobDescription: e.target.value }))} required />
            </div>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Analyzing...' : 'Evaluate Match'}
            </button>
          </form>
        </div>

        {formError && (
          <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg px-4 py-3 text-sm">{formError}</div>
        )}

        {/* Main evaluation result */}
        {result && !gapMode && (
          <div ref={resultRef}>
            {profileUpdated && (
              <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm mb-4">
                Your profile has been updated with the additional experience you shared.
              </div>
            )}
            <AnalysisCard
              analysis={result}
              evalId={currentEvalId}
              onAddressGaps={startGapChat}
            />
          </div>
        )}

        {/* Gap addressing chat */}
        {gapMode && (
          <div ref={resultRef} className="card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-800">Addressing Gaps</h2>
                <p className="text-xs text-slate-400 mt-0.5">Answer each question to help the AI re-assess your fit.</p>
              </div>
              <button onClick={() => { setGapMode(false); }} className="text-sm text-slate-400 hover:text-slate-600">
                Cancel
              </button>
            </div>

            {/* Original gaps reminder — hide once comparison is shown */}
            {!reEvalResult && result?.gaps?.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                <p className="text-xs font-semibold text-amber-700 mb-1">Gaps being addressed:</p>
                <ul className="space-y-0.5">
                  {result.gaps.map((g, i) => (
                    <li key={i} className="text-xs text-amber-700">△ {g}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Chat messages — collapse once comparison is ready */}
            {reEvalResult ? (
              <button
                className="text-xs text-slate-400 hover:text-slate-600 underline"
                onClick={() => setReEvalResult(null)}
              >
                ← Back to gap conversation
              </button>
            ) : null}
            <div className={`bg-slate-50 rounded-xl p-4 min-h-48 max-h-96 overflow-y-auto space-y-3 ${reEvalResult ? 'hidden' : ''}`}>
              {gapStarting && (
                <div className="text-center text-slate-400 text-sm mt-8">Starting gap session...</div>
              )}
              {gapConversation.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {gapLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={gapBottomRef} />
            </div>

            {gapError && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{gapError}</div>
            )}

            {/* Comparison view — replaces chat once re-eval is done */}
            {reEvalResult && result && (
              <ComparisonView
                original={result}
                updated={reEvalResult}
                onProfileChoice={handleProfileChoice}
                profileUpdateLoading={profileUpdateLoading}
                showProfilePrompt={showProfilePrompt}
                profileUpdated={profileUpdated}
              />
            )}

            {/* Gap chat input — hidden after re-evaluation */}
            {!reEvalResult && (
              <div className="space-y-3">
                <form onSubmit={sendGapMessage} className="flex gap-2 items-end">
                  <textarea
                    className="input-field flex-1 resize-none text-sm leading-relaxed"
                    style={{ minHeight: '2.5rem', maxHeight: '8rem' }}
                    placeholder="Type your answer… (Enter to send)"
                    value={gapInput}
                    onChange={e => {
                      setGapInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        if (gapInput.trim() && !gapLoading) sendGapMessage(e);
                      }
                    }}
                    disabled={gapLoading || gapStarting}
                    rows={1}
                  />
                  <button type="submit" className="btn-primary text-sm px-4 py-2 self-end"
                    disabled={gapLoading || gapStarting || !gapInput.trim()}>
                    Send
                  </button>
                </form>

                {canFinishGap && (
                  <button
                    onClick={finishGapChat}
                    disabled={reEvalLoading}
                    className="w-full py-2.5 rounded-lg border-2 border-brand-500 text-brand-600 text-sm font-semibold hover:bg-brand-50 transition-colors disabled:opacity-50"
                  >
                    {reEvalLoading ? 'Re-evaluating...' : 'Finish & Re-evaluate'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Recent evaluations */}
        {history.length > 0 && (
          <div className="card">
            <h2 className="font-semibold text-slate-800 mb-3">Recent Evaluations</h2>
            <ul className="divide-y divide-slate-100">
              {history.map(h => (
                <li key={h.id}>
                  <button
                    onClick={() => loadEvaluation(h.id)}
                    className={`w-full text-left py-3 flex items-center justify-between hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors ${currentEvalId === h.id ? 'bg-brand-50' : ''}`}
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        {h.job_title || 'Untitled Role'}{h.company ? ` — ${h.company}` : ''}
                      </p>
                      <p className="text-xs text-slate-400">{new Date(h.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {h.match_analysis && (
                        <span className={`text-sm font-semibold px-2 py-1 rounded ${
                          h.match_analysis.score >= 75 ? 'text-green-700 bg-green-50' :
                          h.match_analysis.score >= 50 ? 'text-yellow-700 bg-yellow-50' :
                          'text-red-700 bg-red-50'
                        }`}>
                          {h.match_analysis.score}%
                        </span>
                      )}
                      <span className="text-xs text-slate-400">View →</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
