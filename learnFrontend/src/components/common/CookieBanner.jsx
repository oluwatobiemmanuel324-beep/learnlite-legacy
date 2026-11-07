import { useState } from 'react';

export default function CookieBanner({ user }) {
  const isAdFree = Boolean(user?.isPro || user?.role === 'ELITE_BUILDER');
  const [visible, setVisible] = useState(() => (
    !isAdFree && localStorage.getItem('learnlite-cookie-consent') !== 'accepted'
  ));

  if (isAdFree || !visible) return null;

  const acceptCookies = () => {
    localStorage.setItem('learnlite-cookie-consent', 'accepted');
    setVisible(false);
    window.dispatchEvent(new Event('learnlite-cookie-consent'));
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-[70] mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-950/95 p-4 text-slate-200 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs leading-relaxed text-slate-300">
        LearnLite uses cookies to keep the site working and to support relevant Google AdSense advertising.
        <a href="/privacy" className="ml-1 font-semibold text-slate-200 underline hover:text-white">
          Read our privacy policy
        </a>
        <a href="/terms" className="ml-3 font-semibold text-slate-300 underline hover:text-white">
          Terms
        </a>
      </p>
      <button
        type="button"
        onClick={acceptCookies}
        className="shrink-0 rounded-lg bg-slate-200 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white"
      >
        Accept
      </button>
    </div>
  );
}
