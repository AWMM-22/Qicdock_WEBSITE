import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ArrowRight, ShieldCheck, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getCartItems, saveCartItems, CartItem } from '../lib/cart';
import airVentImg from '../assets/images/air_vent_mount.webp';
import CouponInputBox from '../components/CouponInputBox';
import CouponAppliedModal, { CouponAppliedPopupData } from '../components/CouponAppliedModal';

declare global {
  interface Window {
    dataLayer?: Record<string, any>[];
  }
}

interface ServerCartPricing {
  subtotalPaise: number;
  couponDiscountPaise: number;
  prepaidDiscountPaise: number;
  totalDiscountPaise: number;
  shippingPaise: number;
  finalAmountPaise: number;
  prepaidDiscountPercent: number;
}

const APPLIED_COUPON_STORAGE_KEY = 'qicdock_applied_coupon';

export default function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());

  // Feature-flagged coupon state (remains hidden & inactive when COUPONS_ENABLED=false)
  const [couponsEnabled, setCouponsEnabled] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(() => {
    try {
      const saved = sessionStorage.getItem(APPLIED_COUPON_STORAGE_KEY);
      return saved ? saved.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });
  const [couponMessage, setCouponMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [appliedCouponDescription, setAppliedCouponDescription] = useState<string | null>(null);
  const [couponShakeNonce, setCouponShakeNonce] = useState(0);
  const [couponPopup, setCouponPopup] = useState<CouponAppliedPopupData | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [serverPricing, setServerPricing] = useState<ServerCartPricing | null>(null);
  const [unlockedOfferCode, setUnlockedOfferCode] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('qicdock_unlocked_coupon_code');
      return saved ? saved.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const syncCart = () => {
      setCartItems(getCartItems());
    };
    const handleOfferUnlocked = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      const code =
        typeof detail?.code === 'string' && detail.code.trim()
          ? detail.code.trim().toUpperCase()
          : (() => {
              try {
                return localStorage.getItem('qicdock_unlocked_coupon_code');
              } catch {
                return null;
              }
            })();
      if (code) setUnlockedOfferCode(code);
    };
    window.addEventListener('cartUpdated', syncCart);
    window.addEventListener('qicdockOfferUnlocked', handleOfferUnlocked);
    return () => {
      window.removeEventListener('cartUpdated', syncCart);
      window.removeEventListener('qicdockOfferUnlocked', handleOfferUnlocked);
    };
  }, []);

  // Fetch feature flag from backend
  useEffect(() => {
    let active = true;
    fetch('/api/coupons/config')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (active && data && typeof data.enabled === 'boolean') {
          setCouponsEnabled(data.enabled);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validateCartPricing = useCallback(
    async (codeToCheck: string | null, itemsToCheck: CartItem[], showMessage = false) => {
      if (!couponsEnabled || itemsToCheck.length === 0) {
        setServerPricing(null);
        return;
      }
      setValidatingCoupon(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }

        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            code: codeToCheck,
            items: itemsToCheck,
            paymentMethod: 'prepaid',
            email: user?.email || null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (typeof data.finalAmountPaise === 'number') {
          setServerPricing({
            subtotalPaise: data.subtotalPaise,
            couponDiscountPaise: data.couponDiscountPaise || 0,
            prepaidDiscountPaise: data.prepaidDiscountPaise || 0,
            totalDiscountPaise: data.totalDiscountPaise || 0,
            shippingPaise: data.shippingPaise || 0,
            finalAmountPaise: data.finalAmountPaise,
            prepaidDiscountPercent: data.prepaidDiscountPercent || 2,
          });
        }

        if (codeToCheck) {
          if (data.valid && data.code) {
            setAppliedCoupon(data.code);
            setCouponInput(data.code);
            setAppliedCouponDescription(
              typeof data.description === 'string' && data.description.trim()
                ? data.description.trim()
                : null
            );
            try {
              sessionStorage.setItem(APPLIED_COUPON_STORAGE_KEY, data.code);
            } catch {}
            if (showMessage) {
              setCouponMessage({
                type: 'success',
                text: data.message || `Coupon ${data.code} applied.`,
              });
              const couponSavedInr = Number(((data.couponDiscountPaise || 0) / 100).toFixed(2));
              const prepaidSavedInr = Number(((data.prepaidDiscountPaise || 0) / 100).toFixed(2));
              setCouponPopup({
                code: data.code,
                savingsRupees: couponSavedInr > 0 ? couponSavedInr : prepaidSavedInr,
                prepaidExtraRupees: couponSavedInr > 0 && prepaidSavedInr > 0 ? prepaidSavedInr : 0,
              });
            }
          } else {
            setAppliedCoupon(null);
            setAppliedCouponDescription(null);
            try {
              sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
            } catch {}
            setCouponMessage({
              type: 'error',
              text: data.message || 'Wrong coupon code. Please check the code and try again.',
            });
            setCouponShakeNonce(n => n + 1);
          }
        } else {
          setAppliedCouponDescription(null);
          if (showMessage) {
            setCouponMessage(null);
          }
        }
      } catch {
        if (showMessage) {
          setCouponMessage({ type: 'error', text: 'Could not validate coupon right now. Please try again.' });
          setCouponShakeNonce(n => n + 1);
        }
      } finally {
        setValidatingCoupon(false);
      }
    },
    [couponsEnabled, user?.email]
  );

  // Re-validate whenever cart items or feature flag changes
  useEffect(() => {
    if (couponsEnabled && cartItems.length > 0) {
      validateCartPricing(appliedCoupon, cartItems, false);
    }
  }, [couponsEnabled, cartItems, validateCartPricing]);

  const handleApplyCoupon = async () => {
    const trimmed = couponInput.trim().toUpperCase();
    if (!trimmed) {
      setCouponMessage({ type: 'error', text: 'Please enter a coupon code first.' });
      setCouponShakeNonce(n => n + 1);
      return;
    }
    await validateCartPricing(trimmed, cartItems, true);
  };

  const handleRemoveCoupon = async () => {
    setAppliedCoupon(null);
    setAppliedCouponDescription(null);
    setCouponInput('');
    setCouponMessage(null);
    setCouponPopup(null);
    try {
      sessionStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    } catch {}
    await validateCartPricing(null, cartItems, false);
  };

  const updateQuantity = (id: string | number, delta: number) => {
    const updated = cartItems.map(item => {
      if (String(item.id) === String(id)) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    });
    setCartItems(updated);
    saveCartItems(updated);
  };

  const removeItem = (id: string | number) => {
    const updated = cartItems.filter(item => String(item.id) !== String(id));
    setCartItems(updated);
    saveCartItems(updated);
  };

  const handleAddRecommendedStand = () => {
    const standProduct: CartItem = {
      id: 'vent-base',
      name: 'Air Vent 360° Holder Base',
      variant: 'Telescopic Arm & 360° Pivot Lock',
      price: 299,
      originalPrice: 499,
      quantity: 1,
      image: airVentImg
    };

    const existing = cartItems.find(i => String(i.id) === String(standProduct.id));
    let updated: CartItem[];
    if (existing) {
      updated = cartItems.map(i => String(i.id) === String(standProduct.id) ? { ...i, quantity: i.quantity + 1 } : i);
    } else {
      updated = [...cartItems, standProduct];
    }
    setCartItems(updated);
    saveCartItems(updated);
  };

  const hasChargerWithoutStand = cartItems.some(item => {
    const label = `${item.name} ${item.variant || ''}`.toLowerCase();
    return (
      (label.includes('charger') || label.includes('pad') || label.includes('dock')) &&
      !label.includes('combo') &&
      !label.includes('mount') &&
      !label.includes('stand') &&
      !label.includes('base')
    );
  }) && !cartItems.some(item => {
    const label = `${item.id} ${item.name} ${item.variant || ''}`.toLowerCase();
    return (
      label.includes('stand') ||
      label.includes('mount') ||
      label.includes('base') ||
      label.includes('combo')
    );
  });

  // Calculations (baseline when COUPONS_ENABLED=false; server-computed when true)
  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const crossSubtotal = cartItems.reduce(
    (acc, item) => acc + ((item.originalPrice || Math.round(item.price / 0.78)) * item.quantity),
    0
  );
  const discount = Math.max(0, crossSubtotal - subtotal);
  const shipping = 0;
  const displayTotal =
    couponsEnabled && serverPricing ? serverPricing.finalAmountPaise / 100 : subtotal + shipping;

  const handleProceedToCheckout = () => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'begin_checkout',
      ecommerce: {
        value: displayTotal,
        currency: 'INR',
        ...(appliedCoupon ? { coupon: appliedCoupon } : {}),
        items: cartItems.map(item => ({
          item_id: String(item.id),
          item_name: item.name,
          item_variant: item.variant || '',
          price: item.price,
          quantity: item.quantity
        }))
      }
    });

    if (!user) {
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
      return;
    }

    navigate('/checkout');
  };

  return (
    <div className="w-full bg-[#EBE5D9] py-3 sm:py-4 px-3 sm:px-6 lg:px-10 font-['Ubuntu',sans-serif] min-h-[calc(100vh-80px)]">
      <div className="max-w-[1160px] mx-auto">

        {/* Compact Header */}
        <div className="mb-3 border-b border-[#D6CDB8] pb-2 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide leading-none">
                Your Cart
              </h1>
              <span className="text-xs text-gray-600 font-medium">
                ({cartItems.reduce((acc, item) => acc + item.quantity, 0)} items)
              </span>
            </div>
          </div>
          <Link to="/category" className="text-xs font-bold text-[#0A1E3F] hover:text-blue-600 transition-colors flex items-center gap-1 shrink-0">
            Continue Shopping <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {cartItems.length === 0 ? (
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-8 text-center my-4">
            <h2 className="text-xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide mb-1.5">Your Cart is Empty</h2>
            <p className="text-gray-600 mb-5 max-w-md mx-auto text-xs sm:text-sm">Looks like you haven't added any QICDOC gear to your cart yet. Explore our categories to find the perfect mount and charger for your setup.</p>
            <Link to="/category" className="inline-flex items-center gap-2 bg-[#0A1E3F] text-[#F4F0E6] px-6 py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-[#152B52] transition-colors">
              Explore Products <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 items-start">

            {/* Left Col: Cart Items */}
            <div className="w-full lg:flex-1">
              <div className="space-y-2">
                {cartItems.map((item) => {
                  const itemAny = item as any;
                  const subtitleText = item.variant || itemAny.subtitle || '';
                  const featuresList: string[] = Array.isArray(itemAny.features) ? itemAny.features : [];
                  const itemOriginal = item.originalPrice || Math.round(item.price / 0.78);

                  return (
                    <div key={item.id} className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-2.5 sm:p-3 flex flex-row gap-3 items-center shadow-2xs relative group">

                      {/* Remove Button */}
                      <button
                        onClick={() => removeItem(item.id)}
                        className="absolute top-2.5 right-2.5 text-gray-400 hover:text-red-500 transition-colors p-1 rounded-md hover:bg-red-50 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Image */}
                      <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#EBE5D9] rounded-lg overflow-hidden shrink-0 border border-[#E2DAC8]">
                        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 pr-5">
                        {subtitleText && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block truncate">
                            {subtitleText}
                          </span>
                        )}
                        <h3 className="text-sm sm:text-base font-bold text-[#0A1E3F] leading-tight truncate mb-1">{item.name}</h3>

                        {featuresList.length > 0 && (
                          <div className="hidden sm:flex flex-wrap gap-1 mb-2">
                            {featuresList.slice(0, 3).map((feat, i) => (
                              <span key={i} className="text-[10px] bg-[#EBE5D9] text-gray-700 px-1.5 py-0.5 rounded font-medium">
                                {feat}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E2DAC8]">
                          {/* Quantity Control */}
                          <div className="flex items-center gap-2 bg-[#EBE5D9] px-2 py-0.5 rounded-md border border-[#D6CDB8]">
                            <button
                              onClick={() => updateQuantity(item.id, -1)}
                              className="text-gray-600 hover:text-[#0A1E3F] transition-colors p-0.5 cursor-pointer"
                              disabled={item.quantity <= 1}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-bold text-[#0A1E3F] text-xs w-4 text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, 1)}
                              className="text-gray-600 hover:text-[#0A1E3F] transition-colors p-0.5 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Price */}
                          <div className="text-right flex items-baseline gap-1.5">
                            <span className="text-[11px] font-bold text-gray-400 line-through">
                              ₹{(itemOriginal * item.quantity).toLocaleString()}
                            </span>
                            <span className="text-sm sm:text-base font-bold text-[#0A1E3F]">
                              ₹{(item.price * item.quantity).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Col: Summary & Checkout */}
            <div className="w-full lg:w-[330px] xl:w-[350px] shrink-0 lg:sticky lg:top-16 space-y-2">

              {/* Order Summary */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3 sm:p-3.5 shadow-2xs">
                <h2 className="text-xs sm:text-sm font-bold text-[#0A1E3F] mb-2 uppercase tracking-wider pb-1.5 border-b border-[#E2DAC8]">Order Summary</h2>

                {/* Single Coupon Code Box (shown when COUPONS_ENABLED is on) */}
                {couponsEnabled && (
                  <CouponInputBox
                    couponInput={couponInput}
                    onCouponInputChange={val => {
                      setCouponInput(val);
                      if (couponMessage?.type === 'error') setCouponMessage(null);
                    }}
                    appliedCoupon={appliedCoupon}
                    appliedDiscountRupees={
                      serverPricing ? serverPricing.couponDiscountPaise / 100 : 0
                    }
                    appliedCouponDescription={appliedCouponDescription}
                    validating={validatingCoupon}
                    feedback={couponMessage}
                    shakeNonce={couponShakeNonce}
                    onApply={handleApplyCoupon}
                    onRemove={handleRemoveCoupon}
                    label="Have a coupon code?"
                    placeholder="Enter coupon code"
                  />
                )}

                {/* Quick helper when the user unlocked a coupon code via login */}
                {couponsEnabled && unlockedOfferCode && !appliedCoupon && (
                  <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-[#0A1E3F]">
                    <span>
                      Unlocked code:{' '}
                      <strong className="font-mono font-bold">{unlockedOfferCode}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={validatingCoupon}
                      onClick={() => {
                        setCouponInput(unlockedOfferCode);
                        validateCartPricing(unlockedOfferCode, cartItems, true);
                      }}
                      className="font-bold text-[#166534] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Apply {unlockedOfferCode}
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 mb-2 text-xs tabular-nums">
                  {couponsEnabled && serverPricing ? (
                    <>
                      <div className="flex justify-between items-center text-gray-700">
                        <span>Subtotal</span>
                        <span className="font-bold text-[#0A1E3F]">
                          ₹{(serverPricing.subtotalPaise / 100).toLocaleString('en-IN')}
                        </span>
                      </div>
                      {serverPricing.couponDiscountPaise > 0 && (
                        <div className="flex justify-between items-center text-emerald-700">
                          <span>Coupon ({appliedCoupon})</span>
                          <span className="font-bold">
                            -₹{(serverPricing.couponDiscountPaise / 100).toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      {serverPricing.prepaidDiscountPaise > 0 && (
                        <div className="flex justify-between items-center text-emerald-700">
                          <span>Prepaid Discount ({serverPricing.prepaidDiscountPercent}%)</span>
                          <span className="font-bold">
                            -₹{(serverPricing.prepaidDiscountPaise / 100).toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center text-gray-700">
                        <span>Shipping</span>
                        <span className="text-emerald-700 font-bold uppercase tracking-wider text-[10px]">Free</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-center text-gray-700">
                        <span>Subtotal</span>
                        <span className="font-bold text-[#0A1E3F]">₹{crossSubtotal.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-emerald-700">
                        <span>Discount</span>
                        <span className="font-bold">-₹{discount.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center text-gray-700">
                        <span>Shipping</span>
                        {shipping === 0 ? (
                          <span className="text-emerald-700 font-bold uppercase tracking-wider text-[10px]">Free</span>
                        ) : (
                          <span className="font-bold text-[#0A1E3F]">₹{Number(shipping).toLocaleString()}</span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="border-t border-[#D6CDB8] pt-1.5 mb-2.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-[#0A1E3F] font-bold uppercase tracking-wider">
                      {couponsEnabled && serverPricing ? 'Est. Prepaid Total' : 'Total'}
                    </span>
                    <span className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-none tabular-nums">
                      ₹{displayTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-right text-[9px] text-gray-500 mt-0.5">
                    {couponsEnabled ? 'Includes GST · Final total confirmed at checkout' : 'Includes GST'}
                  </p>
                </div>

                <button
                  id="checkout-action-btn"
                  onClick={handleProceedToCheckout}
                  className="w-full bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] py-2 sm:py-2.5 rounded-lg font-bold uppercase tracking-widest text-xs transition-colors flex justify-center items-center gap-1.5 mb-1.5 cursor-pointer shadow-sm"
                >
                  Proceed to Checkout
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center justify-center gap-1.5 text-gray-500 text-[9px] uppercase font-bold tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-600" /> Secure 256-bit Encryption
                </div>
              </div>

              {/* Value Props under summary */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-lg p-1.5 flex items-center justify-center text-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-[#0A1E3F] shrink-0" />
                  <span className="text-[9px] font-bold text-gray-700 uppercase tracking-wider leading-tight">Free Express Shipping</span>
                </div>
                <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-lg p-1.5 flex items-center justify-center text-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0A1E3F] shrink-0" />
                  <span className="text-[9px] font-bold text-gray-700 uppercase tracking-wider leading-tight">6 Month Warranty</span>
                </div>
              </div>

            </div>

          </div>
        )}

      </div>

      <CouponAppliedModal data={couponPopup} onClose={() => setCouponPopup(null)} />
    </div>
  );
}
