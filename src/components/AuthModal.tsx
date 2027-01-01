import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useStore } from './StoreContext';
import { PhoneInput } from './PhoneInput';
import {
  DEMO_ADMIN_CREDENTIALS,
  DEMO_CUSTOMER_CREDENTIALS,
  formatCountdown,
  OTP_DAILY_LIMIT,
} from '../utils/store';

export function AuthModal() {
  const {
    authOpen,
    authInitialTab,
    closeAuth,
    login,
    register,
    getOtpStatus,
    requestPasswordResetOtp,
    resetPasswordWithOtp,
  } = useStore();

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(authInitialTab);
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot password OTP state
  const [otpSentEmail, setOtpSentEmail] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [demoOtpPreview, setDemoOtpPreview] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (authOpen) {
      setTab(authInitialTab);
      setError('');
      setSuccessMsg('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setOtpInput('');
      setNewPassword('');
      setConfirmNewPassword('');
      setDemoOtpPreview('');
    }
  }, [authOpen, authInitialTab]);

  // Live 1-second ticker for the 30-minute OTP resend cooldown countdown
  useEffect(() => {
    if (!authOpen || tab !== 'forgot') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [authOpen, tab]);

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

  void tick; // drives live countdown recalculation
  const otpStatus = identifier.trim() ? getOtpStatus(identifier) : null;

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    const res = login(identifier, password);
    if (!res.ok) setError(res.error ?? 'Could not sign in.');
    else setError('');
  };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = register({ name, email: identifier, password, phone });
    if (!res.ok) setError(res.error ?? 'Could not create account.');
    else setError('');
  };

  const handleSendOtp = async () => {
    setError('');
    setSuccessMsg('');
    if (!identifier.trim()) {
      setError('Enter your registered email address or admin ID.');
      return;
    }
    setOtpBusy(true);
    const res = await requestPasswordResetOtp(identifier);
    setOtpBusy(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not send OTP.');
      return;
    }
    setOtpSentEmail(res.email ?? identifier.trim());
    setDemoOtpPreview(res.demoOtp ?? '');
    setSuccessMsg(
      res.emailDelivered
        ? `6-digit OTP sent to ${res.email}. Valid for 10 minutes.`
        : `OTP generated for ${res.email}. Valid for 10 minutes (next resend in 30 min).`
    );
  };

  const handleResetPassword = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (otpInput.trim().length !== 6) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = resetPasswordWithOtp(identifier, otpInput, newPassword);
    if (!res.ok) {
      setError(res.error ?? 'Could not reset password.');
      return;
    }
    setPassword('');
    setOtpInput('');
    setNewPassword('');
    setConfirmNewPassword('');
    setDemoOtpPreview('');
    setTab('login');
    setSuccessMsg('Password reset successfully! Sign in with your new password.');
  };

  const fillDemo = (role: 'admin' | 'customer') => {
    setTab('login');
    setError('');
    setSuccessMsg('');
    if (role === 'admin') {
      setIdentifier(DEMO_ADMIN_CREDENTIALS.id);
      setPassword(DEMO_ADMIN_CREDENTIALS.password);
    } else {
      setIdentifier(DEMO_CUSTOMER_CREDENTIALS.email);
      setPassword(DEMO_CUSTOMER_CREDENTIALS.password);
    }
  };

  return (
    <AnimatePresence>
      {authOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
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
            className="overscroll-contain relative z-10 max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-3xl bg-white p-5 shadow-[0_32px_80px_-20px_rgba(1,27,66,0.45)] sm:p-7"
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
                {tab === 'forgot' ? (
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Lock className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <h2 id="auth-modal-title" className="mt-3 text-[23px] font-bold text-[#011B42]">
                {tab === 'login'
                  ? 'Sign in to LayerLabs'
                  : tab === 'register'
                  ? 'Create customer account'
                  : 'Reset password via OTP'}
              </h2>
              <p className="mt-1 text-[13.5px] text-[#4C6485]">
                {tab === 'login'
                  ? 'Session stays signed in until you explicitly log out.'
                  : tab === 'register'
                  ? 'Save favorites, recent addresses, and track custom orders.'
                  : 'Receive a 6-digit OTP by email (max 3/day, 30 min apart).'}
              </p>
            </div>

            {/* Mode Switcher */}
            {tab !== 'forgot' ? (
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
                        setSuccessMsg('');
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
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0367D9] hover:text-[#011B42]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Sign In
              </button>
            )}

            {/* Demo Quick-Fill Credentials (development only) */}
            {tab === 'login' && import.meta.env.DEV && (
              <div className="mt-4 rounded-2xl border border-[#C6D8EF] bg-[#F2F7FE] p-3.5">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#062758]">
                  <Info className="h-3.5 w-3.5 text-[#0367D9]" aria-hidden="true" />
                  Default Access (change password anytime in Panel/Profile)
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('admin')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#B8CEE9] bg-white px-2.5 py-2 text-[12px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0367D9]" aria-hidden="true" />
                    Admin Login
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('customer')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#B8CEE9] bg-white px-2.5 py-2 text-[12px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                  >
                    <User className="h-3.5 w-3.5 text-[#0D7A5F]" aria-hidden="true" />
                    Customer Demo
                  </button>
                </div>
                <p className="font-mono-spec mt-2 text-[11px] leading-relaxed text-[#4C6485]">
                  Admin ID: {DEMO_ADMIN_CREDENTIALS.id} / Pass: {DEMO_ADMIN_CREDENTIALS.password}
                  <br />
                  Customer: {DEMO_CUSTOMER_CREDENTIALS.email} / {DEMO_CUSTOMER_CREDENTIALS.password}
                </p>
              </div>
            )}

            {successMsg && (
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#0D7A5F]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{successMsg}</span>
              </p>
            )}

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="mt-5 space-y-3.5" noValidate>
                <div>
                  <label htmlFor="auth-id" className="block text-[12.5px] font-semibold text-[#062758]">
                    Email Address or Admin ID
                  </label>
                  <input
                    id="auth-id"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="name@email.com or admin123"
                    className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="auth-password" className="block text-[12.5px] font-semibold text-[#062758]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot');
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="text-[12px] font-semibold text-[#0367D9] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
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
            ) : tab === 'register' ? (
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
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@email.com…"
                      className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-[12.5px] font-semibold text-[#062758]">
                      Phone (optional)
                    </label>
                    <PhoneInput
                      id="reg-phone"
                      value={phone}
                      onChange={setPhone}
                      placeholder="9876543210"
                      className="mt-1"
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
                      placeholder="Min 8 chars…"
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
            ) : (
              /* Forgot Password — Email OTP (3/day, 30-min interval) */
              <div className="mt-4 space-y-4">
                <div>
                  <label htmlFor="fp-id" className="block text-[12.5px] font-semibold text-[#062758]">
                    Registered Email Address or Admin ID
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="fp-id"
                      type="text"
                      spellCheck={false}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="you@email.com or admin123"
                      className="min-w-0 flex-1 rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:outline-none"
                    />
                    <button
                      type="button"
                      disabled={
                        otpBusy ||
                        (otpStatus !== null && !otpStatus.allowed)
                      }
                      onClick={() => void handleSendOtp()}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#062758] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0367D9] disabled:cursor-not-allowed disabled:bg-[#9FB2CC]"
                    >
                      {otpBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {otpStatus && otpStatus.sentCount > 0 ? 'Resend' : 'Send OTP'}
                      </span>
                    </button>
                  </div>

                  {/* Rate limit status & 30-min countdown */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#52698A]">
                    <span>
                      Daily limit:{' '}
                      <strong className="font-mono-spec text-[#011B42]">
                        {otpStatus ? `${otpStatus.sentCount}/${OTP_DAILY_LIMIT}` : `0/${OTP_DAILY_LIMIT}`}
                      </strong>{' '}
                      used today
                    </span>
                    {otpStatus?.reason === 'cooldown' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Next OTP in{' '}
                        <span className="font-mono-spec">{formatCountdown(otpStatus.waitMs)}</span>
                      </span>
                    )}
                    {otpStatus?.reason === 'daily_limit' && (
                      <span className="font-semibold text-[#B91C1C]">
                        Limit reached — try tomorrow
                      </span>
                    )}
                  </div>
                </div>

                {demoOtpPreview && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900">
                    <strong>Local Preview Mode</strong> (Resend email API not configured yet) — OTP for{' '}
                    <span className="font-medium">{otpSentEmail}</span>:{' '}
                    <span className="font-mono-spec ml-1 rounded bg-white px-2 py-0.5 text-[14px] font-bold tracking-widest text-[#011B42]">
                      {demoOtpPreview}
                    </span>
                  </div>
                )}

                <form onSubmit={handleResetPassword} className="space-y-3 border-t border-[#E6EEF8] pt-4" noValidate>
                  <div>
                    <label htmlFor="fp-otp" className="block text-[12.5px] font-semibold text-[#062758]">
                      6-Digit Email OTP *
                    </label>
                    <input
                      id="fp-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[16px] tracking-[0.3em] focus-visible:border-[#0367D9] focus-visible:bg-white focus-visible:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="fp-new" className="block text-[12.5px] font-semibold text-[#062758]">
                        New Password *
                      </label>
                      <input
                        id="fp-new"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 8 chars…"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="fp-confirm" className="block text-[12.5px] font-semibold text-[#062758]">
                        Confirm Password *
                      </label>
                      <input
                        id="fp-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repeat password…"
                        className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14px]"
                      />
                    </div>
                  </div>

                  {error && (
                    <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                  >
                    Verify OTP &amp; Reset Password
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
