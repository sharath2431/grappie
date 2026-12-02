import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeApp, RESUME } from './helpers';

const auth = { Authorization: 'Bearer good' };
const JOB_AD =
  'Praktikum Softwareentwicklung (m/w/d) ab Februar 2027 in Stuttgart. Anforderungen: Studium Informatik, React, TypeScript, Python, Deutschkenntnisse B1, Teamfähigkeit.';
const body = { cvText: RESUME, jobAd: JOB_AD, language: 'de', model: 'free/model:free' };
const review = JSON.stringify({
  matchScore: 72,
  requirements: [
    { requirement: 'React', status: 'met', evidence: 'Projekt Cocode' },
    { requirement: 'Deutsch B1', status: 'missing', evidence: '' },
    { requirement: 'TypeScript', status: 'partly', evidence: 'Grappie' },
  ],
  missingKeywords: ['Python'],
  germanConventions: [{ ok: false, point: 'Sprachniveau nach GER angeben.' }],
  improvements: [{ before: 'I did a project', after: 'Entwickelte eine React-App …', why: 'konkreter' }],
  summary: 'Gute Basis.',
});

describe('POST /api/coach/review', () => {
  it('needs a login', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/api/coach/review').send(body)).status).toBe(401);
  });

  it('rejects a job ad that is too short', async () => {
    const { app, complete } = makeApp();
    const res = await request(app).post('/api/coach/review').set(auth).send({ ...body, jobAd: 'too short' });
    expect(res.status).toBe(400);
    expect(complete).not.toHaveBeenCalled();
  });

  it('returns the review with missing requirements first', async () => {
    const { app } = makeApp({ aiReplies: [review] });
    const res = await request(app).post('/api/coach/review').set(auth).send(body);
    expect(res.status).toBe(200);
    expect(res.body.requirements.map((r: { status: string }) => r.status)).toEqual(['missing', 'partly', 'met']);
    expect(res.body.matchScore).toBe(72);
    expect(res.headers['x-usage-remaining']).toBeDefined();
  });

  it('fences the job ad and CV as data in the prompt', async () => {
    const { app, complete } = makeApp({ aiReplies: [review] });
    await request(app).post('/api/coach/review').set(auth).send(body);
    const messages = (complete.mock.calls[0] as any)[0].messages;
    expect(messages[1].content).toContain('<<<JOB_AD');
    expect(messages[1].content).toContain('<<<CV');
    expect(messages[0].content).toContain('Sie');
  });

  it('gives a clear error when the AI output stays invalid', async () => {
    const { app } = makeApp({ aiReplies: ['nope', 'still nope'] });
    const res = await request(app).post('/api/coach/review').set(auth).send(body);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_BAD_OUTPUT');
  });
});
