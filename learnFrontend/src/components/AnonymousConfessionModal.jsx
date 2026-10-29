import { useState } from 'react';
import { ShieldAlert, UserX, X } from 'lucide-react';

const categories = ['Cybersecurity', 'Full-Stack Development', 'Cloud Computing', 'Data Analytics', 'DevOps & Infrastructure', 'Confessions & Real Talk'];

export default function AnonymousConfessionModal({ isOpen, onClose, onSubmit }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(categories[5]); // Default to 'Confessions & Real Talk'
  const [confessionStory, setConfessionStory] = useState('');
  const [takeaway, setTakeaway] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !confessionStory.trim() || !takeaway.trim()) {
      setError('Please fill in all required fields to share your story safely.');
      return;
    }

    // Submit as an anonymous post while backend logs audit info securely
    onSubmit({
      id: `anon-${Date.now()}`,
      author: 'Anonymous Member',
      creatorName: 'Anonymous Member',
      creatorPlatform: 'LearnLite Vault',
      handle: '@safe_space_confession',
      avatar: '🛡️',
      timeAgo: 'Just now',
      topic: category,
      skillCategory: category,
      headline: title.trim(),
      summary: 'A safe-space anonymous confession shared by a community member.',
      keyTakeaway: takeaway.trim(),
      takeaway: takeaway.trim(),
      templateType: 'anonymous-confession',
      confessionStory: confessionStory.trim(),
      isAnonymous: true,
      likes: 0,
      comments: 0,
    });

    // Reset & close
    setTitle('');
    setConfessionStory('');
    setTakeaway('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg rounded-3xl border border-indigo-500/30 bg-slate-900 p-6 shadow-2xl text-white">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
              <UserX size={20} />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">Safe-Space Confessional</p>
              <h3 className="text-base font-bold">Anonymous Posting</h3>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-950/30 p-3 text-[11px] text-indigo-200/90 leading-relaxed flex gap-2.5">
            <ShieldAlert size={16} className="shrink-0 text-indigo-400 mt-0.5" />
            <span>
              <strong>Zero Judgment Zone:</strong> Your real name is completely masked from other users. Only backend safety records retain identifiers for strict platform compliance.
            </span>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Title / Headline</span>
            <input 
              type="text" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              placeholder="e.g. That time I misunderstood a basic deployment instruction..." 
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-indigo-400"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Category</span>
            <select 
              value={category} 
              onChange={(e) => setCategory(e.target.value)} 
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs font-semibold text-white outline-none focus:border-indigo-400"
            >
              {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Your Story / Experience</span>
            <textarea 
              value={confessionStory} 
              onChange={(e) => setConfessionStory(e.target.value)} 
              rows={4} 
              placeholder="Describe what happened, how it felt at first, and what you learned..." 
              className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-indigo-400"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Key Takeaway for Peers</span>
            <textarea 
              value={takeaway} 
              onChange={(e) => setTakeaway(e.target.value)} 
              rows={2} 
              placeholder="What advice would you give to others facing this?" 
              className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-indigo-400"
            />
          </label>

          {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}

          <button 
            type="submit" 
            className="w-full rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-500 transition-colors shadow-lg shadow-indigo-600/30"
          >
            Post Anonymously
          </button>
        </form>

      </div>
    </div>
  );
}