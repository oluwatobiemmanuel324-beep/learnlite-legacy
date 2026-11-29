import React, { useState, useEffect } from 'react';
import { ScrollText, MessageSquare, Check, RefreshCw } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

export default function AdminAudit({ currentUser }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Query modal state
  const [queryModal, setQueryModal] = useState({ isOpen: false, log: null });
  const [answerModal, setAnswerModal] = useState({ isOpen: false, query: null });

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await API.get('/v1/admin/audit');
      setLogs(res.data.data || []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleIssueQuery = async (question) => {
    try {
      await API.post('/v1/admin/audit/query', {
        auditLogId: queryModal.log.id,
        queriedAdminId: queryModal.log.adminId,
        question,
      });
      fetchLogs();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to issue query.');
    } finally {
      setQueryModal({ isOpen: false, log: null });
    }
  };

  const handleAnswerQuery = async (response) => {
    try {
      await API.patch(`/v1/admin/audit/query/${answerModal.query.id}/answer`, { response });
      fetchLogs();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to answer query.');
    } finally {
      setAnswerModal({ isOpen: false, query: null });
    }
  };

  const handleClearQuery = async (queryId) => {
    try {
      await API.patch(`/v1/admin/audit/query/${queryId}/clear`);
      fetchLogs();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to clear query.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Immutable Audit Log & Accountability</h1>
          <p className="text-xs text-slate-400 mt-1">Chronological record of all administrative actions. Root Admin can query any action for accountability.</p>
        </div>
        <button
          onClick={fetchLogs}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="py-8 text-center text-slate-500 font-mono text-xs">Loading audit ledger...</div>
        ) : logs.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs">No audit logs recorded.</div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-200">{log.admin?.fullName || 'Admin'}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                    {log.adminRole}
                  </span>
                  <span className="text-slate-500 font-mono text-[11px]">• {new Date(log.createdAt).toLocaleString()}</span>
                </div>
                <span className="font-mono text-emerald-400 text-xs font-medium">{log.actionType}</span>
              </div>

              <div className="text-xs text-slate-300 font-sans bg-slate-950 p-2.5 rounded border border-slate-800/80">
                <span className="text-slate-500 font-mono text-[11px] block mb-0.5">MANDATORY REASON:</span>
                {log.reason}
              </div>

              {/* Queries Thread */}
              {(log.queries || []).length > 0 && (
                <div className="pl-4 border-l-2 border-slate-800 space-y-2 pt-1">
                  {log.queries.map((q) => (
                    <div key={q.id} className="bg-slate-900 border border-slate-800 rounded p-2.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-amber-400 font-medium">QUERY FOR: {q.queriedAdmin?.fullName}</span>
                        <span className="font-mono text-slate-500">{q.status}</span>
                      </div>
                      <p className="text-slate-200">{q.question}</p>
                      {q.response && (
                        <div className="pt-1 text-slate-400 border-t border-slate-800/60">
                          <span className="text-slate-500 font-mono text-[10px] block">RESPONSE:</span>
                          {q.response}
                        </div>
                      )}
                      <div className="flex justify-end gap-2 pt-1">
                        {q.status === 'PENDING' && (currentUser?.id === q.queriedAdminId || currentUser?.adminRole === 'ROOT_ADMIN') && (
                          <button
                            onClick={() => setAnswerModal({ isOpen: true, query: q })}
                            className="px-2 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-200 rounded border border-slate-700"
                          >
                            Answer Query
                          </button>
                        )}
                        {q.status === 'ANSWERED' && currentUser?.adminRole === 'ROOT_ADMIN' && (
                          <button
                            onClick={() => handleClearQuery(q.id)}
                            className="px-2 py-0.5 text-[10px] font-mono bg-emerald-950 text-emerald-300 rounded border border-emerald-800"
                          >
                            <Check className="h-3 w-3 inline mr-1" /> Clear Query
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Root Admin Actions */}
              {currentUser?.adminRole === 'ROOT_ADMIN' && (log.queries || []).length === 0 && (
                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => setQueryModal({ isOpen: true, log })}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-md transition"
                  >
                    <MessageSquare className="h-3 w-3" />
                    Issue Accountability Query
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Query Modal */}
      <ReasonModal
        isOpen={queryModal.isOpen}
        title={`Query Admin Action: ${queryModal.log?.actionType}`}
        description={`Require ${queryModal.log?.admin?.fullName} to explain this administrative decision under oath of audit.`}
        confirmText="Issue Query"
        onConfirm={handleIssueQuery}
        onCancel={() => setQueryModal({ isOpen: false, log: null })}
      />

      {/* Answer Modal */}
      <ReasonModal
        isOpen={answerModal.isOpen}
        title="Submit Accountability Response"
        description="Provide a complete and factual explanation in response to this administrative inquiry."
        confirmText="Submit Explanation"
        onConfirm={handleAnswerQuery}
        onCancel={() => setAnswerModal({ isOpen: false, query: null })}
      />
    </div>
  );
}
