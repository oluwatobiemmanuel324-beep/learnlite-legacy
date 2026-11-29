import React, { useState, useEffect } from 'react';
import { GitFork, CheckCircle, XCircle, Plus, Trash2, RefreshCw } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

export default function AdminSkillBranches() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [parentFilter, setParentFilter] = useState('');
  
  // Add branch form state
  const [newParent, setNewParent] = useState('');
  const [newBranch, setNewBranch] = useState('');

  // Reason modal state
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: '', branch: null });

  const fetchBranches = async () => {
    setLoading(true);
    try {
      const res = await API.get('/v1/admin/skill-branches', {
        params: { parentSkill: parentFilter || undefined }
      });
      setBranches(res.data.data || []);
    } catch (err) {
      console.error('Failed to load skill branches:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, [parentFilter]);

  const handleAddBranch = async (e) => {
    e.preventDefault();
    if (!newParent.trim() || !newBranch.trim()) return;

    try {
      await API.post('/v1/admin/skill-branches', {
        parentSkill: newParent.trim(),
        branchName: newBranch.trim(),
        isVerified: true,
        reason: `Admin created verified branch "${newBranch.trim()}" under "${newParent.trim()}"`,
      });
      setNewParent('');
      setNewBranch('');
      fetchBranches();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to create skill branch.');
    }
  };

  const handleModalConfirm = async (reason) => {
    const { type, branch } = modalConfig;
    try {
      if (type === 'TOGGLE_VERIFY') {
        await API.patch(`/v1/admin/skill-branches/${branch.id}/verify`, { reason });
      } else if (type === 'DELETE') {
        await API.delete(`/v1/admin/skill-branches/${branch.id}`, { data: { reason } });
      }
      fetchBranches();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Action failed.');
    } finally {
      setModalConfig({ isOpen: false, type: '', branch: null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Crowd-Sourced Skill Branching</h1>
          <p className="text-xs text-slate-400 mt-1">Review, approve, curate, and verify learner and instructor specializations.</p>
        </div>
        <button
          onClick={fetchBranches}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {/* Add New Branch Form */}
      <form onSubmit={handleAddBranch} className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-mono uppercase text-slate-300 tracking-wider">Curate Official Skill Branch</div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newParent}
            onChange={(e) => setNewParent(e.target.value)}
            placeholder="Parent Domain (e.g. Cybersecurity, Tailoring & Sewing)"
            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
          <input
            type="text"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
            placeholder="Specialized Branch (e.g. Penetration Testing, Agbada Embroidery)"
            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Verified Branch
          </button>
        </div>
      </form>

      {/* Branches Table */}
      <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
              <th className="py-2.5 px-4">Parent Skill</th>
              <th className="py-2.5 px-4">Branch Specialization</th>
              <th className="py-2.5 px-4">Usage Count</th>
              <th className="py-2.5 px-4">Verification Status</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-sans">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500 font-mono">Loading branches...</td>
              </tr>
            ) : branches.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">No skill branches found.</td>
              </tr>
            ) : (
              branches.map((b) => (
                <tr key={b.id} className="hover:bg-slate-800/20">
                  <td className="py-3 px-4 font-medium text-slate-200">{b.parentSkill}</td>
                  <td className="py-3 px-4 text-slate-300 font-mono">{b.branchName}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">{b.usageCount} learners</td>
                  <td className="py-3 px-4">
                    {b.isVerified ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
                        <CheckCircle className="h-3 w-3" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-slate-400 border border-slate-800">
                        <XCircle className="h-3 w-3" /> Unverified
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      onClick={() => setModalConfig({
                        isOpen: true,
                        type: 'TOGGLE_VERIFY',
                        branch: b,
                        title: `${b.isVerified ? 'Revoke' : 'Approve'} Verification: ${b.branchName}`,
                        description: `Toggle verification status for "${b.branchName}" under "${b.parentSkill}".`,
                        confirmText: b.isVerified ? 'Revoke' : 'Verify',
                      })}
                      className="px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-md"
                    >
                      {b.isVerified ? 'Revoke' : 'Approve'}
                    </button>
                    <button
                      onClick={() => setModalConfig({
                        isOpen: true,
                        type: 'DELETE',
                        branch: b,
                        title: `Delete Branch: ${b.branchName}`,
                        description: `Permanently delete skill branch "${b.branchName}".`,
                        confirmText: 'Delete Branch',
                        isDestructive: true,
                      })}
                      className="px-2 py-1 text-[11px] text-red-400 hover:text-red-300 bg-red-950/30 border border-red-800 rounded-md"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ReasonModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        description={modalConfig.description}
        confirmText={modalConfig.confirmText}
        isDestructive={modalConfig.isDestructive}
        onConfirm={handleModalConfirm}
        onCancel={() => setModalConfig({ isOpen: false, type: '', branch: null })}
      />
    </div>
  );
}
