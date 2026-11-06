export const MAX_ACTIVE_COURSES = 4;

export const TIER_BADGES = {
  explorer: { label: 'Explorer', shape: '▲', className: 'text-slate-300 bg-slate-700/60 border-slate-600' },
  scholar: { label: 'Scholar', shape: '◆', className: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30' },
  master: { label: 'Master', shape: '⬢', className: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  legend: { label: 'Legend', shape: '⬟', className: 'text-fuchsia-300 bg-fuchsia-500/10 border-fuchsia-500/30' },
};

export function getActiveCourses(user) {
  const source = user?.activeCourses || user?.courses || user?.focusAreas || user?.fieldOfStudy;
  let courses = source;

  if (typeof courses === 'string') {
    try {
      courses = JSON.parse(courses);
    } catch {
      courses = courses.split('/');
    }
  }

  if (!Array.isArray(courses)) courses = courses ? [courses] : [];

  return [...new Set(courses.map((course) => String(course).trim()).filter(Boolean))]
    .slice(0, MAX_ACTIVE_COURSES);
}

export function isProUser(user) {
  const tier = String(user?.subscriptionTier || user?.subscription?.tier || user?.plan || '').toLowerCase();
  return Boolean(user?.isPro || user?.subscription?.isPro || ['pro', 'premium'].includes(tier));
}

export function getTierBadge(user) {
  const tier = String(user?.tier || user?.level || 'explorer').toLowerCase();
  return TIER_BADGES[tier] || TIER_BADGES.explorer;
}
