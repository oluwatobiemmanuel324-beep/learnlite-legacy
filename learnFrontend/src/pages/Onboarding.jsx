import { useState, useEffect } from 'react';
import API from '../api/axios';
import Logo from '../components/Logo';
import { 
  Check, 
  Plus, 
  Award, 
  ShieldCheck, 
  Layers, 
  BookOpen, 
  CheckCircle2, 
  ArrowRight
} from 'lucide-react';

const POPULAR_SKILLS = [
  'Cybersecurity',
  'Tailoring & Sewing',
  'Software Engineering',
  'UI/UX Design',
  'Fullstack Development',
  'Cloud Infrastructure',
  'Data Science',
  'Digital Marketing',
  'Forex & Financial Trading'
];

export default function Onboarding({ user, onComplete }) {
  const [availableSkills, setAvailableSkills] = useState(POPULAR_SKILLS);
  const [selectedSkill, setSelectedSkill] = useState(POPULAR_SKILLS[0]);
  const [customSkillInput, setCustomSkillInput] = useState('');

  // Skill branching state
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('General Basics');
  const [customBranchInput, setCustomBranchInput] = useState('');
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [addingBranch, setAddingBranch] = useState(false);

  // Instructor Demo Honor Certificate state
  const isInstructor = user?.role === 'INSTRUCTOR';
  const [claimHonorCert, setClaimHonorCert] = useState(isInstructor);
  const [honorTitle, setHonorTitle] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Update default honor title whenever selected skill changes
  useEffect(() => {
    if (selectedSkill) {
      setHonorTitle(`Distinguished ${selectedSkill} Mentor`);
    }
  }, [selectedSkill]);

  // Fetch skill branches from backend whenever selectedSkill changes
  useEffect(() => {
    if (!selectedSkill) return;
    let isMounted = true;
    setLoadingBranches(true);

    API.get(`/onboarding/branches?parentSkill=${encodeURIComponent(selectedSkill)}`)
      .then((res) => {
        if (!isMounted) return;
        if (res.data?.branches && Array.isArray(res.data.branches)) {
          setBranches(res.data.branches);
        } else {
          setBranches([]);
        }
      })
      .catch((err) => {
        console.warn('[Onboarding] Could not fetch branches:', err.message);
        if (isMounted) setBranches([]);
      })
      .finally(() => {
        if (isMounted) setLoadingBranches(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedSkill]);

  const handleSelectSkill = (skill) => {
    setSelectedSkill(skill);
    setSelectedBranch('General Basics');
  };

  const handleAddCustomSkill = (e) => {
    e.preventDefault();
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;

    const exists = availableSkills.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );

    if (!exists) {
      setAvailableSkills([...availableSkills, trimmed]);
    }

    setSelectedSkill(trimmed);
    setSelectedBranch('General Basics');
    setCustomSkillInput('');
  };

  const handleAddCustomBranch = async (e) => {
    e.preventDefault();
    const branchName = customBranchInput.trim();
    if (!branchName || !selectedSkill) return;

    setAddingBranch(true);
    try {
      const res = await API.post('/onboarding/branches', {
        parentSkill: selectedSkill,
        branchName
      });

      if (res.data?.branch) {
        setBranches((prev) => [res.data.branch, ...prev.filter(b => b.branchName.toLowerCase() !== branchName.toLowerCase())]);
        setSelectedBranch(res.data.branch.branchName);
      } else {
        setSelectedBranch(branchName);
      }
      setCustomBranchInput('');
    } catch (err) {
      console.warn('[Onboarding] Error crowd-sourcing branch:', err.message);
      setSelectedBranch(branchName);
      setCustomBranchInput('');
    } finally {
      setAddingBranch(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSkill) {
      setError('Please select a primary skill domain.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const focusAreas = [selectedSkill];
      const payload = {
        fieldOfStudy: selectedSkill,
        focusAreas,
        selectedBranch: selectedBranch || 'General Basics',
        honorCertStatus: claimHonorCert ? 'DEMO' : 'NONE',
        honorTitle: claimHonorCert ? (honorTitle || `Distinguished ${selectedSkill} Mentor`) : null
      };

      const res = await API.post('/onboarding/complete', payload, {
        headers: {
          Authorization: token ? `Bearer ${token}` : undefined
        }
      });

      const updatedUser = res.data?.user || {
        ...user,
        fieldOfStudy: selectedSkill,
        selectedBranch,
        honorCertStatus: claimHonorCert ? 'DEMO' : 'NONE',
        honorTitle: claimHonorCert ? honorTitle : null
      };

      localStorage.setItem('user', JSON.stringify(updatedUser));

      // Trigger background roadmap generation with branch context
      fetch('/api/roadmaps/generate-onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          userId: updatedUser.id,
          courses: [selectedSkill],
          selectedBranch: selectedBranch !== 'General Basics' ? selectedBranch : undefined
        })
      }).catch((err) => console.warn('Background roadmap generation queued:', err.message));

      if (typeof onComplete === 'function') {
        onComplete(updatedUser);
      } else {
        window.location.replace('/');
      }
    } catch (err) {
      console.error('[Onboarding] Submit error:', err);
      const status = err.response?.status;
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to save profile. Please try again.';

      if (status === 401 || errorMsg.toLowerCase().includes('expired') || errorMsg.toLowerCase().includes('token')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.clear();
        alert('Your session has expired. Please log in again.');
        window.location.replace('/');
        return;
      }

      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const studentName = user?.fullName || user?.name || 'Student';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0B0F17] text-slate-100 p-4">
      <div className="w-full max-w-2xl bg-slate-950 border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <Logo showText={false} className="h-12 w-12" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Welcome, {studentName}
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Choose your core domain and crowd-sourced skill branch to curate your learning roadmap and workspace.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs text-center space-y-1">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.replace('/'); }}
              className="underline text-slate-400 hover:text-slate-300 block mx-auto text-[11px]"
            >
              Click here to log in fresh
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* 1. Primary Skill Domain Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                Primary Skill Domain
              </label>
              <span className="text-[11px] text-slate-500">Select one core field</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableSkills.map((skill) => {
                const isSelected = selectedSkill === skill;
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => handleSelectSkill(skill)}
                    className={`p-3 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-slate-900 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate pr-1">{skill}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Custom Skill Domain Input */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customSkillInput}
                onChange={(e) => setCustomSkillInput(e.target.value)}
                placeholder="Or add another skill domain (e.g. Carpentry)..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-slate-600"
              />
              <button
                type="button"
                onClick={handleAddCustomSkill}
                className="bg-slate-900 hover:bg-slate-800 text-slate-200 px-3.5 py-2 rounded-lg text-xs font-semibold transition border border-slate-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* 2. Specialized Skill Branching Section */}
          <div className="border-t border-slate-800 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  Specialized Skill Branch
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Pick general basics or focus on a specialized branch for <span className="text-slate-300 font-semibold">{selectedSkill}</span>.
                </p>
              </div>
              {loadingBranches && (
                <span className="text-[11px] text-slate-500">Loading branches...</span>
              )}
            </div>

            {/* Branch Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* General Basics option */}
              <button
                type="button"
                onClick={() => setSelectedBranch('General Basics')}
                className={`p-3 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between ${
                  selectedBranch === 'General Basics'
                    ? 'bg-slate-900 border-emerald-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div>
                  <div className="text-white font-medium">General Basics</div>
                  <div className="text-[10px] text-slate-500 font-normal">Foundational curriculum for {selectedSkill}</div>
                </div>
                {selectedBranch === 'General Basics' && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </button>

              {/* Crowd-sourced & Verified Branches */}
              {branches.map((branch) => {
                const isSelected = selectedBranch === branch.branchName;
                return (
                  <button
                    key={branch.id || branch.branchName}
                    type="button"
                    onClick={() => setSelectedBranch(branch.branchName)}
                    className={`p-3 rounded-lg border text-xs font-semibold text-left transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-slate-900 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-white font-medium">{branch.branchName}</div>
                      <div className="text-[10px] text-slate-500 font-normal flex items-center gap-1">
                        {branch.isVerified ? (
                          <span className="text-emerald-400 flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Curated
                          </span>
                        ) : (
                          <span>Crowd-sourced ({branch.usageCount || 1} learners)</span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Crowd-source a New Branch Bar */}
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={customBranchInput}
                onChange={(e) => setCustomBranchInput(e.target.value)}
                placeholder={`Crowd-source a branch (e.g. Agbada Embroidery, Penetration Testing)...`}
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-slate-600"
              />
              <button
                type="button"
                onClick={handleAddCustomBranch}
                disabled={addingBranch || !customBranchInput.trim()}
                className="bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 px-3.5 py-2 rounded-lg text-xs font-semibold transition border border-slate-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <span>{addingBranch ? 'Adding...' : 'Add Branch'}</span>
              </button>
            </div>
          </div>

          {/* 3. Instructor Demo Honor Certificate Section */}
          <div className="border-t border-slate-800 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                Instructor Honor Certificate (Demo Hook)
              </label>
              <button
                type="button"
                onClick={() => setClaimHonorCert(!claimHonorCert)}
                className={`text-xs px-2.5 py-1 rounded-lg border transition ${
                  claimHonorCert 
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' 
                    : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
                }`}
              >
                {claimHonorCert ? 'Certificate Attached' : 'Attach Demo Certificate'}
              </button>
            </div>

            {claimHonorCert && (
              <div className="border border-slate-800 bg-slate-900/60 rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold">
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                      <span>Certified Instructor · Honor Badge Hook</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Displays a demo certificate of recognition on your profile and verified roadmaps.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-amber-500/30 text-amber-400 bg-amber-500/10 uppercase">
                    DEMO
                  </span>
                </div>

                <div className="space-y-1 pt-1">
                  <label className="text-[11px] text-slate-400 font-medium">Awarded Honor Title</label>
                  <input
                    type="text"
                    value={honorTitle}
                    onChange={(e) => setHonorTitle(e.target.value)}
                    placeholder="e.g. Distinguished Cybersecurity Mentor"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-slate-600"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. Complete Setup Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading || !selectedSkill}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white py-3 px-4 rounded-lg font-semibold text-xs sm:text-sm transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>Generating Workspace & Curating Roadmaps...</span>
              ) : (
                <>
                  <span>Complete Setup & Start Learning</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
