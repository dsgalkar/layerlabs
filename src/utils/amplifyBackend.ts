/**
 * AWS Amplify Gen 3 browser client wrapper (@aws-amplifygen3/backend-client-js).
 * Reads build-time inlined AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY
 * from vite.config.ts. Returns null cleanly when running without an Amplify Gen 3 backend.
 */
import { createClient } from '@aws-amplifygen3/backend-client-js';

const backendUrl = (import.meta.env.AMPLIFY_BACKEND_URL ?? '').trim();
const publishableKey = (import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '').trim();

export const isAmplifyBackendConfigured = Boolean(backendUrl && publishableKey);

let cachedClient: ReturnType<typeof createClient> | undefined;

export function getAmplifyBackend() {
  if (!isAmplifyBackendConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(backendUrl, publishableKey);
  }
  return cachedClient;
}

/**
 * Base URL for outsourced API routes (Cloudflare Workers / Pages Functions).
 * Leave empty for same-origin `/api/*` calls; set `VITE_API_BASE_URL` when hosting
 * frontend on Amplify Gen 3 and API functions on Cloudflare Workers.
 */
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${apiBaseUrl}${normalized}`;
}
