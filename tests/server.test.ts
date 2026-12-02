import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeApp, RESUME } from './helpers';
import { AppError } from '../server/errors';

const auth = { Authorization: 'Bearer good' };
const questionsBody = { resumeText: RESUME, type: 'technical', language: 'en', count: 3, model: 'free/model:free' };
const threeQuestions = JSON.stringify({
  questions: [
    { q: 'Tell me about your React project.', category: 'Project' },
    { q: 'How did you use Supabase?', category: 'Technical' },
    { q: 'How do you debug a slow API?', category: 'Problem solving' },
    { q: 'Extra question that should be cut.', category: 'Extra' },
  ],
});

describe('basics', () => {
  it('/api/config shows which Supabase host the server uses, never the key', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/config');
    expect(res.body.supabaseKeySet).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('"y"');
  });

  it('health check works without login', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('unknown API routes return the standard JSON error', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND' });
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('broken JSON gives a clear 400', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/interview/questions').set(auth).set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('POST /api/interview/questions', () => {
  it('needs a login', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/interview/questions').send(questionsBody);
    expect(res.status).toBe(401);
  });

  it('rejects an invalid login token', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/api/interview/questions').set('Authorization', 'Bearer bad').send(questionsBody);
    expect(res.status).toBe(401);
  });

  it('validates the input (resume too short)', async () => {
    const { app, complete } = makeApp();
    const res = await request(app).post('/api/interview/questions').set(auth).send({ ...questionsBody, resumeText: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/resume/i);
    expect(complete).not.toHaveBeenCalled();
  });

  it('only allows free models', async () => {
    const { app, complete } = makeApp();
    const res = await request(app).post('/api/interview/questions').set(auth).send({ ...questionsBody, model: 'paid/model' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('MODEL_NOT_ALLOWED');
    expect(complete).not.toHaveBeenCalled();
  });

  it('stops at the daily limit', async () => {
    const { app, complete } = makeApp({ used: 30, dailyLimit: 30 });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('DAILY_LIMIT');
    expect(complete).not.toHaveBeenCalled();
  });

  it('returns exactly the requested number of questions and counts usage', async () => {
    const { app, logUsage } = makeApp({ aiReplies: ['```json\n' + threeQuestions + '\n```'] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(3);
    expect(res.body.questions[0]).toEqual({ q: 'Tell me about your React project.', category: 'Project' });
    expect(logUsage).toHaveBeenCalledTimes(1);
    expect(res.headers['x-usage-remaining']).toBe('29');
  });

  it('retries once when the AI returns broken JSON', async () => {
    const { app, complete } = makeApp({ aiReplies: ['Sure! Here are questions:', threeQuestions] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(200);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('gives a clear error if the AI fails twice', async () => {
    const { app } = makeApp({ aiReplies: ['nope', 'still nope'] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_BAD_OUTPUT');
  });

  it('switches to a backup model when the chosen one is busy', async () => {
    const busy = new AppError(503, 'AI_BUSY', 'busy');
    const { app, complete } = makeApp({ aiReplies: [busy, threeQuestions], fallbackModels: ['backup/model:free', 'paid/not-free'] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(200);
    expect(res.body.model).toBe('backup/model:free');
    expect(complete.mock.calls.map((c) => (c as any)[0].model)).toEqual(['free/model:free', 'backup/model:free']);
  });

  it('does not switch models for errors another model cannot fix (bad key)', async () => {
    const badKey = new AppError(502, 'AI_KEY_INVALID', 'bad key');
    const { app, complete } = makeApp({ aiReplies: [badKey], fallbackModels: ['backup/model:free'] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_KEY_INVALID');
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('strict mode (evaluation lab) never switches models', async () => {
    const busy = new AppError(503, 'AI_BUSY', 'busy');
    const { app, complete } = makeApp({ aiReplies: [busy], fallbackModels: ['backup/model:free'] });
    const res = await request(app)
      .post('/api/interview/evaluate')
      .set(auth)
      .send({ records: [{ question: 'Q?', category: 'x', answer: 'An answer', skipped: false, seconds: 10 }], strictModel: true, type: 'hr', language: 'en', model: 'free/model:free' });
    expect(res.status).toBe(503);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('reports "busy" when every model is busy, and counts usage only once', async () => {
    const busy = new AppError(503, 'AI_BUSY', 'busy');
    const { app, logUsage } = makeApp({ aiReplies: [busy, busy], fallbackModels: ['backup/model:free'] });
    const res = await request(app).post('/api/interview/questions').set(auth).send(questionsBody);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_BUSY');
    expect(logUsage).toHaveBeenCalledTimes(1);
  });

  it('puts the language rule and the fenced resume into the prompt', async () => {
    const { app, complete } = makeApp({ aiReplies: [threeQuestions] });
    await request(app).post('/api/interview/questions').set(auth).send({ ...questionsBody, language: 'de', jobDescription: 'React developer, Stuttgart' });
    const { messages } = (complete.mock.calls[0] as any)[0];
    expect(messages[0].content).toMatch(/Deutsch/);
    expect(messages[1].content).toContain('<<<RESUME');
    expect(messages[1].content).toContain('<<<JOB_DESCRIPTION');
  });
});

describe('POST /api/interview/followup', () => {
  const body = { question: 'Tell me about a conflict.', answer: 'I had one once.', type: 'behavioural', language: 'en', model: 'free/model:free' };

  it('returns a follow-up question', async () => {
    const { app } = makeApp({ aiReplies: ['{"followUp":"What exactly did you do to resolve it?"}'] });
    const res = await request(app).post('/api/interview/followup').set(auth).send(body);
    expect(res.status).toBe(200);
    expect(res.body.followUp).toBe('What exactly did you do to resolve it?');
  });

  it('returns null when the answer was complete or the AI output is unusable', async () => {
    const { app } = makeApp({ aiReplies: ['{"followUp":null}', 'garbage'] });
    const a = await request(app).post('/api/interview/followup').set(auth).send(body);
    const b = await request(app).post('/api/interview/followup').set(auth).send(body);
    expect(a.body.followUp).toBeNull();
    expect(b.body.followUp).toBeNull();
  });
});

describe('POST /api/interview/evaluate', () => {
  const records = [
    { question: 'Q1', category: 'A', answer: 'A good answer about React.', skipped: false, seconds: 40 },
    { question: 'Q2', category: 'B', answer: '', skipped: true, seconds: 0 },
  ];
  const body = { records, type: 'technical', language: 'en', model: 'free/model:free' };
  const evaluation = {
    answers: [
      { index: 0, scores: { relevance: 8, structure: 7, specificity: '6', communication: 8 }, feedback: 'Good.', tip: 'Add numbers.' },
      { index: 1, scores: { relevance: 5, structure: 5, specificity: 5, communication: 5 }, feedback: 'x', tip: 'y' },
      { index: 7, scores: { relevance: 5, structure: 5, specificity: 5, communication: 5 }, feedback: 'x', tip: 'y' },
    ],
    summary: { strengths: ['Clear'], weaknesses: ['Few numbers'], improvements: ['Use STAR'], verdict: 'Solid start.' },
  };

  it('returns ratings only for answered, existing questions', async () => {
    const { app } = makeApp({ aiReplies: [JSON.stringify(evaluation)] });
    const res = await request(app).post('/api/interview/evaluate').set(auth).send(body);
    expect(res.status).toBe(200);
    expect(res.body.answers).toHaveLength(1);
    expect(res.body.answers[0].scores.specificity).toBe(6);
    expect(res.body.summary.verdict).toBe('Solid start.');
  });

  it('refuses when nothing was answered, without an AI call', async () => {
    const { app, complete } = makeApp();
    const res = await request(app)
      .post('/api/interview/evaluate')
      .set(auth)
      .send({ ...body, records: [{ ...records[1] }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOTHING_TO_RATE');
    expect(complete).not.toHaveBeenCalled();
  });

  it('rejects scores outside 1-10', async () => {
    const bad = { ...evaluation, answers: [{ ...evaluation.answers[0], scores: { relevance: 11, structure: 7, specificity: 6, communication: 8 } }] };
    const { app } = makeApp({ aiReplies: [JSON.stringify(bad), JSON.stringify(bad)] });
    const res = await request(app).post('/api/interview/evaluate').set(auth).send(body);
    expect(res.status).toBe(502);
  });
});

describe('/api/sessions', () => {
  const session = {
    language: 'en',
    interview_type: 'technical',
    target_role: 'Frontend Developer',
    target_company: null,
    model: 'free/model:free',
    duration_seconds: 600,
    overall_score: 72,
    answer_quality: 70,
    completion: 80,
    delivery: { eyeContactPct: 80 },
    summary: { verdict: 'Good' },
    items: [{ question: 'Q1' }],
  };

  it('saves, lists, reads and deletes, only for the owner', async () => {
    const { app } = makeApp();
    const created = await request(app).post('/api/sessions').set(auth).send(session);
    expect(created.status).toBe(201);
    const id = created.body.id;

    const list = await request(app).get('/api/sessions').set(auth);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.nextCursor).toBeNull();

    const other = await request(app).get(`/api/sessions/${id}`).set('Authorization', 'Bearer other');
    expect(other.status).toBe(404);

    const one = await request(app).get(`/api/sessions/${id}`).set(auth);
    expect(one.body.overall_score).toBe(72);

    expect((await request(app).delete(`/api/sessions/${id}`).set(auth)).status).toBe(204);
    expect((await request(app).get(`/api/sessions/${id}`).set(auth)).status).toBe(404);
  });

  it('pages with a cursor', async () => {
    const { app } = makeApp();
    for (let i = 0; i < 3; i++) await request(app).post('/api/sessions').set(auth).send(session);
    const page1 = await request(app).get('/api/sessions?limit=2').set(auth);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.nextCursor).toBeTruthy();
    const page2 = await request(app).get(`/api/sessions?limit=2&before=${encodeURIComponent(page1.body.nextCursor)}`).set(auth);
    expect(page2.body.items).toHaveLength(1);
  });

  it('"delete my data" removes all my interviews but not other users\'', async () => {
    const { app } = makeApp();
    await request(app).post('/api/sessions').set(auth).send(session);
    await request(app).post('/api/sessions').set(auth).send(session);
    await request(app).post('/api/sessions').set('Authorization', 'Bearer other').send(session);
    const res = await request(app).delete('/api/sessions').set(auth);
    expect(res.body.deleted).toBe(2);
    const otherList = await request(app).get('/api/sessions').set('Authorization', 'Bearer other');
    expect(otherList.body.items).toHaveLength(1);
  });

  it('rejects invalid scores and bad IDs', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/api/sessions').set(auth).send({ ...session, overall_score: 150 })).status).toBe(400);
    expect((await request(app).get('/api/sessions/not-a-uuid').set(auth)).status).toBe(400);
  });
});
