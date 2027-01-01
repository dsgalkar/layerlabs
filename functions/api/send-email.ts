import { checkRateLimit, getClientIp, jsonResponse, type CfContext } from './_crypto';

export const onRequestPost = async ({ request, env }: CfContext) => {
  const rl = await checkRateLimit(env, 'send-email', getClientIp(request), 10);
  if (!rl.allowed) {
    return jsonResponse({ ok: false, error: 'Rate limit exceeded.' }, 429);
  }

  const apiKey = (env.RESEND_API_KEY ?? '').trim();
  const fromEmail = (env.RESEND_FROM_EMAIL ?? 'LayerLabs <orders@layerlabs.in>').trim();

  if (!apiKey) {
    return jsonResponse({ ok: false, skipped: true, reason: 'RESEND_API_KEY not configured.' }, 200);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const to = typeof body.to === 'string' ? body.to.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to) || !subject || !text) {
    return jsonResponse({ ok: false, error: 'Valid to, subject, and text are required.' }, 400);
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject: subject.slice(0, 140),
        text: text.slice(0, 4000),
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      return jsonResponse({ ok: false, error: errText.slice(0, 300) }, 502);
    }
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to send email via Resend.' }, 502);
  }
};
