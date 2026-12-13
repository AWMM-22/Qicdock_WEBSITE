import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';

export interface CouponAppliedPopupData {
  code: string;
  savingsRupees: number;
  prepaidExtraRupees?: number;
}

interface CouponAppliedModalProps {
  data: CouponAppliedPopupData | null;
  onClose: () => void;
  autoDismissMs?: number;
}

/**
 * Brief, understated confirmation popup shown right after a customer applies a valid coupon.
 * Auto-dismisses smoothly and respects prefers-reduced-motion.
 */
export default function CouponAppliedModal({
  data,
  onClose,
  autoDismissMs = 2400,
}: CouponAppliedModalProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!data) return;

    const timer = window.setTimeout(() => {
      onClose();
    }, autoDismissMs);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [data, onClose, autoDismissMs]);

  const formattedSavings = data
    ? data.savingsRupees.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '0';

  return (
    <AnimatePresence>
      {data && (
        <motion.div
          key="coupon-applied-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Coupon applied"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1E3F]/35 backdrop-blur-[2px] p-4"
        >
          <motion.div
            key="coupon-applied-card"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
            transition={{
              duration: prefersReducedMotion ? 0.08 : 0.24,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-[330px] overflow-hidden rounded-2xl bg-[#FAF7F0] border border-[#D6CDB8] shadow-2xl px-6 pt-7 pb-6 text-center font-['Ubuntu',sans-serif]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute top-3 right-3 p-1.5 rounded-lg text-gray-400 hover:text-[#0A1E3F] hover:bg-[#EBE5D9] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Animated Checkmark Emblem */}
            <div className="relative mx-auto mb-4 w-14 h-14 flex items-center justify-center">
              {!prefersReducedMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ scale: 0.85, opacity: 0.45 }}
                  animate={{ scale: 1.42, opacity: 0 }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-full border border-[#166534]/40 pointer-events-none"
                />
              )}
              <motion.div
                initial={prefersReducedMotion ? false : { scale: 0.72 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="w-14 h-14 rounded-full bg-[#166534] flex items-center justify-center shadow-sm"
              >
                <svg
                  viewBox="0 0 28 28"
                  className="w-7 h-7 text-[#FAF7F0]"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M7.5 14.5L12 19L20.5 9.5"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.32, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  />
                </svg>
              </motion.div>
            </div>

            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#166534] mb-1">
              Coupon Applied
            </p>

            <h3 className="text-2xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-tight tabular-nums">
              You saved ₹{formattedSavings}
            </h3>

            <p className="mt-1.5 text-xs text-gray-600">
              <span className="font-mono font-bold text-[#0A1E3F]">{data.code}</span>
              <span aria-hidden="true" className="mx-1.5 text-gray-400">·</span>
              <span>Discount applied to your order</span>
            </p>

            {data.prepaidExtraRupees && data.prepaidExtraRupees > 0 ? (
              <p className="mt-1 text-[11px] text-[#166534] font-medium tabular-nums">
                Includes ₹{data.prepaidExtraRupees.toLocaleString('en-IN', { maximumFractionDigits: 2 })} prepaid savings
              </p>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="mt-4 inline-flex items-center justify-center px-5 py-1.5 rounded-lg bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] text-xs font-bold tracking-wide transition-colors cursor-pointer"
            >
              Continue
            </button>

            {/* Subtle auto-dismiss hairline timer */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: autoDismissMs / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left center' }}
                className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#166534]/75"
              />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
