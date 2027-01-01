/**
 * Pure domain types, validation, hashing, and calculation helpers
 * for LayerLabs client-side auth, catalog management, orders, promos, and demo payments.
 *
 * NOTE: Client-side persistence (localStorage) and demo password hashing are strictly
 * for demonstration / prototyping. Production deployments must use a real backend
 * auth provider (e.g., Supabase, Firebase Auth, or server-side sessions with bcrypt/argon2)
 * and a verified payment gateway (e.g., Razorpay / Stripe).
 */
import type { CategoryId, ColorSwatch, Product } from '../components/data/catalog.ts';

export type UserRole = 'admin' | 'customer';

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
}

export interface UserAccount {
  id: string;
  loginId?: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
  wishlist: string[];
  addresses: SavedAddress[];
}

export type OrderStatus =
  | 'Confirmed'
  | 'Slicing'
  | 'Printing'
  | 'Quality Check'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'Slicing',
  'Printing',
  'Quality Check',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const ACTIVE_ORDER_FLOW: OrderStatus[] = [
  'Confirmed',
  'Slicing',
  'Printing',
  'Quality Check',
  'Shipped',
  'Delivered',
];

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';
export type PaymentStatus =
  | 'Paid (Razorpay Test)'
  | 'Paid (Razorpay)'
  | 'Paid (Demo)'
  | 'Pending (COD)';

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
  material?: string;
  swatchName?: string;
  swatchHex?: string;
  customText?: string;
  isCustomPrint?: boolean;
  customSpecsSummary?: string;
}

export interface OrderRecord {
  id: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  pincode: string;
  gstin?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  promoCode?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  status: OrderStatus;
  courierName?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  dispatchNote?: string;
  createdAt: string;
  updatedAt: string;
}

export const OTP_DAILY_LIMIT = 3;
export const OTP_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes between resends
export const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes validity

export interface OtpRateRecord {
  email: string;
  dateKey: string; // YYYY-MM-DD (local date)
  sentTimestamps: number[];
  codeHash?: string;
  expiresAt?: number;
}

export function getTodayDateKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function canSendOtp(
  record: OtpRateRecord | undefined,
  nowMs = Date.now()
): {
  allowed: boolean;
  waitMs: number;
  sentCount: number;
  remainingToday: number;
  reason?: 'cooldown' | 'daily_limit';
} {
  const today = getTodayDateKey(nowMs);
  const activeTimestamps =
    record && record.dateKey === today ? record.sentTimestamps.slice().sort((a, b) => a - b) : [];
  const sentCount = activeTimestamps.length;
  const remainingToday = Math.max(0, OTP_DAILY_LIMIT - sentCount);

  if (sentCount >= OTP_DAILY_LIMIT) {
    return {
      allowed: false,
      waitMs: 0,
      sentCount,
      remainingToday: 0,
      reason: 'daily_limit',
    };
  }

  if (sentCount > 0) {
    const lastSent = activeTimestamps[sentCount - 1];
    const elapsed = nowMs - lastSent;
    if (elapsed < OTP_COOLDOWN_MS) {
      return {
        allowed: false,
        waitMs: OTP_COOLDOWN_MS - elapsed,
        sentCount,
        remainingToday,
        reason: 'cooldown',
      };
    }
  }

  return {
    allowed: true,
    waitMs: 0,
    sentCount,
    remainingToday,
  };
}

export function generateSixDigitOtp(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function escapeCsvCell(value: string | number | undefined): string {
  let str = value === undefined ? '' : String(value);
  // Prevent CSV formula injection in Excel / Google Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildOrdersCsv(orders: OrderRecord[]): string {
  const header = [
    'Order ID',
    'Date',
    'Customer',
    'Email',
    'Phone',
    'City',
    'PIN',
    'Payment Method',
    'Payment Status',
    'Payment Ref',
    'Promo Code',
    'Total (INR)',
    'Status',
    'Courier',
    'Tracking / AWB',
    'Est. Delivery',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = orders.map((o) =>
    [
      o.id,
      new Date(o.createdAt).toLocaleDateString('en-IN'),
      o.customerName,
      o.customerEmail,
      o.customerPhone,
      o.city,
      o.pincode,
      o.paymentMethod.toUpperCase(),
      o.paymentStatus,
      o.paymentRef,
      o.promoCode ?? '',
      o.total,
      o.status,
      o.courierName ?? '',
      o.trackingNumber ?? '',
      o.estimatedDelivery ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\r\n');
}

export interface PromoCodeRecord {
  code: string;
  discountPct: number;
  minOrder: number;
  active: boolean;
  description: string;
}

export const DEFAULT_PROMOS: PromoCodeRecord[] = [
  {
    code: 'LAYER10',
    discountPct: 10,
    minOrder: 0,
    active: true,
    description: 'Welcome offer — 10% off any LayerLabs order',
  },
  {
    code: 'MRS10',
    discountPct: 10,
    minOrder: 0,
    active: true,
    description: 'MRS Solutions partner discount — 10% off',
  },
  {
    code: 'BULK15',
    discountPct: 15,
    minOrder: 3000,
    active: true,
    description: '15% off studio & gifting orders above ₹3,000',
  },
];

export const STUDIO_IMAGE_PRESETS: { label: string; src: string }[] = [
  { label: 'Spiral Table Lamp', src: '/images/prod-spiral-lamp.webp' },
  { label: 'Fluted Planter Duo', src: '/images/prod-ribbed-planter.webp' },
  { label: 'Desk Organizer', src: '/images/prod-desk-organizer.webp' },
  { label: 'Geometric Vase', src: '/images/prod-geometric-vase.webp' },
  { label: 'Headphone Stand', src: '/images/prod-headphone-stand.webp' },
  { label: 'Lithophane Moon Lamp', src: '/images/prod-lithophane-lamp.webp' },
  { label: 'Ripple Wall Clock', src: '/images/prod-wall-clock.webp' },
  { label: 'Acoustic Phone Dock', src: '/images/prod-phone-dock.webp' },
];

export const DEMO_ADMIN_CREDENTIALS = {
  id: 'admin123',
  email: 'admin@layerlabs.in',
  password: 'admin123',
};

export const DEMO_CUSTOMER_CREDENTIALS = {
  email: 'aarav@layerlabs.in',
  password: 'Customer@123',
};

/**
 * Synchronous salted hash used solely to avoid storing plaintext passwords in localStorage
 * for this client-side demo. NOT suitable for production authentication.
 */
export function hashDemoPassword(password: string, salt = 'layerlabs-demo-v1'): string {
  const input = `${salt}::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `dh_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function slugifyProductId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `article-${Date.now().toString(36)}`;
}

export function generateOrderId(year = new Date().getFullYear()): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `LL-${year}-${num}`;
}

export function generatePaymentRef(method: PaymentMethod): string {
  const prefix = method === 'cod' ? 'COD' : method.toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 8999);
  return `DEMO_${prefix}_${stamp}${rand}`;
}

export function evaluatePromoCode(
  rawCode: string,
  subtotal: number,
  promos: PromoCodeRecord[]
): { ok: boolean; promo?: PromoCodeRecord; discountAmount: number; error?: string } {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) {
    return { ok: false, discountAmount: 0, error: 'Enter a promo code to apply a discount.' };
  }
  const found = promos.find((p) => p.code.toUpperCase() === clean);
  if (!found || !found.active) {
    return {
      ok: false,
      discountAmount: 0,
      error: 'Invalid or expired promo code.',
    };
  }
  if (subtotal < found.minOrder) {
    return {
      ok: false,
      discountAmount: 0,
      error: `Code ${found.code} requires a minimum order of ₹${found.minOrder.toLocaleString('en-IN')}.`,
    };
  }
  const discountAmount = Math.round(subtotal * (found.discountPct / 100));
  return { ok: true, promo: found, discountAmount };
}

export interface ProductDraft {
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  alt?: string;
  tagline: string;
  description: string;
  badge?: string;
  material: string;
  layerHeight: string;
  dimensions: string;
  weightGrams: number;
  printHours: number;
  leadTimeDays: string;
  inStock: boolean;
  customizableText?: boolean;
  swatches: ColorSwatch[];
  features: string[];
}

export function validateProductDraft(draft: Partial<ProductDraft>): { ok: boolean; error?: string } {
  if (!draft.name || draft.name.trim().length < 3) {
    return { ok: false, error: 'Article name must be at least 3 characters.' };
  }
  if (typeof draft.price !== 'number' || !Number.isFinite(draft.price) || draft.price < 1) {
    return { ok: false, error: 'Please enter a valid price in INR (at least ₹1).' };
  }
  if (
    draft.compareAtPrice !== undefined &&
    draft.compareAtPrice > 0 &&
    draft.compareAtPrice <= draft.price
  ) {
    return { ok: false, error: 'Compare-at price must be greater than the selling price.' };
  }
  if (!draft.tagline || draft.tagline.trim().length < 6) {
    return { ok: false, error: 'Please add a short product tagline.' };
  }
  if (!draft.image || draft.image.trim().length < 4) {
    return { ok: false, error: 'Please select or provide a product image.' };
  }
  if (!draft.swatches || draft.swatches.length === 0) {
    return { ok: false, error: 'Select at least one filament color finish.' };
  }
  return { ok: true };
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/logos/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

export function isValidUpiId(raw: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(raw.trim());
}

export function luhnCheck(rawDigits: string): boolean {
  const digits = rawDigits.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateDemoCard(input: {
  holder: string;
  number: string;
  expiry: string;
  cvv: string;
}): { ok: boolean; error?: string; brand?: string } {
  const holder = input.holder.trim();
  const digits = input.number.replace(/\D/g, '');
  const exp = input.expiry.trim();
  const cvv = input.cvv.trim();

  if (holder.length < 2) {
    return { ok: false, error: 'Enter the cardholder name.' };
  }
  if (!luhnCheck(digits)) {
    return { ok: false, error: 'Enter a valid test card number (try the Fill Test Card button).' };
  }
  const expMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(exp);
  if (!expMatch) {
    return { ok: false, error: 'Enter expiry in MM/YY format.' };
  }
  const mm = Number(expMatch[1]);
  const yy = 2000 + Number(expMatch[2]);
  const now = new Date();
  const currentYm = now.getFullYear() * 12 + (now.getMonth() + 1);
  if (yy * 12 + mm < currentYm) {
    return { ok: false, error: 'Card expiry date is in the past.' };
  }
  if (!/^\d{3,4}$/.test(cvv)) {
    return { ok: false, error: 'Enter a 3 or 4 digit CVV.' };
  }

  let brand = 'Card';
  if (digits.startsWith('4')) brand = 'Visa';
  else if (/^(5[1-5]|2[2-7])/.test(digits)) brand = 'Mastercard';
  else if (/^(60|65|81|82|508)/.test(digits)) brand = 'RuPay';

  return { ok: true, brand };
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export function createSeedUsers(): UserAccount[] {
  return [
    {
      id: 'usr-admin-1',
      loginId: DEMO_ADMIN_CREDENTIALS.id,
      name: 'MRS Studio Admin',
      email: DEMO_ADMIN_CREDENTIALS.email,
      phone: '+91 98200 10001',
      role: 'admin',
      passwordHash: hashDemoPassword(DEMO_ADMIN_CREDENTIALS.password),
      createdAt: '2026-01-12T09:00:00.000Z',
      wishlist: [],
      addresses: [
        {
          id: 'addr-admin-1',
          label: 'Studio HQ',
          fullName: 'MRS Studio Admin',
          phone: '+91 98200 10001',
          address: 'Unit 4B, Industrial Estate, Andheri East',
          city: 'Mumbai',
          pincode: '400069',
        },
      ],
    },
    {
      id: 'usr-cust-1',
      name: 'Aarav Sharma',
      email: DEMO_CUSTOMER_CREDENTIALS.email,
      phone: '+91 98765 43210',
      role: 'customer',
      passwordHash: hashDemoPassword(DEMO_CUSTOMER_CREDENTIALS.password),
      createdAt: '2026-03-04T14:20:00.000Z',
      wishlist: ['helix-ambient-lamp', 'lunar-lithophane-globe'],
      addresses: [
        {
          id: 'addr-cust-1',
          label: 'Home',
          fullName: 'Aarav Sharma',
          phone: '+91 98765 43210',
          address: 'Flat 602, Skyview Residency, Bandra West',
          city: 'Mumbai',
          pincode: '400050',
        },
      ],
    },
  ];
}

export function createSeedOrders(products: Product[]): OrderRecord[] {
  const lamp = products.find((p) => p.id === 'helix-ambient-lamp');
  const caddy = products.find((p) => p.id === 'modulo-desk-caddy');
  const vase = products.find((p) => p.id === 'voronoi-twist-vase');

  return [
    {
      id: 'LL-2026-48219',
      userId: 'usr-cust-1',
      customerName: 'Aarav Sharma',
      customerEmail: DEMO_CUSTOMER_CREDENTIALS.email,
      customerPhone: '+91 98765 43210',
      address: 'Flat 602, Skyview Residency, Bandra West',
      city: 'Mumbai',
      pincode: '400050',
      items: [
        {
          id: lamp?.id ?? 'helix-ambient-lamp',
          name: lamp?.name ?? 'Helix Wave Table Lamp',
          price: lamp?.price ?? 1699,
          quantity: 1,
          image: lamp?.image ?? '/images/prod-spiral-lamp.webp',
          swatchName: 'Pearl White + Navy',
          swatchHex: '#F1F5F9',
        },
        {
          id: caddy?.id ?? 'modulo-desk-caddy',
          name: caddy?.name ?? 'Modulo Studio Desk Caddy',
          price: caddy?.price ?? 899,
          quantity: 1,
          image: caddy?.image ?? '/images/prod-desk-organizer.webp',
          swatchName: 'Precision Navy',
          swatchHex: '#062758',
          customText: 'Aarav’s Desk',
        },
      ],
      subtotal: 2598,
      discount: 260,
      shipping: 0,
      total: 2338,
      promoCode: 'LAYER10',
      paymentMethod: 'upi',
      paymentStatus: 'Paid (Demo)',
      paymentRef: 'DEMO_UPI_9K2A4110',
      status: 'Printing',
      createdAt: '2026-12-23T11:30:00.000Z',
      updatedAt: '2026-12-25T09:15:00.000Z',
    },
    {
      id: 'LL-2026-47902',
      customerName: 'Meera Iyer',
      customerEmail: 'meera.iyer@example.in',
      customerPhone: '+91 99001 77420',
      address: '14, Indiranagar 100 Feet Road',
      city: 'Bengaluru',
      pincode: '560038',
      items: [
        {
          id: vase?.id ?? 'voronoi-twist-vase',
          name: vase?.name ?? 'Twist Lattice Architectural Vase',
          price: vase?.price ?? 1299,
          quantity: 2,
          image: vase?.image ?? '/images/prod-geometric-vase.webp',
          swatchName: 'Cobalt & Pearl',
          swatchHex: '#0367D9',
        },
      ],
      subtotal: 2598,
      discount: 0,
      shipping: 0,
      total: 2598,
      paymentMethod: 'card',
      paymentStatus: 'Paid (Demo)',
      paymentRef: 'DEMO_CARD_3P8M7204',
      status: 'Shipped',
      createdAt: '2026-12-20T16:45:00.000Z',
      updatedAt: '2026-12-24T13:05:00.000Z',
    },
  ];
}
