import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function InstructorRoadmapBrowse() {
  const [roadmaps, setRoadmaps] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { API.get('/v1/instructor/roadmaps/browse').then(({ data }) => setRoadmaps(data.roadmaps || [])).catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load roadmaps.')); }, []);
  const unlock = async (id) => {
    try { await API.post(`/v1/instructor/roadmaps/${id}/access`); window.location.assign(`/roadmaps/instructor/${id}`); }
    catch (requestError) { setError(requestError.response?.status === 402 ? 'Insufficient coins. Open Wallet & Funds to buy coins.' : requestError.response?.data?.message || 'Unable to unlock roadmap.'); }
  };
  return <section className="mx-auto w-full max-w-5xl space-y-5"><header><h1 className="text-2xl font-black text-white">Instructor Roadmaps</h1><p className="mt-1 text-sm text-slate-400">Browse human-verified learning paths.</p></header>{error && <p className="text-sm text-red-400">{error}</p>}<div className="grid gap-4 md:grid-cols-2">{roadmaps.map((roadmap) => <article key={roadmap.id} className="rounded-2xl border border-slate-800 bg-transparent p-5"><div className="flex items-start justify-between gap-3"><h2 className="font-bold text-white">{roadmap.title}</h2><span className="text-xs text-yellow-400">{roadmap.isFree ? 'Free' : `${roadmap.coinPrice} 🪙`}</span></div><p className="mt-1 text-xs text-emerald-400">{roadmap.domain}</p><p className="mt-3 line-clamp-3 text-sm text-slate-400">{roadmap.description || 'A practical roadmap from a LearnLite instructor.'}</p><p className="mt-3 text-xs text-slate-500">By {roadmap.instructor?.fullName || 'Verified instructor'} · {roadmap.accessCount || 0} accesses</p><button onClick={() => unlock(roadmap.id)} className="mt-4 w-full rounded-xl bg-slate-600 py-2.5 text-sm font-semibold text-white hover:bg-slate-500">{roadmap.isFree ? 'Open Roadmap' : 'Unlock Roadmap'}</button></article>)}</div></section>;
}
