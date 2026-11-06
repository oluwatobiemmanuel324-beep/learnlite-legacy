import { useEffect, useState } from 'react';
import API from '../api/axios';

export default function EliteBuilderWallet() {
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    API.get('/v1/elite-builder/wallet')
      .then((response) => setWallet(response.data))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load builder wallet.'));
  }, []);

  if (error) return <p className="p-4 text-sm text-red-300">{error}</p>;
  if (!wallet) return <p className="p-4 text-sm text-slate-400">Loading wallet...</p>;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4">
          <p className="text-xs text-emerald-300">Available balance</p>
          <p className="mt-1 text-2xl font-black text-white">₦{wallet.availableBalance.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
          <p className="text-xs text-amber-300">Pending escrow</p>
          <p className="mt-1 text-2xl font-black text-white">₦{wallet.pendingEscrow.toLocaleString()}</p>
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-bold text-white">Deal history</h3>
        <div className="divide-y divide-slate-800 border-y border-slate-800">
          {wallet.history.length === 0 && <p className="py-4 text-sm text-slate-500">No gig transactions yet.</p>}
          {wallet.history.map((deal) => (
            <div key={deal.id} className="flex items-center justify-between py-3 text-xs">
              <span className="text-slate-400">{deal.escrowStatus.replace('_', ' ')}</span>
              <span className="font-bold text-slate-200">₦{Number(deal.amount).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
