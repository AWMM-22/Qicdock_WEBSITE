import React, { useState, useEffect } from 'react';
import { Minus, Plus, Trash2, Tag, ShieldCheck, Truck, ArrowRight, Zap, CheckCircle2, CreditCard, Sparkles, Car } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCartItems, saveCartItems, getAppliedCoupon, setAppliedCoupon, clearAppliedCoupon } from '../lib/cart';
import { trackAddToCart as trackAnalyticsAddToCart, trackComboUpgrade } from '../lib/analytics';
import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import wallStandImg from '../assets/images/wall_stand_mount.webp';
import combinedImg from '../assets/images/3in1 copy.webp';
import fiveInOneImg from '../assets/images/5in1image.jpeg';
import fiveInOneCarousel1 from '../assets/images/5in1combo_carousal1.jpeg';
import mainCarousel4 from '../assets/images/main carousel 4.jpeg';
import mainCarousel2 from '../assets/images/main carousel 2 .png';
import homeOffice1 from '../assets/images/homeoffice1.jpeg';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

const loadCashfreeScript = () => {
  return new Promise((resolve) => {
    if ((window as any).Cashfree) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

export default function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [couponCode, setCouponCode] = useState(() => getAppliedCoupon());
  const [couponApplied, setCouponApplied] = useState(() => Boolean(getAppliedCoupon()));
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'CART' | 'ADDRESS' | 'SUCCESS'>('CART');
  const [paymentGateway, setPaymentGateway] = useState<'razorpay' | 'cashfree'>('cashfree');
  const [addressDetails, setAddressDetails] = useState({
    name: '',
    email: '',
    phone: '',
    addressLine: '',
    state: '',
    country: 'India',
    pincode: '',
    carBrand: '',
    carModel: '',
    modelYear: ''
  });
  const [cartItems, setCartItems] = useState<any[]>(() => {
    const saved = getCartItems();
    if (saved && saved.length > 0) return saved;
    return [
      {
        id: 1,
        name: 'Ultimate All-in-One Kit',
        variant: 'Charger + 5 Mounts',
        price: 2594,
        originalPrice: 3694,
        quantity: 1,
        image: combinedImg,
      },
      {
        id: 2,
        name: 'Car Pad Core Mount',
        variant: 'Universal Fit',
        price: 899,
        originalPrice: 1299,
        quantity: 1,
        image: centerMountImg,
      }
    ];
  });

  useEffect(() => {
    const saved = getCartItems();
    if (!saved || saved.length === 0) {
      saveCartItems(cartItems);
    }
  }, []);

  useEffect(() => {
    if (user?.email) {
      setAddressDetails(prev => ({
        ...prev,
        email: prev.email || user.email || ''
      }));
    }
  }, [user]);

  const handleQuantity = (id: any, delta: number) => {
    const updated = cartItems.map(item => {
      if (item.id === id) {
        const newQty = item.quantity + delta;
        return { ...item, quantity: newQty > 0 ? newQty : 1 };
      }
      return item;
    });
    setCartItems(updated);
    saveCartItems(updated);
  };

  const handleRemove = (id: any) => {
    const updated = cartItems.filter(item => item.id !== id);
    setCartItems(updated);
    saveCartItems(updated);
  };

  const applyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (code !== '') {
      setCouponApplied(true);
      setAppliedCoupon(code);
    }
  };

  const removeCoupon = () => {
    setCouponApplied(false);
    setCouponCode('');
    clearAppliedCoupon();
  };

  const isFiveInOneItem = (item: any) => {
    const text = `${item.id || ''} ${item.name || ''} ${item.variant || ''}`.toLowerCase();
    return (
      text.includes('5-in-1') ||
      text.includes('5 in 1') ||
      text.includes('5in1') ||
      text.includes('all-in-one') ||
      text.includes('all in one') ||
      text.includes('5 mounts') ||
      text.includes('5 stands')
    );
  };

  const isThreeInOneItem = (item: any) => {
    if (isFiveInOneItem(item)) return false;
    const text = `${item.id || ''} ${item.name || ''} ${item.variant || ''}`.toLowerCase();
    return (
      text.includes('3-in-1') ||
      text.includes('3 in 1') ||
      text.includes('3in1') ||
      text.includes('3 stands') ||
      text.includes('car combo')
    );
  };

  const isTwoInOneItem = (item: any) => {
    if (isFiveInOneItem(item) || isThreeInOneItem(item)) return false;
    const text = `${item.id || ''} ${item.name || ''} ${item.variant || ''}`.toLowerCase();
    return (
      text.includes('2-in-1') ||
      text.includes('2 in 1') ||
      text.includes('2in1') ||
      text.includes('home and office') ||
      text.includes('home-office') ||
      text.includes('2 stands')
    );
  };

  const getItemPageUrl = (item: any): string => {
    if (item.link) return item.link;
    if (isFiveInOneItem(item)) {
      return '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands';
    }
    if (isThreeInOneItem(item)) {
      return '/category/3-in-1-car-combo-25W-wireless-charger';
    }
    if (isTwoInOneItem(item)) {
      return '/category/home-and-office-combo-25W-wireless-charger';
    }
    const text = `${item.id || ''} ${item.name || ''} ${item.variant || ''}`.toLowerCase();
    if (text.includes('car specific') || text.includes('vehicle-specific')) {
      return '/category/vehicle-specific';
    }
    if (String(item.id).startsWith('car-')) {
      return `/product/${String(item.id).replace(/^car-/, '')}`;
    }
    return '/category';
  };

  const getItemDisplayImage = (item: any): string => {
    if (isFiveInOneItem(item)) return fiveInOneCarousel1;
    if (isThreeInOneItem(item)) return mainCarousel2;
    if (isTwoInOneItem(item)) return homeOffice1;
    return item.image;
  };

  const showFiveInOneRecommendation =
    cartItems.some((item) => isThreeInOneItem(item) || isTwoInOneItem(item)) &&
    !cartItems.some((item) => isFiveInOneItem(item));

  const requiresVehicleDetails = cartItems.some(
    (item) => isThreeInOneItem(item) || isFiveInOneItem(item)
  );

  const sellingSubtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const crossSubtotal = cartItems.reduce((acc, item) => {
    const crossPrice =
      item.originalPrice && item.originalPrice > item.price
        ? item.originalPrice
        : Math.round(item.price / 0.78);
    return acc + crossPrice * item.quantity;
  }, 0);
  const discount = Math.max(0, crossSubtotal - sellingSubtotal);
  const shipping = 0;
  const total = Math.max(0, sellingSubtotal + shipping);

  const processOrderSuccess = async (gateway: string, payId: string) => {
    let confirmedOrder: any = null;
    const customerEmail = (addressDetails.email || user?.email || "").trim();
    const accountEmail = (user?.email || addressDetails.email || "").trim();
    const enrichedShippingDetails = {
      ...addressDetails,
      email: customerEmail,
      userEmail: accountEmail,
    };

    try {
      const res = await fetch("/api/confirm-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: payId,
          paymentGateway: gateway,
          amount: total,
          email: customerEmail || accountEmail,
          userEmail: accountEmail,
          shippingDetails: enrichedShippingDetails,
          items: cartItems
        })
      });
      if (res.ok) {
        const data = await res.json();
        confirmedOrder = data.order;
      }
    } catch (e) {
      console.error("Failed to confirm payment / Shiprocket", e);
    }

    const orderRecord = {
      id: confirmedOrder?.id || `ord_${Date.now()}`,
      date: confirmedOrder?.date || new Date().toISOString(),
      email: customerEmail || accountEmail,
      userEmail: accountEmail,
      shippingDetails: enrichedShippingDetails,
      items: cartItems,
      total: total,
      status: confirmedOrder?.status || "Processing",
      paymentGateway: gateway,
      paymentId: payId,
      awbCode: confirmedOrder?.awbCode || null,
      courierName: confirmedOrder?.courierName || null,
      trackingUrl: confirmedOrder?.trackingUrl || null,
      shiprocketOrderId: confirmedOrder?.shiprocketOrderId || null,
      shiprocketShipmentId: confirmedOrder?.shiprocketShipmentId || null
    };
    const existingOrders = JSON.parse(localStorage.getItem("quickdoc_orders") || "[]");
    existingOrders.unshift(orderRecord);
    localStorage.setItem("quickdoc_orders", JSON.stringify(existingOrders));

    setCartItems([]);
    saveCartItems([]);
    setIsProcessing(false);
    navigate('/thank-you', { state: { order: orderRecord } });
  };

  const handleCheckout = async () => {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }

    if (checkoutStep === 'CART') {
      let detectedBrand = addressDetails.carBrand;
      let detectedModel = addressDetails.carModel;
      
      // Auto-detect from cart items or localStorage if not already set
      if (!detectedBrand || !detectedModel) {
        try {
          const storedVehicle = localStorage.getItem('qicdock_selected_vehicle');
          if (storedVehicle) {
            const parsed = JSON.parse(storedVehicle);
            if (parsed.brand) detectedBrand = detectedBrand || parsed.brand;
            if (parsed.model) detectedModel = detectedModel || parsed.model;
          }
        } catch (e) {}

        if (!detectedBrand || !detectedModel) {
          const carItem = cartItems.find(i => 
            i.name?.toLowerCase().includes('fronx') ||
            i.name?.toLowerCase().includes('baleno') ||
            i.name?.toLowerCase().includes('swift') ||
            i.name?.toLowerCase().includes('ertiga') ||
            i.name?.toLowerCase().includes('3xo') ||
            i.name?.toLowerCase().includes('glanza') ||
            i.name?.toLowerCase().includes('taisor') ||
            i.variant?.toLowerCase().includes('fronx') ||
            i.variant?.toLowerCase().includes('baleno')
          );
          if (carItem) {
            const lower = `${carItem.name} ${carItem.variant}`.toLowerCase();
            if (lower.includes('fronx')) { detectedBrand = 'Maruti Suzuki'; detectedModel = 'Fronx'; }
            else if (lower.includes('baleno')) { detectedBrand = 'Maruti Suzuki'; detectedModel = 'Baleno'; }
            else if (lower.includes('swift')) { detectedBrand = 'Maruti Suzuki'; detectedModel = 'Swift'; }
            else if (lower.includes('ertiga')) { detectedBrand = 'Maruti Suzuki'; detectedModel = 'Ertiga'; }
            else if (lower.includes('3xo')) { detectedBrand = 'Mahindra'; detectedModel = 'XUV 3XO'; }
            else if (lower.includes('glanza')) { detectedBrand = 'Toyota'; detectedModel = 'Glanza'; }
            else if (lower.includes('taisor')) { detectedBrand = 'Toyota'; detectedModel = 'Urban Cruiser Taisor'; }
          }
        }
      }

      // Default pre-fill if still empty
      if (!detectedBrand) detectedBrand = 'Maruti Suzuki';
      if (!detectedModel) detectedModel = 'Fronx';

      setAddressDetails(prev => ({
        ...prev,
        email: prev.email || user.email || '',
        carBrand: prev.carBrand || detectedBrand,
        carModel: prev.carModel || detectedModel
      }));

      try {
        const w = window as any;
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ ecommerce: null });
        w.dataLayer.push({
          event: 'begin_checkout',
          ecommerce: {
            currency: 'INR',
            value: total,
            items: cartItems.map(item => ({
              item_id: String(item.id || ''),
              item_name: String(item.name || ''),
              item_variant: String(item.variant || ''),
              price: Number(item.price) || 0,
              quantity: Number(item.quantity) || 1
            }))
          }
        });
      } catch (e) {}

      setCheckoutStep('ADDRESS');
      return;
    }

    // Basic validation before payment
    if (!addressDetails.name || !addressDetails.phone || !addressDetails.addressLine || !addressDetails.state || !addressDetails.pincode) {
      alert("Please fill in all required address fields");
      return;
    }

    if (requiresVehicleDetails && (!addressDetails.modelYear || !addressDetails.modelYear.trim())) {
      alert("Please enter your Car Model Year (Compulsory field for 100% Fit Guarantee)");
      return;
    }

    try {
      const w = window as any;
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ ecommerce: null });
      w.dataLayer.push({
        event: 'add_shipping_info',
        ecommerce: {
          currency: 'INR',
          value: total,
          payment_type: paymentGateway,
          items: cartItems.map(item => ({
            item_id: String(item.id || ''),
            item_name: String(item.name || ''),
            item_variant: String(item.variant || ''),
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1
          }))
        }
      });
    } catch (e) {}

    setIsProcessing(true);

    if (paymentGateway === 'razorpay') {
      try {
        const res = await loadRazorpayScript();
        
        if (!res) {
          alert("Razorpay SDK failed to load. Are you online?");
          setIsProcessing(false);
          return;
        }

        // Hit our own backend API to generate order
        const result = await fetch("/api/create-razorpay-order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: total,
          }),
        });

        if (!result.ok) {
          const errData = await result.json();
          throw new Error(errData.error || "Failed to create order on backend");
        }

        const { amount, id: order_id, currency, key_id } = await result.json();

        const options = {
          key: key_id,
          amount: amount.toString(),
          currency: currency,
          name: "QICDOCK",
          description: "Your Order",
          order_id: order_id,
          handler: function (response: any) {
            processOrderSuccess('Razorpay', response.razorpay_payment_id);
          },
          prefill: {
            name: addressDetails.name || user?.user_metadata?.full_name || "Customer",
            email: addressDetails.email || user?.email || "",
            contact: addressDetails.phone || "9999999999",
          },
          notes: {
            address: `${addressDetails.addressLine}, ${addressDetails.pincode}`,
          },
          theme: {
            color: "#0A1E3F",
          },
        };

        const paymentObject = new (window as any).Razorpay(options);
        
        paymentObject.on('payment.failed', function (response: any) {
          console.error("Payment Failed", response.error);
          alert(`Payment Failed: ${response.error.description}`);
          setIsProcessing(false);
        });

        paymentObject.open();

      } catch (err: any) {
        console.error(err);
        alert(err.message || "Something went wrong opening checkout!");
        setIsProcessing(false);
      }
    } else if (paymentGateway === 'cashfree') {
      try {
        const res = await loadCashfreeScript();
        
        if (!res) {
          alert("Cashfree SDK failed to load. Are you online?");
          setIsProcessing(false);
          return;
        }

        const result = await fetch("/api/create-cashfree-order", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: total,
            customerName: addressDetails.name,
            customerEmail: addressDetails.email,
            customerPhone: addressDetails.phone
          }),
        });

        if (!result.ok) {
          const errData = await result.json();
          throw new Error(errData.error || "Failed to create Cashfree order on backend");
        }

        const { payment_session_id, order_id, environment } = await result.json();

        const cashfree = (window as any).Cashfree({ mode: environment || "sandbox" });
        
        cashfree.checkout({
          paymentSessionId: payment_session_id,
          redirectTarget: "_modal"
        }).then((result: any) => {
          if (result.error) {
            console.error("Cashfree Payment Failed/Cancelled:", result.error);
            alert(`Cashfree Payment: ${result.error.message || "Cancelled or failed"}`);
            setIsProcessing(false);
          } else if (result.paymentDetails) {
            processOrderSuccess('Cashfree', order_id);
          } else if (result.redirect) {
            console.log("Cashfree redirecting...");
          } else {
            processOrderSuccess('Cashfree', order_id);
          }
        }).catch((err: any) => {
          console.error("Cashfree Checkout error:", err);
          setIsProcessing(false);
        });

      } catch (err: any) {
        console.error(err);
        alert(err.message || "Something went wrong opening Cashfree checkout!");
        setIsProcessing(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#EBE5D9] text-[#0A1E3F] pt-2 sm:pt-3 pb-6 sm:pb-8 px-3 sm:px-4 md:px-5 font-['Ubuntu']">
      <div className="max-w-[1060px] mx-auto">
        
        {/* Compact Header Bar */}
        {checkoutStep !== 'SUCCESS' && (
          <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#D6CDB8]/70">
            <Link to="/" className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]/80 hover:text-[#0A1E3F] transition-colors inline-flex items-center gap-1">
              ← Continue Shopping
            </Link>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase leading-none">
                Your Cart
              </h1>
            </div>
          </div>
        )}

        {checkoutStep === 'SUCCESS' ? (
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-5 sm:p-7 text-center flex flex-col items-center justify-center min-h-[30vh]">
            <div className="w-12 h-12 bg-green-500/10 rounded-full flex items-center justify-center mb-2.5">
              <CheckCircle2 className="w-6 h-6 text-green-500" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1.5 font-['Anton'] uppercase tracking-wide">Order Successful!</h2>
            <p className="text-xs sm:text-sm text-gray-700 font-medium mb-1">Thank you for your purchase.</p>
            <p className="text-xs text-gray-600 mb-4 max-w-md">Your payment has been verified and a confirmation email has been sent. <strong className="text-[#0A1E3F]">Your order will be received in 5 days.</strong></p>
            <Link to="/" className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] py-2 px-5 rounded-lg font-bold uppercase tracking-widest text-xs transition-colors">
              Return Home
            </Link>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-6 sm:p-8 text-center flex flex-col items-center justify-center min-h-[30vh]">
            <div className="w-12 h-12 bg-[#0A1E3F]/10 rounded-full flex items-center justify-center mb-3">
              <Trash2 className="w-6 h-6 text-[#0A1E3F]" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold mb-1.5">Your cart is empty</h2>
            <p className="text-xs text-gray-600 mb-4 max-w-md">Looks like you haven't added any products to your cart yet. Explore our high-performance charging solutions.</p>
            <Link to="/category" className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] py-2 px-5 rounded-lg font-bold uppercase tracking-widest text-xs transition-colors">
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-3 sm:gap-3.5 items-start">
            
            {/* Left Col: Cart Items or Address Form */}
            <div className="w-full lg:flex-1 space-y-2.5">
              
              {checkoutStep === 'CART' && (
                <>
                {/* Cart Items List */}
                <div className="space-y-2">
                  {cartItems.map((item) => (
                    <div key={item.id} className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-2 sm:p-2.5 flex flex-row items-center gap-2.5 relative group hover:border-[#0A1E3F]/40 transition-colors shadow-2xs">
                      
                      {/* Thumbnail */}
                      <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#EBE5D9] rounded-lg border border-[#D6CDB8] flex items-center justify-center overflow-hidden shrink-0 p-0">
                        <img src={getItemDisplayImage(item)} alt={item.name} loading="lazy" decoding="async" className="w-full h-full object-cover p-0 m-0" />
                      </div>

                      <div className="flex-1 min-w-0 pr-6 sm:pr-0">
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-0.5 sm:gap-2 mb-1">
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-bold text-[#0A1E3F] leading-tight truncate">{item.name}</h3>
                            <p className="text-[10px] sm:text-xs text-[#0A1E3F]/75 font-medium truncate">{item.variant}</p>
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            <div className="text-sm sm:text-base font-['Anton'] tracking-wide leading-none text-[#0A1E3F]">₹{(item.price * item.quantity).toLocaleString()}</div>
                            {item.originalPrice > item.price && (
                              <div className="text-[9px] text-gray-500 line-through mt-0.5">₹{(item.originalPrice * item.quantity).toLocaleString()}</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-1.5">
                          {/* Qty Selector */}
                          <div className="flex items-center bg-[#EBE5D9] border border-[#D6CDB8] rounded-md overflow-hidden h-6 sm:h-7">
                            <button 
                              onClick={() => handleQuantity(item.id, -1)}
                              className="w-6 sm:w-7 h-full flex items-center justify-center hover:bg-[#152B52]/10 text-gray-600 hover:text-[#0A1E3F] transition-colors"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                            <div className="w-7 sm:w-8 h-full flex items-center justify-center text-xs font-bold border-x border-[#D6CDB8]">
                              {item.quantity}
                            </div>
                            <button 
                              onClick={() => handleQuantity(item.id, 1)}
                              className="w-6 sm:w-7 h-full flex items-center justify-center hover:bg-[#152B52]/10 text-gray-600 hover:text-[#0A1E3F] transition-colors"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          </div>

                          {/* Bottom Right Actions: Remove + View Page */}
                          <div className="flex items-center gap-1.5">
                            <button 
                              onClick={() => handleRemove(item.id)}
                              className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md bg-[#152B52]/5 hover:bg-red-500/15 text-gray-500 hover:text-red-600 transition-colors cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            <Link
                              to={getItemPageUrl(item)}
                              className="inline-flex items-center gap-1 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-2.5 py-1 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors"
                            >
                              View Page
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Smart Mount Recommendation: shown only if user buys 3-in-1 or 2-in-1 */}
                {showFiveInOneRecommendation && (
                  <div className="bg-[#FAF7F0] border border-[#0A1E3F]/25 rounded-xl p-2.5 sm:p-3 space-y-2 shadow-2xs">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1 pb-1.5 border-b border-[#E2DAC8]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-[#0A1E3F] flex items-center justify-center text-[#F4F0E6] shrink-0">
                          <Sparkles className="w-3 h-3" />
                        </div>
                        <div>
                          <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wide leading-tight">
                            Smart Mount Recommendation
                          </h3>
                          <p className="text-[10px] text-gray-600 leading-tight">
                            Get the complete Car, Home & Office setup with the 5-in-1 Combo
                          </p>
                        </div>
                      </div>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 self-start sm:self-auto">
                        Save ₹821 (22% Off)
                      </span>
                    </div>

                    {/* 5-in-1 Combo Recommendation Card */}
                    <div className="bg-[#FAF7F0] border border-[#0A1E3F]/25 rounded-lg p-2 sm:p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-lg bg-white border border-[#E2DAC8] p-0 shrink-0 overflow-hidden flex items-center justify-center">
                          <img src={fiveInOneCarousel1} alt="5-in-1 Car Combo" loading="lazy" decoding="async" className="w-full h-full object-cover p-0 m-0" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-[#0A1E3F] leading-tight">5-in-1 Car Combo – 25W Wireless Charger</h4>
                          <p className="text-[10px] text-emerald-700 font-semibold leading-tight mt-0.5">
                            Includes 1 Charging Pad + All 5 Mounts (Car, Desk & Wall)
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs font-bold text-[#0A1E3F]">₹2,634</span>
                            <span className="text-[10px] text-gray-400 line-through">₹3,455</span>
                          </div>
                        </div>
                      </div>
                      <Link
                        to="/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands"
                        onClick={() => trackComboUpgrade('Cart Items', '5-in-1 Car Combo', 821)}
                        className="inline-flex items-center justify-center bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-3 py-1.5 rounded-md text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors text-center shrink-0"
                      >
                        View 5-in-1 Combo
                      </Link>
                    </div>
                  </div>
                )}
                </>
              )}

              {checkoutStep === 'ADDRESS' && (
                // Address Form
                <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3.5 sm:p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#E2DAC8]">
                    <h2 className="text-base font-bold font-['Anton'] uppercase tracking-wide">Shipping Address</h2>
                    <button 
                      onClick={() => setCheckoutStep('CART')}
                      className="text-[11px] font-bold uppercase tracking-widest text-gray-600 hover:text-[#0A1E3F] cursor-pointer"
                    >
                      Edit Cart
                    </button>
                  </div>

                  <form className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Full Name *</label>
                        <input 
                          type="text" required
                          value={addressDetails.name}
                          onChange={e => setAddressDetails(p => ({ ...p, name: e.target.value }))}
                          className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Phone Number *</label>
                        <input 
                          type="tel" required
                          value={addressDetails.phone}
                          onChange={e => setAddressDetails(p => ({ ...p, phone: e.target.value }))}
                          className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Email Address *</label>
                      <input 
                        type="email" required
                        value={addressDetails.email}
                        onChange={e => setAddressDetails(p => ({ ...p, email: e.target.value }))}
                        className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Address *</label>
                      <input 
                        type="text" required
                        value={addressDetails.addressLine}
                        onChange={e => setAddressDetails(p => ({ ...p, addressLine: e.target.value }))}
                        className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        placeholder="Street address, apartment, suite"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">State *</label>
                        <input 
                          type="text" required
                          value={addressDetails.state}
                          onChange={e => setAddressDetails(p => ({ ...p, state: e.target.value }))}
                          className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">PIN Code *</label>
                        <input 
                          type="text" required
                          value={addressDetails.pincode}
                          onChange={e => setAddressDetails(p => ({ ...p, pincode: e.target.value }))}
                          className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Country *</label>
                      <input 
                        type="text" required
                        value={addressDetails.country}
                        readOnly
                        className="w-full bg-[#EBE5D9]/50 border border-[#D6CDB8]/50 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium text-gray-500 cursor-not-allowed"
                      />
                    </div>

                    {/* Vehicle Fitment Section (Car Brand, Model, Model Year) - only for 3-in-1 and 5-in-1 combos */}
                    {requiresVehicleDetails && (
                      <div className="mt-2.5 pt-2 border-t border-[#D6CDB8] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Car className="w-3.5 h-3.5 text-[#0A1E3F]" />
                            <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider">
                              Vehicle Details (For 100% Fit Guarantee)
                            </h3>
                          </div>
                          <span className="text-[9px] font-bold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                            Fit Verified
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-600 leading-tight">
                          We customize the dock housing & connector harness to your vehicle console specifications.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                              Car Brand <span className="text-gray-400 font-normal">(Prefilled)</span>
                            </label>
                            <input 
                              type="text"
                              value={addressDetails.carBrand}
                              onChange={e => setAddressDetails(p => ({ ...p, carBrand: e.target.value }))}
                              placeholder="e.g. Maruti Suzuki, Toyota"
                              className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                              Car Model <span className="text-gray-400 font-normal">(Prefilled)</span>
                            </label>
                            <input 
                              type="text"
                              value={addressDetails.carModel}
                              onChange={e => setAddressDetails(p => ({ ...p, carModel: e.target.value }))}
                              placeholder="e.g. Fronx, Baleno, 3XO"
                              className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                              Model Year <span className="text-red-500 font-bold">* Compulsory</span>
                            </label>
                            <input 
                              type="text"
                              required
                              value={addressDetails.modelYear}
                              onChange={e => setAddressDetails(p => ({ ...p, modelYear: e.target.value }))}
                              placeholder="e.g. 2024, 2025"
                              className="w-full bg-[#FAF7F0] border-2 border-[#0A1E3F] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-[#0A1E3F] focus:outline-none focus:ring-1 focus:ring-[#0A1E3F]/30 placeholder:text-gray-400 placeholder:font-normal"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Payment Method Selector */}
                    <div className="mt-2.5 pt-2 border-t border-[#D6CDB8]">
                      <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#0A1E3F]" /> Select Payment Method
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {/* Razorpay Option */}
                        <div 
                          id="gateway-card-razorpay"
                          onClick={() => setPaymentGateway('razorpay')}
                          className={`cursor-pointer border-2 rounded-xl p-2 flex flex-col justify-between transition-all ${
                            paymentGateway === 'razorpay' 
                              ? 'border-[#0A1E3F] bg-[#0A1E3F]/5 shadow-2xs' 
                              : 'border-[#D6CDB8] bg-[#EBE5D9]/40 hover:border-gray-400'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <div className="flex items-center gap-1.5 font-bold text-[#0A1E3F] text-xs sm:text-sm">
                              <input 
                                type="radio" 
                                name="paymentGateway" 
                                value="razorpay" 
                                checked={paymentGateway === 'razorpay'} 
                                onChange={() => setPaymentGateway('razorpay')}
                                className="accent-[#0A1E3F] w-3.5 h-3.5"
                              />
                              Razorpay
                            </div>
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                              UPI / Cards
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-600 pl-5 leading-tight">
                            UPI (GPay, PhonePe), Credit/Debit Cards & Netbanking.
                          </p>
                        </div>

                        {/* Cashfree Option */}
                        <div 
                          id="gateway-card-cashfree"
                          onClick={() => setPaymentGateway('cashfree')}
                          className={`cursor-pointer border-2 rounded-xl p-2 flex flex-col justify-between transition-all ${
                            paymentGateway === 'cashfree' 
                              ? 'border-[#0A1E3F] bg-[#0A1E3F]/5 shadow-2xs' 
                              : 'border-[#D6CDB8] bg-[#EBE5D9]/40 hover:border-gray-400'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <div className="flex items-center gap-1.5 font-bold text-[#0A1E3F] text-xs sm:text-sm">
                              <input 
                                type="radio" 
                                name="paymentGateway" 
                                value="cashfree" 
                                checked={paymentGateway === 'cashfree'} 
                                onChange={() => setPaymentGateway('cashfree')}
                                className="accent-[#0A1E3F] w-3.5 h-3.5"
                              />
                              Cashfree
                            </div>
                            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">
                              UPI / Cards
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-600 pl-5 leading-tight">
                            Fast checkout via UPI, Cards & Netbanking.
                          </p>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              )}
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
                    <span>Discount (22% Off)</span>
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
                  onClick={handleCheckout}
                  disabled={isProcessing}
                  className="w-full bg-[#0A1E3F] hover:bg-[#152B52] disabled:opacity-70 disabled:cursor-not-allowed text-[#F4F0E6] py-2 sm:py-2.5 rounded-lg font-bold uppercase tracking-widest text-xs transition-colors flex justify-center items-center gap-1.5 mb-1.5 cursor-pointer shadow-sm"
                >
                  {isProcessing ? 'Processing...' : checkoutStep === 'CART' ? 'Proceed to Checkout' : `Pay via ${paymentGateway === 'cashfree' ? 'Cashfree' : 'Razorpay'}`}
                  {!isProcessing && <ArrowRight className="w-3.5 h-3.5" />}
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
