import { useCallback } from 'react';

// Indonesian voice narration via the browser Speech Synthesis API. Silent when `enabled` is false.
export function useSpeech(enabled = true) {
  const speak = useCallback(
    (text: string) => {
      if (!enabled || typeof speechSynthesis === 'undefined') return;
      speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'id-ID';
      utter.rate = 0.95;
      utter.pitch = 1.15;
      speechSynthesis.speak(utter);
    },
    [enabled],
  );

  return { speak };
}
