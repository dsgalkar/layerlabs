import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  FileBox,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useCart } from './CartContext';
import { FREE_SHIPPING_THRESHOLD, formatINR } from '../data/catalog';
import { EMAIL_REGEX, GSTIN_REGEX, isValidIndianPhone, PINCODE_REGEX } from '../utils/pricing';

type DrawerView = 'cart' | 'checkout' | 'success';

export function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
    promoCode,
    promoError,
    promoApplied,
    applyPromo,
    removePromo,
    subtotal,
    discount,
    shipping,
    total,
    amountToFreeShipping,
  } = useCart();

  const [view, setView] = useState<DrawerView>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [orderId, setOrderId] = useState('');

  // Checkout fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentMode, setPaymentMode] = useState<'upi' | 'card' | 'cod'>('upi');
  const [formError, setFormError] = useState('');
  const closeResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (closeResetTimerRef.current) {
      window.clearTimeout(closeResetTimerRef.current);
      closeResetTimerRef.current = null;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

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

  const handlePromoSubmit = (e: FormEvent) => {
    e.preventDefault();
    applyPromo(promoInput);
  };

  const handleCheckoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const cleanCity = city.trim();
    const cleanPin = pincode.trim();
    const cleanGst = gstin.trim().toUpperCase();

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanAddress || !cleanCity || !cleanPin) {
      setFormError('Please fill in all required shipping details to place your order.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Please enter a valid email address (for example, name@email.com).');
      return;
    }
    if (!isValidIndianPhone(cleanPhone)) {
      setFormError('Please enter a valid 10-digit Indian phone number.');
      return;
    }
    if (!PINCODE_REGEX.test(cleanPin)) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (cleanGst && !GSTIN_REGEX.test(cleanGst)) {
      setFormError('Please enter a valid 15-character GSTIN, or leave it blank.');
      return;
    }
    setFormError('');
    const newId = `LL-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
    setOrderId(newId);
    setView('success');
    clearCart();
  };

  const handleClose = () => {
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
            className="overscroll-contain relative z-10 flex h-full w-full max-w-[440px] flex-col bg-white shadow-[var(--shadow-drawer)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#DCE5F2] px-5 py-4">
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
              <div className="border-b border-[#E4ECF6] bg-[#F5F8FD] px-5 py-3">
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
                    className={`h-full rounded-full ${
                      amountToFreeShipping === 0 ? 'bg-[#0D7A5F]' : 'bg-[#0367D9]'
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Main Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {view === 'success' ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7A5F]/12 text-[#0D7A5F]">
                    <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-[22px] font-bold text-[#011B42]">
                    Order received!
                  </h3>
                  <p className="font-mono-spec mt-2 rounded-full bg-[#EEF3FA] px-4 py-1 text-[13px] font-bold text-[#0367D9]">
                    {orderId}
                  </p>
                  <p className="mt-4 max-w-xs text-[14px] leading-[1.6] text-[#334A6B]">
                    Thank you, <strong>{fullName}</strong>. MRS Solutions will slice, print, and
                    dispatch your LayerLabs order with confirmation sent to <strong>{email}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-7 inline-flex min-h-[46px] items-center rounded-full bg-[#062758] px-7 text-[14.5px] font-semibold text-white hover:bg-[#0367D9]"
                  >
                    Continue Exploring
                  </button>
                </div>
              ) : view === 'checkout' ? (
                <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3.5" noValidate>
                  <div>
                    <label htmlFor="co-name" className="block text-[12.5px] font-semibold text-[#062758]">
                      Full Name *
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Sharma…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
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
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@email.com…"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="co-phone" className="block text-[12.5px] font-semibold text-[#062758]">
                        Phone *
                      </label>
                      <input
                        id="co-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98XXXXXX…"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                      />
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
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat / House no., street, landmark…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="co-city" className="block text-[12.5px] font-semibold text-[#062758]">
                        City *
                      </label>
                      <input
                        id="co-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Mumbai…"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                      />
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
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="400001…"
                        className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="co-gst" className="block text-[12.5px] font-semibold text-[#062758]">
                      GSTIN for Business Invoice (optional)
                    </label>
                    <input
                      id="co-gst"
                      type="text"
                      spellCheck={false}
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="27AAAAA0000A1Z5…"
                      className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[13.5px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>

                  {/* Payment Options */}
                  <div className="pt-1">
                    <span className="block text-[12.5px] font-semibold text-[#062758]">
                      Payment Method
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[
                        { id: 'upi', label: 'UPI / QR' },
                        { id: 'card', label: 'Card' },
                        { id: 'cod', label: 'Cash on Delivery' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMode(opt.id as 'upi' | 'card' | 'cod')}
                          className={`rounded-xl border px-2.5 py-2.5 text-[12.5px] font-semibold transition-colors ${
                            paymentMode === opt.id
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
                    <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                      {formError}
                    </p>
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
                <div className="space-y-3.5">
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
                            {item.customSpecs.material} • {item.customSpecs.dimensions} • {item.customSpecs.infill}% infill
                          </p>
                        )}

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
                          Code {promoCode} applied (10% off)
                        </span>
                        <button
                          type="button"
                          onClick={removePromo}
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
                          placeholder="Promo code (try LAYER10)…"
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
                </div>
              )}
            </div>

            {/* Footer Totals & Action */}
            {view !== 'success' && items.length > 0 && (
              <div className="border-t border-[#DCE5F2] bg-[#F8FAFD] px-5 py-4">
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
                    <span>Total (incl. GST)</span>
                    <span className="font-mono-spec">{formatINR(total)}</span>
                  </div>
                </div>

                {view === 'cart' ? (
                  <button
                    type="button"
                    onClick={() => setView('checkout')}
                    className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#062758] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0367D9]"
                  >
                    Proceed to Checkout
                  </button>
                ) : (
                  <button
                    type="submit"
                    form="checkout-form"
                    className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                  >
                    Place Order — {formatINR(total)}
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
