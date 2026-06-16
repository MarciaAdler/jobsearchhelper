import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/profile')
      .then(res => setProfile(res.data.profile))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const hasProfile = profile?.synthesizedProfile;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">Job Search Helper</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-600">Hello, {user?.name}</span>
          {user?.role === 'admin' && (
            <Link to="/admin" className="text-sm text-brand-600 font-medium hover:underline">Admin Panel</Link>
          )}
          <button onClick={logout} className="text-sm text-slate-500 hover:text-slate-700">Sign out</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10 space-y-6">

        {!hasProfile ? (
          <div className="card text-center py-12">
            <div className="text-5xl mb-4">🧭</div>
            <h2 className="text-2xl font-bold text-slate-800 mb-3">Welcome, {user?.name}!</h2>
            <p className="text-slate-500 mb-2 max-w-md mx-auto">
              To get started, let's build your professional profile. Our AI coach will ask you questions
              about your experience, skills, and career goals.
            </p>
            <p className="text-slate-400 text-sm mb-8">
              Click the button below to begin the conversation — it takes about 10–15 minutes.
            </p>
            <button
              onClick={() => navigate('/background')}
              className="btn-primary text-lg px-8 py-3"
            >
              Create Background
            </button>
          </div>
        ) : (
          <>
            <div className="card">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-800">Your Profile</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Last updated {new Date(profile.updatedAt).toLocaleDateString()} &middot;{' '}
                    {profile.conversationLength} questions answered
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => navigate('/profile')} className="btn-secondary text-sm">
                    View Profile
                  </button>
                  <button onClick={() => navigate('/background')} className="btn-secondary text-sm">
                    Update Profile
                  </button>
                </div>
              </div>
              <div className="mt-4 bg-slate-50 rounded-lg p-4 text-sm text-slate-600 line-clamp-4 whitespace-pre-wrap">
                {profile.synthesizedProfile?.slice(0, 300)}...
              </div>
            </div>

            <div className="card">
              <h2 className="text-lg font-semibold text-slate-800 mb-2">Evaluate a Job</h2>
              <p className="text-slate-500 text-sm mb-4">
                Paste a job description and let our AI assess how well it matches your background.
              </p>
              <button onClick={() => navigate('/job-match')} className="btn-primary">
                Evaluate Job Description
              </button>
            </div>
          </>
        )}

        {loading && (
          <div className="text-center text-slate-400 py-8">Loading your profile...</div>
        )}
      </main>
    </div>
  );
}
