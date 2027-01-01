import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { MATERIALS } from './data/catalog';

const METRICS = [
  { key: 'strength', label: 'Impact Strength' },
  { key: 'detailQuality', label: 'Surface Detail' },
  { key: 'heatResistance', label: 'Heat Resistance' },
  { key: 'flexibility', label: 'Flexibility' },
  { key: 'ecoScore', label: 'Eco-Material Score' },
] as const;

export function MaterialsSection() {
  const [selectedId, setSelectedId] = useState(MATERIALS[0].id);
  const active = MATERIALS.find((m) => m.id === selectedId) ?? MATERIALS[0];

  return (
    <section id="materials" className="border-y border-[#DCE5F2] bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-[clamp(2rem,3.4vw,2.9rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#011B42]">
            Engineered Filaments
          </h2>
          <p className="mt-2.5 text-[16px] leading-[1.6] text-[#334A6B]">
            We print exclusively in PLA, ABS, and PETG—select the right polymer for decor
            aesthetics, outdoor fixtures, or heat-resistant functional parts.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left Selector List */}
          <div className="flex flex-col gap-2.5 lg:col-span-5" role="tablist" aria-label="Material library">
            {MATERIALS.map((mat) => {
              const isSelected = mat.id === selectedId;
              return (
                <button
                  key={mat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(mat.id)}
                  className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left transition-colors ${isSelected
                      ? 'border-[#0367D9] bg-[#EEF5FF] text-[#011B42]'
                      : 'border-[#DCE5F2] bg-[#F8FAFD] text-[#334A6B] hover:border-[#A9C0DE] hover:bg-white'
                    }`}
                >
                  <div>
                    <p className="text-[16px] font-bold text-[#011B42]">{mat.name}</p>
                    <p className="mt-0.5 text-[13px] text-[#4C6485]">{mat.finish}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-mono-spec whitespace-nowrap text-[14px] font-bold text-[#0367D9]">
                      {`₹${mat.pricePerGram}`}
                    </span>
                    <span className="block whitespace-nowrap text-[11px] text-[#52698A]">per gram</span>
                  </div>
                </button>
              );
            })}
            <p className="mt-1 rounded-xl border border-[#DCE5F2] bg-[#F7F9FC] px-4 py-3 text-[12.5px] leading-[1.55] text-[#4C6485]">
              <strong className="font-semibold text-[#062758]">Pricing note:</strong>{' '}
              Final price is based on total material consumed to print the entire item—including
              removable supports, brims, and manufacturing waste—not the final net weight of the
              finished product.
            </p>
          </div>

          {/* Right Animated Property Panel */}
          <div className="rounded-3xl border border-[#DCE5F2] bg-[#F7F9FC] p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE5F2] pb-5">
              <div>
                <h3 className="text-[24px] font-bold text-[#011B42]">{active.name}</h3>
                <p className="mt-1.5 max-w-lg text-[14.5px] leading-[1.6] text-[#334A6B]">
                  {active.summary}
                </p>
              </div>
              <div className="rounded-xl border border-[#CBD8EA] bg-white px-4 py-2 text-right">
                <span className="block text-[11px] font-medium text-[#52698A]">Max Temp</span>
                <span className="font-mono-spec text-[16px] font-bold text-[#011B42]">
                  {active.maxTempC}
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {METRICS.map((metric) => {
                const val = active[metric.key];
                return (
                  <div key={metric.key}>
                    <div className="mb-1.5 flex items-center justify-between text-[13.5px]">
                      <span className="font-semibold text-[#062758]">{metric.label}</span>
                      <span className="font-mono-spec font-semibold text-[#0367D9]">{val}/100</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DCE5F2]">
                      <motion.div
                        initial={false}
                        animate={{ width: `${val}%` }}
                        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-[#062758] to-[#0367D9]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#DCE5F2] pt-5">
              <p className="text-[13.5px] text-[#334A6B]">
                <strong className="text-[#011B42]">Best for:</strong> {active.bestFor}
              </p>
              <a
                href="#custom-studio"
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0367D9] hover:text-[#011B42]"
              >
                <span>{`Quote in ${active.shortLabel}`}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
