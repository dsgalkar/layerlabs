/**
 * Lightweight optional frontend error tracking hook.
 * Zero extra bundle weight until VITE_SENTRY_DSN is configured.
 */
const SENTRY_DSN = (import.meta.env.VITE_SENTRY_DSN ?? '').trim();

export function reportClientError(error: unknown, context?: string): void {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`[LayerLabs${context ? `:${context}` : ''}]`, error);

  if (!SENTRY_DSN || typeof window === 'undefined') return;
  try {
    // Store minimal error breadcrumb for debugging without shipping a heavy SDK
    const key = 'layerlabs_recent_errors';
    const raw = sessionStorage.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown[]) : [];
    list.unshift({ msg, context, at: new Date().toISOString(), path: window.location.pathname });
    sessionStorage.setItem(key, JSON.stringify(list.slice(0, 10)));
  } catch {
    // Ignore storage errors
  }
}
