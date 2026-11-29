import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';

export default function ReasonModal({ isOpen, title, description, onConfirm, onCancel, confirmText = 'Confirm Action', isDestructive = false }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (!reason.trim()) {
      setError('A mandatory reason is required for audit compliance.');
      return;
    }
    setError('');
    onConfirm(reason.trim());
    setReason('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-lg w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <AlertCircle className={`h-5 w-5 ${isDestructive ? 'text-red-400' : 'text-amber-400'}`} />
            <h3 className="font-semibold text-slate-100">{title}</h3>
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        {description && (
          <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-mono uppercase text-slate-400 tracking-wider">
            Mandatory Audit Reason *
          </label>
          <textarea
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Explain why this administrative action is being taken..."
            rows={3}
            className="w-full bg-slate-900 border border-slate-800 rounded-md p-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-600 font-sans"
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800 rounded-md"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            className={`px-4 py-2 text-xs font-medium rounded-md text-white transition ${
              isDestructive
                ? 'bg-red-600 hover:bg-red-700 border border-red-500'
                : 'bg-emerald-600 hover:bg-emerald-700 border border-emerald-500'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
