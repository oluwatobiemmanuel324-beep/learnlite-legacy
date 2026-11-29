import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Unlock, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

export default function AdminTrust() {
  const [activeSubTab, setActiveSubTab] = useState('wallets');
  const [wallets, setWallets] = useState([]);
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Reason modal
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: '', target: null });

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeSubTab === 'wallets') {
        const res = await API.get('/v1/admin/trust/wallets');
        setWallets(res.data.data || []);
      } else {
        const res = await API.get('/v1/admin/trust/gigs');
        setGigs(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load trust data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeSubTab]);

  const handleModalConfirm = async (reason) => {
    const { type, target, payload } = modalConfig;
    try {
      if (type === 'FREEZE_WALLET') {
        await API.patch(`/v1/admin/trust/wallets/${target.id}/freeze`, { reason });
      } else if (type === 'UNFREEZE_WALLET') {
        await API.patch(`/v1/admin/trust/wallets/${target.id}/unfreeze`, { reason });
      } else if (type === 'RESOLVE_GIG') {
        await API.patch(`/v1/admin/trust/gigs/${target.id}/resolve`, {
          resolution: payload.resolution,
          disputeNote: reason,
          reason,
        });
      }
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Action failed.');
    } finally {
      setModalConfig({ isOpen: false, type: '', target: null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Trust, Safety & Escrow Mediation</h1>
          <p className="text-xs text-slate-400 mt-1">Intervene on suspicious balances, freeze accounts, and arbitrate elite builder escrow disputes.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-900 border border-slate-800 rounded-md p-0.5 text-xs font-mono">
            <button
              onClick={() => setActiveSubTab('wallets')}
              className={`px-3 py-1 rounded ${activeSubTab === 'wallets' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'}`}
            >
              Wallets ({wallets.length})
            </button>
            <button
              onClick={() => setActiveSubTab('gigs')}
              className={`px-3 py-1 rounded ${activeSubTab === 'gigs' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'}`}
            >
              Escrow Gigs ({gigs.length})
            </button>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
      </div>

      {activeSubTab === 'wallets' && (
        <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                <th className="py-2.5 px-4">Account Holder</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Naira Balance</th>
                <th className="py-2.5 px-4">Marketplace Coins</th>
                <th className="py-2.5 px-4">Freeze State</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 font-mono">Loading wallets...</td>
                </tr>
              ) : wallets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No wallets found.</td>
                </tr>
              ) : (
                wallets.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-800/20">
                    <td className="py-3 px-4 font-medium text-slate-200">
                      <div>{w.user?.fullName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{w.user?.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">{w.user?.role}</td>
                    <td className="py-3 px-4 font-mono text-slate-200 font-semibold">₦{(w.balance || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono text-amber-400 font-semibold">{w.coinBalance || 0} Coins</td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {w.isFrozen ? (
                        <div>
                          <span className="text-red-400 font-bold flex items-center gap-1">
                            <Lock className="h-3 w-3" /> FROZEN
                          </span>
                          {w.freezeReason && <div className="text-[10px] text-slate-400 mt-0.5">{w.freezeReason}</div>}
                        </div>
                      ) : (
                        <span className="text-emerald-400">ACTIVE</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {w.isFrozen ? (
                        <button
                          onClick={() => setModalConfig({
                            isOpen: true,
                            type: 'UNFREEZE_WALLET',
                            target: w,
                            title: `Unfreeze Wallet: ${w.user?.fullName}`,
                            description: `Restore financial operations and withdrawals for ${w.user?.email}.`,
                            confirmText: 'Unfreeze Wallet',
                          })}
                          className="px-2.5 py-1 text-[11px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 rounded-md hover:bg-emerald-900"
                        >
                          <Unlock className="h-3 w-3 inline mr-1" /> Unfreeze
                        </button>
                      ) : (
                        <button
                          onClick={() => setModalConfig({
                            isOpen: true,
                            type: 'FREEZE_WALLET',
                            target: w,
                            title: `Freeze Wallet: ${w.user?.fullName}`,
                            description: `Immediately freeze all deposits, purchases, and withdrawals for ${w.user?.email}.`,
                            confirmText: 'Freeze Wallet',
                            isDestructive: true,
                          })}
                          className="px-2.5 py-1 text-[11px] font-mono bg-red-950/40 text-red-400 border border-red-800 rounded-md hover:bg-red-900/60"
                        >
                          <Lock className="h-3 w-3 inline mr-1" /> Freeze
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeSubTab === 'gigs' && (
        <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                <th className="py-2.5 px-4">Deal Title / ID</th>
                <th className="py-2.5 px-4">Instructor</th>
                <th className="py-2.5 px-4">Elite Builder</th>
                <th className="py-2.5 px-4">Escrow Amount</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Adjudication</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 font-mono">Loading gig deals...</td>
                </tr>
              ) : gigs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No gig deals currently in escrow.</td>
                </tr>
              ) : (
                gigs.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-800/20">
                    <td className="py-3 px-4 font-medium text-slate-200">
                      <div>{g.title || 'Elite Video Project'}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{g.id.slice(0, 8)}...</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div>{g.instructor?.fullName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{g.instructor?.email}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div>{g.builder?.fullName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{g.builder?.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-100">₦{(g.amount || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <span className={g.escrowStatus === 'DISPUTED' ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                        {g.escrowStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setModalConfig({
                          isOpen: true,
                          type: 'RESOLVE_GIG',
                          target: g,
                          payload: { resolution: 'COMPLETED' },
                          title: `Release Escrow to Builder (${g.builder?.fullName})`,
                          description: `Release ₦${(g.amount || 0).toLocaleString()} from escrow to builder.`,
                          confirmText: 'Release Escrow',
                        })}
                        className="px-2 py-1 text-[11px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 rounded-md"
                      >
                        Release Funds
                      </button>
                      <button
                        onClick={() => setModalConfig({
                          isOpen: true,
                          type: 'RESOLVE_GIG',
                          target: g,
                          payload: { resolution: 'DISPUTED' },
                          title: `Flag Escrow as Disputed: Deal ${g.id.slice(0, 8)}`,
                          description: 'Mark deal as disputed pending investigation.',
                          confirmText: 'Mark Disputed',
                          isDestructive: true,
                        })}
                        className="px-2 py-1 text-[11px] font-mono bg-amber-950/40 text-amber-400 border border-amber-800 rounded-md"
                      >
                        Dispute
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ReasonModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        description={modalConfig.description}
        confirmText={modalConfig.confirmText}
        isDestructive={modalConfig.isDestructive}
        onConfirm={handleModalConfirm}
        onCancel={() => setModalConfig({ isOpen: false, type: '', target: null })}
      />
    </div>
  );
}
