import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { parseStlRawData } from '../src/utils/stlParser.ts';
import { toRazorpayPaise, verifyRazorpaySignature } from '../api/_signature.ts';
import {
  computeServerOrderTotal,
  corsHeaders,
  hmacSha256Hex,
  isDummyRazorpayMode,
  timingSafeEqualHex,
  TRIAL_KEY_SECRET,
  verifyRazorpaySignatureWeb,
  verifyWebhookSignatureWeb,
} from '../functions/api/_crypto.ts';
import {
  calculateCustomQuote,
  EMAIL_REGEX,
  GSTIN_REGEX,
  PINCODE_REGEX,
  isValidIndianPhone,
} from '../src/utils/pricing.ts';
import {
  buildOrdersCsv,
  canSendOtp,
  DEFAULT_PROMOS,
  DEMO_ADMIN_CREDENTIALS,
  evaluatePromoCode,
  formatCardNumber,
  formatCountdown,
  formatExpiryInput,
  getTodayDateKey,
  hashDemoPassword,
  isSafeImageUrl,
  isValidUpiId,
  luhnCheck,
  OTP_COOLDOWN_MS,
  slugifyProductId,
  validateDemoCard,
  validateProductDraft,
} from '../src/utils/store.ts';

function buildBinaryCubeStl(w = 10, d = 20, h = 30) {
  const triangles = [
    // Bottom (z=0)
    [[0, 0, 0], [w, d, 0], [w, 0, 0]],
    [[0, 0, 0], [0, d, 0], [w, d, 0]],
    // Top (z=h)
    [[0, 0, h], [w, 0, h], [w, d, h]],
    [[0, 0, h], [w, d, h], [0, d, h]],
    // Front (y=0)
    [[0, 0, 0], [w, 0, 0], [w, 0, h]],
    [[0, 0, 0], [w, 0, h], [0, 0, h]],
    // Back (y=d)
    [[0, d, 0], [w, d, h], [w, d, 0]],
    [[0, d, 0], [0, d, h], [w, d, h]],
    // Left (x=0)
    [[0, 0, 0], [0, 0, h], [0, d, h]],
    [[0, 0, 0], [0, d, h], [0, d, 0]],
    // Right (x=w)
    [[w, 0, 0], [w, d, 0], [w, d, h]],
    [[w, 0, 0], [w, d, h], [w, 0, h]],
  ];

  const buf = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buf);
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const tri of triangles) {
    // normal = 0,0,0
    offset += 12;
    for (const [x, y, z] of tri) {
      view.setFloat32(offset, x, true);
      view.setFloat32(offset + 4, y, true);
      view.setFloat32(offset + 8, z, true);
      offset += 12;
    }
    offset += 2;
  }
  return buf;
}

test('STL parser: valid binary rectangular prism dimensions and volume', () => {
  const buf = buildBinaryCubeStl(10, 20, 30);
  const res = parseStlRawData(buf);
  assert.equal(res.triangleCount, 12);
  assert.equal(res.widthMm, 10);
  assert.equal(res.depthMm, 20);
  assert.equal(res.heightMm, 30);
  assert.equal(res.volumeCm3, 6);
});

test('STL parser: valid ASCII STL with scientific notation', () => {
  const ascii = `solid box
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 1.5e1 0 0
      vertex 0 2.0e1 1.0e1
    endloop
  endfacet
endsolid box`;
  const buf = new TextEncoder().encode(ascii).buffer;
  const res = parseStlRawData(buf);
  assert.equal(res.triangleCount, 1);
  assert.equal(res.widthMm, 15);
  assert.equal(res.depthMm, 20);
  assert.equal(res.heightMm, 10);
});

test('STL parser: rejects empty buffer cleanly', () => {
  assert.throws(() => parseStlRawData(new ArrayBuffer(0)), /empty/i);
});

test('STL parser: rejects truncated binary STL cleanly', () => {
  const buf = new ArrayBuffer(120);
  const view = new DataView(buf);
  view.setUint32(80, 10, true); // claims 10 tris (needs 584 bytes)
  assert.throws(() => parseStlRawData(buf), /truncated/i);
});

test('STL parser: rejects zero-triangle binary STL', () => {
  const buf = new ArrayBuffer(84);
  assert.throws(() => parseStlRawData(buf), /0 triangles/i);
});

test('STL parser: rejects absurd triangle count header (DoS guard)', () => {
  const buf = new ArrayBuffer(100);
  const view = new DataView(buf);
  view.setUint32(80, 50_000_000, true);
  assert.throws(() => parseStlRawData(buf), /2,000,000/);
});

test('STL parser: rejects NaN vertices cleanly', () => {
  const buf = buildBinaryCubeStl(10, 10, 10);
  const view = new DataView(buf);
  view.setFloat32(84 + 12, Number.NaN, true);
  assert.throws(() => parseStlRawData(buf), /NaN|invalid/i);
});

test('STL parser: rejects single-point degenerate mesh', () => {
  const buf = buildBinaryCubeStl(0, 0, 0);
  assert.throws(() => parseStlRawData(buf), /single point/i);
});

test('Pricing: minimum ₹299 floor and bulk discount tiers', () => {
  const tiny = calculateCustomQuote({ volumeCm3: 2, materialId: 'pla', layerId: '0.28', infillPct: 15, quantity: 1 });
  assert.equal(tiny.unitPrice, 299);
  assert.equal(tiny.discountPct, 0);

  const q4 = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla', layerId: '0.20', infillPct: 25, quantity: 4 });
  assert.equal(q4.discountPct, 0);

  const q5 = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla', layerId: '0.20', infillPct: 25, quantity: 5 });
  assert.equal(q5.discountPct, 10);

  const q20 = calculateCustomQuote({ volumeCm3: 100, materialId: 'petg', layerId: '0.20', infillPct: 40, quantity: 20 });
  assert.equal(q20.discountPct, 18);

  const q50 = calculateCustomQuote({ volumeCm3: 100, materialId: 'abs', layerId: '0.12', infillPct: 100, quantity: 50 });
  assert.equal(q50.discountPct, 25);
  assert.equal(q50.lineTotal, q50.discountedUnit * 50);

  // Higher infill increases weight (grams) and per-unit price
  const lowInfill = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla', layerId: '0.20', infillPct: 15, quantity: 1 });
  const highInfill = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla', layerId: '0.20', infillPct: 100, quantity: 1 });
  assert.ok(highInfill.estWeightGrams > lowInfill.estWeightGrams);
  assert.ok(highInfill.unitPrice > lowInfill.unitPrice);
});

test('Pricing: handles NaN / negative / extreme inputs gracefully', () => {
  const bad = calculateCustomQuote({ volumeCm3: -50, materialId: 'unknown', layerId: 'invalid', infillPct: Number.NaN, quantity: 0 });
  assert.ok(Number.isFinite(bad.lineTotal));
  assert.ok(bad.unitPrice >= 299);
});

test('Validation regexes: email, phone, PIN, GSTIN', () => {
  assert.equal(EMAIL_REGEX.test('founder@layerlabs.in'), true);
  assert.equal(EMAIL_REGEX.test('bad-email'), false);
  assert.equal(EMAIL_REGEX.test('a@b.c'), false);

  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('+91 98765-43210'), true);
  assert.equal(isValidIndianPhone('12345'), false);

  assert.equal(PINCODE_REGEX.test('400001'), true);
  assert.equal(PINCODE_REGEX.test('000001'), false);
  assert.equal(PINCODE_REGEX.test('40001'), false);

  assert.equal(GSTIN_REGEX.test('27AABCU9603R1ZM'), true);
  assert.equal(GSTIN_REGEX.test('INVALID123'), false);
});

test('Store helpers: demo password hashing, slugify, and safe image URLs', () => {
  const h1 = hashDemoPassword('Admin@123');
  const h2 = hashDemoPassword('Admin@123');
  const h3 = hashDemoPassword('Different@123');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.ok(!h1.includes('Admin@123'));

  assert.equal(slugifyProductId('Origami Desk Lamp!'), 'origami-desk-lamp');
  assert.ok(slugifyProductId('!!!').startsWith('article-'));

  assert.equal(isSafeImageUrl('/images/prod-spiral-lamp.jpg'), true);
  assert.equal(isSafeImageUrl('https://cdn.example.com/a.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/png;base64,iVBOR'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
});

test('Store helpers: promo evaluation respects active flag and minimum order', () => {
  const ok = evaluatePromoCode('layer10', 1000, DEFAULT_PROMOS);
  assert.equal(ok.ok, true);
  assert.equal(ok.discountAmount, 100);

  const tooLow = evaluatePromoCode('BULK15', 1500, DEFAULT_PROMOS);
  assert.equal(tooLow.ok, false);
  assert.match(tooLow.error ?? '', /3,000/);

  const meetsMin = evaluatePromoCode('BULK15', 4000, DEFAULT_PROMOS);
  assert.equal(meetsMin.ok, true);
  assert.equal(meetsMin.discountAmount, 600);

  const paused = evaluatePromoCode('PAUSE5', 2000, [
    { code: 'PAUSE5', discountPct: 5, minOrder: 0, active: false, description: 'paused' },
  ]);
  assert.equal(paused.ok, false);

  const wrong = evaluatePromoCode('WRONGCODE', 2000, DEFAULT_PROMOS);
  assert.equal(wrong.ok, false);
  assert.ok(!/LAYER10|MRS10|BULK15/i.test(wrong.error ?? ''), 'Error must not leak valid promo codes');
});

test('Store helpers: product validation catches invalid prices and missing swatches', () => {
  const valid = validateProductDraft({
    name: 'Hexagon Wall Shelf',
    price: 1200,
    compareAtPrice: 1500,
    tagline: 'Modular matte navy wall display hexagon',
    image: '/images/prod-wall-clock.jpg',
    swatches: [{ id: 'navy', name: 'Navy', hex: '#062758' }],
  });
  assert.equal(valid.ok, true);

  assert.equal(
    validateProductDraft({
      name: 'Ab',
      price: 100,
      tagline: 'Short valid tagline',
      image: '/images/a.jpg',
      swatches: [{ id: 'navy', name: 'Navy', hex: '#062758' }],
    }).ok,
    false
  );
  assert.equal(
    validateProductDraft({
      name: 'Valid Name',
      price: 1000,
      compareAtPrice: 900,
      tagline: 'Short valid tagline',
      image: '/images/a.jpg',
      swatches: [{ id: 'navy', name: 'Navy', hex: '#062758' }],
    }).ok,
    false
  );
  assert.equal(
    validateProductDraft({
      name: 'Valid Name',
      price: 1000,
      tagline: 'Short valid tagline',
      image: '/images/a.jpg',
      swatches: [],
    }).ok,
    false
  );
});

test('Demo payment validation: UPI, Luhn card check, formatters, and expiry', () => {
  assert.equal(isValidUpiId('demo.user@okhdfcbank'), true);
  assert.equal(isValidUpiId('not-a-upi'), false);

  assert.equal(luhnCheck('4242 4242 4242 4242'), true);
  assert.equal(luhnCheck('6070 9400 0000 0009'), true);
  assert.equal(luhnCheck('4242 4242 4242 4241'), false);

  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatExpiryInput('1229'), '12/29');

  const okVisa = validateDemoCard({
    holder: 'Aarav Sharma',
    number: '4242 4242 4242 4242',
    expiry: '12/29',
    cvv: '424',
  });
  assert.equal(okVisa.ok, true);
  assert.equal(okVisa.brand, 'Visa');

  const expired = validateDemoCard({
    holder: 'Aarav Sharma',
    number: '4242 4242 4242 4242',
    expiry: '01/20',
    cvv: '424',
  });
  assert.equal(expired.ok, false);
});

test('Razorpay helpers: paise conversion and timing-safe HMAC-SHA256 verification', () => {
  assert.equal(toRazorpayPaise(1699), 169900);
  assert.equal(toRazorpayPaise(12.345), 1235);
  assert.equal(toRazorpayPaise(0), null);
  assert.equal(toRazorpayPaise(-100), null);
  assert.equal(toRazorpayPaise(Number.NaN), null);
  assert.equal(toRazorpayPaise(99_999_999), null);

  const secret = 'test_secret_12345';
  const orderId = 'order_Test123456';
  const paymentId = 'pay_Test654321';
  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: validSig, keySecret: secret }),
    true
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: `${validSig.slice(0, -1)}0`, keySecret: secret }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: validSig, keySecret: 'wrong_secret' }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: 'short', keySecret: secret }),
    false
  );
  assert.equal(
    verifyRazorpaySignature({ orderId: '', paymentId, signature: validSig, keySecret: secret }),
    false
  );
});

test('Cloudflare Web Crypto helpers: trial mode detection, HMAC verification, webhook', async () => {
  assert.equal(isDummyRazorpayMode({}), true);
  assert.equal(isDummyRazorpayMode({ RAZORPAY_MODE: 'trial' }), true);
  assert.equal(isDummyRazorpayMode({ RAZORPAY_KEY_ID: 'rzp_trial_123', RAZORPAY_KEY_SECRET: 'abc' }), true);
  assert.equal(
    isDummyRazorpayMode({ RAZORPAY_KEY_ID: 'rzp_test_real123', RAZORPAY_KEY_SECRET: 'sec_real123' }),
    false
  );

  assert.equal(timingSafeEqualHex('abcdef', 'abcdef'), true);
  assert.equal(timingSafeEqualHex('abcdef', 'abcdeg'), false);
  assert.equal(timingSafeEqualHex('abc', 'abcd'), false);

  const orderId = 'order_trial_abc123';
  const paymentId = 'pay_trial_xyz789';
  const sig = await hmacSha256Hex(TRIAL_KEY_SECRET, `${orderId}|${paymentId}`);
  assert.equal(
    await verifyRazorpaySignatureWeb({ orderId, paymentId, signature: sig, keySecret: TRIAL_KEY_SECRET }),
    true
  );
  assert.equal(
    await verifyRazorpaySignatureWeb({ orderId, paymentId, signature: 'bad', keySecret: TRIAL_KEY_SECRET }),
    false
  );

  const webhookBody = JSON.stringify({ event: 'payment.captured', id: 'evt_1' });
  const whSig = await hmacSha256Hex('wh_secret', webhookBody);
  assert.equal(
    await verifyWebhookSignatureWeb({ rawBody: webhookBody, signature: whSig, webhookSecret: 'wh_secret' }),
    true
  );
  assert.equal(
    await verifyWebhookSignatureWeb({ rawBody: webhookBody, signature: 'invalid', webhookSecret: 'wh_secret' }),
    false
  );
});

test('Server-side order total recomputation prevents client price tampering', () => {
  const catalogRows = [
    { id: 'lamp', price: 1699, in_stock: true },
    { id: 'vase', price: 1299, in_stock: true },
    { id: 'sold-out', price: 500, in_stock: false },
  ];

  // Even if client passes price: 1, server uses DB price 1699
  const res = computeServerOrderTotal({
    items: [{ id: 'lamp', quantity: 1, price: 1 }],
    catalogRows,
    promoRow: { code: 'LAYER10', discount_pct: 10, min_order: 0, active: true },
  });
  assert.equal(res.ok, true);
  assert.equal(res.subtotal, 1699);
  assert.equal(res.discount, 170);
  assert.equal(res.shipping, 99);
  assert.equal(res.total, 1628);

  const freeShip = computeServerOrderTotal({
    items: [{ id: 'lamp', quantity: 2 }],
    catalogRows,
  });
  assert.equal(freeShip.shipping, 0);
  assert.equal(freeShip.total, 3398);

  const oos = computeServerOrderTotal({
    items: [{ id: 'sold-out', quantity: 1 }],
    catalogRows,
  });
  assert.equal(oos.ok, false);

  const unknown = computeServerOrderTotal({
    items: [{ id: 'fake-item', quantity: 1 }],
    catalogRows,
  });
  assert.equal(unknown.ok, false);

  // Server enforces Custom Studio feature flag
  const customBlocked = computeServerOrderTotal({
    items: [{ id: 'custom-vase', quantity: 1, price: 830, isCustomPrint: true }],
    catalogRows,
    allowCustomPrints: false,
  });
  assert.equal(customBlocked.ok, false);

  const customAllowed = computeServerOrderTotal({
    items: [{ id: 'custom-vase', quantity: 1, price: 830, isCustomPrint: true }],
    catalogRows,
    allowCustomPrints: true,
  });
  assert.equal(customAllowed.ok, true);
  assert.equal(customAllowed.subtotal, 830);
});

test('CORS headers allow configured Amplify Gen 3 origins and reject unlisted ones', () => {
  const reqAllowed = new Request('https://api.example.com/api/create-order', {
    headers: { Origin: 'https://layerlabs.amplify.app' },
  });
  const allowed = corsHeaders(reqAllowed, {
    ALLOWED_ORIGINS: 'https://layerlabs.amplify.app, https://www.layerlabs.in',
  });
  assert.equal(allowed['Access-Control-Allow-Origin'], 'https://layerlabs.amplify.app');

  const reqBlocked = new Request('https://api.example.com/api/create-order', {
    headers: { Origin: 'https://evil.example.com' },
  });
  const blocked = corsHeaders(reqBlocked, {
    ALLOWED_ORIGINS: 'https://layerlabs.amplify.app',
  });
  assert.equal(blocked['Access-Control-Allow-Origin'], undefined);
});

test('OTP rate limiter enforces 3/day max, 30-minute cooldowns, and next-day reset', () => {
  const baseNow = new Date(2027, 0, 1, 10, 0, 0).getTime();
  const today = getTodayDateKey(baseNow);

  // 1st OTP allowed instantly
  const first = canSendOtp(undefined, baseNow);
  assert.equal(first.allowed, true);
  assert.equal(first.remainingToday, 3);

  // Immediately after 1st: blocked with 30-min cooldown
  const rec1 = { email: 'user@test.com', dateKey: today, sentTimestamps: [baseNow] };
  const tooSoon1 = canSendOtp(rec1, baseNow + 60_000);
  assert.equal(tooSoon1.allowed, false);
  assert.equal(tooSoon1.reason, 'cooldown');
  assert.equal(formatCountdown(tooSoon1.waitMs), '29:00');

  // After 30 min: 2nd OTP allowed
  const secondOk = canSendOtp(rec1, baseNow + OTP_COOLDOWN_MS);
  assert.equal(secondOk.allowed, true);
  assert.equal(secondOk.remainingToday, 2);

  // After 2nd, 10 min later: blocked with 20-min cooldown
  const rec2 = {
    email: 'user@test.com',
    dateKey: today,
    sentTimestamps: [baseNow, baseNow + OTP_COOLDOWN_MS],
  };
  const tooSoon2 = canSendOtp(rec2, baseNow + OTP_COOLDOWN_MS + 10 * 60_000);
  assert.equal(tooSoon2.allowed, false);
  assert.equal(tooSoon2.reason, 'cooldown');
  assert.equal(formatCountdown(tooSoon2.waitMs), '20:00');

  // After 30 more min: 3rd OTP allowed
  const thirdOk = canSendOtp(rec2, baseNow + 2 * OTP_COOLDOWN_MS);
  assert.equal(thirdOk.allowed, true);
  assert.equal(thirdOk.remainingToday, 1);

  // After 3rd OTP same day: daily limit reached even 5 hours later
  const rec3 = {
    email: 'user@test.com',
    dateKey: today,
    sentTimestamps: [baseNow, baseNow + OTP_COOLDOWN_MS, baseNow + 2 * OTP_COOLDOWN_MS],
  };
  const blocked4th = canSendOtp(rec3, baseNow + 5 * 60 * 60_000);
  assert.equal(blocked4th.allowed, false);
  assert.equal(blocked4th.reason, 'daily_limit');
  assert.equal(blocked4th.remainingToday, 0);

  // Next calendar day: resets cleanly
  const nextDay = new Date(2027, 0, 2, 10, 0, 0).getTime();
  const reset = canSendOtp(rec3, nextDay);
  assert.equal(reset.allowed, true);
  assert.equal(reset.remainingToday, 3);
});

test('Default admin credentials and CSV formula injection protection', () => {
  assert.equal(DEMO_ADMIN_CREDENTIALS.id, 'admin123');
  assert.equal(DEMO_ADMIN_CREDENTIALS.password, 'admin123');

  const csv = buildOrdersCsv([
    {
      id: 'LL-1',
      customerName: '=CMD()',
      customerEmail: 'a@b.com',
      customerPhone: '9876543210',
      address: 'Road 1',
      city: 'Mumbai',
      pincode: '400001',
      items: [],
      subtotal: 1000,
      discount: 0,
      shipping: 0,
      total: 1000,
      paymentMethod: 'upi',
      paymentStatus: 'Paid (Demo)',
      paymentRef: 'REF1',
      status: 'Shipped',
      courierName: 'Delhivery',
      trackingNumber: 'DLV12345',
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    },
  ]);
  assert.ok(csv.includes('"\'=CMD()"'), 'CSV must neutralize formula-starting cells');
  assert.ok(csv.includes('"Delhivery"'));
  assert.ok(csv.includes('"DLV12345"'));
});
