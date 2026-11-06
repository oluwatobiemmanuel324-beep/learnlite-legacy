import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { getTierBadge, isProUser } from '../utils/learning';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Editable Profile Form States
  const [fullName, setFullName] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [isPublicProfile, setIsPublicProfile] = useState(true);

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:5000/api/users/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        const u = res.data.user;
        setUser(u);
        setFullName(u.fullName || '');
        setFieldOfStudy(u.fieldOfStudy || '');
        setAvatarUrl(u.avatarUrl || '');
        setBio(u.bio || '');
        setGithubUrl(u.githubUrl || '');
        setLinkedinUrl(u.linkedinUrl || '');
        setIsPublicProfile(u.isPublicProfile ?? true);
        setActivities(res.data.activities || []);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put('http://localhost:5000/api/users/profile', {
        fullName,
        fieldOfStudy,
        avatarUrl,
        bio,
        githubUrl,
        linkedinUrl,
        isPublicProfile
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success) {
        setMessage('Profile updated successfully! ✨');
        setUser(res.data.user);
      }
    } catch (err) {
      console.error('Error updating profile:', err);
      setMessage('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        Loading profile & portfolio...
      </div>
    );
  }

  const tierBadge = getTierBadge(user);
  const isPro = isProUser(user);

  return (
    <div className={`min-h-screen p-6 text-slate-100 md:p-10 ${isPro ? 'bg-[#080b12]' : 'bg-slate-950'}`}>
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header Banner */}
        <div className={`${isPro ? 'bg-[#101722] border-slate-700/80' : 'bg-slate-900 border-slate-800'} border rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 shadow-2xl relative overflow-hidden`}>
          <div className="w-24 h-24 rounded-full bg-indigo-600 flex items-center justify-center text-3xl font-extrabold text-white overflow-hidden border-4 border-indigo-500/30 shadow-xl">
            {avatarUrl ? (
              <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              fullName?.charAt(0) || 'U'
            )}
          </div>
          <div className="text-center md:text-left flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              <h1 className="text-2xl font-black text-white">{fullName}</h1>
              <span className="text-xs px-3 py-1 bg-indigo-500/10 text-indigo-400 font-bold rounded-full border border-indigo-500/20">
                {user?.role || 'STUDENT'}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${tierBadge.className}`}>
                <span aria-hidden="true">{tierBadge.shape}</span>
                {tierBadge.label}
              </span>
              {isPro && <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">PRO · ₦2,000/mo</span>}
            </div>
            <p className="text-sm text-slate-400">{fieldOfStudy || 'Cybersecurity & Software Engineering Student'}</p>
            <p className="text-xs text-slate-500">{bio || 'Customize your identity and portfolio details below.'}</p>
          </div>
        </div>

        {message && (
          <div className="p-4 bg-indigo-600/10 border border-indigo-500/30 text-indigo-400 rounded-2xl text-xs font-bold text-center">
            {message}
          </div>
        )}

        {/* Main Grid: Edit Form & Public Portfolio Feed */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Left Column: Customize Profile Form */}
          <div className="md:col-span-1 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <h2 className="text-base font-bold text-white">Edit Identity & Profile</h2>
            
            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Full Name</label>
                <input 
                  type="text" 
                  value={fullName} 
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Field of Study</label>
                <input 
                  type="text" 
                  value={fieldOfStudy} 
                  onChange={(e) => setFieldOfStudy(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Avatar Image URL</label>
                <input 
                  type="url" 
                  value={avatarUrl} 
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Bio / About Me</label>
                <textarea 
                  value={bio} 
                  onChange={(e) => setBio(e.target.value)}
                  rows="3"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                  placeholder="Write a brief professional summary..."
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">GitHub Profile URL</label>
                <input 
                  type="url" 
                  value={githubUrl} 
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">LinkedIn Profile URL</label>
                <input 
                  type="url" 
                  value={linkedinUrl} 
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input 
                  type="checkbox" 
                  checked={isPublicProfile} 
                  onChange={(e) => setIsPublicProfile(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                <span className="text-slate-300 font-medium">Make entire profile public for peers</span>
              </div>

              <button 
                type="submit" 
                disabled={saving}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Profile Changes 💾'}
              </button>
            </form>
          </div>

          {/* Right Column: Public Portfolio & Milestone Activity Feed */}
          <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-base font-bold text-white">Public Portfolio & Activity Feed</h2>
                <p className="text-xs text-slate-400">Milestones and achievements shared publicly with other users.</p>
              </div>
              <span className="text-xs px-3 py-1 bg-emerald-500/10 text-emerald-400 font-bold rounded-full border border-emerald-500/20">
                {activities.filter(a => a.isPublic).length} Public Achievements
              </span>
            </div>

            <div className="space-y-4">
              {activities.length === 0 ? (
                <div className="py-16 text-center text-slate-500 text-xs">
                  No activities recorded yet. Complete stages and submit quizzes with public progress enabled!
                </div>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex justify-between items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2.5 py-0.5 bg-indigo-500/10 text-indigo-400 rounded-md font-bold">{act.course}</span>
                        <span className="text-xs text-slate-500">{new Date(act.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{act.title}</h4>
                    </div>
                    <div className="text-right">
                      <span className="text-xs px-3 py-1 bg-amber-500/10 text-amber-400 rounded-lg font-bold border border-amber-500/20">
                        +{act.xpEarned} XP
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}