import React from 'react';
import { Search } from 'lucide-react';

export default function ChatModal({
  isOpen,
  onClose,
  searchQuery,
  onSearchChange,
  contacts = [],
  onSelectContact,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Modal Dialog Container with strict mobile responsiveness */}
      <div className="bg-[#111b21] border border-slate-800 rounded-3xl max-w-md w-[90%] mx-auto min-w-0 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="bg-[#202c33] p-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <h3 className="text-sm font-bold text-white truncate">Add new chat</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all shrink-0 text-sm font-bold"
            title="Close"
          >
            ✕
          </button>
        </div>

        {/* Search Input Bar */}
        <div className="p-3 bg-[#111b21] border-b border-slate-800 shrink-0">
          <div className="bg-[#202c33] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 border border-slate-700/40">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by username or field..."
              className="bg-transparent border-none text-white placeholder-slate-400 focus:outline-none text-xs w-full min-w-0"
            />
          </div>
        </div>

        {/* Contact List with Strict Flexbox Containment & Text Truncation */}
        <div className="p-3 overflow-y-auto space-y-2 flex-1 min-h-0">
          <div className="px-1 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
            App Directory Contacts
          </div>

          {contacts.length === 0 ? (
            <div className="text-center py-10 text-slate-400 text-xs">
              No users found matching "{searchQuery}"
            </div>
          ) : (
            contacts.map((contact) => {
              const cleanUsername =
                contact.username ||
                (contact.name || contact.fullName || 'student')
                  .toLowerCase()
                  .replace(/[^a-z0-9_]/g, '') ||
                'student';

              return (
                <div
                  key={contact.id}
                  onClick={() => onSelectContact({ ...contact, username: cleanUsername })}
                  className="flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden p-3 bg-gray-800/60 hover:bg-gray-800/90 rounded-xl border border-gray-700/50 cursor-pointer transition-colors shadow-sm"
                >
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-indigo-600/30 flex items-center justify-center text-indigo-300 font-bold shrink-0 border border-indigo-500/30">
                    {cleanUsername?.[0]?.toUpperCase() || 'U'}
                  </div>

                  {/* Text info with strict truncation */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-white truncate">
                      @{cleanUsername}
                    </h4>
                    <p className="text-xs text-gray-400 truncate">
                      {contact.fieldOfStudy || contact.field || contact.email || 'Student'}
                    </p>
                  </div>

                  {/* Action Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectContact({ ...contact, username: cleanUsername });
                    }}
                    className="shrink-0 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow transition-all whitespace-nowrap"
                  >
                    Chat +
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-[#202c33] border-t border-slate-800 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all"
          >
            Cancel
          </button>
        </div>

      </div>
    </div>
  );
}
