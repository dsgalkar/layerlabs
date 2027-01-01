import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Building2, Check, Copy, FileCheck2, ShieldCheck } from 'lucide-react';

// Replace with your live Udyam number before deployment — Copy button appears automatically once set.
const MSME_NUMBER = 'Available on request';
const HAS_MSME_NUMBER = /^UDYAM-/i.test(MSME_NUMBER) && !MSME_NUMBER.includes('XX');

export function AboutSection() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(MSME_NUMBER);
      } else {
        const ta = document.createElement('textarea');
        ta.value = MSME_NUMBER;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="about" className="bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Two-Column Brand + Facility Story */}
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Copy & Both Brand Logos */}
          <div className="lg:col-span-6">
            <h2 className="text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#011B42]">
              Designed by LayerLabs. Manufactured by MRS Solutions.
            </h2>

            <p className="mt-4 text-[16px] leading-[1.65] text-[#334A6B]">
              LayerLabs is our direct-to-consumer studio crafting sculptural home lighting,
              water-sealed planters, desk organizers, and personalized gifts through additive
              manufacturing. Every single piece is engineered, sliced, quality-tested, and shipped
              by our manufacturing entity, <strong className="text-[#011B42]">MRS Solutions</strong>.
            </p>

            {/* Dual Brand Identity Lockup — showcasing both uploaded logos */}
            <div className="mt-7 grid grid-cols-2 gap-4 rounded-2xl border border-[#D5E0EE] bg-[#F7F9FC] p-4 sm:p-5">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2EBF6] bg-white p-4">
                <img
                  src="/logos/layerlabs-trimmed.png"
                  alt="LayerLabs brand logo"
                  width={220}
                  height={74}
                  className="logo-blend h-12 w-auto object-contain sm:h-14"
                />
                <span className="mt-2.5 text-[11.5px] font-semibold text-[#52698A]">
                  Consumer Brand
                </span>
              </div>
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2EBF6] bg-white p-4">
                <img
                  src="/logos/mrs-solutions-trimmed.png"
                  alt="MRS Solutions manufacturer logo"
                  width={200}
                  height={101}
                  className="logo-blend h-12 w-auto object-contain sm:h-14"
                />
                <span className="mt-2.5 text-[11.5px] font-semibold text-[#52698A]">
                  Manufacturer
                </span>
              </div>
            </div>

            {/* MSME Udyam Registration Card Slot */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4 }}
              className="mt-6 rounded-2xl border border-[#B8CEE9] bg-gradient-to-br from-[#F2F7FE] to-[#E9F1FC] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#062758] text-white">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-[15.5px] font-bold text-[#011B42]">
                      MSME Udyam Registration
                    </h3>
                    <p className="mt-0.5 text-[13px] text-[#334A6B]">
                      MSME Certified Manufacturing Unit — <strong>MRS Solutions</strong>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11.5px] font-semibold text-[#0D7A5F] shadow-sm">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  MSME Certified
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C6D8EF] bg-white px-4 py-3">
                <div>
                  <span className="block text-[12px] font-medium text-[#52698A]">
                    Udyam Registration Number
                  </span>
                  <span
                    className="font-mono-spec mt-0.5 block text-[17px] font-bold tracking-wide text-[#011B42] sm:text-[18px]"
                    translate="no"
                  >
                    {MSME_NUMBER}
                  </span>
                </div>
                {HAS_MSME_NUMBER && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 text-[12.5px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0D7A5F]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Number
                      </>
                    )}
                  </button>
                )}
              </div>
              <p className="mt-2.5 text-[12px] text-[#4C6485]">
                Official MSME Udyam registration certificate available on request for B2B and bulk corporate orders.
              </p>
            </motion.div>
          </div>

          {/* Right Manufacturing Facility Photography */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-[#D5E0EE] bg-[#EEF3FA] shadow-[var(--shadow-card)]">
              <img
                src="/images/about-printer-farm.webp"
                alt="MRS Solutions modern glass-enclosed CoreXY 3D printing studio manufacturing LayerLabs articles"
                width={1200}
                height={675}
                loading="lazy"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                <Award className="mt-0.5 h-5 w-5 shrink-0 text-[#0367D9]" aria-hidden="true" />
                <div>
                  <p className="text-[14.5px] font-bold text-[#011B42]">Quality Inspected</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-[#4C6485]">
                    Dimensional tolerances checked before every shipment leaves MRS Solutions.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0367D9]" aria-hidden="true" />
                <div>
                  <p className="text-[14.5px] font-bold text-[#011B42]">
                    Bulk &amp; Custom Orders
                  </p>
                  <p className="mt-0.5 text-[13px] leading-snug text-[#4C6485]">
                    Custom branding, bulk corporate gifting, and detailed order receipts on every purchase.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
