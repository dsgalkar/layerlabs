import crypto from 'node:crypto';

/**
 * Verifies a Razorpay Standard Checkout payment signature using HMAC-SHA256
 * with a timing-safe comparison.
 *
 * Expected payload format: `${razorpayOrderId}|${razorpayPaymentId}`
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  const { orderId, paymentId, signature, keySecret } = params;
  if (!orderId || !paymentId || !signature || !keySecret) {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedHex, 'utf8');

  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Converts an INR rupee amount to integer paise with strict bounds validation.
 */
export function toRazorpayPaise(amountInr: unknown): number | null {
  const num = Number(amountInr);
  if (!Number.isFinite(num) || num < 1 || num > 10_000_000) {
    return null;
  }
  return Math.round(num * 100);
}
