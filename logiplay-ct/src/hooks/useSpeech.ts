import { useCallback, useEffect } from 'react';

function cancelSpeech() {
  if (typeof speechSynthesis === 'undefined') return;
  try {
    speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

// Indonesian voice narration via browser Speech Synthesis API.
// Automatically cancels on mute, tab hide, page exit, or unmount.
export function useSpeech(enabled = true) {
  const stop = useCallback(() => {
    cancelSpeech();
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!enabled || typeof speechSynthesis === 'undefined') return;
      cancelSpeech();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'id-ID';
      utter.rate = 0.95;
      utter.pitch = 1.15;
      speechSynthesis.speak(utter);
    },
    [enabled],
  );

  // Immediately stop narration when muted or unmounted.
  useEffect(() => {
    if (!enabled) cancelSpeech();
    return () => cancelSpeech();
  }, [enabled]);

  // Immediately stop narration if the user switches tabs or leaves the page.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const onVisibility = () => {
      if (document.hidden) cancelSpeech();
    };
    window.addEventListener('pagehide', cancelSpeech);
    window.addEventListener('beforeunload', cancelSpeech);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', cancelSpeech);
      window.removeEventListener('beforeunload', cancelSpeech);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { speak, stop };
}
