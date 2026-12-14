import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, ChevronDown, Tag, X } from 'lucide-react';

interface CouponInputBoxProps {
  couponInput: string;
  onCouponInputChange: (val: string) => void;
  appliedCoupon: string | null;
  appliedDiscountRupees?: number;
  appliedCouponDescription?: string | null;
  validating: boolean;
  feedback: { type: 'success' | 'error'; text: string } | null;
  shakeNonce: number;
  onApply: () => void;
  onRemove: () => void;
  label?: string;
  placeholder?: string;
}

/**
 * Storefront coupon input shared across Cart & Checkout.
 * Handles invalid/empty codes cleanly with a subtle shake, explicit error text,
 * an applied-state summary row, and an expandable "View T&C" details panel.
 */
export default function CouponInputBox({
  couponInput,
  onCouponInputChange,
  appliedCoupon,
  appliedDiscountRupees = 0,
  appliedCouponDescription = null,
  validating,
  feedback,
  shakeNonce,
  onApply,
  onRemove,
  label = 'Promo / Coupon Code',
  placeholder = 'Enter coupon code',
}: CouponInputBoxProps) {
  const prefersReducedMotion = useReducedMotion();
  const hasError = feedback?.type === 'error';
  const [showTerms, setShowTerms] = useState(false);

  const trimmedDescription = appliedCouponDescription?.trim() || '';

  useEffect(() => {
    setShowTerms(false);
  }, [appliedCoupon]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!validating) onApply();
    }
  };

  return (
    <div className="mb-3 pb-3 border-b border-[#E2DAC8]">
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[11px] font-bold text-[#0A1E3F] tracking-wide">
          {label}
        </label>
        {appliedCoupon && (
          <button
            type="button"
            onClick={onRemove}
            disabled={validating}
            className="text-[11px] font-semibold text-gray-500 hover:text-red-700 inline-flex items-center gap-0.5 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" /> Remove
          </button>
        )}
      </div>

      {appliedCoupon ? (
        <div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#EEF6F0] border border-[#166534]/25 px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0A1E3F] leading-tight truncate">
                  <span className="font-mono tracking-wide">{appliedCoupon}</span>
                  <span aria-hidden="true" className="mx-1.5 text-gray-400 font-normal">·</span>
                  <span className="text-[#166534] font-semibold">Applied</span>
                </p>
                {appliedDiscountRupees > 0 && (
                  <p className="text-[11px] text-[#166534] font-medium tabular-nums mt-0.5">
                    Saving ₹{appliedDiscountRupees.toLocaleString('en-IN', { maximumFractionDigits: 2 })} on this order
                  </p>
                )}
              </div>
            </div>
          </div>

          {trimmedDescription && (
            <div className="mt-1.5">
              <button
                type="button"
                onClick={() => setShowTerms(prev => !prev)}
                aria-expanded={showTerms}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A1E3F]/75 hover:text-[#0A1E3F] underline underline-offset-2 decoration-[#0A1E3F]/35 hover:decoration-[#0A1E3F] transition-colors cursor-pointer"
              >
                <span>{showTerms ? 'Hide T&C' : 'View T&C'}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-200 ${
                    showTerms ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence initial={false}>
                {showTerms && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <div className="mt-1.5 rounded-lg bg-[#F4F0E6] border border-[#E2DAC8] px-3 py-2 text-[11px] text-[#0A1E3F]/85 leading-relaxed whitespace-pre-line">
                      {trimmedDescription}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      ) : (
        <motion.div
          key={shakeNonce}
          animate={
            shakeNonce > 0 && hasError && !prefersReducedMotion
              ? { x: [0, -5, 5, -3, 3, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.28, ease: 'easeInOut' }}
          className="flex gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Tag
              className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
                hasError ? 'text-red-600' : 'text-gray-400'
              }`}
            />
            <input
              type="text"
              value={couponInput}
              onChange={e => onCouponInputChange(e.target.value.toUpperCase())}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={hasError}
              className={`w-full min-h-[40px] bg-white rounded-lg pl-8 pr-3 py-2 text-xs font-mono font-bold text-[#0A1E3F] uppercase placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-gray-400 focus:outline-none transition-colors border ${
                hasError
                  ? 'border-red-600/80 focus:border-red-700 bg-red-50/40'
                  : 'border-[#D6CDB8] focus:border-[#0A1E3F]'
              }`}
            />
          </div>
          <button
            type="button"
            onClick={onApply}
            disabled={validating}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0A1E3F] hover:bg-[#152B52] disabled:opacity-55 text-[#F4F0E6] text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {validating ? 'Checking...' : 'Apply'}
          </button>
        </motion.div>
      )}

      {feedback && feedback.type === 'error' && (
        <div
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-red-700 leading-snug"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
