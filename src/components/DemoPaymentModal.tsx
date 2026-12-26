import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatINR } from '../data/catalog';
import {
  formatCardNumber,
  formatExpiryInput,
  generatePaymentRef,
  isValidUpiId,
  validateDemoCard,
  type PaymentMethod,
} from '../utils/store';

interface DemoPaymentModalProps {
  open: boolean;
  amount: number;
  initialMethod: Exclude<PaymentMethod, 'cod'>;
  customerName: string;
  customerEmail: string;
  itemCount: number;
  onCancel: () => void;
  onSuccess: (result: { method: Exclude<PaymentMethod, 'cod'>; paymentRef: string }) => void;
}

const DEMO_BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra', 'Yes Bank'];

/**
 * Deterministic SVG QR-like matrix for demo visual display (no external requests).
 */
function DemoQrGraphic({ seed }: { seed: number }) {
  const size = 21;
  const cells = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    const inFinder = (x: number, y: number) =>
      (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
    const finderFilled = (lx: number, ly: number) =>
      lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);

    let s = (Math.round(seed) * 2654435761) >>> 0;
    const rand = () => {
      s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1) >>> 0;
      return (s & 1) === 1;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (inFinder(x, y)) {
          const lx = x >= size - 7 ? x - (size - 7) : x;
          const ly = y >= size - 7 ? y - (size - 7) : y;
          if (finderFilled(lx, ly)) out.push({ x, y });
        } else if (x === 7 || y === 7) {
          // Quiet separator ring
        } else if (rand()) {
          out.push({ x, y });
        }
      }
    }
    return out;
  }, [seed]);

  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="h-32 w-32 rounded-xl border border-[#DCE5F2] bg-white p-1.5"
      role="img"
      aria-label="Simulated UPI QR code for demo payment"
    >
      {cells.map((c) => (
        <rect
          key={`${c.x}-${c.y}`}
          x={c.x + 1}
          y={c.y + 1}
          width={0.92}
          height={0.92}
          rx={0.14}
          fill="#011B42"
        />
      ))}
    </svg>
  );
}

export function DemoPaymentModal({
  open,
  amount,
  initialMethod,
  customerName,
  customerEmail,
  itemCount,
  onCancel,
  onSuccess,
}: DemoPaymentModalProps) {
  const [method, setMethod] = useState<Exclude<PaymentMethod, 'cod'>>(initialMethod);
  const [upiMode, setUpiMode] = useState<'qr' | 'id'>('qr');
  const [upiId, setUpiId] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [cardHolder, setCardHolder] = useState(customerName);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const [selectedBank, setSelectedBank] = useState(DEMO_BANKS[0]);
  const [simulateOutcome, setSimulateOutcome] = useState<'success' | 'decline'>('success');

  const [phase, setPhase] = useState<'form' | 'processing' | 'declined' | 'done'>('form');
  const [stepLabel, setStepLabel] = useState('Connecting to demo bank…');
  const [error, setError] = useState('');
  const timerRef = useRef<number[]>([]);

  useEffect(() => {
    if (open) {
      setMethod(initialMethod);
      setCardHolder(customerName);
      setPhase('form');
      setError('');
      setSimulateOutcome('success');
    }
    return () => {
      timerRef.current.forEach((id) => window.clearTimeout(id));
      timerRef.current = [];
    };
  }, [open, initialMethod, customerName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'processing') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, onCancel]);

  const fillTestCard = (type: 'visa' | 'rupay') => {
    setError('');
    setCardHolder(customerName || 'Aarav Sharma');
    setCardNumber(type === 'visa' ? '4242 4242 4242 4242' : '6070 9400 0000 0009');
    setCardExpiry('12/29');
    setCardCvv('424');
  };

  const copyUpi = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText('layerlabs.demo@upi');
      }
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      setCopiedUpi(false);
    }
  };

  const handlePay = () => {
    setError('');
    if (method === 'upi' && upiMode === 'id' && !isValidUpiId(upiId)) {
      setError('Enter a valid UPI ID (for example, name@okhdfcbank).');
      return;
    }
    if (method === 'card') {
      const check = validateDemoCard({
        holder: cardHolder,
        number: cardNumber,
        expiry: cardExpiry,
        cvv: cardCvv,
      });
      if (!check.ok) {
        setError(check.error ?? 'Check your test card details.');
        return;
      }
    }

    setPhase('processing');
    setStepLabel(
      method === 'upi'
        ? 'Waiting for demo UPI approval…'
        : method === 'card'
        ? 'Verifying 3DS demo token…'
        : `Authorizing via ${selectedBank} sandbox…`
    );

    const t1 = window.setTimeout(() => {
      setStepLabel('Confirming transaction with LayerLabs…');
    }, 850);

    const t2 = window.setTimeout(() => {
      if (simulateOutcome === 'decline') {
        setPhase('declined');
        return;
      }
      setPhase('done');
      const ref = generatePaymentRef(method);
      const t3 = window.setTimeout(() => {
        onSuccess({ method, paymentRef: ref });
      }, 650);
      timerRef.current.push(t3);
    }, 1750);

    timerRef.current.push(t1, t2);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-pay-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (phase !== 'processing') onCancel();
            }}
            className="absolute inset-0 bg-[#011B42]/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            className="overscroll-contain relative z-10 max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-3xl bg-white shadow-[0_32px_90px_-20px_rgba(1,27,66,0.55)]"
          >
            {/* Gateway Header */}
            <div className="bg-[#031533] px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5">
                    <img
                      src="/logos/layerlabs-mark.png"
                      alt="LayerLabs"
                      width={32}
                      height={32}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 id="demo-pay-title" className="text-[16px] font-bold text-white">
                      LayerLabs Pay
                    </h2>
                    <p className="text-[12px] text-sky-200/80">
                      MRS Solutions • {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-spec text-[19px] font-bold text-white">
                    {formatINR(amount)}
                  </span>
                  {phase !== 'processing' && (
                    <button
                      type="button"
                      onClick={onCancel}
                      aria-label="Cancel demo payment"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-sky-200 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-400/18 px-3 py-2 text-[11.5px] font-semibold text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                DEMO PAYMENT GATEWAY — No real money is charged.
              </div>
            </div>

            {/* Body */}
            <div className="p-5">
              {phase === 'processing' ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Loader2 className="h-11 w-11 animate-spin text-[#0367D9]" aria-hidden="true" />
                  <p className="mt-5 text-[18px] font-bold text-[#011B42]">Processing Demo Payment</p>
                  <p className="mt-1.5 text-[13.5px] text-[#4C6485]">{stepLabel}</p>
                  <p className="font-mono-spec mt-4 rounded-full bg-[#EEF3FA] px-4 py-1 text-[12.5px] font-semibold text-[#062758]">
                    {formatINR(amount)}
                  </p>
                </div>
              ) : phase === 'done' ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7A5F]/14 text-[#0D7A5F]">
                    <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-[20px] font-bold text-[#011B42]">Demo Payment Approved</p>
                  <p className="mt-1 text-[13.5px] text-[#4C6485]">Creating your LayerLabs order…</p>
                </div>
              ) : phase === 'declined' ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-[#B91C1C]">
                    <AlertTriangle className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-[20px] font-bold text-[#011B42]">Demo Payment Declined</h3>
                  <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-[#4C6485]">
                    Simulated bank decline triggered. Your cart items are still saved—switch to
                    “Simulate Success” and retry.
                  </p>
                  <div className="mt-6 flex w-full gap-2">
                    <button
                      type="button"
                      onClick={onCancel}
                      className="min-h-[44px] flex-1 rounded-full border border-[#CBD8EA] px-4 text-[13.5px] font-semibold text-[#062758] hover:border-[#0367D9]"
                    >
                      Back to Checkout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSimulateOutcome('success');
                        setPhase('form');
                      }}
                      className="min-h-[44px] flex-1 rounded-full bg-[#0367D9] px-4 text-[13.5px] font-semibold text-white hover:bg-[#0252B0]"
                    >
                      Retry Payment
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Method Tabs */}
                  <div
                    role="tablist"
                    aria-label="Payment method"
                    className="grid grid-cols-3 gap-2"
                  >
                    {[
                      { id: 'upi' as const, label: 'UPI / QR', icon: QrCode },
                      { id: 'card' as const, label: 'Card', icon: CreditCard },
                      { id: 'netbanking' as const, label: 'NetBanking', icon: Building2 },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = method === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setMethod(opt.id);
                            setError('');
                          }}
                          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-[12px] font-semibold transition-colors ${
                            active
                              ? 'border-[#0367D9] bg-[#EDF5FF] text-[#0367D9]'
                              : 'border-[#DCE5F2] bg-white text-[#334A6B] hover:border-[#B4C6DF]'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Method Body */}
                  <div className="mt-4 min-h-[190px]">
                    {method === 'upi' && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 rounded-full bg-[#EEF3FA] p-1">
                          <button
                            type="button"
                            onClick={() => setUpiMode('qr')}
                            className={`min-h-[34px] rounded-full text-[12.5px] font-semibold ${
                              upiMode === 'qr' ? 'bg-white text-[#011B42] shadow-sm' : 'text-[#52698A]'
                            }`}
                          >
                            Scan Demo QR
                          </button>
                          <button
                            type="button"
                            onClick={() => setUpiMode('id')}
                            className={`min-h-[34px] rounded-full text-[12.5px] font-semibold ${
                              upiMode === 'id' ? 'bg-white text-[#011B42] shadow-sm' : 'text-[#52698A]'
                            }`}
                          >
                            Enter UPI ID
                          </button>
                        </div>

                        {upiMode === 'qr' ? (
                          <div className="flex flex-col items-center rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4 text-center">
                            <DemoQrGraphic seed={amount + itemCount} />
                            <div className="mt-3 flex items-center gap-2">
                              <span className="font-mono-spec text-[13px] font-semibold text-[#011B42]">
                                layerlabs.demo@upi
                              </span>
                              <button
                                type="button"
                                onClick={copyUpi}
                                aria-label="Copy demo UPI ID"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#CBD8EA] bg-white text-[#062758] hover:text-[#0367D9]"
                              >
                                {copiedUpi ? (
                                  <Check className="h-3.5 w-3.5 text-[#0D7A5F]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <p className="mt-1 text-[11.5px] text-[#52698A]">
                              Simulated QR — click Pay below to complete instantly.
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                            <label htmlFor="dp-upi" className="block text-[12.5px] font-semibold text-[#062758]">
                              Your UPI ID
                            </label>
                            <input
                              id="dp-upi"
                              type="text"
                              spellCheck={false}
                              value={upiId}
                              onChange={(e) => {
                                setUpiId(e.target.value);
                                if (error) setError('');
                              }}
                              placeholder="name@okhdfcbank"
                              className="font-mono-spec mt-1.5 w-full rounded-xl border border-[#CBD8EA] bg-white px-3.5 py-2.5 text-[14px] focus-visible:border-[#0367D9] focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setUpiId('demo.customer@okaxis')}
                              className="mt-2 text-[12px] font-semibold text-[#0367D9] underline underline-offset-2"
                            >
                              Fill demo UPI ID
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {method === 'card' && (
                      <div className="space-y-3 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#52698A]">Quick Fill</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => fillTestCard('visa')}
                              className="rounded-full border border-[#B8CEE9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0367D9] hover:bg-[#EDF5FF]"
                            >
                              Test Visa
                            </button>
                            <button
                              type="button"
                              onClick={() => fillTestCard('rupay')}
                              className="rounded-full border border-[#B8CEE9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#062758] hover:bg-[#EEF3FA]"
                            >
                              Test RuPay
                            </button>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="dp-holder" className="block text-[12px] font-semibold text-[#062758]">
                            Cardholder Name
                          </label>
                          <input
                            id="dp-holder"
                            type="text"
                            value={cardHolder}
                            onChange={(e) => setCardHolder(e.target.value)}
                            placeholder="Name on card"
                            className="mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                          />
                        </div>
                        <div>
                          <label htmlFor="dp-number" className="block text-[12px] font-semibold text-[#062758]">
                            Card Number
                          </label>
                          <input
                            id="dp-number"
                            type="text"
                            inputMode="numeric"
                            maxLength={19}
                            value={cardNumber}
                            onChange={(e) => {
                              setCardNumber(formatCardNumber(e.target.value));
                              if (error) setError('');
                            }}
                            placeholder="4242 4242 4242 4242"
                            className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[14px]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="dp-exp" className="block text-[12px] font-semibold text-[#062758]">
                              Expiry (MM/YY)
                            </label>
                            <input
                              id="dp-exp"
                              type="text"
                              inputMode="numeric"
                              maxLength={5}
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                              placeholder="12/29"
                              className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                            />
                          </div>
                          <div>
                            <label htmlFor="dp-cvv" className="block text-[12px] font-semibold text-[#062758]">
                              CVV
                            </label>
                            <input
                              id="dp-cvv"
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              value={cardCvv}
                              onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                              placeholder="424"
                              className="font-mono-spec mt-1 w-full rounded-xl border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {method === 'netbanking' && (
                      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-3.5">
                        {DEMO_BANKS.map((bank) => {
                          const active = selectedBank === bank;
                          return (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setSelectedBank(bank)}
                              className={`flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-center text-[12.5px] font-semibold transition-colors ${
                                active
                                  ? 'border-[#0367D9] bg-[#EDF5FF] text-[#0367D9]'
                                  : 'border-[#DCE5F2] bg-white text-[#334A6B] hover:border-[#B4C6DF]'
                              }`}
                            >
                              {bank}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Test Outcome Simulator */}
                  <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-[#DCE5F2] bg-[#F8FAFD] px-3 py-2">
                    <span className="text-[12px] font-semibold text-[#52698A]">Test outcome:</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSimulateOutcome('success')}
                        className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                          simulateOutcome === 'success'
                            ? 'bg-[#0D7A5F] text-white'
                            : 'bg-white text-[#4C6485] border border-[#DCE5F2]'
                        }`}
                      >
                        Success
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimulateOutcome('decline')}
                        className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                          simulateOutcome === 'decline'
                            ? 'bg-[#B91C1C] text-white'
                            : 'bg-white text-[#4C6485] border border-[#DCE5F2]'
                        }`}
                      >
                        Decline
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                      {error}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handlePay}
                    className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white transition-colors hover:bg-[#0252B0]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Pay {formatINR(amount)} (Demo)
                  </button>

                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-[#52698A]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0D7A5F]" aria-hidden="true" />
                    Receipt sent to <span className="truncate font-medium text-[#062758]">{customerEmail}</span>
                  </p>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
