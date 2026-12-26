import type { VercelRequest, VercelResponse } from '@vercel/node';
import Razorpay from 'razorpay';
import { toRazorpayPaise } from './_signature';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    return res.status(503).json({
      error:
        'Razorpay server credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured in environment variables.',
    });
  }

  const body =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body) as Record<string, unknown>;
          } catch {
            return {};
          }
        })()
      : ((req.body ?? {}) as Record<string, unknown>);

  const amountPaise = toRazorpayPaise(body.amountInr);
  if (amountPaise === null) {
    return res.status(400).json({ error: 'Invalid order amount. Must be between ₹1 and ₹1,00,00,000.' });
  }

  const rawReceipt = typeof body.receipt === 'string' ? body.receipt.trim() : '';
  const receipt = rawReceipt ? rawReceipt.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) : `ll_${Date.now()}`;

  try {
    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    // Production note: Recompute order amount on the server from your database
    // catalog and validated promo codes instead of trusting client amountInr.
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        brand: 'LayerLabs',
        manufacturer: 'MRS Solutions',
        mode: keyId.startsWith('rzp_test_') ? 'test' : 'live',
      },
    });

    return res.status(200).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
    });
  } catch (err: unknown) {
    const message =
      err && typeof err === 'object' && 'error' in err
        ? String((err as { error?: { description?: string } }).error?.description ?? 'Razorpay order creation failed.')
        : 'Could not create Razorpay order.';
    console.error('[api/create-order]', err);
    return res.status(502).json({ error: message });
  }
}
