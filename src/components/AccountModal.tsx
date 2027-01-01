import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Heart,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore, type AccountTab } from './StoreContext';
import { useCart } from './CartContext';
import { formatINR } from './data/catalog';
import { ACTIVE_ORDER_FLOW } from '../utils/store';
import { maskEmail, maskPhone } from '../utils/security';
import { PINCODE_REGEX } from '../utils/pricing';
import { PhoneInput, isValidPhoneNumber } from './PhoneInput';

const STATUS_BADGE: Record<string, string> = {
  Confirmed: 'bg-[#EDF5FF] text-[#0367D9] border-[#B8D7FF]',
  Slicing: 'bg-amber-50 text-[#B45309] border-amber-200',
  Printing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Quality Check': 'bg-cyan-50 text-cyan-800 border-cyan-200',
  Shipped: 'bg-sky-50 text-[#062758] border-sky-200',
  Delivered: 'bg-emerald-50 text-[#0D7A5F] border-emerald-200',
  Cancelled: 'bg-rose-50 text-[#B91C1C] border-rose-200',
};

export function AccountModal() {
  const {
    accountOpen,
    accountTab,
    openAccount,
    closeAccount,
    currentUser,
    myOrders,
    cancelMyOrder,
    wishlistProducts,
    toggleWishlist,
    saveAddress,
    removeAddress,
    updateProfile,
    changePassword,
    openAuth,
    logout,
    openAdmin,
  } = useStore();
  const { addItem, openCart } = useCart();

  // Profile form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Change password state
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [pwdOk, setPwdOk] = useState('');

  // Address form state
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrErr, setAddrErr] = useState('');
  const [showAddrForm, setShowAddrForm] = useState(false);

  useEffect(() => {
    if (accountOpen && currentUser) {
      setName(currentUser.name);
      setPhone(currentUser.phone ?? '');
      setAddrName(currentUser.name);
      setAddrPhone(currentUser.phone ?? '');
      setProfileErr('');
      setAddrErr('');
    }
  }, [accountOpen, currentUser]);

  useEffect(() => {
    if (!accountOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAccount();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [accountOpen, closeAccount]);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const res = updateProfile({ name, phone });
    setProfileErr(res.ok ? '' : (res.error ?? 'Could not update profile.'));
  };

  const handleChangePwd = (e: FormEvent) => {
    e.preventDefault();
    setPwdOk('');
    if (newPwd !== confPwd) {
      setPwdErr('New passwords do not match.');
      return;
    }
    const res = changePassword(curPwd, newPwd);
    if (!res.ok) {
      setPwdErr(res.error ?? 'Could not change password.');
      return;
    }
    setPwdErr('');
    setCurPwd('');
    setNewPwd('');
    setConfPwd('');
    setPwdOk('Password updated successfully.');
  };

  const handleAddAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!addrLabel.trim() || !addrName.trim() || !addrLine.trim() || !addrCity.trim()) {
      setAddrErr('Fill in label, recipient name, street address, and city.');
      return;
    }
    if (!isValidPhoneNumber(addrPhone)) {
      setAddrErr('Enter a valid phone number with country code.');
      return;
    }
    if (!PINCODE_REGEX.test(addrPin.trim())) {
      setAddrErr('Enter a valid 6-digit PIN code.');
      return;
    }
    setAddrErr('');
    saveAddress({
      label: addrLabel.trim(),
      fullName: addrName.trim(),
      phone: addrPhone.trim(),
      address: addrLine.trim(),
      city: addrCity.trim(),
      pincode: addrPin.trim(),
    });
    setAddrLine('');
    setAddrCity('');
    setAddrPin('');
    setShowAddrForm(false);
  };

  const tabs: { id: AccountTab; label: string; icon: typeof Package; count?: number }[] = [
    { id: 'orders', label: 'My Orders', icon: Package, count: myOrders.length },
    { id: 'wishlist', label: 'Wishlist', icon: Heart, count: wishlistProducts.length },
    { id: 'addresses', label: 'Addresses', icon: MapPin, count: currentUser?.addresses.length ?? 0 },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <AnimatePresence>
      {accountOpen && currentUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAccount}
            className="absolute inset-0 bg-[#011B42]/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2 }}
            className="overscroll-contain relative z-10 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-[0_32px_80px_-20px_rgba(1,27,66,0.45)]"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE5F2] bg-[#F7F9FC] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#062758] text-[15px] font-bold text-white">
                  {currentUser.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="account-modal-title" className="text-[20px] font-bold text-[#011B42]">
                      {currentUser.name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${currentUser.role === 'admin'
                          ? 'bg-[#0367D9] text-white'
                          : 'bg-[#0D7A5F]/12 text-[#0D7A5F]'
                        }`}
                    >
                      {currentUser.role === 'admin' && <ShieldCheck className="h-3 w-3" />}
                      {currentUser.role === 'admin' ? 'Admin' : 'Customer'}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#52698A]">{maskEmail(currentUser.email)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {currentUser.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      closeAccount();
                      openAdmin();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0367D9] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Admin Console
                  </button>
                )}
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#CBD8EA] bg-white px-3.5 text-[13px] font-semibold text-[#062758] transition-colors hover:border-rose-300 hover:text-[#B91C1C]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
                <button
                  type="button"
                  onClick={closeAccount}
                  aria-label="Close account panel"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#062758] hover:bg-[#E2EBF7]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Account sections"
              className="flex gap-1 overflow-x-auto border-b border-[#DCE5F2] bg-white px-4 pt-2 sm:px-6"
            >
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = accountTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => openAccount(t.id)}
                    className={`relative inline-flex min-h-[44px] shrink-0 items-center gap-2 border-b-2 px-4 text-[13.5px] font-semibold transition-colors ${active
                        ? 'border-[#0367D9] text-[#0367D9]'
                        : 'border-transparent text-[#52698A] hover:text-[#062758]'
                      }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{t.label}</span>
                    {typeof t.count === 'number' && (
                      <span className="font-mono-spec rounded-full bg-[#EEF3FA] px-2 py-0.5 text-[11px] text-[#062758]">
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {accountTab === 'orders' && (
                <div className="space-y-4">
                  {myOrders.length === 0 ? (
                    <div className="py-12 text-center">
                      <Package className="mx-auto h-10 w-10 text-[#9FB2CC]" aria-hidden="true" />
                      <p className="mt-3 text-[16px] font-bold text-[#011B42]">No orders yet</p>
                      <p className="mt-1 text-[13.5px] text-[#52698A]">
                        Orders you place with your account will show live print progress here.
                      </p>
                      <a
                        href="#shop"
                        onClick={closeAccount}
                        className="mt-5 inline-flex min-h-[42px] items-center rounded-full bg-[#062758] px-6 text-[13.5px] font-semibold text-white hover:bg-[#0367D9]"
                      >
                        Shop Articles
                      </a>
                    </div>
                  ) : (
                    myOrders.map((order) => {
                      const flowIdx = ACTIVE_ORDER_FLOW.indexOf(order.status);
                      return (
                        <article
                          key={order.id}
                          className="rounded-2xl border border-[#DCE5F2] bg-white p-4 shadow-[var(--shadow-card)] sm:p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8EFF8] pb-3.5">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-spec text-[15px] font-bold text-[#011B42]">
                                  {order.id}
                                </span>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${STATUS_BADGE[order.status] ?? ''}`}
                                >
                                  {order.status}
                                </span>
                              </div>
                              <p className="mt-1 text-[12.5px] text-[#52698A]">
                                {new Date(order.createdAt).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                                {' • '}
                                <span className="uppercase">{order.paymentMethod}</span> ({order.paymentStatus})
                                {' • Ref: '}
                                <span className="font-mono-spec text-[#062758]">{order.paymentRef}</span>
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono-spec text-[17px] font-bold text-[#011B42]">
                                {formatINR(order.total)}
                              </p>
                              {order.status === 'Confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => cancelMyOrder(order.id)}
                                  className="mt-1 text-[12px] font-semibold text-[#B91C1C] underline underline-offset-2 hover:opacity-80"
                                >
                                  Cancel Order
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Progress Tracker */}
                          {order.status !== 'Cancelled' && (
                            <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                              {ACTIVE_ORDER_FLOW.map((step, i) => {
                                const done = flowIdx >= i;
                                return (
                                  <div key={step} className="flex flex-col gap-1">
                                    <div
                                      className={`h-1.5 rounded-full ${done ? 'bg-[#0367D9]' : 'bg-[#E2EBF7]'
                                        }`}
                                    />
                                    <span
                                      className={`text-[11px] font-medium ${done ? 'text-[#011B42]' : 'text-[#738AA8]'
                                        }`}
                                    >
                                      {step}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Dispatch & Tracking Info (when updated by Admin) */}
                          {(order.courierName || order.trackingNumber || order.estimatedDelivery || order.dispatchNote) && (
                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-[#C6D8EF] bg-[#F2F7FE] px-3.5 py-2.5 text-[12.5px] text-[#062758]">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0367D9]">
                                <Truck className="h-4 w-4" aria-hidden="true" />
                                {order.courierName || 'Courier Assigned'}
                              </span>
                              {order.trackingNumber && (
                                <span className="font-mono-spec font-semibold">
                                  AWB: {order.trackingNumber}
                                </span>
                              )}
                              {order.estimatedDelivery && (
                                <span>ETA: <strong>{order.estimatedDelivery}</strong></span>
                              )}
                              {order.dispatchNote && (
                                <span className="w-full text-[12px] text-[#4C6485]">
                                  Note: {order.dispatchNote}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Items */}
                          <ul className="mt-4 space-y-2">
                            {order.items.map((item, idx) => (
                              <li
                                key={`${order.id}-${idx}`}
                                className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F9FC] px-3 py-2 text-[13px]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  {item.image && (
                                    <img
                                      src={item.image}
                                      alt={item.name}
                                      width={40}
                                      height={40}
                                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-[#011B42]">
                                      {item.name} × {item.quantity}
                                    </p>
                                    <p className="truncate text-[11.5px] text-[#52698A]">
                                      {item.material ? `${item.material} • ` : ''}
                                      {item.swatchName ?? item.customSpecsSummary ?? 'Standard finish'}
                                      {item.customText ? ` • “${item.customText}”` : ''}
                                    </p>
                                  </div>
                                </div>
                                <span className="font-mono-spec shrink-0 font-semibold text-[#011B42]">
                                  {formatINR(item.price * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </article>
                      );
                    })
                  )}
                </div>
              )}

              {accountTab === 'wishlist' && (
                <div>
                  {wishlistProducts.length === 0 ? (
                    <div className="py-12 text-center">
                      <Heart className="mx-auto h-10 w-10 text-[#9FB2CC]" aria-hidden="true" />
                      <p className="mt-3 text-[16px] font-bold text-[#011B42]">Your wishlist is empty</p>
                      <p className="mt-1 text-[13.5px] text-[#52698A]">
                        Save articles you love from the catalog to compare and purchase later.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {wishlistProducts.map((product) => (
                        <div
                          key={product.id}
                          className="flex gap-3 rounded-2xl border border-[#DCE5F2] bg-white p-3.5"
                        >
                          <img
                            src={product.image}
                            alt={product.alt}
                            width={84}
                            height={84}
                            className="h-20 w-20 shrink-0 rounded-xl bg-[#EEF3FA] object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14.5px] font-bold text-[#011B42]">
                              {product.name}
                            </p>
                            <p className="font-mono-spec mt-0.5 text-[14px] font-bold text-[#0367D9]">
                              {formatINR(product.price)}
                            </p>
                            <div className="mt-2.5 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={!product.inStock}
                                onClick={() => {
                                  const sw = product.swatches[0];
                                  addItem({
                                    id: product.id,
                                    name: product.name,
                                    price: product.price,
                                    quantity: 1,
                                    image: product.image,
                                    swatchName: sw?.name,
                                    swatchHex: sw?.hex,
                                  });
                                  closeAccount();
                                  openCart();
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#062758] px-3 text-[12px] font-semibold text-white hover:bg-[#0367D9] disabled:bg-[#9FB2CC]"
                              >
                                <ShoppingBag className="h-3.5 w-3.5" />
                                {product.inStock ? 'Add to Cart' : 'Out of Stock'}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleWishlist(product.id)}
                                aria-label={`Remove ${product.name} from wishlist`}
                                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#DCE5F2] text-[#52698A] hover:border-rose-300 hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {accountTab === 'addresses' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[14px] text-[#4C6485]">
                      Saved addresses auto-fill during checkout.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddrForm((v) => !v)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#062758] px-4 text-[13px] font-semibold text-white hover:bg-[#0367D9]"
                    >
                      <Plus className="h-4 w-4" />
                      {showAddrForm ? 'Cancel' : 'Add Address'}
                    </button>
                  </div>

                  {showAddrForm && (
                    <form
                      onSubmit={handleAddAddress}
                      className="grid gap-3 rounded-2xl border border-[#C6D8EF] bg-[#F2F7FE] p-4 sm:grid-cols-2"
                      noValidate
                    >
                      <div>
                        <label htmlFor="sa-label" className="block text-[12px] font-semibold text-[#062758]">
                          Label
                        </label>
                        <input
                          id="sa-label"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="Home / Studio…"
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="sa-name" className="block text-[12px] font-semibold text-[#062758]">
                          Recipient Name
                        </label>
                        <input
                          id="sa-name"
                          value={addrName}
                          onChange={(e) => setAddrName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="sa-phone" className="block text-[12px] font-semibold text-[#062758]">
                          Phone
                        </label>
                        <PhoneInput
                          id="sa-phone"
                          value={addrPhone}
                          onChange={setAddrPhone}
                          placeholder="9876543210"
                          className="mt-1 bg-white"
                        />
                      </div>
                      <div>
                        <label htmlFor="sa-pin" className="block text-[12px] font-semibold text-[#062758]">
                          PIN Code
                        </label>
                        <input
                          id="sa-pin"
                          maxLength={6}
                          inputMode="numeric"
                          value={addrPin}
                          onChange={(e) => setAddrPin(e.target.value)}
                          placeholder="400050"
                          className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="sa-line" className="block text-[12px] font-semibold text-[#062758]">
                          Street Address
                        </label>
                        <input
                          id="sa-line"
                          value={addrLine}
                          onChange={(e) => setAddrLine(e.target.value)}
                          placeholder="Flat / House no., street, landmark…"
                          className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                        />
                      </div>
                      <div className="sm:col-span-2 flex flex-wrap items-end justify-between gap-3">
                        <div className="min-w-[180px] flex-1">
                          <label htmlFor="sa-city" className="block text-[12px] font-semibold text-[#062758]">
                            City
                          </label>
                          <input
                            id="sa-city"
                            value={addrCity}
                            onChange={(e) => setAddrCity(e.target.value)}
                            placeholder="Mumbai"
                            className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                          />
                        </div>
                        <button
                          type="submit"
                          className="inline-flex min-h-[42px] items-center rounded-full bg-[#0367D9] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0252B0]"
                        >
                          Save Address
                        </button>
                      </div>
                      {addrErr && (
                        <p role="alert" className="sm:col-span-2 text-[12.5px] font-medium text-[#B91C1C]">
                          {addrErr}
                        </p>
                      )}
                    </form>
                  )}

                  {currentUser.addresses.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[#CBD8EA] py-8 text-center text-[13.5px] text-[#52698A]">
                      No saved shipping addresses yet.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {currentUser.addresses.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-2xl border border-[#DCE5F2] bg-white p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded-full bg-[#EEF3FA] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#062758]">
                              {a.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeAddress(a.id)}
                              aria-label={`Remove ${a.label} address`}
                              className="rounded-md p-1 text-[#647B9C] hover:bg-rose-50 hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="mt-2 font-bold text-[#011B42]">{a.fullName}</p>
                          <p className="mt-0.5 text-[13px] text-[#4C6485]">
                            {a.address}, {a.city} — <span className="font-mono-spec">{a.pincode}</span>
                          </p>
                          <p className="font-mono-spec mt-1 text-[12px] text-[#52698A]">{maskPhone(a.phone)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {accountTab === 'profile' && (
                <div className="grid gap-8 md:grid-cols-2">
                  <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
                    <h3 className="text-[16px] font-bold text-[#011B42]">Profile Details</h3>
                    <div>
                      <label htmlFor="pf-name" className="block text-[13px] font-semibold text-[#062758]">
                        Display Name
                      </label>
                      <input
                        id="pf-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pf-email" className="block text-[13px] font-semibold text-[#062758]">
                        Email Address
                      </label>
                      <input
                        id="pf-email"
                        type="email"
                        value={currentUser.email}
                        disabled
                        className="mt-1 w-full cursor-not-allowed rounded-xl border border-[#DCE5F2] bg-[#EEF3FA] px-3.5 py-2.5 text-[14px] text-[#52698A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pf-phone" className="block text-[13px] font-semibold text-[#062758]">
                        Phone Number
                      </label>
                      <PhoneInput
                        id="pf-phone"
                        value={phone}
                        onChange={setPhone}
                        placeholder="9876543210"
                        className="mt-1"
                      />
                    </div>

                    {profileErr && (
                      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                        {profileErr}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#062758] px-6 text-[14px] font-semibold text-white hover:bg-[#0367D9]"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Save Changes
                    </button>
                  </form>

                  <form
                    onSubmit={handleChangePwd}
                    className="space-y-4 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-5"
                    noValidate
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#011B42]">
                        <KeyRound className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                        Change Password
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          closeAccount();
                          openAuth('forgot');
                        }}
                        className="text-[12px] font-semibold text-[#0367D9] hover:underline"
                      >
                        Forgot via OTP?
                      </button>
                    </div>
                    <div>
                      <label htmlFor="pf-cur-pwd" className="block text-[12.5px] font-semibold text-[#062758]">
                        Current Password
                      </label>
                      <input
                        id="pf-cur-pwd"
                        type="password"
                        autoComplete="current-password"
                        value={curPwd}
                        onChange={(e) => setCurPwd(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pf-new-pwd" className="block text-[12.5px] font-semibold text-[#062758]">
                        New Password (min 8 chars)
                      </label>
                      <input
                        id="pf-new-pwd"
                        type="password"
                        autoComplete="new-password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pf-conf-pwd" className="block text-[12.5px] font-semibold text-[#062758]">
                        Confirm New Password
                      </label>
                      <input
                        id="pf-conf-pwd"
                        type="password"
                        autoComplete="new-password"
                        value={confPwd}
                        onChange={(e) => setConfPwd(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    {pwdErr && (
                      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                        {pwdErr}
                      </p>
                    )}
                    {pwdOk && (
                      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[12.5px] font-medium text-[#0D7A5F]">
                        {pwdOk}
                      </p>
                    )}
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0367D9] px-5 text-[14px] font-semibold text-white hover:bg-[#0252B0]"
                    >
                      Update Password
                    </button>
                  </form>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
