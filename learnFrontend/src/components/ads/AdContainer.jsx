import { useEffect, useState } from 'react';

const ADSENSE_SCRIPT_ID = 'learnlite-adsense-script';

export default function AdContainer(props) {
  if (props.user?.isPro === true) return null;
  return <AdSlot {...props} />;
}

function AdSlot({
  user,
  adSlot,
  adFormat = 'auto',
  fullWidthResponsive = true,
}) {
  const [hasConsent, setHasConsent] = useState(
    () => localStorage.getItem('learnlite-cookie-consent') === 'accepted'
  );
  const clientId = import.meta.env.VITE_ADSENSE_CLIENT_ID;

  useEffect(() => {
    const handleConsent = () => setHasConsent(
      localStorage.getItem('learnlite-cookie-consent') === 'accepted'
    );
    window.addEventListener('learnlite-cookie-consent', handleConsent);
    return () => window.removeEventListener('learnlite-cookie-consent', handleConsent);
  }, []);

  useEffect(() => {
    if (!hasConsent || !clientId || !adSlot) return;

    const loadAdsense = () => {
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch (error) {
        console.warn('[Ads] AdSense slot initialization failed:', error);
      }
    };

    if (document.getElementById(ADSENSE_SCRIPT_ID)) {
      loadAdsense();
      return;
    }

    const script = document.createElement('script');
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.onload = loadAdsense;
    document.head.appendChild(script);
  }, [adSlot, clientId, hasConsent]);

  if (!hasConsent || !clientId || !adSlot) return null;

  return (
    <aside className="my-4 px-2" aria-label="Sponsored advertisement">
      <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
        Sponsored
      </span>
      <div className="min-h-[90px] overflow-hidden rounded-lg border border-slate-800/60 bg-slate-950/30 p-2">
        <ins
          className="adsbygoogle block"
          style={{ display: 'block' }}
          data-ad-client={clientId}
          data-ad-slot={adSlot}
          data-ad-format={adFormat}
          data-full-width-responsive={fullWidthResponsive ? 'true' : 'false'}
        />
      </div>
    </aside>
  );
}
