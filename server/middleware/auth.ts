// Checks the login token (a JWT from Supabase) sent as "Authorization: Bearer <token>".
import type { RequestHandler } from 'express';
import { unauthorized } from '../errors.js';
import type { Deps } from '../types.js';

export function requireUser(verifyUser: Deps['verifyUser']): RequestHandler {
  return async (req, _res, next) => {
    const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) throw unauthorized('Please log in first.');
    const user = await verifyUser(token);
    if (!user) throw unauthorized('Your login has expired. Please log in again.');
    req.user = user;
    req.token = token; // used to talk to the database AS this user (Row Level Security)
    next();
  };
}
