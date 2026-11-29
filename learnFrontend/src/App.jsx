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
import RoleSelectModal from './components/RoleSelectModal';
import InstructorUploadView from './components/InstructorUploadView';
import AdminReviewPanel from './components/AdminReviewPanel';
import InstructorDirectory from './components/InstructorDirectory';
import InstructorRoadmapBrowse from './components/InstructorRoadmapBrowse';
import InstructorGroupChat from './components/InstructorGroupChat';
import CoinPanel from './components/wallet/CoinPanel';
import CookieBanner from './components/common/CookieBanner';
import AdContainer from './components/ads/AdContainer';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import AdminLayout from './admin/components/AdminLayout';
import PublicShowcase from './pages/PublicShowcase';
import EliteBuilderGigs from './components/EliteBuilderGigs';
import EliteBuilderWallet from './components/EliteBuilderWallet';
import API from './api/axios';
import { getActiveCourses, getTierBadge, isProUser, MAX_ACTIVE_COURSES } from './utils/learning';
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
  , BriefcaseBusiness
} from 'lucide-react';

const TEN_MINUTES_MS = 10 * 60 * 1000;

const isAvatarUrl = (value) => (
  typeof value === 'string' &&
  /^(https?:\/\/|data:image\/|blob:)/i.test(value.trim())
);

const isUrlLikeText = (value) => (
  typeof value === 'string' &&
  /^(https?:\/\/|www\.|[\w-]+\.googleusercontent\.com\/)/i.test(value.trim())
);

const getSafeDisplayName = (value, fallback = 'LearnLite User') => {
  const name = typeof value === 'string' ? value.trim() : '';
  return name && !isUrlLikeText(name) ? name : fallback;
};

const getMessagePreview = (message) => {
  if (!message) return 'No messages yet';
  if (message.media) return '[Media attachment]';
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  return text && !isUrlLikeText(text) ? text : '[Image attachment]';
};

function SafeAvatar({ src, name, size = 'h-11 w-11', textSize = 'text-lg' }) {
  const [hasError, setHasError] = useState(false);
  const safeName = getSafeDisplayName(name);
  const fallbackText = src && !isAvatarUrl(src) && !isUrlLikeText(src)
    ? src
    : safeName.charAt(0).toUpperCase();

  if (isAvatarUrl(src) && !hasError) {
    return (
      <img
        src={src}
        alt={`${safeName} avatar`}
        onError={() => setHasError(true)}
        className={`${size} shrink-0 rounded-full border border-slate-600 object-cover`}
      />
    );
  }

  return (
    <div className={`flex ${size} shrink-0 items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/20 font-bold text-emerald-300 ${textSize}`}>
      {fallbackText}
    </div>
  );
}

function formatRelativeTime(dateInput) {
  const timestamp = new Date(dateInput).getTime();
  if (!Number.isFinite(timestamp)) return 'Today';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 60) return `${minutes || 1}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export default function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (!token || !savedUser) return null;
    try {
      return JSON.parse(savedUser);
    } catch (error) {
      console.error('Failed to parse user session', error);
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('Home Feed');
  const [inAdminView, setInAdminView] = useState(() => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));
  const [adminTab, setAdminTab] = useState('dashboard');
  const [showMobileNav, setShowMobileNav] = useState(true);
  const [showProfileViewsModal, setShowProfileViewsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isPostingOpen, setIsPostingOpen] = useState(false);
  const [creatorPosts, setCreatorPosts] = useState([]);
  const [profileFeedFilter, setProfileFeedFilter] = useState('all');
  const [isAnonymousPost, setIsAnonymousPost] = useState(false);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [activeCourse, setActiveCourse] = useState('');
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [walletSummary, setWalletSummary] = useState({ nairaBalance: 0, coinBalance: 0 });
  const [opayStatus, setOpayStatus] = useState('');

  useEffect(() => {
    if (!user?.isPro) return undefined;
    let active = true;
    fetch('/api/v1/wallet/coins', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (active && payload) setWalletSummary(payload.data || payload);
      })
      .catch((error) => console.warn('[Navbar wallet] Balance refresh failed:', error.message));
    return () => { active = false; };
  }, [user?.isPro]);

  const [avatarPreview, setAvatarPreview] = useState(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (!token || !savedUser) return null;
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
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [conversations, setConversations] = useState([]);

  const [messageInput, setMessageInput] = useState('');
  const [messageMedia, setMessageMedia] = useState(null);

  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [fieldPeers, setFieldPeers] = useState([]);
  const [newsUpdates, setNewsUpdates] = useState([]);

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

  const updateProStatus = (newIsPro) => {
    setUser((previousUser) => {
      const updatedUser = {
        ...previousUser,
        isPro: newIsPro,
        subscription: {
          ...previousUser?.subscription,
          isPro: newIsPro,
          tier: newIsPro ? 'pro' : 'free',
        },
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });

    /* Payment status is synchronized only from the verified server status endpoint. */
    /*
    try {
      const token = localStorage.getItem('token');
      await fetch('/api/v1/wallet/pro/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ isPro: newIsPro })
      });
    } catch (err) {
      console.warn('[Pro status sync] Backend sync warning:', err.message);
    }
    */
  };

  const handleActivatePro = async () => {
    setOpayStatus('Preparing your ₦2,000 NGN OPay checkout...');
    const payload = {
      userId: user.id,
      amount: 2000,
      currency: 'NGN',
      plan: 'PRO_MONTHLY',
      reference: `pro_${user.id}_${Date.now()}`,
    };

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/v1/payments/initialize-opay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `OPay checkout unavailable (${response.status})`);
      }

      if (data.cashierUrl) {
        setOpayStatus('Redirecting to OPay Checkout...');
        window.location.href = data.cashierUrl; // Redirects user to OPay Sandbox Checkout Page
        return;
      }

      if (data.checkoutUrl) {
        setOpayStatus('Redirecting to OPay Checkout...');
        window.location.href = data.checkoutUrl;
        return;
      }

      setOpayStatus('OPay cashier URL was not returned. Please try again.');
    } catch (error) {
      console.error('[Pro subscription] OPay initialization failed:', error);
      setOpayStatus(error.message || 'OPay checkout is unavailable. Check the backend payment configuration.');
    }
  };

  useEffect(() => {
    const isCallback = window.location.pathname.startsWith('/payment/callback');
    const searchParams = new URLSearchParams(window.location.search);
    const paymentStatus = searchParams.get('status');
    const reference = searchParams.get('reference');

    if (isCallback || (paymentStatus && reference)) {
      if (paymentStatus === 'SUCCESS') {
        const token = localStorage.getItem('token');
        fetch('/api/v1/wallet/pro/status', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((resData) => {
            if (resData?.isPro) {
              updateProStatus(true);
              setOpayStatus('Pro activated successfully! Welcome to the Classic Pro Dark Ambience.');
            }
          })
          .catch((err) => console.warn('[Payment callback] Status check failed:', err));
      }
      window.history.replaceState({}, document.title, '/');
    }
  }, []);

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
              field: u.fieldOfStudy || 'Student',
              role: u.role
            };
          }));
        }
      })
      .catch(() => {});
  }, [showNewChatModal, userSearchQuery]);

  useEffect(() => {
    if (!user?.id || !user?.fieldOfStudy) return undefined;
    const userCourses = getActiveCourses(user);
    const field = String(activeCourse && userCourses.includes(activeCourse) ? activeCourse : userCourses[0] || user.fieldOfStudy.split('/')[0]).trim();
    if (!field) return undefined;
    let active = true;
    fetch(`/api/explore/users/search?field=${encodeURIComponent(field)}&excludeId=${encodeURIComponent(user.id)}`)
      .then((response) => (response.ok ? response.json() : []))
      .then((users) => {
        if (!active || !Array.isArray(users)) return;
        const normalizedField = field.toLowerCase();
        setFieldPeers(users
          .filter((peer) => String(peer.fieldOfStudy || '').toLowerCase().includes(normalizedField))
          .map((peer) => ({
            id: peer.id,
            name: peer.fullName || 'LearnLite User',
            avatar: peer.avatarUrl || '',
            field: peer.fieldOfStudy || field,
            role: peer.role
          })));
      })
      .catch((error) => console.warn('[Peer directory] Failed to load peers:', error.message));
    return () => { active = false; };
  }, [user?.id, user?.fieldOfStudy, activeCourse]);

  useEffect(() => {
    const requestedField = activeCourse || String(user?.fieldOfStudy || '').split('/')[0].trim();
    if (!requestedField) return undefined;
    let active = true;
    fetch(`/api/posts?userId=${encodeURIComponent(user?.id || '')}&field=${encodeURIComponent(requestedField)}`)
      .then((response) => (response.ok ? response.json() : { posts: [] }))
      .then((payload) => {
        if (!active) return;
        const updates = (Array.isArray(payload?.posts) ? payload.posts : [])
          .filter((post) => post.isAiGenerated || post.author?.toLowerCase?.().includes('learnlite'))
          .slice(0, 3)
          .map((post) => ({
            id: post.id,
            title: post.title || post.headline || 'Industry update',
            summary: post.content || post.summary || '',
            time: post.createdAt ? formatRelativeTime(post.createdAt) : 'Today'
          }));
        setNewsUpdates(updates);
      })
      .catch((error) => console.warn('[News sidebar] Failed to load updates:', error.message));
    return () => { active = false; };
  }, [activeCourse, user?.fieldOfStudy, user?.id]);

  useEffect(() => {
    if (!user) return;
    // Seed the LearnLite AI direct message thread
    setConversations([{
      userId: 'learnlite-ai',
      name: 'LearnLite AI',
      avatar: 'L',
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
        // Clear all auth state and reload so the Login screen renders
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.clear();
        setUser(null);
        alert('You have been logged out due to 10 minutes of inactivity for security.');
        window.location.replace('/');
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
    if (userData.adminRole && userData.adminRole !== 'NONE') {
      setInAdminView(true);
      window.history.pushState({}, '', '/admin/dashboard');
    }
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

  const handleRoleComplete = (role) => {
    setUser((previousUser) => {
      const updatedUser = {
        ...previousUser,
        ...(typeof role === 'object' ? role : { role }),
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });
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
      setIsAiTyping(true);
      try {
        const cleanPrompt = text.replace(/@learnlite|@ai/gi, '').trim();

        // Pass recent conversation history to preserve conversational context
        const recentHistory = (activeConversation?.messages || [])
          .slice(-6)
          .map((m) => ({
            sender: m.sender === 'me' ? (user?.fullName || 'Student') : 'LearnLite AI',
            text: m.text || '',
          }));

        const res = await fetch('/api/chat/ai-tutor', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
          },
          body: JSON.stringify({
            prompt: cleanPrompt || text,
            userId: user?.id,
            history: recentHistory,
          })
        });

        const data = await res.json();

        if (res.ok && data.reply) {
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
        } else {
          // Honest status message from backend
          const errorMsg = data.message || data.error || 'LearnLite AI service is temporarily unavailable. Please try again.';
          const aiReply = {
            sender: 'LearnLite AI',
            text: `⚠️ ${errorMsg}`,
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
        const errorReply = {
          sender: 'LearnLite AI',
          text: '⚠️ Unable to connect to the LearnLite AI service. Please check your network connection.',
          media: null,
          time: 'Just now'
        };
        setConversations((currentConversations) =>
          currentConversations.map((chat) =>
            chat.userId === targetUserId
              ? { ...chat, messages: [...chat.messages, errorReply] }
              : chat
          )
        );
      } finally {
        setIsAiTyping(false);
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

  if (window.location.pathname === '/privacy') {
    return <Privacy />;
  }
  if (window.location.pathname === '/terms') {
    return <Terms />;
  }
  if (window.location.pathname === '/showcase') {
    return <PublicShowcase onBackToApp={() => { window.location.href = '/'; }} />;
  }

  // ── AUTH GATE ──────────────────────────────────────────────────────
  // If there's no user state OR no token in localStorage, render Login.
  // This prevents unauthenticated users from ever seeing the RoleSelectModal.
  const hasToken = Boolean(localStorage.getItem('token'));
  if (!user || !hasToken) {
    // If only one is missing but not the other, clean up both to stay consistent
    if (!hasToken && user) {
      localStorage.removeItem('user');
      setUser(null);
    }
    return (
      <>
        <Login onLoginSuccess={handleLoginSuccess} />
        <CookieBanner user={null} />
      </>
    );
  }

  // ── ADMIN PORTAL ROUTE ─────────────────────────────────────────────
  if (inAdminView || window.location.pathname.startsWith('/admin')) {
    if (user?.adminRole && user.adminRole !== 'NONE') {
      return (
        <AdminLayout
          activeTab={adminTab}
          setActiveTab={setAdminTab}
          onBackToApp={() => {
            setInAdminView(false);
            window.history.pushState({}, '', '/');
          }}
          currentUser={user}
          onPerspectiveSwitch={(switchedAdmin) => {
            setUser(prev => ({ ...prev, ...switchedAdmin }));
            localStorage.setItem('user', JSON.stringify({ ...user, ...switchedAdmin }));
          }}
        />
      );
    }
  }

  const needsRoleSelect = !user.role || user.role === 'STUDENT';
  if (needsRoleSelect) {
    return <RoleSelectModal onComplete={handleRoleComplete} />;
  }

  const needsOnboarding = !user.hasCompletedOnboarding && !user.fieldOfStudy;
  if (needsOnboarding) {
    return <Onboarding onComplete={handleOnboardingComplete} user={user} />;
  }
  if (window.location.pathname.startsWith('/mentor/')) {
    return <InstructorGroupChat />;
  }

  const studentName = user.fullName || user.name || 'Student';
  const rawFieldOfStudy = user.fieldOfStudy || 'Student Workspace';
  const userFieldsList = rawFieldOfStudy.split('/').map(f => f.trim()).filter(Boolean);
  const activeCourses = getActiveCourses(user);
  const selectedCourse = activeCourse && activeCourses.includes(activeCourse)
    ? activeCourse
    : activeCourses[0] || userFieldsList[0] || 'Cybersecurity';
  const isEliteBuilder = user.role === 'ELITE_BUILDER';
  const isPro = !isEliteBuilder && isProUser(user);
  const tierBadge = getTierBadge(user);
  const isolatedCreatorPosts = creatorPosts.filter((post) =>
    String(post.field || '').trim().toLowerCase() === selectedCourse.trim().toLowerCase()
  );

  const filteredFeedPosts = profileFeedFilter === 'all'
    ? feedPosts
    : feedPosts.filter(p => p.field?.toLowerCase().includes(profileFeedFilter.toLowerCase()) || p.author === studentName);

  const isInstructor = user.role === 'INSTRUCTOR';
  const navItems = isEliteBuilder
    ? [
      { label: 'Home Feed', icon: Home },
      { label: 'Instructor Gigs', icon: BriefcaseBusiness },
      { label: 'My Profile', icon: UserRound },
      { label: 'Notifications', icon: Bell },
    ]
    : isInstructor
    ? [
      { label: 'Home Feed', icon: Home },
      { label: 'Instructor Workspace', icon: FileText },
      { label: 'My Profile', icon: UserRound },
      { label: 'Notifications', icon: Bell },
    ]
    : [
      { label: 'Home Feed', icon: Home },
      { label: 'Explore Courses', icon: Compass },
      { label: 'Instructor Roadmaps', icon: BookOpen },
      { label: 'Instructors', icon: Shield },
      { label: 'Inbox', icon: MessageCircle },
      { label: 'Wallet & Funds', icon: WalletCards },
      { label: 'My Profile', icon: UserRound },
      { label: 'Notifications', icon: Bell },
    ];

  if (['ADMIN', 'CONTENT_ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
    navItems.push({ label: 'Moderate Roadmaps', icon: Shield });
  }

  const filteredDirectoryUsers = directoryUsers.filter(u =>
    (u.name || '').toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    (u.username || '').toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    (u.fieldOfStudy || u.field || '').toLowerCase().includes(userSearchQuery.toLowerCase())
  );

  return (
    <div className={`h-[100dvh] min-h-[100dvh] w-full bg-black text-slate-100 flex flex-col md:flex-row overflow-hidden selection:bg-slate-600 selection:text-white relative ${isPro ? 'pro-theme' : ''}`}>
      <CookieBanner user={user} />

      {/* Mobile Sticky Header Bar */}
      <header className={`md:hidden fixed inset-x-0 top-0 z-50 ${isPro ? 'h-20' : 'h-16'} border-b border-slate-800 bg-[#0B0F17]/95 backdrop-blur-xl ${activeTab === 'Inbox' && activeChatUser ? 'hidden' : 'flex'}`}>
        <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Logo showText={false} className="h-10 w-10 shrink-0" />
            <div className="min-w-0 leading-none">
              <span className="block truncate text-[16px] font-black tracking-tight text-white">LearnLite</span>
              <span className="mt-1.5 inline-flex rounded-full border border-slate-700/80 bg-transparent px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Student Hub
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-300">
            {user?.adminRole && user.adminRole !== 'NONE' && (
              <button
                type="button"
                onClick={() => {
                  setInAdminView(true);
                  window.history.pushState({}, '', '/admin/dashboard');
                }}
                className="flex h-9 items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/60 px-2.5 text-[10px] font-mono font-bold text-emerald-300"
                title="Governance Portal"
              >
                <Shield size={14} className="text-emerald-400" />
                Admin
              </button>
            )}
            {isEliteBuilder ? (
            <button
              type="button"
              onClick={() => setShowWalletModal(true)}
              className="flex h-9 items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-[10px] font-black text-emerald-300"
              title="Open wallet"
            >
              ₦ Wallet
            </button>
            ) : !isPro && (
            <button
              type="button"
              onClick={() => setShowPremiumModal(true)}
              className="flex h-9 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500 px-3 text-[10px] font-black text-slate-950 transition hover:bg-amber-400"
              title="Upgrade to Pro"
            >
              Go Pro
            </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('My Profile')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-transparent active:bg-slate-700"
              title="My Profile"
              aria-label="My Profile"
            >
              <UserRound size={19} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('Notifications')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-transparent active:bg-slate-700"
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
      <aside className="w-72 hidden md:flex flex-col justify-between p-5 border-r border-slate-800 h-full shrink-0 overflow-y-auto bg-black">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <Logo showText={false} className="h-10 w-10 shrink-0" />
            <div>
              <span className="text-xl font-black tracking-tight text-white block leading-none">LearnLite</span>
              <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">Edutainment Hub</span>
            </div>
          </div>
          {user?.adminRole && user.adminRole !== 'NONE' && (
            <button
              type="button"
              onClick={() => {
                setInAdminView(true);
                window.history.pushState({}, '', '/admin/dashboard');
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-xs font-mono font-medium text-emerald-300 bg-emerald-950/40 border border-emerald-800/80 hover:bg-emerald-900/40 transition mb-3"
            >
              <span className="flex items-center gap-2">
                <Shield size={16} className="text-emerald-400" />
                <span>Governance Portal</span>
              </span>
              <span className="text-[10px] bg-emerald-900/80 px-1.5 py-0.5 rounded text-emerald-200">
                {user.adminRole}
              </span>
            </button>
          )}
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.label;
              const Icon = item.icon;
              if (item.label === 'Wallet & Funds') {
                return (
                  <button
                    key={item.label}
                    onClick={() => ((isPro || isEliteBuilder) ? setShowWalletModal(true) : setShowPremiumModal(true))}
                    className={`w-full flex items-center justify-between gap-3.5 border-b border-slate-800/60 px-3 py-3 font-bold text-sm transition-all ${
                      (isPro || isEliteBuilder) ? 'text-emerald-300' : 'text-cyan-200'
                    }`}
                  >
                    <span className="flex items-center gap-3.5">
                      {(isPro || isEliteBuilder) ? <WalletCards size={19} /> : <Zap size={19} />}
                      <span>{(isPro || isEliteBuilder) ? '₦ Wallet' : 'Go Pro'}</span>
                    </span>
                    {(isPro || isEliteBuilder) && (
                      <span className="flex items-center gap-1 text-[10px]">
                        ₦{Number(walletSummary.nairaBalance ?? user.wallet?.balance ?? 0).toLocaleString()}
                        <span className="text-yellow-300">{Number(walletSummary.coinBalance || 0)} 🪙</span>
                      </span>
                    )}
                  </button>
                );
              }
              return (
                <button
                  key={item.label}
                  onClick={() => setActiveTab(item.label)}
                  className={`w-full flex items-center gap-3.5 border-b border-slate-800/60 px-3 py-3 font-bold text-sm transition-all ${
                  isActive ? 'border-l-2 border-slate-400 text-white' : 'text-slate-400 hover:text-white hover:bg-transparent'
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
            className="w-full flex items-center justify-center gap-2 border border-red-500/30 px-4 py-2.5 font-bold text-xs text-red-400 transition-all hover:bg-red-500/10"
          >
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Center Main Content Area */}
      <main className={`flex-1 h-full min-h-0 min-w-0 overflow-hidden bg-black ${
        activeTab === 'Inbox' && activeChatUser
          ? 'pt-0 pb-6 md:pt-6 md:pb-6'
          : `overflow-y-auto overscroll-contain ${isPro ? 'pt-20' : 'pt-16'} pb-[calc(7rem+env(safe-area-inset-bottom))] sm:pt-20 sm:pb-28 md:pb-28 md:border-r md:pt-6 border-slate-800 bg-black`
      }`}>
        <div className="w-full h-full min-h-0 max-w-3xl mx-auto flex flex-col border-x border-slate-800">
          {activeTab === 'Home Feed' && (
            <div>
              <div className="border-b border-slate-800 bg-black px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
                    <h1 className="truncate text-[15px] font-black text-white sm:text-lg">{selectedCourse}</h1>
                    <span className="hidden rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300 sm:inline-flex">Active</span>
                  </div>
                  <label className="flex shrink-0 items-center gap-2 text-[10px] font-semibold text-slate-400">
                    <span className="sr-only">Active course</span>
                    <select
                      value={selectedCourse}
                      onChange={(event) => setActiveCourse(event.target.value)}
                      className="max-w-[145px] rounded-lg border border-slate-700 bg-transparent px-2.5 py-1.5 text-[11px] font-bold text-white outline-none transition focus:border-slate-500"
                    >
                      {activeCourses.slice(0, MAX_ACTIVE_COURSES).map((course) => (
                        <option key={course} value={course}>{course}</option>
                      ))}
                    </select>
                    <span className="hidden whitespace-nowrap text-[10px] text-slate-500 sm:inline">{activeCourses.length}/{MAX_ACTIVE_COURSES}</span>
                  </label>
                </div>
                <div className="mt-2 flex gap-5 text-xs font-semibold text-slate-500">
                  <button type="button" className="border-b-2 border-slate-400 pb-1 text-white">For You</button>
                  <button type="button" className="pb-1 hover:text-white">Following</button>
                </div>
              </div>
              <PulseFeed
                userId={user.id}
                userField={selectedCourse}
                additionalPosts={isolatedCreatorPosts}
                isPro={isPro}
                userName={studentName}
                userAvatar={avatarPreview}
                user={user}
              />
            </div>
          )}

          {/* AI Roadmap & Custom Curriculum Explorer */}
          {activeTab === 'Explore Courses' && !isInstructor && (
            <RoadmapExplore isPro={isPro} userCourses={activeCourses} />
          )}

          {activeTab === 'Instructor Workspace' && isInstructor && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-black text-white">Instructor Workspace</h1>
                <p className="mt-1 text-sm text-slate-400">Publish human-crafted roadmaps and manage your instructor account.</p>
              </div>
              <InstructorUploadView />
            </div>
          )}

          {activeTab === 'Instructor Roadmaps' && !isInstructor && !isEliteBuilder && <InstructorRoadmapBrowse />}
          {activeTab === 'Instructor Gigs' && isEliteBuilder && (
            <EliteBuilderGigs
              user={user}
              onRenew={async () => {
                const response = await API.post('/v1/elite-builder/subscription/checkout');
                if (response.data?.checkoutUrl) window.location.assign(response.data.checkoutUrl);
                else if (response.data?.user) handleRoleComplete(response.data.user);
              }}
            />
          )}

          {activeTab === 'Instructors' && !isInstructor && <InstructorDirectory />}

          {activeTab === 'Upload Roadmap' && user.role === 'INSTRUCTOR' && <InstructorUploadView />}

          {activeTab === 'Moderate Roadmaps' && ['ADMIN', 'CONTENT_ADMIN', 'SUPER_ADMIN'].includes(user.role) && <AdminReviewPanel />}

          {activeTab === 'Mentor Group' && <InstructorGroupChat />}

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
                  className="bg-transparent hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-xs font-bold transition-all"
                >
                  Back to Feed
                </button>
              </div>
              <p className="border-b border-slate-800/70 py-4 text-xs text-slate-500">
                No new notifications.
              </p>
            </div>
          )}

          {/* Chat Tab */}
          {activeTab === 'Inbox' && (
            <div className={`grid min-h-0 grid-cols-1 md:grid-cols-3 bg-[#0b141a] border border-slate-800 rounded-3xl overflow-hidden  animate-in fade-in duration-200 w-full ${
              activeChatUser
                ? 'fixed inset-0 z-[60] m-auto h-[100dvh] max-h-[100dvh] bg-transparent p-2 backdrop-blur-md sm:p-6 md:h-[min(680px,calc(100dvh-3rem))] md:max-w-5xl'
                : 'h-[calc(100dvh-152px)] md:h-[78vh]'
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
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all  flex items-center gap-1"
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
                          <SafeAvatar src={chat.avatar} name={chat.name} />
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-baseline">
                              <h4 className="block max-w-[180px] truncate text-xs font-bold text-white">{getSafeDisplayName(chat.name)}</h4>
                              <span className="text-[10px] text-slate-400">{lastMsg?.time || ''}</span>
                            </div>
                            <p className="mt-0.5 block max-w-[180px] truncate overflow-hidden text-ellipsis whitespace-nowrap text-[11px] text-slate-400">
                              {getMessagePreview(lastMsg)}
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
                activeChatUser ? 'flex col-span-1 min-w-0' : 'hidden md:flex'
              }`}>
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
                      <SafeAvatar src={activeConversation.avatar} name={activeConversation.name} size="h-10 w-10" textSize="text-base" />
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="truncate text-[13px] font-bold text-white">{getSafeDisplayName(activeConversation.name)}</div>
                        <div className="truncate text-[10px] font-medium text-emerald-400">{activeConversation.field || 'Active now'}</div>
                      </div>
                    </div>

                    <div className="hidden md:flex min-w-0 h-[68px] shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-[#202c33] px-4 py-3 relative z-10">
                      <div className="flex min-w-0 items-center gap-3">
                        <SafeAvatar src={activeConversation.avatar} name={activeConversation.name} size="h-10 w-10" textSize="text-sm" />
                        <div className="min-w-0 leading-tight">
                          <h4 className="truncate text-sm font-bold text-white">{getSafeDisplayName(activeConversation.name)}</h4>
                          <span className="mt-1 block truncate text-[10px] font-medium text-emerald-400">
                            {activeConversation.role === 'INSTRUCTOR' ? 'Big Boy · Instructor' : activeConversation.role === 'LEARNER' ? 'Junior Boy · Learner' : activeConversation.field || 'Active now'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMessageInput('');
                          setMessageMedia(null);
                          setActiveChatUser(null);
                        }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 transition hover:bg-slate-700 hover:text-white"
                        title="Close chat"
                        aria-label="Close chat"
                      >
                        <X size={18} />
                      </button>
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
                              {msg.text && (
                                <div className="leading-relaxed whitespace-pre-wrap break-words space-y-1">
                                  {msg.text.split('\n').map((line, lIdx) => {
                                    // Parse inline **bold** markers cleanly
                                    const parts = line.split(/(\*\*[^*]+\*\*)/g);
                                    return (
                                      <p key={lIdx} className="min-h-[1em]">
                                        {parts.map((part, pIdx) => {
                                          if (part.startsWith('**') && part.endsWith('**')) {
                                            return <strong key={pIdx} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
                                          }
                                          return <span key={pIdx}>{part}</span>;
                                        })}
                                      </p>
                                    );
                                  })}
                                </div>
                              )}
                              <div className={`flex items-center justify-end gap-1 mt-1 text-[9px] ${isMe ? 'text-emerald-200' : 'text-slate-400'}`}>
                                <span>{msg.time}</span>
                                {isMe && <span className="text-cyan-400 font-bold">✓✓</span>}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {isAiTyping && (activeConversation.userId === 'learnlite-ai') && (
                        <div className="flex w-full justify-start">
                          <div className="bg-[#202c33] text-slate-400 px-3.5 py-2 rounded-xl text-xs rounded-tl-none flex items-center gap-2">
                            <span className="flex gap-1">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce"></span>
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                            </span>
                            <span className="text-[11px] font-mono text-emerald-400">LearnLite AI is thinking...</span>
                          </div>
                        </div>
                      )}
                      <div ref={messageEndRef} aria-hidden="true" />
                    </div>

                    <form onSubmit={handleSendMessage} onClick={(e) => e.stopPropagation()} className="relative z-50 w-full shrink-0 flex-none border-t border-slate-800 bg-[#202c33] px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
                      {messageMedia && (
                        <div className="mb-2 relative inline-block bg-[#202c33] p-2 rounded-xl border border-slate-700 max-w-[150px]">
                          {messageMedia.type === 'image' ? (
                            <img src={messageMedia.url} alt="Attachment preview" className="h-20 w-auto rounded-lg object-cover" />
                          ) : (
                            <div className="h-20 w-20 bg-transparent rounded-lg flex items-center justify-center text-xs text-emerald-400 font-bold">VIDEO</div>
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
                  className="bg-transparent hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-xs font-bold transition-all"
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
              <div className="border-t border-slate-800 pt-6">
                <h3 className="mb-4 text-lg font-bold text-white">Coins & Rewards</h3>
                <CoinPanel />
              </div>
            </div>
          )}

          {/* My Profile Tab */}
          {activeTab === 'My Profile' && (
            <div className="space-y-6 animate-in fade-in duration-200 py-2 relative">
              <div className="bg-transparent border border-slate-800 rounded-3xl p-6 sm:p-8  relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-slate-500/5 rounded-full blur-3xl pointer-events-none" />
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Student Profile</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowProfileViewsModal(true)}
                      className="flex items-center gap-1.5 bg-transparent hover:bg-slate-700 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold transition-all "
                      title="Profile Views"
                    >
                      <span>Views</span>
                      <span className="text-[11px]">4</span>
                    </button>
                    <button
                      onClick={() => setShowSettingsModal(true)}
                      className="w-9 h-9 rounded-xl bg-transparent hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center text-sm transition-all "
                      title="Settings & PFP"
                    >
                      <Settings size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
                  <div className="flex items-center gap-5">
                    <div className="relative shrink-0">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="Profile Avatar" className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover  border-2 border-slate-700" />
                      ) : (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-transparent flex items-center justify-center text-3xl font-black text-white ">
                          {studentName[0]}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 overflow-hidden">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">{studentName}</h2>
                        <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold ${tierBadge.className}`}>
                          <span aria-hidden="true">{tierBadge.shape}</span>
                          {tierBadge.label}
                        </span>
                        {isPro && <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-300">PRO</span>}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-400 font-medium">Building modern applications and securing digital ecosystems</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {userFieldsList.map((field, idx) => (
                          <span key={idx} className="text-[11px] font-bold bg-slate-500/20 text-slate-400 border border-slate-500/30 px-2.5 py-0.5 rounded-full">
                            {field}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 mt-6 pt-6 border-t border-slate-800 text-center">
                  <div className="bg-transparent p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Streak</span>
                    <span className="text-xs font-bold text-amber-400">3 Days</span>
                  </div>
                  <div className="bg-transparent p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Status</span>
                    <span className="text-xs font-bold text-emerald-400">Active</span>
                  </div>
                  <div className="bg-transparent p-2.5 rounded-2xl border border-slate-800/60">
                    <span className="text-[10px] text-slate-400 block">Fields</span>
                    <span className="text-xs font-bold text-white">{userFieldsList.length} Active</span>
                  </div>
                </div>
              </div>

              {/* Share to Associated Feeds */}
              <div className="bg-transparent border border-slate-800 rounded-3xl p-5  space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Share to Associated Feeds</h3>
                  <button
                    type="button"
                    onClick={() => setIsAnonymousPost(!isAnonymousPost)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all border ${
                      isAnonymousPost
                        ? 'bg-slate-700 text-slate-100 border-slate-500 '
                        : 'bg-transparent text-slate-400 border-slate-700/80 hover:text-white'
                    }`}
                    title={isAnonymousPost ? 'Posting anonymously (Click to disable)' : 'Post anonymously'}
                  >
                    {isAnonymousPost ? <EyeOff size={14} className="text-slate-200" /> : <Eye size={14} />}
                    <span>{isAnonymousPost ? 'Anonymous Mode On' : 'Go Anonymous'}</span>
                  </button>
                </div>
                <form onSubmit={handleCreateProfilePost} className="space-y-3">
                  <textarea
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    placeholder={isAnonymousPost ? 'Share your thoughts anonymously...' : `What's on your mind regarding ${userFieldsList.join(', ')}?`}
                    className="w-full bg-transparent border border-slate-800 rounded-2xl p-3.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-slate-500 resize-none h-20"
                  />
                  {newPostMedia && (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-transparent max-h-48 flex items-center justify-center p-2">
                      {newPostMedia.type === 'image' ? (
                        <img src={newPostMedia.url} alt="Upload preview" className="max-h-40 rounded-xl object-contain" />
                      ) : (
                        <video src={newPostMedia.url} controls className="max-h-40 rounded-xl" />
                      )}
                      <button
                        type="button"
                        onClick={() => setNewPostMedia(null)}
                        className="absolute top-3 right-3 bg-transparent hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-xs transition-all"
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
                        className="flex items-center gap-2 bg-transparent hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border border-slate-700"
                      >
                        <span>Add Photo / Video</span>
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={!newPostContent.trim() && !newPostMedia}
                      className="bg-slate-600 hover:bg-slate-500 disabled:opacity-50 text-white px-5 py-2 rounded-xl text-xs font-bold transition-all "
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
                    <div className="flex flex-wrap gap-1.5 bg-transparent p-1 rounded-xl border border-slate-800">
                      <button
                        onClick={() => setProfileFeedFilter('all')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${profileFeedFilter === 'all' ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-white'}`}
                      >
                        All Fields
                      </button>
                      {userFieldsList.map((field, idx) => (
                        <button
                          key={idx}
                          onClick={() => setProfileFeedFilter(field)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all truncate max-w-[120px] ${profileFeedFilter === field ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                          {field}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {filteredFeedPosts.length === 0 ? (
                    <div className="text-center py-12 bg-transparent rounded-3xl border border-slate-800">
                      <p className="text-slate-400 text-xs">No posts found for this field yet.</p>
                    </div>
                  ) : (
                    filteredFeedPosts.map((post) => (
                      <div key={post.id} className="bg-transparent border border-slate-800 rounded-3xl p-5 space-y-3 ">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-xs ${post.isAnonymous ? 'bg-slate-700' : 'bg-slate-600'}`}>
                              {post.isAnonymous ? '?' : post.author[0]}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                                <span>{post.author}</span>
                                {post.author !== studentName && !post.isAnonymous && (
                                  <button
                                    onClick={() => openChatWith(post.author)}
                                    className="text-[10px] text-slate-400 hover:underline bg-slate-500/10 px-2 py-0.5 rounded border border-slate-500/20"
                                  >
                                    Message
                                  </button>
                                )}
                              </h4>
                              <span className="text-[10px] text-slate-400">
                                {post.timestamp} <span className="text-slate-400 font-semibold">({post.field})</span>
                              </span>
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{post.content}</p>
                        {post.media && (
                          <div className="rounded-2xl overflow-hidden border border-slate-800 bg-transparent flex items-center justify-center">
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
                            className="flex items-center gap-1.5 hover:text-slate-400 transition-colors"
                          >
                            <MessageCircle size={14} aria-hidden="true" /> <span>{post.comments.length} Comments</span>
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
                                className="flex-1 bg-transparent border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-slate-500"
                              />
                              <button
                                type="submit"
                                className="bg-slate-600 hover:bg-slate-500 text-white font-bold px-3 py-2 rounded-xl text-xs transition-all"
                              >
                                Post
                              </button>
                            </form>
                            <div className="space-y-2">
                              {post.comments.map((comm) => (
                                <div key={comm.id} className="bg-transparent p-2.5 rounded-xl border border-slate-800/50 text-xs">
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
      <aside className="w-80 hidden lg:flex flex-col gap-0 border-l border-slate-800 bg-black h-full shrink-0 overflow-y-auto">
        <div className="border-b border-slate-800 p-4">
          <label className="flex items-center gap-2 border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs text-slate-500">
            <Compass size={14} />
            <span className="sr-only">Search LearnLite</span>
            <input type="search" placeholder="Search LearnLite" className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-600" />
          </label>
        </div>
        <div
          onClick={() => setActiveTab('My Profile')}
          className="flex cursor-pointer items-center justify-between border-b border-slate-800 p-4 transition-all group hover:bg-transparent"
        >
          <div className="flex items-center gap-3">
            {avatarPreview ? (
              <img src={avatarPreview} alt="Avatar" className="w-10 h-10 rounded-full object-cover shadow border border-slate-700" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center font-bold text-white text-sm shadow">
                {studentName[0]}
              </div>
            )}
            <div className="truncate max-w-[120px]">
              <h4 className="text-sm font-bold text-white truncate leading-tight group-hover:text-slate-400 transition-colors">{studentName}</h4>
              <p className="text-[11px] text-slate-400">{user.fieldOfStudy || selectedCourse}</p>
            </div>
          </div>
          <span className="text-lg text-slate-500">•••</span>
        </div>

        <div className="space-y-4 border-b border-slate-800 p-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-300">Today's News</span>
            <span className="text-[10px] text-slate-600">{selectedCourse}</span>
          </div>
          <div className="space-y-3">
            {newsUpdates.map((news) => (
              <article key={news.id} className="border-b border-slate-800/70 pb-3 last:border-0 last:pb-0">
                <h5 className="line-clamp-2 text-xs font-bold leading-snug text-white">{news.title}</h5>
                <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-500">{news.summary}</p>
                <span className="mt-1 block text-[9px] text-slate-400">{news.time} · @learnlite</span>
              </article>
            ))}
            {!newsUpdates.length && <p className="text-[11px] leading-relaxed text-slate-500">No verified updates are available yet.</p>}
          </div>
        </div>

        <div className="space-y-3 border-b border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fellow Users in Your Field</span>
            <span className="text-[10px] text-slate-500">{fieldPeers.length}</span>
          </div>
          <div className="space-y-2">
            {fieldPeers.length === 0 ? (
              <p className="py-2 text-[11px] leading-relaxed text-slate-500">No peers are active in {selectedCourse} yet.</p>
            ) : fieldPeers.slice(0, 6).map((peer) => (
              <div key={peer.id} className="flex items-center gap-2.5 rounded-xl border border-slate-800/70 bg-transparent p-2">
                {peer.avatar ? (
                  <img src={peer.avatar} alt="" className="h-8 w-8 rounded-full object-cover border border-slate-700" />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
                    {peer.name[0]}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{peer.name}</p>
                  <p className="truncate text-[10px] text-slate-500">{peer.role === 'INSTRUCTOR' ? 'Big Boy · Instructor' : 'Junior Boy · Learner'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectDirectoryUser(peer)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-500/30 bg-slate-500/10 text-slate-300 transition hover:bg-slate-500 hover:text-white"
                  title={`Message ${peer.name}`}
                  aria-label={`Message ${peer.name}`}
                >
                  <MessageCircle size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="border-b border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Suggested Spaces</span>
            <span className="text-[10px] text-slate-400">See all</span>
          </div>
          <div className="mt-3 space-y-3">
            <p className="text-[11px] leading-relaxed text-slate-500">Verified spaces will appear here when available.</p>
          </div>
        </div>

        <div className="border-b border-slate-800 px-4">
          <AdContainer type="sidebar" user={user} />
        </div>

        <div className="mt-auto border-t border-slate-800 p-4">
          {isPro ? (
            <button type="button" onClick={() => setShowWalletModal(true)} className="w-full border border-emerald-500/30 px-3 py-2 text-left text-xs text-emerald-300">
              Pro member · Wallet & Coins
            </button>
          ) : (
            <button type="button" onClick={() => setShowPremiumModal(true)} className="w-full border border-slate-500/40 px-3 py-2 text-left text-xs font-bold text-slate-300">
              Upgrade to Pro →
            </button>
          )}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-transparent border border-slate-800 rounded-3xl w-full max-w-md p-6  space-y-5 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Recent Profile Views</h3>
                <p className="text-[11px] text-slate-400">Students who checked out your profile recently.</p>
              </div>
              <button
                onClick={() => setShowProfileViewsModal(false)}
                className="w-8 h-8 rounded-full bg-transparent hover:bg-slate-700 text-slate-300 flex items-center justify-center text-xs font-bold transition-all"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {recentVisitors.map((visitor, idx) => (
                <div key={idx} className="flex items-center justify-between bg-transparent p-3 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-transparent flex items-center justify-center text-lg border border-slate-700 text-white">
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
                    className="text-[11px] font-bold bg-slate-600 hover:bg-slate-500 text-white px-3 py-1.5 rounded-xl transition-all "
                  >
                    Message
                  </button>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setShowProfileViewsModal(false)}
                className="w-full bg-transparent hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl text-xs transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-transparent backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-transparent border border-slate-800 rounded-3xl w-full max-w-lg p-6  space-y-5 relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white">Account Settings & Profile Picture</h3>
                <p className="text-[11px] text-slate-400">Update your photo and manage privacy preferences.</p>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="w-8 h-8 rounded-full bg-transparent hover:bg-slate-700 text-slate-300 flex items-center justify-center text-xs font-bold transition-all"
              >
                ✕
              </button>
            </div>
            <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
              <div className="bg-transparent p-4 rounded-2xl border border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar Preview" className="w-14 h-14 rounded-2xl object-cover border border-slate-700 shadow" />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-slate-600 flex items-center justify-center font-bold text-white text-lg">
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
                  className="bg-slate-600 hover:bg-slate-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all "
                >
                  Upload Photo
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between bg-transparent p-3.5 rounded-2xl border border-slate-800/80">
                  <div>
                    <h4 className="text-xs font-bold text-white">Public Profile Status</h4>
                    <p className="text-[10px] text-slate-400">Allow other students to find and view your academic profile.</p>
                  </div>
                  <button
                    onClick={() => setProfileSettings((prev) => ({ ...prev, isPublicAccount: !prev.isPublicAccount }))}
                    className={`w-11 h-6 rounded-full transition-colors relative p-1 ${profileSettings.isPublicAccount ? 'bg-slate-600' : 'bg-transparent'}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${profileSettings.isPublicAccount ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
                <div className="flex items-center justify-between bg-transparent p-3.5 rounded-2xl border border-slate-800/80">
                  <div>
                    <h4 className="text-xs font-bold text-white">Direct Message Access</h4>
                    <p className="text-[10px] text-slate-400">Control who can send you direct messages.</p>
                  </div>
                  <select
                    value={profileSettings.allowDirectMessages}
                    onChange={(e) => setProfileSettings((prev) => ({ ...prev, allowDirectMessages: e.target.value }))}
                    className="bg-transparent border border-slate-700 text-[11px] text-white rounded-xl px-2.5 py-1 font-bold focus:outline-none"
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
                className="w-full bg-slate-600 hover:bg-slate-500 text-white font-bold py-2.5 rounded-xl text-xs transition-all "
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
        <nav className="flex h-[72px] w-full items-center justify-around rounded-full border border-slate-700/80 bg-transparent px-3 pb-[env(safe-area-inset-bottom)]  backdrop-blur-xl">
          {(isInstructor
            ? [
              { label: 'Home Feed', icon: Home },
              { label: 'Instructor Workspace', icon: FileText },
            ]
            : [
              { label: 'Home Feed', icon: Home },
              { label: 'Explore Courses', icon: Compass },
            ]).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveTab(item.label)}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'text-slate-400' : 'text-slate-400 hover:bg-transparent hover:text-slate-200'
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
            className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-slate-950 bg-transparent text-white  transition-transform active:scale-95"
            title="Create edutainment"
            aria-label="Create edutainment"
          >
            <Plus size={27} strokeWidth={2.5} />
          </button>

          {[
            { label: 'Inbox', icon: MessageCircle },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.label;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveTab(item.label)}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'text-slate-400' : 'text-slate-400 hover:bg-transparent hover:text-slate-200'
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
            onClick={() => (isPro ? setShowWalletModal(true) : setShowPremiumModal(true))}
            className={isPro
              ? 'flex h-11 min-w-11 items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2 text-[10px] font-black text-emerald-300 transition hover:bg-emerald-500/20'
              : 'flex h-11 min-w-11 items-center justify-center rounded-xl bg-amber-500 px-2 text-[10px] font-black text-slate-950  transition hover:bg-amber-400'}
            title={isPro ? 'Open wallet and coin balances' : 'Upgrade to Pro'}
            aria-label={isPro ? 'Open wallet and coin balances' : 'Upgrade to Pro'}
          >
            {isPro ? (
              <WalletCards size={21} strokeWidth={1.8} />
            ) : '⚡ Go Pro'}
          </button>
        </nav>
      </div>

      {showPremiumModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-transparent p-4 backdrop-blur-sm">
          <div className={`w-full max-w-md rounded-3xl border p-6  ${isPro ? 'border-cyan-500/20 bg-[#090D16]' : 'border-slate-500/30 bg-transparent'}`}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${isPro ? 'text-cyan-300' : 'text-slate-300'}`}>
                  {isPro ? 'Premium membership' : 'LearnLite Pro'}
                </p>
                <h2 className="mt-1 text-2xl font-black text-white">{isPro ? 'Premium 👑' : 'Upgrade to Pro ⚡'}</h2>
                <p className="mt-1 text-sm text-slate-400">₦2,000/month</p>
              </div>
              <button type="button" onClick={() => setShowPremiumModal(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-slate-300 hover:bg-slate-700" aria-label="Close premium modal">✕</button>
            </div>

            <div className="mt-5 grid gap-2">
              {[
                ['♛', 'Royalty Pool contribution badge'],
                ['◐', 'Classic Pro Dark Ambience theme'],
                ['▣', 'Pro roadmap slide downloads'],
                ['✦', 'Custom AI course feeds'],
              ].map(([icon, benefit]) => (
                <div key={benefit} className={`flex items-center gap-3 rounded-xl border p-3 text-xs font-semibold ${isPro ? 'border-emerald-500/20 bg-transparent text-emerald-100' : 'border-slate-700 bg-transparent text-slate-200'}`}>
                  <span className="text-base text-cyan-300" aria-hidden="true">{icon}</span>
                  {benefit}
                </div>
              ))}
            </div>

            {opayStatus && <p className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">{opayStatus}</p>}

            {!isPro && (
              <button type="button" onClick={handleActivatePro} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-slate-950  transition hover:bg-emerald-400">
                <Zap size={16} /> Activate Pro via OPay
              </button>
            )}
          </div>
        </div>
      )}

      {showWalletModal && (isPro || isEliteBuilder) && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-transparent p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-3xl border border-emerald-500/20 bg-[#090D16] p-5  sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">{isEliteBuilder ? 'Builder wallet' : 'Pro wallet'}</p>
                <h2 className="mt-1 text-2xl font-black text-white">{isEliteBuilder ? '₦ Wallet & Escrow' : 'Wallet & Coins'}</h2>
              </div>
              <button type="button" onClick={() => setShowWalletModal(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-slate-300 hover:bg-slate-700" aria-label="Close wallet">✕</button>
            </div>
            {isEliteBuilder ? <EliteBuilderWallet /> : <Wallet userId={user.id} />}
          </div>
        </div>
      )}

    </div>
  );
}