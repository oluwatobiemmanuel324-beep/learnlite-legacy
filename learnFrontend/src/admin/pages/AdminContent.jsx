import React, { useState, useEffect } from 'react';
import { FileText, Send, Pin, Trash2, RefreshCw, Filter, Tag } from 'lucide-react';
import API from '../../api/axios';
import ReasonModal from '../components/ReasonModal';

const DEFAULT_TARGET_FIELDS = [
  'ALL',
  'GENERAL',
  'CYBERSECURITY',
  'DATA SCIENCE',
  'SOFTWARE ENGINEERING',
  'WEB DEVELOPMENT',
  'CLOUD INFRASTRUCTURE',
  'UI/UX DESIGN',
  'TAILORING & SEWING',
  'CATERING',
  'FULLSTACK DEVELOPMENT',
  'QUANTUM PHYSICS',
];

export default function AdminContent() {
  const [activeSubTab, setActiveSubTab] = useState('posts');
  const [posts, setPosts] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);

  // Broadcast post form state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [targetField, setTargetField] = useState('ALL');
  const [customField, setCustomField] = useState('');
  const [isPinned, setIsPinned] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);

  // Dynamic available fields from DB
  const [availableFields, setAvailableFields] = useState(DEFAULT_TARGET_FIELDS);

  // Filter for posts table
  const [feedCategoryFilter, setFeedCategoryFilter] = useState('ALL');

  // Reason modal
  const [modalConfig, setModalConfig] = useState({ isOpen: false, type: '', item: null });

  // Load distinct target categories
  useEffect(() => {
    API.get('/v1/admin/content/categories')
      .then((res) => {
        if (res.data?.data && Array.isArray(res.data.data)) {
          const merged = Array.from(new Set([...DEFAULT_TARGET_FIELDS, ...res.data.data]));
          setAvailableFields(merged);
        }
      })
      .catch((err) => {
        console.warn('[AdminContent] Using default target fields:', err.message);
      });
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeSubTab === 'posts') {
        const res = await API.get('/v1/admin/content/posts', {
          params: { category: feedCategoryFilter !== 'ALL' ? feedCategoryFilter : undefined }
        });
        setPosts(res.data.data || []);
      } else {
        const res = await API.get('/v1/admin/content/roadmaps');
        setRoadmaps(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load content:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeSubTab, feedCategoryFilter]);

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastContent.trim()) {
      alert('Broadcast body content is required.');
      return;
    }

    const resolvedField = targetField === 'CUSTOM' ? customField.trim().toUpperCase() : targetField.trim().toUpperCase();
    if (!resolvedField) {
      alert('Please specify a valid Target Field / Category.');
      return;
    }

    setIsPublishing(true);
    try {
      await API.post('/v1/admin/content/broadcast', {
        title: broadcastTitle.trim() || undefined,
        content: broadcastContent.trim(),
        field: resolvedField,
        category: resolvedField,
        isPinned,
        reason: `Admin broadcast targeting [${resolvedField}]: "${broadcastTitle.trim() || broadcastContent.slice(0, 30)}"`,
      });
      setBroadcastTitle('');
      setBroadcastContent('');
      if (targetField === 'CUSTOM') {
        setCustomField('');
        setTargetField('ALL');
      }
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Failed to publish broadcast.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleModalConfirm = async (reason) => {
    const { type, item } = modalConfig;
    try {
      if (type === 'PIN_POST') {
        await API.patch(`/v1/admin/content/posts/${item.id}/pin`, { reason });
      } else if (type === 'DELETE_POST') {
        await API.delete(`/v1/admin/content/posts/${item.id}`, { data: { reason } });
      }
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Action failed.');
    } finally {
      setModalConfig({ isOpen: false, type: '', item: null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Content Moderation & Targeted Broadcasts</h1>
          <p className="text-xs text-slate-400 mt-1">
            Publish official announcements targeted by field or platform-wide, and moderate community discussions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-900 border border-slate-800 rounded-md p-0.5 text-xs font-mono">
            <button
              onClick={() => setActiveSubTab('posts')}
              className={`px-3 py-1 rounded transition ${activeSubTab === 'posts' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'}`}
            >
              Feed Posts
            </button>
            <button
              onClick={() => setActiveSubTab('roadmaps')}
              className={`px-3 py-1 rounded transition ${activeSubTab === 'roadmaps' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'}`}
            >
              Course Roadmaps
            </button>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 text-xs font-mono text-slate-300 hover:text-white bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md transition"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
      </div>

      {activeSubTab === 'posts' && (
        <div className="space-y-6">
          {/* Target-Aware Admin Broadcast Box */}
          <form onSubmit={handleBroadcast} className="bg-slate-900/60 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase text-emerald-400 tracking-wider">
                <Send className="h-3.5 w-3.5" />
                Publish Targeted Platform Broadcast
              </div>
              <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-0"
                />
                <span className="flex items-center gap-1">
                  <Pin className="h-3 w-3 text-emerald-400" /> Pin to Feed Top
                </span>
              </label>
            </div>

            {/* Inputs: Headline & Target Field Selector */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="text-[10px] font-mono uppercase text-slate-400 tracking-wider">
                  Announcement Headline
                </label>
                <input
                  type="text"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. Mandatory OPay Verification or Cybersecurity Workshop"
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-700"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-slate-400 tracking-wider flex items-center gap-1">
                  <Tag className="h-3 w-3 text-emerald-400" /> Target Field / Category *
                </label>
                <select
                  value={targetField}
                  onChange={(e) => setTargetField(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-slate-700 font-mono"
                >
                  <option value="ALL">ALL (Platform-Wide / All Learners)</option>
                  <option value="GENERAL">GENERAL (All Hubs)</option>
                  {availableFields
                    .filter((f) => f !== 'ALL' && f !== 'GENERAL')
                    .map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  <option value="CUSTOM">+ Specify Custom Field...</option>
                </select>
              </div>
            </div>

            {/* Custom Field Input (conditional) */}
            {targetField === 'CUSTOM' && (
              <div className="space-y-1 animate-fadeIn">
                <label className="text-[10px] font-mono uppercase text-amber-400 tracking-wider">
                  Custom Target Field Name *
                </label>
                <input
                  type="text"
                  value={customField}
                  onChange={(e) => setCustomField(e.target.value)}
                  placeholder="e.g. BIOINFORMATICS, AGTECH, ROBOTICS"
                  className="w-full bg-slate-950 border border-amber-900/60 rounded-md px-3 py-2 text-xs text-amber-200 placeholder-slate-600 focus:outline-none font-mono uppercase"
                />
              </div>
            )}

            {/* Content Body */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-slate-400 tracking-wider">
                Broadcast Body Content *
              </label>
              <textarea
                value={broadcastContent}
                onChange={(e) => setBroadcastContent(e.target.value)}
                placeholder="Full broadcast notice body... This will appear on targeted learner feeds with official admin verification."
                rows={3}
                className="w-full bg-slate-950 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-slate-700"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="text-[11px] font-mono text-slate-500">
                Target audience:{' '}
                <span className="text-emerald-400 font-bold">
                  {targetField === 'CUSTOM' ? customField.toUpperCase() || 'CUSTOM' : targetField}
                </span>
              </div>
              <button
                type="submit"
                disabled={isPublishing}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-md transition font-mono flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                {isPublishing ? 'Publishing...' : 'Broadcast & Pin Announcement'}
              </button>
            </div>
          </form>

          {/* Filter Bar for Feed Posts */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-slate-400 font-mono text-[11px]">Filter Feed by Target Field:</span>
              <select
                value={feedCategoryFilter}
                onChange={(e) => setFeedCategoryFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-md px-2.5 py-1 text-xs text-slate-300 font-mono focus:outline-none focus:border-slate-700"
              >
                <option value="ALL">All Categories ({posts.length})</option>
                {availableFields
                  .filter((f) => f !== 'ALL')
                  .map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
              </select>
            </div>
            <span className="text-[11px] font-mono text-slate-500">Showing {posts.length} posts</span>
          </div>

          {/* Posts List Table */}
          <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                  <th className="py-2.5 px-4">Author</th>
                  <th className="py-2.5 px-4">Target Field / Category</th>
                  <th className="py-2.5 px-4">Content</th>
                  <th className="py-2.5 px-4">Type / Pin</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-sans">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 font-mono">
                      Loading posts...
                    </td>
                  </tr>
                ) : posts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No posts found matching filter.
                    </td>
                  </tr>
                ) : (
                  posts.map((p) => {
                    const isAll = p.category === 'ALL' || p.category === 'GENERAL';
                    return (
                      <tr key={p.id} className="hover:bg-slate-800/20">
                        <td className="py-3 px-4 font-medium text-slate-200">
                          <div className="flex items-center gap-1.5">
                            <span>{p.user?.fullName || 'Anonymous'}</span>
                            {p.isAdminPost && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                                ADMIN
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">{p.user?.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block text-[10px] font-mono font-medium px-2 py-0.5 rounded border ${
                              isAll
                                ? 'bg-sky-950 text-sky-300 border-sky-800'
                                : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                            }`}
                          >
                            {p.category || 'GENERAL'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-300 max-w-md">
                          {p.title && <div className="font-semibold text-xs text-slate-200 mb-0.5">{p.title}</div>}
                          <div className="truncate text-xs text-slate-400">{p.content}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {p.isPinned ? (
                            <span className="text-emerald-400 font-bold flex items-center gap-1">
                              <Pin className="h-3 w-3" /> PINNED
                            </span>
                          ) : (
                            <span className="text-slate-600">Standard</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            onClick={() =>
                              setModalConfig({
                                isOpen: true,
                                type: 'PIN_POST',
                                item: p,
                                title: `${p.isPinned ? 'Unpin' : 'Pin'} Post`,
                                description: `Toggle pinned status for post "${p.title || p.content.slice(0, 30)}".`,
                              })
                            }
                            className="px-2.5 py-1 text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-md"
                          >
                            <Pin className="h-3 w-3 inline mr-1" />
                            {p.isPinned ? 'Unpin' : 'Pin'}
                          </button>
                          <button
                            onClick={() =>
                              setModalConfig({
                                isOpen: true,
                                type: 'DELETE_POST',
                                item: p,
                                title: 'Delete Feed Post',
                                description: 'Permanently remove this post from learner feeds.',
                                confirmText: 'Delete Post',
                                isDestructive: true,
                              })
                            }
                            className="px-2 py-1 text-[11px] text-red-400 hover:text-red-300 bg-red-950/30 border border-red-800 rounded-md"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'roadmaps' && (
        <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-900/30">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-mono text-[11px]">
                <th className="py-2.5 px-4">Course Name</th>
                <th className="py-2.5 px-4">Specialization</th>
                <th className="py-2.5 px-4">Stages Count</th>
                <th className="py-2.5 px-4">Created At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500 font-mono">
                    Loading roadmaps...
                  </td>
                </tr>
              ) : roadmaps.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No roadmaps generated yet.
                  </td>
                </tr>
              ) : (
                roadmaps.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/20">
                    <td className="py-3 px-4 font-medium text-slate-200">{r.courseName}</td>
                    <td className="py-3 px-4 text-slate-400 font-mono">{r.specialization || 'Foundational'}</td>
                    <td className="py-3 px-4 font-mono text-emerald-400">{r.stages?.length || 0} stages</td>
                    <td className="py-3 px-4 text-slate-500 font-mono">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <ReasonModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        description={modalConfig.description}
        confirmText={modalConfig.confirmText}
        isDestructive={modalConfig.isDestructive}
        onConfirm={handleModalConfirm}
        onCancel={() => setModalConfig({ isOpen: false, type: '', item: null })}
      />
    </div>
  );
}
