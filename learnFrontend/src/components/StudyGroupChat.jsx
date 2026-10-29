import React, { useState, useEffect } from 'react';

export default function StudyGroupChat({ userId, userName }) {
  const [groupId, setGroupId] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  // Create a new group with a randomized unique string ID
  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/study-groups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, groupName: `${userName}'s Study Hub` })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveGroup(data.group);
        setMessages([{ sender: 'System', text: `Group created! Share ID: ${data.group.uniqueId} with peers.` }]);
      } else {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Join a group using unique ID string
  const handleJoinGroup = async (e) => {
    e.preventDefault();
    if (!joinInput.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/study-groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, uniqueId: joinInput.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        setActiveGroup(data.group);
        setMessages(data.group.messages || [{ sender: 'System', text: `Successfully joined group: ${data.group.name}` }]);
      } else {
        alert(data.error || 'Group not found');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Send message to group (Includes LearnLite AI trigger option)
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeGroup) return;

    const userMessage = { sender: userName, text: inputText, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMessage]);
    const currentInput = inputText;
    setInputText('');

    try {
      // Check if user is asking the LearnLite AI (@ai or direct prompt)
      const isAIPrompt = currentInput.startsWith('@ai') || currentInput.includes('LearnLite AI');
      
      const res = await fetch(`/api/study-groups/${activeGroup.id}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, text: currentInput, triggerAI: isAIPrompt })
      });
      const data = await res.json();
      if (res.ok && data.aiResponse) {
        setMessages((prev) => [...prev, { sender: 'LearnLite AI', text: data.aiResponse, timestamp: new Date().toISOString() }]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!activeGroup) {
    return (
      <div className="w-full max-w-xl mx-auto p-6 bg-slate-900 text-slate-100 rounded-2xl shadow-xl border border-slate-800 my-4 space-y-6">
        <div>
          <h2 className="text-xl font-bold">Study Groups & AI Collaboration</h2>
          <p className="text-xs sm:text-sm text-slate-400">Create a collaborative space or join peers using a unique group ID.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Create Group Box */}
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50 flex flex-col justify-between">
            <div>
              <h3 className="font-semibold text-sm mb-1">Start New Group</h3>
              <p className="text-xs text-slate-400 mb-4">Generate an isolated room complete with LearnLite AI assistance.</p>
            </div>
            <button
              onClick={handleCreateGroup}
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-medium text-sm transition-colors"
            >
              {loading ? 'Creating...' : 'Create Study Group'}
            </button>
          </div>

          {/* Join Group Box */}
          <form onSubmit={handleJoinGroup} className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50 flex flex-col justify-between">
            <div>
              <h3 className="font-semibold text-sm mb-1">Join via Group ID</h3>
              <p className="text-xs text-slate-400 mb-3">Paste the unique string ID shared by your classmate.</p>
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="e.g., grp_8x92nd"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 mb-2"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-slate-700 hover:bg-slate-600 text-white py-2.5 rounded-xl font-medium text-sm transition-colors"
            >
              {loading ? 'Joining...' : 'Join Group'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto h-[80vh] flex flex-col bg-slate-900 text-slate-100 rounded-2xl shadow-xl border border-slate-800 my-4 overflow-hidden">
      {/* Group Header */}
      <div className="p-4 bg-slate-800/80 border-b border-slate-800 flex justify-between items-center">
        <div>
          <h3 className="font-bold text-base">{activeGroup.name}</h3>
          <div className="text-xs text-emerald-400 flex items-center gap-2">
            <span>ID: {activeGroup.uniqueId}</span>
            <button 
              onClick={() => navigator.clipboard.writeText(activeGroup.uniqueId)}
              className="underline text-slate-400 hover:text-white"
            >
              Copy
            </button>
          </div>
        </div>
        <button
          onClick={() => setActiveGroup(null)}
          className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-xs rounded-lg font-medium"
        >
          Leave Group
        </button>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, index) => {
          const isAI = msg.sender === 'LearnLite AI';
          const isSystem = msg.sender === 'System';
          return (
            <div 
              key={index} 
              className={`flex flex-col ${isSystem ? 'items-center text-center' : msg.sender === userName ? 'items-end' : 'items-start'}`}
            >
              <span className="text-[10px] text-slate-400 mb-0.5">{msg.sender}</span>
              <div 
                className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                  isSystem 
                    ? 'bg-slate-800 text-slate-300 text-xs w-full' 
                    : isAI 
                    ? 'bg-indigo-950/80 border border-indigo-800/50 text-indigo-200' 
                    : msg.sender === userName 
                    ? 'bg-emerald-600 text-white rounded-br-none' 
                    : 'bg-slate-800 text-slate-200 rounded-bl-none'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Message Input & AI Prompt Bar */}
      <form onSubmit={handleSendMessage} className="p-3 bg-slate-800/80 border-t border-slate-800 flex gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Message group or type '@ai' to ask LearnLite AI..."
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl font-medium text-sm transition-colors"
        >
          Send
        </button>
      </form>
    </div>
  );
}