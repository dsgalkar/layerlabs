import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { FAQS } from '../data/catalog';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="border-t border-[#DCE5F2] bg-[#F7F9FC] py-20 lg:py-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-[clamp(1.9rem,3.2vw,2.65rem)] font-bold leading-[1.12] tracking-[-0.03em] text-[#011B42]">
            Frequently Asked Questions
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-[15.5px] text-[#334A6B]">
            Quick answers on custom 3D file uploads, materials, bulk gifting, and dispatch timelines.
          </p>
        </div>

        <div className="mt-10 divide-y divide-[#D5E0EE] overflow-hidden rounded-2xl border border-[#D5E0EE] bg-white shadow-[var(--shadow-card)]">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[#F7FAFE]"
                >
                  <span className="text-[16px] font-bold text-[#011B42]">{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#0367D9] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-5 text-[14.5px] leading-[1.65] text-[#334A6B]">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
