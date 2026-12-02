// Simple, honest numbers about HOW someone spoke, calculated from the transcript.
import type { Language, SpeechStats } from './types';

// Common filler words. Multi-word fillers are matched as phrases.
export const FILLERS: Record<Language, string[]> = {
  en: ['um', 'uh', 'erm', 'like', 'you know', 'basically', 'actually', 'kind of', 'sort of', 'i mean'],
  de: ['äh', 'ähm', 'öh', 'halt', 'sozusagen', 'quasi', 'eigentlich', 'irgendwie', 'also'],
};

export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Counts filler words and phrases, case-insensitive, whole words only. */
export function countFillers(text: string, language: Language): number {
  const lower = ` ${text.toLowerCase().replace(/[.,!?;:()"]/g, ' ')} `;
  let count = 0;
  for (const filler of FILLERS[language]) {
    const pattern = new RegExp(`(?<=\\s)${filler.replace(/\s+/g, '\\s+')}(?=\\s)`, 'g');
    count += lower.match(pattern)?.length ?? 0;
  }
  return count;
}

/** Combines all answers into one set of speech numbers. */
export function speechStats(answers: { text: string; seconds: number }[], language: Language): SpeechStats {
  const spoken = answers.filter((a) => a.text.trim());
  const words = spoken.reduce((sum, a) => sum + countWords(a.text), 0);
  const seconds = spoken.reduce((sum, a) => sum + a.seconds, 0);
  const fillerCount = spoken.reduce((sum, a) => sum + countFillers(a.text, language), 0);
  return {
    words,
    wordsPerMinute: seconds >= 10 && words > 0 ? Math.round((words / seconds) * 60) : null,
    fillerCount,
    fillerPer100Words: words > 0 ? Math.round((fillerCount / words) * 1000) / 10 : null,
  };
}
