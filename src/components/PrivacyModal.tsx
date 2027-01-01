import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cookie, Lock, ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#011B42]/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            className="overscroll-contain relative z-10 flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#DCE5F2] bg-[#F7F9FC] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#0367D9]" aria-hidden="true" />
                <h2 id="privacy-modal-title" className="text-[19px] font-bold text-[#011B42]">
                  Privacy Policy &amp; Cookie Notice
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close privacy policy"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#52698A] hover:bg-[#E2EBF7] hover:text-[#011B42]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 text-[14px] leading-[1.65] text-[#334A6B]">
              <section>
                <h3 className="flex items-center gap-2 text-[15px] font-bold text-[#011B42]">
                  <Lock className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  1. Information We Collect
                </h3>
                <p className="mt-1.5">
                  When you place an order, save an address, or request a quote, LayerLabs (operated by{' '}
                  <strong>MRS Solutions</strong>) collects only the details needed to fulfill and
                  support your order: name, email address, phone number, and shipping address.
                </p>
              </section>

              <section>
                <h3 className="flex items-center gap-2 text-[15px] font-bold text-[#011B42]">
                  <Cookie className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  2. Cookies &amp; Local Storage
                </h3>
                <p className="mt-1.5">
                  This storefront uses strictly necessary browser storage to preserve your cart,
                  wishlist, and sign-in state. We do not sell personal data or run third-party ad
                  trackers.
                </p>
              </section>

              <section>
                <h3 className="text-[15px] font-bold text-[#011B42]">3. Newsletter Consent</h3>
                <p className="mt-1.5">
                  Subscribing to studio drops requires explicit opt-in consent. You may withdraw
                  consent or request removal of your email anytime by writing to{' '}
                  <a href="mailto:orders@layerlabs.in" className="font-semibold text-[#0367D9] hover:underline">
                    orders@layerlabs.in
                  </a>
                  .
                </p>
              </section>

              <section>
                <h3 className="text-[15px] font-bold text-[#011B42]">4. Security &amp; Payments</h3>
                <p className="mt-1.5">
                  Production payments are processed securely over HTTPS via certified payment
                  partners. Card details are never stored on LayerLabs servers. Production pricing,
                  promo discounts, and order totals are verified server-side prior to charging.
                </p>
              </section>
            </div>

            <div className="shrink-0 border-t border-[#DCE5F2] bg-[#F8FAFD] px-6 py-3.5 text-right">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#062758] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0367D9]"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
