// AI models sometimes wrap JSON in ```code fences``` or add a sentence around it.
// These helpers cut out the JSON part and check it with a Zod schema.
import type { ZodType } from 'zod';

export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const starts = [cleaned.indexOf('{'), cleaned.indexOf('[')].filter((i) => i >= 0);
  if (!starts.length) throw new Error('No JSON found');
  const start = Math.min(...starts);
  const end = cleaned[start] === '{' ? cleaned.lastIndexOf('}') : cleaned.lastIndexOf(']');
  if (end <= start) throw new Error('Incomplete JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

export function parseAiJson<T>(text: string, schema: ZodType<T>): T | null {
  try {
    const result = schema.safeParse(extractJson(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
