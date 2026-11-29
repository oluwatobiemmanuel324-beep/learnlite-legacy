import { useEffect, useState } from 'react';
import API from '../api/axios';
import { Award, ShieldCheck, Users, BookOpen, Activity, ArrowRight, Layers } from 'lucide-react';

export default function InstructorDirectory() {
  const [instructors, setInstructors] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/v1/instructor/directory')
      .then(({ data }) => setInstructors(data.instructors || []))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Unable to load instructors.'))
      .finally(() => setLoading(false));
  }, []);

  const joinGroup = async (token) => {
    if (!token) return;
    try {
      await API.post(`/v1/mentor/secure-channel/${token}/join`);
      window.location.assign(`/mentor/${token}/chat`);
    } catch (requestError) {
      if (requestError.response?.status === 404) {
        window.location.replace('/explore/instructors');
      } else {
        setError(requestError.response?.data?.message || 'Unable to join this group.');
      }
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 p-4">
      <header className="border-b border-slate-800 pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Verified Instructors</h1>
        <p className="mt-1 text-xs text-slate-400">
          Learn from verified mentors, explore crowd-sourced skill specializations, and join private channels.
        </p>
      </header>

      {error && (
        <div className="border border-red-500/30 bg-red-500/10 p-3 rounded-lg text-xs text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">Loading instructors directory...</div>
      ) : instructors.length === 0 ? (
        <div className="border border-slate-800 bg-slate-950 p-8 rounded-lg text-center text-xs text-slate-500">
          No verified instructors found. Check back soon.
        </div>
      ) : (
        <div className="grid gap-3">
          {instructors.map((instructor) => {
            const groupToken = instructor.group?.channelUrl?.split('/').pop();
            const hasHonorCert = instructor.honorCertStatus === 'DEMO' || instructor.honorCertStatus === 'REGISTERED';

            return (
              <article
                key={instructor.id}
                className="border border-slate-800 bg-slate-950 rounded-xl p-5 transition hover:border-slate-700"
              >
                <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 font-bold text-slate-300 text-sm">
                      {instructor.fullName?.[0] || 'I'}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-white truncate">{instructor.fullName}</h2>
                        
                        {hasHonorCert && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/30 bg-amber-500/10 text-[10px] font-medium text-amber-300">
                            <Award className="w-3 h-3 text-amber-400" />
                            <span>{instructor.honorTitle || 'Certified Mentor'}</span>
                          </span>
                        )}

                        {instructor.selectedBranch && instructor.selectedBranch !== 'General Basics' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-[10px] font-medium text-emerald-300">
                            <Layers className="w-3 h-3 text-emerald-400" />
                            <span>{instructor.selectedBranch}</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400">
                        {instructor.fieldOfStudy || instructor.group?.domain || 'General Skill Instruction'}
                      </p>

                      <p className="line-clamp-2 text-xs text-slate-400 font-normal">
                        {instructor.bio || 'Sharing practical learning paths and crowd-sourced skills on LearnLite.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-slate-500" />
                          <span>{instructor.group?.memberCount || 0} members</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <BookOpen className="w-3 h-3 text-slate-500" />
                          <span>{instructor.approvedRoadmaps?.length || 0} roadmaps</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Activity className="w-3 h-3 text-slate-500" />
                          <span>Score {instructor.group?.activityScore || 0}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="sm:self-center shrink-0">
                    {groupToken ? (
                      <button
                        type="button"
                        onClick={() => joinGroup(groupToken)}
                        className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition flex items-center gap-1.5"
                      >
                        <span>Join Group</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500 px-3 py-1.5 border border-slate-800 rounded-lg">
                        Channel Private
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
