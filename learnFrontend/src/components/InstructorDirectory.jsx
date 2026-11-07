import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function InstructorDirectory() {
  const [instructors, setInstructors] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    API.get('/v1/instructor/directory').then(({ data }) => setInstructors(data.instructors || [])).catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load instructors.'));
  }, []);
  const joinGroup = async (token) => {
    try {
      await API.post(`/v1/mentor/secure-channel/${token}/join`);
      window.location.assign(`/mentor/${token}/chat`);
    } catch (requestError) {
      if (requestError.response?.status === 404) window.location.replace('/explore/instructors');
      else setError(requestError.response?.data?.message || 'Unable to join this group.');
    }
  };
  return <section className="mx-auto w-full max-w-4xl space-y-5"><header><h1 className="text-2xl font-black text-white">Explore Instructors</h1><p className="mt-1 text-sm text-slate-400">Learn from verified instructors and join their mentor groups.</p></header>{error && <p className="text-sm text-red-400">{error}</p>}<div className="grid gap-3">{instructors.map((instructor) => <article key={instructor.id} className="flex items-start gap-4 rounded-xl bg-slate-800 p-5"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-600/30 font-bold text-slate-300">{instructor.fullName?.[0] || '?'}</div><div className="min-w-0 flex-1"><h2 className="truncate text-base font-semibold text-white">{instructor.fullName}</h2><p className="text-xs text-emerald-400">{instructor.domain || 'Instructor'}</p><p className="mt-1 line-clamp-2 text-xs text-slate-400">{instructor.bio || 'Sharing practical learning paths on LearnLite.'}</p><div className="mt-2 flex gap-3 text-xs text-slate-500">  <span>Members {instructor.memberCount || 0}</span><span>Roadmaps {instructor.roadmapCount || 0}</span><span>Activity {instructor.activityScore || 0}</span></div></div><button onClick={() => joinGroup(instructor.groupHashToken)} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">Join Group</button></article>)}</div></section>;
}
