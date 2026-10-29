import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function StageLearningModal({ stage, courseName, onClose, onCompleteStage }) {
  const [activeTab, setActiveTab] = useState('learn'); // 'learn', 'video', 'quiz'
  const [loadingAI, setLoadingAI] = useState(true);
  const [aiData, setAiData] = useState({
    comprehensiveGuide: stage.description || 'Loading detailed AI guide...',
    videoRecommendation: { 
      title: stage.youtubeTitle || `${stage.title} Masterclass`, 
      channel: 'LearnLite Educational', 
      embedUrl: stage.youtubeVideoId 
        ? `https://www.youtube-nocookie.com/embed/${stage.youtubeVideoId}` 
        : 'https://www.youtube-nocookie.com/embed/kUMe1FH4CHE' 
    },
    questions: [
      { id: 1, question: `Core principle of ${stage.title}?`, options: ['Mastery & Security', 'Bypass checks', 'Ignore logs', 'None'], correct: 0 },
      { id: 2, question: 'Best tool for deployment pipelines?', options: ['Manual entry', 'Automated CI/CD & Testing', 'Static text', 'None'], correct: 1 },
      { id: 3, question: 'Why monitor telemetry?', options: ['Slows down app', 'Prevents vulnerabilities & failures', 'No reason', 'Adds bugs'], correct: 1 }
    ]
  });

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [isPublic, setIsPublic] = useState(true); // Make progress public toggle checkbox state
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  // Fetch rich content from Gemini API on modal open
  useEffect(() => {
    const fetchAIGuide = async () => {
      try {
        const res = await axios.post('http://localhost:5000/api/ai/generate-stage-content', {
          stageTitle: stage.title,
          courseName
        });
        if (res.data.success) {
          setAiData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to load AI guide:', err);
      } finally {
        setLoadingAI(false);
      }
    };
    fetchAIGuide();
  }, [stage, courseName]);

  const handleOptionSelect = (qId, optIdx) => {
    if (submitted) return;
    setSelectedAnswers({ ...selectedAnswers, [qId]: optIdx });
  };

  const handleQuizSubmit = async () => {
    let currentScore = 0;
    aiData.questions.forEach((q) => {
      if (selectedAnswers[q.id] === q.correct) {
        currentScore += 1;
      }
    });

    setScore(currentScore);
    setSubmitted(true);

    // If passed, log activity to backend portfolio
    if (currentScore >= Math.ceil(aiData.questions.length / 2)) {
      try {
        const token = localStorage.getItem('token');
        await axios.post('http://localhost:5000/api/users/activity', {
          title: `Completed Stage: ${stage.title}`,
          type: 'STAGE_COMPLETION',
          course: courseName,
          xpEarned: 100,
          isPublic: isPublic // Respect user's public portfolio choice
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (onCompleteStage) onCompleteStage(stage.id);
      } catch (err) {
        console.error('Failed to record activity:', err);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-5 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
          <div>
            <span className="text-xs px-3 py-1 bg-indigo-500/10 text-indigo-400 font-semibold rounded-full border border-indigo-500/20">
              {courseName} Milestone
            </span>
            <h2 className="text-xl font-extrabold text-white mt-1">{stage.title}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white bg-slate-800/60 p-2 rounded-xl transition">✕</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-900/50 px-6 gap-6">
          <button onClick={() => setActiveTab('learn')} className={`py-3 text-xs font-bold border-b-2 transition ${activeTab === 'learn' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400'}`}>
            📖 Gemini AI Guide
          </button>
          <button onClick={() => setActiveTab('video')} className={`py-3 text-xs font-bold border-b-2 transition ${activeTab === 'video' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400'}`}>
            🎥 YouTube Masterclass
          </button>
          <button onClick={() => setActiveTab('quiz')} className={`py-3 text-xs font-bold border-b-2 transition ${activeTab === 'quiz' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400'}`}>
            ✍️ Assessment ({aiData.questions.length} Qs)
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-300 text-sm">
          {loadingAI ? (
            <div className="py-20 text-center text-slate-500">✨ Gemini AI is generating your comprehensive guide & video resources...</div>
          ) : (
            <>
              {activeTab === 'learn' && (
                <div className="space-y-4 leading-relaxed whitespace-pre-line bg-slate-950 p-6 rounded-2xl border border-slate-800/80">
                  {aiData.comprehensiveGuide}
                </div>
              )}

              {activeTab === 'video' && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-white">Curated YouTube Video Recommendation</h3>
                  <div className="aspect-video bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col items-center justify-center relative">
                    <iframe 
                      src={aiData.videoRecommendation.embedUrl} 
                      title={aiData.videoRecommendation.title}
                      className="w-full h-full absolute inset-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-white text-sm">{aiData.videoRecommendation.title}</h4>
                      <p className="text-xs text-slate-400">{aiData.videoRecommendation.channel}</p>
                    </div>
                    <span className="text-xs px-3 py-1 bg-red-500/10 text-red-400 rounded-lg border border-red-500/20 font-bold">YouTube</span>
                  </div>
                </div>
              )}

              {activeTab === 'quiz' && (
                <div className="space-y-6">
                  {!submitted ? (
                    <div className="space-y-6">
                      <p className="text-slate-400">Complete all questions to verify mastery. Review your answers carefully before submitting.</p>
                      
                      {aiData.questions.map((q, idx) => (
                        <div key={q.id} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                          <h4 className="font-bold text-white text-sm">Q{idx + 1}: {q.question}</h4>
                          <div className="space-y-2">
                            {q.options.map((option, optIdx) => (
                              <label 
                                key={optIdx} 
                                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${
                                  selectedAnswers[q.id] === optIdx ? 'bg-indigo-600/20 border-indigo-500 text-white font-medium' : 'bg-slate-900 border-slate-800 text-slate-300'
                                }`}
                              >
                                <input 
                                  type="radio" 
                                  name={`question-${q.id}`} 
                                  checked={selectedAnswers[q.id] === optIdx}
                                  onChange={() => handleOptionSelect(q.id, optIdx)}
                                  className="accent-indigo-500"
                                />
                                <span className="text-xs">{option}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Submit Section with Make Progress Public Toggle */}
                      <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={isPublic} 
                            onChange={(e) => setIsPublic(e.target.checked)}
                            className="w-4 h-4 accent-indigo-600 rounded"
                          />
                          <span className="text-xs font-semibold text-slate-300">🌍 Make milestone progress public on my profile portfolio</span>
                        </label>

                        <button
                          onClick={handleQuizSubmit}
                          disabled={Object.keys(selectedAnswers).length < aiData.questions.length}
                          className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition cursor-pointer"
                        >
                          Submit Assessment 🚀
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Detailed Results Breakdown View */
                    <div className="space-y-6 py-6">
                      <div className={`p-6 rounded-2xl border text-center space-y-2 ${score >= 2 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'}`}>
                        <h3 className="text-2xl font-extrabold">{score >= 2 ? '🎉 Assessment Passed!' : '⚠️ Needs Review'}</h3>
                        <p className="text-sm text-slate-300">You scored <strong className="text-white">{score} / {aiData.questions.length}</strong>. {isPublic ? 'Your achievement has been published to your profile portfolio.' : ''}</p>
                      </div>

                      <div className="space-y-4">
                        <h4 className="font-bold text-white text-xs uppercase tracking-wider">Detailed Answers Breakdown</h4>
                        {aiData.questions.map((q, idx) => {
                          const userChoice = selectedAnswers[q.id];
                          const isCorrect = userChoice === q.correct;
                          return (
                            <div key={q.id} className={`p-4 rounded-xl border space-y-2 ${isCorrect ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-rose-950/20 border-rose-500/30'}`}>
                              <div className="flex justify-between items-center text-xs font-bold">
                                <span className="text-white">Q{idx + 1}: {q.question}</span>
                                <span className={isCorrect ? 'text-emerald-400' : 'text-rose-400'}>{isCorrect ? '✓ Correct' : '✕ Incorrect'}</span>
                              </div>
                              <p className="text-xs text-slate-400">Your Answer: <span className={isCorrect ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>{q.options[userChoice] ?? 'No answer'}</span></p>
                              {!isCorrect && (
                                <p className="text-xs text-emerald-400 font-semibold">Correct Answer: {q.options[q.correct]}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-4 flex justify-center gap-4">
                        <button onClick={() => { setSubmitted(false); setSelectedAnswers({}); }} className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs transition">
                          Retake Quiz 🔄
                        </button>
                        <button onClick={onClose} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs transition shadow-lg shadow-indigo-600/30">
                          Return to Roadmap ✨
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex justify-between items-center text-xs text-slate-500">
          <span>⚡ Reward: +100 XP</span>
          <span>Powered by Google Gemini 2.5 Flash</span>
        </div>

      </div>
    </div>
  );
}