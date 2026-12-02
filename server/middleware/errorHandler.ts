// The central error handler: every error ends here and leaves in ONE shape:
//   { "error": { "code": "DAILY_LIMIT", "message": "...", "requestId": "..." } }
// Unknown errors (bugs) get a generic message, so internal details never reach the browser.
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../errors.js';
import { reportError } from '../monitoring.js';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No API route for ${req.method} ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let error = err;
  if (err?.type === 'entity.parse.failed') error = new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  if (err?.type === 'entity.too.large') error = new AppError(413, 'TOO_LARGE', 'The request is too large.');
  if (!(error instanceof AppError)) {
    console.error(`[${req.id}]`, err);
    reportError(err, req.id);
    error = new AppError(500, 'INTERNAL', 'Something went wrong on the server. Please try again.');
  }
  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(error.status).json({ error: { code: error.code, message: error.message, requestId: req.id } });
};
