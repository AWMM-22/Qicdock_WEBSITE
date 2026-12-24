import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, Check, MessageCircle, RefreshCw } from 'lucide-react';
import { getLeadAttribution } from '../lib/attribution';

export const DISCOUNT_SHEET_DISMISSED_KEY = 'qicdock_discount_sheet_dismissed';
export const DISCOUNT_SHEET_CLAIMED_KEY = 'qicdock_discount_sheet_claimed';
export const DISCOUNT_OFFER_PHONE_KEY = 'qicdock_offer_phone';
export const DISCOUNT_UNLOCKED_CODE_KEY = 'qicdock_unlocked_coupon_code';

export const DEFAULT_REWARD_COUPON_CODE = 'CHRITMAS1000';
export const DEFAULT_OFFER_HEADLINE = 'Merry Christmas! Unlock ₹1,000 off your order.';
export const DEFAULT_OFFER_SUBHEADLINE =
  'Takes 5 seconds. Enter your WhatsApp number to receive your exclusive coupon code.';
export const DEFAULT_OFFER_BUTTON_TEXT = 'Yes, Unlock ₹1,000 Off';

export interface DiscountUnlockedPayload {
  code?: string;
  phone?: string;
  sentVia?: 'whatsapp';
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
  const [maskedSentPhone, setMaskedSentPhone] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  const hasAutoTriggeredRef = useRef(false);
  const lastForceTriggerRef = useRef<number>(forceOpenTrigger);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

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
      setMaskedSentPhone('');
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
      setInputError('Please enter your WhatsApp mobile number.');
      return;
    }
    const normalized = normalizeIndianMobile(trimmed);
    if (!normalized) {
      setInputError('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }

    setInputError(null);
    setClaiming(true);

    try {
      const res = await fetch('/api/offers/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: normalized,
          attribution: getLeadAttribution(),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        if (typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setResendCooldown(Math.ceil(data.retryAfterSeconds));
        }
        setInputError(
          data?.error || 'Could not send your coupon code on WhatsApp right now. Please try again.'
        );
        return;
      }

      const masked =
        typeof data?.maskedPhone === 'string' && data.maskedPhone
          ? data.maskedPhone
          : `+91 ••••••${normalized.slice(-4)}`;
      setMaskedSentPhone(masked);
      setResendCooldown(
        typeof data?.resendAfterSeconds === 'number' && data.resendAfterSeconds > 0
          ? Math.ceil(data.resendAfterSeconds)
          : 60
      );

      try {
        sessionStorage.setItem(DISCOUNT_OFFER_PHONE_KEY, normalized);
        localStorage.setItem(DISCOUNT_SHEET_CLAIMED_KEY, 'true');
        localStorage.removeItem(DISCOUNT_UNLOCKED_CODE_KEY);
      } catch {
        // Ignore storage errors
      }

      setStep(3);
      if (onDiscountUnlocked) {
        onDiscountUnlocked({ phone: normalized, sentVia: 'whatsapp' });
      }
    } catch {
      setInputError('Network error. Please try again.');
    } finally {
      setClaiming(false);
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
                  Enter your number to get your coupon code
                </h2>

                <p className="mt-2 font-normal text-xs sm:text-sm leading-relaxed text-[#EAE1D0]/80 max-w-[40ch]">
                  We&apos;ll send your exclusive discount code straight to your WhatsApp.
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
                      placeholder="10-digit WhatsApp number"
                      aria-label="Enter your WhatsApp mobile number"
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
                      className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#EAE1D0] hover:bg-[#F3ECDF] active:scale-[0.99] text-[#14223B] font-extrabold text-xs sm:text-sm tracking-wide transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE1D0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14223B]"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      {claiming ? 'Sending...' : 'Get'}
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
                <div className="w-11 h-11 rounded-full bg-[#25D366] text-[#0D1729] flex items-center justify-center mb-3 shadow-[0_6px_18px_rgba(37,211,102,0.35)]">
                  <Check className="w-6 h-6 stroke-[2.8]" />
                </div>

                <h2 className="font-extrabold text-base sm:text-lg tracking-tight leading-snug text-center text-balance text-[#EAE1D0] max-w-[32ch]">
                  Coupon code sent on WhatsApp!
                </h2>

                <p className="mt-2.5 font-normal text-xs sm:text-sm leading-relaxed text-[#EAE1D0]/85 max-w-[40ch]">
                  We&apos;ve sent your exclusive discount code to{' '}
                  <strong className="font-mono text-[#EAE1D0]">{maskedSentPhone || 'your WhatsApp'}</strong>.
                  Open WhatsApp to copy it and apply it at checkout.
                </p>

                <p className="mt-2 text-[11px] text-[#EAE1D0]/60 max-w-[38ch]">
                  Didn&apos;t receive it? Double-check your WhatsApp number.
                </p>

                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => {
                    setInputError(null);
                    setStep(2);
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAE1D0]/25 hover:border-[#EAE1D0]/60 text-[#EAE1D0] disabled:opacity-50 font-bold text-xs tracking-wide transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend available in ${resendCooldown}s` : 'Try another number'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
