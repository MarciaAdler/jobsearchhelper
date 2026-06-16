import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

export default function BackgroundChat() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(true);
  const [synthesizing, setSynthesizing] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const userMessageCount = messages.filter(m => m.role === 'user').length;
  const canFinish = userMessageCount >= 6;

  useEffect(() => {
    api.get('/background/conversation')
      .then(res => {
        const convo = res.data.conversation;
        if (convo.length > 0) {
          setMessages(convo);
          setStarting(false);
        } else {
          return api.post('/background/start').then(r => {
            setMessages(r.data.conversation);
            setStarting(false);
          });
        }
      })
      .catch(() => {
        setError('Failed to start conversation. Please check that your Claude API key is set.');
        setStarting(false);
      });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    setError('');

    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setLoading(true);

    try {
      const res = await api.post('/background/message', { message: text });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send message');
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  async function handleFinish() {
    setSynthesizing(true);
    setError('');
    try {
      await api.post('/background/synthesize');
      navigate('/profile');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save profile');
      setSynthesizing(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-brand-700">Build Your Profile</h1>
          <p className="text-xs text-slate-400">Answer questions to create your professional background</p>
        </div>
        <div className="flex items-center gap-3">
          {canFinish && (
            <button
              onClick={handleFinish}
              disabled={synthesizing}
              className="btn-primary text-sm"
            >
              {synthesizing ? 'Saving profile...' : 'Finish & Save Profile'}
            </button>
          )}
          <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm">
            Back
          </button>
        </div>
      </header>

      {canFinish && (
        <div className="bg-green-50 border-b border-green-200 px-6 py-2 text-sm text-green-700 text-center">
          Great progress! You can keep adding detail or click <strong>Finish & Save Profile</strong> when you're ready.
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-6 max-w-2xl mx-auto w-full">
        {starting ? (
          <div className="text-center text-slate-400 mt-20">Starting your session...</div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {error && (
        <div className="max-w-2xl mx-auto w-full px-4">
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm mb-2">{error}</div>
        </div>
      )}

      <div className="bg-white border-t border-slate-200 px-4 py-4">
        <form onSubmit={sendMessage} className="max-w-2xl mx-auto flex gap-3 items-end">
          <textarea
            className="input-field flex-1 resize-none overflow-y-auto leading-relaxed"
            style={{ minHeight: '3rem', maxHeight: '12rem' }}
            placeholder="Type your answer… (Enter to send, Shift+Enter for new line)"
            value={input}
            onChange={e => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 192) + 'px';
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (input.trim() && !loading && !starting && !synthesizing) sendMessage(e);
              }
            }}
            disabled={loading || starting || synthesizing}
            rows={2}
          />
          <button type="submit" className="btn-primary px-6 py-2 self-end" disabled={loading || starting || synthesizing || !input.trim()}>
            Send
          </button>
        </form>
        <p className="text-xs text-slate-400 text-center mt-2">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}
