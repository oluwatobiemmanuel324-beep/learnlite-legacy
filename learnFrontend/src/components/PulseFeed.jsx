import { useState, useEffect } from 'react';
import { Paperclip, Video } from 'lucide-react';
import AdContainer from './ads/AdContainer';

export default function PulseFeed({
  userId,
  userField = 'Cybersecurity',
  additionalPosts = [],
  isPro = false,
  userName = 'Student',
  userAvatar = '',
  user = null,
}) {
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
      <div className="w-full">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-3 border-b border-slate-800/60 px-4 py-5 animate-pulse sm:px-5">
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

  const activeField = String(userField || '').trim().toLowerCase();
  const scopedAdditionalPosts = additionalPosts.filter((post) => {
    const postField = String(post.field || post.topic || '').trim().toLowerCase();
    return postField === activeField;
  });
  const combinedPosts = [...scopedAdditionalPosts, ...posts];

  return (
    <div className="w-full">
      {/* Quick Community Post Input Bar */}
      <form onSubmit={handleGenerate} className="flex gap-3 border-b border-slate-800/60 px-4 py-3.5 sm:px-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-700 bg-slate-800 text-sm font-bold text-white">
          {userAvatar ? <img src={userAvatar} alt={`${userName} avatar`} className="h-full w-full object-cover" /> : userName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={isPro ? 'What’s happening in your field?' : `Share insight in ${userField}...`}
            className="w-full bg-transparent py-1 text-sm text-white outline-none placeholder:text-slate-500"
          />
          <div className="mt-2 flex items-center justify-between border-t border-slate-800/50 pt-2">
            <div className="flex items-center gap-1 text-slate-500">
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-800 hover:text-indigo-300" title="Attach media" aria-label="Attach media">
                <Paperclip size={15} />
              </button>
              <button type="button" className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-800 hover:text-indigo-300" title="Add video" aria-label="Add video">
                <Video size={15} />
              </button>
            </div>
            <button
              type="submit"
              disabled={loading || !topic.trim()}
              className="min-h-8 rounded-full bg-indigo-600 px-4 py-1.5 text-[10px] font-black uppercase tracking-wide text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {loading ? 'Posting' : 'Post'}
            </button>
          </div>
        </div>
      </form>

      <AdContainer
        user={user}
        adSlot={import.meta.env.VITE_ADSENSE_FEED_SLOT}
      />

      {/* Feed Stream */}
      <div>
        {combinedPosts.map((post) => {
          const isLiked = likedPosts[post.id];
          const isSaved = savedPosts[post.id];

          return (
            <article key={post.id} className="overflow-hidden border-b border-slate-800/60 bg-transparent">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 sm:px-5">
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
              <div className="space-y-2.5 px-4 pb-4 text-left">
                {post.headline && (
                  <h3 className="text-base font-bold text-white leading-snug">{post.headline}</h3>
                )}
                {post.summary && (
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{post.summary}</p>
                )}

                {post.takeaway && (
                  <div className="border-l-2 border-indigo-500 bg-slate-950/50 p-3 space-y-1">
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
                <div className="mx-4 mb-4 overflow-hidden rounded-xl border border-slate-800 bg-black">
                  {/(youtube\.com|youtu\.be)/i.test(post.media.url) ? (
                    <iframe
                      src={post.media.url.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
                      title={post.headline || 'Educational video'}
                      className="aspect-video w-full"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={post.media.url}
                      controls
                      playsInline
                      className="w-full h-full object-cover"
                      preload="metadata"
                    />
                  )}
                </div>
              )}

              {/* User Image Media */}
              {post.media?.type === 'image' && post.media.url && (
                <div className="mx-4 mb-4 overflow-hidden rounded-xl border border-slate-800">
                  <img src={post.media.url} alt={post.headline || 'Post media'} className="w-full object-cover max-h-72" />
                </div>
              )}

              {/* Action Bar */}
              <div className="flex items-center justify-between border-t border-slate-800/40 px-4 py-3 text-slate-400">
                <div className="flex items-center gap-5">
                  <button onClick={() => toggleLike(post.id)} className="flex min-h-10 min-w-14 items-center justify-center gap-1.5 rounded-full hover:bg-slate-900 hover:text-rose-500 transition-colors">
                    <span className={`text-base ${isLiked ? 'text-rose-500' : ''}`}>{isLiked ? '❤️' : '🤍'}</span>
                    <span className="text-xs font-semibold text-slate-300">{post.likes + (isLiked ? 1 : 0)}</span>
                  </button>

                  <button className="flex min-h-10 min-w-14 items-center justify-center gap-1.5 rounded-full hover:bg-slate-900 hover:text-indigo-400 transition-colors">
                    <span className="text-base">💬</span>
                    <span className="text-xs font-semibold text-slate-300">{post.comments}</span>
                  </button>

                  <button onClick={() => alert('Shared to Community Peer Hub!')} className="flex min-h-10 min-w-10 items-center justify-center rounded-full hover:bg-slate-900 hover:text-indigo-400 transition-colors">
                    <span className="text-base">✈️</span>
                  </button>
                </div>

                <button onClick={() => toggleSave(post.id)} className="flex min-h-10 min-w-10 items-center justify-center rounded-full hover:bg-slate-900 hover:text-white transition-colors">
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
