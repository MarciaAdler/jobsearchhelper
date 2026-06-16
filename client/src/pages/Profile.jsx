import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import api from '../utils/api';

// mode: 'view' | 'manual' | 'chat'

export default function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [mode, setMode] = useState('view');

  // manual edit
  const [editText, setEditText] = useState('');

  // chat edit
  const [pendingProfile, setPendingProfile] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef(null);

  // shared
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/profile')
      .then(res => {
        setProfile(res.data.profile);
        setEditText(res.data.profile?.synthesizedProfile || '');
      })
      .catch(() => setError('Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, chatLoading]);

  function enterManual() {
    setEditText(profile.synthesizedProfile);
    setError('');
    setMode('manual');
  }

  function enterChat() {
    setPendingProfile(profile.synthesizedProfile);
    setChatHistory([]);
    setChatInput('');
    setError('');
    setMode('chat');
  }

  function cancelEdit() {
    setError('');
    setMode('view');
  }

  async function saveManual() {
    setSaving(true);
    try {
      await api.put('/profile', { synthesizedProfile: editText });
      setProfile(p => ({ ...p, synthesizedProfile: editText }));
      setMode('view');
    } catch {
      setError('Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  async function saveChatEdits() {
    setSaving(true);
    try {
      await api.put('/profile', { synthesizedProfile: pendingProfile });
      setProfile(p => ({ ...p, synthesizedProfile: pendingProfile }));
      setMode('view');
    } catch {
      setError('Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  async function sendChatEdit(e) {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const message = chatInput.trim();
    setChatInput('');
    setError('');
    setChatLoading(true);

    setChatHistory(h => [...h, { role: 'user', content: message }]);

    try {
      const res = await api.post('/profile/edit-chat', {
        message,
        currentProfile: pendingProfile,
      });
      setPendingProfile(res.data.updatedProfile);
      setChatHistory(h => [...h, { role: 'assistant', content: 'Done — profile updated. You can make more changes or save.' }]);
    } catch (err) {
      const msg = err.response?.data?.error || 'Edit failed';
      setError(msg);
      setChatHistory(h => [...h, { role: 'error', content: msg }]);
    } finally {
      setChatLoading(false);
    }
  }

  function copyToClipboard() {
    const text = mode === 'chat' ? pendingProfile : profile?.synthesizedProfile || '';
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-400">Loading profile...</div>;

  const displayProfile = mode === 'chat' ? pendingProfile : profile?.synthesizedProfile;
  const hasProfile = !!profile?.synthesizedProfile;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <h1 className="text-lg font-bold text-brand-700">Your Professional Profile</h1>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {mode === 'view' && (
            <>
              <button onClick={copyToClipboard} className="btn-secondary text-sm">
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={enterManual} className="btn-secondary text-sm" disabled={!hasProfile}>
                Edit Manually
              </button>
              <button onClick={enterChat} className="btn-secondary text-sm" disabled={!hasProfile}>
                Edit by Chat
              </button>
              <button onClick={() => navigate('/background')} className="btn-secondary text-sm">
                Continue Adding
              </button>
              <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm">
                Dashboard
              </button>
            </>
          )}

          {mode === 'manual' && (
            <>
              <button onClick={cancelEdit} className="btn-secondary text-sm">Cancel</button>
              <button onClick={saveManual} disabled={saving} className="btn-primary text-sm">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}

          {mode === 'chat' && (
            <>
              <button onClick={copyToClipboard} className="btn-secondary text-sm">
                {copied ? 'Copied!' : 'Copy'}
              </button>
              <button onClick={cancelEdit} className="btn-secondary text-sm">Discard & Cancel</button>
              <button onClick={saveChatEdits} disabled={saving || chatHistory.length === 0} className="btn-primary text-sm">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-50 border-b border-red-200 text-red-700 px-6 py-2 text-sm flex-shrink-0">
          {error}
        </div>
      )}

      {/* Body */}
      {!hasProfile ? (
        <main className="flex-1 flex items-center justify-center">
          <div className="card text-center max-w-sm">
            <p className="text-slate-500 mb-4">No profile yet. Complete your background conversation first.</p>
            <button onClick={() => navigate('/background')} className="btn-primary">Create Background</button>
          </div>
        </main>
      ) : mode === 'manual' ? (
        <main className="flex-1 flex flex-col px-4 py-6 max-w-3xl mx-auto w-full">
          <p className="text-sm text-slate-500 mb-3">Edit your profile below. Use markdown formatting (## for headers, - for bullets).</p>
          <textarea
            className="input-field flex-1 font-mono text-sm resize-none"
            value={editText}
            onChange={e => setEditText(e.target.value)}
          />
        </main>
      ) : mode === 'chat' ? (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">

          {/* Profile preview (left / top) */}
          <div className="flex-1 overflow-y-auto px-4 py-6 lg:border-r border-slate-200">
            <div className="max-w-2xl mx-auto">
              {chatHistory.length > 0 && (
                <div className="mb-4 text-xs text-slate-400 italic">
                  Preview updates as you make changes — save when you're happy.
                </div>
              )}
              <div className="card prose prose-slate max-w-none">
                <ReactMarkdown>{pendingProfile}</ReactMarkdown>
              </div>
            </div>
          </div>

          {/* Chat panel (right / bottom) */}
          <div className="flex flex-col w-full lg:w-96 flex-shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200" style={{ maxHeight: '50vh' }} >
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex-shrink-0">
              <p className="text-sm font-medium text-slate-700">Edit by Chat</p>
              <p className="text-xs text-slate-400 mt-0.5">Describe what you'd like to change in plain language.</p>
            </div>

            {/* Chat history */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {chatHistory.length === 0 && (
                <div className="text-slate-400 text-sm text-center mt-4">
                  <p className="mb-2">Examples:</p>
                  <ul className="text-left space-y-1 text-xs text-slate-400">
                    <li>"Add Python and SQL to my skills"</li>
                    <li>"Change my job title to Senior Engineer"</li>
                    <li>"Remove the certifications section"</li>
                    <li>"Make the professional summary more concise"</li>
                  </ul>
                </div>
              )}
              {chatHistory.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : msg.role === 'error'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-slate-100 text-slate-700 rounded-bl-sm'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-100 rounded-xl rounded-bl-sm px-3 py-2">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat input */}
            <form onSubmit={sendChatEdit} className="border-t border-slate-100 p-3 flex gap-2 items-end flex-shrink-0">
              <textarea
                className="input-field flex-1 resize-none text-sm leading-relaxed"
                style={{ minHeight: '2.5rem', maxHeight: '8rem' }}
                placeholder="Describe your edit…"
                value={chatInput}
                onChange={e => {
                  setChatInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (chatInput.trim() && !chatLoading) sendChatEdit(e);
                  }
                }}
                disabled={chatLoading}
                rows={1}
              />
              <button
                type="submit"
                className="btn-primary text-sm px-4 py-2 self-end"
                disabled={chatLoading || !chatInput.trim()}
              >
                Apply
              </button>
            </form>
          </div>
        </div>
      ) : (
        <main className="flex-1 overflow-y-auto px-4 py-8">
          <div className="max-w-3xl mx-auto card prose prose-slate max-w-none">
            <ReactMarkdown>{displayProfile}</ReactMarkdown>
          </div>
        </main>
      )}
    </div>
  );
}
