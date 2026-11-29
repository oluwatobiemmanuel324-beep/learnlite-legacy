import { useState } from 'react';
import API from '../api/axios';
import { BookOpen, GraduationCap, Wrench } from 'lucide-react';

const ROLES = [
  {
    id: 'LEARNER',
    icon: BookOpen,
    title: 'Junior Boy',
    description: 'Access AI roadmaps, learn from verified instructors, and grow your skills.',
  },
  {
    id: 'INSTRUCTOR',
    icon: GraduationCap,
    title: 'Big Boy',
    description: 'Upload your human-crafted roadmaps, mentor learners, and earn Coins.',
  },
  {
    id: 'ELITE_BUILDER',
    icon: Wrench,
    title: 'Elite Builder',
    description: 'Create structured roadmaps and study materials for instructors to earn.',
  },
];

export default function RoleSelectModal({ onComplete }) {
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [languages, setLanguages] = useState([]);
  const [domain, setDomain] = useState('');
  const [cvUrl, setCvUrl] = useState('');

  const toggleLanguage = (language) => {
    setLanguages((current) => current.includes(language)
      ? current.filter((value) => value !== language)
      : [...current, language]);
  };

  const submit = async () => {
    if (!selected || loading) return;
    setLoading(true);
    setError('');
    try {
      if (selected === 'ELITE_BUILDER' && (!languages.length || !domain.trim())) {
        setError('Elite Builders must select a language and skill domain.');
        return;
      }
      const response = await API.post('/onboarding/role', { role: selected });
      let updatedUser = response.data?.user || { role: selected };
      if (selected === 'ELITE_BUILDER') {
        await API.post('/v1/elite-builder/profile', {
          languages,
          fieldOfStudy: domain.trim(),
          cvUrl: cvUrl.trim() || undefined,
        });
        const checkout = await API.post('/v1/elite-builder/subscription/checkout');
        updatedUser = { ...updatedUser, role: 'ELITE_BUILDER', ...(checkout.data?.user || {}) };
        if (checkout.data?.checkoutUrl) {
          window.location.assign(checkout.data.checkoutUrl);
          return;
        }
      }
      onComplete(updatedUser);
    } catch (requestError) {
      const status = requestError.response?.status;
      if (status === 401 || status === 403) {
        // Stale/expired token — clear everything and reload to Login
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.clear();
        window.location.replace('/');
        return;
      }
      setError(requestError.response?.data?.message || 'Unable to save your role. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-transparent p-6  sm:p-8">
        <h2 className="text-center text-2xl font-bold text-white">Choose Your Path</h2>
        <p className="mb-8 mt-2 text-center text-sm text-slate-400">This sets your experience on LearnLite.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {ROLES.map((role) => (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelected(role.id)}
              className={`flex flex-col items-center gap-3 rounded-xl border p-6 text-center transition-all ${
                selected === role.id
                  ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500'
                  : 'border-slate-700 bg-transparent hover:border-slate-500'
              }`}
            >
              <role.icon className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <span className="text-lg font-bold text-white">{role.title}</span>
              <span className="text-xs text-slate-400">{role.description}</span>
            </button>
          ))}
        </div>
        {selected === 'ELITE_BUILDER' && (
          <div className="mt-5 space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Elite Builder setup · ₦5,000/month</p>
            <div className="flex flex-wrap gap-2">
              {['English', 'Pidgin', 'Yoruba', 'Hausa', 'Igbo'].map((language) => (
                <button key={language} type="button" onClick={() => toggleLanguage(language)} className={`rounded-lg border px-3 py-1.5 text-xs ${languages.includes(language) ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-slate-700 text-slate-400'}`}>
                  {language}
                </button>
              ))}
            </div>
            <input value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="Skill domain, e.g. Cybersecurity" className="w-full rounded-lg border border-slate-700 bg-transparent px-3 py-2 text-sm text-white outline-none focus:border-amber-400" />
            <label className="block rounded-lg border border-dashed border-slate-700 bg-transparent px-3 py-3 text-xs text-slate-400">
              <span className="mb-2 block font-semibold text-slate-300">CV / portfolio document (optional)</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setCvUrl(String(reader.result || ''));
                  reader.readAsDataURL(file);
                }}
                className="block w-full text-xs"
              />
            </label>
          </div>
        )}
        {error && <p className="mt-4 text-center text-sm text-red-400">{error}</p>}
        <button
          type="button"
          onClick={submit}
          disabled={!selected || loading}
          className="mt-8 w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? 'Saving...' : 'Continue →'}
        </button>
      </div>
    </div>
  );
}
