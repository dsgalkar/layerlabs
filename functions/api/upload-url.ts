import { checkRateLimit, getClientIp, jsonResponse, sha256Hex, type CfContext } from './_crypto';

const ALLOWED_EXTENSIONS = new Set(['stl', 'obj', '3mf', 'step', 'stp', 'jpg', 'jpeg', 'png', 'webp']);

async function hmacRaw(key: BufferSource, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data));
}

/**
 * Generates an AWS SigV4 presigned PUT URL for direct browser-to-Cloudflare-R2 uploads
 * ($0 egress, bypasses Worker body limits for large .STL / .STEP files).
 */
export const onRequestPost = async ({ request, env }: CfContext) => {
  const rl = await checkRateLimit(env, 'upload-url', getClientIp(request), 15);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many upload requests. Please wait a minute.' }, 429);
  }

  const accountId = (env.R2_ACCOUNT_ID ?? '').trim();
  const accessKeyId = (env.R2_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = (env.R2_SECRET_ACCESS_KEY ?? '').trim();
  const bucket = (env.R2_BUCKET_NAME ?? '').trim();
  const publicBase = (env.R2_PUBLIC_BASE_URL ?? '').trim().replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return jsonResponse(
      { error: 'Cloudflare R2 credentials are not configured yet.' },
      503
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  const rawName = typeof body.filename === 'string' ? body.filename.trim() : '';
  const folder = body.folder === 'products' ? 'products' : 'custom-models';
  const ext = rawName.split('.').pop()?.toLowerCase() ?? '';

  if (!rawName || !ALLOWED_EXTENSIONS.has(ext)) {
    return jsonResponse({ error: 'Unsupported file extension.' }, 400);
  }

  const safeSlug = rawName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 48) || 'file';
  const objectKey = `${folder}/${Date.now()}-${safeSlug}.${ext}`;

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const expires = '300';

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': expires,
    'X-Amz-SignedHeaders': 'host',
  });
  queryParams.sort();

  const canonicalUri = `/${bucket}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    queryParams.toString(),
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = await hmacRaw(new TextEncoder().encode(`AWS4${secretAccessKey}`).buffer as ArrayBuffer, dateStamp);
  const kRegion = await hmacRaw(kDate, region);
  const kService = await hmacRaw(kRegion, service);
  const kSigning = await hmacRaw(kService, 'aws4_request');

  const signingKeyCrypto = await crypto.subtle.importKey(
    'raw',
    kSigning,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    'HMAC',
    signingKeyCrypto,
    new TextEncoder().encode(stringToSign)
  );
  const signature = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const uploadUrl = `https://${host}${canonicalUri}?${queryParams.toString()}&X-Amz-Signature=${signature}`;
  const publicUrl = publicBase ? `${publicBase}/${objectKey}` : undefined;

  return jsonResponse({ uploadUrl, objectKey, publicUrl, expiresIn: 300 });
};
