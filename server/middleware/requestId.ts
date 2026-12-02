// Every request gets an ID (also in the "X-Request-Id" header), so errors can be found in the logs.
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestId: RequestHandler = (req, res, next) => {
  req.id = randomUUID();
  req.valid = {};
  res.set('X-Request-Id', req.id);
  next();
};
