// Optional error monitoring with Sentry. OFF unless SENTRY_DSN is set.
// Only real server bugs (status 500) are reported, with the request ID — never request bodies
// (resumes, answers, job ads), never login tokens.
type Reporter = (err: unknown, requestId: string) => void;
let reporter: Reporter | null = null;

export async function initMonitoring(dsn = process.env.SENTRY_DSN) {
  if (!dsn) return;
  const Sentry = await import('@sentry/node');
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
    beforeSend(event) {
      if (event.request) event.request = { method: event.request.method, url: event.request.url };
      return event;
    },
  });
  reporter = (err, requestId) => Sentry.captureException(err, { tags: { requestId } });
}

export function reportError(err: unknown, requestId: string) {
  reporter?.(err, requestId);
}
