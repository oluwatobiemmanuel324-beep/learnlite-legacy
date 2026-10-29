import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Clock, 
  Award, 
  CheckCircle2, 
  X, 
  ChevronRight, 
  Sparkles, 
  Layers, 
  Video, 
  CheckSquare,
  AlertCircle
} from 'lucide-react';
import RoadmapView from './RoadmapView';

export default function RoadmapExplore() {
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customCourse, setCustomCourse] = useState('');
  const [generating, setGenerating] = useState(false);
  const [selectedRoadmap, setSelectedRoadmap] = useState(null);
  const [error, setError] = useState('');

  // Stage Catalog & Interactive Modal State
  const [activeStageId, setActiveStageId] = useState(null);
  const [stageCatalogData, setStageCatalogData] = useState(null);
  const [stageCatalogLoading, setStageCatalogLoading] = useState(false);
  const [stageCatalogError, setStageCatalogError] = useState('');
  const [activeModalTab, setActiveModalTab] = useState('curriculum'); // 'curriculum' or 'quiz'

  // Helper to make API requests resiliently across Vite proxy and direct backend
  const apiRequest = async (path, options = {}) => {
    try {
      // 1. Try relative path (preferred: leverages Vite proxy, avoids CORS and Mixed Content)
      return await fetch(`/api${path}`, options);
    } catch (err) {
      // 2. Fallback to direct localhost if relative request fails
      return await fetch(`http://localhost:5000/api${path}`, options);
    }
  };

  // 1. Fetch existing roadmaps on load & poll if background generation in progress
  useEffect(() => {
    fetchRoadmaps();

    // Check periodically for newly synthesized background roadmaps
    let pollCount = 0;
    const interval = setInterval(async () => {
      pollCount++;
      if (pollCount > 10) {
        clearInterval(interval);
        return;
      }
      try {
        const response = await apiRequest('/roadmaps/topics');
        if (response.ok) {
          const data = await response.json();
          if (data.success && Array.isArray(data.roadmaps) && data.roadmaps.length > 0) {
            setRoadmaps(data.roadmaps);
            setSelectedRoadmap((prev) => prev || data.roadmaps[0]);
            clearInterval(interval);
          }
        }
      } catch (e) {}
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const fetchRoadmaps = async () => {
    try {
      const response = await apiRequest('/roadmaps/topics');
      if (!response.ok) {
        throw new Error(`Failed to load roadmaps (HTTP ${response.status})`);
      }
      const data = await response.json();
      if (data.success && Array.isArray(data.roadmaps)) {
        setRoadmaps(data.roadmaps);
        if (data.roadmaps.length > 0) {
          setSelectedRoadmap(data.roadmaps[0]); // Select first by default
        }
      }
    } catch (err) {
      console.error('Error fetching roadmaps:', err);
      setError('Failed to load roadmaps. Please verify backend server connectivity.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Handle Custom Course AI Generation
  const handleCustomCourseSubmit = async (e) => {
    e.preventDefault();
    if (!customCourse.trim()) return;

    setGenerating(true);
    setError('');

    try {
      const response = await apiRequest('/roadmaps/custom-roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseName: customCourse.trim() })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.details || data.error || `Server returned error (${response.status})`);
      }

      if (data.success && data.roadmap) {
        setRoadmaps((prev) => {
          const exists = prev.some((r) => r.id === data.roadmap.id);
          return exists 
            ? prev.map((r) => (r.id === data.roadmap.id ? data.roadmap : r)) 
            : [data.roadmap, ...prev];
        });
        setSelectedRoadmap(data.roadmap);
        setCustomCourse('');
      } else {
        setError(data.error || 'Failed to generate custom roadmap.');
      }
    } catch (err) {
      console.error('Error submitting custom course:', err);
      const isNetworkError = err.name === 'TypeError' || err.message?.includes('Failed to fetch');
      setError(
        isNetworkError
          ? 'Unable to reach backend server. Please verify the backend is running on port 5000.'
          : (err.message || 'Failed to generate custom roadmap.')
      );
    } finally {
      setGenerating(false);
    }
  };

  // 3. Handle Stage Click to Fetch Deep Step Catalog & Open Modal
  const handleStageClick = async (stage, initialTab = 'curriculum') => {
    setActiveStageId(stage.id);
    setActiveModalTab(initialTab);
    setStageCatalogLoading(true);
    setStageCatalogError('');

    // Prepopulate with stage information immediately so user sees title and basics
    setStageCatalogData({
      ...stage,
      roadmap: { courseName: selectedRoadmap?.courseName }
    });

    try {
      const response = await apiRequest(`/roadmaps/stages/${stage.id}`);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.details || data.error || `Error loading catalog (${response.status})`);
      }

      if (data.success && data.stage) {
        setStageCatalogData(data.stage);
      } else {
        throw new Error(data.error || 'Failed to load stage catalog.');
      }
    } catch (err) {
      console.error('Error fetching stage catalog:', err);
      setStageCatalogError(err.message || 'Could not load detailed stage breakdown.');
    } finally {
      setStageCatalogLoading(false);
    }
  };

  const closeCatalogModal = () => {
    setActiveStageId(null);
    setStageCatalogData(null);
    setStageCatalogError('');
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 space-y-6 sm:space-y-8">
      {/* Header & Custom Course Input */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 shadow-xl">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
            Interactive Curriculum Engine
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-white">Explore Learning Roadmaps</h2>
        <p className="text-gray-400 mt-1 mb-5 text-xs sm:text-sm leading-relaxed">
          Select an existing curriculum or generate a custom one instantly with AI. Every stage includes concise YouTube video tutorials (&lt;10 min) and an interactive 5-question exam assessment.
        </p>

        <form onSubmit={handleCustomCourseSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={customCourse}
            onChange={(e) => setCustomCourse(e.target.value)}
            placeholder="Enter any course name (e.g., Quantum Physics, Digital Art, Rust)..."
            className="flex-1 bg-slate-800/90 border border-slate-700 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-indigo-500 text-xs sm:text-sm placeholder-gray-500 transition"
          />
          <button
            type="submit"
            disabled={generating}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-3 rounded-xl transition disabled:opacity-50 text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 whitespace-nowrap"
          >
            {generating ? (
              <>
                <Sparkles size={16} className="animate-spin text-indigo-300" />
                <span>Designing Syllabus...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Generate Roadmap</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="mt-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-400 text-xs">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Course Selection Tabs / Pills */}
      {roadmaps.length > 0 && (
        <div className="flex overflow-x-auto pb-2 gap-2 scrollbar-none">
          {roadmaps.map((roadmap) => (
            <button
              key={roadmap.id}
              onClick={() => setSelectedRoadmap(roadmap)}
              className={`whitespace-nowrap px-4 sm:px-5 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition shrink-0 ${
                selectedRoadmap?.id === roadmap.id
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-800/90 text-gray-300 hover:bg-slate-700/80 hover:text-white'
              }`}
            >
              {roadmap.courseName}
            </button>
          ))}
        </div>
      )}

      {/* Selected Roadmap Details & Stages OR Sleek Skeleton Loader in place of the card */}
      {loading || (!selectedRoadmap && roadmaps.length === 0) ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-950/80 border border-indigo-800/50 flex items-center justify-center text-indigo-400">
              <Sparkles size={20} className="animate-spin text-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Loading your personalized roadmap...</h3>
              <p className="text-xs text-slate-400">LearnLite AI is synthesizing custom stages, video tutorials, and exam modules.</p>
            </div>
          </div>
          <div className="space-y-3 pt-2">
            <div className="h-4 bg-slate-800 rounded-lg w-3/4"></div>
            <div className="h-3 bg-slate-800/70 rounded-lg w-full"></div>
            <div className="h-3 bg-slate-800/60 rounded-lg w-5/6"></div>
          </div>
          <div className="grid gap-3 pt-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 bg-slate-800/40 border border-slate-800/60 rounded-xl p-4 flex flex-col justify-between">
                <div className="flex justify-between items-center">
                  <div className="h-4 w-28 bg-slate-800 rounded"></div>
                  <div className="h-3 w-16 bg-slate-800/60 rounded"></div>
                </div>
                <div className="h-3 w-2/3 bg-slate-800/50 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      ) : selectedRoadmap ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-7 space-y-6 shadow-xl">
          <div className="border-b border-slate-800 pb-5">
            <span className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">Active Syllabus</span>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-1">{selectedRoadmap.courseName}</h3>
            <p className="text-gray-300 mt-2 text-xs sm:text-sm leading-relaxed">{selectedRoadmap.description}</p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
                Curriculum Milestones ({selectedRoadmap.stages?.length || 0} Stages)
              </h4>
              <span className="text-[11px] text-gray-400">
                Click any stage to view video tutorial, reading catalog, or take the practice exam
              </span>
            </div>
            
            <div className="grid gap-4">
              {selectedRoadmap.stages?.map((stage) => (
                <div 
                  key={stage.id} 
                  className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-5 space-y-3.5 transition hover:border-indigo-500/50 hover:bg-slate-800/80 group shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs bg-indigo-500/10 text-indigo-400 font-semibold px-2.5 py-1 rounded-md border border-indigo-500/20">
                      Stage {stage.stageOrder}
                    </span>
                    <span className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Clock size={12} /> Real Exam Simulation Ready
                    </span>
                  </div>

                  <div>
                    <h5 className="text-base sm:text-lg font-bold text-white group-hover:text-indigo-300 transition-colors">
                      {stage.title}
                    </h5>
                    <p className="text-gray-300 text-xs sm:text-sm mt-1 leading-relaxed">
                      {stage.description}
                    </p>
                  </div>
                  
                  {stage.keyTopics && (
                    <div className="pt-2 text-xs text-gray-400 border-t border-slate-700/40">
                      <strong className="text-gray-300">Key Topics:</strong> {stage.keyTopics}
                    </div>
                  )}

                  {/* Quick Action Navigation Buttons */}
                  <div className="pt-3 border-t border-slate-700/40 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleStageClick(stage, 'curriculum')}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-700/60 hover:bg-indigo-600 text-gray-200 hover:text-white transition flex items-center gap-1.5"
                      >
                        <Video size={13} className="text-indigo-400" />
                        <span>Curriculum & Video</span>
                      </button>

                      <button
                        onClick={() => handleStageClick(stage, 'quiz')}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white transition flex items-center gap-1.5 border border-indigo-500/30"
                      >
                        <CheckSquare size={13} />
                        <span>Practice Quiz</span>
                      </button>
                    </div>

                    <button
                      onClick={() => handleStageClick(stage, 'curriculum')}
                      className="text-xs text-indigo-400 font-medium flex items-center gap-1 hover:text-indigo-300 transition-colors ml-auto"
                    >
                      <span>Full Stage View</span>
                      <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Detailed Stage Catalog Modal with Sliding 2-Tab View & 5-Type Quiz Engine */}
      {activeStageId && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-slate-800 flex items-start justify-between bg-slate-950/80">
              <div className="pr-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
                    Stage {stageCatalogData?.stageOrder || 'Milestone'}
                  </span>
                  {stageCatalogData?.catalog?.difficulty && (
                    <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                      {stageCatalogData.catalog.difficulty}
                    </span>
                  )}
                  {stageCatalogData?.catalog?.estimatedHours && (
                    <span className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Clock size={12} /> {stageCatalogData.catalog.estimatedHours}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white mt-1.5 leading-snug">
                  {stageCatalogData?.title || 'Loading stage details...'}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  {stageCatalogData?.roadmap?.courseName || selectedRoadmap?.courseName} Curriculum
                </p>
              </div>

              <button
                onClick={closeCatalogModal}
                className="text-gray-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition shrink-0"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body with 2-Tab Sliding View */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 text-slate-100">
              {stageCatalogLoading && !stageCatalogData?.description ? (
                <div className="py-20 text-center space-y-3">
                  <Sparkles size={32} className="animate-spin text-indigo-400 mx-auto" />
                  <p className="text-sm font-medium text-white">Fetching stage curriculum and video...</p>
                  <p className="text-xs text-gray-400">Loading module catalog and 5-type assessment payload.</p>
                </div>
              ) : stageCatalogError && !stageCatalogData?.description ? (
                <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs sm:text-sm text-center">
                  {stageCatalogError}
                </div>
              ) : stageCatalogData ? (
                <RoadmapView
                  stage={stageCatalogData}
                  courseName={selectedRoadmap?.courseName}
                  initialTab={activeModalTab}
                  onClose={closeCatalogModal}
                  onCompleteStage={(stageId) => {
                    console.log(`Stage ${stageId} completed successfully!`);
                  }}
                />
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex justify-end">
              <button
                onClick={closeCatalogModal}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl text-xs font-bold transition shadow-md"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}