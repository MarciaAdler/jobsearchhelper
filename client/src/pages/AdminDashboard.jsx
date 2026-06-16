import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/admin/stats'), api.get('/admin/users')])
      .then(([statsRes, usersRes]) => {
        setStats(statsRes.data);
        setUsers(usersRes.data.users);
      })
      .catch(() => setError('Failed to load admin data'))
      .finally(() => setLoading(false));
  }, []);

  async function toggleUser(id, currentlyActive) {
    try {
      const endpoint = currentlyActive ? `/admin/users/${id}/deactivate` : `/admin/users/${id}/activate`;
      await api.put(endpoint);
      setUsers(prev => prev.map(u => u.id === id ? { ...u, is_active: currentlyActive ? 0 : 1 } : u));
    } catch {
      setError('Failed to update user status');
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-400">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-bold text-brand-700">Admin Panel</h1>
        <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm">Back to App</button>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg px-4 py-3 text-sm">{error}</div>}

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: stats.totalUsers },
              { label: 'Active Users', value: stats.activeUsers },
              { label: 'Profiles Created', value: stats.profilesCreated },
              { label: 'Job Evaluations', value: stats.jobAnalyses },
            ].map(s => (
              <div key={s.label} className="card text-center">
                <div className="text-3xl font-bold text-brand-600">{s.value}</div>
                <div className="text-sm text-slate-500 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        <div className="card">
          <h2 className="font-semibold text-slate-800 mb-4">User Accounts</h2>
          {users.length === 0 ? (
            <p className="text-slate-400 text-sm">No users yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Email</th>
                    <th className="pb-2 pr-4 font-medium">Joined</th>
                    <th className="pb-2 pr-4 font-medium">Profile</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-medium text-slate-800">{u.name}</td>
                      <td className="py-3 pr-4 text-slate-600">{u.email}</td>
                      <td className="py-3 pr-4 text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
                      <td className="py-3 pr-4">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${u.has_profile ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                          {u.has_profile ? 'Complete' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3">
                        <button
                          onClick={() => toggleUser(u.id, u.is_active)}
                          className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                            u.is_active
                              ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                              : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-200'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
