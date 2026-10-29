import React, { useState, useEffect } from 'react';
import axios from 'axios';
import StageLearningModal from '../components/StageLearningModal';

export default function Explore({ userCourses }) {
  let parsedCourses = ['Cybersecurity', 'Software Engineering'];
  try {
    if (typeof userCourses === 'string') {
      parsedCourses = JSON.parse(userCourses);
    } else if (Array.isArray(userCourses)) {
      parsedCourses = userCourses;
    }
  } catch (e) {
    if (userCourses) parsedCourses = [userCourses];
  }

  const [activeCourse, setActiveCourse] = useState(parsedCourses[0] || 'Cybersecurity');
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // State to handle the active interactive learning modal popup
  const [selectedStage, setSelectedStage] = useState(null);

  // Fetch live roadmaps via Vite proxy (works locally and on mobile network)
  useEffect(() => {
    const fetchRoadmaps = async () => {
      try {
        const res = await axios.get('/api/explore/topics');
        if (res.data.success) {
          setRoadmaps(res.data.roadmaps);
        }
      } catch (err) {
        console.error('Failed to fetch roadmaps:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRoadmaps();
  }, []);

  // Flexible roadmap lookup matching the active course tab (case-insensitive & partial match)
  const activeRoadmap = roadmaps.find((r) => {
    const dbName = r.courseName?.toLowerCase().trim() || '';
    const currentTab = activeCourse?.toLowerCase().trim() || '';
    return dbName.includes(currentTab) || currentTab.includes(dbName);
  });

  const stages = activeRoadmap?.stages || [];
  const filteredStages = stages.filter((stage) =>
    stage.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-4 md:p-8 text-slate-100 min-h-screen bg-slate-950 space-y-8 relative">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Explore Courses & Roadmaps</h1>
          <p className="text-slate-400 text-xs md:text-sm mt-1">Your AI-generated learning milestones based on your selected interests.</p>
        </div>
        
        {/* Search Input */}
        <div className="w-full md:w-80">
          <input
            type="text"
            placeholder={`Search stages in ${activeCourse}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition text-white"
          />
        </div>
      </div>

      {/* Student's Enrolled Course Switcher Pills */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-5">
        {parsedCourses.map((course) => (
          <button
            key={course}
            onClick={() => {
              setActiveCourse(course);
              setSearchTerm('');
            }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeCourse === course
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            📚 {course}
          </button>
        ))}
      </div>

      {/* Roadmap Stages Display */}
      {loading ? (
        <div className="py-20 text-center text-slate-500">Loading your generated roadmaps...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredStages.length > 0 ? (
            filteredStages.map((stage, index) => (
              <div 
                key={stage.id || index}
                className="bg-slate-900/80 border border-slate-800/80 p-6 rounded-2xl shadow-xl flex flex-col justify-between hover:border-indigo-500/50 transition-all group"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs px-3 py-1 bg-indigo-500/10 text-indigo-400 font-semibold rounded-full border border-indigo-500/20">
                      Stage {stage.stageOrder || index + 1}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">🎯 Active Track</span>
                  </div>
                  
                  <h3 className="text-lg md:text-xl font-bold group-hover:text-indigo-400 transition">{stage.title}</h3>
                  
                  {/* Clean short summary/keyTopics preview instead of massive text dumps */}
                  <p className="text-slate-400 text-xs md:text-sm leading-relaxed line-clamp-3">
                    {stage.keyTopics || `Master core concepts, practical workflows, and industry standards for this milestone in ${activeCourse}.`}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/60 flex items-center justify-between">
                  <div className="text-xs text-slate-500 space-x-3 font-semibold">
                    <span>⚡ 100 XP</span>
                  </div>
                  
                  <button 
                    onClick={() => setSelectedStage(stage)}
                    className="px-4 py-2 bg-indigo-600/25 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-indigo-500/30 cursor-pointer"
                  >
                    Start Stage 🚀
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-16 text-center text-slate-500">
              <p className="text-base">No roadmap stages found for {activeCourse} yet. Try re-saving your onboarding preferences!</p>
            </div>
          )}
        </div>
      )}

      {/* Interactive In-App Learning Modal Popup */}
      {selectedStage && (
        <StageLearningModal
          stage={selectedStage}
          courseName={activeCourse}
          onClose={() => setSelectedStage(null)}
          onCompleteStage={(stageId) => {
            console.log(`Stage ${stageId} successfully completed! XP credited.`);
          }}
        />
      )}
    </div>
  );
}