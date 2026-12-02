// Plugs the REAL services into the app (tests plug in fakes instead).
import { createApp } from './app.js';
import { loadConfig, missingSettings } from './config.js';
import { createModelService } from './services/models.js';
import { createOpenRouter } from './services/openrouter.js';
import { createSupabaseService } from './services/supabase.js';

export function createRealApp() {
  const config = loadConfig();
  const missing = missingSettings(config);
  if (missing.length) console.warn(`⚠️  Missing settings in .env: ${missing.join(', ')}`);

  const db = createSupabaseService(config);
  const ai = createOpenRouter({ apiKey: config.openRouterKey, appUrl: config.appUrl });
  const models = createModelService();

  return createApp({
    config,
    verifyUser: db.verifyUser,
    countToday: db.countToday,
    logUsage: db.logUsage,
    isFreeModel: models.isFreeModel,
    complete: ai.complete,
    sessions: db.sessions,
  });
}
