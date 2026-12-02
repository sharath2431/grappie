// All settings come from environment variables (.env locally, the hosting dashboard online).
// Secrets are never written in the code.
export interface Config {
  openRouterKey: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  dailyLimit: number;
  rateLimitPerMinute: number;
  generalRateLimitPerMinute: number;
  appUrl: string;
  defaultModel: string;
  fallbackModels: string[];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // The server MUST check logins against the same Supabase project the website logs in with,
  // so the website's VITE_ pair comes first. URL and key are always taken as a pair, never mixed.
  const supabase = env.VITE_SUPABASE_URL
    ? { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_ANON_KEY || '' }
    : { url: env.SUPABASE_URL || '', key: env.SUPABASE_ANON_KEY || '' };
  return {
    openRouterKey: env.OPENROUTER_API_KEY || '',
    supabaseUrl: supabase.url.trim(),
    supabaseAnonKey: supabase.key.trim(),
    dailyLimit: Number(env.DAILY_LIMIT) || 30,
    rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE) || 20,
    generalRateLimitPerMinute: Number(env.GENERAL_RATE_LIMIT_PER_MINUTE) || 120,
    appUrl: env.APP_URL || 'http://localhost:5173',
    defaultModel: env.DEFAULT_MODEL || '',
    // Backup free models, tried in this order when the chosen model is busy or fails.
    fallbackModels: (env.FALLBACK_MODELS || 'baidu/ernie-5.5-flash-preview:free,nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean),
  };
}

export function missingSettings(config: Config): string[] {
  const required: Record<string, string> = {
    OPENROUTER_API_KEY: config.openRouterKey,
    VITE_SUPABASE_URL: config.supabaseUrl,
    VITE_SUPABASE_ANON_KEY: config.supabaseAnonKey,
  };
  return Object.entries(required)
    .filter(([, value]) => !value)
    .map(([name]) => name);
}
