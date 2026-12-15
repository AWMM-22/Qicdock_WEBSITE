import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, Check, Copy } from 'lucide-react';

export const DISCOUNT_SHEET_DISMISSED_KEY = 'qicdock_discount_sheet_dismissed';
export const DISCOUNT_SHEET_CLAIMED_KEY = 'qicdock_discount_sheet_claimed';
export const DISCOUNT_OFFER_PHONE_KEY = 'qicdock_offer_phone';
export const DISCOUNT_UNLOCKED_CODE_KEY = 'qicdock_unlocked_coupon_code';

export const DEFAULT_REWARD_COUPON_CODE = 'CHRITMAS1000';
export const DEFAULT_OFFER_HEADLINE = 'Merry Christmas! Unlock ₹1,000 off your order.';
export const DEFAULT_OFFER_SUBHEADLINE =
  'Takes 5 seconds. Enter your mobile number to unlock your exclusive coupon code.';
export const DEFAULT_OFFER_BUTTON_TEXT = 'Yes, Unlock ₹1,000 Off';

export interface DiscountUnlockedPayload {
  code: string;
  phone?: string;
}

export interface DiscountBottomSheetProps {
  /** Whether the visitor is currently authenticated */
  isLoggedIn?: boolean;
  /** Whether the auth state is still initializing */
  authLoading?: boolean;
  /** Whether the active offer template is still loading from the server */
  offerLoading?: boolean;
  /** Disable sheet completely (e.g. admin routes or when no offer is active) */
  disabled?: boolean;
  /** Disable only automatic 5s/30%-scroll popup (still allows manual tap from header/footer) */
  autoTriggerDisabled?: boolean;
  /** Step 1 main headline (configured from Admin Offer Templates) */
  headline?: string;
  /** Step 1 secondary headline / subtext (configured from Admin Offer Templates) */
  subheadline?: string;
  /** Step 1 primary CTA button text (configured from Admin Offer Templates) */
  buttonText?: string;
  /** Fallback coupon code if claim endpoint falls back */
  rewardCode?: string;
  /** Optional counter prop: incrementing this manually re-opens the sheet */
  forceOpenTrigger?: number;
  /** Step to open on when forceOpenTrigger increments (1 = intro offer card, 2 = mobile number input) */
  forceOpenStep?: 1 | 2;
  /** Callback fired once the user enters their mobile number and the coupon code is revealed */
  onDiscountUnlocked?: (payload: DiscountUnlockedPayload) => void;
}

type SheetStep = 1 | 2 | 3;

function normalizeIndianMobile(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let normalized = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    normalized = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    normalized = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(normalized) ? normalized : null;
}

export default function DiscountBottomSheet({
  isLoggedIn = false,
  authLoading = false,
  offerLoading = false,
  disabled = false,
  autoTriggerDisabled = false,
  headline = DEFAULT_OFFER_HEADLINE,
  subheadline = DEFAULT_OFFER_SUBHEADLINE,
  buttonText = DEFAULT_OFFER_BUTTON_TEXT,
  rewardCode = DEFAULT_REWARD_COUPON_CODE,
  forceOpenTrigger = 0,
  forceOpenStep = 1,
  onDiscountUnlocked,
}: DiscountBottomSheetProps) {
  const prefersReducedMotion = useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<SheetStep>(1);
  const [mobileInput, setMobileInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [revealedCode, setRevealedCode] = useState<string>(rewardCode);
  const [copiedCode, setCopiedCode] = useState(false);

  const hasAutoTriggeredRef = useRef(false);
  const lastForceTriggerRef = useRef<number>(forceOpenTrigger);

  const hasBeenDismissed = (): boolean => {
    try {
      return sessionStorage.getItem(DISCOUNT_SHEET_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  };

  const hasBeenClaimed = (): boolean => {
    try {
      return localStorage.getItem(DISCOUNT_SHEET_CLAIMED_KEY) === 'true';
    } catch {
      return false;
    }
  };

  // Manual preview / re-open trigger via forceOpenTrigger counter
  useEffect(() => {
    if (disabled || offerLoading) return;
    if (forceOpenTrigger > 0 && forceOpenTrigger !== lastForceTriggerRef.current) {
      lastForceTriggerRef.current = forceOpenTrigger;
      setStep(forceOpenStep);
      setMobileInput('');
      setInputError(null);
      setClaiming(false);
      setCopiedCode(false);
      setIsOpen(true);
    }
  }, [forceOpenTrigger, forceOpenStep, disabled, offerLoading]);

  // Auto-trigger after 5s on page OR 30% scroll depth (whichever comes first)
  // Only for first-time / logged-out visitors who haven't dismissed or claimed yet
  useEffect(() => {
    if (
      authLoading ||
      offerLoading ||
      isLoggedIn ||
      disabled ||
      autoTriggerDisabled ||
      isOpen ||
      hasAutoTriggeredRef.current
    ) {
      return;
    }
    if (hasBeenDismissed() || hasBeenClaimed()) {
      return;
    }

    const triggerOpen = () => {
      if (hasAutoTriggeredRef.current || hasBeenDismissed() || hasBeenClaimed()) {
        return;
      }
      hasAutoTriggeredRef.current = true;
      setStep(1);
      setIsOpen(true);
    };

    const delayTimer = window.setTimeout(triggerOpen, 5000);

    const handleScroll = () => {
      const docEl = document.documentElement;
      const scrollableHeight = docEl.scrollHeight - window.innerHeight;
      if (scrollableHeight <= 0) return;
      const scrollRatio = window.scrollY / scrollableHeight;
      if (scrollRatio >= 0.3) {
        window.clearTimeout(delayTimer);
        triggerOpen();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.clearTimeout(delayTimer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [authLoading, offerLoading, isLoggedIn, disabled, autoTriggerDisabled, isOpen]);

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(DISCOUNT_SHEET_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Escape key closes sheet smoothly when open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleDismiss]);

  const handleMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (claiming) return;

    const trimmed = mobileInput.trim();
    if (!trimmed) {
      setInputError('Please enter your mobile number.');
      return;
    }
    if (!normalizeIndianMobile(trimmed)) {
      setInputError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setInputError(null);
    setClaiming(true);

    try {
      const res = await fetch('/api/offers/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: trimmed }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.code) {
        setInputError(data?.error || 'Could not unlock coupon right now. Please try again.');
        return;
      }

      const unlockedCode = String(data.code).trim().toUpperCase();
      setRevealedCode(unlockedCode);
      setCopiedCode(false);

      try {
        sessionStorage.setItem(DISCOUNT_OFFER_PHONE_KEY, trimmed);
        localStorage.setItem(DISCOUNT_SHEET_CLAIMED_KEY, 'true');
        localStorage.setItem(DISCOUNT_UNLOCKED_CODE_KEY, unlockedCode);
      } catch {
        // Ignore storage errors
      }

      setStep(3);
      if (onDiscountUnlocked) {
        onDiscountUnlocked({ code: unlockedCode, phone: trimmed });
      }
    } catch {
      setInputError('Network error. Please try again.');
    } finally {
      setClaiming(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(revealedCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const stepTransition = prefersReducedMotion
    ? { duration: 0.08 }
    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div
      aria-hidden={!isOpen}
      className="fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3 sm:px-4 pointer-events-none font-jakarta antialiased"
    >
      <div
        className={`w-full max-w-[540px] flex flex-col items-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'translate-y-0' : 'translate-y-[calc(100%+56px)]'
        }`}
      >
        {/* Floating Circular Dismiss Button (~10px above top edge of sheet) */}
        <button
          type="button"
          onClick={handleDismiss}
          tabIndex={isOpen ? 0 : -1}
          aria-label="Close discount offer"
          className={`mb-[10px] w-9 h-9 rounded-full bg-[#14223B] text-[#EAE1D0] border border-[#EAE1D0]/30 shadow-[0_6px_18px_rgba(10,18,34,0.38)] flex items-center justify-center hover:bg-[#1B2D4E] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE1D0]/70 ${
            isOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>

        {/* Bottom Sheet Container */}
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Discount offer"
          className={`w-full min-h-[25vh] rounded-t-2xl bg-[#14223B] border-t border-x border-[#2A3F66] text-[#EAE1D0] shadow-[0_-14px_40px_rgba(10,18,34,0.38)] px-6 py-7 sm:px-8 sm:py-8 flex flex-col justify-center ${
            isOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{ paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {step === 1 && (
              <motion.div
                key="sheet-step-1"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={stepTransition}
                className="flex flex-col items-center text-center w-full"
              >
                <h2 className="font-extrabold text-xl sm:text-2xl tracking-tight leading-snug text-center text-balance text-[#EAE1D0] max-w-[26ch]">
                  {headline}
                </h2>

                <p className="mt-2.5 font-normal text-xs sm:text-sm leading-relaxed text-[#EAE1D0]/80 max-w-[42ch]">
                  {subheadline}
                </p>

                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => setStep(2)}
                  className="mt-5 w-full px-6 py-3.5 min-h-[48px] rounded-xl bg-[#EAE1D0] hover:bg-[#F3ECDF] active:scale-[0.99] text-[#14223B] font-black text-sm sm:text-base tracking-wide transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE1D0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14223B]"
                >
                  {buttonText}
                </button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="sheet-step-2"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={stepTransition}
                className="flex flex-col items-center text-center w-full"
              >
                <h2 className="font-extrabold text-base sm:text-lg tracking-tight leading-snug text-center text-balance text-[#EAE1D0] max-w-[34ch]">
                  Enter your mobile number to unlock your coupon code
                </h2>

                <p className="mt-2 font-normal text-xs sm:text-sm leading-relaxed text-[#EAE1D0]/80 max-w-[40ch]">
                  Your exclusive discount code will appear right here immediately.
                </p>

                <form
                  onSubmit={handleMobileSubmit}
                  noValidate
                  className="mt-5 w-full"
                >
                  <div className="flex flex-row gap-2 w-full">
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={mobileInput}
                      tabIndex={isOpen ? 0 : -1}
                      disabled={claiming}
                      onChange={e => {
                        setMobileInput(e.target.value);
                        if (inputError) setInputError(null);
                      }}
                      placeholder="Enter your mobile number"
                      aria-label="Enter your mobile number"
                      aria-invalid={Boolean(inputError)}
                      className={`min-w-0 flex-1 min-h-[44px] rounded-xl bg-[#0D1729] border px-3.5 py-2.5 font-normal text-xs sm:text-sm text-[#EAE1D0] placeholder:text-[#EAE1D0]/50 focus:outline-none transition-colors disabled:opacity-60 ${
                        inputError
                          ? 'border-red-400 focus:border-red-300'
                          : 'border-[#344B75] focus:border-[#EAE1D0]/80'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={claiming}
                      tabIndex={isOpen ? 0 : -1}
                      className="shrink-0 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#EAE1D0] hover:bg-[#F3ECDF] active:scale-[0.99] text-[#14223B] font-extrabold text-xs sm:text-sm tracking-wide transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE1D0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14223B]"
                    >
                      {claiming ? 'Unlocking...' : 'Claim Discount'}
                    </button>
                  </div>

                  {inputError && (
                    <p
                      role="alert"
                      className="mt-2 text-left text-xs text-red-300 font-medium"
                    >
                      {inputError}
                    </p>
                  )}
                </form>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="sheet-step-3"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                transition={stepTransition}
                className="flex flex-col items-center text-center py-1 w-full"
              >
                <div className="w-11 h-11 rounded-full bg-[#EAE1D0] text-[#14223B] flex items-center justify-center mb-3">
                  <Check className="w-6 h-6 stroke-[2.8]" />
                </div>

                <h2 className="font-extrabold text-base sm:text-lg tracking-tight leading-snug text-center text-balance text-[#EAE1D0] max-w-[30ch]">
                  Your coupon code is unlocked!
                </h2>

                <div className="mt-3.5 w-full max-w-[340px] flex items-center justify-between gap-2 rounded-xl bg-[#0D1729] border border-[#344B75] pl-4 pr-2 py-2">
                  <span className="font-mono font-extrabold text-base sm:text-lg tracking-[0.12em] text-[#EAE1D0] select-all">
                    {revealedCode}
                  </span>
                  <button
                    type="button"
                    tabIndex={isOpen ? 0 : -1}
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EAE1D0] hover:bg-[#F3ECDF] text-[#14223B] font-extrabold text-xs tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Code
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-2.5 font-normal text-xs sm:text-sm leading-relaxed text-[#EAE1D0]/80 max-w-[38ch]">
                  Apply code <strong className="font-mono text-[#EAE1D0]">{revealedCode}</strong> in your cart or at checkout.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
