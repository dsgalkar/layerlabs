/**
 * Lightweight client-side URL & document title sync helper (no heavy router package needed).
 * Supports shareable URLs for products (`/?product=slug`), shop categories (`/?category=lighting`),
 * and search queries (`/?q=lamp`), plus clean dynamic `<title>` updates per view/section.
 */
import type { CategoryId } from '../components/data/catalog';

const BASE_TITLE = 'LayerLabs — Precision 3D Printed Articles & Custom Manufacturing';

const VALID_CATEGORIES = new Set<CategoryId>([
  'all',
  'lighting',
  'planters',
  'desk',
  'decor',
  'gifts',
]);

export function readUrlState(): {
  productId: string | null;
  category: CategoryId;
  query: string;
} {
  if (typeof window === 'undefined') {
    return { productId: null, category: 'all', query: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawCat = (params.get('category') ?? 'all') as CategoryId;
  return {
    productId: params.get('product'),
    category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'all',
    query: params.get('q') ?? '',
  };
}

export function updateUrlState(
  patch: { productId?: string | null; category?: CategoryId; query?: string },
  hash?: string
): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);

  if (patch.productId !== undefined) {
    if (patch.productId) params.set('product', patch.productId);
    else params.delete('product');
  }
  if (patch.category !== undefined) {
    if (patch.category && patch.category !== 'all') params.set('category', patch.category);
    else params.delete('category');
  }
  if (patch.query !== undefined) {
    if (patch.query.trim()) params.set('q', patch.query.trim());
    else params.delete('q');
  }

  const qs = params.toString();
  const nextHash = hash !== undefined ? hash : window.location.hash;
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${nextHash}`;
  if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.pushState({}, '', nextUrl);
  }
}

export function setPageTitle(sectionTitle?: string): void {
  if (typeof document === 'undefined') return;
  document.title = sectionTitle ? `${sectionTitle} — LayerLabs` : BASE_TITLE;
}
