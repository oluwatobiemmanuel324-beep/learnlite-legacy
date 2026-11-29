import React, { useState, useEffect } from 'react';
import { Users, Award, Shield, Search, RefreshCw, UserPlus, ShieldAlert, CheckCircle, AlertTriangle, KeyRound } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

const ROLE_BADGES = {
  ROOT_ADMIN: 'bg-rose-950/80 text-rose-300 border-rose-800',
  CONTENT_ADMIN: 'bg-emerald-950/80 text-emerald-300 border-emerald-800',
  TRUST_ADMIN: 'bg-amber-950/80 text-amber-300 border-amber-800',
  GROWTH_WEB_ADMIN: 'bg-sky-950/80 text-sky-300 border-sky-800',
  AD_CREATIVE_ADMIN: 'bg-indigo-950/80 text-indigo-300 border-indigo-800',
  NONE: 'bg-slate-900 text-slate-500 border-slate-800',
};

const ASSIGNABLE_ROLES = [
  { value: 'CONTENT_ADMIN', label: 'Content Admin (Moderation & Broadcasts)' },
  { value: 'TRUST_ADMIN', label: 'Trust & Safety Admin (Escrow, Disputes & Wallets)' },
  { value: 'GROWTH_WEB_ADMIN', label: 'Growth & Web Admin (Promo Blocks)' },
  { value: 'AD_CREATIVE_ADMIN', label: 'Ad Creative Admin (Advertising Campaigns)' },
];

export default function AdminUsers({ currentUser }) {
  const [activeTab, setActiveTab] = useState('STAFF'); // 'STAFF' | 'USERS'

  // Tab 1: Staff management state
  const [staffList, setStaffList] = useState([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [provisionEmail, setProvisionEmail] = useState('');
  const [provisionName, setProvisionName] = useState('');
  const [provisionRole, setProvisionRole] = useState('CONTENT_ADMIN');
  const [provisionReason, setProvisionReason] = useState('');
  const [provisionSubmitting, setProvisionSubmitting] = useState(false);
  const [provisionFeedback, setProvisionFeedback] = useState(null); // { type: 'success' | 'error', text: '' }

  // Tab 2: Users & honors state
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [honorFilter, setHonorFilter] = useState('ALL');

  // Reason modal state
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: '', user: null, payload: null, title: '', description: '', isDestructive: false });

  // Role change modal state for staff
  const [roleChangeModal, setRoleChangeModal] = useState({ isOpen: false, user: null, selectedRole: 'CONTENT_ADMIN' });

  // Fetch Staff
  const fetchStaff = async () => {
    setStaffLoading(true);
    try {
      const res = await API.get('/v1/admin/users/staff');
      setStaffList(res.data.data || []);
    } catch (err) {
      console.error('Failed to load admin staff:', err);
    } finally {
      setStaffLoading(false);
    }
  };

  // Fetch Platform Users
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const res = await API.get('/v1/admin/users', {
        params: { search, role: roleFilter, honorStatus: honorFilter }
      });
      setUsers(res.data.data || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'STAFF') {
      fetchStaff();
    } else {
      fetchUsers();
    }
  }, [activeTab, roleFilter, honorFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers();
  };

  // Pre-register / Provision Admin Submit
  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    if (!provisionEmail.trim() || !provisionReason.trim()) {
      setProvisionFeedback({ type: 'error', text: 'Email and audit reason are required.' });
      return;
    }

    setProvisionSubmitting(true);
    setProvisionFeedback(null);
    try {
      const res = await API.post('/v1/admin/users/provision-admin', {
        email: provisionEmail.trim(),
        fullName: provisionName.trim() || undefined,
        adminRole: provisionRole,
        reason: provisionReason.trim(),
      });
      setProvisionFeedback({ type: 'success', text: res.data.message || 'Administrator provisioned successfully.' });
      setProvisionEmail('');
      setProvisionName('');
      setProvisionReason('');
      fetchStaff();
    } catch (err) {
      setProvisionFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to provision admin.'
      });
    } finally {
      setProvisionSubmitting(false);
    }
  };

  // Handle generic modal confirm
  const handleModalConfirm = async (reason) => {
    const { type, user, payload } = modalConfig;
    try {
      if (type === 'HONOR') {
        await API.patch(`/v1/admin/users/${user.id}/honor`, {
          honorCertStatus: payload.honorCertStatus,
          honorTitle: payload.honorTitle,
          reason,
        });
        fetchUsers();
      } else if (type === 'ROLE' || type === 'REVOKE_ROLE') {
        await API.patch(`/v1/admin/users/${user.id}/role`, {
          adminRole: payload.adminRole,
          reason,
        });
        if (activeTab === 'STAFF') fetchStaff();
        if (activeTab === 'USERS') fetchUsers();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Action failed.');
    } finally {
      setModalConfig({ isOpen: false, type: '', user: null, payload: null, title: '', description: '', isDestructive: false });
    }
  };

  const isPrimaryRoot = (email) => email?.toLowerCase() === 'oluwatobiemmanuel324@gmail.com';
  const isCurrentUser = (id) => currentUser?.id === id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Admins & Honors Governance</h1>
          <p className="text-xs text-slate-400 mt-1">
            Dedicated administrative role provisioning, access revocation, and platform user Certificate of Honor management.
          </p>
        </div>
        <button
          onClick={() => (activeTab === 'STAFF' ? fetchStaff() : fetchUsers())}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md transition"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {/* Top Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveTab('STAFF')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-mono border-b-2 transition -mb-px ${
            activeTab === 'STAFF'
              ? 'border-rose-500 text-rose-400 bg-rose-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Shield className="h-3.5 w-3.5" />
          Admin Personnel & Roles ({staffList.length})
        </button>
        <button
          onClick={() => setActiveTab('USERS')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-mono border-b-2 transition -mb-px ${
            activeTab === 'USERS'
              ? 'border-amber-500 text-amber-400 bg-amber-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          Users & Instructor Honors
        </button>
      </div>

      {/* TAB 1: ADMIN PERSONNEL & ROLES */}
      {activeTab === 'STAFF' && (
        <div className="space-y-6">
          {/* ROOT_ADMIN ONLY: Provision / Pre-Register Box */}
          {currentUser?.adminRole === 'ROOT_ADMIN' ? (
            <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-5">
              <div className="flex items-center gap-2 text-slate-200 font-mono text-xs font-bold uppercase tracking-wider mb-2">
                <UserPlus className="h-4 w-4 text-rose-400" />
                Pre-Register & Provision Administrator Access
              </div>
              <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                Assign an admin role to an email address. If the account does not yet exist in LearnLite, it will be pre-registered so that when they authenticate via Google OAuth, they immediately bypass learner onboarding and access the Admin Portal.
              </p>

              {provisionFeedback && (
                <div
                  className={`p-3 rounded-md mb-4 text-xs flex items-center gap-2 border ${
                    provisionFeedback.type === 'success'
                      ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800'
                      : 'bg-rose-950/50 text-rose-300 border-rose-800'
                  }`}
                >
                  {provisionFeedback.type === 'success' ? (
                    <CheckCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  )}
                  <span>{provisionFeedback.text}</span>
                </div>
              )}

              <form onSubmit={handleProvisionSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="admin.colleague@example.com"
                      value={provisionEmail}
                      onChange={(e) => setProvisionEmail(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-rose-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Full Name (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Alex Vance"
                      value={provisionName}
                      onChange={(e) => setProvisionName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Admin Role *</label>
                    <select
                      value={provisionRole}
                      onChange={(e) => setProvisionRole(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-rose-500 font-mono"
                    >
                      {ASSIGNABLE_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    Audit Log Justification (Mandatory) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Onboarded new Trust & Escrow Lead for dispute resolution team."
                    value={provisionReason}
                    onChange={(e) => setProvisionReason(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={provisionSubmitting}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-900/60 hover:bg-rose-800 text-rose-200 border border-rose-700/80 rounded-md text-xs font-mono font-medium transition disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {provisionSubmitting ? 'Provisioning...' : 'Provision Administrator'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="bg-slate-900/30 border border-slate-800 rounded-lg p-4 text-xs text-slate-400 font-mono">
              Note: Only ROOT_ADMIN accounts can pre-register new administrators or change administrative roles.
            </div>
          )}

          {/* Active Administrators Directory */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-200 font-mono uppercase tracking-wide">
                Active Platform Administrators ({staffList.length})
              </h2>
            </div>

            <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                    <th className="py-2.5 px-4">Administrator</th>
                    <th className="py-2.5 px-4">Admin Role</th>
                    <th className="py-2.5 px-4">Base Account</th>
                    <th className="py-2.5 px-4">Onboarding</th>
                    <th className="py-2.5 px-4">Joined / Created</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {staffLoading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 font-mono">
                        Loading admin staff directory...
                      </td>
                    </tr>
                  ) : staffList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No administrators found.
                      </td>
                    </tr>
                  ) : (
                    staffList.map((admin) => {
                      const isRoot = admin.adminRole === 'ROOT_ADMIN';
                      const isProtected = isPrimaryRoot(admin.email);
                      const isSelf = isCurrentUser(admin.id);
                      const canModify = currentUser?.adminRole === 'ROOT_ADMIN' && !isProtected && !isSelf;

                      return (
                        <tr key={admin.id} className="hover:bg-slate-800/20">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-200">{admin.fullName || '—'}</span>
                              {isProtected && (
                                <span className="text-[10px] bg-rose-950 text-rose-300 border border-rose-800 px-1.5 py-0.5 rounded font-mono">
                                  Primary Root
                                </span>
                              )}
                              {isSelf && (
                                <span className="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-1.5 py-0.5 rounded font-mono">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">{admin.email}</div>
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px]">
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                                ROLE_BADGES[admin.adminRole] || ROLE_BADGES.NONE
                              }`}
                            >
                              {admin.adminRole}
                            </span>
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                            {admin.role}
                          </td>

                          <td className="py-3 px-4 text-xs font-mono">
                            {admin.hasCompletedOnboarding ? (
                              <span className="text-emerald-400">Bypassed / Done</span>
                            ) : (
                              <span className="text-amber-400">Pending</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-slate-400 text-[11px] font-mono">
                            {admin.createdAt ? new Date(admin.createdAt).toLocaleDateString() : '—'}
                          </td>

                          <td className="py-3 px-4 text-right space-x-2">
                            {canModify ? (
                              <>
                                {/* Change Role Button */}
                                <button
                                  onClick={() =>
                                    setRoleChangeModal({
                                      isOpen: true,
                                      user: admin,
                                      selectedRole: admin.adminRole,
                                    })
                                  }
                                  className="px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-md transition"
                                >
                                  Change Role
                                </button>

                                {/* Revoke Privileges Button */}
                                <button
                                  onClick={() =>
                                    setModalConfig({
                                      isOpen: true,
                                      type: 'REVOKE_ROLE',
                                      user: admin,
                                      payload: { adminRole: 'NONE' },
                                      title: `Revoke Admin Access: ${admin.fullName || admin.email}`,
                                      description: `Are you sure you want to revoke administrative access for ${admin.email}? Their admin privileges will be reset to NONE immediately.`,
                                      isDestructive: true,
                                    })
                                  }
                                  className="px-2.5 py-1 text-[11px] font-mono bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/80 rounded-md transition"
                                >
                                  Revoke
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-600 font-mono">
                                {isProtected ? 'Protected' : isSelf ? 'Active Session' : 'Restricted'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USERS & INSTRUCTOR HONORS */}
      {activeTab === 'USERS' && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[240px] relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full bg-slate-900 border border-slate-800 rounded-md pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-700"
              />
            </form>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-md text-xs text-slate-300 px-3 py-1.5 focus:outline-none font-mono"
            >
              <option value="ALL">All Roles</option>
              <option value="LEARNER">Learner</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="ELITE_BUILDER">Elite Builder</option>
            </select>

            <select
              value={honorFilter}
              onChange={(e) => setHonorFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-md text-xs text-slate-300 px-3 py-1.5 focus:outline-none font-mono"
            >
              <option value="ALL">All Honor Statuses</option>
              <option value="NONE">None</option>
              <option value="DEMO">Demo Certificate</option>
              <option value="REGISTERED">Registered Official</option>
            </select>
          </div>

          {/* Platform Users Table */}
          <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-4">Platform Role</th>
                  <th className="py-2.5 px-4">Admin Status</th>
                  <th className="py-2.5 px-4">Honor Certificate</th>
                  <th className="py-2.5 px-4">Field / Branch</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {usersLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 font-mono">
                      Loading users...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No users found matching query.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/20">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-200">{u.fullName || '—'}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                      </td>

                      <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                        {u.role}
                        {u.isPro && <span className="ml-1 text-amber-400 font-bold">[PRO]</span>}
                      </td>

                      <td className="py-3 px-4 font-mono text-[11px]">
                        {u.adminRole !== 'NONE' ? (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${
                              ROLE_BADGES[u.adminRole] || ROLE_BADGES.NONE
                            }`}
                          >
                            {u.adminRole}
                          </span>
                        ) : (
                          <span className="text-slate-600 font-mono text-[11px]">NONE</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {u.honorCertStatus !== 'NONE' ? (
                          <div className="flex items-center gap-1.5">
                            <Award className="h-3.5 w-3.5 text-amber-400" />
                            <span className="font-mono text-[11px] text-amber-300">{u.honorCertStatus}</span>
                            {u.honorTitle && <span className="text-[10px] text-slate-400">({u.honorTitle})</span>}
                          </div>
                        ) : (
                          <span className="text-slate-600 font-mono text-[11px]">None</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-400 text-xs">
                        <div>{u.fieldOfStudy || '—'}</div>
                        {u.selectedBranch && <div className="text-[10px] text-slate-500">↳ {u.selectedBranch}</div>}
                      </td>

                      <td className="py-3 px-4 text-right space-x-2">
                        {/* Award / Modify Honor */}
                        <button
                          onClick={() => {
                            const title = prompt(
                              'Enter Honor Certificate Title (e.g. Distinguished Cybersecurity Mentor):',
                              u.honorTitle || ''
                            );
                            if (title !== null) {
                              setModalConfig({
                                isOpen: true,
                                type: 'HONOR',
                                user: u,
                                payload: { honorCertStatus: 'REGISTERED', honorTitle: title },
                                title: `Grant Honor Certificate: ${u.fullName || u.email}`,
                                description: `Award verified Certificate of Honor (${title}) to ${u.email}.`,
                                isDestructive: false,
                              });
                            }
                          }}
                          className="px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-md transition"
                        >
                          Honor
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Change Modal for Admin Personnel */}
      {roleChangeModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-5 space-y-4">
            <div className="flex items-center gap-2 text-slate-100 font-mono text-xs font-bold uppercase tracking-wider">
              <KeyRound className="h-4 w-4 text-rose-400" />
              Update Administrator Role
            </div>

            <p className="text-xs text-slate-400">
              Select a new administrative role for{' '}
              <span className="font-mono text-slate-200">{roleChangeModal.user?.email}</span>.
            </p>

            <div>
              <label className="block text-[11px] font-mono text-slate-400 mb-1">New Admin Role</label>
              <select
                value={roleChangeModal.selectedRole}
                onChange={(e) =>
                  setRoleChangeModal((prev) => ({ ...prev, selectedRole: e.target.value }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-rose-500"
              >
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleChangeModal({ isOpen: false, user: null, selectedRole: 'CONTENT_ADMIN' })}
                className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-slate-200 bg-slate-800 rounded-md transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetUser = roleChangeModal.user;
                  const newRole = roleChangeModal.selectedRole;
                  setRoleChangeModal({ isOpen: false, user: null, selectedRole: 'CONTENT_ADMIN' });
                  setModalConfig({
                    isOpen: true,
                    type: 'ROLE',
                    user: targetUser,
                    payload: { adminRole: newRole },
                    title: `Confirm Admin Role Change: ${targetUser.email}`,
                    description: `Change administrative privileges for ${targetUser.email} to ${newRole}.`,
                    isDestructive: false,
                  });
                }}
                className="px-3 py-1.5 text-xs font-mono text-rose-200 bg-rose-950 hover:bg-rose-900 border border-rose-800 rounded-md transition"
              >
                Proceed to Audit Reason
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Audit Reason Modal */}
      <ReasonModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        description={modalConfig.description}
        isDestructive={modalConfig.isDestructive}
        onConfirm={handleModalConfirm}
        onCancel={() => setModalConfig({ isOpen: false, type: '', user: null, payload: null, title: '', description: '', isDestructive: false })}
      />
    </div>
  );
}
