import React, { useState, useEffect } from 'react';
import { 
  Users, 
  ShieldCheck, 
  GitFork, 
  AlertTriangle, 
  FileText, 
  WalletCards, 
  Activity, 
  HelpCircle,
  RefreshCw 
} from 'lucide-react';
import API from '../../api/axios';

export default function AdminDashboard({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await API.get('/v1/admin/stats/overview');
      setStats(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load system stats.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-slate-400 text-xs font-mono">
        <RefreshCw className="h-4 w-4 animate-spin mr-2" />
        Loading system telemetry...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-950/40 border border-red-800 rounded-md text-red-400 text-xs">
        {error}
      </div>
    );
  }

  const kpis = [
    { label: 'Total Registered Users', value: stats?.users?.total || 0, icon: Users, sub: `${stats?.users?.proUsers || 0} Pro Accounts` },
    { label: 'Learners', value: stats?.users?.learners || 0, icon: Users, sub: 'Active students' },
    { label: 'Instructors', value: stats?.users?.instructors || 0, icon: ShieldCheck, sub: 'Verified educators' },
    { label: 'Elite Builders', value: stats?.users?.builders || 0, icon: Activity, sub: 'Project builders' },
    { label: 'Curated Roadmaps', value: stats?.roadmaps?.total || 0, icon: FileText, sub: `${stats?.roadmaps?.verified || 0} Human-verified` },
    { label: 'Specialized Skill Branches', value: stats?.skillBranches?.total || 0, icon: GitFork, sub: `${stats?.skillBranches?.verified || 0} Approved` },
    { label: 'Platform Wallets', value: stats?.wallets?.total || 0, icon: WalletCards, sub: `${stats?.wallets?.frozen || 0} Frozen accounts` },
    { label: 'Escrow Gig Deals', value: stats?.escrowGigs?.total || 0, icon: ShieldCheck, sub: `${stats?.escrowGigs?.disputed || 0} Disputed mediation` },
    { label: 'Open Support Tickets', value: stats?.support?.openTickets || 0, icon: HelpCircle, sub: 'Awaiting resolution' },
    { label: 'Audit Actions', value: stats?.governance?.totalLogs || 0, icon: Activity, sub: `${stats?.governance?.pendingQueries || 0} Pending queries` },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">System Telemetry & Health</h1>
          <p className="text-xs text-slate-400 mt-1">Live platform governance metrics across LearnLite database.</p>
        </div>
        <button
          onClick={fetchStats}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md transition"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[11px] font-mono tracking-wider uppercase">{kpi.label}</span>
                <Icon className="h-4 w-4 text-slate-500" />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-100">{kpi.value}</div>
              <div className="text-[11px] text-slate-500 font-sans">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Audit Log Preview */}
      <div className="border border-slate-800 rounded-lg bg-slate-900/40 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h2 className="text-xs font-mono uppercase text-slate-300 tracking-wider">Recent Administrative Audit Events</h2>
          {onNavigate && (
            <button
              onClick={() => onNavigate('audit')}
              className="text-xs text-emerald-400 hover:underline font-mono"
            >
              View Full Audit Ledger →
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-500 font-mono text-[11px]">
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Administrator</th>
                <th className="py-2 px-3">Role</th>
                <th className="py-2 px-3">Action Type</th>
                <th className="py-2 px-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
              {(stats?.recentLogs || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">No recent audit logs recorded.</td>
                </tr>
              ) : (
                stats.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="py-2 px-3 text-slate-400">{new Date(log.createdAt).toLocaleTimeString()}</td>
                    <td className="py-2 px-3 text-slate-200">{log.admin?.fullName || log.admin?.email}</td>
                    <td className="py-2 px-3 text-slate-400">{log.adminRole}</td>
                    <td className="py-2 px-3 text-emerald-400 font-medium">{log.actionType}</td>
                    <td className="py-2 px-3 text-slate-300 font-sans text-xs">{log.reason}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
