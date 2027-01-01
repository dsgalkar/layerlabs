import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { PRODUCTS, type Product } from './data/catalog';
import {
  createSeedOrders,
  createSeedUsers,
  DEFAULT_PROMOS,
  hashDemoPassword,
  slugifyProductId,
  validateProductDraft,
  type OrderRecord,
  type OrderStatus,
  type ProductDraft,
  type PromoCodeRecord,
  type SavedAddress,
  type UserAccount,
} from '../utils/store';
import { EMAIL_REGEX, isValidIndianPhone } from '../utils/pricing';
import { isSupabaseConfigured, supabase } from '../utils/supabase';
import { getAmplifyBackend, isAmplifyBackendConfigured } from '../utils/amplifyBackend';
import {
  mapDbAddress,
  mapDbOrder,
  mapDbProductToProduct,
  mapDbProfileToUser,
  mapDbPromo,
  mapOrderToDbRow,
  mapProductToDbRow,
  type DbAddressRow,
  type DbOrderRow,
  type DbProductRow,
  type DbProfileRow,
  type DbPromoRow,
} from '../utils/supabaseApi';

export type AccountTab = 'orders' | 'wishlist' | 'addresses' | 'profile';
export type AuthTab = 'login' | 'register';

interface ToastMessage {
  id: number;
  text: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface StoreContextValue {
  backendMode: 'amplify-gen3' | 'supabase' | 'local';
  // Catalog
  products: Product[];
  addProduct: (draft: ProductDraft) => ActionResult & { product?: Product };
  updateProduct: (id: string, draft: ProductDraft) => ActionResult;
  deleteProduct: (id: string) => void;
  duplicateProduct: (id: string) => void;
  toggleProductStock: (id: string) => void;

  // Auth & Users
  users: UserAccount[];
  currentUser: UserAccount | null;
  login: (email: string, password: string) => ActionResult;
  register: (input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => ActionResult;
  logout: () => void;
  updateProfile: (input: { name: string; phone?: string }) => ActionResult;
  saveAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  removeAddress: (id: string) => void;

  // Wishlist
  wishlistIds: string[];
  wishlistProducts: Product[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  clearWishlist: () => void;

  // Orders
  orders: OrderRecord[];
  myOrders: OrderRecord[];
  createOrder: (
    order: Omit<OrderRecord, 'createdAt' | 'updatedAt' | 'status'> & { status?: OrderStatus }
  ) => OrderRecord;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  cancelMyOrder: (orderId: string) => ActionResult;
  deleteOrder: (orderId: string) => void;

  // Promos
  promoCodes: PromoCodeRecord[];
  addPromoCode: (promo: PromoCodeRecord) => ActionResult;
  togglePromoCode: (code: string) => void;
  deletePromoCode: (code: string) => void;

  // Reset
  resetDemoData: () => void;

  // Shared UI overlay controls
  authOpen: boolean;
  authInitialTab: AuthTab;
  openAuth: (tab?: AuthTab) => void;
  closeAuth: () => void;

  wishlistOpen: boolean;
  openWishlist: () => void;
  closeWishlist: () => void;

  accountOpen: boolean;
  accountTab: AccountTab;
  openAccount: (tab?: AccountTab) => void;
  closeAccount: () => void;

  adminOpen: boolean;
  openAdmin: () => void;
  closeAdmin: () => void;

  // Shared Toast
  toast: ToastMessage | null;
  notify: (text: string) => void;
}

const KEYS = {
  products: 'layerlabs_products_v1',
  users: 'layerlabs_users_v1',
  session: 'layerlabs_session_v1',
  guestWishlist: 'layerlabs_guest_wishlist_v1',
  orders: 'layerlabs_orders_v1',
  promos: 'layerlabs_promos_v1',
} as const;

const StoreContext = createContext<StoreContextValue | null>(null);

function readStorage<T>(key: string, fallback: T, validate?: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function isArray(v: unknown): v is unknown[] {
  return Array.isArray(v);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(() => {
    const loaded = readStorage<Product[]>(KEYS.products, PRODUCTS, (v): v is Product[] =>
      isArray(v) && v.length > 0 && v.every((item) => !!item && typeof (item as Product).id === 'string' && typeof (item as Product).price === 'number')
    );
    return loaded;
  });

  const [users, setUsers] = useState<UserAccount[]>(() => {
    const seed = createSeedUsers();
    const loaded = readStorage<UserAccount[]>(KEYS.users, seed, (v): v is UserAccount[] =>
      isArray(v) && v.length > 0 && v.every((u) => !!u && typeof (u as UserAccount).email === 'string' && typeof (u as UserAccount).role === 'string')
    );
    // Ensure seeded demo admin always exists if someone clears partial state
    if (!loaded.some((u) => u.role === 'admin')) return [...seed, ...loaded];
    return loaded;
  });

  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(KEYS.session);
    } catch {
      return null;
    }
  });

  const [guestWishlist, setGuestWishlist] = useState<string[]>(() =>
    readStorage<string[]>(KEYS.guestWishlist, [], (v): v is string[] =>
      isArray(v) && v.every((id) => typeof id === 'string')
    )
  );

  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readStorage<OrderRecord[]>(KEYS.orders, createSeedOrders(PRODUCTS), (v): v is OrderRecord[] =>
      isArray(v) && v.every((o) => !!o && typeof (o as OrderRecord).id === 'string')
    )
  );

  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>(() =>
    readStorage<PromoCodeRecord[]>(KEYS.promos, DEFAULT_PROMOS, (v): v is PromoCodeRecord[] =>
      isArray(v) && v.every((p) => !!p && typeof (p as PromoCodeRecord).code === 'string')
    )
  );

  // Overlay state
  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<AuthTab>('login');
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountTab>('orders');
  const [adminOpen, setAdminOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => writeStorage(KEYS.products, products), [products]);
  useEffect(() => writeStorage(KEYS.users, users), [users]);
  useEffect(() => writeStorage(KEYS.guestWishlist, guestWishlist), [guestWishlist]);
  useEffect(() => writeStorage(KEYS.orders, orders), [orders]);
  useEffect(() => writeStorage(KEYS.promos, promoCodes), [promoCodes]);

  useEffect(() => {
    try {
      if (sessionUserId) localStorage.setItem(KEYS.session, sessionUserId);
      else localStorage.removeItem(KEYS.session);
    } catch {
      // Ignore storage errors
    }
  }, [sessionUserId]);

  // Hydrate live catalog & promos from AWS Amplify Gen 3 Data API when configured
  useEffect(() => {
    const amplify = getAmplifyBackend();
    if (!amplify) return;
    let active = true;

    const hydrateAmplify = async () => {
      try {
        const [prodRes, promoRes] = await Promise.all([
          amplify.from('products').select('*').order('created_at', { ascending: false }),
          amplify.from('promo_codes').select('*'),
        ]);
        if (!active) return;
        if (Array.isArray(prodRes.data) && prodRes.data.length > 0) {
          setProducts((prodRes.data as DbProductRow[]).map(mapDbProductToProduct));
        }
        if (Array.isArray(promoRes.data) && promoRes.data.length > 0) {
          setPromoCodes((promoRes.data as DbPromoRow[]).map(mapDbPromo));
        }
      } catch {
        // Keep local fallback cleanly when offline or before migrations run
      }
    };

    void hydrateAmplify();
    return () => {
      active = false;
    };
  }, []);

  // Hydrate live catalog, promos, and orders from Supabase when env keys are configured
  useEffect(() => {
    if (isAmplifyBackendConfigured) return;
    const client = supabase;
    if (!client) return;
    let active = true;

    const hydrate = async () => {
      try {
        const [prodRes, promoRes] = await Promise.all([
          client.from('products').select('*').order('created_at', { ascending: false }),
          client.from('promo_codes').select('*'),
        ]);
        if (!active) return;
        if (prodRes.data && prodRes.data.length > 0) {
          setProducts((prodRes.data as DbProductRow[]).map(mapDbProductToProduct));
        }
        if (promoRes.data && promoRes.data.length > 0) {
          setPromoCodes((promoRes.data as DbPromoRow[]).map(mapDbPromo));
        }

        const { data: sessionData } = await client.auth.getSession();
        const authUser = sessionData?.session?.user;
        if (authUser && active) {
          const [profRes, addrRes, wishRes, ordRes] = await Promise.all([
            client.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
            client.from('addresses').select('*').eq('user_id', authUser.id),
            client.from('wishlist_items').select('product_id').eq('user_id', authUser.id),
            client.from('orders').select('*').order('created_at', { ascending: false }),
          ]);
          if (profRes.data && active) {
            const mapped = mapDbProfileToUser(
              profRes.data as DbProfileRow,
              (wishRes.data ?? []).map((w: { product_id: string }) => w.product_id),
              ((addrRes.data ?? []) as DbAddressRow[]).map(mapDbAddress)
            );
            setUsers((prev) => [mapped, ...prev.filter((u) => u.id !== mapped.id)]);
            setSessionUserId(mapped.id);
          }
          if (ordRes.data && active) {
            setOrders((ordRes.data as DbOrderRow[]).map(mapDbOrder));
          }
        }
      } catch {
        // Keep local fallback gracefully if network/RLS blocks
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  const currentUser = useMemo(
    () => users.find((u) => u.id === sessionUserId) ?? null,
    [users, sessionUserId]
  );

  // Close admin console immediately if user loses admin role or signs out
  useEffect(() => {
    if (adminOpen && currentUser?.role !== 'admin') {
      setAdminOpen(false);
    }
  }, [adminOpen, currentUser]);

  const notify = useCallback((text: string) => {
    setToast({ id: Date.now() + Math.floor(Math.random() * 100), text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // --- Catalog CRUD ---
  const addProduct = useCallback(
    (draft: ProductDraft) => {
      const check = validateProductDraft(draft);
      if (!check.ok) return check;
      const baseId = slugifyProductId(draft.name);
      const uniqueId = products.some((p) => p.id === baseId)
        ? `${baseId}-${Date.now().toString(36).slice(-4)}`
        : baseId;

      const product: Product = {
        id: uniqueId,
        name: draft.name.trim(),
        category: draft.category,
        categoryLabel: draft.categoryLabel,
        price: Math.round(draft.price),
        compareAtPrice:
          draft.compareAtPrice && draft.compareAtPrice > draft.price
            ? Math.round(draft.compareAtPrice)
            : undefined,
        image: draft.image.trim(),
        alt: draft.alt?.trim() || `${draft.name.trim()} — LayerLabs 3D printed article`,
        tagline: draft.tagline.trim(),
        description: draft.description.trim() || draft.tagline.trim(),
        badge: draft.badge?.trim() || undefined,
        material: draft.material.trim() || 'Matte Bio-PLA+',
        layerHeight: draft.layerHeight.trim() || '0.16 mm',
        dimensions: draft.dimensions.trim() || '120 × 120 × 140 mm',
        weightGrams: Math.max(10, Math.round(draft.weightGrams || 220)),
        printHours: Math.max(1, Math.round(draft.printHours || 8)),
        leadTimeDays: draft.leadTimeDays.trim() || '2–3 days',
        rating: 5.0,
        reviewCount: 0,
        inStock: draft.inStock,
        customizableText: Boolean(draft.customizableText),
        swatches: draft.swatches,
        features: draft.features.filter((f) => f.trim().length > 0),
      };

      setProducts((prev) => [product, ...prev]);
      if (supabase) {
        void supabase.from('products').upsert(mapProductToDbRow(product));
      }
      notify(`Added “${product.name}” to catalog`);
      return { ok: true, product };
    },
    [products, notify]
  );

  const updateProduct = useCallback(
    (id: string, draft: ProductDraft): ActionResult => {
      const check = validateProductDraft(draft);
      if (!check.ok) return check;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
              ...p,
              name: draft.name.trim(),
              category: draft.category,
              categoryLabel: draft.categoryLabel,
              price: Math.round(draft.price),
              compareAtPrice:
                draft.compareAtPrice && draft.compareAtPrice > draft.price
                  ? Math.round(draft.compareAtPrice)
                  : undefined,
              image: draft.image.trim(),
              alt: draft.alt?.trim() || `${draft.name.trim()} — LayerLabs 3D printed article`,
              tagline: draft.tagline.trim(),
              description: draft.description.trim() || draft.tagline.trim(),
              badge: draft.badge?.trim() || undefined,
              material: draft.material.trim() || p.material,
              layerHeight: draft.layerHeight.trim() || p.layerHeight,
              dimensions: draft.dimensions.trim() || p.dimensions,
              weightGrams: Math.max(10, Math.round(draft.weightGrams || p.weightGrams)),
              printHours: Math.max(1, Math.round(draft.printHours || p.printHours)),
              leadTimeDays: draft.leadTimeDays.trim() || p.leadTimeDays,
              inStock: draft.inStock,
              customizableText: Boolean(draft.customizableText),
              swatches: draft.swatches,
              features: draft.features.filter((f) => f.trim().length > 0),
            }
            : p
        )
      );
      notify(`Updated “${draft.name.trim()}”`);
      return { ok: true };
    },
    [notify]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setGuestWishlist((prev) => prev.filter((wid) => wid !== id));
      setUsers((prev) =>
        prev.map((u) => ({ ...u, wishlist: u.wishlist.filter((wid) => wid !== id) }))
      );
      if (target) notify(`Removed “${target.name}” from catalog`);
    },
    [products, notify]
  );

  const duplicateProduct = useCallback(
    (id: string) => {
      const src = products.find((p) => p.id === id);
      if (!src) return;
      const copy: Product = {
        ...src,
        id: `${slugifyProductId(src.name)}-${Date.now().toString(36).slice(-4)}`,
        name: `${src.name} (Copy)`,
        badge: 'Draft',
        reviewCount: 0,
      };
      setProducts((prev) => [copy, ...prev]);
      notify(`Duplicated “${src.name}”`);
    },
    [products, notify]
  );

  const toggleProductStock = useCallback(
    (id: string) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const next = !p.inStock;
          notify(`“${p.name}” marked ${next ? 'In Stock' : 'Out of Stock'}`);
          return { ...p, inStock: next };
        })
      );
    },
    [notify]
  );

  // --- Auth & Profile ---
  const login = useCallback(
    (rawEmail: string, password: string): ActionResult => {
      const email = rawEmail.trim().toLowerCase();
      if (!EMAIL_REGEX.test(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (!password) {
        return { ok: false, error: 'Please enter your password.' };
      }
      const user = users.find((u) => u.email.toLowerCase() === email);
      if (!user || user.passwordHash !== hashDemoPassword(password)) {
        return { ok: false, error: 'Invalid email or password.' };
      }

      // Merge any guest wishlist items into this account cleanly
      if (guestWishlist.length > 0) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id
              ? { ...u, wishlist: Array.from(new Set([...u.wishlist, ...guestWishlist])) }
              : u
          )
        );
        setGuestWishlist([]);
      }

      setSessionUserId(user.id);
      setAuthOpen(false);
      notify(`Welcome back, ${user.name.split(' ')[0]}!`);
      return { ok: true };
    },
    [users, guestWishlist, notify]
  );

  const register = useCallback(
    (input: { name: string; email: string; password: string; phone?: string }): ActionResult => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      const phone = input.phone?.trim() ?? '';

      if (name.length < 2) {
        return { ok: false, error: 'Please enter your full name.' };
      }
      if (!EMAIL_REGEX.test(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (phone && !isValidIndianPhone(phone)) {
        return { ok: false, error: 'Enter a valid 10-digit Indian phone number or leave it blank.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const newUser: UserAccount = {
        id: `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        email,
        phone: phone || undefined,
        role: 'customer', // Never allow self-registration as admin
        passwordHash: hashDemoPassword(input.password),
        createdAt: new Date().toISOString(),
        wishlist: [...guestWishlist],
        addresses: [],
      };

      setUsers((prev) => [...prev, newUser]);
      setGuestWishlist([]);
      setSessionUserId(newUser.id);
      setAuthOpen(false);
      notify(`Account created — welcome to LayerLabs, ${name.split(' ')[0]}!`);
      return { ok: true };
    },
    [users, guestWishlist, notify]
  );

  const logout = useCallback(() => {
    setSessionUserId(null);
    setAdminOpen(false);
    setAccountOpen(false);
    notify('Signed out of LayerLabs');
  }, [notify]);

  const updateProfile = useCallback(
    (input: { name: string; phone?: string }): ActionResult => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      const name = input.name.trim();
      const phone = input.phone?.trim() ?? '';
      if (name.length < 2) return { ok: false, error: 'Name must be at least 2 characters.' };
      if (phone && !isValidIndianPhone(phone)) {
        return { ok: false, error: 'Enter a valid 10-digit Indian phone number.' };
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id ? { ...u, name, phone: phone || undefined } : u
        )
      );
      notify('Profile updated');
      return { ok: true };
    },
    [currentUser, notify]
  );

  const saveAddress = useCallback(
    (addr: Omit<SavedAddress, 'id'>) => {
      if (!currentUser) return;
      const saved: SavedAddress = {
        ...addr,
        id: `addr-${Date.now().toString(36)}`,
      };
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id ? { ...u, addresses: [saved, ...u.addresses] } : u
        )
      );
      notify(`Saved “${addr.label}” address`);
    },
    [currentUser, notify]
  );

  const removeAddress = useCallback(
    (id: string) => {
      if (!currentUser) return;
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUser.id
            ? { ...u, addresses: u.addresses.filter((a) => a.id !== id) }
            : u
        )
      );
      notify('Address removed');
    },
    [currentUser, notify]
  );

  // --- Wishlist ---
  const wishlistIds = useMemo(() => {
    const raw = currentUser ? currentUser.wishlist : guestWishlist;
    // Keep only ids that still exist in catalog
    const validSet = new Set(products.map((p) => p.id));
    return raw.filter((id) => validSet.has(id));
  }, [currentUser, guestWishlist, products]);

  const wishlistProducts = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return wishlistIds.map((id) => map.get(id)).filter((p): p is Product => Boolean(p));
  }, [wishlistIds, products]);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      const prod = products.find((p) => p.id === productId);
      if (currentUser) {
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== currentUser.id) return u;
            const exists = u.wishlist.includes(productId);
            const next = exists
              ? u.wishlist.filter((id) => id !== productId)
              : [productId, ...u.wishlist];
            if (prod) notify(exists ? `Removed “${prod.name}” from wishlist` : `Saved “${prod.name}” to wishlist`);
            return { ...u, wishlist: next };
          })
        );
      } else {
        setGuestWishlist((prev) => {
          const exists = prev.includes(productId);
          if (prod) notify(exists ? `Removed “${prod.name}” from wishlist` : `Saved “${prod.name}” to wishlist`);
          return exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
        });
      }
    },
    [currentUser, products, notify]
  );

  const clearWishlist = useCallback(() => {
    if (currentUser) {
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, wishlist: [] } : u))
      );
    } else {
      setGuestWishlist([]);
    }
    notify('Wishlist cleared');
  }, [currentUser, notify]);

  // --- Orders ---
  const myOrders = useMemo(() => {
    if (!currentUser) return [];
    const email = currentUser.email.toLowerCase();
    return orders.filter(
      (o) => o.userId === currentUser.id || o.customerEmail.toLowerCase() === email
    );
  }, [orders, currentUser]);

  const createOrder = useCallback(
    (incoming: Omit<OrderRecord, 'createdAt' | 'updatedAt' | 'status'> & { status?: OrderStatus }) => {
      const now = new Date().toISOString();
      const record: OrderRecord = {
        ...incoming,
        userId: incoming.userId ?? currentUser?.id,
        status: incoming.status ?? 'Confirmed',
        createdAt: now,
        updatedAt: now,
      };
      setOrders((prev) => [record, ...prev]);
      if (supabase) {
        void supabase.from('orders').insert(mapOrderToDbRow(record));
      }
      return record;
    },
    [currentUser]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const now = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status, updatedAt: now } : o))
      );
      notify(`Order ${orderId} updated to ${status}`);
    },
    [notify]
  );

  const cancelMyOrder = useCallback(
    (orderId: string): ActionResult => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, error: 'Order not found.' };
      if (target.status !== 'Confirmed') {
        return { ok: false, error: 'Only orders in Confirmed status can be cancelled.' };
      }
      const now = new Date().toISOString();
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'Cancelled', updatedAt: now } : o))
      );
      notify(`Order ${orderId} cancelled`);
      return { ok: true };
    },
    [orders, notify]
  );

  const deleteOrder = useCallback(
    (orderId: string) => {
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      notify(`Order ${orderId} deleted`);
    },
    [notify]
  );

  // --- Promo Codes ---
  const addPromoCode = useCallback(
    (promo: PromoCodeRecord): ActionResult => {
      const code = promo.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 3) {
        return { ok: false, error: 'Promo code must be at least 3 alphanumeric characters.' };
      }
      if (promo.discountPct < 1 || promo.discountPct > 75) {
        return { ok: false, error: 'Discount percentage must be between 1% and 75%.' };
      }
      if (promoCodes.some((p) => p.code.toUpperCase() === code)) {
        return { ok: false, error: `Promo code ${code} already exists.` };
      }
      const entry: PromoCodeRecord = {
        ...promo,
        code,
        minOrder: Math.max(0, Math.round(promo.minOrder || 0)),
        discountPct: Math.round(promo.discountPct),
      };
      setPromoCodes((prev) => [entry, ...prev]);
      notify(`Promo code ${code} created (${entry.discountPct}% off)`);
      return { ok: true };
    },
    [promoCodes, notify]
  );

  const togglePromoCode = useCallback(
    (code: string) => {
      setPromoCodes((prev) =>
        prev.map((p) => (p.code === code ? { ...p, active: !p.active } : p))
      );
      notify(`Updated promo code ${code}`);
    },
    [notify]
  );

  const deletePromoCode = useCallback(
    (code: string) => {
      setPromoCodes((prev) => prev.filter((p) => p.code !== code));
      notify(`Deleted promo code ${code}`);
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    setProducts(PRODUCTS);
    setOrders(createSeedOrders(PRODUCTS));
    setPromoCodes(DEFAULT_PROMOS);
    const seedUsers = createSeedUsers();
    setUsers(seedUsers);
    setGuestWishlist([]);
    // Preserve admin session if currently signed in as admin
    setSessionUserId((prev) =>
      prev && seedUsers.some((u) => u.id === prev) ? prev : 'usr-admin-1'
    );
    notify('Demo catalog, orders, and promo codes reset to defaults');
  }, [notify]);

  const openAuth = useCallback((tab: AuthTab = 'login') => {
    setAuthInitialTab(tab);
    setAuthOpen(true);
  }, []);

  const openAccount = useCallback((tab: AccountTab = 'orders') => {
    setAccountTab(tab);
    setAccountOpen(true);
  }, []);

  const openAdmin = useCallback(() => {
    if (currentUser?.role !== 'admin') {
      openAuth('login');
      return;
    }
    setAdminOpen(true);
  }, [currentUser, openAuth]);

  const value = useMemo<StoreContextValue>(
    () => ({
      backendMode: isAmplifyBackendConfigured
        ? 'amplify-gen3'
        : isSupabaseConfigured
          ? 'supabase'
          : 'local',
      products,
      addProduct,
      updateProduct,
      deleteProduct,
      duplicateProduct,
      toggleProductStock,
      users,
      currentUser,
      login,
      register,
      logout,
      updateProfile,
      saveAddress,
      removeAddress,
      wishlistIds,
      wishlistProducts,
      toggleWishlist,
      isWishlisted,
      clearWishlist,
      orders,
      myOrders,
      createOrder,
      updateOrderStatus,
      cancelMyOrder,
      deleteOrder,
      promoCodes,
      addPromoCode,
      togglePromoCode,
      deletePromoCode,
      resetDemoData,
      authOpen,
      authInitialTab,
      openAuth,
      closeAuth: () => setAuthOpen(false),
      wishlistOpen,
      openWishlist: () => setWishlistOpen(true),
      closeWishlist: () => setWishlistOpen(false),
      accountOpen,
      accountTab,
      openAccount,
      closeAccount: () => setAccountOpen(false),
      adminOpen,
      openAdmin,
      closeAdmin: () => setAdminOpen(false),
      toast,
      notify,
    }),
    [
      products,
      addProduct,
      updateProduct,
      deleteProduct,
      duplicateProduct,
      toggleProductStock,
      users,
      currentUser,
      login,
      register,
      logout,
      updateProfile,
      saveAddress,
      removeAddress,
      wishlistIds,
      wishlistProducts,
      toggleWishlist,
      isWishlisted,
      clearWishlist,
      orders,
      myOrders,
      createOrder,
      updateOrderStatus,
      cancelMyOrder,
      deleteOrder,
      promoCodes,
      addPromoCode,
      togglePromoCode,
      deletePromoCode,
      resetDemoData,
      authOpen,
      authInitialTab,
      openAuth,
      wishlistOpen,
      accountOpen,
      accountTab,
      openAccount,
      adminOpen,
      openAdmin,
      toast,
      notify,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
