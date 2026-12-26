import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyRazorpaySignature } from './_signature';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    return res.status(503).json({
      verified: false,
      error: 'RAZORPAY_KEY_SECRET is not configured in environment variables.',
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

  const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId =
    typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature =
    typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!orderId || !paymentId || !signature) {
    return res.status(400).json({
      verified: false,
      error: 'Missing required Razorpay verification fields.',
    });
  }

  const verified = verifyRazorpaySignature({
    orderId,
    paymentId,
    signature,
    keySecret,
  });

  if (!verified) {
    return res.status(400).json({
      verified: false,
      error: 'Payment signature verification failed.',
    });
  }

  return res.status(200).json({
    verified: true,
    orderId,
    paymentId,
  });
}
