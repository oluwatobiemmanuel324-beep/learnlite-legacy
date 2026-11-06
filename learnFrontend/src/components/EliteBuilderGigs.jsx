import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function EliteBuilderGigs({ user, onRenew }) {
  const [gigs, setGigs] = useState([]);
  const [error, setError] = useState('');
  const active = user?.builderStatus === 'ACTIVE' &&
    (!user.subscriptionExpiresAt || new Date(user.subscriptionExpiresAt) > new Date());

  const loadGigs = async () => {
    try {
      const response = await API.get('/v1/elite-builder/gigs');
      setGigs(response.data?.gigs || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load instructor gigs.');
    }
  };

  useEffect(() => {
    if (active) loadGigs();
  }, [active]);

  if (!active) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 p-5">
        <div className="border-b border-slate-800 pb-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Elite Builder Marketplace</p>
          <h1 className="mt-2 text-2xl font-black text-white">Renew to access Instructor Gigs</h1>
          <p className="mt-2 text-sm text-slate-400">Your platform access remains available, but gig applications are locked until your ₦5,000 subscription is renewed.</p>
        </div>
        <button type="button" onClick={onRenew} className="rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400">
          Renew with OPay · ₦5,000/month
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 p-5">
      <header className="border-b border-slate-800 pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Elite Builder Marketplace</p>
        <h1 className="mt-2 text-2xl font-black text-white">Instructor Gigs</h1>
        <p className="mt-2 text-sm text-slate-400">Browse instructor requests and build structured learning materials from their raw expertise.</p>
      </header>
      {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {gigs.length === 0 && !error && <p className="text-sm text-slate-500">No open gigs are available right now.</p>}
      <div className="space-y-3">
        {gigs.map((gig) => (
          <article key={gig.id} className="border-b border-slate-800/70 py-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold text-white">{gig.title}</h2>
                <p className="mt-1 text-sm text-slate-400">{gig.description}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-emerald-300">₦{Number(gig.amount).toLocaleString()}</span>
            </div>
            <button type="button" onClick={async () => { await API.post(`/v1/elite-builder/gigs/${gig.id}/apply`); setGigs((items) => items.filter((item) => item.id !== gig.id)); }} className="mt-3 rounded-lg border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/10">
              Apply for gig
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
