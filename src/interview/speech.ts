// Voice in and voice out, using the browser's Web Speech API.
//   Speech recognition (speech -> text): Chrome and Edge. Language: en-US or de-DE.
//   Speech synthesis (text -> speech): most browsers.
import type { Language } from '../../shared/types';

const LOCALE: Record<Language, string> = { en: 'en-US', de: 'de-DE' };

type SR = any; // the Web Speech API has no official TypeScript types yet
const getRecognitionClass = (): SR | null =>
  typeof window === 'undefined' ? null : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null);

export const speechRecognitionSupported = () => Boolean(getRecognitionClass());

/**
 * A recognizer that keeps listening until stop() is called.
 * Browsers stop "continuous" recognition after silence, so we restart it automatically,
 * but only while `wanted` is true (otherwise stop() would restart it again).
 */
export function createRecognizer(language: Language, handlers: { onFinal: (text: string) => void; onInterim: (text: string) => void; onError: (code: string) => void }) {
  const Recognition = getRecognitionClass();
  if (!Recognition) return null;
  let wanted = false;
  let rec: SR | null = null;

  const start = () => {
    rec = new Recognition();
    rec.lang = LOCALE[language];
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) handlers.onFinal(text.trim());
        else interim += text;
      }
      handlers.onInterim(interim.trim());
    };
    rec.onerror = (e: any) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') handlers.onError(e.error);
      if (e.error === 'not-allowed') wanted = false;
    };
    rec.onend = () => {
      if (wanted) {
        try {
          start();
        } catch {
          /* ignore */
        }
      }
    };
    rec.start();
  };

  return {
    start() {
      if (wanted) return;
      wanted = true;
      start();
    },
    stop() {
      wanted = false; // must be set BEFORE stop(), so onend does not restart it
      try {
        rec?.stop();
      } catch {
        /* ignore */
      }
      handlers.onInterim('');
    },
    get listening() {
      return wanted;
    },
  };
}

/** Reads text aloud in the interview language. Resolves when finished (or at once if unsupported). */
export function speak(text: string, language: Language, onStart?: () => void): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return resolve();
    window.speechSynthesis.cancel();
    // Safety net: Chrome sometimes never fires "end" (no voices, long text, tab in background).
    // We never wait longer than the text could take to read (~2.5 words/second) + 3 seconds.
    const words = text.split(/\s+/).length;
    const safety = setTimeout(resolve, (words / 2.5 + 3) * 1000);
    const done = () => {
      clearTimeout(safety);
      resolve();
    };
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = LOCALE[language];
    utter.rate = 0.97;
    const voices = window.speechSynthesis.getVoices();
    const voice =
      voices.find((v) => v.lang === LOCALE[language] && /google|natural|premium/i.test(v.name)) ??
      voices.find((v) => v.lang === LOCALE[language]) ??
      voices.find((v) => v.lang.startsWith(language));
    if (voice) utter.voice = voice;
    utter.onstart = () => onStart?.();
    utter.onend = done;
    utter.onerror = done;
    window.speechSynthesis.speak(utter);
  });
}

export function stopSpeaking() {
  if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
}
