import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  FileBox,
  Loader2,
  Package,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { inferMaterialId, useCart } from './CartContext';
import { useStore } from './StoreContext';
import { DemoPaymentModal } from './DemoPaymentModal';
import { PhoneInput, isValidPhoneNumber } from './PhoneInput';
import { FREE_SHIPPING_THRESHOLD, MATERIALS, formatINR } from './data/catalog';
import { EMAIL_REGEX, PINCODE_REGEX } from '../utils/pricing';
import { CUSTOM_STUDIO_ENABLED } from '../utils/featureFlags';
import {
  startRazorpayCheckout,
  verifyPaymentWithServer,
  type RazorpayTrialOrderPayload,
} from '../utils/razorpay';
import {
  generateOrderId,
  generatePaymentRef,
  type OrderRecord,
  type PaymentMethod,
  type PaymentStatus,
} from '../utils/store';

type DrawerView = 'cart' | 'checkout' | 'success';

export function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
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
    subtotal,
    discount,
    shipping,
    total,
    amountToFreeShipping,
  } = useCart();

  const {
    currentUser,
    recentAddresses,
    saveAddress,
    removeAddress,
    createOrder,
    openAccount,
    openAuth,
    notify,
  } = useStore();

  const [view, setView] = useState<DrawerView>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState('');
  const [suggestDemo, setSuggestDemo] = useState(false);
  const [pendingTrialOrder, setPendingTrialOrder] = useState<RazorpayTrialOrderPayload | null>(null);
  const [pendingReceiptId, setPendingReceiptId] = useState<string>('');

  // Checkout fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMethod>('upi');
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [canScrollMore, setCanScrollMore] = useState(false);
  const closeResetTimerRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const updateScrollHint = () => {
    const el = scrollContainerRef.current;
    if (!el) {
      setCanScrollMore(false);
      return;
    }
    setCanScrollMore(el.scrollHeight - el.scrollTop - el.clientHeight > 12);
  };

  useEffect(() => {
    if (!isOpen) {
      setCanScrollMore(false);
      return;
    }
    const raf = window.requestAnimationFrame(updateScrollHint);
    window.addEventListener('resize', updateScrollHint);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateScrollHint);
    };
  }, [isOpen, view, items.length, promoApplied, promoError, fieldErrors, recentAddresses.length]);

  // Ensure promo error is never obscured by the scroll hint pill
  useEffect(() => {
    if (!promoError) return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
    const raf = window.requestAnimationFrame(updateScrollHint);
    return () => window.cancelAnimationFrame(raf);
  }, [promoError]);

  // Clear summary validation error automatically once all highlighted fields are fixed
  useEffect(() => {
    if (
      formError === 'Please fix the highlighted fields above to continue.' &&
      Object.values(fieldErrors).every((msg) => !msg)
    ) {
      setFormError('');
    }
  }, [fieldErrors, formError]);

  // Clear promo input whenever promo is removed or cart is cleared
  useEffect(() => {
    if (!promoApplied && !promoCode) {
      setPromoInput('');
    }
  }, [promoApplied, promoCode]);

  // Pre-fill profile + most recent saved address once when entering Checkout with blank fields
  useEffect(() => {
    if (view === 'checkout') {
      const def = recentAddresses[0];
      if (!fullName && (def?.fullName || currentUser?.name)) {
        setFullName(def?.fullName || currentUser?.name || '');
      }
      if (!email && currentUser?.email) setEmail(currentUser.email);
      if (!phone && (def?.phone || currentUser?.phone)) {
        setPhone(def?.phone || currentUser?.phone || '');
      }
      if (!address && def?.address) setAddress(def.address);
      if (!city && def?.city) setCity(def.city);
      if (!pincode && def?.pincode) setPincode(def.pincode);
    }
  }, [view, currentUser, recentAddresses]);

  const rememberCurrentAddress = () => {
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanCity = city.trim();
    const cleanPin = pincode.trim();
    if (!cleanName || !cleanPhone || !cleanAddress || !cleanCity || !cleanPin) return;
    saveAddress({
      label: `Recent • ${cleanCity}`,
      fullName: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
      city: cleanCity,
      pincode: cleanPin,
    });
  };

  const applyRecentAddress = (addr: (typeof recentAddresses)[number]) => {
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setAddress(addr.address);
    setCity(addr.city);
    setPincode(addr.pincode);
    setFieldErrors({});
    setFormError('');
    notify(`Autofilled “${addr.label}” address`);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (closeResetTimerRef.current) {
      window.clearTimeout(closeResetTimerRef.current);
      closeResetTimerRef.current = null;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !payModalOpen) handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, payModalOpen]);

  useEffect(() => {
    return () => {
      if (closeResetTimerRef.current) window.clearTimeout(closeResetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isOpen && view === 'success' && items.length > 0) {
      setView('cart');
    }
  }, [isOpen, items.length, view]);

  const progressPct = Math.min(100, Math.round(((subtotal - discount) / FREE_SHIPPING_THRESHOLD) * 100));
  const hasDisabledCustomItem = !CUSTOM_STUDIO_ENABLED && items.some((i) => i.isCustomPrint);

  const handlePromoSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyPromo(promoInput);
  };

  const finalizeOrder = (
    method: PaymentMethod,
    paymentRef: string,
    paymentStatus?: PaymentStatus,
    explicitOrderId?: string
  ) => {
    const record = createOrder({
      id: explicitOrderId || generateOrderId(),
      userId: currentUser?.id,
      customerName: fullName.trim(),
      customerEmail: email.trim(),
      customerPhone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        material: item.material ?? item.customSpecs?.material,
        swatchName: item.swatchName,
        swatchHex: item.swatchHex,
        customText: item.customText,
        isCustomPrint: item.isCustomPrint,
        customSpecsSummary: item.customSpecs
          ? `${item.customSpecs.material} • ${item.customSpecs.dimensions} • ${item.customSpecs.infill}% infill`
          : undefined,
      })),
      subtotal,
      discount,
      shipping,
      total,
      promoCode: promoApplied ? promoCode : undefined,
      paymentMethod: method,
      paymentStatus: paymentStatus ?? (method === 'cod' ? 'Pending (COD)' : 'Paid (Demo)'),
      paymentRef,
    });
    setPayModalOpen(false);
    setGatewayBusy(false);
    setGatewayStatus('');
    setSuggestDemo(false);
    setCompletedOrder(record);
    setView('success');
    clearCart();
  };

  const validateCheckoutFields = (): boolean => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanCity = city.trim();
    const cleanPin = pincode.trim();

    const errs: Record<string, string> = {};
    if (!cleanName) errs['co-name'] = 'Full name is required.';
    if (!cleanEmail) errs['co-email'] = 'Email address is required.';
    else if (!EMAIL_REGEX.test(cleanEmail)) errs['co-email'] = 'Enter a valid email address.';
    if (!cleanPhone) errs['co-phone'] = 'Phone number is required.';
    else if (!isValidPhoneNumber(cleanPhone)) errs['co-phone'] = 'Enter a valid phone number.';
    if (!cleanAddress) errs['co-address'] = 'Shipping address is required.';
    if (!cleanCity) errs['co-city'] = 'City is required.';
    if (!cleanPin) errs['co-pin'] = 'PIN code is required.';
    else if (!PINCODE_REGEX.test(cleanPin)) errs['co-pin'] = 'Enter a valid 6-digit PIN code.';

    setFieldErrors(errs);
    const firstInvalidId = Object.keys(errs)[0];
    if (firstInvalidId) {
      setFormError('Please fix the highlighted fields above to continue.');
      const el = document.getElementById(firstInvalidId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
      return false;
    }

    setFormError('');
    setSuggestDemo(false);
    return true;
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (gatewayBusy) return;
    if (hasDisabledCustomItem) {
      setFormError('Custom 3D Print Studio is currently disabled. Remove custom print items to continue.');
      return;
    }
    if (!validateCheckoutFields()) return;
    // Automatically save entered address to Recent Addresses (deduplicated & deletable)
    rememberCurrentAddress();

    if (paymentMode === 'cod') {
      finalizeOrder('cod', generatePaymentRef('cod'), 'Pending (COD)');
      return;
    }

    const receiptOrderId = generateOrderId();
    setPendingReceiptId(receiptOrderId);
    setPendingTrialOrder(null);
    await startRazorpayCheckout({
      amountInr: total,
      receipt: receiptOrderId,
      preferredMethod: paymentMode,
      items: items.map((i) => ({
        id: i.id,
        quantity: i.quantity,
        price: i.price,
        isCustomPrint: i.isCustomPrint,
      })),
      promoCode: promoApplied ? promoCode : undefined,
      name: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      onBusyChange: (busy, label) => {
        setGatewayBusy(busy);
        setGatewayStatus(label ?? '');
      },
      onTrialMode: (trialPayload) => {
        setPendingTrialOrder(trialPayload);
        setPayModalOpen(true);
      },
      onVerified: ({ paymentId, paymentStatus }) => {
        finalizeOrder(paymentMode, paymentId, paymentStatus, receiptOrderId);
      },
      onError: (msg, options) => {
        setFormError(msg);
        setSuggestDemo(Boolean(options?.suggestDemoFallback));
      },
    });
  };

  const handleClose = () => {
    setPayModalOpen(false);
    closeCart();
    if (closeResetTimerRef.current) window.clearTimeout(closeResetTimerRef.current);
    closeResetTimerRef.current = window.setTimeout(() => {
      setView('cart');
      setFormError('');
      closeResetTimerRef.current = null;
    }, 260);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping cart"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-[#011B42]/55 backdrop-blur-xs"
          />

          {/* Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="overscroll-contain relative z-10 flex h-[100dvh] w-full max-w-full flex-col overflow-hidden bg-white shadow-[var(--shadow-drawer)] sm:max-w-[440px]"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#DCE5F2] px-5 py-4">
              <div className="flex items-center gap-2.5">
                {view === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => setView('cart')}
                    aria-label="Back to cart"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#062758] hover:bg-[#EEF3FA]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <h2 className="text-[19px] font-bold text-[#011B42]">
                  {view === 'cart'
                    ? `Your Cart (${items.reduce((a, b) => a + b.quantity, 0)})`
                    : view === 'checkout'
                      ? 'Checkout'
                      : 'Order Confirmed'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close cart drawer"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#062758] transition-colors hover:bg-[#EEF3FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            {view === 'cart' && items.length > 0 && (
              <div className="shrink-0 border-b border-[#E4ECF6] bg-[#F5F8FD] px-5 py-3">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#062758]">
                  <Truck className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  {amountToFreeShipping > 0 ? (
                    <span>
                      Add <strong className="font-mono-spec">{formatINR(amountToFreeShipping)}</strong> more for free pan-India shipping
                    </span>
                  ) : (
                    <span className="font-semibold text-[#0D7A5F]">
                      You’ve unlocked free pan-India shipping
                    </span>
                  )}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE5F2]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.35 }}
                    className={`h-full rounded-full ${amountToFreeShipping === 0 ? 'bg-[#0D7A5F]' : 'bg-[#0367D9]'
                      }`}
                  />
                </div>
              </div>
            )}

            {/* Main Scrollable Content — min-h-0 strictly bounds scroll area above footer */}
            <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              ref={scrollContainerRef}
              onScroll={updateScrollHint}
              className="scroll-pb-12 min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-12 sm:px-5"
            >
              {view === 'success' && completedOrder ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7A5F]/12 text-[#0D7A5F]">
                    <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-[22px] font-bold text-[#011B42]">
                    Order confirmed!
                  </h3>
                  <p className="font-mono-spec mt-2 rounded-full bg-[#EEF3FA] px-4 py-1 text-[13px] font-bold text-[#0367D9]">
                    {completedOrder.id}
                  </p>
                  <div className="mt-4 w-full space-y-1.5 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4 text-left text-[13px]">
                    <div className="flex justify-between">
                      <span className="text-[#52698A]">Total Amount</span>
                      <span className="font-mono-spec font-bold text-[#011B42]">
                        {formatINR(completedOrder.total)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#52698A]">Payment Method</span>
                      <span className="font-semibold uppercase text-[#062758]">
                        {completedOrder.paymentMethod}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#52698A]">Payment Status</span>
                      <span className="font-semibold text-[#0D7A5F]">
                        {completedOrder.paymentStatus}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#52698A]">Reference</span>
                      <span className="font-mono-spec truncate text-[12px] font-semibold text-[#062758]">
                        {completedOrder.paymentRef}
                      </span>
                    </div>
                  </div>
                  <p className="mt-4 max-w-xs text-[13.5px] leading-[1.6] text-[#334A6B]">
                    Thank you, <strong>{completedOrder.customerName}</strong>. MRS Solutions will
                    slice, print, and dispatch your LayerLabs order.
                  </p>
                  <div className="mt-6 flex w-full flex-col gap-2">
                    {currentUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          openAccount('orders');
                        }}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#0367D9] px-6 text-[14.5px] font-semibold text-white hover:bg-[#0252B0]"
                      >
                        <Package className="h-4 w-4" aria-hidden="true" />
                        Track in My Orders
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          openAuth('register');
                        }}
                        className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#0367D9] px-6 text-[14.5px] font-semibold text-white hover:bg-[#0252B0]"
                      >
                        Create Account to Track Orders
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClose}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#CBD8EA] px-6 text-[14px] font-semibold text-[#062758] hover:border-[#0367D9]"
                    >
                      Continue Exploring
                    </button>
                  </div>
                </div>
              ) : view === 'checkout' ? (
                <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3.5 pb-6" noValidate>
                  {recentAddresses.length > 0 && (
                    <div className="rounded-2xl border border-[#C6D8EF] bg-[#F2F7FE] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-[#062758]">
                          Recent Addresses — tap to autofill
                        </p>
                        <span className="font-mono-spec text-[11px] text-[#52698A]">
                          {recentAddresses.length}
                        </span>
                      </div>
                      <div className="mt-2 space-y-2">
                        {recentAddresses.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-start gap-2 rounded-xl border border-[#B8CEE9] bg-white p-2.5 transition-colors hover:border-[#0367D9]"
                          >
                            <button
                              type="button"
                              onClick={() => applyRecentAddress(a)}
                              className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0367D9]/40 rounded-lg"
                            >
                              <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-bold text-[#011B42]">
                                <span>{a.fullName}</span>
                                <span className="rounded-full bg-[#EDF5FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#0367D9]">
                                  {a.label}
                                </span>
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[12px] text-[#4C6485]">
                                {a.address}, {a.city} — <span className="font-mono-spec">{a.pincode}</span>
                              </p>
                              <p className="font-mono-spec mt-0.5 text-[11px] text-[#52698A]">
                                {a.phone}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeAddress(a.id)}
                              aria-label={`Delete recent address in ${a.city}`}
                              title="Delete saved address"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#647B9C] transition-colors hover:bg-rose-50 hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <label htmlFor="co-name" className="block text-[12.5px] font-semibold text-[#062758]">
                      Full Name *
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors['co-name']) setFieldErrors((p) => ({ ...p, 'co-name': '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors['co-name']) || undefined}
                      placeholder="Aarav Sharma…"
                      className={`mt-1 w-full rounded-xl border bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                        fieldErrors['co-name']
                          ? 'border-[#B91C1C] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25'
                          : 'border-[#CBD8EA] focus-visible:border-[#0367D9] focus-visible:ring-[#0367D9]/25'
                      }`}
                    />
                    {fieldErrors['co-name'] && (
                      <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-name']}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="co-email" className="block text-[12.5px] font-semibold text-[#062758]">
                        Email *
                      </label>
                      <input
                        id="co-email"
                        type="email"
                        autoComplete="email"
                        spellCheck={false}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors['co-email']) setFieldErrors((p) => ({ ...p, 'co-email': '' }));
                        }}
                        aria-invalid={Boolean(fieldErrors['co-email']) || undefined}
                        placeholder="you@email.com…"
                        className={`mt-1 w-full rounded-xl border bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                          fieldErrors['co-email']
                            ? 'border-[#B91C1C] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25'
                            : 'border-[#CBD8EA] focus-visible:border-[#0367D9] focus-visible:ring-[#0367D9]/25'
                        }`}
                      />
                      {fieldErrors['co-email'] && (
                        <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-email']}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="co-phone" className="block text-[12.5px] font-semibold text-[#062758]">
                        Phone *
                      </label>
                      <div className="mt-1">
                        <PhoneInput
                          id="co-phone"
                          value={phone}
                          onChange={(val) => {
                            setPhone(val);
                            if (fieldErrors['co-phone']) setFieldErrors((p) => ({ ...p, 'co-phone': '' }));
                          }}
                          invalid={Boolean(fieldErrors['co-phone'])}
                        />
                      </div>
                      {fieldErrors['co-phone'] && (
                        <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-phone']}</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="co-address" className="block text-[12.5px] font-semibold text-[#062758]">
                      Shipping Address *
                    </label>
                    <textarea
                      id="co-address"
                      rows={2}
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (fieldErrors['co-address']) setFieldErrors((p) => ({ ...p, 'co-address': '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors['co-address']) || undefined}
                      placeholder="Flat / House no., street, landmark…"
                      className={`mt-1 w-full rounded-xl border bg-[#F7F9FC] px-3.5 py-2 text-[14px] focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                        fieldErrors['co-address']
                          ? 'border-[#B91C1C] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25'
                          : 'border-[#CBD8EA] focus-visible:border-[#0367D9] focus-visible:ring-[#0367D9]/25'
                      }`}
                    />
                    {fieldErrors['co-address'] && (
                      <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-address']}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="co-city" className="block text-[12.5px] font-semibold text-[#062758]">
                        City *
                      </label>
                      <input
                        id="co-city"
                        type="text"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (fieldErrors['co-city']) setFieldErrors((p) => ({ ...p, 'co-city': '' }));
                        }}
                        aria-invalid={Boolean(fieldErrors['co-city']) || undefined}
                        placeholder="Mumbai…"
                        className={`mt-1 w-full rounded-xl border bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                          fieldErrors['co-city']
                            ? 'border-[#B91C1C] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25'
                            : 'border-[#CBD8EA] focus-visible:border-[#0367D9] focus-visible:ring-[#0367D9]/25'
                        }`}
                      />
                      {fieldErrors['co-city'] && (
                        <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-city']}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="co-pin" className="block text-[12.5px] font-semibold text-[#062758]">
                        PIN Code *
                      </label>
                      <input
                        id="co-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => {
                          setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                          if (fieldErrors['co-pin']) setFieldErrors((p) => ({ ...p, 'co-pin': '' }));
                        }}
                        aria-invalid={Boolean(fieldErrors['co-pin']) || undefined}
                        placeholder="400001…"
                        className={`font-mono-spec mt-1 w-full rounded-xl border bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:bg-white focus-visible:ring-2 focus-visible:outline-none ${
                          fieldErrors['co-pin']
                            ? 'border-[#B91C1C] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25'
                            : 'border-[#CBD8EA] focus-visible:border-[#0367D9] focus-visible:ring-[#0367D9]/25'
                        }`}
                      />
                      {fieldErrors['co-pin'] && (
                        <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#B91C1C]">{fieldErrors['co-pin']}</p>
                      )}
                    </div>
                  </div>
                  {/* Payment Options */}
                  <div className="pt-1">
                    <span className="block text-[12.5px] font-semibold text-[#062758]">
                      Payment Method (Razorpay Test Mode / COD)
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {[
                        { id: 'upi', label: 'UPI / QR (Razorpay)' },
                        { id: 'card', label: 'Card (Razorpay)' },
                        { id: 'netbanking', label: 'NetBanking (Razorpay)' },
                        { id: 'cod', label: 'Cash on Delivery' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMode(opt.id as PaymentMethod)}
                          className={`rounded-xl border px-2.5 py-2.5 text-[12.5px] font-semibold transition-colors ${paymentMode === opt.id
                              ? 'border-[#0367D9] bg-[#EDF5FF] text-[#0367D9]'
                              : 'border-[#DCE5F2] bg-white text-[#334A6B]'
                            }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {formError && (
                    <div role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                      <p>{formError}</p>
                      {suggestDemo && paymentMode !== 'cod' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (validateCheckoutFields()) setPayModalOpen(true);
                          }}
                          className="mt-2 inline-flex min-h-[34px] items-center rounded-full bg-[#062758] px-3.5 text-[12px] font-semibold text-white hover:bg-[#0367D9]"
                        >
                          Open Demo Payment Simulator Instead
                        </button>
                      )}
                    </div>
                  )}
                </form>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF3FA] text-[#52698A]">
                    <ShoppingBag className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-[17px] font-bold text-[#011B42]">Your cart is empty</p>
                  <p className="mt-1.5 max-w-[260px] text-[13.5px] text-[#4C6485]">
                    Explore our ready-to-print articles or upload your own STL file to start a custom order.
                  </p>
                  <div className="mt-6 flex flex-col gap-2 w-full max-w-[220px]">
                    <a
                      href="#shop"
                      onClick={handleClose}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#062758] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0367D9]"
                    >
                      Browse Shop
                    </a>
                    <a
                      href="#custom-studio"
                      onClick={handleClose}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#CBD8EA] px-5 text-[13.5px] font-semibold text-[#062758] hover:border-[#0367D9] hover:text-[#0367D9]"
                    >
                      Order Custom Print
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5 pb-4">
                  {items.map((item) => (
                    <div
                      key={item.cartKey}
                      className="flex gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-3"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          width={76}
                          height={76}
                          className="h-[72px] w-[72px] shrink-0 rounded-xl bg-[#EEF3FA] object-cover"
                        />
                      ) : (
                        <div className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#031533] text-sky-200">
                          <FileBox className="h-6 w-6" aria-hidden="true" />
                          <span className="mt-1 text-[10px] font-semibold">CUSTOM</span>
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[14.5px] font-bold text-[#011B42]">
                            {item.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeItem(item.cartKey)}
                            aria-label={`Remove ${item.name}`}
                            className="rounded-md p-1 text-[#647B9C] hover:bg-rose-50 hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {item.swatchName && (
                          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[#4C6485]">
                            {item.swatchHex && (
                              <span
                                className="h-3 w-3 rounded-full border border-slate-300"
                                style={{ backgroundColor: item.swatchHex }}
                                aria-hidden="true"
                              />
                            )}
                            <span>{item.swatchName}</span>
                          </div>
                        )}

                        {item.customText && (
                          <p className="mt-0.5 text-[12px] text-[#0367D9]">
                            Engraving: “{item.customText}”
                          </p>
                        )}

                        {item.customSpecs && (
                          <p className="font-mono-spec mt-1 text-[11px] leading-snug text-[#4C6485]">
                            {`${item.customSpecs.dimensions} • ${item.customSpecs.infill}% infill`}
                          </p>
                        )}

                        {/* Per-item Material Switcher (PLA / ABS / PETG) */}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[#52698A]">Material:</span>
                          <div
                            role="group"
                            aria-label={`Select material for ${item.name}`}
                            className="inline-flex rounded-lg border border-[#CBD8EA] bg-[#F7F9FC] p-0.5"
                          >
                            {MATERIALS.map((mat) => {
                              const currentMatId = inferMaterialId(item.material ?? item.customSpecs?.material);
                              const active = currentMatId === mat.id;
                              return (
                                <button
                                  key={mat.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => updateItemMaterial(item.cartKey, mat.id)}
                                  title={`${mat.name} (₹${mat.pricePerGram}/g)`}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                    active
                                      ? 'bg-[#062758] text-white shadow-xs'
                                      : 'text-[#4C6485] hover:bg-[#E2EBF7] hover:text-[#011B42]'
                                  }`}
                                >
                                  {mat.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                          <span className="font-mono-spec text-[10.5px] text-[#52698A]">
                            {`₹${(MATERIALS.find((m) => m.id === inferMaterialId(item.material ?? item.customSpecs?.material)) ?? MATERIALS[0]).pricePerGram}/g`}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="flex h-8 items-center rounded-full border border-[#CBD8EA] bg-[#F7F9FC] px-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold text-[#062758] hover:bg-[#E2EBF7]"
                            >
                              −
                            </button>
                            <span className="font-mono-spec w-7 text-center text-[13px] font-bold text-[#011B42]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.cartKey, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold text-[#062758] hover:bg-[#E2EBF7]"
                            >
                              +
                            </button>
                          </div>

                          <span className="font-mono-spec text-[14.5px] font-bold text-[#011B42]">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Promo Code */}
                  <div className="pt-2">
                    {promoApplied ? (
                      <div className="flex items-center justify-between rounded-xl border border-[#0D7A5F]/30 bg-[#0D7A5F]/8 px-3.5 py-2.5 text-[13px]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#0D7A5F]">
                          <Tag className="h-4 w-4" aria-hidden="true" />
                          <span>{`Code ${promoCode} applied (${promoDiscountPct}% off)`}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            removePromo();
                            setPromoInput('');
                          }}
                          className="text-[12px] font-semibold text-[#334A6B] underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handlePromoSubmit} className="flex gap-2">
                        <label htmlFor="promo-code-input" className="sr-only">
                          Promo code
                        </label>
                        <input
                          id="promo-code-input"
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value)}
                          placeholder="Enter promo code…"
                          className="flex-1 rounded-full border border-[#CBD8EA] bg-[#F7F9FC] px-4 py-2 text-[13.5px] uppercase placeholder:normal-case focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-full border border-[#062758] px-4 py-2 text-[13px] font-semibold text-[#062758] transition-colors hover:bg-[#062758] hover:text-white"
                        >
                          Apply
                        </button>
                      </form>
                    )}
                    {promoError && (
                      <p role="alert" className="mt-1.5 px-2 text-[12px] font-medium text-[#B91C1C]">
                        {promoError}
                      </p>
                    )}
                  </div>

                  <p className="rounded-xl bg-[#F5F8FD] px-3 py-2 text-[11.5px] leading-[1.45] text-[#52698A]">
                    <strong className="font-semibold text-[#062758]">Note:</strong> Material pricing
                    is based on total filament used (including supports &amp; print waste), not the
                    final net weight of the item.
                  </p>
                </div>
              )}
            </div>
            {view !== 'success' && items.length > 0 && canScrollMore && !promoError && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center justify-end bg-gradient-to-t from-white via-white/90 to-transparent pt-8 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    const el = scrollContainerRef.current;
                    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                  }}
                  className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#CBD8EA] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#0367D9] shadow-sm transition-colors hover:bg-[#EDF5FF]"
                >
                  <span>{view === 'cart' ? 'Scroll for more & promo code' : 'Scroll for payment options'}</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            </div>

            {/* Footer Totals & Action */}
            {view !== 'success' && items.length > 0 && (
              <div className="pb-safe relative z-10 shrink-0 border-t border-[#DCE5F2] bg-[#F8FAFD] px-4 py-4 sm:px-5">
                <div className="space-y-1.5 text-[13.5px]">
                  <div className="flex justify-between text-[#334A6B]">
                    <span>Subtotal</span>
                    <span className="font-mono-spec font-semibold text-[#011B42]">
                      {formatINR(subtotal)}
                    </span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[#0D7A5F]">
                      <span>Discount ({promoCode})</span>
                      <span className="font-mono-spec font-semibold">−{formatINR(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#334A6B]">
                    <span>Shipping</span>
                    <span className="font-mono-spec font-semibold text-[#011B42]">
                      {shipping === 0 ? 'Free' : formatINR(shipping)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#DCE5F2] pt-2 text-[16px] font-bold text-[#011B42]">
                    <span>Total</span>
                    <span className="font-mono-spec">{formatINR(total)}</span>
                  </div>
                </div>

                {hasDisabledCustomItem && (
                  <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">
                    Custom 3D Print Studio is currently disabled. Remove custom print items from your cart to proceed.
                  </p>
                )}

                {view === 'cart' ? (
                  <button
                    type="button"
                    disabled={hasDisabledCustomItem}
                    onClick={() => setView('checkout')}
                    className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#062758] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                  >
                    Proceed to Checkout
                  </button>
                ) : (
                  <div className="mt-4 space-y-2">
                    <button
                      type="submit"
                      form="checkout-form"
                      disabled={gatewayBusy || hasDisabledCustomItem}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0252B0] disabled:cursor-wait disabled:bg-[#5E9AE0]"
                    >
                      {gatewayBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>{gatewayStatus || 'Connecting to Razorpay…'}</span>
                        </>
                      ) : paymentMode === 'cod' ? (
                        `Place COD Order — ${formatINR(total)}`
                      ) : (
                        `Pay with Razorpay — ${formatINR(total)}`
                      )}
                    </button>
                    {paymentMode !== 'cod' && (
                      <button
                        type="button"
                        disabled={gatewayBusy}
                        onClick={() => {
                          if (validateCheckoutFields()) setPayModalOpen(true);
                        }}
                        className="inline-flex min-h-[34px] w-full items-center justify-center rounded-full text-[12px] font-semibold text-[#52698A] transition-colors hover:bg-[#EEF3FA] hover:text-[#062758]"
                      >
                        Or simulate payment locally (Demo Gateway)
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.aside>

          <DemoPaymentModal
            open={payModalOpen}
            amount={total}
            initialMethod={paymentMode === 'cod' ? 'upi' : paymentMode}
            customerName={fullName.trim() || currentUser?.name || 'Customer'}
            customerEmail={email.trim() || currentUser?.email || 'customer@example.com'}
            itemCount={items.reduce((a, b) => a + b.quantity, 0)}
            onCancel={() => {
              setPayModalOpen(false);
              setPendingTrialOrder(null);
            }}
            onSuccess={async ({ method, paymentRef }) => {
              if (pendingTrialOrder) {
                try {
                  const res = await verifyPaymentWithServer({
                    razorpay_order_id: pendingTrialOrder.orderId,
                    razorpay_payment_id: pendingTrialOrder.paymentId,
                    razorpay_signature: pendingTrialOrder.signature,
                  });
                  if (res.verified && res.paymentId) {
                    finalizeOrder(method, res.paymentId, 'Paid (Razorpay Test)', pendingReceiptId || undefined);
                    setPendingTrialOrder(null);
                    return;
                  }
                } catch {
                  // Fall through to local demo ref if verify endpoint unreachable
                }
              }
              finalizeOrder(method, paymentRef, 'Paid (Demo)', pendingReceiptId || undefined);
              setPendingTrialOrder(null);
            }}
          />
        </div>
      )}
    </AnimatePresence>
  );
}
