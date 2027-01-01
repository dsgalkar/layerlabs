import { useState, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Box, ShieldCheck, Sparkles, Truck, Upload } from 'lucide-react';

export function Hero() {
  const [paused, setPaused] = useState(false);

  // Subtle pointer-reactive parallax on the hero showcase image
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 24 });
  const imgX = useTransform(smoothX, [-0.5, 0.5], [10, -10]);
  const imgY = useTransform(smoothY, [-0.5, 0.5], [8, -8]);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <section
      id="top"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative overflow-hidden border-b border-[#DCE5F2] bg-[#E8EEF6]"
    >
      {/* Background Studio Showcase Image */}
      <motion.div
        style={{ x: imgX, y: imgY, scale: 1.03 }}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <img
          src="/images/hero-showcase.webp"
          alt=""
          width={1600}
          height={900}
          fetchPriority="high"
          className="h-full w-full object-cover object-[72%_center] opacity-95 lg:object-center"
        />
        {/* Crisp light gradient scrim protecting text contrast on mobile and desktop */}
        <div className="absolute inset-0 bg-[#F4F7FC]/84 lg:bg-transparent lg:bg-gradient-to-r lg:from-[#F4F7FC]/95 lg:via-[#F4F7FC]/62 lg:to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#F7F9FC] to-transparent" />
      </motion.div>

      <div className="relative mx-auto grid min-h-[500px] max-w-7xl items-center gap-8 px-4 py-12 sm:min-h-[580px] sm:gap-10 sm:px-6 sm:py-16 lg:min-h-[660px] lg:grid-cols-12 lg:px-8 lg:py-20">
        {/* Left Copy Column — starts immediately visible for crisp LCP */}
        <motion.div
          initial={{ y: 12 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7"
        >
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#C6D6EC] bg-white/90 px-3.5 py-1.5 text-[13px] font-medium text-[#062758] shadow-sm backdrop-blur-sm">
            <img
              src="/logos/layerlabs-mark.png"
              alt=""
              width={18}
              height={18}
              className="h-[18px] w-[18px] object-contain"
              aria-hidden="true"
            />
            <span>Design, Print, Innovate — by MRS Solutions</span>
          </div>

          <h1 className="max-w-xl text-[clamp(2rem,5.2vw,4.35rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[#011B42]">
            Sculptural 3D printed articles built to order.
          </h1>

          <p className="mt-4 max-w-lg text-[15.5px] leading-[1.6] text-[#283F60] sm:mt-5 sm:text-[18px]">
            Shop architectural lamps, water-sealed planters, and modular desk gear—or upload your
            own STL file for instant INR pricing manufactured at 0.12&nbsp;mm precision.
          </p>

          {/* Primary Actions */}
          <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <a
              href="#shop"
              className="group inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full bg-[#062758] px-7 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(1,27,66,0.55)] transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-[#0367D9] sm:min-h-[50px] sm:w-auto"
            >
              <span>Shop Articles</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </a>

            <a
              href="#custom-studio"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full border border-[#B4C6DF] bg-white/95 px-6 text-[15px] font-semibold text-[#062758] shadow-sm transition-[border-color,color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#0367D9] hover:text-[#0367D9] sm:min-h-[50px] sm:w-auto"
            >
              <Upload className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
              <span>Order Custom Print</span>
            </a>
          </div>

          {/* Grounded Hard Facts */}
          <dl className="mt-8 grid max-w-xl grid-cols-3 gap-2.5 border-t border-[#CBD8EA]/90 pt-5 sm:mt-10 sm:gap-4 sm:pt-6">
            <div>
              <dt className="text-[11.5px] font-medium text-[#4C6485] sm:text-[12.5px]">Layer Accuracy</dt>
              <dd className="font-mono-spec mt-0.5 text-[15px] font-bold text-[#011B42] sm:text-[18px] lg:text-[20px]">
                0.12 mm
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-[#4C6485] sm:text-[12.5px]">Dispatch Time</dt>
              <dd className="font-mono-spec mt-0.5 text-[15px] font-bold text-[#011B42] sm:text-[18px] lg:text-[20px]">
                48–72 hrs
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-[#4C6485] sm:text-[12.5px]">Starting From</dt>
              <dd className="font-mono-spec mt-0.5 text-[15px] font-bold text-[#011B42] sm:text-[18px] lg:text-[20px]">
                ₹699
              </dd>
            </div>
          </dl>
        </motion.div>

        {/* Right Floating Precision Status Card (desktop balanced focal overlay) */}
        <div className="hidden lg:col-span-5 lg:flex lg:justify-end lg:self-end">
          <motion.div
            initial={{ y: 14 }}
            animate={{ y: 0 }}
            transition={{ delay: 0.12, duration: 0.45 }}
            className="w-[292px] rounded-2xl border border-[#CBD8EA] bg-white/92 p-4 shadow-[0_20px_44px_-18px_rgba(1,27,66,0.28)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between border-b border-[#E3EBF5] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#0D7A5F]" aria-hidden="true" />
                <span className="text-[12.5px] font-semibold text-[#011B42]">
                  Live Print Chamber
                </span>
              </div>
              <span className="font-mono-spec text-[11px] font-semibold text-[#0367D9]">
                CoreXY #04
              </span>
            </div>

            {/* Animated SVG Printhead & Layer Extrusion Graphic */}
            <div className="blueprint-grid mt-3 rounded-xl border border-[#D8E3F2] bg-[#F4F8FD] p-3">
              <svg
                viewBox="0 0 240 68"
                className="h-16 w-full"
                role="img"
                aria-label="Animated 3D printer nozzle depositing precision blue filament layers"
              >
                {/* Gantry Rail */}
                <line x1="8" y1="12" x2="232" y2="12" stroke="#062758" strokeWidth="3" strokeLinecap="round" />
                {/* Animated Printhead */}
                <motion.g
                  animate={{ x: [22, 174, 62, 196, 22] }}
                  transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <rect x="0" y="5" width="28" height="16" rx="3" fill="#062758" />
                  <polygon points="8,21 20,21 15,31 13,31" fill="#0367D9" />
                  <circle cx="14" cy="33" r="3" fill="#2589FF" className="nozzle-pulse" />
                </motion.g>
                {/* Build Plate */}
                <rect x="16" y="58" width="208" height="6" rx="2" fill="#011B42" />
                {/* Stacked Extruded Layers */}
                <rect x="38" y="51" width="164" height="5" rx="2" fill="#062758" />
                <rect x="44" y="45" width="152" height="5" rx="2" fill="#0A3B80" />
                <rect x="52" y="39" width="136" height="5" rx="2" fill="#0367D9" />
                <motion.rect
                  x="60"
                  y="33"
                  height="5"
                  rx="2"
                  fill="#2589FF"
                  animate={{ width: [24, 120, 48, 120, 24] }}
                  transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                />
              </svg>
            </div>

            <div className="mt-3 flex items-center justify-between text-[12px] text-[#334A6B]">
              <span>Material: <strong className="text-[#011B42]">Silk PLA+</strong></span>
              <span className="font-mono-spec font-semibold text-[#011B42]">210°C / 60°C</span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Continuous Brand Craft Ticker with Pause control */}
      <div className="relative flex items-center border-t border-[#D5E0EE] bg-white py-3">
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className={`marquee-track ${paused ? 'is-paused' : ''}`}>
            {[0, 1].map((dup) => (
              <div
                key={dup}
                className="flex shrink-0 items-center gap-10 pr-10 text-[13.5px] font-semibold text-[#062758]"
                aria-hidden={dup === 1}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  Zero-seam spiral lighting
                </span>
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  Instant STL / OBJ / 3MF quoting
                </span>
                <span className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  Plant-based bio-polymer PLA+
                </span>
                <span className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  Insured pan-India dispatch
                </span>
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0367D9]" aria-hidden="true" />
                  MSME manufactured by MRS Solutions
                </span>
              </div>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? 'Resume marquee' : 'Pause marquee'}
          className="mr-3 shrink-0 rounded-full border border-[#CBD8EA] bg-[#F7F9FC] px-3 py-1 text-[11.5px] font-semibold text-[#334A6B] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
        >
          {paused ? 'Play' : 'Pause'}
        </button>
      </div>
    </section>
  );
}
