import { useEffect, useState } from 'react';

const ADSENSE_SCRIPT_ID = 'learnlite-adsense-script';
const ADSENSE_CLIENT_ID = import.meta.env.VITE_ADSENSE_CLIENT_ID || 'ca-pub-9257357816033021';
const SLOT_BY_TYPE = {
  sidebar: import.meta.env.VITE_ADSENSE_SIDEBAR_SLOT || import.meta.env.VITE_ADSENSE_FEED_SLOT,
  inFeed: import.meta.env.VITE_ADSENSE_FEED_SLOT,
};

export default function AdContainer({ type = 'inFeed', user }) {
  const adSlot = SLOT_BY_TYPE[type];
  const isEligible = Boolean(user && user.isPro !== true && user.role === 'LEARNER');
  const [hasConsent, setHasConsent] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem('learnlite-cookie-consent') === 'accepted'
  );

  useEffect(() => {
    const handleConsent = () => setHasConsent(localStorage.getItem('learnlite-cookie-consent') === 'accepted');
    window.addEventListener('learnlite-cookie-consent', handleConsent);
    return () => window.removeEventListener('learnlite-cookie-consent', handleConsent);
  }, []);

  useEffect(() => {
    if (!isEligible || !hasConsent || !adSlot || document.getElementById(ADSENSE_SCRIPT_ID)) return;
    const script = document.createElement('script');
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT_ID)}`;
    document.head.appendChild(script);
  }, [adSlot, hasConsent, isEligible]);

  useEffect(() => {
    if (!isEligible || !hasConsent || !adSlot) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch (error) {
      console.warn('[Ads] AdSense slot initialization failed:', error);
    }
  }, [adSlot, hasConsent, isEligible]);

  if (!isEligible || !hasConsent || !adSlot) return null;

  return (
    <aside className={`relative my-4 bg-transparent border border-slate-800/80 rounded-xl p-3 ${type === 'sidebar' ? 'min-h-[250px]' : 'min-h-[90px]'}`} aria-label="Sponsored advertisement">
      <span className="absolute right-3 top-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Sponsored</span>
      <ins
        className="adsbygoogle block pt-4"
        style={{ display: 'block', minHeight: type === 'sidebar' ? 250 : 90 }}
        data-ad-client={ADSENSE_CLIENT_ID}
        data-ad-slot={adSlot}
        data-ad-format={type === 'sidebar' ? 'rectangle' : 'auto'}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
