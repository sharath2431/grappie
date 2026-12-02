// One error type for the whole backend. Code throws an AppError and the central
// error handler (middleware/errorHandler.ts) turns it into the same JSON shape every time.
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string) => new AppError(400, 'BAD_REQUEST', message);
export const unauthorized = (message = 'Please log in again.') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (code: string, message: string) => new AppError(403, code, message);
export const notFoundError = (message: string) => new AppError(404, 'NOT_FOUND', message);
export const tooManyRequests = (code: string, message: string) => new AppError(429, code, message);
