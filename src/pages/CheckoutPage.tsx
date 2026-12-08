import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Truck, CreditCard, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getCartItems, saveCartItems, CartItem } from '../lib/cart';
import { trackMetaInitiateCheckout } from '../tracking/qicdockPurchase';

declare global {
  interface Window {
    Razorpay: any;
    Cashfree: any;
    dataLayer?: Record<string, any>[];
  }
}

interface VehicleDetailRow {
  key: string;
  carBrand: string;
  carModel: string;
  modelYear: string;
}

const KNOWN_CARS = [
  { keyword: 'fronx', key: 'fronx', brand: 'Maruti Suzuki', model: 'Fronx' },
  { keyword: 'baleno', key: 'baleno', brand: 'Maruti Suzuki', model: 'Baleno' },
  { keyword: 'swift', key: 'swift', brand: 'Maruti Suzuki', model: 'Swift' },
  { keyword: 'dzire', key: 'dzire', brand: 'Maruti Suzuki', model: 'Dzire' },
  { keyword: 'ertiga', key: 'ertiga', brand: 'Maruti Suzuki', model: 'Ertiga' },
  { keyword: '3xo', key: '3xo', brand: 'Mahindra XUV', model: '3XO' },
  { keyword: 'glanza', key: 'glanza', brand: 'Toyota', model: 'Glanza' },
  { keyword: 'taisor', key: 'taisor', brand: 'Toyota', model: 'Taisor' },
  { keyword: 'universal', key: 'universal', brand: 'Universal Fit', model: 'Universal' },
];

function isItemRequiringVehicle(item: CartItem): boolean {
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
    text.includes('five-in-one') ||
    text.includes('qi2 dock')
  );
}

function extractVehicleFromItem(item: CartItem): { key: string; brand: string; model: string } | null {
  // 1. Parse the leading "<Model> (<Brand>)" prefix of item.variant before " with " or " — "
  // This avoids matching "Universal Centre Console Dock" in the included modules list.
  const rawVariant = (item.variant || '').trim();
  const variantPrefix = rawVariant.split(/\s+with\s+|\s+—\s+/i)[0].trim();
  const parenMatch = variantPrefix.match(/^([^(]+?)\s*\(([^)]+)\)$/);

  if (parenMatch) {
    const modelName = parenMatch[1].trim();
    const brandName = parenMatch[2].trim();
    const known = KNOWN_CARS.find(c => modelName.toLowerCase().includes(c.keyword));
    return {
      key: known ? known.key : `${brandName.toLowerCase()}-${modelName.toLowerCase()}`,
      brand: brandName,
      model: modelName,
    };
  }

  // 2. Fallback: inspect id, name, and variantPrefix (excluding module names like "Universal Centre Console Dock")
  const searchSource = `${item.id} ${item.name} ${variantPrefix}`
    .toLowerCase()
    .replace(/universal centre console dock/g, '')
    .replace(/universal center console dock/g, '');

  const matchedCar = KNOWN_CARS.find(c => searchSource.includes(c.keyword));
  if (matchedCar) {
    return {
      key: matchedCar.key,
      brand: matchedCar.brand,
      model: matchedCar.model,
    };
  }

  if (isItemRequiringVehicle(item)) {
    return {
      key: 'universal',
      brand: 'Universal Fit',
      model: 'Universal',
    };
  }

  return null;
}

function getChosenVariantLabel(item: CartItem): string {
  const idLower = String(item.id || '').toLowerCase();
  const nameLower = (item.name || '').toLowerCase();

  // Do not show Variant for Vehicle Specific products
  if (idLower.startsWith('vehicle-specific') || nameLower.includes('vehicle specific')) {
    return '';
  }

  // Only show Variant for 5-in-1, 3-in-1, and Home & Office combos
  const isEligibleCombo =
    idLower.includes('5-in-1') ||
    idLower.includes('5in1') ||
    idLower.includes('3-in-1') ||
    idLower.includes('3in1') ||
    idLower.includes('car-combo') ||
    idLower.includes('home-office') ||
    nameLower.includes('5-in-1') ||
    nameLower.includes('5 in 1') ||
    nameLower.includes('3-in-1') ||
    nameLower.includes('3 in 1') ||
    nameLower.includes('home and office') ||
    nameLower.includes('home & office');

  if (!isEligibleCombo) {
    return '';
  }

  const rawVariant = (item.variant || '').trim();
  const variantPrefix = rawVariant.split(/\s+with\s+|\s+—\s+/i)[0].trim();
  const parenMatch = variantPrefix.match(/^([^(]+?)\s*\(([^)]+)\)$/);
  if (parenMatch) {
    return parenMatch[1].trim();
  }
  const veh = extractVehicleFromItem(item);
  if (veh && isItemRequiringVehicle(item)) {
    return veh.model;
  }
  return rawVariant || '';
}

function buildVehicleRowsFromCart(items: CartItem[], existingRows: VehicleDetailRow[] = []): VehicleDetailRow[] {
  const detected: Array<{ key: string; brand: string; model: string }> = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    if (!isItemRequiringVehicle(item)) continue;
    const veh = extractVehicleFromItem(item);
    if (veh && !seenKeys.has(veh.key)) {
      seenKeys.add(veh.key);
      detected.push(veh);
    }
  }

  return detected.map(veh => {
    const existing = existingRows.find(r => r.key === veh.key);
    return {
      key: veh.key,
      carBrand: existing?.carBrand || veh.brand,
      carModel: existing?.carModel || veh.model,
      modelYear: existing?.modelYear || '',
    };
  });
}

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [cartItems, setCartItems] = useState<CartItem[]>(() => getCartItems());
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<'razorpay' | 'cashfree'>('razorpay');

  const [vehicleRows, setVehicleRows] = useState<VehicleDetailRow[]>(() =>
    buildVehicleRowsFromCart(getCartItems())
  );

  const [addressDetails, setAddressDetails] = useState({
    fullName: '',
    email: user?.email || '',
    phone: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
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

  // Sync email and auto-fill distinct vehicle rows based on actual cart items
  useEffect(() => {
    setVehicleRows(prev => buildVehicleRowsFromCart(cartItems, prev));
    setAddressDetails(prev => ({
      ...prev,
      email: prev.email || user?.email || '',
    }));
  }, [user, cartItems]);

  // Fire Meta Pixel InitiateCheckout once when the checkout / customer details page opens (live hosts only)
  const initiateCheckoutTrackedRef = useRef(false);
  useEffect(() => {
    if (!initiateCheckoutTrackedRef.current && cartItems.length > 0) {
      initiateCheckoutTrackedRef.current = true;
      trackMetaInitiateCheckout(cartItems);
    }
  }, [cartItems]);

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

  const requiresVehicleDetails = cartItems.some(isItemRequiringVehicle);

  // Pricing Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const crossSubtotal = cartItems.reduce(
    (acc, item) => acc + ((item.originalPrice || Math.round(item.price / 0.78)) * item.quantity),
    0
  );
  const discount = Math.max(0, crossSubtotal - subtotal);
  const shipping = 0;
  const total = subtotal + shipping;

  const formattedCarBrand =
    vehicleRows.length === 1
      ? vehicleRows[0].carBrand
      : vehicleRows.map(r => r.carBrand).join(', ');
  const formattedCarModel =
    vehicleRows.length === 1
      ? vehicleRows[0].carModel
      : vehicleRows.map(r => r.carModel).join(', ');
  const formattedModelYear =
    vehicleRows.length === 1
      ? vehicleRows[0].modelYear
      : vehicleRows.map(r => `${r.carModel}: ${r.modelYear}`).join(', ');

  const processOrderSuccess = async (
    paymentId: string,
    razorpayMeta?: { razorpay_order_id?: string; razorpay_signature?: string }
  ) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const customerEmail = addressDetails.email || user?.email || 'N/A';
      const activeItems = (cartItems && cartItems.length > 0 ? cartItems : getCartItems()).map(item => ({
        ...item,
      }));
      const activeSubtotal = activeItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
      const activeTotal = total > 0 ? total : activeSubtotal;

      const shippingDetails = {
        name: addressDetails.fullName,
        email: customerEmail,
        phone: addressDetails.phone,
        addressLine: `${addressDetails.street}, ${addressDetails.city}`,
        city: addressDetails.city,
        state: addressDetails.state,
        pincode: addressDetails.pincode,
        country: 'India',
        carBrand: requiresVehicleDetails ? formattedCarBrand : '',
        carModel: requiresVehicleDetails ? formattedCarModel : '',
        modelYear: requiresVehicleDetails ? formattedModelYear : '',
        vehicles: requiresVehicleDetails ? vehicleRows : [],
      };

      const res = await fetch('/api/confirm-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': session?.access_token ? `Bearer ${session.access_token}` : ''
        },
        body: JSON.stringify({
          paymentId,
          razorpay_payment_id: paymentId,
          razorpay_order_id: razorpayMeta?.razorpay_order_id,
          razorpay_signature: razorpayMeta?.razorpay_signature,
          razorpayOrderId: razorpayMeta?.razorpay_order_id,
          razorpaySignature: razorpayMeta?.razorpay_signature,
          paymentGateway: paymentGateway === 'cashfree' ? 'Cashfree' : 'Razorpay',
          amount: activeTotal,
          email: customerEmail,
          items: activeItems,
          shippingDetails,
          addressDetails,
          userId: user?.id || 'guest',
          userEmail: customerEmail,
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        console.error('Server error confirming payment:', data.error);
        alert(`Payment verification failed: ${data.error || 'Could not verify payment with gateway.'}`);
        setIsProcessing(false);
        return;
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
        amount: serverOrder?.amount ?? activeTotal,
        total: serverOrder?.total ?? serverOrder?.amount ?? activeTotal,
        items: serverOrder?.items || activeItems,
        shippingDetails: {
          ...(serverOrder?.shippingDetails || {}),
          ...shippingDetails,
        },
        address: addressDetails,
        status: serverOrder?.status || srData?.status || 'Processing',
        paymentReview: Boolean(data.paymentReview || serverOrder?.status === 'payment_review'),
        paymentReviewMessage:
          data.message ||
          (serverOrder?.status === 'payment_review'
            ? "Payment received, we're confirming your order — we'll contact you on WhatsApp"
            : null),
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

      try {
        sessionStorage.setItem('qicdock_last_placed_order', JSON.stringify(orderRecord));
        localStorage.setItem('qicdock_last_placed_order', JSON.stringify(orderRecord));
      } catch {}

      const existingOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const filteredExisting = Array.isArray(existingOrders)
        ? existingOrders.filter((o: any) => o && o.id !== orderRecord.id)
        : [];
      localStorage.setItem('quickdoc_orders', JSON.stringify([orderRecord, ...filteredExisting]));

      setIsProcessing(false);
      setCartItems([]);
      saveCartItems([]);
      navigate(`/thank-you?orderId=${encodeURIComponent(orderRecord.id)}`, {
        state: { order: orderRecord, orderRecord },
        replace: true
      });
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

    if (requiresVehicleDetails && vehicleRows.some(row => !row.modelYear.trim())) {
      alert('Please enter the Vehicle Model Year for all selected vehicles before proceeding to payment.');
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
            items: cartItems,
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
        body: JSON.stringify({ amount: total, items: cartItems })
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
          processOrderSuccess(response.razorpay_payment_id, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
        prefill: {
          name: addressDetails.fullName,
          email: addressDetails.email || user?.email || '',
          contact: addressDetails.phone
        },
        notes: {
          address: `${addressDetails.street}, ${addressDetails.city}, ${addressDetails.state} - ${addressDetails.pincode}`,
          vehicle: requiresVehicleDetails
            ? `${formattedCarBrand} ${formattedCarModel} (${formattedModelYear})`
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

                {/* Vehicle Details Section for 3-in-1 / 5-in-1 / Vehicle Specific Combos */}
                {requiresVehicleDetails && vehicleRows.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#D6CDB8]">
                    <div className="flex items-center justify-between mb-1.5">
                      <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider flex items-center gap-1.5">
                        Vehicle Details (For Exact Fitment)
                      </h3>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                        {vehicleRows.length > 1 ? `${vehicleRows.length} Vehicles Selected` : 'Required for Combo'}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {vehicleRows.map((row, idx) => (
                        <div
                          key={row.key}
                          className={
                            vehicleRows.length > 1
                              ? 'p-2.5 rounded-lg bg-[#EBE5D9]/50 border border-[#D6CDB8]'
                              : ''
                          }
                        >
                          {vehicleRows.length > 1 && (
                            <div className="text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider mb-1.5">
                              Vehicle {idx + 1} — {row.carModel}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-[#0A1E3F] uppercase tracking-wider pl-0.5 mb-0.5">
                                Car Brand <span className="text-gray-500 font-normal">(Auto-filled)</span>
                              </label>
                              <input
                                type="text"
                                value={row.carBrand}
                                onChange={e => {
                                  const val = e.target.value;
                                  setVehicleRows(prev =>
                                    prev.map((r, i) => (i === idx ? { ...r, carBrand: val } : r))
                                  );
                                }}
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
                                value={row.carModel}
                                onChange={e => {
                                  const val = e.target.value;
                                  setVehicleRows(prev =>
                                    prev.map((r, i) => (i === idx ? { ...r, carModel: val } : r))
                                  );
                                }}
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
                                value={row.modelYear}
                                onChange={e => {
                                  const val = e.target.value;
                                  setVehicleRows(prev =>
                                    prev.map((r, i) => (i === idx ? { ...r, modelYear: val } : r))
                                  );
                                }}
                                placeholder="e.g. 2024, 2025"
                                className="w-full bg-[#FAF7F0] border-2 border-[#0A1E3F] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-[#0A1E3F] focus:outline-none focus:ring-1 focus:ring-[#0A1E3F]/30 placeholder:text-gray-400 placeholder:font-normal"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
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

              {/* Item List with Full Name and Variant beside Qty */}
              <div className="space-y-2 mb-2.5 max-h-56 overflow-y-auto pr-1 border-b border-[#E2DAC8] pb-2">
                {cartItems.map(item => {
                  const chosenVariant = getChosenVariantLabel(item);
                  return (
                    <div key={item.id} className="flex items-start justify-between gap-2 text-xs">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-9 h-9 rounded object-cover border border-[#E2DAC8] shrink-0 mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#0A1E3F] text-[11px] leading-snug break-words">
                            {item.name}
                          </p>
                          <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5 text-[10px] text-gray-600">
                            <span>
                              Qty: <strong className="text-[#0A1E3F]">{item.quantity}</strong>
                            </span>
                            {chosenVariant && (
                              <span>
                                Variant: <strong className="text-[#0A1E3F]">{chosenVariant}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="font-bold text-[#0A1E3F] text-[11px] shrink-0 pt-0.5">
                        ₹{(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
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
