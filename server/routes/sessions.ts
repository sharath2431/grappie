// Saved interviews (History). Every call runs AS the user, so Row Level Security applies.
//   GET    /api/sessions          one page, newest first (cursor = "before")
//   POST   /api/sessions          save a finished interview
//   GET    /api/sessions/:id      one interview with all answers
//   DELETE /api/sessions/:id      delete one interview
//   DELETE /api/sessions          delete ALL my interviews ("delete my data")
import { Router } from 'express';
import { notFoundError } from '../errors.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { idParams, sessionCreate, sessionListQuery } from '../schemas.js';
import type { Deps } from '../types.js';

export function sessionsRouter(deps: Deps) {
  const router = Router();
  router.use(requireUser(deps.verifyUser));

  router.get('/', validateQuery(sessionListQuery), async (req, res) => {
    const { limit, before } = req.valid.query;
    const rows = await deps.sessions.list(req.token!, { limit, before });
    const items = rows.slice(0, limit);
    const nextCursor = rows.length > limit ? items[items.length - 1].created_at : null;
    res.json({ items, nextCursor });
  });

  router.post('/', validateBody(sessionCreate), async (req, res) => {
    const saved = await deps.sessions.insert(req.token!, req.valid.body);
    res.status(201).json(saved);
  });

  router.get('/:id', validateParams(idParams), async (req, res) => {
    const row = await deps.sessions.get(req.token!, req.valid.params.id);
    if (!row) throw notFoundError('Interview not found.');
    res.json(row);
  });

  router.delete('/:id', validateParams(idParams), async (req, res) => {
    const deleted = await deps.sessions.remove(req.token!, req.valid.params.id);
    if (!deleted) throw notFoundError('Interview not found.');
    res.status(204).end();
  });

  router.delete('/', async (req, res) => {
    const deleted = await deps.sessions.removeAll(req.token!, req.user!.id);
    res.json({ deleted });
  });

  return router;
}
