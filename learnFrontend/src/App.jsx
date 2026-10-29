import React, { useState, useEffect, useRef } from 'react';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import PulseFeed from './components/PulseFeed';
import Explore from './pages/Explore';
import Wallet from './components/Wallet';
import CreatorModal from './components/CreatorModal';
import RoadmapExplore from './components/RoadmapExplore.jsx';
import Logo from './components/Logo';
import ChatModal from './components/ChatModal';
import { 
  Bell, 
  Compass, 
  Home, 
  MessageCircle, 
  Plus, 
  UserRound, 
  WalletCards, 
  EyeOff, 
  Eye, 
  Paperclip, 
  X,
  Sparkles,
  BookOpen,
  Share2,
  CheckCircle,
  HelpCircle,
  LogOut,
  Settings,
  Shield,
  Zap,
  Award,
  Video,
  FileText
} from 'lucide-react';

const TEN_MINUTES_MS = 10 * 60 * 1000;

export default function App() {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) return null;
    try {
      return JSON.parse(savedUser);
    } catch (error) {
      console.error('Failed to parse user session', error);
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('Home Feed');
  const [showMobileNav, setShowMobileNav] = useState(true);
  const [showProfileViewsModal, setShowProfileViewsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isPostingOpen, setIsPostingOpen] = useState(false);
  const [creatorPosts, setCreatorPosts] = useState([]);
  const [profileFeedFilter, setProfileFeedFilter] = useState('all');
  const [isAnonymousPost, setIsAnonymousPost] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const [avatarPreview, setAvatarPreview] = useState(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) return null;
    try {
      return JSON.parse(savedUser).avatar || null;
    } catch (error) {
      return null;
    }
  });

  const [newPostContent, setNewPostContent] = useState('');
  const [newPostMedia, setNewPostMedia] = useState(null);

  const [feedPosts, setFeedPosts] = useState([]);

  const [activeChatUser, setActiveChatUser] = useState(null);
  const [conversations, setConversations] = useState([]);

  const [messageInput, setMessageInput] = useState('');
  const [messageMedia, setMessageMedia] = useState(null);

  const [directoryUsers, setDirectoryUsers] = useState([]);

  const timerRef = useRef(null);
  const mobileNavTimerRef = useRef(null);
  const fileInputRef = useRef(null);
  const postMediaInputRef = useRef(null);
  const chatMediaInputRef = useRef(null);
  const messageEndRef = useRef(null);
  const nextPostIdRef = useRef(3);

  const [profileSettings, setProfileSettings] = useState({
    isPublicAccount: true,
    allowDirectMessages: 'everyone',
    showActivityStatus: true,
    allowDownloads: false,
    profileViewsEnabled: true,
  });

  const recentVisitors = [];

  useEffect(() => {
    const showMobileFooter = () => {
      clearTimeout(mobileNavTimerRef.current);
      setShowMobileNav(true);
      mobileNavTimerRef.current = setTimeout(() => {
        setShowMobileNav(false);
      }, 3000);
    };

    const events = ['scroll', 'touchstart', 'pointerdown', 'keydown'];
    events.forEach((event) => window.addEventListener(event, showMobileFooter, { passive: true }));
    showMobileFooter();

    return () => {
      events.forEach((event) => window.removeEventListener(event, showMobileFooter));
      clearTimeout(mobileNavTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showNewChatModal) return;
    const queryParam = userSearchQuery ? `?q=${encodeURIComponent(userSearchQuery)}` : '?q=';
    fetch(`/api/explore/users/search${queryParam}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setDirectoryUsers(data.map(u => {
            const cleanUsername = (u.fullName || 'student')
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '') || 'student';
            return {
              id: u.id,
              name: u.fullName || 'Student',
              username: cleanUsername,
              avatar: u.avatarUrl || '',
              fieldOfStudy: u.fieldOfStudy || 'Student',
              field: u.fieldOfStudy || 'Student'
            };
          }));
        }
      })
      .catch(() => {});
  }, [showNewChatModal, userSearchQuery]);

  useEffect(() => {
    if (!user) return;
    // Seed the LearnLite AI direct message thread
    setConversations([{
      userId: 'learnlite-ai',
      name: 'LearnLite AI',
      avatar: '🤖',
      field: 'AI Tutor',
      messages: [{ sender: 'LearnLite AI', text: 'Hi! I\'m your LearnLite AI tutor. Ask me anything about your courses, roadmaps, or tech concepts!', time: 'Now' }]
    }]);
  }, [user?.id]);

  const handleLogout = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.clear();
    setUser(null);
  };

  useEffect(() => {
    if (!user) return;
    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        alert('You have been logged out due to 10 minutes of inactivity for security.');
        handleLogout();
      }, TEN_MINUTES_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    const handleUserActivity = () => resetTimer();
    events.forEach(event => window.addEventListener(event, handleUserActivity));
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach(event => window.removeEventListener(event, handleUserActivity));
    };
  }, [user]);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    if (userData.avatar) setAvatarPreview(userData.avatar);
  };

  const handleOnboardingComplete = (updatedUser) => {
    const finalUser = {
      ...user,
      ...updatedUser,
      hasCompletedOnboarding: true,
    };
    setUser(finalUser);
    localStorage.setItem('user', JSON.stringify(finalUser));
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64Image = reader.result;
      setAvatarPreview(base64Image);
      const updated = { ...user, avatar: base64Image };
      setUser(updated);
      localStorage.setItem('user', JSON.stringify(updated));
    };
    reader.readAsDataURL(file);
  };

  const handlePostMediaUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const mediaType = file.type.startsWith('video') ? 'video' : 'image';
      setNewPostMedia({ type: mediaType, url: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleChatMediaUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const mediaType = file.type.startsWith('video') ? 'video' : 'image';
      setMessageMedia({ type: mediaType, url: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleCreateProfilePost = async (e) => {
    e.preventDefault();
    if (!newPostContent.trim() && !newPostMedia) return;
    const studentName = isAnonymousPost ? 'Anonymous Student' : (user.fullName || user.name || 'Student');
    const userFieldsList = (user.fieldOfStudy || 'Student Workspace').split('/').map(f => f.trim()).filter(Boolean);
    const primaryField = userFieldsList[0] || 'General';

    const newPost = {
      id: nextPostIdRef.current++,
      author: studentName,
      field: primaryField,
      content: newPostContent,
      media: newPostMedia,
      timestamp: 'Just now',
      likes: 0,
      likedByMe: false,
      comments: [],
      showCommentInput: false,
      commentText: '',
      isAnonymous: isAnonymousPost,
    };

    setFeedPosts([newPost, ...feedPosts]);
    const submittedContent = newPostContent;
    const submittedMedia = newPostMedia;
    const submittedAnon = isAnonymousPost;

    setNewPostContent('');
    setNewPostMedia(null);
    setIsAnonymousPost(false);

    try {
      const mediaType = submittedMedia?.type === 'video' ? 'VIDEO' : (submittedMedia?.type === 'image' ? 'IMAGE' : 'TEXT');
      await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id,
          content: submittedContent,
          mediaUrl: submittedMedia?.url || null,
          mediaType,
          communityName: primaryField,
          isAnonymous: submittedAnon,
          isAiGenerated: false
        })
      });
    } catch (err) {
      console.warn('Failed to persist profile post:', err);
    }
  };

  const handleCreatePost = async (post) => {
    setCreatorPosts((currentPosts) => [post, ...currentPosts]);
    setIsPostingOpen(false);
    setActiveTab('Home Feed');

    try {
      const mediaUrl = post.media?.url || post.videoUrl || null;
      const mediaType = post.media?.type === 'video' || post.videoUrl ? 'VIDEO' : (post.media?.type === 'image' ? 'IMAGE' : 'TEXT');
      const userFieldsList = (user.fieldOfStudy || 'Student Workspace').split('/').map(f => f.trim()).filter(Boolean);
      await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id,
          content: `${post.headline || ''}\n\n${post.summary || ''}`.trim(),
          title: post.headline || 'Educational Drop',
          takeaway: post.takeaway || post.keyTakeaway || null,
          mediaUrl,
          mediaType,
          communityName: post.topic || userFieldsList[0] || 'General',
          isAnonymous: false,
          isAiGenerated: false
        })
      });
    } catch (err) {
      console.warn('Failed to persist creator post:', err);
    }
  };

  const handleToggleLike = (postId) => {
    setFeedPosts(feedPosts.map(post => {
      if (post.id === postId) {
        const liked = !post.likedByMe;
        return {
          ...post,
          likedByMe: liked,
          likes: liked ? post.likes + 1 : post.likes - 1,
        };
      }
      return post;
    }));
  };

  const handleToggleCommentBox = (postId) => {
    setFeedPosts(feedPosts.map(post => {
      if (post.id === postId) {
        return { ...post, showCommentInput: !post.showCommentInput };
      }
      return post;
    }));
  };

  const handleAddComment = (postId, e) => {
    e.preventDefault();
    setFeedPosts(feedPosts.map(post => {
      if (post.id === postId && post.commentText.trim()) {
        const studentName = user.fullName || user.name || 'Student';
        const newComment = {
          id: Date.now(),
          author: studentName,
          text: post.commentText,
          timestamp: 'Just now'
        };
        return {
          ...post,
          comments: [...post.comments, newComment],
          commentText: '',
          showCommentInput: false,
        };
      }
      return post;
    }));
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if ((!text && !messageMedia) || !activeChatUser) return;

    const newMessage = {
      sender: 'me',
      text,
      media: messageMedia,
      time: 'Just now'
    };

    const targetUserId = activeChatUser.userId;

    setConversations((currentConversations) =>
      currentConversations.map((chat) =>
        chat.userId === targetUserId
          ? { ...chat, messages: [...chat.messages, newMessage] }
          : chat
      )
    );
    setMessageInput('');
    setMessageMedia(null);

    // If messaging LearnLite AI or tagging @learnlite
    if (targetUserId === 'learnlite-ai' || text.toLowerCase().includes('@learnlite') || text.toLowerCase().includes('@ai')) {
      try {
        const cleanPrompt = text.replace(/@learnlite|@ai/gi, '').trim();
        const res = await fetch('/api/chat/ai-tutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleanPrompt || text, userId: user?.id })
        });
        const data = await res.json();
        if (data.reply) {
          const aiReply = {
            sender: 'LearnLite AI',
            text: data.reply,
            media: null,
            time: 'Just now'
          };
          setConversations((currentConversations) =>
            currentConversations.map((chat) =>
              chat.userId === targetUserId
                ? { ...chat, messages: [...chat.messages, aiReply] }
                : chat
            )
          );
        }
      } catch (err) {
        console.error('AI Tutor reply error:', err);
      }
    }
  };

  const openChatWith = (visitorName) => {
    if (visitorName === 'Anonymous Student') return;
    const existing = conversations.find(c => c.name.toLowerCase() === visitorName.toLowerCase());
    if (existing) {
      setActiveChatUser(existing);
    } else {
      const newChat = {
        userId: visitorName.toLowerCase().replace(/\s+/g, '_'),
        name: visitorName,
        avatar: '',
        field: 'Student Peer',
        messages: [{ sender: visitorName, text: 'Hello! Connected via profile.', time: 'Just now' }]
      };
      setConversations([newChat, ...conversations]);
      setActiveChatUser(newChat);
    }
    setActiveTab('Inbox');
  };

  const handleSelectDirectoryUser = (selectedUser) => {
    const existing = conversations.find(c => c.userId === selectedUser.id);
    let targetChat = existing;
    if (!targetChat) {
      targetChat = {
        userId: selectedUser.id,
        name: selectedUser.name,
        avatar: selectedUser.avatar,
        field: selectedUser.field,
        messages: [{ sender: selectedUser.name, text: `Started a chat with ${selectedUser.name}`, time: 'Just now' }]
      };
      setConversations([targetChat, ...conversations]);
    }
    setActiveChatUser(targetChat);
    setShowNewChatModal(false);
    setUserSearchQuery('');
    setActiveTab('Inbox');
  };

  const activeConversation = activeChatUser
    ? conversations.find((chat) => chat.userId === activeChatUser.userId) || activeChatUser
    : null;

  const activeConversationId = activeConversation?.userId;
  const activeMessageCount = activeConversation?.messages.length || 0;

  useEffect(() => {
    if (!activeConversationId) return undefined;
    const frame = requestAnimationFrame(() => {
      messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeConversationId, activeMessageCount]);

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  const needsOnboarding = !user.hasCompletedOnboarding && !user.fieldOfStudy;
  if (needsOnboarding) {
    return <Onboarding onComplete={handleOnboardingComplete} user={user} />;
  }

  const studentName = user.fullName || user.name || 'Student';
  const rawFieldOfStudy = user.fieldOfStudy || 'Student Workspace';
  const userFieldsList = rawFieldOfStudy.split('/').map(f => f.trim()).filter(Boolean);

  const filteredFeedPosts = profileFeedFilter === 'all'
    ? feedPosts
    : feedPosts.filter(p => p.field?.toLowerCase().includes(profileFeedFilter.toLowerCase()) || p.author === studentName);

  const navItems = [
    { label: 'Home Feed', icon: Home },
    { label: 'Explore Courses', icon: Compass },
    { label: 'Inbox', icon: MessageCircle },
    { label: 'Wallet & Funds', icon: WalletCards },
    { label: 'My Profile', icon: UserRound },
    { label: 'Notifications', icon: Bell },
  ];

  const filteredDirectoryUsers = directoryUsers.filter(u =>
    (u.name || '').toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    (u.username || '').toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    (u.fieldOfStudy || u.field || '').toLowerCase().includes(userSearchQuery.toLowerCase())
  );

  return (
    <div className="h-[100dvh] min-h-[100dvh] w-full bg-slate-950 text-slate-100 flex flex-col md:flex-row overflow-hidden selection:bg-indigo-500 selection:text-white relative">
      
      {/* Mobile Sticky Header Bar */}
      <header className={`md:hidden fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl shadow-lg shadow-black/10 ${activeTab === 'Inbox' && activeChatUser ? 'hidden' : 'flex'}`}>
        <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Logo showText={false} className="h-10 w-10 shrink-0" />
            <div className="min-w-0 leading-none">
              <span className="block truncate text-[16px] font-black tracking-tight text-white">LearnLite</span>
              <span className="mt-1.5 inline-flex rounded-full border border-slate-700/80 bg-slate-900/70 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Student Hub
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('My Profile')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-slate-800 active:bg-slate-700"
              title="My Profile"
              aria-label="My Profile"
            >
              <UserRound size={19} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('Notifications')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-slate-800 active:bg-slate-700"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell size={19} strokeWidth={1.8} />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
            </button>
          </div>
        </div>
      </header>

      {/* Left Sidebar (Desktop) */}
      <aside className="w-72 hidden md:flex flex-col justify-between p-5 border-r border-slate-800/80 bg-slate-950 h-full shrink-0 overflow-y-auto">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <Logo showText={false} className="h-10 w-10 shrink-0" />
            <div>
              <span className="text-xl font-black tracking-tight text-white block leading-none">LearnLite</span>
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Edutainment Hub</span>
            </div>
          </div>
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.label;
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={() => setActiveTab(item.label)}
                  className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl font-bold text-sm transition-all ${
                    isActive ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25' : 'text-slate-400 hover:text-white hover:bg-slate-900/90'
                  }`}
                >
                  <Icon size={19} strokeWidth={isActive ? 2.4 : 1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="space-y-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-red-400 hover:bg-red-500/10 transition-all border border-red-500/20"
          >
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Center Main Content Area */}
      <main className={`flex-1 h-full min-h-0 min-w-0 p-3 sm:p-6 overflow-hidden ${
        activeTab === 'Inbox' && activeChatUser
          ? 'pt-0 pb-6 md:pt-6 md:pb-6'
          : 'overflow-y-auto overscroll-contain pt-16 pb-28 sm:pt-20 sm:pb-28 md:pb-28 md:border-r border-slate-800/80 md:pt-6 bg-slate-950'
      }`}>
        <div className="w-full h-full min-h-0 max-w-3xl mx-auto flex flex-col">
          {activeTab === 'Home Feed' && (
            <PulseFeed 
              userId={user.id} 
              userField={userFieldsList[0] || (typeof user.fieldOfStudy === 'string' ? user.fieldOfStudy.replace(/[\[\]"]/g, '').split(',')[0].trim() : 'Cybersecurity')} 
              additionalPosts={creatorPosts} 
            />
          )}

          {/* AI Roadmap & Custom Curriculum Explorer */}
          {activeTab === 'Explore Courses' && (
            <RoadmapExplore />
          )}

          {/* Notifications Tab */}
          {activeTab === 'Notifications' && (
            <div className="space-y-4 max-w-xl mx-auto py-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black text-white">Notifications</h2>
                  <p className="text-xs text-slate-400">Recent updates from your hubs and peers</p>
                </div>
                <button
                  onClick={() => setActiveTab('Home Feed')}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                >
                  Back to Feed
                </button>
              </div>
              <div className="space-y-3">
                {[
                  { title: 'Welcome to LearnLite', desc: 'Your personalized learning dashboard and AI roadmap are ready.', time: 'Just now', icon: '🚀' },
                  { title: 'Wallet Credited', desc: 'Your upkeep loan deposit of ₦15,000 has been verified.', time: '1d ago', icon: '💳' },
                  { title: 'Profile View', desc: '3 students viewed your cybersecurity portfolio today.', time: '2d ago', icon: '👁️' },
                ].map((notif, idx) => (
                  <div key={idx} className="bg-slate-900/80 border border-slate-800 p-4 rounded-2xl flex items-start gap-3.5 shadow-sm">
                    <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-base shrink-0 border border-slate-700">
                      {notif.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-white">{notif.title}</h4>
                        <span className="text-[10px] text-slate-500">{notif.time}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{notif.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chat Tab */}
          {activeTab === 'Inbox' && (
            <div className={`grid min-h-0 grid-cols-1 md:grid-cols-3 bg-[#0b141a] md:border md:border-slate-800 md:rounded-3xl overflow-hidden md:shadow-2xl animate-in fade-in duration-200 w-full ${
              activeChatUser ? 'fixed inset-0 z-40 h-[100dvh] max-h-[100dvh] md:relative md:inset-auto md:z-auto md:h-[78vh] md:max-h-none' : 'h-[calc(100dvh-152px)] min-h-0 md:h-[78vh]'
            }`}>
              
              {/* Chat List */}
              <div className={`bg-[#111b21] md:border-r border-slate-800 flex flex-col h-full overflow-hidden ${activeChatUser ? 'hidden md:flex' : 'flex'} col-span-1`}>
                <div className="p-3.5 bg-[#202c33] flex items-center justify-between border-b border-slate-800 shrink-0">
                  <div className="flex items-center gap-3">
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Me" className="w-9 h-9 rounded-full object-cover border border-slate-700" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-xs font-bold text-white">
                        {studentName[0]}
                      </div>
                    )}
                    <span className="text-xs font-bold text-white">Chats</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <button
                      onClick={() => {
                        const groupName = prompt('Enter Study Group Name:', `${studentName}'s Study Hub`);
                        if (!groupName) return;
                        const uniqueId = Math.random().toString(36).substring(2, 8);
                        const newGroupChat = {
                          userId: uniqueId,
                          name: groupName,
                          avatar: '',
                          field: 'Study Group',
                          messages: [{ sender: 'System', time: 'Just now', text: `Study group created! Share unique ID: ${uniqueId} with your peers.` }]
                        };
                        setConversations([newGroupChat, ...conversations]);
                        setActiveChatUser(newGroupChat);
                      }}
                      title="Create Study Group"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all shadow-md flex items-center gap-1"
                    >
                      <span>+ Group</span>
                    </button>
                    <button
                      onClick={() => {
                        const joinId = prompt('Enter Unique Group ID to Join:');
                        if (!joinId) return;
                        const joinedGroupChat = {
                          userId: joinId.trim(),
                          name: `Study Group (${joinId.trim()})`,
                          avatar: '',
                          field: 'Study Group',
                          messages: [{ sender: 'System', time: 'Just now', text: `Successfully joined group: ${joinId.trim()}` }]
                        };
                        setConversations([joinedGroupChat, ...conversations]);
                        setActiveChatUser(joinedGroupChat);
                      }}
                      title="Join Group via ID"
                      className="bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1"
                    >
                      <span>Join ID</span>
                    </button>
                    <button
                      onClick={() => setShowNewChatModal(true)}
                      title="New Chat"
                      className="w-9 h-9 rounded-full hover:bg-slate-700/50 flex items-center justify-center transition-all text-emerald-400 ml-1"
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="8.5" cy="7" r="4"></circle>
                        <line x1="20" y1="8" x2="20" y2="14"></line>
                        <line x1="23" y1="11" x2="17" y2="11"></line>
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="p-2 bg-[#111b21] border-b border-slate-800/50 shrink-0">
                  <div className="bg-[#202c33] rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs">
                    <input
                      type="text"
                      placeholder="Search or start new chat"
                      className="bg-transparent border-none text-white placeholder-slate-400 focus:outline-none w-full"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-800/40">
                  {conversations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-500 text-xs">
                      No chats yet. Click the top icon to search people.
                    </div>
                  ) : (
                    conversations.map((chat) => {
                      const isActive = activeConversation?.userId === chat.userId;
                      const lastMsg = chat.messages[chat.messages.length - 1];
                      return (
                        <div
                          key={chat.userId}
                          onClick={() => setActiveChatUser(chat)}
                          className={`flex items-center gap-3 px-3 py-3 cursor-pointer transition-colors ${
                            isActive ? 'bg-[#2a3942]' : 'hover:bg-[#202c33]/60'
                          }`}
                        >
                          <div className="w-11 h-11 rounded-full bg-slate-700 flex items-center justify-center text-lg shrink-0 border border-slate-600">
                            {chat.avatar || chat.name[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-baseline">
                              <h4 className="text-xs font-bold text-white truncate">{chat.name}</h4>
                              <span className="text-[10px] text-slate-400">{lastMsg?.time || ''}</span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {lastMsg?.text || (lastMsg?.media ? '[Media attachment]' : 'No messages yet')}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Chat View */}
              <div className={`md:col-span-2 bg-[#0b141a] flex flex-col h-full min-h-0 relative overflow-hidden ${
                activeChatUser ? 'flex col-span-1 fixed inset-0 z-40 h-[100dvh] max-h-[100dvh] md:relative md:inset-auto md:z-auto md:h-full' : 'hidden md:flex'
              }`}>
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
                {activeConversation ? (
                  <>
                    <div className="md:hidden flex h-[68px] shrink-0 items-center gap-2 border-b border-slate-800 bg-[#202c33] px-2.5 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setMessageInput('');
                          setMessageMedia(null);
                          setActiveChatUser(null);
                        }}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-slate-700 active:bg-slate-600"
                        title="Back to chat list"
                      >
                        <X size={20} />
                      </button>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-600 bg-slate-700 text-base text-white">
                        {activeConversation.avatar || activeConversation.name?.[0] || ''}
                      </div>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-[13px] font-bold text-white">{activeConversation.name}</div>
                        <div className="truncate text-[10px] font-medium text-emerald-400">{activeConversation.field || 'Active now'}</div>
                      </div>
                    </div>

                    <div className="hidden md:flex p-3 bg-[#202c33] border-b border-slate-800 items-center justify-between relative z-10 shrink-0">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-sm border border-slate-600 text-white">
                          {activeConversation.avatar || activeConversation.name[0]}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white">{activeConversation.name}</h4>
                          <span className="text-[10px] text-emerald-400">{activeConversation.field}</span>
                        </div>
                      </div>
                    </div>

                    <div className="min-h-0 flex-1 w-full overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-2.5 relative z-10 bg-[#0b141a] box-border">
                      {activeConversation.messages.map((msg, idx) => {
                        const isMe = msg.sender === 'me';
                        return (
                          <div key={idx} className={`flex w-full ${isMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[78%] sm:max-w-[70%] px-3 py-2 rounded-xl text-xs relative shadow box-border break-words overflow-hidden ${
                              isMe ? 'bg-[#005c4b] text-white rounded-tr-none' : 'bg-[#202c33] text-slate-100 rounded-tl-none'
                            }`}>
                              {msg.media && (
                                <div className="mb-2 rounded-lg overflow-hidden border border-black/20 bg-black/40 max-w-full">
                                  {msg.media.type === 'image' ? (
                                    <img src={msg.media.url} alt="Shared media" className="w-full max-h-52 object-cover rounded-md" />
                                  ) : (
                                    <video src={msg.media.url} controls className="w-full max-h-52 rounded-md" />
                                  )}
                                </div>
                              )}
                              {msg.text && <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>}
                              <div className={`flex items-center justify-end gap-1 mt-1 text-[9px] ${isMe ? 'text-emerald-200' : 'text-slate-400'}`}>
                                <span>{msg.time}</span>
                                {isMe && <span className="text-cyan-400 font-bold">✓✓</span>}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messageEndRef} aria-hidden="true" />
                    </div>

                    <form onSubmit={handleSendMessage} onClick={(e) => e.stopPropagation()} className="relative z-50 w-full shrink-0 flex-none border-t border-slate-800 bg-[#202c33] px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
                      {messageMedia && (
                        <div className="mb-2 relative inline-block bg-[#202c33] p-2 rounded-xl border border-slate-700 max-w-[150px]">
                          {messageMedia.type === 'image' ? (
                            <img src={messageMedia.url} alt="Attachment preview" className="h-20 w-auto rounded-lg object-cover" />
                          ) : (
                            <div className="h-20 w-20 bg-slate-900 rounded-lg flex items-center justify-center text-xs text-emerald-400 font-bold">VIDEO</div>
                          )}
                          <button
                            type="button"
                            onClick={() => setMessageMedia(null)}
                            className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )}
                      <div className="flex items-end gap-2 sm:gap-3">
                        <input
                          type="file"
                          ref={chatMediaInputRef}
                          onChange={handleChatMediaUpload}
                          accept="image/*,video/*"
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => chatMediaInputRef.current.click()}
                          className="text-slate-400 hover:text-emerald-400 p-3 pb-3.5 transition-colors"
                          title="Attach image or video"
                        >
                          <Paperclip size={20} />
                        </button>
                        <textarea
                          value={messageInput}
                          onChange={(e) => setMessageInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              if (messageInput.trim() || messageMedia) handleSendMessage(e);
                            }
                          }}
                          placeholder="Type a message"
                          rows={1}
                          className="min-w-0 flex-1 resize-none overflow-hidden bg-[#2a3942] border border-slate-700/60 rounded-2xl px-3.5 py-3 text-xs text-white placeholder-slate-400 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!messageInput.trim() && !messageMedia}
                          className="text-emerald-400 hover:text-emerald-300 disabled:opacity-40 p-2 pb-3 text-xs font-bold transition-all uppercase tracking-wider"
                        >
                          Send
                        </button>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-3 relative z-10 text-slate-400 text-xs">
                    Select a chat to start messaging
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Wallet & Funds Tab */}
          {activeTab === 'Wallet & Funds' && (
            <div className="space-y-6 animate-in fade-in duration-200 max-w-xl mx-auto py-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-2xl font-black text-white">Personal Wallet</h2>
                  <p className="text-xs text-slate-400">Manage your balances, deposit funds, and withdraw securely</p>
                </div>
                <button
                  onClick={() => setActiveTab('Home Feed')}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                >
                  Back to Feed
                </button>
              </div>
              <Wallet
                walletBalance={user.wallet?.balance}
                onUpdateBalance={(newBalance) =>
                  setUser((prev) => ({
                    ...prev,
                    wallet: { ...prev.wallet, balance: newBalance },
                  }))
                }
              />
            </div>
          )}

          {/* My Profile Tab */}
          {activeTab === 'My Profile' && (
            <div className="space-y-6 animate-in fade-in duration-200 py-2 relative">
              <div className="bg-slate-900/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Student Profile</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowProfileViewsModal(true)}
                      className="flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm"
                      title="Profile Views"
                    >
                      <span>Views</span>
                      <span className="text-[11px]">4</span>
                    </button>
                    <button
                      onClick={() => setShowSettingsModal(true)}
                      className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center text-sm transition-all shadow-sm"
                      title="Settings & PFP"
                    >
                      ⚙️️
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
                  <div className="flex items-center gap-5">
                    <div className="relative shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Profile Avatar" className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shadow-lg border-2 border-slate-700" />
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-3xl font-black text-white shadow-lg">
                          {studentName[0]}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 overflow-hidden">
                      <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">{studentName}</h2>
                      <p className="text-xs sm:text-sm text-slate-400 font-medium">Building modern applications and securing digital ecosystems</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {userFieldsList.map((field, idx) => (
                          <span key={idx} className="text-[11px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2.5 py-0.5 rounded-full">
                            {field}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-6 pt-6 border-t border-slate-800 text-center">
                  <div className="bg-slate-950/40 p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Streak</span>
                    <span className="text-xs font-bold text-amber-400">3 Days</span>
                  </div>
                  <div className="bg-slate-950/40 p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Status</span>
                    <span className="text-xs font-bold text-emerald-400">Active</span>
                  </div>
                  <div className="bg-slate-950/40 p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Fields</span>
                    <span className="text-xs font-bold text-white">{userFieldsList.length} Active</span>
                  </div>
                </div>
              </div>

              {/* Share to Associated Feeds */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Share to Associated Feeds</h3>
                  <button
                    type="button"
                    onClick={() => setIsAnonymousPost(!isAnonymousPost)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                      isAnonymousPost
                        ? 'bg-purple-600/20 text-purple-300 border-purple-500/40 shadow-sm'
                        : 'bg-slate-800/60 text-slate-400 border-slate-700/80 hover:text-white'
                    }`}
                    title={isAnonymousPost ? 'Posting anonymously (Click to disable)' : 'Post anonymously'}
                  >
                    {isAnonymousPost ? <EyeOff size={14} className="text-purple-400" /> : <Eye size={14} />}
                    <span>{isAnonymousPost ? 'Anonymous Mode On' : 'Go Anonymous'}</span>
                  </button>
                </div>
                <form onSubmit={handleCreateProfilePost} className="space-y-3">
                  <textarea
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    placeholder={isAnonymousPost ? 'Share your thoughts anonymously...' : `What's on your mind regarding ${userFieldsList.join(', ')}?`}
                    className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none h-20"
                  />
                  {newPostMedia && (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 max-h-48 flex items-center justify-center p-2">
                      {newPostMedia.type === 'image' ? (
                        <img src={newPostMedia.url} alt="Upload preview" className="max-h-40 rounded-xl object-contain" />
                      ) : (
                        <video src={newPostMedia.url} controls className="max-h-40 rounded-xl" />
                      )}
                      <button
                        type="button"
                        onClick={() => setNewPostMedia(null)}
                        className="absolute top-3 right-3 bg-slate-900/80 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-xs transition-all"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        ref={postMediaInputRef}
                        onChange={handlePostMediaUpload}
                        accept="image/*,video/*"
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => postMediaInputRef.current.click()}
                        className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border border-slate-700"
                      >
                        <span>Add Photo / Video</span>
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={!newPostContent.trim() && !newPostMedia}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-5 py-2 rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-600/20"
                    >
                      {isAnonymousPost ? 'Publish Anonymously' : 'Publish Post'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Associated Course Feeds */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Associated Course Feeds</h3>
                    <p className="text-xs text-slate-400">Posts, notes, and media tied to your enrolled fields of study.</p>
                  </div>
                  {userFieldsList.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                      <button
                        onClick={() => setProfileFeedFilter('all')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${profileFeedFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        All Fields
                      </button>
                      {userFieldsList.map((field, idx) => (
                        <button
                          key={idx}
                          onClick={() => setProfileFeedFilter(field)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all truncate max-w-[120px] ${profileFeedFilter === field ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                          {field}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {filteredFeedPosts.length === 0 ? (
                    <div className="text-center py-12 bg-slate-900/40 rounded-3xl border border-slate-800">
                      <p className="text-slate-400 text-xs">No posts found for this field yet.</p>
                    </div>
                  ) : (
                    filteredFeedPosts.map((post) => (
                      <div key={post.id} className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 space-y-3 shadow-lg">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs ${post.isAnonymous ? 'bg-purple-600' : 'bg-indigo-600'}`}>
                              {post.isAnonymous ? '?' : post.author[0]}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                                <span>{post.author}</span>
                                {post.author !== studentName && !post.isAnonymous && (
                                  <button
                                    onClick={() => openChatWith(post.author)}
                                    className="text-[10px] text-indigo-400 hover:underline bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20"
                                  >
                                    Message
                                  </button>
                                )}
                              </h4>
                              <span className="text-[10px] text-slate-400">
                                {post.timestamp} <span className="text-indigo-400 font-semibold">({post.field})</span>
                              </span>
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{post.content}</p>
                        {post.media && (
                          <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
                            {post.media.type === 'image' ? (
                              <img src={post.media.url} alt="Post media" className="w-full max-h-80 object-cover rounded-xl" />
                            ) : (
                              <video src={post.media.url} controls className="w-full max-h-80 rounded-xl" />
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-4 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                          <button
                            onClick={() => handleToggleLike(post.id)}
                            className={`flex items-center gap-1.5 transition-colors ${post.likedByMe ? 'text-red-500 font-bold hover:text-red-400' : 'hover:text-slate-200'}`}
                          >
                            <span>♥</span> <span>{post.likes} Likes</span>
                          </button>
                          <button
                            onClick={() => handleToggleCommentBox(post.id)}
                            className="flex items-center gap-1.5 hover:text-indigo-400 transition-colors"
                          >
                            <span>💬</span> <span>{post.comments.length} Comments</span>
                          </button>
                        </div>
                        {post.showCommentInput && (
                          <div className="pt-3 border-t border-slate-800/60 space-y-3">
                            <form onSubmit={(e) => handleAddComment(post.id, e)} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={post.commentText}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFeedPosts(feedPosts.map(p => p.id === post.id ? { ...p, commentText: val } : p));
                                }}
                                placeholder="Write a comment..."
                                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                              />
                              <button
                                type="submit"
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-2 rounded-xl text-xs transition-all"
                              >
                                Post
                              </button>
                            </form>
                            <div className="space-y-2">
                              {post.comments.map((comm) => (
                                <div key={comm.id} className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/50 text-xs">
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="font-bold text-white">{comm.author}</span>
                                    <span className="text-[10px] text-slate-500">{comm.timestamp}</span>
                                  </div>
                                  <p className="text-slate-300">{comm.text}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Right Sidebar (Desktop) */}
      <aside className="w-80 hidden lg:flex flex-col gap-6 p-6 h-full bg-slate-950 shrink-0 overflow-y-auto">
        <div
          onClick={() => setActiveTab('My Profile')}
          className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all group ${
            activeTab === 'My Profile' ? 'bg-indigo-600/10 border-indigo-500' : 'bg-slate-900/80 border-slate-800 hover:border-indigo-500/50'
          }`}
        >
          <div className="flex items-center gap-3">
            {avatarPreview ? (
              <img src={avatarPreview} alt="Avatar" className="w-10 h-10 rounded-full object-cover shadow border border-slate-700" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center font-bold text-white text-sm shadow">
                {studentName[0]}
              </div>
            )}
            <div className="truncate max-w-[120px]">
              <h4 className="text-sm font-bold text-white truncate leading-tight group-hover:text-indigo-400 transition-colors">{studentName}</h4>
              <p className="text-[11px] text-slate-400">3 Day Streak</p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2.5 py-1 rounded-md">
            Profile
          </span>
        </div>

        <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Suggested Spaces</span>
            <button className="text-xs text-indigo-400 font-bold hover:underline">See All</button>
          </div>
          <div className="space-y-3.5">
            {[
              { name: 'Cybersec Lab', topic: 'Ethical Hacking', avatar: '🛡️' },
              { name: 'Node.js Builders', topic: 'Backend APIs', avatar: '⚡' },
              { name: 'UI/UX Collective', topic: 'Design Systems', avatar: '🎨' },
            ].map((hub, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs border border-slate-700">
                    {hub.avatar}
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white">{hub.name}</h5>
                    <p className="text-[10px] text-slate-400">{hub.topic}</p>
                  </div>
                </div>
                <button className="text-xs text-indigo-400 hover:text-white font-bold px-3 py-1 bg-slate-800 hover:bg-indigo-600 rounded-lg transition-all">
                  Join
                </button>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* New Chat Modal */}
      <ChatModal
        isOpen={showNewChatModal}
        onClose={() => {
          setShowNewChatModal(false);
          setUserSearchQuery('');
        }}
        searchQuery={userSearchQuery}
        onSearchChange={setUserSearchQuery}
        contacts={filteredDirectoryUsers}
        onSelectContact={handleSelectDirectoryUser}
      />

      {/* Profile Views Interactive Modal */}
      {showProfileViewsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-5 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Recent Profile Views</h3>
                <p className="text-[11px] text-slate-400">Students who checked out your profile recently.</p>
              </div>
              <button
                onClick={() => setShowProfileViewsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center text-xs font-bold transition-all"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {recentVisitors.map((visitor, idx) => (
                <div key={idx} className="flex items-center justify-between bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-lg border border-slate-700 text-white">
                      {visitor.avatar || visitor.name[0]}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">{visitor.name}</h4>
                      <span className="text-[10px] text-slate-400">Checked {visitor.time}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowProfileViewsModal(false);
                      openChatWith(visitor.name);
                    }}
                    className="text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-xl transition-all shadow-md"
                  >
                    Message
                  </button>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setShowProfileViewsModal(false)}
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl text-xs transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-5 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Account Settings & Profile Picture</h3>
                <p className="text-[11px] text-slate-400">Update your photo and manage privacy preferences.</p>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center text-xs font-bold transition-all"
              >
                ✕
              </button>
            </div>
            <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
              <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar Preview" className="w-14 h-14 rounded-2xl object-cover border border-slate-700 shadow" />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center font-bold text-white text-lg">
                      {studentName[0]}
                    </div>
                  )}
                  <div>
                    <h4 className="text-xs font-bold text-white">Profile Photo</h4>
                    <p className="text-[10px] text-slate-400">Upload a new image for your profile.</p>
                  </div>
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarUpload}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current.click()}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all shadow-md shadow-indigo-600/20"
                >
                  Upload Photo
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80">
                  <div>
                    <h4 className="text-xs font-bold text-white">Public Profile Status</h4>
                    <p className="text-[10px] text-slate-400">Allow other students to find and view your academic profile.</p>
                  </div>
                  <button
                    onClick={() => setProfileSettings((prev) => ({ ...prev, isPublicAccount: !prev.isPublicAccount }))}
                    className={`w-11 h-6 rounded-full transition-colors relative p-1 ${profileSettings.isPublicAccount ? 'bg-indigo-600' : 'bg-slate-800'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${profileSettings.isPublicAccount ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
                <div className="flex items-center justify-between bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80">
                  <div>
                    <h4 className="text-xs font-bold text-white">Direct Message Access</h4>
                    <p className="text-[10px] text-slate-400">Control who can send you direct messages.</p>
                  </div>
                  <select
                    value={profileSettings.allowDirectMessages}
                    onChange={(e) => setProfileSettings((prev) => ({ ...prev, allowDirectMessages: e.target.value }))}
                    className="bg-slate-900 border border-slate-700 text-[11px] text-white rounded-xl px-2.5 py-1 font-bold focus:outline-none"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="followers">Hub Members</option>
                    <option value="none">Nobody</option>
                  </select>
                </div>
                <div className="bg-red-500/5 border border-red-500/20 rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white">Sign Out Session</h4>
                    <p className="text-[10px] text-slate-400">Log out of your LearnLite account.</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 font-bold px-4 py-2 rounded-xl text-xs transition-all shrink-0"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/25"
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}

      <CreatorModal
        isOpen={isPostingOpen}
        onClose={() => setIsPostingOpen(false)}
        authorName={studentName}
        authorAvatar={avatarPreview || studentName[0]}
        onSubmit={handleCreatePost}
      />

      {/* Mobile Bottom Navigation Bar */}
      <div className={`fixed left-1/2 bottom-3 z-50 w-[min(600px,calc(100%-1.5rem))] -translate-x-1/2 transition-all duration-300 ease-in-out ${
        activeTab === 'Inbox' && activeChatUser ? 'hidden' : (showMobileNav ? 'translate-y-0' : 'translate-y-full pointer-events-none')
      }`}>
        <nav className="flex h-[72px] w-full items-center justify-around rounded-full border border-slate-700/80 bg-slate-900/90 px-3 pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-black/40 backdrop-blur-xl">
          {[
            { label: 'Home Feed', icon: Home },
            { label: 'Explore Courses', icon: Compass },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveTab(item.label)}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'text-indigo-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon size={21} strokeWidth={isActive ? 2.4 : 1.8} />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsPostingOpen(true)}
            className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-slate-950 bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-500 text-white shadow-xl shadow-indigo-500/30 transition-transform active:scale-95"
            title="Create edutainment"
            aria-label="Create edutainment"
          >
            <Plus size={27} strokeWidth={2.5} />
          </button>

          {[
            { label: 'Inbox', icon: MessageCircle },
            { label: 'Wallet & Funds', icon: WalletCards },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveTab(item.label)}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'text-indigo-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon size={21} strokeWidth={isActive ? 2.4 : 1.8} />
              </button>
            );
          })}
        </nav>
      </div>

    </div>
  );
}