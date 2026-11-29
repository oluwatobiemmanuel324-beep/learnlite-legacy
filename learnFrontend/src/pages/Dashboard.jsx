import React, { useState, useEffect } from 'react';
import PulseFeed from '../components/PulseFeed';
import AnonymousConfessionModal from './AnonymousConfessionModal'; // Make sure the path matches where you placed the file
import { Home, Compass, BookOpen, Users, Bell, UserX } from 'lucide-react';

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [showNav, setShowNav] = useState(true);
  const [isAnonModalOpen, setIsAnonModalOpen] = useState(false); // State for the anonymity modal

  useEffect(() => {
    // Load logged-in user details from local storage
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  // Handle auto-hiding mobile navigation on scroll / inactivity
  useEffect(() => {
    let timer;
    const handleTouchOrScroll = () => {
      setShowNav(true);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setShowNav(false);
      }, 3000); // Hides 3 seconds after activity stops
    };

    window.addEventListener('scroll', handleTouchOrScroll);
    window.addEventListener('touchstart', handleTouchOrScroll);

    return () => {
      window.removeEventListener('scroll', handleTouchOrScroll);
      window.removeEventListener('touchstart', handleTouchOrScroll);
      clearTimeout(timer);
    };
  }, []);

  const navItems = [
    { id: 'home', label: 'Pulse Feed', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'spaces', label: 'Study Spaces', icon: BookOpen },
    { id: 'peer', label: 'Peer Hub', icon: Users },
    { id: 'notifications', label: 'Alerts', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-[#0B0F17] text-gray-100 flex flex-col selection:bg-slate-500 selection:text-white">

      {/* Top Header Bar (Sticky across all viewports) */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-800/80 bg-[#0B0F17]/95 px-4 py-4 backdrop-blur-md md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 font-bold text-white">
            L
          </div>
          <span className="font-bold text-xl tracking-wide text-white">LearnLite</span>
        </div>

        <div className="flex items-center gap-3 md:gap-4">
          {/* Streak Indicator */}
          <div className="flex items-center gap-1.5 bg-transparent px-3 py-1.5 rounded-full border border-gray-700 text-xs font-semibold text-amber-400">
            <span className="hidden sm:inline">Activity</span>
          </div>

          {/* 🛡️ ANONYMITY SAFE-SPACE TRIGGER BUTTON */}
          <button
            type="button"
            onClick={() => setIsAnonModalOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-transparent border border-slate-500/40 text-slate-300 hover:bg-transparent hover:text-white transition-all "
            title="Open Anonymous Safe Space Confessions"
          >
            <UserX size={18} />
          </button>

          {/* User Profile Pill */}
          <div className="flex items-center gap-3 bg-transparent px-3.5 py-1.5 rounded-full border border-gray-700">
            {user?.picture ? (
              <img src={user.picture} alt="Avatar" className="w-6 h-6 rounded-full" />
            ) : (
              <div className="w-6 h-6 rounded-full bg-slate-500 flex items-center justify-center text-xs font-bold text-white">
                {user?.name?.[0] || 'U'}
              </div>
            )}
            <span className="text-xs font-medium text-gray-200 hidden sm:inline">{user?.name || 'Student'}</span>
          </div>
        </div>
      </header>

      {/* Main Responsive Dashboard Body */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-4 gap-6 pb-24 md:pb-6">

        {/* Left Column Sidebar (Hidden on mobile phones, visible on laptops/desktops) */}
        <aside className="hidden lg:block lg:col-span-1 space-y-6">
          <div className="sticky top-24 space-y-4 border-r border-slate-800/80 p-5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">My Workspace</h2>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all ${
                      isActive
                        ? 'bg-slate-600/10 text-slate-400 border border-slate-500/20 '
                        : 'text-gray-400 hover:text-white hover:bg-transparent border border-transparent'
                    }`}
                  >
                    <Icon size={18} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Center/Main Content Column */}
        <main className="col-span-1 lg:col-span-3">
          <div className="border-l border-slate-800/80 p-4 md:p-6">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-white">Research Feed</h1>
              <p className="text-gray-400 text-sm mt-1">
                Enter any course topic or concept to generate a curated, bite-sized research workflow.
              </p>
            </div>

            {/* Embedded Pulse Feed Component */}
            <PulseFeed userId={user?.googleId || user?.email} />
          </div>
        </main>

      </div>

      {/* Instagram-Style Smart Mobile Bottom Nav (Auto-hides after inactivity, fixed for phones and foldables) */}
      <div
        className={`lg:hidden fixed bottom-4 left-4 right-4 z-50 transition-all duration-300 transform ${
          showNav ? 'translate-y-0 opacity-100' : 'translate-y-16 opacity-0 pointer-events-none'
        }`}
      >
        <nav className="border-t border-slate-800/80 bg-[#0B0F17]/95 backdrop-blur-xl flex justify-around items-center h-16 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center flex-1 h-full transition-all ${
                  isActive ? 'text-slate-400 font-bold scale-105' : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                <Icon size={20} className={isActive ? '' : ''} />
                <span className="text-[10px] mt-1 tracking-tight truncate max-w-[60px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Standalone Anonymous Confession Modal Integration */}
      <AnonymousConfessionModal
        isOpen={isAnonModalOpen}
        onClose={() => setIsAnonModalOpen(false)}
        onSubmit={(newAnonymousPost) => {
          // You can pass this straight into your PulseFeed or feed state handler if needed
          console.log('Anonymous Post Submitted:', newAnonymousPost);
        }}
      />

    </div>
  );
}