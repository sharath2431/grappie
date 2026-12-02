// Runs a Zod schema on the body / query / URL params. Invalid input -> 400 with a clear message.
import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../errors.js';

function validate(part: 'body' | 'query' | 'params', schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) throw badRequest(result.error.issues[0]?.message || 'Invalid request.');
    req.valid = { ...req.valid, [part]: result.data };
    next();
  };
}

export const validateBody = (schema: ZodType) => validate('body', schema);
export const validateQuery = (schema: ZodType) => validate('query', schema);
export const validateParams = (schema: ZodType) => validate('params', schema);
