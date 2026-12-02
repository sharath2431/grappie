// Plugs the REAL services into the app (tests plug in fakes instead).
import { createApp } from './app.js';
import { loadConfig, missingSettings } from './config.js';
import { createModelService } from './services/models.js';
import { createOpenRouter } from './services/openrouter.js';
import { createSupabaseService } from './services/supabase.js';
import { initMonitoring } from './monitoring.js';

export function createRealApp() {
  const config = loadConfig();
  const missing = missingSettings(config);
  if (missing.length) console.warn(`⚠️  Missing settings in .env: ${missing.join(', ')}`);

  void initMonitoring();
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
    saveFeedback: db.saveFeedback,
    sessions: db.sessions,
  });
}
