import React, { useState, useEffect, useRef } from 'react';
import { 
  BookOpen, 
  Clock, 
  Award, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ExternalLink, 
  RotateCcw, 
  Send, 
  Check, 
  Layers, 
  Code2, 
  FileText 
} from 'lucide-react';

export default function RoadmapView({ stage, courseName, onClose, onCompleteStage, initialTab = 'curriculum', isPro = false }) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'curriculum' or 'quiz'
  
  // Quiz Timer State (5 minutes = 300s)
  const [timeLeft, setTimeLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timeExpired, setTimeExpired] = useState(false);

  // Quiz Interaction State
  const [userAnswers, setUserAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [scoreResult, setScoreResult] = useState(null);

  // Drag and Drop / Matching State
  // Format: { [leftItem]: rightTarget }
  const [matchingPairs, setMatchingPairs] = useState({});
  const [selectedLeftItem, setSelectedLeftItem] = useState(null);

  // Safe Quiz Payload extraction
  const quiz = stage?.quiz || {
    title: `${stage?.title || 'Stage'} Assessment`,
    questions: []
  };

  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];

  // 1. Timer Countdown Effect
  useEffect(() => {
    let timer = null;
    if (activeTab === 'quiz' && !submitted && !timeExpired && timeLeft > 0) {
      setTimerRunning(true);
      timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setTimeExpired(true);
            setTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setTimerRunning(false);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeTab, submitted, timeExpired, timeLeft]);

  // 2. Auto-Submit when timer expires
  useEffect(() => {
    if (timeExpired && !submitted && activeTab === 'quiz') {
      handleSubmitQuiz(true);
    }
  }, [timeExpired]);

  // Format MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // 3. User Selection Handlers
  const handleSingleSelect = (qId, option) => {
    if (submitted) return;
    setUserAnswers((prev) => ({ ...prev, [qId]: option }));
  };

  const handleMultipleSelect = (qId, option) => {
    if (submitted) return;
    setUserAnswers((prev) => {
      const current = Array.isArray(prev[qId]) ? [...prev[qId]] : [];
      const exists = current.includes(option);
      const updated = exists ? current.filter((item) => item !== option) : [...current, option];
      return { ...prev, [qId]: updated };
    });
  };

  const handleTrueFalseSelect = (qId, val) => {
    if (submitted) return;
    setUserAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const handleFillBlankChange = (qId, text) => {
    if (submitted) return;
    setUserAnswers((prev) => ({ ...prev, [qId]: text }));
  };

  // Drag & Drop / Tap-to-Match Logic
  const handleSelectLeft = (leftItem) => {
    if (submitted) return;
    setSelectedLeftItem((prev) => (prev === leftItem ? null : leftItem));
  };

  const handleSelectRight = (qId, rightTarget) => {
    if (submitted || !selectedLeftItem) return;
    const newMatches = { ...(matchingPairs[qId] || {}), [selectedLeftItem]: rightTarget };
    setMatchingPairs((prev) => ({ ...prev, [qId]: newMatches }));
    setUserAnswers((prev) => ({ ...prev, [qId]: newMatches }));
    setSelectedLeftItem(null);
  };

  const handleRemovePair = (qId, leftItem) => {
    if (submitted) return;
    setMatchingPairs((prev) => {
      const updated = { ...(prev[qId] || {}) };
      delete updated[leftItem];
      return { ...prev, [qId]: updated };
    });
    setUserAnswers((prev) => {
      const updated = { ...(prev[qId] || {}) };
      delete updated[leftItem];
      return { ...prev, [qId]: updated };
    });
  };

  // 4. Submit & Score Calculation
  const handleSubmitQuiz = (isAuto = false) => {
    if (submitted) return;

    let correctCount = 0;
    const detailedFeedback = [];

    questions.forEach((q, idx) => {
      const answer = userAnswers[q.id || `q-${idx}`];
      let isCorrect = false;

      switch (q.type) {
        case 'SINGLE':
          isCorrect = String(answer || '').trim() === String(q.correctAnswer || '').trim();
          break;

        case 'MULTIPLE': {
          const userArr = Array.isArray(answer) ? answer.map((a) => String(a).trim()) : [];
          const correctArr = Array.isArray(q.correctAnswers) ? q.correctAnswers.map((a) => String(a).trim()) : [];
          const allFound = correctArr.length > 0 && correctArr.every((c) => userArr.includes(c));
          const noExtras = userArr.every((u) => correctArr.includes(u));
          isCorrect = allFound && noExtras;
          break;
        }

        case 'TRUE_FALSE':
          isCorrect = String(answer || '').trim().toLowerCase() === String(q.correctAnswer || '').trim().toLowerCase();
          break;

        case 'FILL_BLANK': {
          const cleanUser = String(answer || '').trim().toLowerCase();
          const acceptable = Array.isArray(q.correctAnswers)
            ? q.correctAnswers.map((a) => String(a).trim().toLowerCase())
            : [String(q.correctAnswer || '').trim().toLowerCase()];
          isCorrect = cleanUser.length > 0 && acceptable.includes(cleanUser);
          break;
        }

        case 'DRAG_DROP': {
          const pairs = q.pairs || [];
          const userPairs = matchingPairs[q.id || `q-${idx}`] || {};
          let matchedAll = pairs.length > 0;
          pairs.forEach((p) => {
            const left = p.left || p.item;
            const right = p.right || p.target;
            if (userPairs[left] !== right) {
              matchedAll = false;
            }
          });
          isCorrect = matchedAll;
          break;
        }

        default:
          isCorrect = false;
      }

      if (isCorrect) correctCount += 1;

      detailedFeedback.push({
        id: q.id || `q-${idx}`,
        questionText: q.questionText,
        type: q.type,
        userAnswer: answer,
        isCorrect,
        correctAnswer: q.correctAnswer || q.correctAnswers || q.pairs,
        explanation: q.explanation || 'Review the curriculum reading material for detailed concepts.'
      });
    });

    const total = questions.length || 1;
    const percentage = Math.round((correctCount / total) * 100);
    const passed = percentage >= 60;

    setScoreResult({
      correctCount,
      total,
      percentage,
      passed,
      isAutoSubmit: isAuto,
      detailedFeedback
    });

    setSubmitted(true);

    if (passed && onCompleteStage) {
      onCompleteStage(stage.id);
    }
  };

  const handleRetakeQuiz = () => {
    setUserAnswers({});
    setMatchingPairs({});
    setSelectedLeftItem(null);
    setSubmitted(false);
    setScoreResult(null);
    setTimeLeft(300);
    setTimeExpired(false);
  };

  const currentCourseName = courseName || stage?.roadmap?.courseName || 'Course';
  const diagramTopics = String(stage?.keyTopics || stage?.title || 'Core concepts')
    .split(',')
    .map((topic) => topic.trim())
    .filter(Boolean)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* 2-Tab Sliding View Toggle Bar */}
      <div className="flex border-b border-gray-700 bg-gray-800/50 p-1.5 rounded-xl shadow-inner">
        <button
          onClick={() => setActiveTab('curriculum')}
          className={`flex-1 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'curriculum'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-gray-400 hover:text-white hover:bg-gray-800/40'
          }`}
        >
          <span>📖 Curriculum & Video</span>
        </button>
        <button
          onClick={() => setActiveTab('quiz')}
          className={`flex-1 py-2.5 px-4 text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'quiz'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-gray-400 hover:text-white hover:bg-gray-800/40'
          }`}
        >
          <span>📝 Practice Quiz</span>
          {questions.length > 0 && (
            <span className="text-[11px] bg-slate-900/60 px-2 py-0.5 rounded-full border border-indigo-400/30">
              {questions.length} Qs
            </span>
          )}
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: CURRICULUM & VIDEO                                 */}
      {/* ======================================================== */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Stage Overview Description */}
          <div className={`${isPro ? 'bg-black' : 'bg-slate-900/80'} p-5 rounded-2xl border border-slate-800 space-y-3`}>
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
              <Layers size={15} /> Stage Curriculum Overview
            </h4>
            <p className="text-gray-300 text-sm leading-relaxed whitespace-pre-line">
              {stage?.description || 'Foundational syllabus details for this milestone.'}
            </p>
            {stage?.keyTopics && (
              <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gray-400">Core Topics:</span>
                {stage.keyTopics.split(',').map((t, idx) => (
                  <span
                    key={idx}
                    className="text-xs bg-slate-800 text-indigo-300 px-2.5 py-1 rounded-md border border-slate-700/60"
                  >
                    {t.trim()}
                  </span>
                ))}
              </div>
            )}

          <div className={`${isPro ? 'bg-black' : 'bg-slate-950/60'} rounded-2xl border border-slate-800 p-4 space-y-3`}>
                <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-300">
                  <Layers size={15} /> Visual learning flow
                </h4>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {diagramTopics.map((topic, index) => (
                    <React.Fragment key={topic}>
                      <div className="min-w-[150px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-center text-xs font-semibold text-slate-200">
                        <span className="mb-1 block text-[10px] text-indigo-300">Step {index + 1}</span>
                        {topic}
                      </div>
                      {index < diagramTopics.length - 1 && <ChevronRight className="shrink-0 text-indigo-400" size={16} />}
                    </React.Fragment>
                  ))}
                </div>
          </div>
          </div>

          {/* Embedded Targeted Video Tutorial */}
          <div className={`${isPro ? 'bg-black' : 'bg-gray-900'} border border-gray-800 rounded-2xl p-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-indigo-400 flex items-center gap-2">
                🎬 {courseName || stage?.roadmap?.courseName || 'Course'} Tutorial: {stage.title}
              </h4>
              <span className="text-xs bg-indigo-950 text-indigo-300 border border-indigo-800 px-2.5 py-1 rounded-full font-medium">
                Targeted Lesson
              </span>
            </div>

            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black shadow-lg border border-gray-800">
              {stage.youtubeVideoId ? (
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube-nocookie.com/embed/${stage.youtubeVideoId}?enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&rel=0&modestbranding=1`}
                  title={stage.youtubeTitle || `${courseName || stage?.roadmap?.courseName || 'Course'} - ${stage.title} Tutorial`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                ></iframe>
              ) : (
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(
                    stage.youtubeQuery || `${courseName || stage?.roadmap?.courseName || 'Course'} ${stage.title} tutorial crash course under 10 minutes`
                  )}&origin=${encodeURIComponent(window.location.origin)}&rel=0`}
                  title={`${courseName || stage?.roadmap?.courseName || 'Course'} - ${stage.title} Tutorial`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                ></iframe>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-gray-400 px-1 pt-1">
              <span>Focus: {stage.keyTopics || stage.title}</span>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                  `${courseName || stage?.roadmap?.courseName || 'Course'} ${stage.title} full course tutorial`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-400 hover:text-indigo-300 underline font-medium"
              >
                Open in YouTube ↗
              </a>
            </div>
          </div>

          {/* Catalog Modules Breakdown (if available) */}
          {stage?.catalog?.modules && stage.catalog.modules.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen size={14} /> Step-by-Step Curriculum Modules
              </h4>
              <div className="space-y-3">
                {stage.catalog.modules.map((mod, index) => (
                  <div
                    key={index}
                    className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-300">
                        Step {mod.step || index + 1}: {mod.title}
                      </span>
                      {mod.estimatedMinutes && (
                        <span className="text-[11px] text-gray-400 flex items-center gap-1 bg-slate-900/60 px-2 py-0.5 rounded-md">
                          <Clock size={11} /> {mod.estimatedMinutes} mins
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed">{mod.summary}</p>
                    {Array.isArray(mod.learningObjectives) && mod.learningObjectives.length > 0 && (
                      <div className="pt-2 border-t border-slate-700/40">
                        <span className="text-[11px] text-gray-400 font-semibold block mb-1">
                          Learning Objectives:
                        </span>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-gray-300">
                          {mod.learningObjectives.map((obj, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                              <span>{obj}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Practical Exercises & Labs */}
          {stage?.catalog?.practicalExercises && stage.catalog.practicalExercises.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                <Code2 size={14} /> Practical Labs & Projects
              </h4>
              <div className="grid gap-3">
                {stage.catalog.practicalExercises.map((ex, idx) => (
                  <div key={idx} className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                    <h5 className="text-xs font-bold text-white mb-1">{ex.title}</h5>
                    <p className="text-xs text-gray-300">{ex.description}</p>
                    {ex.deliverable && (
                      <div className="mt-2 text-[11px] text-indigo-300">
                        <strong>Deliverable:</strong> {ex.deliverable}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Call-to-action button to jump to Practice Quiz */}
          <div className="p-4 bg-indigo-950/40 border border-indigo-800/50 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <h5 className="text-sm font-bold text-white">Ready to validate your knowledge?</h5>
              <p className="text-xs text-indigo-200">
                Take the 5-question real-exam simulation assessment to test your mastery.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('quiz')}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition shadow-lg shadow-indigo-600/30 whitespace-nowrap"
            >
              Start Practice Quiz ➔
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: INTERACTIVE 5-TYPE QUIZ ASSESSMENT                 */}
      {/* ======================================================== */}
      {activeTab === 'quiz' && (
        <div className="space-y-6 bg-gray-900 p-4 sm:p-6 rounded-2xl border border-gray-800 shadow-xl animate-in fade-in duration-200">
          
          {/* Quiz Header with Real-Exam Countdown Timer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-4">
            <div>
              <h3 className="text-xl font-bold text-white">{quiz.title || 'Stage Assessment'}</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                5 distinct question types • Passing score: 60%
              </p>
            </div>

            {/* Live Exam Countdown Timer */}
            {!submitted && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                  timeLeft <= 20
                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/50 animate-pulse'
                    : timeLeft <= 60
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                    : 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
                }`}
              >
                <Clock size={14} />
                <span>Timer: {formatTime(timeLeft)}</span>
                {timeLeft <= 20 && <span className="text-[10px] uppercase">Hurry!</span>}
              </div>
            )}
          </div>

          {/* Time Expired Notice */}
          {timeExpired && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center gap-2 text-xs text-amber-300">
              <AlertCircle size={16} />
              <span>Time has expired! The assessment was submitted automatically.</span>
            </div>
          )}

          {/* Pearson VUE-Style Scoring Banner (When Submitted) */}
          {submitted && scoreResult && (
            <div
              className={`p-5 rounded-2xl border text-center space-y-3 ${
                scoreResult.passed
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
              }`}
            >
              <div className="inline-flex p-3 rounded-full bg-slate-900/60 border border-current">
                {scoreResult.passed ? <CheckCircle2 size={32} /> : <XCircle size={32} />}
              </div>

              <div>
                <h4 className="text-lg font-extrabold">
                  {scoreResult.passed ? '🎉 Assessment Passed!' : 'Needs Review'}
                </h4>
                <p className="text-xs opacity-90 mt-1">
                  You scored <strong className="text-white text-sm">{scoreResult.correctCount} / {scoreResult.total}</strong> ({scoreResult.percentage}%)
                  — {scoreResult.passed ? 'Excellent mastery of stage concepts!' : 'Review the curriculum reading and try again.'}
                </p>
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  onClick={handleRetakeQuiz}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow-md"
                >
                  <RotateCcw size={14} />
                  <span>Retake Assessment</span>
                </button>
              </div>
            </div>
          )}

          {/* 5-Type Questions List */}
          <div className="space-y-6">
            {questions.map((q, idx) => {
              const qId = q.id || `q-${idx}`;
              const userAnswer = userAnswers[qId];
              const review = scoreResult?.detailedFeedback?.[idx];

              return (
                <div
                  key={qId}
                  className={`p-4 sm:p-5 rounded-xl border transition-all space-y-4 ${
                    submitted
                      ? review?.isCorrect
                        ? 'bg-emerald-950/20 border-emerald-500/30'
                        : 'bg-rose-950/20 border-rose-500/30'
                      : 'bg-gray-800/60 border-gray-700/50'
                  }`}
                >
                  {/* Question Header & Type Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-indigo-900/50 text-indigo-300 rounded border border-indigo-700 tracking-wider">
                      {q.type}
                    </span>

                    {submitted && (
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                          review?.isCorrect
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {review?.isCorrect ? (
                          <>
                            <Check size={12} /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle size={12} /> Incorrect
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Question Text */}
                  <p className="font-semibold text-white text-sm sm:text-base leading-snug">
                    {idx + 1}. {q.questionText}
                  </p>

                  {/* 1. SINGLE CHOICE */}
                  {q.type === 'SINGLE' && (
                    <div className="space-y-2">
                      {q.options?.map((opt, oIdx) => {
                        const isSelected = userAnswer === opt;
                        const isCorrectOption = submitted && String(q.correctAnswer).trim() === String(opt).trim();
                        const isIncorrectChosen = submitted && isSelected && !isCorrectOption;

                        return (
                          <label
                            key={oIdx}
                            className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm transition cursor-pointer ${
                              isCorrectOption
                                ? 'bg-emerald-950/40 border-emerald-500 text-emerald-200'
                                : isIncorrectChosen
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200'
                                : isSelected
                                ? 'bg-indigo-600/20 border-indigo-500 text-white'
                                : 'bg-gray-800/80 border-gray-700/70 text-gray-200 hover:border-indigo-500/60'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${idx}`}
                              disabled={submitted}
                              checked={isSelected}
                              onChange={() => handleSingleSelect(qId, opt)}
                              className="text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                            />
                            <span className="flex-1">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* 2. MULTIPLE CHOICE */}
                  {q.type === 'MULTIPLE' && (
                    <div className="space-y-2">
                      <p className="text-[11px] text-gray-400 italic">Select all that apply:</p>
                      {q.options?.map((opt, oIdx) => {
                        const isSelected = Array.isArray(userAnswer) && userAnswer.includes(opt);
                        const isCorrectOption =
                          submitted &&
                          Array.isArray(q.correctAnswers) &&
                          q.correctAnswers.map((c) => String(c).trim()).includes(String(opt).trim());
                        const isIncorrectChosen = submitted && isSelected && !isCorrectOption;

                        return (
                          <label
                            key={oIdx}
                            className={`flex items-center gap-3 p-3 rounded-xl border text-xs sm:text-sm transition cursor-pointer ${
                              isCorrectOption
                                ? 'bg-emerald-950/40 border-emerald-500 text-emerald-200'
                                : isIncorrectChosen
                                ? 'bg-rose-950/40 border-rose-500 text-rose-200'
                                : isSelected
                                ? 'bg-indigo-600/20 border-indigo-500 text-white'
                                : 'bg-gray-800/80 border-gray-700/70 text-gray-200 hover:border-indigo-500/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={submitted}
                              checked={isSelected}
                              onChange={() => handleMultipleSelect(qId, opt)}
                              className="text-indigo-600 rounded focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                            />
                            <span className="flex-1">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* 3. TRUE / FALSE */}
                  {q.type === 'TRUE_FALSE' && (
                    <div className="flex gap-3">
                      {['True', 'False'].map((val) => {
                        const isSelected = userAnswer === val;
                        const isCorrectOption =
                          submitted && String(q.correctAnswer).trim().toLowerCase() === val.toLowerCase();
                        const isIncorrectChosen = submitted && isSelected && !isCorrectOption;

                        return (
                          <button
                            key={val}
                            type="button"
                            disabled={submitted}
                            onClick={() => handleTrueFalseSelect(qId, val)}
                            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold border transition ${
                              isCorrectOption
                                ? 'bg-emerald-600 text-white border-emerald-400'
                                : isIncorrectChosen
                                ? 'bg-rose-600 text-white border-rose-400'
                                : isSelected
                                ? val === 'True'
                                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/30'
                                  : 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-600/30'
                                : 'bg-gray-800 border-gray-700 text-white hover:bg-gray-700'
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 4. FILL IN THE BLANK */}
                  {q.type === 'FILL_BLANK' && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        disabled={submitted}
                        value={userAnswer || ''}
                        onChange={(e) => handleFillBlankChange(qId, e.target.value)}
                        placeholder="Type your answer here..."
                        className={`w-full bg-gray-800 border rounded-xl px-4 py-2.5 text-white text-xs sm:text-sm focus:outline-none transition ${
                          submitted
                            ? review?.isCorrect
                              ? 'border-emerald-500 bg-emerald-950/30'
                              : 'border-rose-500 bg-rose-950/30'
                            : 'border-gray-700 focus:border-indigo-500'
                        }`}
                      />
                      {submitted && !review?.isCorrect && (
                        <p className="text-[11px] text-emerald-400">
                          Accepted answer(s):{' '}
                          <span className="font-semibold">
                            {Array.isArray(q.correctAnswers) ? q.correctAnswers.join(', ') : q.correctAnswer}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* 5. DRAG AND DROP / MATCHING */}
                  {q.type === 'DRAG_DROP' && (
                    <div className="space-y-3">
                      {!submitted ? (
                        <>
                          <p className="text-[11px] text-gray-400">
                            Tap an item on the left, then tap its matching definition on the right:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Left Column Items */}
                            <div className="space-y-2">
                              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                                Items / Concepts
                              </span>
                              {q.pairs?.map((pair, pIdx) => {
                                const left = pair.item || pair.left;
                                const isMatched = Boolean(matchingPairs[qId]?.[left]);
                                const isCurrentSelected = selectedLeftItem === left;

                                return (
                                  <button
                                    key={pIdx}
                                    type="button"
                                    onClick={() => handleSelectLeft(left)}
                                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                                      isCurrentSelected
                                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-md ring-2 ring-indigo-400/50'
                                        : isMatched
                                        ? 'bg-indigo-950/60 border-indigo-700/60 text-indigo-200'
                                        : 'bg-gray-800 border-gray-700 text-gray-200 hover:border-indigo-500'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-medium">{left}</span>
                                      {isMatched && <Check size={14} className="text-emerald-400 shrink-0" />}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Right Column Targets */}
                            <div className="space-y-2">
                              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">
                                Match Definition / Counterpart
                              </span>
                              {q.pairs?.map((pair, pIdx) => {
                                const right = pair.target || pair.right;
                                const matchedLeft = Object.keys(matchingPairs[qId] || {}).find(
                                  (k) => matchingPairs[qId][k] === right
                                );

                                return (
                                  <button
                                    key={pIdx}
                                    type="button"
                                    onClick={() => handleSelectRight(qId, right)}
                                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                                      matchedLeft
                                        ? 'bg-indigo-950/60 border-indigo-700 text-indigo-200'
                                        : selectedLeftItem
                                        ? 'bg-gray-800 border-indigo-500/60 text-white hover:bg-indigo-600/20'
                                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-600'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span>{right}</span>
                                      {matchedLeft && (
                                        <span className="text-[10px] bg-indigo-900 px-1.5 py-0.5 rounded text-indigo-300 truncate max-w-[100px]">
                                          Matched
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Active Matches Summary */}
                          {Object.keys(matchingPairs[qId] || {}).length > 0 && (
                            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700/50 space-y-1.5">
                              <span className="text-[11px] text-gray-400 font-semibold block">Connected Pairs:</span>
                              {Object.entries(matchingPairs[qId]).map(([l, r], idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-2 text-xs bg-slate-800/80 p-1.5 rounded-lg border border-slate-700/40"
                                >
                                  <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-indigo-300 font-medium truncate">{l}</span>
                                    <span className="text-gray-500">➔</span>
                                    <span className="text-gray-300 truncate">{r}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePair(qId, l)}
                                    className="text-gray-400 hover:text-rose-400 text-xs px-1.5 py-0.5 rounded hover:bg-slate-700"
                                    title="Unpair"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        /* Submitted Review Layout for DRAG_DROP */
                        <div className="space-y-2">
                          {q.pairs?.map((pair, pIdx) => {
                            const left = pair.item || pair.left;
                            const correctRight = pair.target || pair.right;
                            const studentRight = matchingPairs[qId]?.[left];
                            const isPairCorrect = studentRight === correctRight;

                            return (
                              <div
                                key={pIdx}
                                className={`p-2.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                  isPairCorrect
                                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                                    : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-white">{left}</span>
                                  <span className="text-gray-500">➔</span>
                                  <span className="font-medium">{studentRight || 'Not paired'}</span>
                                </div>
                                {!isPairCorrect && (
                                  <span className="text-[11px] text-emerald-400">
                                    Correct: {correctRight}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Review Explanation Trace */}
                  {submitted && q.explanation && (
                    <div className="mt-3 p-3 bg-slate-900/80 rounded-xl border border-slate-700/60 text-xs text-gray-300 space-y-1">
                      <strong className="text-indigo-300 block">💡 Concept Explanation:</strong>
                      <p className="leading-relaxed">{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quiz Action Submit Button */}
          {!submitted && (
            <div className="pt-4 border-t border-gray-800 flex justify-end">
              <button
                type="button"
                onClick={() => handleSubmitQuiz(false)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-6 py-3 rounded-xl transition text-xs sm:text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2"
              >
                <Send size={15} />
                <span>Submit Assessment</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
