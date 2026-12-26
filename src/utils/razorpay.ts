import type { PaymentMethod, PaymentStatus } from './store';

export interface RazorpayCheckoutParams {
  amountInr: number;
  receipt: string;
  preferredMethod: Exclude<PaymentMethod, 'cod'>;
  name: string;
  email: string;
  phone: string;
  onVerified: (result: {
    paymentId: string;
    orderId: string;
    paymentStatus: PaymentStatus;
  }) => void;
  onError: (message: string, options?: { suggestDemoFallback?: boolean }) => void;
  onBusyChange?: (busy: boolean, label?: string) => void;
}

const CHECKOUT_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CHECKOUT_SCRIPT_SRC}"]`
    );
    if (existing) {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      existing.addEventListener('load', () => done(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => done(false), { once: true });
      window.setTimeout(() => done(Boolean(window.Razorpay)), 3500);
      return;
    }

    const script = document.createElement('script');
    script.src = CHECKOUT_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return raw.trim();
}

export async function startRazorpayCheckout(params: RazorpayCheckoutParams): Promise<void> {
  const { onBusyChange, onError, onVerified } = params;

  onBusyChange?.(true, 'Creating secure Razorpay order…');

  let orderRes: Response;
  try {
    orderRes = await fetch('/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountInr: params.amountInr,
        receipt: params.receipt,
      }),
    });
  } catch {
    onBusyChange?.(false);
    onError(
      'Could not reach /api/create-order. Run "vercel dev" locally or deploy to Vercel to use Razorpay Test Mode.',
      { suggestDemoFallback: true }
    );
    return;
  }

  // Handle plain `vite dev` returning HTML 404 or non-JSON for /api/*
  const contentType = orderRes.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    onBusyChange?.(false);
    onError(
      'The /api/create-order endpoint is not running in plain "npm run dev". Use "vercel dev" (or Vercel Preview) for Razorpay Test Mode, or switch to the Demo Simulator below.',
      { suggestDemoFallback: true }
    );
    return;
  }

  const orderData = (await orderRes.json()) as {
    orderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    error?: string;
  };

  if (!orderRes.ok || !orderData.orderId || !orderData.amount) {
    onBusyChange?.(false);
    const missingEnv = orderRes.status === 503;
    onError(
      orderData.error || 'Could not create Razorpay order.',
      { suggestDemoFallback: missingEnv }
    );
    return;
  }

  const key = (import.meta.env.VITE_RAZORPAY_KEY_ID || orderData.keyId || '').trim();
  if (!key) {
    onBusyChange?.(false);
    onError(
      'Missing Razorpay Key ID. Add RAZORPAY_KEY_ID and VITE_RAZORPAY_KEY_ID to .env.local.',
      { suggestDemoFallback: true }
    );
    return;
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    onBusyChange?.(false);
    onError(
      'Could not load Razorpay Checkout script (checkout.razorpay.com). Check your internet connection or ad-blocker.',
      { suggestDemoFallback: true }
    );
    return;
  }

  onBusyChange?.(false);

  const isTestKey = key.startsWith('rzp_test_');
  const rzp = new window.Razorpay({
    key,
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'LayerLabs — MRS Solutions',
    description: isTestKey ? '3D Printed Order (Test Mode)' : '3D Printed Order',
    image: `${window.location.origin}/logos/layerlabs-mark.png`,
    order_id: orderData.orderId,
    prefill: {
      name: params.name,
      email: params.email,
      contact: normalizePhone(params.phone),
      method: params.preferredMethod,
    },
    notes: {
      receipt: params.receipt,
    },
    theme: {
      color: '#0367D9',
    },
    handler: async (response) => {
      onBusyChange?.(true, 'Verifying payment signature…');
      try {
        const verifyRes = await fetch('/api/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(response),
        });
        const verifyData = (await verifyRes.json()) as {
          verified?: boolean;
          paymentId?: string;
          orderId?: string;
          error?: string;
        };
        onBusyChange?.(false);
        if (verifyRes.ok && verifyData.verified && verifyData.paymentId) {
          onVerified({
            paymentId: verifyData.paymentId,
            orderId: verifyData.orderId || response.razorpay_order_id,
            paymentStatus: isTestKey ? 'Paid (Razorpay Test)' : 'Paid (Razorpay)',
          });
        } else {
          onError(verifyData.error || 'Payment signature verification failed.');
        }
      } catch {
        onBusyChange?.(false);
        onError('Network error while verifying payment signature.');
      }
    },
    modal: {
      ondismiss: () => {
        onBusyChange?.(false);
        onError('Payment window closed before completion.');
      },
    },
  });

  rzp.on('payment.failed', (res) => {
    onBusyChange?.(false);
    onError(res.error?.description || 'Razorpay payment failed. Please try again.');
  });

  rzp.open();
}
