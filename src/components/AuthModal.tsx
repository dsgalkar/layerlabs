import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Info, Lock, ShieldCheck, User, X } from 'lucide-react';
import { useStore } from './StoreContext';
import {
  DEMO_ADMIN_CREDENTIALS,
  DEMO_CUSTOMER_CREDENTIALS,
} from '../utils/store';

export function AuthModal() {
  const { authOpen, authInitialTab, closeAuth, login, register } = useStore();
  const [tab, setTab] = useState<'login' | 'register'>(authInitialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authOpen) {
      setTab(authInitialTab);
      setError('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  }, [authOpen, authInitialTab]);

  useEffect(() => {
    if (!authOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [authOpen, closeAuth]);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    const res = login(email, password);
    if (!res.ok) setError(res.error ?? 'Could not sign in.');
    else setError('');
  };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = register({ name, email, password, phone });
    if (!res.ok) setError(res.error ?? 'Could not create account.');
    else setError('');
  };

  const fillDemo = (role: 'admin' | 'customer') => {
    setTab('login');
    setError('');
    if (role === 'admin') {
      setEmail(DEMO_ADMIN_CREDENTIALS.email);
      setPassword(DEMO_ADMIN_CREDENTIALS.password);
    } else {
      setEmail(DEMO_CUSTOMER_CREDENTIALS.email);
      setPassword(DEMO_CUSTOMER_CREDENTIALS.password);
    }
  };

  return (
    <AnimatePresence>
      {authOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAuth}
            className="absolute inset-0 bg-[#011B42]/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2 }}
            className="overscroll-contain relative z-10 max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-3xl bg-white p-6 shadow-[0_32px_80px_-20px_rgba(1,27,66,0.45)] sm:p-7"
          >
            <button
              type="button"
              onClick={closeAuth}
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#52698A] transition-colors hover:bg-[#EEF3FA] hover:text-[#011B42]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="pr-10">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#062758] text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 id="auth-modal-title" className="mt-3 text-[24px] font-bold text-[#011B42]">
                {tab === 'login' ? 'Sign in to LayerLabs' : 'Create customer account'}
              </h2>
              <p className="mt-1 text-[13.5px] text-[#4C6485]">
                {tab === 'login'
                  ? 'Access your wishlist, orders, or the MRS Solutions admin console.'
                  : 'Save favorites, track custom prints, and speed up checkout.'}
              </p>
            </div>

            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mt-5 grid grid-cols-2 rounded-full bg-[#EEF3FA] p-1"
            >
              {(['login', 'register'] as const).map((mode) => {
                const active = tab === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(mode);
                      setError('');
                    }}
                    className={`min-h-[40px] rounded-full text-[13.5px] font-semibold transition-colors ${
                      active
                        ? 'bg-white text-[#011B42] shadow-sm'
                        : 'text-[#52698A] hover:text-[#062758]'
                    }`}
                  >
                    {mode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                );
              })}
            </div>

            {/* Demo Mode Credentials Card */}
            <div className="mt-4 rounded-2xl border border-[#C6D8EF] bg-[#F2F7FE] p-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#062758]">
                <Info className="h-3.5 w-3.5 text-[#0367D9]" aria-hidden="true" />
                Demo Authentication (stored locally in your browser)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#B8CEE9] bg-white px-2.5 py-2 text-[12px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0367D9]" aria-hidden="true" />
                  Fill Demo Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('customer')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#B8CEE9] bg-white px-2.5 py-2 text-[12px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                >
                  <User className="h-3.5 w-3.5 text-[#0D7A5F]" aria-hidden="true" />
                  Fill Demo Customer
                </button>
              </div>
              <p className="font-mono-spec mt-2 text-[11px] leading-relaxed text-[#4C6485]">
                Admin: {DEMO_ADMIN_CREDENTIALS.email} / {DEMO_ADMIN_CREDENTIALS.password}
                <br />
                Customer: {DEMO_CUSTOMER_CREDENTIALS.email} / {DEMO_CUSTOMER_CREDENTIALS.password}
              </p>
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-3.5" noValidate>
                <div>
                  <label htmlFor="auth-email" className="block text-[12.5px] font-semibold text-[#062758]">
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="name@email.com…"
                    className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-[12.5px] font-semibold text-[#062758]">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter your password…"
                      className="w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 pr-11 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#52698A] hover:bg-[#E2EBF7] hover:text-[#011B42]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#062758] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0367D9]"
                >
                  Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-5 space-y-3" noValidate>
                <div>
                  <label htmlFor="reg-name" className="block text-[12.5px] font-semibold text-[#062758]">
                    Full Name *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Nair…"
                    className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-email" className="block text-[12.5px] font-semibold text-[#062758]">
                      Email *
                    </label>
                    <input
                      id="reg-email"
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
                    <label htmlFor="reg-phone" className="block text-[12.5px] font-semibold text-[#062758]">
                      Phone (optional)
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXX…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-password" className="block text-[12.5px] font-semibold text-[#062758]">
                      Password *
                    </label>
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-[12.5px] font-semibold text-[#062758]">
                      Confirm *
                    </label>
                    <input
                      id="reg-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-[12.5px] text-[#4C6485]">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD8EA] accent-[#0367D9]"
                  />
                  Show passwords
                </label>

                {error && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                >
                  Create Account
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
