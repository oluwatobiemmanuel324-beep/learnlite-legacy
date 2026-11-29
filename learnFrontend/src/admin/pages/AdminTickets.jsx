import React, { useState, useEffect } from 'react';
import { LifeBuoy, Send, CheckCircle, RefreshCw } from 'lucide-react';
import API from '../../api/axios';

export default function AdminTickets() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await API.get('/v1/admin/tickets');
      setTickets(res.data.data || []);
      if (!selectedTicket && res.data.data?.length > 0) {
        setSelectedTicket(res.data.data[0]);
      }
    } catch (err) {
      console.error('Failed to load tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyMessage.trim() || !selectedTicket) return;

    try {
      await API.patch(`/v1/admin/tickets/${selectedTicket.id}/reply`, {
        replyMessage: replyMessage.trim(),
        status: 'RESOLVED',
        reason: 'Support ticket resolved by admin response',
      });
      setReplyMessage('');
      fetchTickets();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to reply.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Support Desk & Inquiries</h1>
          <p className="text-xs text-slate-400 mt-1">Review student questions, technical escalations, and issue official resolutions.</p>
        </div>
        <button
          onClick={fetchTickets}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[650px]">
        {/* Ticket List */}
        <div className="border border-slate-800 rounded-lg overflow-y-auto bg-slate-900/30 p-2 space-y-1">
          {loading ? (
            <div className="py-8 text-center text-slate-500 font-mono text-xs">Loading tickets...</div>
          ) : tickets.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs">No support tickets found.</div>
          ) : (
            tickets.map((t) => {
              const isSelected = selectedTicket?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className={`w-full text-left p-3 rounded-md transition ${
                    isSelected
                      ? 'bg-slate-800 border border-slate-700'
                      : 'hover:bg-slate-900/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">{t.user?.fullName}</span>
                    <span className={t.status === 'OPEN' ? 'text-amber-400' : 'text-emerald-400'}>{t.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-200 mt-1 truncate">{t.subject}</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-1">{new Date(t.createdAt).toLocaleDateString()}</div>
                </button>
              );
            })
          )}
        </div>

        {/* Ticket Conversation View */}
        <div className="md:col-span-2 border border-slate-800 rounded-lg bg-slate-900/40 flex flex-col overflow-hidden">
          {selectedTicket ? (
            <>
              {/* Header */}
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">{selectedTicket.subject}</h3>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    From: {selectedTicket.user?.fullName} ({selectedTicket.user?.email}) • Category: {selectedTicket.category || 'General'}
                  </div>
                </div>
                <span className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                  selectedTicket.status === 'OPEN'
                    ? 'bg-amber-950 text-amber-300 border border-amber-800'
                    : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                }`}>
                  {selectedTicket.status}
                </span>
              </div>

              {/* Message Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Initial Query */}
                <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>{selectedTicket.user?.fullName} (Student)</span>
                    <span>{new Date(selectedTicket.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap">{selectedTicket.description || selectedTicket.message}</p>
                </div>

                {/* Responses */}
                {(selectedTicket.responses || []).map((resp) => (
                  <div key={resp.id} className="bg-slate-900 p-3.5 rounded-lg border border-slate-800 space-y-1 ml-6">
                    <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400">
                      <span>{resp.sender?.fullName || 'Support Staff'}</span>
                      <span className="text-slate-500">{new Date(resp.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap">{resp.message}</p>
                  </div>
                ))}
              </div>

              {/* Reply Form */}
              <form onSubmit={handleReply} className="p-3 border-t border-slate-800 flex items-center gap-2 bg-slate-950">
                <input
                  type="text"
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Type an official resolution message..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  Resolve
                </button>
              </form>
            </>
          ) : (
            <div className="flex items-center justify-center flex-1 text-slate-500 text-xs">
              Select a ticket to view thread.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
