import { useState } from 'react';
import API from '../api/axios';
import Logo from '../components/Logo';

const INITIAL_COURSES = [
  'Cybersecurity',
  'Software Engineering',
  'Data Science',
  'UI/UX Design',
  'Fullstack Development',
  'Cloud Infrastructure'
];

export default function Onboarding({ user, onComplete }) {
  const [availableCourses, setAvailableCourses] = useState(INITIAL_COURSES);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [customCourseInput, setCustomCourseInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleCourse = (course) => {
    if (selectedCourses.includes(course)) {
      setSelectedCourses(selectedCourses.filter((c) => c !== course));
    } else {
      setSelectedCourses([...selectedCourses, course]);
    }
  };

  const handleAddCustomCourse = (e) => {
    e.preventDefault();
    const trimmed = customCourseInput.trim();
    if (!trimmed) return; // Fixed: only return if empty

    // Check if it already exists (case-insensitive check)
    const exists = availableCourses.some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );

    if (!exists) {
      setAvailableCourses([...availableCourses, trimmed]);
    }

    // Automatically select it if not already selected
    if (!selectedCourses.includes(trimmed)) {
      setSelectedCourses([...selectedCourses, trimmed]);
    }

    setCustomCourseInput('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedCourses.length === 0) {
      setError('Please select at least one field of study.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const fieldOfStudyString = JSON.stringify(selectedCourses);
      
      const res = await API.post('/onboarding/complete', {
        fieldOfStudy: fieldOfStudyString,
        focusAreas: selectedCourses
      }, {
        headers: {
          Authorization: token ? `Bearer ${token}` : undefined
        }
      });

      if (res.data?.user) {
        localStorage.setItem('user', JSON.stringify(res.data.user));
      }

      // Fire-and-forget background roadmap generation (non-blocking)
      fetch('/api/roadmaps/generate-onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: token ? `Bearer ${token}` : '' },
        body: JSON.stringify({ userId: res.data.user?.id, courses: selectedCourses })
      }).catch(err => console.warn('Background roadmap generation queued:', err.message));

      if (typeof onComplete === 'function') {
        onComplete(res.data.user);
      } else {
        window.location.href = '/dashboard'; // Force clean transition
      }
    } catch (err) {
      console.error('Onboarding submit error:', err);
      const status = err.response?.status;
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to save your profile. Please try again.';

      // If token is expired or unauthorized, clear storage and send back to login
      if (status === 401 || errorMsg.toLowerCase().includes('expired') || errorMsg.toLowerCase().includes('token')) {
        localStorage.clear();
        alert('Your session has expired. Please log in again.');
        window.location.href = '/login';
        return;
      }

      setError(`DEBUG ERROR: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const studentName = user?.fullName || user?.name || 'Student';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-4">
      <div className="bg-slate-900 p-8 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-lg space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <Logo showText={false} className="h-14 w-14" />
          </div>
          <h2 className="text-2xl font-bold text-white">Welcome, {studentName}</h2>
          <p className="text-xs text-slate-400">
            Select your primary fields of study so we can curate your custom learning roadmap and feed.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-xl text-xs text-center break-words space-y-2">
            <p>{error}</p>
            <button
              onClick={() => { localStorage.clear(); window.location.href = '/login'; }}
              className="underline font-bold text-indigo-400 hover:text-indigo-300 block mx-auto pt-1"
            >
              Click here to Log In Fresh
            </button>
          </div>
        )}

        {/* Onboarding Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Select Your Focus Areas (Choose one or more)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {availableCourses.map((course) => {
                const isSelected = selectedCourses.includes(course);
                return (
                  <button
                    key={course}
                    type="button"
                    onClick={() => toggleCourse(course)}
                    className={`p-3 rounded-xl border text-xs font-bold text-left transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-600/10'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span className="truncate pr-2">{course}</span>
                    <span>{isSelected ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Course Input Bar */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Add a Custom Course or Field
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customCourseInput}
                onChange={(e) => setCustomCourseInput(e.target.value)}
                placeholder="e.g. Business administration..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAddCustomCourse}
                className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition border border-slate-700"
              >
                Add
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || selectedCourses.length === 0}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white p-3.5 rounded-xl font-bold text-sm transition shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2"
          >
            {loading ? (
              <span>Generating Your Workspace...</span>
            ) : (
              <span>Complete Setup & Start Learning</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}