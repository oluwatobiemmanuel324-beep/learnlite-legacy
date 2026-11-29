import React, { useState, useEffect } from 'react';
import { Megaphone, Plus, Trash2, RefreshCw } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

export default function AdminAds() {
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [platform, setPlatform] = useState('META');
  const [hookHeadline, setHookHeadline] = useState('');
  const [primaryCopy, setPrimaryCopy] = useState('');
  const [scriptBrief, setScriptBrief] = useState('');
  const [targetNiche, setTargetNiche] = useState('Cybersecurity');

  // Reason modal
  const [modalConfig, setModalConfig] = useState({ isOpen: false, ad: null });

  const fetchAds = async () => {
    setLoading(true);
    try {
      const res = await API.get('/v1/admin/growth/ads');
      setAds(res.data.data || []);
    } catch (err) {
      console.error('Failed to load ad campaigns:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAds();
  }, []);

  const handleCreateAd = async (e) => {
    e.preventDefault();
    if (!hookHeadline.trim() || !primaryCopy.trim()) return;

    try {
      await API.post('/v1/admin/growth/ads', {
        platform,
        hookHeadline: hookHeadline.trim(),
        primaryCopy: primaryCopy.trim(),
        scriptBrief: scriptBrief.trim(),
        targetNiche: targetNiche.trim(),
        status: 'DRAFT',
        reason: `Created ${platform} ad campaign: "${hookHeadline.trim()}"`,
      });
      setHookHeadline('');
      setPrimaryCopy('');
      setScriptBrief('');
      fetchAds();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to create campaign.');
    }
  };

  const handleDeleteConfirm = async (reason) => {
    try {
      await API.delete(`/v1/admin/growth/ads/${modalConfig.ad.id}`, { data: { reason } });
      fetchAds();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Delete failed.');
    } finally {
      setModalConfig({ isOpen: false, ad: null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Ad Campaign Studio</h1>
          <p className="text-xs text-slate-400 mt-1">Draft, refine, and orchestrate targeted student acquisition scripts and copy across Meta, TikTok, and Google.</p>
        </div>
        <button
          onClick={fetchAds}
          className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      {/* Campaign Creation Form */}
      <form onSubmit={handleCreateAd} className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-mono uppercase text-slate-300 tracking-wider">New Campaign Creative Brief</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 focus:outline-none font-mono"
          >
            <option value="META">Meta (Instagram / Facebook)</option>
            <option value="TIKTOK">TikTok (9:16 Video)</option>
            <option value="GOOGLE">Google Ads (Search & Discovery)</option>
          </select>
          <input
            type="text"
            value={targetNiche}
            onChange={(e) => setTargetNiche(e.target.value)}
            placeholder="Target Niche (e.g. Nigerian Tech Undergrads)"
            className="bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
          <input
            type="text"
            value={hookHeadline}
            onChange={(e) => setHookHeadline(e.target.value)}
            placeholder="Hook Headline (First 3 seconds)..."
            className="bg-slate-950 border border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
        </div>
        <textarea
          value={primaryCopy}
          onChange={(e) => setPrimaryCopy(e.target.value)}
          placeholder="Primary Ad Copy / Caption..."
          rows={2}
          className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        <textarea
          value={scriptBrief}
          onChange={(e) => setScriptBrief(e.target.value)}
          placeholder="Video Script & Visual Directives (e.g. [Visual: Student opens phone, gets OPay instant cashback]...)"
          rows={2}
          className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Campaign Brief
          </button>
        </div>
      </form>

      {/* Campaigns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 py-8 text-center text-slate-500 font-mono text-xs">Loading ad campaigns...</div>
        ) : ads.length === 0 ? (
          <div className="col-span-2 py-8 text-center text-slate-500 text-xs">No campaigns created yet.</div>
        ) : (
          ads.map((ad) => (
            <div key={ad.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {ad.platform}
                </span>
                <button
                  onClick={() => setModalConfig({ isOpen: true, ad })}
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <h3 className="text-sm font-semibold text-slate-100">{ad.hookHeadline}</h3>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">{ad.primaryCopy}</p>
              {ad.scriptBrief && (
                <div className="text-[11px] font-mono text-slate-400 bg-slate-950 p-2 rounded border border-slate-800/80">
                  {ad.scriptBrief}
                </div>
              )}
              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 font-mono">
                <span>Niche: {ad.targetNiche}</span>
                <span>By: {ad.createdBy}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <ReasonModal
        isOpen={modalConfig.isOpen}
        title={`Delete Ad: ${modalConfig.ad?.hookHeadline}`}
        description="Permanently delete this ad creative brief."
        confirmText="Delete Brief"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setModalConfig({ isOpen: false, ad: null })}
      />
    </div>
  );
}
