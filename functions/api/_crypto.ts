/**
 * Web-Crypto portable helpers for Cloudflare Pages Functions (10 ms CPU limit,
 * zero Node.js crypto dependency) and Node 24 unit tests.
 */

export interface CfEnv {
  // Feature flags (server-enforced; default disabled unless set to 'true')
  CUSTOM_STUDIO_ENABLED?: string;

  // Optional CORS allowlist for cross-origin Amplify Gen 3 frontend -> Cloudflare Workers API
  ALLOWED_ORIGINS?: string;

  // Razorpay (leave blank or set RAZORPAY_MODE=trial for built-in dummy/trial API)
  RAZORPAY_MODE?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;

  // Supabase (optional — enables server-side pricing, order writes & webhook sync)
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;

  // Upstash Redis REST API (optional — enables distributed rate limiting)
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;

  // Resend transactional emails (optional)
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;

  // Cloudflare R2 S3-compatible presigned uploads (optional)
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  R2_PUBLIC_BASE_URL?: string;
}

export interface CfContext<Env = CfEnv> {
  request: Request;
  env: Env;
}

export const TRIAL_KEY_ID = 'rzp_trial_layerlabs_demo';
export const TRIAL_KEY_SECRET = 'layerlabs_trial_secret_not_for_production';

export function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

export function corsHeaders(request: Request, env: Pick<CfEnv, 'ALLOWED_ORIGINS'>): HeadersInit {
  const origin = request.headers.get('Origin') ?? '';
  if (!origin) return {};
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.length === 0) return {};
  if (allowed.includes(origin) || allowed.includes('*')) {
    return {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Razorpay-Signature',
      'Vary': 'Origin',
    };
  }
  return {};
}

export function isDummyRazorpayMode(env: Pick<CfEnv, 'RAZORPAY_MODE' | 'RAZORPAY_KEY_ID' | 'RAZORPAY_KEY_SECRET'>): boolean {
  const mode = (env.RAZORPAY_MODE ?? '').trim().toLowerCase();
  if (mode === 'trial' || mode === 'dummy' || mode === 'demo') return true;
  const keyId = (env.RAZORPAY_KEY_ID ?? '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET ?? '').trim();
  if (!keyId || !keySecret) return true;
  if (
    keyId.startsWith('rzp_trial_') ||
    keyId.startsWith('rzp_dummy_') ||
    keyId.includes('REPLACE_') ||
    keySecret.includes('REPLACE_')
  ) {
    return true;
  }
  return false;
}

export function toRazorpayPaise(amountInr: unknown): number | null {
  const num = Number(amountInr);
  if (!Number.isFinite(num) || num < 1 || num > 10_000_000) {
    return null;
  }
  return Math.round(num * 100);
}

const encoder = new TextEncoder();

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  const bytes = new Uint8Array(sig);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyRazorpaySignatureWeb(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): Promise<boolean> {
  const { orderId, paymentId, signature, keySecret } = params;
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
  return timingSafeEqualHex(signature.toLowerCase(), expected.toLowerCase());
}

export async function verifyWebhookSignatureWeb(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): Promise<boolean> {
  if (!params.rawBody || !params.signature || !params.webhookSecret) return false;
  const expected = await hmacSha256Hex(params.webhookSecret, params.rawBody);
  return timingSafeEqualHex(params.signature.toLowerCase(), expected.toLowerCase());
}

export async function sha256Hex(input: string | ArrayBuffer): Promise<string> {
  const data = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export interface ServerCartItemInput {
  id: string;
  quantity: number;
  price?: number;
  isCustomPrint?: boolean;
}

export interface ServerPriceCatalogRow {
  id: string;
  price: number;
  in_stock: boolean;
}

export interface ServerPromoRow {
  code: string;
  discount_pct: number;
  min_order: number;
  active: boolean;
}

const FREE_SHIPPING_THRESHOLD = 1999;
const STANDARD_SHIPPING_FEE = 99;

/**
 * Pure server-side order total calculator used by create-order.ts and unit tests.
 * Recomputes prices from DB catalog rows for standard products (never trusts client price).
 */
export function computeServerOrderTotal(params: {
  items: ServerCartItemInput[];
  catalogRows: ServerPriceCatalogRow[];
  promoRow?: ServerPromoRow | null;
  allowCustomPrints?: boolean;
}): { ok: boolean; subtotal: number; discount: number; shipping: number; total: number; error?: string } {
  if (!Array.isArray(params.items) || params.items.length === 0) {
    return { ok: false, subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'Cart is empty.' };
  }
  const map = new Map(params.catalogRows.map((r) => [r.id, r]));
  let subtotal = 0;

  for (const item of params.items) {
    const qty = Math.min(500, Math.max(1, Math.round(Number(item.quantity) || 0)));
    if (qty < 1) {
      return { ok: false, subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'Invalid item quantity.' };
    }
    if (item.isCustomPrint) {
      if (!params.allowCustomPrints) {
        return {
          ok: false,
          subtotal: 0,
          discount: 0,
          shipping: 0,
          total: 0,
          error: 'Custom 3D Print Studio orders are currently disabled.',
        };
      }
      const unit = Math.max(299, Math.round(Number(item.price) || 0));
      if (!Number.isFinite(unit) || unit > 500_000) {
        return { ok: false, subtotal: 0, discount: 0, shipping: 0, total: 0, error: 'Invalid custom print quote.' };
      }
      subtotal += unit * qty;
    } else {
      const row = map.get(item.id);
      if (!row) {
        return { ok: false, subtotal: 0, discount: 0, shipping: 0, total: 0, error: `Unknown product: ${item.id}` };
      }
      if (!row.in_stock) {
        return { ok: false, subtotal: 0, discount: 0, shipping: 0, total: 0, error: `Product out of stock: ${item.id}` };
      }
      subtotal += Math.round(row.price) * qty;
    }
  }

  let discount = 0;
  if (params.promoRow && params.promoRow.active && subtotal >= params.promoRow.min_order) {
    discount = Math.round(subtotal * (params.promoRow.discount_pct / 100));
  }

  const afterDiscount = Math.max(0, subtotal - discount);
  const shipping = afterDiscount === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  return {
    ok: true,
    subtotal,
    discount,
    shipping,
    total: afterDiscount + shipping,
  };
}

/**
 * Lightweight Upstash Redis REST API rate limiter (fails open if unconfigured).
 */
export async function checkRateLimit(
  env: Pick<CfEnv, 'UPSTASH_REDIS_REST_URL' | 'UPSTASH_REDIS_REST_TOKEN'>,
  bucket: string,
  identifier: string,
  limitPerMinute = 20
): Promise<{ allowed: boolean; remaining: number }> {
  const baseUrl = (env.UPSTASH_REDIS_REST_URL ?? '').trim().replace(/\/+$/, '');
  const token = (env.UPSTASH_REDIS_REST_TOKEN ?? '').trim();
  if (!baseUrl || !token) return { allowed: true, remaining: limitPerMinute };

  const key = `rl:${bucket}:${identifier}:${Math.floor(Date.now() / 60_000)}`;
  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, 70],
      ]),
    });
    if (!res.ok) return { allowed: true, remaining: limitPerMinute };
    const data = (await res.json()) as { result?: number }[];
    const count = Number(data?.[0]?.result ?? 1);
    return {
      allowed: count <= limitPerMinute,
      remaining: Math.max(0, limitPerMinute - count),
    };
  } catch {
    return { allowed: true, remaining: limitPerMinute };
  }
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}
