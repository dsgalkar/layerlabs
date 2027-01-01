import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  Download,
  Edit3,
  ImagePlus,
  KeyRound,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from './StoreContext';
import {
  CATEGORIES,
  FILAMENT_SWATCHES,
  formatINR,
  type CategoryId,
  type Product,
} from './data/catalog';
import {
  buildOrdersCsv,
  DEMO_ADMIN_CREDENTIALS,
  isSafeImageUrl,
  ORDER_STATUSES,
  STUDIO_IMAGE_PRESETS,
  type OrderStatus,
  type ProductDraft,
  type PromoCodeRecord,
} from '../utils/store';

type AdminTab = 'overview' | 'articles' | 'orders' | 'customers' | 'promos' | 'settings';

const ARTICLE_CATEGORIES = CATEGORIES.filter(
  (c): c is { id: Exclude<CategoryId, 'all'>; label: string; description: string } => c.id !== 'all'
);

const STATUS_STYLE: Record<OrderStatus, string> = {
  Confirmed: 'bg-[#EDF5FF] text-[#0367D9] border-[#B8D7FF]',
  Slicing: 'bg-amber-50 text-[#B45309] border-amber-200',
  Printing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Quality Check': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  Shipped: 'bg-sky-50 text-[#062758] border-sky-200',
  Delivered: 'bg-emerald-50 text-[#0D7A5F] border-emerald-200',
  Cancelled: 'bg-rose-50 text-[#B91C1C] border-rose-200',
};

function makeEmptyDraft(): ProductDraft {
  return {
    name: '',
    category: 'decor',
    categoryLabel: 'Home Decor',
    price: 999,
    compareAtPrice: undefined,
    image: STUDIO_IMAGE_PRESETS[0].src,
    tagline: '',
    description: '',
    badge: '',
    material: 'Matte Bio-PLA+',
    layerHeight: '0.16 mm',
    dimensions: '120 × 120 × 160 mm',
    weightGrams: 240,
    printHours: 10,
    leadTimeDays: '2–3 days',
    inStock: true,
    customizableText: false,
    swatches: [FILAMENT_SWATCHES[0], FILAMENT_SWATCHES[1], FILAMENT_SWATCHES[2]],
    features: [
      'Precision CoreXY 3D printed finish',
      'Quality inspected by MRS Solutions before dispatch',
    ],
  };
}

export function AdminDashboard() {
  const {
    adminOpen,
    closeAdmin,
    currentUser,
    logout,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    duplicateProduct,
    toggleProductStock,
    orders,
    updateOrderStatus,
    updateOrderDispatch,
    deleteOrder,
    users,
    promoCodes,
    addPromoCode,
    updatePromoCode,
    togglePromoCode,
    deletePromoCode,
    changePassword,
    resetDemoData,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [articleQuery, setArticleQuery] = useState('');
  const [articleCat, setArticleCat] = useState<CategoryId>('all');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Confirm delete states (inline, zero native confirm popups)
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Article Editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(makeEmptyDraft);
  const [featuresText, setFeaturesText] = useState('');
  const [editorError, setEditorError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Promo form state
  const [editingPromoCode, setEditingPromoCode] = useState<string | null>(null);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPct, setNewPromoPct] = useState('15');
  const [newPromoMin, setNewPromoMin] = useState('0');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [promoActive, setPromoActive] = useState(true);
  const [promoErr, setPromoErr] = useState('');

  // Dispatch draft state per expanded order
  const [dispatchCourier, setDispatchCourier] = useState('');
  const [dispatchTracking, setDispatchTracking] = useState('');
  const [dispatchEta, setDispatchEta] = useState('');
  const [dispatchNote, setDispatchNote] = useState('');

  // Admin password change state
  const [curPass, setCurPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passErr, setPassErr] = useState('');
  const [passOk, setPassOk] = useState('');

  useEffect(() => {
    if (!adminOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editorOpen) setEditorOpen(false);
        else closeAdmin();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [adminOpen, editorOpen, closeAdmin]);

  // Metrics
  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Cancelled');
    const revenue = validOrders.reduce((acc, o) => acc + o.total, 0);
    const activeOrders = validOrders.filter((o) => o.status !== 'Delivered').length;
    const inStockCount = products.filter((p) => p.inStock).length;
    const customersCount = users.filter((u) => u.role === 'customer').length;
    const statusCounts: Record<OrderStatus, number> = {
      Confirmed: 0,
      Slicing: 0,
      Printing: 0,
      'Quality Check': 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    for (const o of orders) statusCounts[o.status] += 1;
    return { revenue, activeOrders, inStockCount, customersCount, statusCounts };
  }, [orders, products, users]);

  const filteredArticles = useMemo(() => {
    const q = articleQuery.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = articleCat === 'all' || p.category === articleCat;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, articleQuery, articleCat]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const statusOk = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const qOk =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.paymentRef.toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [orders, orderQuery, orderStatusFilter]);

  const openNewArticle = () => {
    const fresh = makeEmptyDraft();
    setEditingId(null);
    setDraft(fresh);
    setFeaturesText(fresh.features.join('\n'));
    setEditorError('');
    setEditorOpen(true);
  };

  const openEditArticle = (product: Product) => {
    setEditingId(product.id);
    setDraft({
      name: product.name,
      category: product.category,
      categoryLabel: product.categoryLabel,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      image: product.image,
      alt: product.alt,
      tagline: product.tagline,
      description: product.description,
      badge: product.badge ?? '',
      material: product.material,
      layerHeight: product.layerHeight,
      dimensions: product.dimensions,
      weightGrams: product.weightGrams,
      printHours: product.printHours,
      leadTimeDays: product.leadTimeDays,
      inStock: product.inStock,
      customizableText: product.customizableText ?? false,
      swatches: product.swatches.length > 0 ? product.swatches : [FILAMENT_SWATCHES[0]],
      features: product.features,
    });
    setFeaturesText(product.features.join('\n'));
    setEditorError('');
    setEditorOpen(true);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEditorError('Please upload an image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 1_200_000) {
      setEditorError('Image must be under 1.2 MB for browser demo storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((d) => ({ ...d, image: reader.result as string }));
        setEditorError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleDraftSwatch = (swatchId: string) => {
    const found = FILAMENT_SWATCHES.find((s) => s.id === swatchId);
    if (!found) return;
    setDraft((prev) => {
      const exists = prev.swatches.some((s) => s.id === swatchId);
      const next = exists
        ? prev.swatches.filter((s) => s.id !== swatchId)
        : [...prev.swatches, found];
      return { ...prev, swatches: next };
    });
  };

  const handleSaveArticle = (e: FormEvent) => {
    e.preventDefault();
    if (!isSafeImageUrl(draft.image)) {
      setEditorError('Use a studio preset, https:// URL, or uploaded image.');
      return;
    }
    const catMeta = ARTICLE_CATEGORIES.find((c) => c.id === draft.category);
    const finalDraft: ProductDraft = {
      ...draft,
      categoryLabel: catMeta?.label ?? draft.categoryLabel,
      features: featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    };
    const res = editingId ? updateProduct(editingId, finalDraft) : addProduct(finalDraft);
    if (!res.ok) {
      setEditorError(res.error ?? 'Could not save article.');
      return;
    }
    setEditorOpen(false);
    setEditingId(null);
    setTab('articles');
  };

  const handleCreatePromo = (e: FormEvent) => {
    e.preventDefault();
    const payload: PromoCodeRecord = {
      code: newPromoCode,
      discountPct: Number(newPromoPct),
      minOrder: Number(newPromoMin) || 0,
      active: promoActive,
      description: newPromoDesc.trim() || `${newPromoPct}% off LayerLabs order`,
    };
    const res = editingPromoCode
      ? updatePromoCode(editingPromoCode, payload)
      : addPromoCode(payload);
    if (!res.ok) {
      setPromoErr(res.error ?? 'Could not save promo code.');
      return;
    }
    setPromoErr('');
    setEditingPromoCode(null);
    setNewPromoCode('');
    setNewPromoPct('15');
    setNewPromoDesc('');
    setNewPromoMin('0');
    setPromoActive(true);
  };

  const startEditPromo = (p: PromoCodeRecord) => {
    setEditingPromoCode(p.code);
    setNewPromoCode(p.code);
    setNewPromoPct(String(p.discountPct));
    setNewPromoMin(String(p.minOrder));
    setNewPromoDesc(p.description);
    setPromoActive(p.active);
    setPromoErr('');
  };

  const handleExportOrdersCsv = () => {
    const csv = buildOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `layerlabs-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleChangeAdminPassword = (e: FormEvent) => {
    e.preventDefault();
    setPassOk('');
    if (nextPass !== confirmPass) {
      setPassErr('New passwords do not match.');
      return;
    }
    const res = changePassword(curPass, nextPass);
    if (!res.ok) {
      setPassErr(res.error ?? 'Could not update password.');
      return;
    }
    setPassErr('');
    setCurPass('');
    setNextPass('');
    setConfirmPass('');
    setPassOk('Admin password updated. Use your new password next time you sign in.');
  };

  const navItems: { id: AdminTab; label: string; icon: typeof BarChart3; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'articles', label: 'Articles', icon: ShoppingBag, count: products.length },
    { id: 'orders', label: 'Orders', icon: Package, count: orders.length },
    { id: 'customers', label: 'Customers', icon: Users, count: users.length },
    { id: 'promos', label: 'Promo Codes', icon: Tag, count: promoCodes.length },
    { id: 'settings', label: 'Security', icon: Settings },
  ];

  // Strict RBAC guard
  if (currentUser?.role !== 'admin') return null;

  return (
    <AnimatePresence>
      {adminOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[65] flex flex-col bg-[#F4F7FB] lg:flex-row"
          role="dialog"
          aria-modal="true"
          aria-label="LayerLabs Admin Console"
        >
          {/* Sidebar (Desktop) */}
          <aside className="hidden w-64 shrink-0 flex-col bg-[#031533] text-sky-100 lg:flex">
            <div className="border-b border-sky-300/15 px-5 py-5">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-white p-1.5">
                  <img
                    src="/logos/layerlabs-mark.png"
                    alt="LayerLabs"
                    width={28}
                    height={28}
                    className="h-7 w-7 object-contain"
                  />
                </div>
                <div>
                  <p className="font-display text-[16px] font-bold text-white">LayerLabs</p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60AEFF]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Admin Console
                  </span>
                </div>
              </div>
            </div>

            <nav aria-label="Admin navigation" className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 text-[14px] font-semibold transition-colors ${active
                        ? 'bg-[#0367D9] text-white'
                        : 'text-sky-100/80 hover:bg-white/8 hover:text-white'
                      }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`font-mono-spec rounded-full px-2 py-0.5 text-[11px] ${active ? 'bg-white/20 text-white' : 'bg-white/10 text-sky-200'
                          }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="space-y-2 border-t border-sky-300/15 p-3">
              {confirmReset ? (
                <div className="rounded-xl bg-rose-950/70 p-2.5 text-[12px]">
                  <p className="font-semibold text-rose-200">Reset all demo data?</p>
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setConfirmReset(false);
                      }}
                      className="flex-1 rounded-lg bg-[#B91C1C] py-1.5 font-semibold text-white"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 rounded-lg bg-white/10 py-1.5 font-semibold text-sky-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium text-sky-200/80 hover:bg-white/8 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset Demo Data
                </button>
              )}

              <button
                type="button"
                onClick={closeAdmin}
                className="flex min-h-[42px] w-full items-center gap-2 rounded-xl bg-white/10 px-3.5 text-[13.5px] font-semibold text-white hover:bg-white/18"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Storefront
              </button>

              <button
                type="button"
                onClick={logout}
                className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3.5 text-[13px] font-medium text-rose-300 hover:bg-rose-500/15"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Area */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {/* Top Bar */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5F2] bg-white px-4 py-3.5 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeAdmin}
                  aria-label="Back to storefront"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DCE5F2] text-[#062758] hover:bg-[#EEF3FA] lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h2 className="text-[20px] font-bold text-[#011B42] capitalize">
                    {tab === 'promos' ? 'Promo Codes' : tab}
                  </h2>
                  <p className="text-[12.5px] text-[#52698A]">
                    Signed in as {currentUser.name} • Changes sync instantly to the storefront (local demo storage)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openNewArticle}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#0367D9] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Article
                </button>
                <button
                  type="button"
                  onClick={closeAdmin}
                  aria-label="Close admin console"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#52698A] hover:bg-[#EEF3FA] hover:text-[#011B42]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </header>

            {/* Mobile Nav Tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-[#DCE5F2] bg-white px-3 py-2 lg:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold ${active ? 'bg-[#062758] text-white' : 'bg-[#EEF3FA] text-[#062758]'
                      }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="overscroll-contain flex-1 overflow-y-auto p-4 sm:p-6">
              {tab === 'overview' && (
                <div className="space-y-6">
                  {/* KPI Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: 'Demo Revenue',
                        value: formatINR(stats.revenue),
                        sub: `${orders.filter((o) => o.status !== 'Cancelled').length} non-cancelled orders`,
                      },
                      {
                        label: 'Active Orders',
                        value: String(stats.activeOrders),
                        sub: 'In production or transit',
                      },
                      {
                        label: 'Catalog Articles',
                        value: `${stats.inStockCount} / ${products.length}`,
                        sub: 'Currently in stock',
                      },
                      {
                        label: 'Registered Customers',
                        value: String(stats.customersCount),
                        sub: `${promoCodes.filter((p) => p.active).length} active promo codes`,
                      },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)]"
                      >
                        <p className="text-[13px] font-medium text-[#52698A]">{kpi.label}</p>
                        <p className="font-mono-spec mt-2 text-[28px] font-bold text-[#011B42]">
                          {kpi.value}
                        </p>
                        <p className="mt-1 text-[12px] text-[#4C6485]">{kpi.sub}</p>
                      </div>
                    ))}
                  </div>

                  {/* Pipeline Breakdown + Recent Orders */}
                  <div className="grid gap-6 xl:grid-cols-12">
                    <div className="rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)] xl:col-span-5">
                      <h3 className="text-[16px] font-bold text-[#011B42]">Order Fulfillment Pipeline</h3>
                      <div className="mt-4 space-y-3">
                        {ORDER_STATUSES.map((st) => {
                          const cnt = stats.statusCounts[st];
                          const pct = orders.length > 0 ? Math.round((cnt / orders.length) * 100) : 0;
                          return (
                            <div key={st}>
                              <div className="flex justify-between text-[13px]">
                                <span className="font-medium text-[#062758]">{st}</span>
                                <span className="font-mono-spec font-semibold text-[#52698A]">
                                  {cnt} ({pct}%)
                                </span>
                              </div>
                              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EEF3FA]">
                                <div
                                  className={`h-full rounded-full ${st === 'Cancelled'
                                      ? 'bg-[#B91C1C]'
                                      : st === 'Delivered'
                                        ? 'bg-[#0D7A5F]'
                                        : 'bg-[#0367D9]'
                                    }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)] xl:col-span-7">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[16px] font-bold text-[#011B42]">Recent Orders</h3>
                        <button
                          type="button"
                          onClick={() => setTab('orders')}
                          className="text-[13px] font-semibold text-[#0367D9] hover:underline"
                        >
                          Manage all
                        </button>
                      </div>
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full min-w-[460px] text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-[#E4ECF6] text-[12px] text-[#52698A]">
                              <th className="pb-2.5 font-semibold">Order</th>
                              <th className="pb-2.5 font-semibold">Customer</th>
                              <th className="pb-2.5 font-semibold">Total</th>
                              <th className="pb-2.5 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF3FA]">
                            {orders.slice(0, 5).map((o) => (
                              <tr key={o.id}>
                                <td className="font-mono-spec py-3 font-semibold text-[#011B42]">{o.id}</td>
                                <td className="py-3 text-[#334A6B]">{o.customerName}</td>
                                <td className="font-mono-spec py-3 font-semibold text-[#011B42]">
                                  {formatINR(o.total)}
                                </td>
                                <td className="py-3">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[o.status]}`}
                                  >
                                    {o.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'articles' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 focus-within:border-[#0367D9] focus-within:ring-2 focus-within:ring-[#0367D9]/20">
                      <Search className="h-4 w-4 text-[#52698A]" aria-hidden="true" />
                      <label htmlFor="admin-art-search" className="sr-only">
                        Search articles
                      </label>
                      <input
                        id="admin-art-search"
                        value={articleQuery}
                        onChange={(e) => setArticleQuery(e.target.value)}
                        placeholder="Search articles by name or material…"
                        className="w-full bg-transparent text-[14px] focus-visible:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Filter articles by category"
                      value={articleCat}
                      onChange={(e) => setArticleCat(e.target.value as CategoryId)}
                      className="h-11 rounded-xl border border-[#CBD8EA] bg-white px-3.5 text-[13.5px] font-semibold text-[#062758]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[#DCE5F2] bg-white shadow-[var(--shadow-card)]">
                    <table className="w-full min-w-[760px] text-left text-[13.5px]">
                      <thead className="border-b border-[#E4ECF6] bg-[#F8FAFD] text-[12px] text-[#52698A]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Article</th>
                          <th className="px-4 py-3 font-semibold">Category</th>
                          <th className="px-4 py-3 font-semibold">Price</th>
                          <th className="px-4 py-3 font-semibold">Spec</th>
                          <th className="px-4 py-3 font-semibold">Stock</th>
                          <th className="px-4 py-3 text-right font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF3FA]">
                        {filteredArticles.map((product) => (
                          <tr key={product.id} className="hover:bg-[#F7F9FC]">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  width={52}
                                  height={40}
                                  className="h-11 w-14 shrink-0 rounded-lg bg-[#EEF3FA] object-cover"
                                />
                                <div className="min-w-0">
                                  <p className="max-w-[240px] truncate font-bold text-[#011B42]">
                                    {product.name}
                                  </p>
                                  <p className="max-w-[240px] truncate text-[12px] text-[#52698A]">
                                    {product.badge ? `${product.badge} • ` : ''}
                                    {product.material}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[#334A6B]">{product.categoryLabel}</td>
                            <td className="px-4 py-3">
                              <span className="font-mono-spec font-bold text-[#011B42]">
                                {formatINR(product.price)}
                              </span>
                              {product.compareAtPrice && (
                                <span className="font-mono-spec ml-1.5 text-[11.5px] text-[#738AA8] line-through">
                                  {formatINR(product.compareAtPrice)}
                                </span>
                              )}
                            </td>
                            <td className="font-mono-spec px-4 py-3 text-[12px] text-[#4C6485]">
                              {product.layerHeight} • {product.weightGrams}g
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => toggleProductStock(product.id)}
                                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${product.inStock
                                    ? 'bg-emerald-50 text-[#0D7A5F] hover:bg-emerald-100'
                                    : 'bg-rose-50 text-[#B91C1C] hover:bg-rose-100'
                                  }`}
                              >
                                {product.inStock ? 'In Stock' : 'Out of Stock'}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditArticle(product)}
                                  aria-label={`Edit ${product.name}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#062758] hover:border-[#0367D9] hover:text-[#0367D9]"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateProduct(product.id)}
                                  aria-label={`Duplicate ${product.name}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#062758] hover:border-[#0367D9] hover:text-[#0367D9]"
                                >
                                  <Copy className="h-4 w-4" />
                                </button>
                                {confirmDeleteProdId === product.id ? (
                                  <div className="flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteProduct(product.id);
                                        setConfirmDeleteProdId(null);
                                      }}
                                      className="rounded bg-[#B91C1C] px-2 py-1 text-[11px] font-semibold text-white"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteProdId(null)}
                                      className="rounded px-1.5 py-1 text-[11px] font-semibold text-[#52698A]"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProdId(product.id)}
                                    aria-label={`Delete ${product.name}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#647B9C] hover:border-rose-300 hover:bg-rose-50 hover:text-[#B91C1C]"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredArticles.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-4 py-10 text-center text-[#52698A]">
                              No articles matched your filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 focus-within:border-[#0367D9] focus-within:ring-2 focus-within:ring-[#0367D9]/20">
                      <Search className="h-4 w-4 text-[#52698A]" aria-hidden="true" />
                      <label htmlFor="admin-ord-search" className="sr-only">
                        Search orders
                      </label>
                      <input
                        id="admin-ord-search"
                        value={orderQuery}
                        onChange={(e) => setOrderQuery(e.target.value)}
                        placeholder="Search by order ID, customer, email, or payment ref…"
                        className="w-full bg-transparent text-[14px] focus-visible:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Filter orders by status"
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                      className="h-11 rounded-xl border border-[#CBD8EA] bg-white px-3.5 text-[13.5px] font-semibold text-[#062758]"
                    >
                      <option value="all">All Statuses</option>
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleExportOrdersCsv}
                      disabled={filteredOrders.length === 0}
                      className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#CBD8EA] bg-white px-4 text-[13.5px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9] disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {filteredOrders.map((order) => {
                      const expanded = expandedOrderId === order.id;
                      return (
                        <article
                          key={order.id}
                          className="rounded-2xl border border-[#DCE5F2] bg-white p-4 shadow-[var(--shadow-card)]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-spec text-[15px] font-bold text-[#011B42]">
                                  {order.id}
                                </span>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[order.status]}`}
                                >
                                  {order.status}
                                </span>
                                <span className="rounded-full bg-[#EEF3FA] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#062758]">
                                  {order.paymentMethod} • {order.paymentStatus}
                                </span>
                              </div>
                              <p className="mt-1 text-[13px] text-[#4C6485]">
                                <strong className="text-[#011B42]">{order.customerName}</strong> ({order.customerEmail}) • {order.city} —{' '}
                                <span className="font-mono-spec">{formatINR(order.total)}</span>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label={`Update status for order ${order.id}`}
                                value={order.status}
                                onChange={(e) =>
                                  updateOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className="h-9 rounded-lg border border-[#CBD8EA] bg-[#F7F9FC] px-2.5 text-[12.5px] font-semibold text-[#062758]"
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  if (expanded) {
                                    setExpandedOrderId(null);
                                  } else {
                                    setExpandedOrderId(order.id);
                                    setDispatchCourier(order.courierName ?? '');
                                    setDispatchTracking(order.trackingNumber ?? '');
                                    setDispatchEta(order.estimatedDelivery ?? '');
                                    setDispatchNote(order.dispatchNote ?? '');
                                  }
                                }}
                                className="h-9 rounded-lg border border-[#DCE5F2] px-3 text-[12.5px] font-semibold text-[#062758] hover:border-[#0367D9]"
                              >
                                {expanded ? 'Hide Details' : 'Dispatch / Details'}
                              </button>
                              {confirmDeleteOrderId === order.id ? (
                                <div className="flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteOrder(order.id);
                                      setConfirmDeleteOrderId(null);
                                    }}
                                    className="rounded bg-[#B91C1C] px-2 py-1 text-[11px] font-semibold text-white"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOrderId(null)}
                                    className="px-1.5 text-[11px] font-semibold text-[#52698A]"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOrderId(order.id)}
                                  aria-label={`Delete order ${order.id}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#647B9C] hover:border-rose-300 hover:bg-rose-50 hover:text-[#B91C1C]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          {expanded && (
                            <div className="mt-4 grid gap-4 border-t border-[#E6EEF8] pt-4 text-[13px] md:grid-cols-2">
                              <div className="space-y-1 text-[#334A6B]">
                                <p className="font-bold text-[#011B42]">Shipping & Billing</p>
                                <p>{order.address}, {order.city} — <span className="font-mono-spec">{order.pincode}</span></p>
                                <p className="font-mono-spec text-[12px]">Phone: {order.customerPhone}</p>
                                {order.gstin && (
                                  <p className="font-mono-spec text-[12px]">GSTIN: {order.gstin}</p>
                                )}
                                <p className="font-mono-spec text-[12px]">
                                  Payment Ref: {order.paymentRef}
                                </p>
                                {order.promoCode && (
                                  <p className="text-[12px] text-[#0D7A5F]">
                                    Promo applied: <strong>{order.promoCode}</strong> (−{formatINR(order.discount)})
                                  </p>
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-[#011B42]">Items ({order.items.length})</p>
                                <ul className="mt-1.5 space-y-1.5">
                                  {order.items.map((item, idx) => (
                                    <li
                                      key={idx}
                                      className="flex justify-between gap-2 rounded-lg bg-[#F7F9FC] px-3 py-1.5 text-[12.5px]"
                                    >
                                      <span>
                                        {item.name} × {item.quantity}
                                        {item.material ? ` (${item.material})` : ''}
                                        {item.customText ? ` (“${item.customText}”)` : ''}
                                      </span>
                                      <span className="font-mono-spec font-semibold text-[#011B42]">
                                        {formatINR(item.price * item.quantity)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              {/* Seller Hub Dispatch & Tracking Editor */}
                              <div className="md:col-span-2 rounded-xl border border-[#C6D8EF] bg-[#F2F7FE] p-4">
                                <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#011B42]">
                                  <Truck className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                                  Dispatch &amp; Courier Tracking
                                </p>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                  <input
                                    type="text"
                                    aria-label="Courier name"
                                    value={dispatchCourier}
                                    onChange={(e) => setDispatchCourier(e.target.value)}
                                    placeholder="Courier (e.g. Delhivery)"
                                    className="rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13px]"
                                  />
                                  <input
                                    type="text"
                                    aria-label="Tracking or AWB number"
                                    value={dispatchTracking}
                                    onChange={(e) => setDispatchTracking(e.target.value)}
                                    placeholder="Tracking / AWB #"
                                    className="font-mono-spec rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13px]"
                                  />
                                  <input
                                    type="text"
                                    aria-label="Estimated delivery date"
                                    value={dispatchEta}
                                    onChange={(e) => setDispatchEta(e.target.value)}
                                    placeholder="Est. delivery (e.g. 5 Jan)"
                                    className="rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13px]"
                                  />
                                  <input
                                    type="text"
                                    aria-label="Dispatch note"
                                    value={dispatchNote}
                                    onChange={(e) => setDispatchNote(e.target.value)}
                                    placeholder="Internal / buyer note"
                                    className="rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13px]"
                                  />
                                </div>
                                <div className="mt-3 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateOrderDispatch(order.id, {
                                        courierName: dispatchCourier,
                                        trackingNumber: dispatchTracking,
                                        estimatedDelivery: dispatchEta,
                                        dispatchNote,
                                      })
                                    }
                                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0367D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#0252B0]"
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    Save Dispatch Info
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                    {filteredOrders.length === 0 && (
                      <div className="rounded-2xl border border-[#DCE5F2] bg-white py-12 text-center text-[#52698A]">
                        No orders matched your filters.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'customers' && (
                <div className="overflow-x-auto rounded-2xl border border-[#DCE5F2] bg-white shadow-[var(--shadow-card)]">
                  <table className="w-full min-w-[640px] text-left text-[13.5px]">
                    <thead className="border-b border-[#E4ECF6] bg-[#F8FAFD] text-[12px] text-[#52698A]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">User</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Orders</th>
                        <th className="px-4 py-3 font-semibold">Wishlist</th>
                        <th className="px-4 py-3 font-semibold">Total Spend</th>
                        <th className="px-4 py-3 font-semibold">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3FA]">
                      {users.map((u) => {
                        const userOrders = orders.filter(
                          (o) =>
                            o.userId === u.id ||
                            o.customerEmail.toLowerCase() === u.email.toLowerCase()
                        );
                        const spend = userOrders
                          .filter((o) => o.status !== 'Cancelled')
                          .reduce((acc, o) => acc + o.total, 0);
                        return (
                          <tr key={u.id}>
                            <td className="px-4 py-3">
                              <p className="font-bold text-[#011B42]">{u.name}</p>
                              <p className="text-[12px] text-[#52698A]">
                                {u.email}
                                {u.phone ? ` • ${u.phone}` : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${u.role === 'admin'
                                    ? 'bg-[#0367D9] text-white'
                                    : 'bg-[#EEF3FA] text-[#062758]'
                                  }`}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td className="font-mono-spec px-4 py-3">{userOrders.length}</td>
                            <td className="font-mono-spec px-4 py-3">{u.wishlist.length}</td>
                            <td className="font-mono-spec px-4 py-3 font-semibold text-[#011B42]">
                              {formatINR(spend)}
                            </td>
                            <td className="px-4 py-3 text-[12.5px] text-[#52698A]">
                              {new Date(u.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'promos' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleCreatePromo}
                    className="space-y-3.5 rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)] lg:col-span-5"
                    noValidate
                  >
                    <h3 className="text-[16px] font-bold text-[#011B42]">
                      {editingPromoCode ? `Edit Promo: ${editingPromoCode}` : 'Create Promo Code'}
                    </h3>
                    <div>
                      <label htmlFor="pm-code" className="block text-[12.5px] font-semibold text-[#062758]">
                        Code *
                      </label>
                      <input
                        id="pm-code"
                        value={newPromoCode}
                        onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                        placeholder="FESTIVE20"
                        className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] uppercase"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="pm-pct" className="block text-[12.5px] font-semibold text-[#062758]">
                          Discount (%) *
                        </label>
                        <input
                          id="pm-pct"
                          type="number"
                          min={1}
                          max={75}
                          value={newPromoPct}
                          onChange={(e) => setNewPromoPct(e.target.value)}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="pm-min" className="block text-[12.5px] font-semibold text-[#062758]">
                          Min Order (₹)
                        </label>
                        <input
                          id="pm-min"
                          type="number"
                          min={0}
                          value={newPromoMin}
                          onChange={(e) => setNewPromoMin(e.target.value)}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="pm-desc" className="block text-[12.5px] font-semibold text-[#062758]">
                        Description
                      </label>
                      <input
                        id="pm-desc"
                        value={newPromoDesc}
                        onChange={(e) => setNewPromoDesc(e.target.value)}
                        placeholder="Limited festive studio drop discount"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#062758]">
                      <input
                        type="checkbox"
                        checked={promoActive}
                        onChange={(e) => setPromoActive(e.target.checked)}
                        className="h-4 w-4 accent-[#0367D9]"
                      />
                      Active (available at checkout)
                    </label>
                    {promoErr && (
                      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                        {promoErr}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#0367D9] px-5 text-[14px] font-semibold text-white hover:bg-[#0252B0]"
                      >
                        {editingPromoCode ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        {editingPromoCode ? 'Save Changes' : 'Add Promo Code'}
                      </button>
                      {editingPromoCode && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPromoCode(null);
                            setNewPromoCode('');
                            setNewPromoPct('15');
                            setNewPromoMin('0');
                            setNewPromoDesc('');
                            setPromoActive(true);
                            setPromoErr('');
                          }}
                          className="min-h-[44px] rounded-full border border-[#CBD8EA] px-4 text-[13.5px] font-semibold text-[#062758]"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="space-y-3 lg:col-span-7">
                    {promoCodes.map((p) => (
                      <div
                        key={p.code}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-4 shadow-[var(--shadow-card)]"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-spec rounded-lg bg-[#EDF5FF] px-2.5 py-1 text-[14px] font-bold text-[#0367D9]">
                              {p.code}
                            </span>
                            <span className="text-[13px] font-bold text-[#011B42]">
                              {p.discountPct}% OFF
                            </span>
                            {p.minOrder > 0 && (
                              <span className="font-mono-spec text-[12px] text-[#52698A]">
                                Min {formatINR(p.minOrder)}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[12.5px] text-[#4C6485]">{p.description}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => togglePromoCode(p.code)}
                            className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${p.active
                                ? 'bg-emerald-50 text-[#0D7A5F]'
                                : 'bg-[#EEF3FA] text-[#52698A]'
                              }`}
                          >
                            {p.active ? 'Active' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditPromo(p)}
                            aria-label={`Edit promo code ${p.code}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#062758] hover:border-[#0367D9] hover:text-[#0367D9]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePromoCode(p.code)}
                            aria-label={`Delete promo code ${p.code}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] text-[#647B9C] hover:border-rose-300 hover:bg-rose-50 hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'settings' && (
                <div className="grid max-w-4xl gap-6 md:grid-cols-2">
                  <form
                    onSubmit={handleChangeAdminPassword}
                    className="space-y-4 rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)]"
                    noValidate
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF5FF] text-[#0367D9]">
                        <KeyRound className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-[16px] font-bold text-[#011B42]">Change Admin Password</h3>
                        <p className="text-[12px] text-[#52698A]">
                          Login ID: <span className="font-mono-spec font-semibold text-[#062758]">{currentUser.loginId ?? currentUser.email}</span>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                      Default credentials are <code className="font-mono-spec font-bold">{DEMO_ADMIN_CREDENTIALS.id}</code> / <code className="font-mono-spec font-bold">{DEMO_ADMIN_CREDENTIALS.password}</code>. Change this password before sharing or launching live.
                    </div>

                    <div>
                      <label htmlFor="adm-cur-pass" className="block text-[12.5px] font-semibold text-[#062758]">
                        Current Password
                      </label>
                      <input
                        id="adm-cur-pass"
                        type="password"
                        autoComplete="current-password"
                        value={curPass}
                        onChange={(e) => setCurPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-new-pass" className="block text-[12.5px] font-semibold text-[#062758]">
                        New Password (min 8 chars)
                      </label>
                      <input
                        id="adm-new-pass"
                        type="password"
                        autoComplete="new-password"
                        value={nextPass}
                        onChange={(e) => setNextPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-conf-pass" className="block text-[12.5px] font-semibold text-[#062758]">
                        Confirm New Password
                      </label>
                      <input
                        id="adm-conf-pass"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPass}
                        onChange={(e) => setConfirmPass(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>

                    {passErr && (
                      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                        {passErr}
                      </p>
                    )}
                    {passOk && (
                      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[12.5px] font-medium text-[#0D7A5F]">
                        {passOk}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#062758] px-5 text-[14px] font-semibold text-white hover:bg-[#0367D9]"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Update Password
                    </button>
                  </form>

                  <div className="space-y-4 rounded-2xl border border-[#DCE5F2] bg-white p-5 shadow-[var(--shadow-card)]">
                    <h3 className="text-[16px] font-bold text-[#011B42]">Store Operations Summary</h3>
                    <ul className="space-y-2.5 text-[13.5px] text-[#334A6B]">
                      <li>• Session stays active in this browser until you explicitly click <strong>Sign Out</strong>.</li>
                      <li>• Forgot Password uses 6-digit email OTP: <strong>3/day max</strong> with <strong>30-minute cooldown</strong> between resends.</li>
                      <li>• Out-of-stock articles: <strong className="font-mono-spec text-[#011B42]">{products.filter((p) => !p.inStock).length}</strong></li>
                      <li>• Orders pending dispatch: <strong className="font-mono-spec text-[#011B42]">{orders.filter((o) => !['Shipped', 'Delivered', 'Cancelled'].includes(o.status)).length}</strong></li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Add / Edit Article Modal */}
          <AnimatePresence>
            {editorOpen && (
              <div
                className="fixed inset-0 z-[75] flex items-center justify-center p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="article-editor-title"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setEditorOpen(false)}
                  className="absolute inset-0 bg-[#011B42]/65 backdrop-blur-sm"
                />
                <motion.form
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  onSubmit={handleSaveArticle}
                  className="overscroll-contain relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
                  noValidate
                >
                  <div className="flex items-center justify-between border-b border-[#DCE5F2] px-6 py-4">
                    <h3 id="article-editor-title" className="text-[20px] font-bold text-[#011B42]">
                      {editingId ? 'Edit Article' : 'Add New 3D Printed Article'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      aria-label="Close article editor"
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#EEF3FA]"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="ae-name" className="block text-[12.5px] font-semibold text-[#062758]">
                          Article Name *
                        </label>
                        <input
                          id="ae-name"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          placeholder="Origami Geometric Desk Lamp"
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>

                      <div>
                        <label htmlFor="ae-cat" className="block text-[12.5px] font-semibold text-[#062758]">
                          Category *
                        </label>
                        <select
                          id="ae-cat"
                          value={draft.category}
                          onChange={(e) => {
                            const nextCat = e.target.value as Exclude<CategoryId, 'all'>;
                            const label =
                              ARTICLE_CATEGORIES.find((c) => c.id === nextCat)?.label ?? nextCat;
                            setDraft({ ...draft, category: nextCat, categoryLabel: label });
                          }}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        >
                          {ARTICLE_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="ae-badge" className="block text-[12.5px] font-semibold text-[#062758]">
                          Badge (optional)
                        </label>
                        <input
                          id="ae-badge"
                          value={draft.badge ?? ''}
                          onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                          placeholder="New Release / Bestseller"
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>

                      <div>
                        <label htmlFor="ae-price" className="block text-[12.5px] font-semibold text-[#062758]">
                          Selling Price (₹) *
                        </label>
                        <input
                          id="ae-price"
                          type="number"
                          min={1}
                          value={draft.price}
                          onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>

                      <div>
                        <label htmlFor="ae-compare" className="block text-[12.5px] font-semibold text-[#062758]">
                          Compare-at MRP (₹, optional)
                        </label>
                        <input
                          id="ae-compare"
                          type="number"
                          min={0}
                          value={draft.compareAtPrice ?? ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              compareAtPrice: e.target.value ? Number(e.target.value) : undefined,
                            })
                          }
                          placeholder="1299"
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="ae-tagline" className="block text-[12.5px] font-semibold text-[#062758]">
                          Short Tagline *
                        </label>
                        <input
                          id="ae-tagline"
                          value={draft.tagline}
                          onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                          placeholder="Crisp folded geometry printed in translucent bio-PLA"
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="ae-desc" className="block text-[12.5px] font-semibold text-[#062758]">
                          Full Description
                        </label>
                        <textarea
                          id="ae-desc"
                          rows={2}
                          value={draft.description}
                          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[14px]"
                        />
                      </div>

                      {/* Image Selector */}
                      <div className="sm:col-span-2 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-[#062758]">
                            Product Image *
                          </span>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#B8CEE9] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0367D9] hover:bg-[#EDF5FF]"
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                            Upload Image
                          </button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {STUDIO_IMAGE_PRESETS.map((preset) => {
                            const selected = draft.image === preset.src;
                            return (
                              <button
                                key={preset.src}
                                type="button"
                                onClick={() => setDraft({ ...draft, image: preset.src })}
                                title={preset.label}
                                className={`overflow-hidden rounded-xl border-2 transition-transform hover:scale-105 ${selected ? 'border-[#0367D9]' : 'border-transparent'
                                  }`}
                              >
                                <img
                                  src={preset.src}
                                  alt={preset.label}
                                  width={56}
                                  height={42}
                                  className="h-11 w-14 object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>

                        <input
                          type="text"
                          aria-label="Custom image URL"
                          value={draft.image.startsWith('data:') ? '(Uploaded image data)' : draft.image}
                          readOnly={draft.image.startsWith('data:')}
                          onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                          placeholder="/images/prod-spiral-lamp.webp or https://…"
                          className="font-mono-spec mt-3 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[12.5px]"
                        />
                      </div>

                      {/* Technical specs */}
                      <div>
                        <label htmlFor="ae-mat" className="block text-[12.5px] font-semibold text-[#062758]">
                          Material
                        </label>
                        <input
                          id="ae-mat"
                          value={draft.material}
                          onChange={(e) => setDraft({ ...draft, material: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ae-dim" className="block text-[12.5px] font-semibold text-[#062758]">
                          Dimensions
                        </label>
                        <input
                          id="ae-dim"
                          value={draft.dimensions}
                          onChange={(e) => setDraft({ ...draft, dimensions: e.target.value })}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ae-layer" className="block text-[12.5px] font-semibold text-[#062758]">
                          Layer Height
                        </label>
                        <select
                          id="ae-layer"
                          value={draft.layerHeight}
                          onChange={(e) => setDraft({ ...draft, layerHeight: e.target.value })}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        >
                          <option value="0.12 mm">0.12 mm</option>
                          <option value="0.16 mm">0.16 mm</option>
                          <option value="0.20 mm">0.20 mm</option>
                          <option value="0.28 mm">0.28 mm</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="ae-lead" className="block text-[12.5px] font-semibold text-[#062758]">
                          Lead Time
                        </label>
                        <input
                          id="ae-lead"
                          value={draft.leadTimeDays}
                          onChange={(e) => setDraft({ ...draft, leadTimeDays: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ae-weight" className="block text-[12.5px] font-semibold text-[#062758]">
                          Weight (grams)
                        </label>
                        <input
                          id="ae-weight"
                          type="number"
                          min={10}
                          value={draft.weightGrams}
                          onChange={(e) => setDraft({ ...draft, weightGrams: Number(e.target.value) })}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ae-hours" className="block text-[12.5px] font-semibold text-[#062758]">
                          Print Hours
                        </label>
                        <input
                          id="ae-hours"
                          type="number"
                          min={1}
                          value={draft.printHours}
                          onChange={(e) => setDraft({ ...draft, printHours: Number(e.target.value) })}
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>

                      {/* Swatches */}
                      <div className="sm:col-span-2">
                        <span className="block text-[12.5px] font-semibold text-[#062758]">
                          Available Color Finishes * ({draft.swatches.length} selected)
                        </span>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {FILAMENT_SWATCHES.map((sw) => {
                            const selected = draft.swatches.some((s) => s.id === sw.id);
                            return (
                              <button
                                key={sw.id}
                                type="button"
                                onClick={() => toggleDraftSwatch(sw.id)}
                                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${selected
                                    ? 'border-[#0367D9] bg-[#EDF5FF] text-[#0367D9]'
                                    : 'border-[#DCE5F2] bg-white text-[#4C6485]'
                                  }`}
                              >
                                <span
                                  className="h-3.5 w-3.5 rounded-full border border-slate-300"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                {sw.name}
                                {selected && <Check className="h-3 w-3" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="ae-features" className="block text-[12.5px] font-semibold text-[#062758]">
                          Highlights (one per line)
                        </label>
                        <textarea
                          id="ae-features"
                          rows={3}
                          value={featuresText}
                          onChange={(e) => setFeaturesText(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[13.5px]"
                        />
                      </div>

                      <div className="flex flex-wrap gap-5 sm:col-span-2">
                        <label className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#062758]">
                          <input
                            type="checkbox"
                            checked={draft.inStock}
                            onChange={(e) => setDraft({ ...draft, inStock: e.target.checked })}
                            className="h-4 w-4 accent-[#0367D9]"
                          />
                          In Stock
                        </label>
                        <label className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#062758]">
                          <input
                            type="checkbox"
                            checked={Boolean(draft.customizableText)}
                            onChange={(e) =>
                              setDraft({ ...draft, customizableText: e.target.checked })
                            }
                            className="h-4 w-4 accent-[#0367D9]"
                          />
                          Allow Custom Engraving Text
                        </label>
                      </div>
                    </div>

                    {editorError && (
                      <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-[#B91C1C]">
                        {editorError}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end gap-2.5 border-t border-[#DCE5F2] bg-[#F8FAFD] px-6 py-4">
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="min-h-[44px] rounded-full border border-[#CBD8EA] px-5 text-[14px] font-semibold text-[#062758]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] rounded-full bg-[#0367D9] px-6 text-[14px] font-semibold text-white hover:bg-[#0252B0]"
                    >
                      {editingId ? 'Save Changes' : 'Publish Article'}
                    </button>
                  </div>
                </motion.form>
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
