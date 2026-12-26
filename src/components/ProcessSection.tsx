import { motion } from 'framer-motion';
import { Box, CheckCircle2, Cpu, Sliders } from 'lucide-react';

const STEPS = [
  {
    icon: Sliders,
    step: '1',
    title: 'Choose or Upload',
    desc: 'Pick a curated LayerLabs article with your finish, or drop your own STL / OBJ / 3MF file into our studio.',
  },
  {
    icon: Cpu,
    step: '2',
    title: 'Slice & DFM Check',
    desc: 'Engineers verify wall thickness, support angles, and layer height so every contour prints crisp and rigid.',
  },
  {
    icon: Box,
    step: '3',
    title: 'Precision Production',
    desc: 'Enclosed CoreXY and resin printers at MRS Solutions manufacture your order at 0.12–0.20 mm resolution.',
  },
  {
    icon: CheckCircle2,
    step: '4',
    title: 'Inspect & Dispatch',
    desc: 'Every part undergoes surface inspection, protective foam packaging, and insured pan-India shipping.',
  },
];

export function ProcessSection() {
  return (
    <section id="process" className="bg-[#EEF3FA] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-[clamp(2rem,3.4vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#011B42]">
            From Digital File to Doorstep
          </h2>
          <p className="mt-2.5 text-[16px] leading-[1.6] text-[#334A6B]">
            Transparent, repeatable manufacturing steps tuned for zero-defect lamps, planters, and
            custom engineering runs.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="relative flex flex-col rounded-2xl border border-[#D5E0EE] bg-white p-6 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EDF5FF] text-[#0367D9]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span className="font-mono-spec text-[13px] font-bold text-[#647B9C]">
                    Step {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-[18.5px] font-bold text-[#011B42]">{item.title}</h3>
                <p className="mt-2 text-[14.5px] leading-[1.6] text-[#334A6B]">{item.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
