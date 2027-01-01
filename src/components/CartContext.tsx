import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FREE_SHIPPING_THRESHOLD, MATERIALS, STANDARD_SHIPPING_FEE } from './data/catalog';
import { evaluatePromoCode } from '../utils/store';
import { useStore } from './StoreContext';

export function inferMaterialId(raw?: string): 'pla' | 'abs' | 'petg' {
  const text = (raw ?? '').toLowerCase();
  if (text.includes('abs')) return 'abs';
  if (text.includes('petg')) return 'petg';
  return 'pla';
}

export interface CartItem {
  cartKey: string;
  id: string;
  name: string;
  price: number;
  basePrice?: number;
  material?: string;
  quantity: number;
  image?: string;
  swatchName?: string;
  swatchHex?: string;
  customText?: string;
  isCustomPrint?: boolean;
  customSpecs?: {
    sourceLabel: string;
    material: string;
    dimensions: string;
    layerHeight: string;
    infill: number;
    leadTime: string;
    notes?: string;
  };
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'cartKey'>) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  updateItemMaterial: (cartKey: string, materialId: string) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  promoCode: string;
  promoError: string;
  promoApplied: boolean;
  promoDiscountPct: number;
  applyPromo: (code: string) => void;
  removePromo: () => void;
  itemCount: number;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  amountToFreeShipping: number;
  notify: (text: string) => void;
}

const STORAGE_KEY = 'layerlabs_cart_v1';
const MAX_ITEM_QTY = 500;

const CartContext = createContext<CartContextValue | null>(null);

function loadSafeCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CartItem => {
      if (!item || typeof item !== 'object') return false;
      const obj = item as Partial<CartItem>;
      return (
        typeof obj.cartKey === 'string' &&
        typeof obj.id === 'string' &&
        typeof obj.name === 'string' &&
        typeof obj.price === 'number' &&
        Number.isFinite(obj.price) &&
        obj.price >= 0 &&
        typeof obj.quantity === 'number' &&
        Number.isFinite(obj.quantity) &&
        obj.quantity >= 1
      );
    }).map((item) => ({
      ...item,
      quantity: Math.min(MAX_ITEM_QTY, Math.max(1, Math.round(item.quantity))),
    }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, promoCodes, notify } = useStore();
  const [items, setItems] = useState<CartItem[]>(loadSafeCart);
  const [isOpen, setIsOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  // Clear promo state automatically if user empties the cart item-by-item
  useEffect(() => {
    if (items.length === 0 && (promoApplied || promoCode || promoError)) {
      setPromoApplied(false);
      setPromoCode('');
      setPromoError('');
    }
  }, [items.length, promoApplied, promoCode, promoError]);

  const subtotalRaw = useMemo(
    () => items.reduce((acc, i) => acc + i.price * i.quantity, 0),
    [items]
  );

  // Drop applied promo cleanly if admin deletes/deactivates it or cart drops below minOrder
  useEffect(() => {
    if (!promoApplied || !promoCode) return;
    const check = evaluatePromoCode(promoCode, subtotalRaw, promoCodes);
    if (!check.ok) {
      setPromoApplied(false);
      setPromoCode('');
      setPromoError(check.error ?? 'Promo code is no longer valid.');
    }
  }, [promoApplied, promoCode, subtotalRaw, promoCodes]);

  const addItem = useCallback(
    (incoming: Omit<CartItem, 'cartKey'>) => {
      const safeQty = Math.min(MAX_ITEM_QTY, Math.max(1, Math.round(incoming.quantity || 1)));
      const catalogProduct = products.find((p) => p.id === incoming.id);
      const inferredMatId = inferMaterialId(incoming.material ?? incoming.customSpecs?.material ?? catalogProduct?.material);
      const matLabel = MATERIALS.find((m) => m.id === inferredMatId)?.shortLabel ?? 'PLA';
      const basePrice = incoming.basePrice ?? incoming.price;

      const key = incoming.isCustomPrint
        ? [
            'custom',
            incoming.name.trim().toLowerCase(),
            incoming.swatchName ?? 'default',
            incoming.customSpecs?.sourceLabel ?? '',
            matLabel.toLowerCase(),
            incoming.customSpecs?.dimensions ?? '',
            incoming.customSpecs?.layerHeight ?? '',
            String(incoming.customSpecs?.infill ?? ''),
            (incoming.customSpecs?.notes ?? '').trim().toLowerCase(),
          ].join('__')
        : `${incoming.id}__${incoming.swatchName ?? 'default'}__${matLabel.toLowerCase()}__${(incoming.customText ?? '').trim().toLowerCase()}`;

      setItems((prev) => {
        const existingIdx = prev.findIndex((x) => x.cartKey === key);
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: Math.min(MAX_ITEM_QTY, next[existingIdx].quantity + safeQty),
          };
          return next;
        }
        return [
          ...prev,
          { ...incoming, basePrice, material: matLabel, quantity: safeQty, cartKey: key },
        ];
      });
      notify(`Added “${incoming.name}” (${matLabel}) to cart`);
    },
    [products, notify]
  );

  const updateItemMaterial = useCallback(
    (cartKey: string, materialId: string) => {
      const nextMat = MATERIALS.find((m) => m.id === materialId);
      if (!nextMat) return;

      setItems((prev) => {
        const idx = prev.findIndex((x) => x.cartKey === cartKey);
        if (idx < 0) return prev;
        const item = prev[idx];
        const currentMatId = inferMaterialId(item.material ?? item.customSpecs?.material);
        if (currentMatId === nextMat.id) return prev;

        const catalogProduct = products.find((p) => p.id === item.id);
        const baseMatId = inferMaterialId(catalogProduct?.material ?? item.material ?? item.customSpecs?.material);
        const baseMat = MATERIALS.find((m) => m.id === baseMatId) ?? MATERIALS[0];
        const weightGrams = catalogProduct?.weightGrams ?? 0;
        const basePrice = item.basePrice ?? item.price;
        const priceDelta = Math.round((nextMat.pricePerGram - baseMat.pricePerGram) * weightGrams);
        const nextPrice = Math.max(1, basePrice + priceDelta);

        const nextKey = item.isCustomPrint
          ? [
              'custom',
              item.name.trim().toLowerCase(),
              item.swatchName ?? 'default',
              item.customSpecs?.sourceLabel ?? '',
              nextMat.shortLabel.toLowerCase(),
              item.customSpecs?.dimensions ?? '',
              item.customSpecs?.layerHeight ?? '',
              String(item.customSpecs?.infill ?? ''),
              (item.customSpecs?.notes ?? '').trim().toLowerCase(),
            ].join('__')
          : `${item.id}__${item.swatchName ?? 'default'}__${nextMat.shortLabel.toLowerCase()}__${(item.customText ?? '').trim().toLowerCase()}`;

        const updatedItem: CartItem = {
          ...item,
          cartKey: nextKey,
          basePrice,
          material: nextMat.shortLabel,
          price: nextPrice,
          customSpecs: item.customSpecs
            ? { ...item.customSpecs, material: nextMat.name }
            : undefined,
        };

        // Merge if another line already exists with the exact same product + swatch + material + text
        const dupIdx = prev.findIndex((x, i) => i !== idx && x.cartKey === nextKey);
        if (dupIdx >= 0) {
          const next = prev.filter((_, i) => i !== idx);
          const targetIdx = dupIdx > idx ? dupIdx - 1 : dupIdx;
          next[targetIdx] = {
            ...next[targetIdx],
            quantity: Math.min(MAX_ITEM_QTY, next[targetIdx].quantity + item.quantity),
          };
          return next;
        }

        const next = [...prev];
        next[idx] = updatedItem;
        return next;
      });
      notify(`Switched material to ${nextMat.shortLabel}`);
    },
    [products, notify]
  );

  const updateQuantity = useCallback((cartKey: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: Math.min(MAX_ITEM_QTY, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setPromoApplied(false);
    setPromoCode('');
    setPromoError('');
  }, []);

  const applyPromo = useCallback(
    (rawCode: string) => {
      const result = evaluatePromoCode(rawCode, subtotalRaw, promoCodes);
      if (result.ok && result.promo) {
        setPromoCode(result.promo.code);
        setPromoApplied(true);
        setPromoError('');
        notify(`Code ${result.promo.code} applied — ${result.promo.discountPct}% off your order`);
      } else {
        setPromoApplied(false);
        setPromoCode('');
        setPromoError(result.error ?? 'Invalid or expired promo code.');
      }
    },
    [notify, promoCodes, subtotalRaw]
  );

  const removePromo = useCallback(() => {
    setPromoApplied(false);
    setPromoCode('');
    setPromoError('');
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
    const subtotal = subtotalRaw;
    const activePromo = promoApplied
      ? evaluatePromoCode(promoCode, subtotal, promoCodes)
      : { ok: false, discountAmount: 0, promo: undefined };
    const discount = activePromo.ok ? activePromo.discountAmount : 0;
    const promoDiscountPct = activePromo.ok && activePromo.promo ? activePromo.promo.discountPct : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping =
      afterDiscount === 0 || afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
    const total = afterDiscount + shipping;
    const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - afterDiscount);

    return {
      items,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      updateQuantity,
      updateItemMaterial,
      removeItem,
      clearCart,
      promoCode,
      promoError,
      promoApplied,
      promoDiscountPct,
      applyPromo,
      removePromo,
      itemCount,
      subtotal,
      discount,
      shipping,
      total,
      amountToFreeShipping,
      notify,
    };
  }, [
    items,
    isOpen,
    subtotalRaw,
    promoCode,
    promoError,
    promoApplied,
    promoCodes,
    addItem,
    updateQuantity,
    updateItemMaterial,
    removeItem,
    clearCart,
    applyPromo,
    removePromo,
    notify,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
