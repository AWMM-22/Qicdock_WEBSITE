import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, CreditCard, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getCartItems, saveCartItems, CartItem } from '../lib/cart';

declare global {
  interface Window {
    Razorpay: any;
    Cashfree: any;
    dataLayer?: Record<string, any>[];
  }
}

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<'razorpay' | 'cashfree'>('razorpay');

  const [addressDetails, setAddressDetails] = useState({
    fullName: '',
    email: user?.email || '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
    carBrand: '',
    carModel: '',
    modelYear: ''
  });

  // Sync cart items on external updates
  useEffect(() => {
    const syncCart = () => {
      setCartItems(getCartItems());
    };
    window.addEventListener('cartUpdated', syncCart);
    return () => window.removeEventListener('cartUpdated', syncCart);
  }, []);

  // Redirect to login if unauthenticated once auth finishes loading
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', { state: { from: location }, replace: true });
    }
  }, [authLoading, user, navigate, location]);

  // Pre-fill email & vehicle details
  useEffect(() => {
    let detectedBrand = '';
    let detectedModel = '';

    try {
      const rawVehicle = localStorage.getItem('qicdock_selected_vehicle');
      if (rawVehicle) {
        const parsed = JSON.parse(rawVehicle);
        detectedBrand = parsed?.brand || '';
        detectedModel = parsed?.model || '';
      }
    } catch {}

    if (!detectedBrand || !detectedModel) {
      const carMap = [
        { keyword: 'universal', brand: 'Universal', model: 'Universal Fit' },
        { keyword: 'fronx', brand: 'Maruti Suzuki', model: 'Fronx' },
        { keyword: 'baleno', brand: 'Maruti Suzuki', model: 'Baleno' },
        { keyword: 'swift', brand: 'Maruti Suzuki', model: 'Swift' },
        { keyword: 'dzire', brand: 'Maruti Suzuki', model: 'Dzire' },
        { keyword: 'ertiga', brand: 'Maruti Suzuki', model: 'Ertiga' },
        { keyword: '3xo', brand: 'Mahindra', model: 'XUV 3XO' },
        { keyword: 'glanza', brand: 'Toyota', model: 'Glanza' },
        { keyword: 'taisor', brand: 'Toyota', model: 'Urban Cruiser Taisor' },
      ];
      for (const item of cartItems) {
        const itemAny = item as any;
        const lowerName = `${item.name} ${item.variant || ''} ${itemAny.subtitle || ''}`.toLowerCase();
        const found = carMap.find(c => lowerName.includes(c.keyword));
        if (found) {
          detectedBrand = detectedBrand || found.brand;
          detectedModel = detectedModel || found.model;
          break;
        }
      }
    }

    setAddressDetails(prev => ({
      ...prev,
      email: prev.email || user?.email || '',
      carBrand: prev.carBrand || detectedBrand || 'Maruti Suzuki',
      carModel: prev.carModel || detectedModel || 'Fronx'
    }));
  }, [user, cartItems]);

  // Load Razorpay & Cashfree scripts on mount
  useEffect(() => {
    const rzpScript = document.createElement('script');
    rzpScript.src = 'https://checkout.razorpay.com/v1/checkout.js';
    rzpScript.async = true;
    document.body.appendChild(rzpScript);

    const cfScript = document.createElement('script');
    cfScript.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    cfScript.async = true;
    document.body.appendChild(cfScript);

    return () => {
      if (document.body.contains(rzpScript)) document.body.removeChild(rzpScript);
      if (document.body.contains(cfScript)) document.body.removeChild(cfScript);
    };
  }, []);

  const requiresVehicleDetails = cartItems.some(item => {
    const itemAny = item as any;
    const text = `${item.id} ${item.name} ${item.variant || ''} ${itemAny.subtitle || ''}`.toLowerCase();
    return (
      text.includes('3-in-1') ||
      text.includes('3 in 1') ||
      text.includes('5-in-1') ||
      text.includes('5 in 1') ||
      text.includes('vehicle-specific') ||
      text.includes('vehicle specific') ||
      text.includes('car combo') ||
      text.includes('combo-car-pad') ||
      text.includes('five-in-one')
    );
  });

  // Pricing Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const crossSubtotal = cartItems.reduce(
    (acc, item) => acc + ((item.originalPrice || Math.round(item.price / 0.78)) * item.quantity),
    0
  );
  const discount = Math.max(0, crossSubtotal - subtotal);
  const shipping = 0;
  const total = subtotal + shipping;

  const processOrderSuccess = async (paymentId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const customerEmail = addressDetails.email || user?.email || 'N/A';
      const shippingDetails = {
        name: addressDetails.fullName,
        email: customerEmail,
        phone: addressDetails.phone,
        addressLine: `${addressDetails.street}, ${addressDetails.city}`,
        city: addressDetails.city,
        state: addressDetails.state,
        pincode: addressDetails.pincode,
        country: 'India',
        carBrand: addressDetails.carBrand,
        carModel: addressDetails.carModel,
        modelYear: addressDetails.modelYear,
      };

      const res = await fetch('/api/confirm-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': session?.access_token ? `Bearer ${session.access_token}` : ''
        },
        body: JSON.stringify({
          paymentId,
          paymentGateway: paymentGateway === 'cashfree' ? 'Cashfree' : 'Razorpay',
          amount: total,
          email: customerEmail,
          items: cartItems,
          shippingDetails,
          addressDetails,
          userId: user?.id || 'guest',
          userEmail: customerEmail,
        })
      });

      const data = await res.json();

      if (!res.ok) {
        console.error('Server error confirming payment:', data.error);
      }

      const serverOrder = data.order || data.orderRecord;
      const srData = data.shiprocket || {};
      const orderRecord = {
        ...(serverOrder || {}),
        id: serverOrder?.id || paymentId || 'ORD_' + Math.random().toString(36).substr(2, 9).toUpperCase(),
        paymentId,
        paymentGateway: paymentGateway === 'cashfree' ? 'Cashfree' : 'Razorpay',
        user_id: user?.id || 'guest',
        email: customerEmail,
        user_email: customerEmail,
        amount: total,
        total: total,
        items: cartItems,
        shippingDetails: serverOrder?.shippingDetails || shippingDetails,
        address: addressDetails,
        status: serverOrder?.status || srData?.status || 'Processing',
        shiprocketOrderId: serverOrder?.shiprocketOrderId || srData?.shiprocketOrderId || null,
        shiprocketShipmentId: serverOrder?.shiprocketShipmentId || srData?.shiprocketShipmentId || null,
        awbCode: serverOrder?.awbCode || srData?.awbCode || null,
        courierName: serverOrder?.courierName || srData?.courierName || null,
        pickupStatus: serverOrder?.pickupStatus || srData?.pickupStatus || null,
        pickupScheduledDate: serverOrder?.pickupScheduledDate || srData?.pickupScheduledDate || null,
        trackingUrl: serverOrder?.trackingUrl || srData?.trackingUrl || null,
        date: serverOrder?.date || new Date().toISOString(),
        created_at: new Date().toISOString()
      };

      const existingOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      localStorage.setItem('quickdoc_orders', JSON.stringify([orderRecord, ...existingOrders]));

      setIsProcessing(false);
      setCartItems([]);
      saveCartItems([]);
      navigate('/thank-you', { state: { order: orderRecord, orderRecord }, replace: true });
    } catch (err) {
      console.error('Failed to process order success:', err);
      setIsProcessing(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !addressDetails.fullName ||
      !addressDetails.email ||
      !addressDetails.phone ||
      !addressDetails.street ||
      !addressDetails.city ||
      !addressDetails.state ||
      !addressDetails.pincode
    ) {
      alert('Please fill out all shipping address and contact fields before proceeding to payment.');
      return;
    }

    if (requiresVehicleDetails && !addressDetails.modelYear.trim()) {
      alert('Please enter your Vehicle Model Year (Compulsory for 3-in-1 / 5-in-1 Combos) before proceeding to payment.');
      return;
    }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'add_shipping_info',
      ecommerce: {
        value: total,
        currency: 'INR',
        payment_type: paymentGateway,
        items: cartItems.map(item => ({
          item_id: String(item.id),
          item_name: item.name,
          item_variant: item.variant || '',
          price: item.price,
          quantity: item.quantity
        }))
      }
    });

    setIsProcessing(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const authHeader = session?.access_token ? `Bearer ${session.access_token}` : '';

      if (paymentGateway === 'cashfree') {
        const orderResponse = await fetch('/api/create-cashfree-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': authHeader
          },
          body: JSON.stringify({
            amount: total,
            customerName: addressDetails.fullName,
            customerEmail: addressDetails.email || user?.email || 'customer@qicdock.com',
            customerPhone: addressDetails.phone,
            customerId: user?.id || 'guest_' + Date.now()
          })
        });

        const orderData = await orderResponse.json().catch(() => ({}));
        if (orderResponse.ok && orderData.payment_session_id && window.Cashfree) {
          const cashfree = window.Cashfree({
            mode: orderData.environment || 'production'
          });

          cashfree.checkout({
            paymentSessionId: orderData.payment_session_id,
            redirectTarget: '_modal'
          }).then((result: any) => {
            if (result.error) {
              console.error('Cashfree error:', result.error);
              alert(`Payment Failed: ${result.error.message || 'Transaction cancelled or failed'}`);
              setIsProcessing(false);
            }
            if (result.paymentDetails) {
              processOrderSuccess(orderData.order_id);
            }
          });
          return;
        } else {
          // If Cashfree is not configured in .env, seamlessly switch to Razorpay checkout instead of failing
          console.warn('Cashfree unavailable, falling back to Razorpay:', orderData.error);
          setPaymentGateway('razorpay');
        }
      }

      // Default: Razorpay Flow
      let rzpKey = (import.meta as any).env.VITE_RAZORPAY_KEY_ID || 'rzp_live_Se717N240N1cN0';

      if (!rzpKey) {
        alert('Razorpay Key not found in environment. Simulating successful test payment...');
        setTimeout(() => {
          processOrderSuccess('pay_simulated_' + Math.random().toString(36).substr(2, 9));
        }, 1500);
        return;
      }

      const orderResponse = await fetch('/api/create-razorpay-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({ amount: total })
      });

      let orderId = '';
      if (orderResponse.ok) {
        const orderData = await orderResponse.json();
        orderId = orderData.id;
        if (orderData.key_id) {
          rzpKey = orderData.key_id;
        }
      } else {
        console.warn('Backend failed to generate order_id, falling back to direct client-side checkout.');
      }

      const options: any = {
        key: rzpKey,
        amount: Math.round(total * 100),
        currency: 'INR',
        name: 'QICDOC',
        description: 'Automotive Accessories Checkout',
        image: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&q=80&w=200',
        handler: function (response: any) {
          processOrderSuccess(response.razorpay_payment_id);
        },
        prefill: {
          name: addressDetails.fullName,
          email: addressDetails.email || user?.email || '',
          contact: addressDetails.phone
        },
        notes: {
          address: `${addressDetails.street}, ${addressDetails.city}, ${addressDetails.state} - ${addressDetails.pincode}`,
          vehicle: requiresVehicleDetails
            ? `${addressDetails.carBrand} ${addressDetails.carModel} (${addressDetails.modelYear})`
            : 'N/A'
        },
        theme: {
          color: '#0A1E3F'
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(false);
          }
        }
      };

      if (orderId) {
        options.order_id = orderId;
      }

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        alert(`Payment Failed: ${response.error.description}`);
        setIsProcessing(false);
      });
      rzp.open();
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Error initializing checkout. Please check console.');
      setIsProcessing(false);
    }
  };

  if (cartItems.length === 0 && !isProcessing) {
    return (
      <div className="w-full bg-[#EBE5D9] py-6 px-3 sm:px-6 lg:px-10 font-['Ubuntu',sans-serif] min-h-[calc(100vh-80px)] flex items-center justify-center">
        <div className="max-w-md w-full bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-8 text-center shadow-2xs">
          <h1 className="text-2xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide mb-2">Your Cart is Empty</h1>
          <p className="text-xs text-gray-600 mb-5">Please add items to your cart before proceeding to checkout.</p>
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 bg-[#0A1E3F] text-[#F4F0E6] px-6 py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-[#152B52] transition-colors"
          >
            Back to Cart <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#EBE5D9] py-3 sm:py-4 px-3 sm:px-6 lg:px-10 font-['Ubuntu',sans-serif] min-h-[calc(100vh-80px)]">
      <div className="max-w-[1160px] mx-auto">

        {/* Compact Header */}
        <div className="mb-3 border-b border-[#D6CDB8] pb-2 flex items-center justify-between gap-2">
          <div>
            <Link
              to="/cart"
              className="text-[11px] font-bold text-gray-500 hover:text-[#0A1E3F] mb-0.5 flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" /> Back to Cart
            </Link>
            <div className="flex items-baseline gap-2">
              <h1 className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide leading-none">
                Checkout
              </h1>
              <span className="text-xs text-gray-600 font-medium">
                ({cartItems.reduce((acc, item) => acc + item.quantity, 0)} items)
              </span>
            </div>
          </div>
          <Link
            to="/cart"
            className="text-xs font-bold text-[#0A1E3F] hover:text-blue-600 transition-colors flex items-center gap-1 shrink-0"
          >
            Edit Cart <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 items-start">

          {/* Left Col: Shipping, Vehicle Details & Payment Gateway */}
          <div className="w-full lg:flex-1">
            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3 sm:p-4 shadow-2xs">
              <h2 className="text-sm sm:text-base font-bold text-[#0A1E3F] mb-2.5 pb-1.5 border-b border-[#E2DAC8] uppercase tracking-wider">
                Shipping Information
              </h2>

              <form onSubmit={handleCheckout} className="space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={addressDetails.fullName}
                      onChange={e => setAddressDetails(p => ({ ...p, fullName: e.target.value }))}
                      placeholder="John Doe"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={addressDetails.email}
                      onChange={e => setAddressDetails(p => ({ ...p, email: e.target.value }))}
                      placeholder="john@example.com"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={addressDetails.phone}
                      onChange={e => setAddressDetails(p => ({ ...p, phone: e.target.value }))}
                      placeholder="+91 9876543210"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">Street Address *</label>
                  <input
                    type="text"
                    required
                    value={addressDetails.street}
                    onChange={e => setAddressDetails(p => ({ ...p, street: e.target.value }))}
                    placeholder="House/Flat No., Building Name, Street"
                    className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">City *</label>
                    <input
                      type="text"
                      required
                      value={addressDetails.city}
                      onChange={e => setAddressDetails(p => ({ ...p, city: e.target.value }))}
                      placeholder="Mumbai"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">State *</label>
                    <input
                      type="text"
                      required
                      value={addressDetails.state}
                      onChange={e => setAddressDetails(p => ({ ...p, state: e.target.value }))}
                      placeholder="Maharashtra"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">PIN Code *</label>
                    <input
                      type="text"
                      required
                      value={addressDetails.pincode}
                      onChange={e => setAddressDetails(p => ({ ...p, pincode: e.target.value }))}
                      placeholder="400001"
                      className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                    />
                  </div>
                </div>

                {/* Vehicle Details Section for 3-in-1 / 5-in-1 Combos */}
                {requiresVehicleDetails && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#D6CDB8]">
                    <div className="flex items-center justify-between mb-1.5">
                      <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider flex items-center gap-1.5">
                        Vehicle Details (For Exact Fitment)
                      </h3>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                        Required for Combo
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                          Car Brand <span className="text-gray-500 font-normal">(Auto-filled)</span>
                        </label>
                        <input
                          type="text"
                          value={addressDetails.carBrand}
                          onChange={e => setAddressDetails(p => ({ ...p, carBrand: e.target.value }))}
                          placeholder="e.g. Maruti Suzuki"
                          className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0A1E3F]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                          Car Model <span className="text-gray-500 font-normal">(Auto-filled)</span>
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
          </div>

          {/* Right Col: Order Summary & Payment Action */}
          <div className="w-full lg:w-[330px] xl:w-[350px] shrink-0 lg:sticky lg:top-16 space-y-2">

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3 sm:p-3.5 shadow-2xs">
              <h2 className="text-xs sm:text-sm font-bold text-[#0A1E3F] mb-2 uppercase tracking-wider pb-1.5 border-b border-[#E2DAC8]">
                Order Summary
              </h2>

              {/* Compact Item List */}
              <div className="space-y-1.5 mb-2.5 max-h-40 overflow-y-auto pr-1 border-b border-[#E2DAC8] pb-2">
                {cartItems.map(item => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={item.image} alt={item.name} className="w-8 h-8 rounded object-cover border border-[#E2DAC8] shrink-0" />
                      <div className="truncate">
                        <p className="font-bold text-[#0A1E3F] truncate text-[11px] leading-tight">{item.name}</p>
                        <p className="text-[10px] text-gray-500">Qty: {item.quantity}</p>
                      </div>
                    </div>
                    <span className="font-bold text-[#0A1E3F] text-[11px] shrink-0">
                      ₹{(item.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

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
                  <span className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-none">
                    ₹{total.toLocaleString()}
                  </span>
                </div>
                <p className="text-right text-[9px] text-gray-500 mt-0.5">Includes GST</p>
              </div>

              <button
                id="checkout-action-btn"
                onClick={handleCheckout}
                disabled={isProcessing}
                className="w-full bg-[#0A1E3F] hover:bg-[#152B52] disabled:opacity-70 disabled:cursor-not-allowed text-[#F4F0E6] py-2 sm:py-2.5 rounded-lg font-bold uppercase tracking-widest text-xs transition-colors flex justify-center items-center gap-1.5 mb-1.5 cursor-pointer shadow-sm"
              >
                {isProcessing
                  ? 'Processing...'
                  : `Pay via ${paymentGateway === 'cashfree' ? 'Cashfree' : 'Razorpay'}`}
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

      </div>
    </div>
  );
}
