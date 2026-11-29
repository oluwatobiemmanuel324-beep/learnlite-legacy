import React, { useState, useEffect } from 'react';
import { ArrowLeft, Shield, Sparkles, CheckCircle, TrendingUp, Users, BookOpen } from 'lucide-react';
import API from '../api/axios';

export default function PublicShowcase({ onBackToApp }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/v1/public/showcase')
      .then(res => setData(res.data.data))
      .catch(err => console.warn('Failed to load showcase data', err.message))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || {
    totalUsers: 15,
    totalInstructors: 4,
    totalProMembers: 6,
    totalRoadmaps: 8,
  };

  const promoBlocks = data?.promoBlocks || [];
  const verifiedBranches = data?.verifiedBranches || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-950 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onBackToApp}
            className="flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-emerald-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-md transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Enter Platform
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <span className="font-bold text-sm tracking-wide text-slate-100">LearnLite Public Growth Showcase</span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto p-8 space-y-12">
        <section className="text-center space-y-4 pt-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
            <Shield className="h-3.5 w-3.5" /> Official Platform Transparency & Telemetry
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            LearnLite: Edutainment, Specializations & OPay Fintech
          </h1>
          <p className="max-w-2xl mx-auto text-sm text-slate-400 leading-relaxed">
            High-engagement bitesize curriculum, crowd-sourced skill specializations, and instant OPay micro-stipends empowering Africa's next generation of builders.
          </p>
        </section>

        {/* Live Metrics */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 text-center space-y-1">
            <div className="text-2xl font-bold font-mono text-emerald-400">{stats.totalUsers}</div>
            <div className="text-xs text-slate-400">Total Enrolled Builders</div>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 text-center space-y-1">
            <div className="text-2xl font-bold font-mono text-emerald-400">{stats.totalInstructors}</div>
            <div className="text-xs text-slate-400">Verified Instructors</div>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 text-center space-y-1">
            <div className="text-2xl font-bold font-mono text-amber-400">{stats.totalProMembers}</div>
            <div className="text-xs text-slate-400">Pro Subscriptions Active</div>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-4 text-center space-y-1">
            <div className="text-2xl font-bold font-mono text-slate-100">{stats.totalRoadmaps}</div>
            <div className="text-xs text-slate-400">Master Roadmaps</div>
          </div>
        </section>

        {/* Promo Blocks from Admin Growth Desk */}
        {promoBlocks.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xs font-mono uppercase text-slate-400 tracking-wider">Featured Growth Directives</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {promoBlocks.map((b) => (
                <div key={b.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-5 space-y-2">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase">{b.sectionKey}</span>
                  <h3 className="text-base font-semibold text-slate-100">{b.headline}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{b.subheadline}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Verified Specialization Branches */}
        <section className="space-y-4 pb-12">
          <h2 className="text-xs font-mono uppercase text-slate-400 tracking-wider">Verified Crowd-Sourced Specializations</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {verifiedBranches.map((branch) => (
              <div key={branch.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-[10px] text-slate-500 font-mono truncate">{branch.parentSkill}</div>
                <div className="text-xs font-medium text-slate-200 truncate">{branch.branchName}</div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                  <CheckCircle className="h-3 w-3" /> Verified ({branch.usageCount})
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
