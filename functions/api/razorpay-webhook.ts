import { jsonResponse, verifyWebhookSignatureWeb, type CfContext } from './_crypto';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
        amount?: number;
      };
    };
  };
}

export const onRequestPost = async ({ request, env }: CfContext) => {
  const webhookSecret = (env.RAZORPAY_WEBHOOK_SECRET ?? '').trim();
  if (!webhookSecret) {
    return jsonResponse({ ok: false, error: 'RAZORPAY_WEBHOOK_SECRET is not configured.' }, 503);
  }

  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const rawBody = await request.text();

  const valid = await verifyWebhookSignatureWeb({
    rawBody,
    signature,
    webhookSecret,
  });

  if (!valid) {
    return jsonResponse({ ok: false, error: 'Invalid webhook signature.' }, 400);
  }

  let eventData: RazorpayWebhookPayload;
  try {
    eventData = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid webhook JSON.' }, 400);
  }

  const eventName = eventData.event ?? '';
  const payment = eventData.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;

  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && orderId && paymentId) {
    const isTestKey = (env.RAZORPAY_KEY_ID ?? '').startsWith('rzp_test_');
    let paymentStatus: string | null = null;
    let statusPatch: string | undefined;

    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      paymentStatus = isTestKey ? 'Paid (Razorpay Test)' : 'Paid (Razorpay)';
    } else if (eventName === 'payment.failed') {
      paymentStatus = 'Failed';
      statusPatch = 'Cancelled';
    }

    if (paymentStatus) {
      try {
        await fetch(
          `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/orders?razorpay_order_id=eq.${encodeURIComponent(orderId)}`,
          {
            method: 'PATCH',
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
              'Content-Type': 'application/json',
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({
              payment_ref: paymentId,
              payment_status: paymentStatus,
              ...(statusPatch ? { status: statusPatch } : {}),
            }),
          }
        );
      } catch {
        return jsonResponse({ ok: false, error: 'Failed to update order status.' }, 500);
      }
    }
  }

  return jsonResponse({ ok: true, event: eventName });
};
