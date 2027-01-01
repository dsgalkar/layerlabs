import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin } from 'lucide-react';
import { EMAIL_REGEX } from '../utils/pricing';
import type { CategoryId } from './data/catalog';
import { PrivacyModal } from './PrivacyModal';

interface FooterProps {
  onSelectCategory?: (category: CategoryId) => void;
}

export function Footer({ onSelectCategory }: FooterProps) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [newsletterError, setNewsletterError] = useState('');

  // Clear invalid draft & error when the user navigates via hash or history
  useEffect(() => {
    const resetNewsletter = () => {
      setNewsletterError('');
      setEmail('');
      setConsent(false);
    };
    window.addEventListener('hashchange', resetNewsletter);
    window.addEventListener('popstate', resetNewsletter);
    return () => {
      window.removeEventListener('hashchange', resetNewsletter);
      window.removeEventListener('popstate', resetNewsletter);
    };
  }, []);

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_REGEX.test(email.trim())) {
      setNewsletterError('Please enter a valid email address.');
      return;
    }
    if (!consent) {
      setNewsletterError('Please confirm your consent to receive studio updates.');
      return;
    }
    setNewsletterError('');
    setSubscribed(true);
    setEmail('');
    setConsent(false);
  };

  return (
    <footer className="bg-[#031533] text-sky-100">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand + Manufacturer Lockup */}
          <div className="lg:col-span-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm">
                <img
                  src="/logos/layerlabs-trimmed.png"
                  alt="LayerLabs logo"
                  width={150}
                  height={50}
                  className="h-9 w-auto object-contain"
                />
              </div>
              <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm">
                <img
                  src="/logos/mrs-solutions-trimmed.png"
                  alt="MRS Solutions logo"
                  width={110}
                  height={56}
                  className="h-9 w-auto object-contain"
                />
              </div>
            </div>

            <p className="mt-5 max-w-sm text-[14px] leading-[1.65] text-sky-200/80">
              Precision 3D printed home decor, lighting, desk organizers, and custom CAD/STL
              manufacturing engineered in India by <strong className="text-white">MRS Solutions</strong>.
            </p>

            <div className="mt-4 space-y-1.5 text-[13px] text-sky-200/80">
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#4BA3FF]" aria-hidden="true" />
                <a href="mailto:orders@layerlabs.in" className="hover:text-white">
                  orders@layerlabs.in
                </a>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#4BA3FF]" aria-hidden="true" />
                <span>Manufactured by MRS Solutions, India</span>
              </p>
            </div>
          </div>

          {/* Links — generous column width & gap so items never touch */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 sm:gap-x-10 lg:col-span-6 lg:px-4">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-white">Shop</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-sky-200/80">
                {[
                  { label: 'All Articles', cat: 'all' as CategoryId },
                  { label: 'Ambient Lamps', cat: 'lighting' as CategoryId },
                  { label: 'Planters & Vases', cat: 'planters' as CategoryId },
                  { label: 'Desk Organizers', cat: 'desk' as CategoryId },
                  { label: 'Home Decor', cat: 'decor' as CategoryId },
                  { label: 'Custom Gifts', cat: 'gifts' as CategoryId },
                ].map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.cat === 'all' ? '#shop' : `/?category=${link.cat}#shop`}
                      onClick={() => onSelectCategory?.(link.cat)}
                      className="inline-block leading-snug hover:text-white"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-white">Services</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-sky-200/80">
                <li><a href="#custom-studio" className="inline-block leading-snug hover:text-white">Upload STL File</a></li>
                <li><a href="#custom-studio" className="inline-block leading-snug hover:text-white">Custom CAD Brief</a></li>
                <li><a href="#materials" className="inline-block leading-snug hover:text-white">Material Guide</a></li>
                <li><a href="#process" className="inline-block leading-snug hover:text-white">Bulk Corporate Gifts</a></li>
              </ul>
            </div>

            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-white">Company</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-sky-200/80">
                <li><a href="#about" className="inline-block leading-snug hover:text-white">About LayerLabs</a></li>
                <li><a href="#about" className="inline-block leading-snug hover:text-white">MRS Solutions</a></li>
                <li><a href="#about" className="inline-block leading-snug hover:text-white">MSME Udyam Info</a></li>
                <li><a href="#faq" className="inline-block leading-snug hover:text-white">FAQs &amp; Shipping</a></li>
              </ul>
            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3">
            <h3 className="text-[15px] font-bold text-white">New drops &amp; studio releases</h3>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-sky-200/80">
              Hear first when limited silk filaments, lamp designs, and festive gifting editions
              leave our printers.
            </p>
            {subscribed ? (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-[#0A295C] px-4 py-3 text-[13px] font-medium text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Request saved. Double opt-in confirmation will be sent by email once email delivery is active.</span>
              </p>
            ) : (
              <div>
                <form onSubmit={handleSubscribe} className="mt-4 space-y-2.5" noValidate>
                  <div className="flex gap-2">
                    <label htmlFor="footer-email" className="sr-only">
                      Email address for updates
                    </label>
                    <input
                      id="footer-email"
                      type="email"
                      spellCheck={false}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (newsletterError) setNewsletterError('');
                      }}
                      placeholder="Enter your email…"
                      className="min-w-0 flex-1 rounded-full border border-sky-300/25 bg-[#08204A] px-4 py-2.5 text-[14px] text-white placeholder:text-sky-200/55 focus-visible:border-[#4BA3FF] focus-visible:ring-2 focus-visible:ring-[#4BA3FF]/30 focus-visible:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Subscribe to LayerLabs updates"
                      className="inline-flex h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[#0367D9] px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#197BF0]"
                    >
                      <span>Join</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <label className="flex items-start gap-2 px-1 text-[11.5px] leading-snug text-sky-200/75">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => {
                        setConsent(e.target.checked);
                        if (newsletterError) setNewsletterError('');
                      }}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#2589FF]"
                    />
                    <span>
                      I agree to receive LayerLabs studio updates (unsubscribe anytime). See our{' '}
                      <button
                        type="button"
                        onClick={() => setPrivacyOpen(true)}
                        className="font-semibold text-sky-100 underline underline-offset-2 hover:text-white"
                      >
                        Privacy Policy
                      </button>
                      .
                    </span>
                  </label>
                </form>
                {newsletterError && (
                  <p role="alert" className="mt-2 px-2 text-[12.5px] font-medium text-rose-300">
                    {newsletterError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Copyright, Privacy & MSME Attribution */}
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-sky-300/15 pt-6 text-[12.5px] text-sky-200/70 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p>{`© ${new Date().getFullYear()} LayerLabs. All rights reserved.`}</p>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="underline underline-offset-2 hover:text-white"
            >
              Privacy Policy &amp; Cookies
            </button>
          </div>
          <p>
            Manufactured by <strong className="text-sky-100">MRS Solutions</strong> — Innovate, Build, Grow
          </p>
        </div>
      </div>
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </footer>
  );
}
