import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeApp } from './helpers';

const auth = { Authorization: 'Bearer good' };

describe('POST /api/feedback', () => {
  it('needs a login', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/api/feedback').send({ rating: 5, language: 'en' })).status).toBe(401);
  });

  it('saves a rating with an optional message', async () => {
    const { app, feedback } = makeApp();
    const res = await request(app).post('/api/feedback').set(auth).send({ rating: 4, message: '  Great coach ', page: '/report/x', language: 'de' });
    expect(res.status).toBe(201);
    expect(feedback).toEqual([{ rating: 4, message: 'Great coach', page: '/report/x', language: 'de' }]);
  });

  it('rejects ratings outside 1-5', async () => {
    const { app, feedback } = makeApp();
    const res = await request(app).post('/api/feedback').set(auth).send({ rating: 9, language: 'en' });
    expect(res.status).toBe(400);
    expect(feedback).toHaveLength(0);
  });

  it('limits feedback to 5 per minute', async () => {
    const { app } = makeApp();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await request(app).post('/api/feedback').set(auth).send({ rating: 3, language: 'en' })).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });
});
