import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useStore } from './StoreContext';

export function ToastBanner() {
  const { toast } = useStore();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 px-4"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2.5 rounded-full bg-[#011B42] px-5 py-3 text-[13.5px] font-semibold text-white shadow-[0_14px_32px_-8px_rgba(1,27,66,0.5)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#49B5FF]" aria-hidden="true" />
            <span className="whitespace-nowrap">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
