import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll, useSpring, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useCart } from './CartContext';
import { useStore } from './StoreContext';
import { formatINR, type Product } from '../data/catalog';

interface HeaderProps {
  onSelectProduct: (product: Product) => void;
}

const NAV_LINKS = [
  { href: '#shop', label: 'Shop Articles' },
  { href: '#custom-studio', label: 'Custom Orders' },
  { href: '#materials', label: 'Materials' },
  { href: '#process', label: 'How It Works' },
  { href: '#about', label: 'About Us' },
];

export function Header({ onSelectProduct }: HeaderProps) {
  const { itemCount, openCart } = useCart();
  const {
    products,
    wishlistIds,
    openWishlist,
    currentUser,
    openAuth,
    openAccount,
    openAdmin,
    logout,
  } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileOpen(false);
        setUserMenuOpen(false);
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q)
    );
  }, [products, query]);

  return (
    <header ref={headerRef} className="sticky top-0 z-50 w-full">
      {/* Announcement Strip */}
      <div className="bg-[#011B42] px-4 py-2 text-center text-[12.5px] font-medium text-sky-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span>Free pan-India shipping above ₹1,999</span>
          <span className="hidden text-sky-400/70 sm:inline" aria-hidden="true">|</span>
          <span>Use code <strong className="font-mono-spec text-white">LAYER10</strong> for 10% off</span>
          <span className="hidden text-sky-400/70 md:inline" aria-hidden="true">|</span>
          <span className="hidden md:inline">Manufactured by MRS Solutions</span>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div
        className={`relative border-b transition-[background-color,box-shadow,border-color] duration-200 ${
          scrolled
            ? 'border-[#D5E0EE] bg-white/95 shadow-[0_6px_24px_-12px_rgba(1,27,66,0.14)] backdrop-blur-md'
            : 'border-[#E1E9F4] bg-white/98 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <a
            href="#top"
            className="flex shrink-0 items-center rounded-md py-1 focus-visible:outline-2 focus-visible:outline-[#0367D9]"
            aria-label="LayerLabs home"
          >
            <img
              src="/logos/layerlabs-trimmed.png"
              alt="LayerLabs — Design, Print, Innovate"
              width={168}
              height={57}
              className="logo-blend h-10 w-auto object-contain sm:h-11"
            />
          </a>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="relative rounded-lg px-3.5 py-2 text-[14.5px] font-medium text-[#062758] transition-colors hover:bg-[#EEF3FA] hover:text-[#0367D9]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                setUserMenuOpen(false);
              }}
              aria-label="Search LayerLabs articles"
              aria-expanded={searchOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#062758] transition-colors hover:bg-[#EEF3FA] hover:text-[#0367D9]"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                openWishlist();
              }}
              aria-label={`Open wishlist, ${wishlistIds.length} saved items`}
              className="relative flex h-11 w-11 items-center justify-center rounded-full text-[#062758] transition-colors hover:bg-[#EEF3FA] hover:text-rose-600"
            >
              <Heart className={`h-5 w-5 ${wishlistIds.length > 0 ? 'fill-rose-500 text-rose-500' : ''}`} aria-hidden="true" />
              {wishlistIds.length > 0 && (
                <span className="font-mono-spec absolute right-1 top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            {/* Account / Admin Menu */}
            {currentUser ? (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setSearchOpen(false);
                  }}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Open account menu"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#D5E0EE] bg-[#F7F9FC] pl-2 pr-3 text-[13.5px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold text-white ${
                      currentUser.role === 'admin' ? 'bg-[#0367D9]' : 'bg-[#062758]'
                    }`}
                  >
                    {currentUser.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[92px] truncate hidden md:inline">
                    {currentUser.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#52698A]" aria-hidden="true" />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      role="menu"
                      className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#DCE5F2] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(1,27,66,0.28)]"
                    >
                      <div className="border-b border-[#EEF3FA] px-3 py-2.5">
                        <p className="truncate text-[14px] font-bold text-[#011B42]">
                          {currentUser.name}
                        </p>
                        <p className="truncate text-[12px] text-[#52698A]">{currentUser.email}</p>
                        <span
                          className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            currentUser.role === 'admin'
                              ? 'bg-[#EDF5FF] text-[#0367D9]'
                              : 'bg-emerald-50 text-[#0D7A5F]'
                          }`}
                        >
                          {currentUser.role === 'admin' && <ShieldCheck className="h-3 w-3" />}
                          {currentUser.role === 'admin' ? 'Administrator' : 'Customer Account'}
                        </span>
                      </div>

                      <div className="py-1">
                        {currentUser.role === 'admin' && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setUserMenuOpen(false);
                              openAdmin();
                            }}
                            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-semibold text-[#0367D9] hover:bg-[#EDF5FF]"
                          >
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            Admin Console
                          </button>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            openAccount('orders');
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium text-[#062758] hover:bg-[#EEF3FA]"
                        >
                          <Package className="h-4 w-4 text-[#52698A]" aria-hidden="true" />
                          My Orders
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            openWishlist();
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium text-[#062758] hover:bg-[#EEF3FA]"
                        >
                          <Heart className="h-4 w-4 text-[#52698A]" aria-hidden="true" />
                          Wishlist ({wishlistIds.length})
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            openAccount('profile');
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium text-[#062758] hover:bg-[#EEF3FA]"
                        >
                          <User className="h-4 w-4 text-[#52698A]" aria-hidden="true" />
                          Profile &amp; Addresses
                        </button>
                      </div>

                      <div className="border-t border-[#EEF3FA] pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            logout();
                          }}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium text-[#B91C1C] hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="hidden h-11 items-center gap-1.5 rounded-full border border-[#D5E0EE] bg-[#F7F9FC] px-4 text-[13.5px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9] sm:inline-flex"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open shopping cart, ${itemCount} items`}
              className="relative flex h-11 items-center gap-2 rounded-full bg-[#062758] px-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#0367D9] sm:px-4"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <motion.span
                key={itemCount}
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                className="font-mono-spec inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2589FF] px-1.5 text-[11px] font-bold text-white"
              >
                {itemCount}
              </motion.span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#062758] transition-colors hover:bg-[#EEF3FA] lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Extrusion Scroll Progress Line */}
        <motion.div
          style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
          className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0367D9]"
          aria-hidden="true"
        />
      </div>

      {/* Expandable Search Panel */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
            className="border-b border-[#D5E0EE] bg-white shadow-[0_18px_36px_-18px_rgba(1,27,66,0.22)]"
          >
            <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3 rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-4 py-2.5 focus-within:border-[#0367D9] focus-within:ring-2 focus-within:ring-[#0367D9]/20">
                <Search className="h-5 w-5 shrink-0 text-[#52698A]" aria-hidden="true" />
                <label htmlFor="header-search-input" className="sr-only">
                  Search products
                </label>
                <input
                  ref={searchInputRef}
                  id="header-search-input"
                  name="search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search lamps, planters, desk organizers, lithophanes…"
                  className="w-full bg-transparent text-[15px] text-[#011B42] placeholder:text-[#5C7394] focus-visible:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="rounded-md px-2 py-1 text-xs font-semibold text-[#52698A] hover:text-[#011B42]"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#52698A] hover:bg-[#E2EBF7] hover:text-[#011B42]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {searchResults.length > 0 ? (
                  searchResults.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        onSelectProduct(product);
                        setSearchOpen(false);
                      }}
                      className="flex items-center gap-3 rounded-xl border border-transparent p-2 text-left transition-colors hover:border-[#D5E0EE] hover:bg-[#F7F9FC]"
                    >
                      <img
                        src={product.image}
                        alt={product.alt}
                        width={64}
                        height={48}
                        className="h-12 w-16 rounded-lg bg-[#EEF3FA] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold text-[#011B42]">
                          {product.name}
                        </p>
                        <p className="font-mono-spec text-[12.5px] text-[#0367D9]">
                          {formatINR(product.price)}
                        </p>
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="col-span-2 py-3 text-center text-sm text-[#52698A]">
                    No catalog articles matched “{query}”. Try our{' '}
                    <a
                      href="#custom-studio"
                      onClick={() => setSearchOpen(false)}
                      className="font-semibold text-[#0367D9] underline underline-offset-4"
                    >
                      Custom Print Studio
                    </a>{' '}
                    to make it on demand.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Menu Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            aria-label="Mobile navigation"
            className="border-b border-[#D5E0EE] bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-4 text-[15.5px] font-semibold text-[#062758] transition-colors hover:bg-[#EEF3FA] hover:text-[#0367D9]"
                >
                  {link.label}
                </a>
              ))}

              <div className="mt-2 border-t border-[#E4ECF6] pt-2">
                {currentUser ? (
                  <>
                    {currentUser.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          openAdmin();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-4 text-[15px] font-semibold text-[#0367D9] hover:bg-[#EDF5FF]"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Admin Console
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        openAccount('orders');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-4 text-[15px] font-semibold text-[#062758] hover:bg-[#EEF3FA]"
                    >
                      <Package className="h-4 w-4" aria-hidden="true" />
                      My Account &amp; Orders ({currentUser.name.split(' ')[0]})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-4 text-[15px] font-semibold text-[#B91C1C] hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuth('login');
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#062758] px-4 text-[14.5px] font-semibold text-white"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    Sign in / Create Account
                  </button>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
