import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function InstructorGroupChat() {
  const token = window.location.pathname.split('/')[2];
  const [messages, setMessages] = useState([]);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const load = async () => { try { const { data } = await API.get(`/v1/mentor/secure-channel/${token}/messages`); setMessages(data.messages || []); } catch (requestError) { if (requestError.response?.status === 404) window.location.replace('/explore/instructors'); else setError(requestError.response?.data?.message || 'Unable to load messages.'); } };
  useEffect(() => {
    const initialLoad = window.setTimeout(load, 0);
    const timer = window.setInterval(load, 5000);
    return () => { window.clearTimeout(initialLoad); window.clearInterval(timer); };
    // load is intentionally recreated with the current channel token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  const send = async (event) => { event.preventDefault(); if (!content.trim()) return; try { await API.post(`/v1/mentor/secure-channel/${token}/messages`, { content: content.trim() }); setContent(''); await load(); } catch (requestError) { setError(requestError.response?.data?.message || 'Unable to send message.'); } };
  return <section className="mx-auto flex h-full w-full max-w-3xl flex-col rounded-2xl border border-slate-800 bg-transparent p-5"><h1 className="text-xl font-bold text-white">Mentor Group</h1>{error && <p className="mt-2 text-sm text-red-400">{error}</p>}<div className="my-4 flex-1 space-y-3 overflow-y-auto rounded-xl bg-transparent p-4">{messages.map((message) => <div key={message.id} className="rounded-lg bg-transparent p-3"><p className="text-sm text-slate-200">{message.content}</p><p className="mt-1 text-[10px] text-slate-500">{message.sender?.fullName || 'Member'}</p></div>)}{messages.length === 0 && <p className="text-center text-sm text-slate-500">No messages yet.</p>}</div><form onSubmit={send} className="flex gap-2"><input value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write a message..." className="flex-1 rounded-xl border border-slate-700 bg-transparent px-3 py-2 text-sm text-white" /><button className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">Send</button></form></section>;
}
