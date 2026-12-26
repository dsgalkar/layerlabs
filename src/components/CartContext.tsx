import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../data/catalog';

export interface CartItem {
  cartKey: string;
  id: string;
  name: string;
  price: number;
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

interface ToastMessage {
  id: number;
  text: string;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'cartKey'>) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  promoCode: string;
  promoError: string;
  promoApplied: boolean;
  applyPromo: (code: string) => void;
  removePromo: () => void;
  itemCount: number;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  amountToFreeShipping: number;
  toast: ToastMessage | null;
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
  const [items, setItems] = useState<CartItem[]>(loadSafeCart);
  const [isOpen, setIsOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  const notify = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const addItem = useCallback(
    (incoming: Omit<CartItem, 'cartKey'>) => {
      const safeQty = Math.min(MAX_ITEM_QTY, Math.max(1, Math.round(incoming.quantity || 1)));
      const key = incoming.isCustomPrint
        ? `${incoming.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        : `${incoming.id}__${incoming.swatchName ?? 'default'}__${(incoming.customText ?? '').trim().toLowerCase()}`;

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
        return [...prev, { ...incoming, quantity: safeQty, cartKey: key }];
      });
      notify(`Added “${incoming.name}” to cart`);
    },
    [notify]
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

  const applyPromo = useCallback((rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setPromoError('Enter a promo code to apply a discount.');
      return;
    }
    if (clean === 'LAYER10' || clean === 'MRS10') {
      setPromoCode(clean);
      setPromoApplied(true);
      setPromoError('');
      notify(`Code ${clean} applied — 10% off your order`);
    } else {
      setPromoApplied(false);
      setPromoCode('');
      setPromoError('Code not recognized. Try LAYER10 for 10% off.');
    }
  }, [notify]);

  const removePromo = useCallback(() => {
    setPromoApplied(false);
    setPromoCode('');
    setPromoError('');
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
    const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
    const discount = promoApplied ? Math.round(subtotal * 0.1) : 0;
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
      removeItem,
      clearCart,
      promoCode,
      promoError,
      promoApplied,
      applyPromo,
      removePromo,
      itemCount,
      subtotal,
      discount,
      shipping,
      total,
      amountToFreeShipping,
      toast,
      notify,
    };
  }, [items, isOpen, promoCode, promoError, promoApplied, toast, addItem, updateQuantity, removeItem, clearCart, applyPromo, removePromo, notify]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
