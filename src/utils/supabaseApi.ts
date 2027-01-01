/**
 * Thin typed row-mapping helpers between Supabase Postgres snake_case tables
 * and LayerLabs camelCase domain types.
 */
import type { Product } from '../components/data/catalog';
import type { OrderRecord, PromoCodeRecord, SavedAddress, UserAccount, UserRole } from './store';

export interface DbProductRow {
  id: string;
  name: string;
  category: Product['category'];
  category_label: string;
  price: number;
  compare_at_price: number | null;
  image: string;
  alt: string;
  tagline: string;
  description: string;
  badge: string | null;
  material: string;
  layer_height: string;
  dimensions: string;
  weight_grams: number;
  print_hours: number;
  lead_time_days: string;
  rating: number;
  review_count: number;
  in_stock: boolean;
  customizable_text: boolean;
  swatches: Product['swatches'];
  features: string[];
}

export function mapDbProductToProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    categoryLabel: row.category_label,
    price: row.price,
    compareAtPrice: row.compare_at_price ?? undefined,
    image: row.image,
    alt: row.alt,
    tagline: row.tagline,
    description: row.description,
    badge: row.badge ?? undefined,
    material: row.material,
    layerHeight: row.layer_height,
    dimensions: row.dimensions,
    weightGrams: row.weight_grams,
    printHours: row.print_hours,
    leadTimeDays: row.lead_time_days,
    rating: Number(row.rating),
    reviewCount: row.review_count,
    inStock: row.in_stock,
    customizableText: row.customizable_text,
    swatches: Array.isArray(row.swatches) ? row.swatches : [],
    features: Array.isArray(row.features) ? row.features : [],
  };
}

export function mapProductToDbRow(p: Product): DbProductRow {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    category_label: p.categoryLabel,
    price: p.price,
    compare_at_price: p.compareAtPrice ?? null,
    image: p.image,
    alt: p.alt,
    tagline: p.tagline,
    description: p.description,
    badge: p.badge ?? null,
    material: p.material,
    layer_height: p.layerHeight,
    dimensions: p.dimensions,
    weight_grams: p.weightGrams,
    print_hours: p.printHours,
    lead_time_days: p.leadTimeDays,
    rating: p.rating,
    review_count: p.reviewCount,
    in_stock: p.inStock,
    customizable_text: Boolean(p.customizableText),
    swatches: p.swatches,
    features: p.features,
  };
}

export interface DbPromoRow {
  code: string;
  discount_pct: number;
  min_order: number;
  active: boolean;
  description: string;
}

export function mapDbPromo(row: DbPromoRow): PromoCodeRecord {
  return {
    code: row.code,
    discountPct: row.discount_pct,
    minOrder: row.min_order,
    active: row.active,
    description: row.description,
  };
}

export interface DbAddressRow {
  id: string;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
}

export function mapDbAddress(row: DbAddressRow): SavedAddress {
  return {
    id: row.id,
    label: row.label,
    fullName: row.full_name,
    phone: row.phone,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
  };
}

export interface DbOrderRow {
  id: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address: string;
  city: string;
  pincode: string;
  gstin: string | null;
  items: OrderRecord['items'];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  promo_code: string | null;
  payment_method: OrderRecord['paymentMethod'];
  payment_status: OrderRecord['paymentStatus'];
  payment_ref: string;
  status: OrderRecord['status'];
  created_at: string;
  updated_at: string;
}

export function mapDbOrder(row: DbOrderRow): OrderRecord {
  return {
    id: row.id,
    userId: row.user_id ?? undefined,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    gstin: row.gstin ?? undefined,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: row.subtotal,
    discount: row.discount,
    shipping: row.shipping,
    total: row.total,
    promoCode: row.promo_code ?? undefined,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentRef: row.payment_ref,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapOrderToDbRow(o: OrderRecord): DbOrderRow {
  return {
    id: o.id,
    user_id: o.userId ?? null,
    customer_name: o.customerName,
    customer_email: o.customerEmail,
    customer_phone: o.customerPhone,
    address: o.address,
    city: o.city,
    pincode: o.pincode,
    gstin: o.gstin ?? null,
    items: o.items,
    subtotal: o.subtotal,
    discount: o.discount,
    shipping: o.shipping,
    total: o.total,
    promo_code: o.promoCode ?? null,
    payment_method: o.paymentMethod,
    payment_status: o.paymentStatus,
    payment_ref: o.paymentRef,
    status: o.status,
    created_at: o.createdAt,
    updated_at: o.updatedAt,
  };
}

export interface DbProfileRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
}

export function mapDbProfileToUser(
  profile: DbProfileRow,
  wishlist: string[] = [],
  addresses: SavedAddress[] = []
): UserAccount {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? undefined,
    role: profile.role,
    passwordHash: 'supabase-auth',
    createdAt: profile.created_at,
    wishlist,
    addresses,
  };
}
