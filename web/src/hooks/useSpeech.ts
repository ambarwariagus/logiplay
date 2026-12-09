import { useCallback } from 'react';

// Indonesian voice narration via the browser Speech Synthesis API.
export function useSpeech() {
  const speak = useCallback((text: string) => {
    if (typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 0.95;
    utter.pitch = 1.15;
    speechSynthesis.speak(utter);
  }, []);

  return { speak };
}