import { useEffect, useRef, useState } from 'react';
import { Brain, Camera, ChevronDown, Code2, FlipHorizontal2, ImagePlus, Layers3, Palette, Play, Timer, Upload, X } from 'lucide-react';

const durations = ['0m', '60s', '15s'];
const categories = ['Cybersecurity', 'Full-Stack Development', 'Cloud Computing', 'Data Analytics', 'DevOps & Infrastructure'];
const languages = ['Python', 'JavaScript', 'Bash', 'SQL', 'Rust', 'Go'];
const templates = [
  { id: 'bug-fix', label: 'Bug Fix Breakdown', description: 'Compare vulnerable and secure code side by side.', category: 'Cybersecurity', icon: Layers3 },
  { id: 'architecture', label: 'Architecture Snapshot', description: 'Upload infrastructure diagrams and trust boundaries.', category: 'Cloud Computing', icon: ImagePlus },
  { id: 'code-snippet', label: 'Code Snippet', description: 'Share syntax-highlighted code with a takeaway.', category: 'Full-Stack Development', icon: Code2 },
  { id: 'quiz-drop', label: 'Interactive Assessment Drop', description: 'Publish professional multi-format certification exam questions.', category: 'Cybersecurity', icon: Brain },
];
const emptyForm = { title: '', category: categories[0], takeaway: '', language: languages[0] };
const emptyTemplateData = { 
  vulnerableCode: '', 
  secureCode: '', 
  architecture: '', 
  diagramFile: null, 
  diagramUrl: '', 
  code: '', 
  implementationNote: '', 
  // Advanced Assessment State with 3-column matching layout support
  cbtQuestions: [
    { 
      questionType: 'single', 
      questionText: '', 
      options: ['', '', '', ''], 
      correctAnswer: 'A', 
      matchingPairs: [
        { leftItem: '', rightItem: '' },
        { leftItem: '', rightItem: '' },
        { leftItem: '', rightItem: '' },
        { leftItem: '', rightItem: '' }
      ], 
      explanation: '' 
    }
  ]
};

export default function CreatorModal({ isOpen, onClose, onSubmit, authorName = 'Student', authorAvatar = 'S' }) {
  const [mode, setMode] = useState('camera');
  const [step, setStep] = useState('studio');
  const [duration, setDuration] = useState('60s');
  const [facingMode, setFacingMode] = useState('user');
  const [selectedSource, setSelectedSource] = useState(null);
  const [templateType, setTemplateType] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [templateData, setTemplateData] = useState(emptyTemplateData);
  const [error, setError] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const videoRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraReady(false);
  };

  useEffect(() => {
    if (!isOpen || mode !== 'camera' || step !== 'studio') return undefined;
    let cancelled = false;
    const requestCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not available in this browser.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: true });
        if (cancelled) return stream.getTracks().forEach((track) => track.stop());
        streamRef.current = stream;
        setCameraError('');
        setIsCameraReady(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (requestError) {
        console.error('Camera permission failed:', requestError);
        setCameraError('Allow camera and microphone access to record a lesson.');
      }
    };
    requestCamera();
    return () => { cancelled = true; stopCamera(); };
  }, [isOpen, mode, step, facingMode]);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    stopCamera();
  }, []);

  if (!isOpen) return null;

  const resetAndClose = () => {
    clearInterval(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    stopCamera();
    setMode('camera');
    setStep('studio');
    setSelectedSource(null);
    setTemplateType(null);
    setForm(emptyForm);
    setTemplateData(emptyTemplateData);
    setError('');
    setCameraError('');
    setIsRecording(false);
    onClose();
  };

  const openEditor = (source, type = null) => {
    stopCamera();
    setSelectedSource(source);
    setTemplateType(type);
    setForm((current) => ({ ...current, category: source.category || current.category, title: source.title || source.label || '' }));
    setError('');
    setStep('configure');
  };

  const startRecording = () => {
    if (!streamRef.current || !window.MediaRecorder) return setCameraError('Recording is not supported by this browser.');
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current);
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
      openEditor({ label: 'Camera walkthrough', category: 'Cybersecurity', description: `A ${duration} recorded LearnLite walkthrough.`, media: { type: 'video', url: URL.createObjectURL(blob) } });
      setIsRecording(false);
      clearInterval(timerRef.current);
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecordingSeconds(0);
    setIsRecording(true);
    timerRef.current = setInterval(() => setRecordingSeconds((seconds) => {
      const next = seconds + 1;
      const limit = duration === '15s' ? 15 : duration === '60s' ? 60 : null;
      if (limit && next >= limit && recorder.state === 'recording') recorder.stop();
      return next;
    }), 1000);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.takeaway.trim()) return setError('Add a title and key takeaway before publishing.');
    if (templateType === 'bug-fix' && (!templateData.vulnerableCode.trim() || !templateData.secureCode.trim())) return setError('Add both vulnerable and secure code examples.');
    if (templateType === 'architecture' && (!templateData.architecture.trim() || !templateData.diagramUrl)) return setError('Add an infrastructure description and upload a diagram image.');
    if (templateType === 'code-snippet' && (!templateData.code.trim() || !templateData.implementationNote.trim())) return setError('Add code and an implementation note.');
    if (templateType === 'quiz-drop' && templateData.cbtQuestions.some((q) => !q.questionText.trim() || !q.explanation.trim())) return setError('Ensure all assessment questions have a question text and explanation.');

    onSubmit({
      id: `creator-${Date.now()}`,
      author: authorName,
      creatorName: authorName,
      creatorPlatform: 'TikTok',
      handle: `@${authorName.toLowerCase().replace(/\s+/g, '_')}`,
      avatar: authorAvatar,
      timeAgo: 'Just now',
      topic: form.category,
      skillCategory: form.category,
      headline: form.title.trim(),
      summary: selectedSource?.description || `A ${selectedSource?.label || 'LearnLite'} educational drop.`,
      keyTakeaway: form.takeaway.trim(),
      takeaway: form.takeaway.trim(),
      templateType,
      vulnerableCode: templateData.vulnerableCode || undefined,
      secureCode: templateData.secureCode || undefined,
      architecture: templateData.architecture || undefined,
      diagramUrl: templateData.diagramUrl || undefined,
      code: templateData.code || undefined,
      language: form.language,
      implementationNote: templateData.implementationNote || undefined,
      cbtQuiz: templateType === 'quiz-drop' ? templateData.cbtQuestions : undefined,
      videoUrl: selectedSource?.media?.type === 'video' ? selectedSource.media.url : undefined,
      media: selectedSource?.media || null,
      likes: 0,
      comments: 0,
    });
    resetAndClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 text-white" role="dialog" aria-modal="true" aria-labelledby="creator-studio-title">
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top,#1e293b_0%,#020617_46%,#020617_100%)]">
        <header className="flex shrink-0 items-center justify-between px-4 py-4 sm:px-6">
          <button type="button" onClick={resetAndClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white" title="Close creator studio"><X size={20} /></button>
          <div className="text-center"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-purple-300">LearnLite</p><h2 id="creator-studio-title" className="text-sm font-bold">Creator Studio</h2></div>
          <div className="w-10" />
        </header>

        {step === 'studio' ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-28 sm:px-8">
            {mode === 'camera' ? (
              <CameraView videoRef={videoRef} facingMode={facingMode} duration={duration} setDuration={setDuration} isReady={isCameraReady} error={cameraError} isRecording={isRecording} recordingSeconds={recordingSeconds} setFacingMode={setFacingMode} onCapture={isRecording ? () => recorderRef.current?.stop() : startRecording} />
            ) : (
              <CreateView fileInputRef={fileInputRef} onSelect={(templateObj) => openEditor(templateObj, templateObj.templateType)} />
            )}
          </div>
        ) : (
          <EditorView form={form} setForm={setForm} templateType={templateType} templateData={templateData} setTemplateData={setTemplateData} error={error} onSubmit={handleSubmit} onBack={() => setStep('studio')} />
        )}

        <nav className="absolute inset-x-0 bottom-0 z-10 flex h-24 items-center justify-center gap-16 border-t border-white/10 bg-slate-950/75 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:gap-24">
          <button type="button" onClick={() => { setMode('camera'); setStep('studio'); }} className={`flex flex-col items-center gap-1 text-xs font-semibold ${mode === 'camera' && step === 'studio' ? 'text-white' : 'text-slate-500'}`}><Camera size={20} /><span>Camera</span></button>
          <button type="button" onClick={() => { setMode('create'); setStep('studio'); }} className={`flex flex-col items-center gap-1 text-xs font-semibold ${mode === 'create' && step === 'studio' ? 'text-white' : 'text-slate-500'}`}><span className="text-sm font-black tracking-[0.15em]">CREATE</span></button>
        </nav>
      </div>
    </div>
  );
}

function EditorView({ form, setForm, templateType, templateData, setTemplateData, error, onSubmit, onBack }) {
  const setData = (field, value) => setTemplateData({ ...templateData, [field]: value });
  const diagramInputRef = useRef(null);

  const handleDiagramUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setTemplateData({
        ...templateData,
        diagramFile: file,
        diagramUrl: URL.createObjectURL(file)
      });
    }
  };

  const addCbtQuestion = () => {
    if (templateData.cbtQuestions.length >= 5) return;
    setTemplateData({
      ...templateData,
      cbtQuestions: [
        ...templateData.cbtQuestions,
        { 
          questionType: 'single', 
          questionText: '', 
          options: ['', '', '', ''], 
          correctAnswer: 'A', 
          matchingPairs: [
            { leftItem: '', rightItem: '' },
            { leftItem: '', rightItem: '' },
            { leftItem: '', rightItem: '' },
            { leftItem: '', rightItem: '' }
          ], 
          explanation: '' 
        }
      ]
    });
  };

  const updateCbtQuestion = (index, field, value) => {
    const updated = [...templateData.cbtQuestions];
    updated[index][field] = value;
    setTemplateData({ ...templateData, cbtQuestions: updated });
  };

  return (
    <form onSubmit={onSubmit} className="mx-auto min-h-0 w-full max-w-xl flex-1 overflow-y-auto px-4 pb-28 sm:px-8">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl backdrop-blur-md sm:p-6">
        <button type="button" onClick={onBack} className="mb-5 text-xs font-semibold text-slate-400 hover:text-white">← Back to templates</button>
        <p className="text-[10px] font-bold uppercase tracking-wider text-purple-300">Educational template editor</p>
        <h3 className="mt-1 text-xl font-bold text-white capitalize">{templateType ? `${templateType.replace('-', ' ')} Editor` : 'Build a structured drop'}</h3>
        
        <div className="mt-5 space-y-4">
          <Field label="Title" value={form.title} onChange={(value) => setForm({ ...form, title: value })} placeholder="e.g. Security Assessment: Network Protocols" />
          <SelectField label="Skill category" value={form.category} options={categories} onChange={(value) => setForm({ ...form, category: value })} />
          
          {templateType === 'bug-fix' && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <Field label="⚠️ Vulnerable Code / Issue" value={templateData.vulnerableCode} onChange={(value) => setData('vulnerableCode', value)} placeholder="Before: vulnerable code..." multiline />
              <Field label="✅ Secure Patch / Fix" value={templateData.secureCode} onChange={(value) => setData('secureCode', value)} placeholder="After: patched code..." multiline />
            </div>
          )}

          {templateType === 'architecture' && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <Field label="📐 Infrastructure Description" value={templateData.architecture} onChange={(value) => setData('architecture', value)} placeholder="Describe services, traffic flow, and trust boundaries..." multiline />
              
              <div>
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Architecture Diagram Image</span>
                <input ref={diagramInputRef} type="file" accept="image/*" onChange={handleDiagramUpload} className="hidden" />
                <button 
                  type="button" 
                  onClick={() => diagramInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/70 p-4 text-xs text-slate-300 hover:border-purple-400"
                >
                  <Upload size={18} />
                  <span>{templateData.diagramFile ? templateData.diagramFile.name : 'Upload Topology Screenshot / Diagram'}</span>
                </button>
                {templateData.diagramUrl && (
                  <div className="mt-2 relative h-36 w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                    <img src={templateData.diagramUrl} alt="Topology preview" className="h-full w-full object-cover" />
                  </div>
                )}
              </div>
            </div>
          )}

          {templateType === 'code-snippet' && (
            <div className="space-y-4 pt-2 border-t border-slate-800">
              <SelectField label="Programming Language" value={form.language} options={languages} onChange={(value) => setForm({ ...form, language: value })} />
              <Field label="Code Content" value={templateData.code} onChange={(value) => setData('code', value)} placeholder="Paste your syntax-highlighted code here..." multiline />
              <Field label="Implementation Note" value={templateData.implementationNote} onChange={(value) => setData('implementationNote', value)} placeholder="Explain how and when to use this snippet..." multiline />
            </div>
          )}

          {templateType === 'quiz-drop' && (
            <div className="space-y-6 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-amber-300">Assessment Builder</h4>
                  <p className="text-[10px] text-slate-400">Configure up to 5 multi-approach questions (True/False, Single, Multiple, Matching).</p>
                </div>
                <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-400 border border-amber-500/20">
                  {templateData.cbtQuestions.length} / 5 Questions
                </span>
              </div>

              {templateData.cbtQuestions.map((q, qIndex) => (
                <div key={qIndex} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 relative">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-purple-300">Question {qIndex + 1}</span>
                    {templateData.cbtQuestions.length > 1 && (
                      <button 
                        type="button" 
                        onClick={() => {
                          const filtered = templateData.cbtQuestions.filter((_, i) => i !== qIndex);
                          setTemplateData({ ...templateData, cbtQuestions: filtered });
                        }}
                        className="text-[10px] text-rose-400 hover:text-rose-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { id: 'single', label: 'Single Choice' },
                      { id: 'multiple', label: 'Multiple Choice' },
                      { id: 'true-false', label: 'True / False' },
                      { id: 'matching', label: 'Matching Pairs' }
                    ].map((type) => (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => updateCbtQuestion(qIndex, 'questionType', type.id)}
                        className={`rounded-xl px-2 py-1.5 text-[10px] font-bold transition-all ${q.questionType === type.id ? 'bg-purple-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>

                  <Field 
                    label="Question Prompt" 
                    value={q.questionText} 
                    onChange={(val) => updateCbtQuestion(qIndex, 'questionText', val)} 
                    placeholder="Enter exam question scenario..." 
                    multiline 
                  />

                  {(q.questionType === 'single' || q.questionType === 'multiple') && (
                    <div className="space-y-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Options (A, B, C, D)</span>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-500 w-4">{String.fromCharCode(65 + optIdx)}</span>
                          <input 
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...q.options];
                              newOpts[optIdx] = e.target.value;
                              updateCbtQuestion(qIndex, 'options', newOpts);
                            }}
                            placeholder={`Option ${String.fromCharCode(65 + optIdx)} text`}
                            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
                          />
                        </div>
                      ))}
                      <Field 
                        label={q.questionType === 'single' ? 'Correct Option (e.g. A)' : 'Correct Options (e.g. A, C)'} 
                        value={q.correctAnswer} 
                        onChange={(val) => updateCbtQuestion(qIndex, 'correctAnswer', val)} 
                        placeholder={q.questionType === 'single' ? 'A' : 'A, C'} 
                      />
                    </div>
                  )}

                  {q.questionType === 'true-false' && (
                    <div className="space-y-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Correct Answer</span>
                      <div className="flex gap-4">
                        {['True', 'False'].map((tf) => (
                          <label key={tf} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                            <input 
                              type="radio" 
                              name={`tf-${qIndex}`} 
                              checked={q.correctAnswer === tf}
                              onChange={() => updateCbtQuestion(qIndex, 'correctAnswer', tf)}
                              className="text-purple-600"
                            />
                            {tf}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3-COLUMN MOBILE-FRIENDLY MATCHING PAIRS */}
                  {q.questionType === 'matching' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">3-Column Matching Pairs (Up to 4 Rows)</span>
                        <span className="text-[10px] text-amber-400">Left Premise → Middle Drop Zone → Right Option</span>
                      </div>

                      {/* Column Header Hint */}
                      <div className="grid grid-cols-3 gap-2 text-[10px] font-bold uppercase text-slate-500 px-1">
                        <span>Left (Premise)</span>
                        <span className="text-center">Middle (Drop Slot)</span>
                        <span>Right (Match Item)</span>
                      </div>

                      {q.matchingPairs.map((pair, pIdx) => (
                        <div key={pIdx} className="grid grid-cols-3 gap-2 items-center">
                          {/* Left Column: Premise */}
                          <input 
                            type="text"
                            value={pair.leftItem}
                            onChange={(e) => {
                              const newPairs = [...q.matchingPairs];
                              newPairs[pIdx].leftItem = e.target.value;
                              updateCbtQuestion(qIndex, 'matchingPairs', newPairs);
                            }}
                            placeholder={`Premise ${pIdx + 1}`}
                            className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-purple-400"
                          />

                          {/* Middle Column: Empty Drop Slot Indicator */}
                          <div className="flex h-9 items-center justify-center rounded-xl border border-dashed border-purple-500/40 bg-purple-500/5 text-[10px] font-semibold text-purple-300">
                            Drop Slot {pIdx + 1} ↕️
                          </div>

                          {/* Right Column: Match Item */}
                          <input 
                            type="text"
                            value={pair.rightItem}
                            onChange={(e) => {
                              const newPairs = [...q.matchingPairs];
                              newPairs[pIdx].rightItem = e.target.value;
                              updateCbtQuestion(qIndex, 'matchingPairs', newPairs);
                            }}
                            placeholder={`Match ${pIdx + 1}`}
                            className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-purple-400"
                          />
                        </div>
                      ))}
                      <p className="text-[10px] text-slate-400 italic">Learners drag items from the right into the middle drop slot aligned with the correct left premise.</p>
                    </div>
                  )}

                  <Field 
                    label="Explanation Note" 
                    value={q.explanation} 
                    onChange={(val) => updateCbtQuestion(qIndex, 'explanation', val)} 
                    placeholder="Rationale explanation for learners..." 
                    multiline 
                  />
                </div>
              ))}

              {templateData.cbtQuestions.length < 5 && (
                <button 
                  type="button" 
                  onClick={addCbtQuestion}
                  className="w-full rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/10"
                >
                  + Add Another Question ({templateData.cbtQuestions.length}/5)
                </button>
              )}
            </div>
          )}

          <Field label="Key Takeaway" value={form.takeaway} onChange={(value) => setForm({ ...form, takeaway: value })} placeholder="What should learners remember?" multiline />
          
          {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</p>}
          
          <button type="submit" className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-950 hover:scale-[1.01] transition-transform">Publish to Home Feed</button>
        </div>
      </div>
    </form>
  );
}

function CameraView({ videoRef, facingMode, duration, setDuration, isReady, error, isRecording, recordingSeconds, setFacingMode, onCapture }) { 
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 pt-4 sm:pt-8">
      <div className="relative aspect-[9/14] w-full max-w-sm overflow-hidden rounded-[2rem] border border-white/10 bg-slate-900 shadow-2xl">
        <video ref={videoRef} autoPlay muted playsInline className={`absolute inset-0 h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : 'scale-x-100'} ${isReady ? '' : 'opacity-0'}`} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60" />
        {!isReady && <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-xs text-slate-300">{error || 'Starting camera preview...'}</div>}
        <div className="absolute left-4 top-4 rounded-full bg-black/40 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-md">{isRecording ? `REC ${recordingSeconds}s` : 'Camera preview'}</div>
        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-5 text-white">
          <button type="button" onClick={() => setFacingMode((current) => current === 'user' ? 'environment' : 'user')} title="Flip camera"><FlipHorizontal2 size={20} /></button>
          <button type="button" title="Timer"><Timer size={20} /></button>
          <button type="button" title="Filters"><Palette size={20} /></button>
        </div>
        <div className="absolute inset-x-0 bottom-5 flex justify-center">
          <button type="button" onClick={onCapture} className={`flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/90 shadow-xl ${isRecording ? 'bg-white text-rose-600' : 'bg-rose-500 text-white'}`}>{isRecording ? <span className="h-5 w-5 rounded-sm bg-current" /> : <Play size={22} fill="currentColor" />}</button>
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-900/80 p-1">{durations.map((item) => <button key={item} type="button" onClick={() => setDuration(item)} className={`rounded-full px-4 py-2 text-xs font-bold ${duration === item ? 'bg-white text-slate-950' : 'text-slate-400'}`}>{item}</button>)}</div>
    </section>
  ); 
}

function CreateView({ fileInputRef, onSelect }) { 
  const handleFile = (event) => { 
    const file = event.target.files?.[0]; 
    if (file) onSelect({ label: file.name, category: 'Full-Stack Development', description: 'A media lesson uploaded from your device.', media: { type: file.type.startsWith('video') ? 'video' : 'image', url: URL.createObjectURL(file) } }); 
  }; 
  return (
    <section className="mx-auto max-w-xl space-y-7 pt-4 sm:pt-8">
      <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Educational templates</p><h3 className="mt-1 text-2xl font-bold text-white">Create something useful</h3></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {templates.map((template) => { 
          const Icon = template.icon; 
          return (
            <button key={template.id} type="button" onClick={() => onSelect({ templateType: template.id, label: template.label, category: template.category, description: template.description })} className="flex min-h-36 flex-col justify-between rounded-2xl border border-white/10 bg-slate-900/80 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-purple-400/60">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/15 text-purple-200"><Icon size={22} /></span>
              <span>
                <span className="block text-sm font-bold text-white">{template.label}</span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate-400">{template.description}</span>
              </span>
            </button>
          ); 
        })}
      </div>
      <div className="border-t border-slate-800 pt-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Media</p>
        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-slate-700 bg-slate-900/70 p-4 text-left text-slate-300 hover:border-cyan-400">
          <ImagePlus size={23} />
          <span>
            <span className="block text-xs font-bold text-white">Upload a video or image</span>
            <span className="text-[10px] text-slate-400">Use your device media in a structured learning post.</span>
          </span>
          <input ref={fileInputRef} type="file" accept="video/*,image/*" onChange={handleFile} className="hidden" />
        </button>
      </div>
    </section>
  ); 
}

function Field({ label, value, onChange, placeholder, multiline = false }) { 
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      {multiline ? (
        <textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={4} className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20" />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20" />
      )}
    </label>
  ); 
}

function SelectField({ label, value, options, onChange }) { 
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="w-full appearance-none rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-3 pr-10 text-xs font-semibold text-white outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20">
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
      </span>
    </label>
  ); 
}