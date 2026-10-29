import React, { useState, useEffect } from 'react';

export default function Chat({ userId = 'user_123', userName = 'Student' }) {
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]);

  // Modal state for joining via unique ID string
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinIdInput, setJoinIdInput] = useState('');

  // 1. Create Study Group handler
  const handleCreateGroup = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/chat/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, groupName: `${userName}'s Study Hub` })
      });
      const data = await res.json();
      if (res.ok && data.group) {
        const uniqueId = data.group.id?.slice(0, 8) || 'hub';
        const groupObj = { ...data.group, uniqueId };
        setActiveGroup(groupObj);
        setGroups((prev) => [groupObj, ...prev]);
        setMessages([{ sender: 'System', text: `Study group "${groupObj.name}" created! Share ID: ${data.group.id} with your peers.` }]);
      } else {
        alert(data.error || 'Failed to create group');
      }
    } catch (err) {
      console.error('Create group failed:', err);
      // Fallback local creation
      const localId = Math.random().toString(36).substring(2, 9);
      const fallbackGroup = { id: localId, uniqueId: localId, name: `${userName}'s Study Hub` };
      setActiveGroup(fallbackGroup);
      setGroups((prev) => [fallbackGroup, ...prev]);
      setMessages([{ sender: 'System', text: `Study group created! Share unique ID: ${localId} with your peers.` }]);
    } finally {
      setLoading(false);
    }
  };

  // 2. Join Study Group handler
  const handleJoinGroupSubmit = async (e) => {
    e.preventDefault();
    if (!joinIdInput.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/chat/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, uniqueId: joinIdInput.trim() })
      });
      const data = await res.json();
      if (res.ok && data.group) {
        const groupObj = { ...data.group, uniqueId: data.group.id?.slice(0, 8) || joinIdInput.trim() };
        setActiveGroup(groupObj);
        setGroups((prev) => [groupObj, ...prev.filter(g => g.id !== groupObj.id)]);
        setMessages([{ sender: 'System', text: `Joined group: ${data.group.name}` }]);
        setShowJoinModal(false);
        setJoinIdInput('');
      } else {
        alert(data.error || 'Group not found');
      }
    } catch (err) {
      console.error('Join group failed:', err);
      const joinedLocal = { id: joinIdInput.trim(), uniqueId: joinIdInput.trim(), name: `Study Group (${joinIdInput.trim()})` };
      setActiveGroup(joinedLocal);
      setGroups((prev) => [joinedLocal, ...prev]);
      setMessages([{ sender: 'System', text: `Successfully joined group: ${joinIdInput.trim()}` }]);
      setShowJoinModal(false);
      setJoinIdInput('');
    } finally {
      setLoading(false);
    }
  };

  // 3. Send Message Handler
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeGroup) return;

    const userMessage = { sender: userName, text: inputText, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMessage]);
    const currentInput = inputText;
    setInputText('');

    try {
      const isAIPrompt = currentInput.startsWith('@ai') || 
                          currentInput.toLowerCase().includes('@learnlite') || 
                          currentInput.toLowerCase().includes('learnlite ai');
      
      if (isAIPrompt) {
        const cleanPrompt = currentInput.replace(/@ai|@learnlite/gi, '').trim();
        const res = await fetch('/api/chat/ai-tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, prompt: cleanPrompt })
        });
        const data = await res.json();
        if (data.reply) {
          setMessages((prev) => [...prev, { sender: 'LearnLite AI', text: data.reply, timestamp: new Date().toISOString() }]);
        }
      }
    } catch (err) {
      console.error('Chat message processing error:', err);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-slate-900 text-slate-100 rounded-2xl shadow-xl border border-slate-800 my-4 overflow-hidden relative">
      
      {/* Inbox Header */}
      <div className="p-4 bg-slate-800/90 border-b border-slate-800 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-600/30 text-emerald-400 flex items-center justify-center font-bold text-sm border border-emerald-500/30">
            {groups.length}
          </div>
          <h2 className="text-lg font-bold">Chats</h2>
        </div>

        {/* Action Buttons in Header */}
        {!activeGroup && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleCreateGroup}
              disabled={loading}
              title="Create Study Group"
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-xl text-xs font-medium transition-all shadow-lg shadow-emerald-900/20"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="hidden sm:inline">Create</span>
            </button>

            <button
              onClick={() => setShowJoinModal(true)}
              title="Join via Group ID"
              className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3 py-2 rounded-xl text-xs font-medium transition-all"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
              <span className="hidden sm:inline">Join</span>
            </button>
          </div>
        )}

        {activeGroup && (
          <button
            onClick={() => setActiveGroup(null)}
            className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-xs rounded-xl font-medium transition-colors"
          >
            Back to Inbox
          </button>
        )}
      </div>

      {/* Conditional View: Inbox List OR Active Group Chat */}
      {!activeGroup ? (
        <div className="p-4 space-y-4">
          {/* Search bar */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search or start new chat..."
              className="w-full bg-slate-800/80 border border-slate-700/60 rounded-xl px-4 py-2.5 text-sm text-slate-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Genuine Dynamic Chat List or Blank Default State */}
          {groups.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center mx-auto text-xl">
                💬
              </div>
              <h3 className="text-sm font-semibold text-slate-300">No active chats yet</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Create a study group or join your peers using a group ID to start collaborating.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {groups.map((grp) => (
                <div
                  key={grp.id}
                  onClick={() => setActiveGroup(grp)}
                  className="flex items-center gap-3 p-3 bg-slate-800/40 hover:bg-slate-800/80 rounded-xl cursor-pointer transition-colors border border-slate-700/30"
                >
                  <div className="w-10 h-10 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-400">
                    {grp.name[0] || 'G'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <h4 className="font-semibold text-sm text-slate-200 truncate">{grp.name}</h4>
                      <span className="text-[10px] text-slate-400">ID: {grp.uniqueId || grp.id?.slice(0, 6)}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">Tap to enter group conversation</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="h-[70vh] flex flex-col">
          <div className="p-3 bg-slate-800/50 border-b border-slate-800 text-xs text-emerald-400 flex justify-between items-center">
            <span className="truncate pr-2">Group: {activeGroup.name}</span>
            <span className="shrink-0 font-mono text-[11px] bg-slate-800 px-2 py-0.5 rounded text-slate-300">ID: {activeGroup.id || activeGroup.uniqueId}</span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg, index) => (
              <div key={index} className={`flex flex-col ${msg.sender === userName ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] text-slate-400 mb-0.5">{msg.sender}</span>
                <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                  msg.sender === userName 
                    ? 'bg-emerald-600 text-white rounded-br-none' 
                    : msg.sender === 'LearnLite AI'
                    ? 'bg-indigo-950 border border-indigo-800 text-indigo-200 rounded-bl-none'
                    : 'bg-slate-800 text-slate-200 rounded-bl-none'
                }`}>
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Input Form */}
          <form onSubmit={handleSendMessage} className="p-3 bg-slate-800/90 border-t border-slate-800 flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Message group or tag '@learnlite' for AI..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-colors">
              Send
            </button>
          </form>
        </div>
      )}

      {/* Join Group Modal Popup */}
      {showJoinModal && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <form onSubmit={handleJoinGroupSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold mb-1">Join Study Group</h3>
              <p className="text-xs text-slate-400">Enter the unique group ID string provided by a collaborator.</p>
            </div>
            <input
              type="text"
              value={joinIdInput}
              onChange={(e) => setJoinIdInput(e.target.value)}
              placeholder="e.g., grp_abc123 or UUID"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              required
            />
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => { setShowJoinModal(false); setJoinIdInput(''); }}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-xl text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl text-sm font-medium transition-colors"
              >
                {loading ? 'Joining...' : 'Confirm Join'}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
