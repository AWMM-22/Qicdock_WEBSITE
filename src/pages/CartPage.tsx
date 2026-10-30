import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ArrowRight, ShieldCheck, Truck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getCartItems, saveCartItems, CartItem } from '../lib/cart';
import airVentImg from '../assets/images/air_vent_mount.webp';

declare global {
  interface Window {
    dataLayer?: Record<string, any>[];
  }
}

export default function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());

  useEffect(() => {
    const syncCart = () => {
      setCartItems(getCartItems());
    };
    window.addEventListener('cartUpdated', syncCart);
    return () => window.removeEventListener('cartUpdated', syncCart);
  }, []);

  const updateQuantity = (id: string | number, delta: number) => {
    setCartItems(items => {
      const updated = items.map(item => {
        if (String(item.id) === String(id)) {
          const newQty = Math.max(1, item.quantity + delta);
          return { ...item, quantity: newQty };
        }
        return item;
      });
      saveCartItems(updated);
      return updated;
    });
  };

  const removeItem = (id: string | number) => {
    setCartItems(items => {
      const updated = items.filter(item => String(item.id) !== String(id));
      saveCartItems(updated);
      return updated;
    });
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

    setCartItems(items => {
      const existing = items.find(i => String(i.id) === String(standProduct.id));
      let updated: CartItem[];
      if (existing) {
        updated = items.map(i => String(i.id) === String(standProduct.id) ? { ...i, quantity: i.quantity + 1 } : i);
      } else {
        updated = [...items, standProduct];
      }
      saveCartItems(updated);
      return updated;
    });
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

  // Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const crossSubtotal = cartItems.reduce(
    (acc, item) => acc + ((item.originalPrice || Math.round(item.price / 0.78)) * item.quantity),
    0
  );
  const discount = Math.max(0, crossSubtotal - subtotal);
  const shipping = 0;
  const total = subtotal + shipping;

  const handleProceedToCheckout = () => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'begin_checkout',
      ecommerce: {
        value: total,
        currency: 'INR',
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

                {/* Smart Recommendation Upsell */}
                {hasChargerWithoutStand && (
                  <div className="bg-gradient-to-r from-[#0A1E3F] to-[#152B52] text-[#F4F0E6] rounded-xl p-3 border border-[#0A1E3F] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={airVentImg}
                        alt="Recommended Mount"
                        className="w-12 h-12 rounded-lg object-cover bg-white p-0.5 shrink-0"
                      />
                      <div>
                        <div className="inline-flex items-center gap-1 text-amber-400 text-[9px] font-bold uppercase tracking-widest mb-0.5">
                          <Sparkles className="w-2.5 h-2.5" /> Recommended Add-On
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold leading-tight">
                          Need a Mount for your Charging Pad?
                        </h4>
                        <p className="text-[11px] text-[#F4F0E6]/80">
                          Add our 360° Air Vent Holder Base for just <span className="font-bold text-white">₹299</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                      <Link
                        to="/category/stand-alone"
                        className="text-[10px] font-bold uppercase tracking-wider text-[#F4F0E6]/80 hover:text-white underline px-1.5 py-1"
                      >
                        View All
                      </Link>
                      <button
                        onClick={handleAddRecommendedStand}
                        className="bg-amber-400 hover:bg-amber-300 text-[#0A1E3F] px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1 cursor-pointer shrink-0 shadow-xs"
                      >
                        <Plus className="w-3 h-3" /> Add ₹299
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Col: Summary & Checkout */}
            <div className="w-full lg:w-[330px] xl:w-[350px] shrink-0 lg:sticky lg:top-16 space-y-2">

              {/* Order Summary */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3 sm:p-3.5 shadow-2xs">
                <h2 className="text-xs sm:text-sm font-bold text-[#0A1E3F] mb-2 uppercase tracking-wider pb-1.5 border-b border-[#E2DAC8]">Order Summary</h2>

                <div className="space-y-1.5 mb-2 text-xs">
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
                </div>

                <div className="border-t border-[#D6CDB8] pt-1.5 mb-2.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-[#0A1E3F] font-bold uppercase tracking-wider">Total</span>
                    <span className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-none">₹{total.toLocaleString()}</span>
                  </div>
                  <p className="text-right text-[9px] text-gray-500 mt-0.5">Includes GST</p>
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
    </div>
  );
}
