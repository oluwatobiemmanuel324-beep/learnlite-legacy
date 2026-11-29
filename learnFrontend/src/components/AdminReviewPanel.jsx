import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function AdminReviewPanel() {
  const [status, setStatus] = useState('PENDING_HUMAN_REVIEW');
  const [roadmaps, setRoadmaps] = useState([]);
  const [reasons, setReasons] = useState({});
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const { data } = await API.get(`/v1/admin/roadmaps?status=${status}`);
      setRoadmaps(data.roadmaps || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load moderation queue.');
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
    // load is intentionally recreated with the current request state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const moderate = async (id, action) => {
    try {
      await API.post(`/v1/admin/roadmaps/${id}/${action}`, action === 'reject' ? { reason: reasons[id] || 'Does not meet our content standards.' } : undefined);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Moderation action failed.');
    }
  };

  return <section className="mx-auto w-full max-w-6xl space-y-5"><header><h1 className="text-2xl font-black text-white">Roadmap Moderation</h1><p className="mt-1 text-sm text-slate-400">Review instructor submissions.</p></header>
    <div className="flex gap-2">{['PENDING_HUMAN_REVIEW', 'APPROVED', 'REJECTED'].map((value) => <button key={value} onClick={() => setStatus(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${status === value ? 'bg-slate-600 text-white' : 'bg-transparent text-slate-400'}`}>{value.replaceAll('_', ' ')}</button>)}</div>
    {error && <p className="text-sm text-red-400">{error}</p>}
    <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-transparent"><table className="w-full text-left text-sm"><thead className="border-b border-slate-800 text-xs uppercase text-slate-500"><tr><th className="p-4">Title</th><th className="p-4">Instructor</th><th className="p-4">Domain</th><th className="p-4">Actions</th></tr></thead><tbody>{roadmaps.map((roadmap) => <tr key={roadmap.id} className="border-b border-slate-800/70 text-slate-300"><td className="p-4 font-semibold text-white">{roadmap.title}</td><td className="p-4">{roadmap.instructor?.fullName || roadmap.instructorName || '—'}</td><td className="p-4">{roadmap.domain}</td><td className="p-4"><div className="flex flex-wrap gap-2">{status === 'PENDING_HUMAN_REVIEW' && <><button onClick={() => moderate(roadmap.id, 'approve')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs text-white">Approve 🛡️</button><input value={reasons[roadmap.id] || ''} onChange={(e) => setReasons({ ...reasons, [roadmap.id]: e.target.value })} placeholder="Rejection reason" className="min-w-32 rounded-lg bg-transparent px-2 py-1.5 text-xs text-white" /><button onClick={() => moderate(roadmap.id, 'reject')} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs text-white">Reject ❌</button></>}</div></td></tr>)}</tbody></table>{roadmaps.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No roadmaps in this queue.</p>}</div>
  </section>;
}
