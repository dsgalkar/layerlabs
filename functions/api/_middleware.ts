import { corsHeaders, jsonResponse, type CfContext } from './_crypto';

/**
 * Global CORS preflight + header middleware for Cloudflare Pages Functions,
 * allowing an AWS Amplify Gen 3 frontend (e.g., https://<app>.amplify.app)
 * to call outsourced API endpoints securely when ALLOWED_ORIGINS is configured.
 */
export const onRequest = async (
  context: CfContext & { next: () => Promise<Response> }
) => {
  const headers = corsHeaders(context.request, context.env);

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  try {
    const res = await context.next();
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(headers)) {
      out.headers.set(k, v);
    }
    return out;
  } catch {
    return jsonResponse({ error: 'Internal API error.' }, 500, headers);
  }
};
