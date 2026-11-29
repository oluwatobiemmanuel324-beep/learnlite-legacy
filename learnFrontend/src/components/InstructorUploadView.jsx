import { useEffect, useState } from 'react';
import API from '../api/axios';

const DOMAINS = ['Cybersecurity', 'Forex', 'Web Development', 'Freelancing', 'Software Engineering', 'Data Science'];

const statusLabel = {
  PENDING_HUMAN_REVIEW: ['🕐', 'Under Review', 'text-yellow-400'],
  APPROVED: ['🛡️', 'Human Verified', 'text-emerald-400'],
  REJECTED: ['❌', 'Rejected', 'text-red-400'],
};

export default function InstructorUploadView() {
  const [form, setForm] = useState({ title: '', domain: DOMAINS[0], description: '', coinPrice: 0, content: '' });
  const [file, setFile] = useState(null);
  const [roadmaps, setRoadmaps] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadRoadmaps = async () => {
    try {
      const { data } = await API.get('/v1/instructor/roadmaps');
      setRoadmaps(data.roadmaps || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load your roadmaps.');
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(loadRoadmaps, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      await API.post('/v1/instructor/roadmaps', {
        ...form,
        coinPrice: Number(form.coinPrice) || 0,
        fileName: file?.name || null,
        fileUrl: file ? URL.createObjectURL(file) : null,
      });
      setMessage('Roadmap submitted for human review.');
      setForm({ title: '', domain: DOMAINS[0], description: '', coinPrice: 0, content: '' });
      setFile(null);
      await loadRoadmaps();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to submit roadmap.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-black text-white">Instructor Roadmaps</h1>
        <p className="mt-1 text-sm text-slate-400">Share human-crafted learning paths for review.</p>
      </header>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-800 bg-transparent p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-slate-300">Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-700 bg-transparent p-3 text-white" /></label>
          <label className="text-sm text-slate-300">Domain<select value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-700 bg-transparent p-3 text-white">{DOMAINS.map((domain) => <option key={domain}>{domain}</option>)}</select></label>
        </div>
        <label className="block text-sm text-slate-300">Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows="3" className="mt-1 w-full rounded-xl border border-slate-700 bg-transparent p-3 text-white" /></label>
        <label className="block text-sm text-slate-300">Roadmap content<textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows="5" placeholder="Optional text content or outline" className="mt-1 w-full rounded-xl border border-slate-700 bg-transparent p-3 text-white" /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-slate-300">Price in Coins<input type="number" min="0" value={form.coinPrice} onChange={(e) => setForm({ ...form, coinPrice: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-700 bg-transparent p-3 text-white" /></label>
          <label className="flex cursor-pointer flex-col justify-end rounded-xl border border-dashed border-slate-700 p-3 text-sm text-slate-400">PDF, DOCX, TXT<input type="file" accept=".pdf,.docx,.txt,.md" onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-2 text-xs" /></label>
        </div>
        {message && <p className="text-sm text-emerald-400">{message}</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={loading} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">{loading ? 'Submitting...' : 'Submit for Review'}</button>
      </form>
      <div className="rounded-2xl border border-slate-800 bg-transparent p-5">
        <h2 className="mb-4 text-lg font-bold text-white">My Roadmaps</h2>
        <div className="space-y-3">{roadmaps.length === 0 ? <p className="text-sm text-slate-500">No roadmaps submitted yet.</p> : roadmaps.map((roadmap) => {
          const [icon, label, color] = statusLabel[roadmap.status] || ['•', roadmap.status, 'text-slate-400'];
          return <div key={roadmap.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-transparent p-4"><div><p className="font-semibold text-white">{roadmap.title}</p><p className="text-xs text-slate-400">{roadmap.domain} · {roadmap.coinPrice || 0} Coins</p></div><span className={`text-xs ${color}`}>{icon} {label}</span></div>;
        })}</div>
      </div>
    </section>
  );
}
