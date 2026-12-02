// Starts the server: http://localhost:3002
// In production (NODE_ENV=production, e.g. in Docker) it also serves the built website from dist/.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createRealApp } from './deps.js';

const PORT = Number(process.env.PORT) || 3002;
const app = createRealApp();

const distDir = path.resolve('dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, () => console.log(`Grappie server running on http://localhost:${PORT}`));
