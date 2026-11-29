import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Award, Layers, Save, CheckCircle, Shield, ExternalLink, User as UserIcon, BookOpen } from 'lucide-react';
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
  const [selectedBranch, setSelectedBranch] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [honorTitle, setHonorTitle] = useState('');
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
        setSelectedBranch(u.selectedBranch || '');
        setAvatarUrl(u.avatarUrl || '');
        setBio(u.bio || '');
        setGithubUrl(u.githubUrl || '');
        setLinkedinUrl(u.linkedinUrl || '');
        setHonorTitle(u.honorTitle || '');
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
        selectedBranch,
        avatarUrl,
        bio,
        githubUrl,
        linkedinUrl,
        honorTitle: user?.role === 'INSTRUCTOR' ? honorTitle : undefined,
        isPublicProfile
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success) {
        setMessage('Profile updated successfully.');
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
      <div className="min-h-screen bg-[#0B0F17] flex items-center justify-center text-slate-400">
        Loading profile and portfolio...
      </div>
    );
  }

  const tierBadge = getTierBadge(user);
  const isPro = isProUser(user);
  const hasHonor = user?.honorCertStatus === 'DEMO' || user?.honorCertStatus === 'REGISTERED';

  return (
    <div className="min-h-screen bg-[#0B0F17] p-6 text-slate-100 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">

        {/* Header Banner */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 relative">
          <div className="w-24 h-24 rounded-2xl bg-slate-900 flex items-center justify-center text-3xl font-extrabold text-white overflow-hidden border border-slate-800">
            {avatarUrl ? (
              <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              fullName?.charAt(0) || 'U'
            )}
          </div>
          <div className="text-center md:text-left flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              <h1 className="text-2xl font-bold text-white">{fullName}</h1>
              <span className="text-xs px-3 py-1 bg-slate-900 text-slate-400 font-semibold rounded-lg border border-slate-800">
                {user?.role || 'STUDENT'}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${tierBadge.className}`}>
                <span aria-hidden="true">{tierBadge.shape}</span>
                {tierBadge.label}
              </span>
              {isPro && (
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-400">
                  PRO
                </span>
              )}
            </div>

            {/* Field of Study & Specialization Branch */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
              <span className="text-sm text-slate-300 font-medium">
                {fieldOfStudy || 'General Vocational Studies'}
              </span>
              {user?.selectedBranch && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs font-semibold text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  {user.selectedBranch}
                </span>
              )}
            </div>

            {/* Honor Certificate Badge */}
            {hasHonor && (
              <div className="pt-1">
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs font-semibold text-amber-300">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span>{user.honorTitle || 'Distinguished Mentor of Honor'}</span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-amber-500/20 rounded text-amber-200 border border-amber-500/30">
                    {user.honorCertStatus}
                  </span>
                </span>
              </div>
            )}

            <p className="text-xs text-slate-400 pt-1">
              {bio || 'Customize your identity and portfolio details below.'}
            </p>
          </div>
        </div>

        {message && (
          <div className="p-4 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-semibold text-center flex items-center justify-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            {message}
          </div>
        )}

        {/* Main Grid: Edit Form & Public Portfolio Feed */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

          {/* Left Column: Customize Profile Form */}
          <div className="md:col-span-1 bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-6">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-slate-400" />
              Edit Profile
            </h2>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Field of Study / Skill</label>
                <input
                  type="text"
                  value={fieldOfStudy}
                  onChange={(e) => setFieldOfStudy(e.target.value)}
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Specialization Branch</label>
                <input
                  type="text"
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  placeholder="e.g. Agbada Embroidery, Penetration Testing"
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                />
              </div>

              {user?.role === 'INSTRUCTOR' && (
                <div>
                  <label className="block text-slate-400 font-medium mb-1">Instructor Honor Title</label>
                  <input
                    type="text"
                    value={honorTitle}
                    onChange={(e) => setHonorTitle(e.target.value)}
                    placeholder="e.g. Distinguished Cybersecurity Mentor"
                    className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-400 font-medium mb-1">Avatar Image URL</label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">Bio / About Me</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows="3"
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                  placeholder="Write a brief professional summary..."
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">GitHub Profile URL</label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-medium mb-1">LinkedIn Profile URL</label>
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  className="w-full bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-white focus:outline-none focus:border-slate-600"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  checked={isPublicProfile}
                  onChange={(e) => setIsPublicProfile(e.target.checked)}
                  className="w-4 h-4 accent-slate-600 rounded"
                />
                <span className="text-slate-300 font-medium">Make profile visible to peers</span>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg border border-slate-700 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>
          </div>

          {/* Right Column: Public Portfolio & Milestone Activity Feed */}
          <div className="md:col-span-2 bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-slate-400" />
                  Public Portfolio & Activity Feed
                </h2>
                <p className="text-xs text-slate-400">Milestones and achievements shared publicly with other users.</p>
              </div>
              <span className="text-xs px-3 py-1 bg-emerald-500/10 text-emerald-400 font-semibold rounded-lg border border-emerald-500/20">
                {activities.filter(a => a.isPublic).length} Public Achievements
              </span>
            </div>

            <div className="space-y-4">
              {activities.length === 0 ? (
                <div className="py-16 text-center text-slate-500 text-xs">
                  No activities recorded yet. Complete stages and submit quizzes with public progress enabled.
                </div>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="bg-[#0B0F17] border border-slate-800 rounded-xl p-4 flex justify-between items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2.5 py-0.5 bg-slate-900 text-slate-300 rounded font-semibold border border-slate-800">{act.course}</span>
                        <span className="text-xs text-slate-500">{new Date(act.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{act.title}</h4>
                    </div>
                    <div className="text-right">
                      <span className="text-xs px-3 py-1 bg-amber-500/10 text-amber-400 rounded-lg font-semibold border border-amber-500/20">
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
