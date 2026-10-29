import { useEffect, useRef } from 'react';

const TEN_MINUTES_MS = 10 * 60 * 1000;

export function useAutoLogout(onLogout) {
  const timerRef = useRef(null);

  const resetTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      console.warn('Inactivity limit reached (10 mins). Logging out user...');
      onLogout();
    }, TEN_MINUTES_MS);
  };

  useEffect(() => {
    // Events that count as active user engagement
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

    const handleUserActivity = () => resetTimer();

    // Attach global window listeners
    events.forEach((event) => window.addEventListener(event, handleUserActivity));

    // Initialize timer on load
    resetTimer();

    // Cleanup listeners on unmount
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((event) => window.removeEventListener(event, handleUserActivity));
    };
  }, []);
}