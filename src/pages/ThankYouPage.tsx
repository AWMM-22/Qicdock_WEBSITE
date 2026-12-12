import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package, ArrowRight, ShoppingBag, Truck, MapPin } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getCartItems, CartItem } from '../lib/cart';
import { useTrackPurchase } from '../tracking/qicdockPurchase';

function extractChosenVariantLabel(item: any): string {
  const idLower = String(item?.id || '').toLowerCase();
  const nameLower = String(item?.name || '').toLowerCase();

  // Omit Variant badge for Vehicle Specific products (car name is already in item.name)
  if (idLower.startsWith('vehicle-specific') || nameLower.includes('vehicle specific')) {
    return '';
  }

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

  const rawVariant = String(item?.variant || '').trim();
  const variantPrefix = rawVariant.split(/\s+with\s+|\s+—\s+/i)[0].trim();
  const parenMatch = variantPrefix.match(/^([^(]+?)\s*\(([^)]+)\)$/);
  if (parenMatch) {
    return parenMatch[1].trim();
  }

  return rawVariant;
}

export default function ThankYouPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const stateOrder = (location.state as any)?.order || (location.state as any)?.orderRecord || null;
  const urlOrderId = searchParams.get('orderId') || '';

  const [fetchedOrder, setFetchedOrder] = useState<any | null>(null);
  const [liveCartItems, setLiveCartItems] = useState<CartItem[]>(() => getCartItems());

  useEffect(() => {
    const syncCart = () => setLiveCartItems(getCartItems());
    window.addEventListener('cartUpdated', syncCart);
    return () => window.removeEventListener('cartUpdated', syncCart);
  }, []);

  // If urlOrderId is provided and not yet in state, also fetch from backend to guarantee fresh dynamic items
  useEffect(() => {
    if (!urlOrderId) return;
    if (stateOrder && String(stateOrder.id) === urlOrderId) return;

    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        const headers: Record<string, string> = {};
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
        return fetch(`/api/orders?orderIds=${encodeURIComponent(urlOrderId)}`, { headers });
      })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          const matched = data.find((o: any) => String(o?.id) === urlOrderId) || data[0];
          if (matched) {
            setFetchedOrder(matched);
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [urlOrderId, stateOrder]);

  const latestOrder = React.useMemo(() => {
    // 1. Direct navigation state from CheckoutPage
    if (stateOrder && Array.isArray(stateOrder.items) && stateOrder.items.length > 0) {
      return stateOrder;
    }

    // 2. Fetched order matching ?orderId=
    if (fetchedOrder && Array.isArray(fetchedOrder.items) && fetchedOrder.items.length > 0) {
      return fetchedOrder;
    }

    // 3. Dedicated last placed order saved during processOrderSuccess
    try {
      const sessionLast = sessionStorage.getItem('qicdock_last_placed_order');
      if (sessionLast) {
        const parsed = JSON.parse(sessionLast);
        if (!urlOrderId || String(parsed?.id) === urlOrderId) {
          if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
            return parsed;
          }
        }
      }
      const localLast = localStorage.getItem('qicdock_last_placed_order');
      if (localLast) {
        const parsed = JSON.parse(localLast);
        if (!urlOrderId || String(parsed?.id) === urlOrderId) {
          if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
            return parsed;
          }
        }
      }
    } catch {}

    // 4. If user currently has items in their cart and opened /thank-you directly without placing an order
    if (!urlOrderId && liveCartItems.length > 0) {
      const cartTotal = liveCartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      return {
        id: 'PREVIEW_CART',
        total: cartTotal,
        amount: cartTotal,
        status: 'Processing',
        items: liveCartItems,
        shippingDetails: null,
      };
    }

    // 5. Fallback to stored orders in quickdoc_orders (matched by urlOrderId or current user's email)
    try {
      const rawOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const cleanedOrders = Array.isArray(rawOrders)
        ? rawOrders.filter((o: any) => Number(o?.total ?? o?.amount ?? 0) >= 1)
        : [];

      if (urlOrderId) {
        const byId = cleanedOrders.find((o: any) => String(o?.id) === urlOrderId);
        if (byId) return byId;
      }

      const userEmail = (user?.email || '').trim().toLowerCase();
      const userOrders = userEmail
        ? cleanedOrders.filter((o: any) => {
            const oEmail = String(
              o?.email || o?.user_email || o?.shippingDetails?.email || ''
            )
              .trim()
              .toLowerCase();
            return !oEmail || oEmail === userEmail;
          })
        : cleanedOrders;

      return userOrders[0] || cleanedOrders[0] || null;
    } catch {
      return stateOrder || null;
    }
  }, [stateOrder, fetchedOrder, urlOrderId, liveCartItems, user?.email]);

  // Unified browser Purchase tracking (Meta Pixel + GA4 dataLayer, once per order, live hosts only)
  useTrackPurchase(latestOrder, urlOrderId);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [latestOrder]);

  const awb = latestOrder?.awbCode || latestOrder?.awb_code;
  const validAwb =
    awb && !['0', 'null', 'undefined'].includes(String(awb).trim().toLowerCase())
      ? String(awb).trim()
      : null;
  const courier = latestOrder?.courierName || latestOrder?.courier_name;
  const validCourier =
    courier && !['0', 'null', 'undefined'].includes(String(courier).trim().toLowerCase())
      ? String(courier).trim()
      : null;
  const srStatus = latestOrder?.status || 'Processing';
  const vehiclesList: Array<{ carBrand: string; carModel: string; modelYear?: string }> =
    Array.isArray(latestOrder?.shippingDetails?.vehicles) &&
    latestOrder.shippingDetails.vehicles.length > 0
      ? latestOrder.shippingDetails.vehicles
      : [];

  return (
    <div className="min-h-[75vh] bg-[#EBE5D9] text-[#0A1E3F] py-8 sm:py-14 px-3 sm:px-4 md:px-5 font-['Ubuntu'] flex items-center justify-center">
      <div className="max-w-[620px] w-full mx-auto">
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-6 sm:p-9 text-center flex flex-col items-center justify-center shadow-sm">
          <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>

          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-emerald-700 mb-1">
            {srStatus === 'payment_review'
              ? 'Payment Received — Order Under Confirmation'
              : 'Order Confirmed & Dispatched to Fulfillment'}
          </p>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-2.5 leading-tight">
            Thank You For Your Purchase!
          </h1>

          {srStatus === 'payment_review' ? (
            <p className="text-xs sm:text-sm text-[#0A1E3F] bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 max-w-md leading-relaxed mb-5 font-medium">
              {latestOrder?.paymentReviewMessage ||
                "Payment received, we're confirming your order — we'll contact you on WhatsApp"}
            </p>
          ) : (
            <p className="text-xs sm:text-sm text-[#0A1E3F]/80 max-w-md leading-relaxed mb-5">
              Your payment has been verified and your order is synced with our Shiprocket logistics network.{' '}
              <strong className="text-[#0A1E3F]">Estimated delivery within 3–5 business days.</strong>
            </p>
          )}

          {latestOrder && (
            <div className="w-full space-y-3 mb-6 text-left">
              {/* Order Reference & Amount */}
              <div className="w-full bg-[#EBE5D9]/65 border border-[#D6CDB8] rounded-xl px-4 py-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                      Order Reference
                    </span>
                    <span className="font-bold font-mono text-[#0A1E3F]">
                      {latestOrder.id === 'PREVIEW_CART' ? 'Pending Checkout' : latestOrder.id}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                      {latestOrder.paymentGateway === 'COD' || latestOrder.paymentMethod === 'cod'
                        ? 'Payable on Delivery (COD)'
                        : 'Amount Paid'}
                    </span>
                    <span className="font-['Anton'] text-sm sm:text-base tracking-wide text-[#0A1E3F] tabular-nums">
                      ₹{Number(latestOrder.total ?? latestOrder.amount ?? 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
                {(latestOrder.couponCode || Number(latestOrder.prepaidDiscount || 0) > 0) && (
                  <div className="pt-2 border-t border-[#D6CDB8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-800 font-medium">
                    <span>
                      {latestOrder.couponCode
                        ? `Coupon ${latestOrder.couponCode} (-₹${Number(latestOrder.couponDiscount || 0).toLocaleString('en-IN')})`
                        : ''}
                    </span>
                    <span>
                      {Number(latestOrder.prepaidDiscount || 0) > 0
                        ? `Prepaid 2% Discount (-₹${Number(latestOrder.prepaidDiscount).toLocaleString('en-IN')})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Shiprocket Live Dispatch Info */}
              <div className="w-full bg-emerald-50/80 border border-emerald-200 rounded-xl px-4 py-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-emerald-700" />
                    Shiprocket Status:
                  </span>
                  <span className="bg-emerald-700 text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider">
                    {srStatus}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-emerald-800 pt-1">
                  <span>
                    Courier Partner: <strong>{validCourier || 'Shiprocket Express (Assigning Courier)'}</strong>
                  </span>
                  {validAwb ? (
                    <span className="font-mono font-bold">AWB: {validAwb}</span>
                  ) : (
                    <span>AWB Tracking ID will update automatically upon dispatch</span>
                  )}
                </div>
              </div>

              {/* Dynamic Items Ordered Summary */}
              {Array.isArray(latestOrder.items) && latestOrder.items.length > 0 && (
                <div className="w-full bg-white border border-[#E2DAC8] rounded-xl p-3.5 space-y-2.5 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                    Items Ordered ({latestOrder.items.reduce((sum: number, i: any) => sum + (Number(i.quantity) || 1), 0)})
                  </span>
                  {latestOrder.items.map((item: any, idx: number) => {
                    const chosenVariant = extractChosenVariantLabel(item);
                    const qty = Number(item.quantity) || 1;
                    const lineTotal = (Number(item.price) || 0) * qty;

                    return (
                      <div
                        key={item.id ? `${item.id}_${idx}` : idx}
                        className="flex items-start justify-between gap-3 py-1.5 border-b border-gray-100 last:border-0"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-10 h-10 rounded-lg object-cover border border-[#E2DAC8] shrink-0 mt-0.5 bg-[#FAF7F0]"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[#0A1E3F] leading-snug break-words">
                              {item.name}
                            </p>
                            <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-gray-600">
                              <span>
                                Qty: <strong className="text-[#0A1E3F]">{qty}</strong>
                              </span>
                              {chosenVariant && (
                                <span>
                                  Variant: <strong className="text-[#0A1E3F]">{chosenVariant}</strong>
                                </span>
                              )}
                            </div>
                            {item.variant && (
                              <p className="text-[10px] text-blue-700 font-medium leading-snug mt-0.5 break-words">
                                {item.variant}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-bold text-[#0A1E3F] shrink-0 pt-0.5">
                          ₹{lineTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Shipping Address & Dynamic Vehicle Fitment */}
              {latestOrder.shippingDetails && (
                <div className="w-full bg-white border border-[#E2DAC8] rounded-xl p-3.5 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1 mb-1">
                    <MapPin className="w-3 h-3 text-[#0A1E3F]" /> Delivering To
                  </span>
                  <p className="font-bold text-[#0A1E3F]">{latestOrder.shippingDetails.name}</p>
                  <p className="text-gray-600 text-[11px]">
                    {latestOrder.shippingDetails.addressLine}, {latestOrder.shippingDetails.state} -{' '}
                    {latestOrder.shippingDetails.pincode} • Phone: {latestOrder.shippingDetails.phone}
                  </p>
                  {vehiclesList.length > 1 ? (
                    <div className="mt-1.5 pt-1.5 border-t border-gray-100 space-y-0.5">
                      {vehiclesList.map((veh, vIdx) => (
                        <p key={vIdx} className="text-[11px] font-bold text-[#0A1E3F]">
                          Vehicle {vIdx + 1}: {veh.carBrand} {veh.carModel}
                          {veh.modelYear ? ` (${veh.modelYear})` : ''}
                        </p>
                      ))}
                    </div>
                  ) : (
                    latestOrder.shippingDetails.carModel && (
                      <p className="text-[11px] font-bold text-[#0A1E3F] mt-1">
                        Vehicle Fitment: {latestOrder.shippingDetails.carBrand}{' '}
                        {latestOrder.shippingDetails.carModel}
                        {latestOrder.shippingDetails.modelYear
                          ? ` (${latestOrder.shippingDetails.modelYear})`
                          : ''}
                      </p>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
            <Link
              to="/orders"
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] py-3 px-6 rounded-xl font-bold uppercase tracking-widest text-xs transition-colors shadow-xs"
            >
              <Package className="w-4 h-4" />
              Track Order in My Orders
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#EBE5D9] hover:bg-[#E2DAC8] text-[#0A1E3F] border border-[#D6CDB8] py-3 px-5 rounded-xl font-bold uppercase tracking-widest text-xs transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
