import {
  isDummyRazorpayMode,
  jsonResponse,
  TRIAL_KEY_SECRET,
  verifyRazorpaySignatureWeb,
  type CfContext,
} from './_crypto';

export const onRequestPost = async ({ request, env }: CfContext) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ verified: false, error: 'Invalid JSON request body.' }, 400);
  }

  const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!orderId || !paymentId || !signature) {
    return jsonResponse({ verified: false, error: 'Missing required payment verification fields.' }, 400);
  }

  const isTrialOrder = orderId.startsWith('order_trial_');
  const useTrialSecret = isTrialOrder || isDummyRazorpayMode(env);
  const keySecret = useTrialSecret ? TRIAL_KEY_SECRET : (env.RAZORPAY_KEY_SECRET ?? '').trim();

  if (!keySecret) {
    return jsonResponse({ verified: false, error: 'Razorpay secret is not configured.' }, 503);
  }

  const verified = await verifyRazorpaySignatureWeb({
    orderId,
    paymentId,
    signature,
    keySecret,
  });

  if (!verified) {
    return jsonResponse({ verified: false, error: 'Payment signature verification failed.' }, 400);
  }

  const mode = useTrialSecret
    ? 'trial'
    : env.RAZORPAY_KEY_ID?.startsWith('rzp_test_')
    ? 'test'
    : 'live';

  // Optional: update matching order in Supabase if pre-created
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && !isTrialOrder) {
    const paymentStatus = mode === 'live' ? 'Paid (Razorpay)' : 'Paid (Razorpay Test)';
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
          }),
        }
      );
    } catch {
      // Non-fatal: webhook will reconcile
    }
  }

  return jsonResponse({
    verified: true,
    orderId,
    paymentId,
    mode,
  });
};
