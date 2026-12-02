// Zod schemas: the exact shape every request must have. Checked BEFORE any work is done.
import { z } from 'zod';
import { INTERVIEW_TYPES, LANGUAGES } from '../shared/types.js';

const model = z.string().trim().min(1, 'Please choose an AI model.').max(120);
const language = z.enum(LANGUAGES, { message: 'Language must be "en" or "de".' });
const type = z.enum(INTERVIEW_TYPES, { message: 'Unknown interview type.' });
const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);

export const questionsRequest = z.object({
  resumeText: z.string().trim().min(50, 'Please upload a resume with at least 50 characters of text.').max(20000, 'The resume text is too long (max 20,000 characters).'),
  jobDescription: optionalText(8000),
  type,
  role: optionalText(100),
  company: optionalText(100),
  language,
  count: z.coerce.number().int().min(3).max(10).default(6),
  model,
});

export const followUpRequest = z.object({
  question: z.string().trim().min(5).max(600),
  answer: z.string().trim().min(1, 'There is no answer to follow up on.').max(5000),
  type,
  language,
  model,
});

const record = z.object({
  question: z.string().max(600),
  category: z.string().max(60),
  answer: z.string().max(5000),
  skipped: z.boolean(),
  followUp: z.object({ question: z.string().max(400), answer: z.string().max(5000) }).optional(),
  seconds: z.number().min(0).max(3600),
});

export const evaluateRequest = z.object({
  records: z.array(record).min(1).max(12),
  type,
  role: optionalText(100),
  company: optionalText(100),
  language,
  model,
});

export const sessionCreate = z.object({
  language,
  interview_type: type,
  target_role: z.string().trim().max(100).nullable(),
  target_company: z.string().trim().max(100).nullable(),
  model,
  duration_seconds: z.number().int().min(0).max(7200),
  overall_score: z.number().int().min(0).max(100),
  answer_quality: z.number().int().min(0).max(100),
  completion: z.number().int().min(0).max(100),
  delivery: z.record(z.string(), z.unknown()),
  summary: z.record(z.string(), z.unknown()),
  items: z.array(z.record(z.string(), z.unknown())).max(12),
});

export const sessionListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.string().datetime({ offset: true, message: 'Invalid cursor.' }).optional(),
});

export const idParams = z.object({ id: z.string().uuid('Invalid interview ID.') });
