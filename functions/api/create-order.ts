import {
  checkRateLimit,
  computeServerOrderTotal,
  getClientIp,
  hmacSha256Hex,
  isDummyRazorpayMode,
  jsonResponse,
  toRazorpayPaise,
  TRIAL_KEY_ID,
  TRIAL_KEY_SECRET,
  type CfContext,
  type ServerCartItemInput,
  type ServerPriceCatalogRow,
  type ServerPromoRow,
} from './_crypto';

export const onRequestPost = async ({ request, env }: CfContext) => {
  const rl = await checkRateLimit(env, 'create-order', getClientIp(request), 20);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many order requests. Please wait a minute.' }, 429);
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  let finalAmountInr = Number(body.amountInr);
  const items = Array.isArray(body.items) ? (body.items as ServerCartItemInput[]) : null;
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim().toUpperCase() : '';
  const allowCustomPrints = env.CUSTOM_STUDIO_ENABLED === 'true';

  // Enforce Custom 3D Print Studio feature flag server-side (even without DB configured)
  if (!allowCustomPrints && items && items.some((i) => i && i.isCustomPrint)) {
    return jsonResponse(
      { error: 'Custom 3D Print Studio orders are currently disabled.' },
      403
    );
  }

  // Server-side price recomputation when Supabase is configured (never trust bare client amountInr)
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    if (!items || items.length === 0) {
      return jsonResponse({ error: 'Order items are required for server-side price verification.' }, 400);
    }
    try {
      const ids = Array.from(new Set(items.filter((i) => !i.isCustomPrint).map((i) => i.id)));
      let catalogRows: ServerPriceCatalogRow[] = [];

      if (ids.length > 0) {
        const filter = ids.map((id) => encodeURIComponent(id)).join(',');
        const prodRes = await fetch(
          `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/products?select=id,price,in_stock&id=in.(${filter})`,
          {
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            },
          }
        );
        if (!prodRes.ok) {
          return jsonResponse({ error: 'Could not verify catalog prices.' }, 502);
        }
        catalogRows = (await prodRes.json()) as ServerPriceCatalogRow[];
      }

      let promoRow: ServerPromoRow | null = null;
      if (promoCode) {
        const promoRes = await fetch(
          `${env.SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/promo_codes?select=code,discount_pct,min_order,active&code=eq.${encodeURIComponent(promoCode)}&limit=1`,
          {
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            },
          }
        );
        if (promoRes.ok) {
          const rows = (await promoRes.json()) as ServerPromoRow[];
          promoRow = rows[0] ?? null;
        }
      }

      const computed = computeServerOrderTotal({
        items,
        catalogRows,
        promoRow,
        allowCustomPrints,
      });
      if (!computed.ok) {
        return jsonResponse({ error: computed.error ?? 'Invalid order items.' }, 400);
      }
      finalAmountInr = computed.total;
    } catch {
      return jsonResponse({ error: 'Server price verification failed.' }, 502);
    }
  }

  const amountPaise = toRazorpayPaise(finalAmountInr);
  if (amountPaise === null) {
    return jsonResponse({ error: 'Invalid order amount. Must be between ₹1 and ₹1,00,00,000.' }, 400);
  }

  const rawReceipt = typeof body.receipt === 'string' ? body.receipt.trim() : '';
  const receipt = rawReceipt ? rawReceipt.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : `ll_${Date.now()}`;

  // Built-in Dummy / Trial Razorpay API mode (works with zero real keys!)
  if (isDummyRazorpayMode(env)) {
    const trialOrderId = `order_trial_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const samplePaymentId = `pay_trial_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const trialSignature = await hmacSha256Hex(TRIAL_KEY_SECRET, `${trialOrderId}|${samplePaymentId}`);

    return jsonResponse({
      orderId: trialOrderId,
      amount: amountPaise,
      currency: 'INR',
      keyId: TRIAL_KEY_ID,
      mode: 'trial',
      trialPayment: {
        orderId: trialOrderId,
        paymentId: samplePaymentId,
        signature: trialSignature,
      },
    });
  }

  // Real Razorpay REST API via fetch() — zero Node SDK overhead on Workers
  const keyId = env.RAZORPAY_KEY_ID!.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET!.trim();
  const basicAuth = btoa(`${keyId}:${keySecret}`);

  try {
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          brand: 'LayerLabs',
          manufacturer: 'MRS Solutions',
          mode: keyId.startsWith('rzp_test_') ? 'test' : 'live',
        },
      }),
    });

    const data = (await rzpRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!rzpRes.ok || !data.id || !data.amount) {
      return jsonResponse({ error: data.error?.description ?? 'Razorpay order creation failed.' }, 502);
    }

    return jsonResponse({
      orderId: data.id,
      amount: data.amount,
      currency: data.currency ?? 'INR',
      keyId,
      mode: keyId.startsWith('rzp_test_') ? 'test' : 'live',
    });
  } catch {
    return jsonResponse({ error: 'Could not reach Razorpay API.' }, 502);
  }
};
