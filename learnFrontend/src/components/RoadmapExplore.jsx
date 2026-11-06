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
  AlertCircle,
  Download,
  Lock,
  ChevronDown
} from 'lucide-react';
import RoadmapView from './RoadmapView';

const SPECIALIZATION_TRACKS = {
  cybersecurity: [
    { name: 'Penetration Testing', description: 'Find, validate, and responsibly report vulnerabilities.', stages: ['Reconnaissance & OSINT', 'Network Exploitation', 'Web Application Testing', 'Reporting & Remediation'] },
    { name: 'Security Operations', description: 'Detect, investigate, and respond to threats in production environments.', stages: ['Security Monitoring', 'Threat Intelligence', 'Incident Response', 'Detection Engineering'] },
  ],
  'software engineering': [
    { name: 'Backend Engineering', description: 'Design reliable services, APIs, and data systems.', stages: ['API Design', 'Databases & Persistence', 'Distributed Systems', 'Production Reliability'] },
    { name: 'Frontend Engineering', description: 'Build accessible, fast, and maintainable product interfaces.', stages: ['UI Architecture', 'State Management', 'Performance', 'Testing & Delivery'] },
  ],
  'data science': [
    { name: 'Machine Learning', description: 'Turn useful data into measurable predictive systems.', stages: ['Data Preparation', 'Feature Engineering', 'Model Training', 'Evaluation & Deployment'] },
  ],
};

export default function RoadmapExplore({ isPro = false, userCourses = [] }) {
  const allowedCourses = [...new Set(
    (Array.isArray(userCourses) ? userCourses : [userCourses])
      .map((course) => String(course).trim())
      .filter(Boolean)
  )];
  const primaryCourse = allowedCourses[0] || 'Cybersecurity';
  const scopedCourses = allowedCourses.length > 0 ? allowedCourses : [primaryCourse];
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
  const [selectedSpecialization, setSelectedSpecialization] = useState(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const createFallbackRoadmap = (courseName = primaryCourse) => ({
    id: `fallback-${courseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    courseName,
    title: `${courseName} Practical Roadmap`,
    description: `A practical starter roadmap for ${courseName}. You can continue learning while the live curriculum service is unavailable.`,
    modules: [
      { title: `Foundations of ${courseName}`, description: 'Learn the essential concepts, terminology, and tools.', youtubeVideoId: 'dQw4w9WgXcQ' },
      { title: `${courseName} in Practice`, description: 'Apply the fundamentals through guided exercises and small projects.', youtubeVideoId: 'jNQXAC9IVRw' },
      { title: `Advanced ${courseName} Workflows`, description: 'Build repeatable workflows and review industry best practices.', youtubeVideoId: '9bZkp7q19f0' },
    ],
    stages: [
      {
        id: `fallback-${courseName}-1`,
        stageOrder: 1,
        title: `Foundations of ${courseName}`,
        keyTopics: 'Core concepts, terminology, and essential tools',
        description: 'Learn the essential concepts, terminology, and tools.',
        youtubeVideoId: 'dQw4w9WgXcQ',
        youtubeTitle: `${courseName} foundations`,
        youtubeQuery: `${courseName} foundations tutorial`,
      },
      {
        id: `fallback-${courseName}-2`,
        stageOrder: 2,
        title: `${courseName} in Practice`,
        keyTopics: 'Guided exercises, practical workflows, and small projects',
        description: 'Apply the fundamentals through guided exercises and small projects.',
        youtubeVideoId: 'jNQXAC9IVRw',
        youtubeTitle: `${courseName} practical tutorial`,
        youtubeQuery: `${courseName} practical tutorial`,
      },
      {
        id: `fallback-${courseName}-3`,
        stageOrder: 3,
        title: `Advanced ${courseName} Workflows`,
        keyTopics: 'Advanced patterns, review, and industry best practices',
        description: 'Build repeatable workflows and review industry best practices.',
        youtubeVideoId: '9bZkp7q19f0',
        youtubeTitle: `Advanced ${courseName}`,
        youtubeQuery: `advanced ${courseName} tutorial`,
      },
    ],
  });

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
        const response = await apiRequest(`/roadmaps/topics?courseName=${encodeURIComponent(scopedCourses.join(','))}`);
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
      const response = await apiRequest(`/roadmaps/topics?courseName=${encodeURIComponent(scopedCourses.join(','))}`);
      if (!response.ok) {
        throw new Error(`Failed to load roadmaps (HTTP ${response.status})`);
      }
      const data = await response.json();
      if (!data.success || !Array.isArray(data.roadmaps)) {
        throw new Error('Roadmap response did not contain a valid roadmap list.');
      }
      const availableRoadmaps = data.roadmaps.length > 0
        ? data.roadmaps
        : [createFallbackRoadmap()];
      setRoadmaps(availableRoadmaps);
      setSelectedRoadmap(availableRoadmaps[0]);
    } catch (err) {
      console.error('Error fetching roadmaps:', err);
      const fallbackRoadmap = createFallbackRoadmap(primaryCourse);
      setRoadmaps([fallbackRoadmap]);
      setSelectedRoadmap(fallbackRoadmap);
    } finally {
      setLoading(false);
    }
  };

  // 2. Handle Custom Course AI Generation
  const handleCustomCourseSubmit = async (e) => {
    e.preventDefault();
    if (!customCourse.trim()) return;
    const requestedCourse = customCourse.trim();
    const matchingCourse = allowedCourses.find((course) => (
      course.toLowerCase() === requestedCourse.toLowerCase()
    ));
    if (!matchingCourse) {
      setError(`Roadmaps are limited to your enrolled fields: ${scopedCourses.join(', ')}.`);
      return;
    }

    setGenerating(true);
    setError('');

    try {
      const response = await apiRequest('/roadmaps/custom-roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseName: matchingCourse })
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

  const getSpecializationTracks = () => {
    const courseName = String(selectedRoadmap?.courseName || '').toLowerCase();
    const matchingKey = Object.keys(SPECIALIZATION_TRACKS).find((key) => courseName.includes(key));
    return matchingKey ? SPECIALIZATION_TRACKS[matchingKey] : [
      { name: 'Practical Specialization', description: `Go deeper into ${selectedRoadmap?.courseName || 'this course'} with a focused practice track.`, stages: ['Core Concepts', 'Applied Practice', 'Portfolio Project', 'Assessment & Review'] },
      { name: 'Career Readiness', description: 'Build job-ready confidence through projects and real-world scenarios.', stages: ['Tools & Workflow', 'Guided Project', 'Peer Review', 'Career Portfolio'] },
    ];
  };

  const downloadRoadmapSlides = () => {
    if (!isPro) {
      setShowUpgradeModal(true);
      return;
    }

    const stages = selectedRoadmap?.stages || [];
    const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
    const diagram = (stage, index) => {
      const topics = String(stage.keyTopics || stage.title || 'Core concepts').split(',').map((topic) => topic.trim()).filter(Boolean).slice(0, 4);
      const nodes = topics.map((topic, topicIndex) => `<g transform="translate(${topicIndex * 220},0)"><rect width="190" height="70" rx="12" fill="#172033" stroke="#64748b"/><text x="95" y="40" text-anchor="middle" fill="#e2e8f0" font-size="14">${escapeHtml(topic.slice(0, 25))}</text>${topicIndex < topics.length - 1 ? '<path d="M190 35h25" stroke="#818cf8" stroke-width="2" marker-end="url(#arrow)"/>' : ''}</g>`).join('');
      return `<svg class="diagram" viewBox="0 0 ${Math.max(240, topics.length * 220)} 90" role="img" aria-label="Learning flow diagram for stage ${index + 1}"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#818cf8"/></marker></defs>${nodes}</svg>`;
    };
    const slideMarkup = [
      `<section class="cover"><p class="eyebrow">LearnLite roadmap</p><h1>${escapeHtml(selectedRoadmap.courseName)}</h1><p class="lead">${escapeHtml(selectedRoadmap.description || 'Your personalized roadmap with guided practice, visual demonstrations, and focused video lessons.')}</p><div class="summary"><strong>${stages.length}</strong><span>learning stages</span><strong>${stages.reduce((total, stage) => total + (stage.catalog?.modules?.length || 0), 0)}</strong><span>practical modules</span></div></section>`,
      ...stages.map((stage, index) => `<section><p class="eyebrow">Stage ${index + 1} · ${escapeHtml(selectedRoadmap.courseName)}</p><h2>${escapeHtml(stage.title)}</h2><p class="lead">${escapeHtml(stage.description || 'Build understanding through guided practice.')}</p><div class="diagram-wrap">${diagram(stage, index)}</div><h3>What you will understand</h3><p>${escapeHtml(stage.keyTopics || 'Core concepts, practical workflow, and assessment readiness.')}</p><div class="video"><strong>Open-source video lesson</strong><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${selectedRoadmap.courseName} ${stage.title} tutorial`) }">Watch focused YouTube lessons →</a></div></section>`),
    ].join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(selectedRoadmap.courseName)} Roadmap</title><style>*{box-sizing:border-box}body{margin:0;background:#070a10;color:#f8fafc;font:20px/1.6 system-ui, sans-serif}section{min-height:100vh;padding:10vh 9vw;display:flex;flex-direction:column;justify-content:center;page-break-after:always;border-bottom:1px solid #263244}h1{font-size:clamp(56px,8vw,112px);line-height:.98;max-width:1000px;margin:0 0 28px}h2{font-size:clamp(42px,6vw,78px);line-height:1.05;max-width:1000px;margin:0 0 22px}h3{font-size:22px;margin:32px 0 4px}.eyebrow{color:#a5b4fc;text-transform:uppercase;letter-spacing:.2em;font-size:14px;font-weight:800}.lead{max-width:900px;color:#cbd5e1;font-size:26px}.summary{display:flex;gap:12px;align-items:baseline;margin-top:48px;color:#94a3b8}.summary strong{font-size:42px;color:#fff;margin-left:28px}.diagram-wrap{margin:36px 0;padding:28px 20px;overflow:auto;background:#0f172a;border:1px solid #334155;border-radius:18px}.diagram{width:100%;min-width:500px;height:110px}.video{display:flex;justify-content:space-between;gap:20px;margin-top:32px;padding:18px 20px;border-left:3px solid #818cf8;background:#111827;color:#cbd5e1}.video a{color:#a5b4fc;text-decoration:none}@media print{section{min-height:95vh}}</style></head><body>${slideMarkup}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${String(selectedRoadmap.courseName || 'learnlite-roadmap').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-roadmap-slides.html`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <span className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">Active Syllabus</span>
                <h3 className="text-xl sm:text-2xl font-bold text-white mt-1">{selectedRoadmap.courseName}</h3>
              </div>
              <button
                type="button"
                onClick={downloadRoadmapSlides}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${isPro ? 'border-indigo-500/40 bg-indigo-600/20 text-indigo-200 hover:bg-indigo-600' : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-amber-500/40 hover:text-amber-200'}`}
              >
                {isPro ? <Download size={14} /> : <Lock size={14} />}
                Download as Slides
                {!isPro && <span className="text-[10px] text-amber-300">Pro</span>}
              </button>
            </div>
            <p className="text-gray-300 mt-2 text-xs sm:text-sm leading-relaxed">{selectedRoadmap.description}</p>
          </div>

          <div className="space-y-3 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">Choose a specialization</p>
              <p className="mt-1 text-xs text-slate-400">Expand this course into a focused nested roadmap.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {getSpecializationTracks().map((track) => {
                const isSelected = selectedSpecialization?.name === track.name;
                return (
                  <button
                    type="button"
                    key={track.name}
                    onClick={() => setSelectedSpecialization(isSelected ? null : track)}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${isSelected ? 'border-indigo-400/60 bg-indigo-600/20' : 'border-slate-700 bg-slate-900/70 hover:border-indigo-500/50'}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-white">{track.name}</span>
                      <span className="mt-1 block text-[11px] leading-relaxed text-slate-400">{track.description}</span>
                    </span>
                    <ChevronDown size={15} className={`shrink-0 text-indigo-300 transition-transform ${isSelected ? 'rotate-180' : ''}`} />
                  </button>
                );
              })}
            </div>
            {selectedSpecialization && (
              <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-4">
                <p className="text-xs font-bold text-indigo-300">Nested roadmap: {selectedSpecialization.name}</p>
                <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                  {selectedSpecialization.stages.map((nestedStage, index) => (
                    <li key={nestedStage} className="flex items-center gap-2 text-xs text-slate-300">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-[10px] font-bold text-indigo-300">{index + 1}</span>
                      <span className="truncate">{nestedStage}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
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

                  {showUpgradeModal && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
                      <div className="w-full max-w-sm rounded-3xl border border-indigo-500/30 bg-slate-900 p-6 text-center shadow-2xl">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300"><Lock size={20} /></div>
                        <h3 className="mt-4 text-lg font-black text-white">Slides are a Pro feature</h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-400">Export polished roadmap slides and keep your learning plan ready offline with LearnLite Pro.</p>
                        <p className="mt-3 text-sm font-bold text-indigo-300">Join Pro for ₦2,000/mo</p>
                        <div className="mt-5 flex gap-2">
                          <button type="button" onClick={() => setShowUpgradeModal(false)} className="flex-1 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700">Not now</button>
                          <button type="button" onClick={() => { setShowUpgradeModal(false); }} className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-500">View Pro plan</button>
                        </div>
                      </div>
                    </div>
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
                  isPro={isPro}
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