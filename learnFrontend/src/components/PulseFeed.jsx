import { useState, useEffect } from 'react';

export default function PulseFeed({ userId, userField = 'Cybersecurity', additionalPosts = [] }) {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [likedPosts, setLikedPosts] = useState({});
  const [savedPosts, setSavedPosts] = useState({});

  const [posts, setPosts] = useState([]);
  const [feedLoading, setFeedLoading] = useState(true);

  // Fetch community posts ranked by human-first virality algorithm with AI fallback
  const fetchCommunityPosts = async () => {
    try {
      setFeedLoading(true);
      const res = await fetch(`/api/posts?userId=${userId || ''}&field=${encodeURIComponent(userField || '')}`);
      const data = await res.json();
      if (data?.posts && Array.isArray(data.posts)) {
        const formatted = data.posts.map((p) => {
          let mediaObj = null;
          if (p.mediaUrl) {
            mediaObj = {
              type: String(p.mediaType || 'IMAGE').toLowerCase(),
              url: p.mediaUrl
            };
          } else if (p.media) {
            mediaObj = p.media;
          }

          return {
            id: p.id,
            author: p.author || (p.isAnonymous ? 'Anonymous Student' : 'Student'),
            handle: p.handle || `@${(p.author || 'student').toLowerCase().replace(/\s+/g, '_')}`,
            avatar: p.authorAvatar ? (
              <img src={p.authorAvatar} alt="Avatar" className="w-full h-full rounded-full object-cover" />
            ) : p.isAiGenerated ? '🤖' : (p.author?.[0] || '👤'),
            timeAgo: p.createdAt ? formatTimeAgo(p.createdAt) : 'Just now',
            topic: p.field || p.community?.name || userField || 'Community',
            headline: p.title || p.headline || (p.content ? p.content.slice(0, 70) : 'Knowledge Drop'),
            summary: p.content || p.summary || '',
            takeaway: p.takeaway || '',
            media: mediaObj,
            quiz: p.quiz || null,
            likes: p.likesCount || (Array.isArray(p.likes) ? p.likes.length : 0),
            comments: p.commentsCount || (Array.isArray(p.comments) ? p.comments.length : 0),
            isAiGenerated: Boolean(p.isAiGenerated),
            viralityScore: p.viralityScore || 0
          };
        });
        setPosts(formatted);
      }
    } catch (err) {
      console.error('[PulseFeed] Failed to load community posts:', err);
    } finally {
      setFeedLoading(false);
    }
  };

  useEffect(() => {
    fetchCommunityPosts();
  }, [userId, userField]);

  const toggleLike = async (id) => {
    const isCurrentlyLiked = likedPosts[id];
    setLikedPosts((prev) => ({ ...prev, [id]: !isCurrentlyLiked }));

    // Optimistically update count
    setPosts((prevPosts) =>
      prevPosts.map((p) => (p.id === id ? { ...p, likes: p.likes + (isCurrentlyLiked ? -1 : 1) } : p))
    );

    try {
      await fetch(`/api/posts/${id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
    } catch (e) {
      // Quiet fallback
    }
  };

  const toggleSave = (id) => {
    setSavedPosts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Quick Post / Research generation
  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          content: topic.trim(),
          title: topic.trim().slice(0, 60),
          communityName: userField || 'General',
          mediaType: 'TEXT',
          isAiGenerated: false
        })
      });

      const data = await res.json();
      if (data.post) {
        const p = data.post;
        const newPost = {
          id: p.id,
          author: p.author || 'You',
          handle: '@you',
          avatar: '👤',
          timeAgo: 'Just now',
          topic: userField,
          headline: p.title || topic.trim().slice(0, 60),
          summary: p.content,
          takeaway: p.takeaway || '',
          media: null,
          quiz: null,
          likes: 0,
          comments: 0,
          isAiGenerated: false
        };
        setPosts([newPost, ...posts]);
        setTopic('');
      }
    } catch (err) {
      console.error('Quick post failed:', err);
    } finally {
      setLoading(false);
    }
  };

  if (feedLoading) {
    return (
      <div className="space-y-6 w-full">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-slate-800" />
              <div className="space-y-1.5">
                <div className="h-3 w-28 bg-slate-800 rounded" />
                <div className="h-2.5 w-16 bg-slate-800 rounded" />
              </div>
            </div>
            <div className="h-4 w-3/4 bg-slate-800 rounded" />
            <div className="h-3 w-full bg-slate-800 rounded" />
            <div className="h-3 w-5/6 bg-slate-800 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const combinedPosts = [...additionalPosts, ...posts];

  return (
    <div className="space-y-6 w-full">
      {/* Horizontal Stories Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex gap-4 overflow-x-auto scrollbar-none">
        {[
          { name: 'Your Story', avatar: '➕', active: false },
          { name: userField || 'Field Hub', avatar: '🔐', active: true },
          { name: 'Practical Video', avatar: '📹', active: true },
          { name: 'AI Trivia', avatar: '🤖', active: true },
          { name: 'Architecture', avatar: '🌲', active: false },
        ].map((story, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 min-w-[64px] cursor-pointer">
            <div className={`w-13 h-13 rounded-full p-[2px] ${story.active ? 'bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-500' : 'bg-slate-800'}`}>
              <div className="w-full h-full bg-slate-950 rounded-full flex items-center justify-center text-lg">
                {story.avatar}
              </div>
            </div>
            <span className="text-[11px] text-slate-300 font-medium truncate w-16 text-center">{story.name}</span>
          </div>
        ))}
      </div>

      {/* Quick Community Post Input Bar */}
      <form onSubmit={handleGenerate} className="flex gap-2 bg-slate-900 p-2 rounded-2xl border border-slate-800 shadow-md">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={`Share insight or drop a tutorial in ${userField}...`}
          className="flex-1 bg-transparent px-4 text-sm text-white focus:outline-none placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={loading || !topic.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50"
        >
          {loading ? 'Publishing...' : 'Share Post'}
        </button>
      </form>

      {/* Feed Stream */}
      <div className="space-y-5">
        {combinedPosts.map((post) => {
          const isLiked = likedPosts[post.id];
          const isSaved = savedPosts[post.id];

          return (
            <article key={post.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800/60">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center text-sm border border-slate-700 overflow-hidden">
                    {post.avatar}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white leading-none">{post.author}</span>
                      <span className="text-[11px] text-slate-400">{post.handle}</span>
                      <span className="text-[10px] text-slate-500">• {post.timeAgo}</span>
                      {!post.isAiGenerated && (
                        <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/20 font-bold">
                          Human
                        </span>
                      )}
                      {post.media?.type === 'video' && (
                        <span className="text-[9px] bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-500/20 font-bold">
                          Practical Video
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-indigo-400 uppercase tracking-wider">{post.topic}</span>
                  </div>
                </div>
                <button className="text-slate-400 hover:text-white text-sm font-bold">•••</button>
              </div>

              {/* Content Box */}
              <div className="p-5 space-y-3 text-left">
                {post.headline && (
                  <h3 className="text-base font-bold text-white leading-snug">{post.headline}</h3>
                )}
                {post.summary && (
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{post.summary}</p>
                )}

                {post.takeaway && (
                  <div className="bg-slate-950 border-l-2 border-indigo-500 p-3.5 rounded-r-lg space-y-1">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">💡 Key Takeaway</span>
                    <p className="text-xs text-slate-300 leading-normal">{post.takeaway}</p>
                  </div>
                )}

                {/* Interactive AI Trivia Poll / Micro Check Block */}
                {post.quiz && (
                  <div className="mt-4 pt-3.5 border-t border-slate-800 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-amber-400 flex items-center gap-1">⚡ Interactive Knowledge Check</span>
                      <span className="text-[10px] text-indigo-400 font-semibold">+10 XP</span>
                    </div>
                    <p className="text-xs font-medium text-slate-200">{post.quiz.question}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {post.quiz.options?.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            alert(opt === post.quiz.answer ? '🎯 Correct! +10 XP added to your student profile!' : `❌ Incorrect. The correct answer is: ${post.quiz.answer}`)
                          }
                          className="text-xs bg-slate-950 hover:bg-indigo-600/30 text-slate-300 border border-slate-800 p-2.5 rounded-xl text-center font-medium transition-all hover:border-indigo-500/50"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Practical User Video Clip Player */}
              {post.media?.type === 'video' && post.media.url && (
                <div className="mx-5 mb-4 rounded-xl overflow-hidden aspect-video bg-black border border-slate-800 shadow-inner">
                  <video
                    src={post.media.url}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                    preload="metadata"
                  />
                </div>
              )}

              {/* User Image Media */}
              {post.media?.type === 'image' && post.media.url && (
                <div className="mx-5 mb-4 rounded-xl overflow-hidden border border-slate-800">
                  <img src={post.media.url} alt={post.headline || 'Post media'} className="w-full object-cover max-h-72" />
                </div>
              )}

              {/* Action Bar */}
              <div className="px-5 py-3 border-t border-slate-800/60 flex items-center justify-between text-slate-400">
                <div className="flex items-center gap-5">
                  <button onClick={() => toggleLike(post.id)} className="flex items-center gap-1.5 hover:text-rose-500 transition-colors">
                    <span className={`text-base ${isLiked ? 'text-rose-500' : ''}`}>{isLiked ? '❤️' : '🤍'}</span>
                    <span className="text-xs font-semibold text-slate-300">{post.likes + (isLiked ? 1 : 0)}</span>
                  </button>

                  <button className="flex items-center gap-1.5 hover:text-indigo-400 transition-colors">
                    <span className="text-base">💬</span>
                    <span className="text-xs font-semibold text-slate-300">{post.comments}</span>
                  </button>

                  <button onClick={() => alert('Shared to Community Peer Hub!')} className="hover:text-indigo-400 transition-colors">
                    <span className="text-base">✈️</span>
                  </button>
                </div>

                <button onClick={() => toggleSave(post.id)} className="hover:text-white transition-colors">
                  <span className="text-base">{isSaved ? '🏷️' : '🔖'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function formatTimeAgo(dateInput) {
  try {
    const diffMs = Date.now() - new Date(dateInput).getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    if (diffSecs < 60) return 'Just now';
    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  } catch (e) {
    return 'Recently';
  }
}
