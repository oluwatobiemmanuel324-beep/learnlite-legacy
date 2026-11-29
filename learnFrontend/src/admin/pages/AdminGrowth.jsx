import React, { useState, useEffect } from 'react';
import { TrendingUp, Plus, RefreshCw, Save } from 'lucide-react';
import API from '../../api/axios';

export default function AdminGrowth() {
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit / Add block state
  const [sectionKey, setSectionKey] = useState('');
  const [headline, setHeadline] = useState('');
  const [subheadline, setSubheadline] = useState('');

  const fetchPromos = async () => {
    setLoading(true);
    try {
      const res = await API.get('/v1/admin/growth/promos');
      setPromos(res.data.data || []);
    } catch (err) {
      console.error('Failed to load promo blocks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPromos();
  }, []);

  const handleUpsert = async (e) => {
    e.preventDefault();
    if (!sectionKey.trim() || !headline.trim()) return;

    try {
      await API.post('/v1/admin/growth/promos', {
        sectionKey: sectionKey.trim(),
        headline: headline.trim(),
        subheadline: subheadline.trim(),
        highlightedData: {},
        reason: `Updated website promo block: "${sectionKey.trim()}"`,
      });
      setSectionKey('');
      setHeadline('');
      setSubheadline('');
      fetchPromos();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to update promo block.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Website Promo Blocks & Growth</h1>
          <p className="text-xs text-slate-400 mt-1">Manage public landing page headlines, promotion banners, and growth copy for the `/showcase` page.</p>
        </div>
        <button
          onClick={fetchPromos}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {/* Editor Form */}
      <form onSubmit={handleUpsert} className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-mono uppercase text-slate-300 tracking-wider">Configure Promo Block</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={sectionKey}
            onChange={(e) => setSectionKey(e.target.value)}
            placeholder="Section Key (e.g. HERO_HEADLINE, BANNER_OPAY)"
            className="bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none font-mono"
          />
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Main Headline..."
            className="md:col-span-2 bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
        </div>
        <textarea
          value={subheadline}
          onChange={(e) => setSubheadline(e.target.value)}
          placeholder="Subheadline or descriptive narrative..."
          rows={2}
          className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition"
          >
            <Save className="h-3.5 w-3.5" />
            Save Promo Block
          </button>
        </div>
      </form>

      {/* Blocks List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 py-8 text-center text-slate-500 font-mono text-xs">Loading promo blocks...</div>
        ) : promos.length === 0 ? (
          <div className="col-span-2 py-8 text-center text-slate-500 text-xs">No promo blocks registered yet.</div>
        ) : (
          promos.map((b) => (
            <div key={b.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400">
                <span>{b.sectionKey}</span>
                <span className="text-slate-500">Updated by {b.updatedBy}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">{b.headline}</h3>
              {b.subheadline && <p className="text-xs text-slate-400 leading-relaxed">{b.subheadline}</p>}
              <div className="pt-2 text-[10px] text-slate-500 font-mono">
                Last modified: {new Date(b.updatedAt).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
