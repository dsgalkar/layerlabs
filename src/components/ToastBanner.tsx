import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useStore } from './StoreContext';

export function ToastBanner() {
  const { toast } = useStore();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-4 z-[80] w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 px-2 sm:top-5 sm:w-auto sm:px-0"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="mx-auto flex w-fit max-w-full items-center gap-2.5 rounded-full bg-[#011B42] px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_14px_32px_-8px_rgba(1,27,66,0.5)] sm:px-5 sm:py-3 sm:text-[13.5px]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#49B5FF]" aria-hidden="true" />
            <span className="truncate">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
