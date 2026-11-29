import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  GitFork, 
  FileText, 
  ShieldCheck, 
  TrendingUp, 
  Megaphone, 
  ScrollText, 
  LifeBuoy, 
  ArrowLeft, 
  Shield, 
  RefreshCw,
  LogOut
} from 'lucide-react';
import API from '../../api/axios';
import AdminDashboard from '../pages/AdminDashboard';
import AdminUsers from '../pages/AdminUsers';
import AdminSkillBranches from '../pages/AdminSkillBranches';
import AdminContent from '../pages/AdminContent';
import AdminTrust from '../pages/AdminTrust';
import AdminGrowth from '../pages/AdminGrowth';
import AdminAds from '../pages/AdminAds';
import AdminAudit from '../pages/AdminAudit';
import AdminTickets from '../pages/AdminTickets';

const ROLE_COLORS = {
  ROOT_ADMIN: 'bg-rose-950 text-rose-300 border-rose-800',
  CONTENT_ADMIN: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  TRUST_ADMIN: 'bg-amber-950 text-amber-300 border-amber-800',
  GROWTH_WEB_ADMIN: 'bg-sky-950 text-sky-300 border-sky-800',
  AD_CREATIVE_ADMIN: 'bg-indigo-950 text-indigo-300 border-indigo-800',
  NONE: 'bg-slate-900 text-slate-400 border-slate-800',
};

export default function AdminLayout({ activeTab, setActiveTab, onBackToApp, currentUser, onPerspectiveSwitch }) {
  const [demoAdmins, setDemoAdmins] = useState([]);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (currentUser?.adminRole === 'ROOT_ADMIN') {
      API.get('/v1/admin/auth/demo-admins')
        .then(res => setDemoAdmins(res.data.data || []))
        .catch(err => console.warn('Failed to load demo admins', err.message));
    }
  }, [currentUser?.adminRole]);

  const handleSwitch = async (targetRole) => {
    setSwitching(true);
    try {
      const res = await API.post('/v1/admin/auth/switch-perspective', { targetRole });
      if (res.data.token) {
        localStorage.setItem('token', res.data.token);
        if (onPerspectiveSwitch) onPerspectiveSwitch(res.data.admin);
      }
    } catch (err) {
      console.error('Failed to switch perspective', err);
    } finally {
      setSwitching(false);
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Admins & Honors', icon: Users },
    { id: 'skill-branches', label: 'Skill Branches', icon: GitFork },
    { id: 'content', label: 'Content Moderation', icon: FileText },
    { id: 'trust', label: 'Trust & Escrow', icon: ShieldCheck },
    { id: 'growth', label: 'Website Promo Blocks', icon: TrendingUp },
    { id: 'ads', label: 'Ad Campaigns', icon: Megaphone },
    { id: 'audit', label: 'Audit Accountability', icon: ScrollText },
    { id: 'tickets', label: 'Support Desk', icon: LifeBuoy },
  ];

  const currentRole = currentUser?.adminRole || 'ROOT_ADMIN';
  const roleBadgeStyle = ROLE_COLORS[currentRole] || ROLE_COLORS.NONE;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="h-14 border-b border-slate-800 bg-slate-950 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onBackToApp}
            className="flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-emerald-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Learner App
          </button>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            <span className="font-semibold text-sm tracking-wide text-slate-100">LearnLite Governance</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Role Badge */}
          <span className={`text-[11px] font-mono font-medium px-2.5 py-1 rounded-md border ${roleBadgeStyle}`}>
            {currentRole}
          </span>

          {/* ROOT_ADMIN Perspective Switcher */}
          {currentUser?.adminRole === 'ROOT_ADMIN' && demoAdmins.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-mono text-[11px]">View As:</span>
              <select
                disabled={switching}
                value={currentRole}
                onChange={(e) => handleSwitch(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-md text-xs text-slate-200 px-2 py-1 font-mono focus:outline-none focus:border-slate-700"
              >
                <option value="ROOT_ADMIN">Root Admin (All)</option>
                <option value="CONTENT_ADMIN">Content Admin</option>
                <option value="TRUST_ADMIN">Trust Admin</option>
                <option value="GROWTH_WEB_ADMIN">Growth Web Admin</option>
                <option value="AD_CREATIVE_ADMIN">Ad Creative Admin</option>
              </select>
            </div>
          )}

          {/* Admin User Name */}
          <div className="text-right">
            <div className="text-xs font-medium text-slate-200">{currentUser?.fullName || 'Admin User'}</div>
            <div className="text-[10px] text-slate-500 font-mono">{currentUser?.email}</div>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-56 border-r border-slate-800 bg-slate-950 p-4 space-y-1 shrink-0 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase text-slate-500 px-3 pb-2 tracking-wider">
            Navigation
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-xs font-medium transition ${
                  isActive
                    ? 'bg-slate-800 text-emerald-300 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Content Pane */}
        <main className="flex-1 bg-slate-950 overflow-y-auto p-6">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'dashboard' && <AdminDashboard onNavigate={setActiveTab} />}
            {activeTab === 'users' && <AdminUsers currentUser={currentUser} />}
            {activeTab === 'skill-branches' && <AdminSkillBranches />}
            {activeTab === 'content' && <AdminContent />}
            {activeTab === 'trust' && <AdminTrust />}
            {activeTab === 'growth' && <AdminGrowth />}
            {activeTab === 'ads' && <AdminAds />}
            {activeTab === 'audit' && <AdminAudit currentUser={currentUser} />}
            {activeTab === 'tickets' && <AdminTickets />}
          </div>
        </main>
      </div>
    </div>
  );
}
