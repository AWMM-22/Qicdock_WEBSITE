import React, { useEffect } from 'react';
import { CheckCircle2, Package, ArrowRight, ShoppingBag, Truck, MapPin } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export default function ThankYouPage() {
  const location = useLocation();
  const stateOrder = (location.state as any)?.order;

  const latestOrder = React.useMemo(() => {
    try {
      const rawOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const cleanedOrders = Array.isArray(rawOrders)
        ? rawOrders.filter((o: any) => Number(o?.total ?? o?.amount ?? 0) >= 1)
        : [];
      if (cleanedOrders.length !== rawOrders.length) {
        localStorage.setItem('quickdoc_orders', JSON.stringify(cleanedOrders));
      }
      if (stateOrder && Number(stateOrder.total ?? stateOrder.amount ?? 0) >= 1) {
        return stateOrder;
      }
      return cleanedOrders[0] || null;
    } catch {
      return stateOrder || null;
    }
  }, [stateOrder]);

  useEffect(() => {
    window.scrollTo(0, 0);

    if (latestOrder?.id) {
      try {
        const storageKey = `qicdock_dl_purchased_${latestOrder.id}`;
        if (!sessionStorage.getItem(storageKey)) {
          const w = window as any;
          w.dataLayer = w.dataLayer || [];
          w.dataLayer.push({ ecommerce: null });
          w.dataLayer.push({
            event: 'purchase',
            ecommerce: {
              transaction_id: String(latestOrder.id),
              value: Number(latestOrder.total ?? latestOrder.amount) || 0,
              currency: 'INR',
              items: Array.isArray(latestOrder.items)
                ? latestOrder.items.map((item: any) => ({
                    item_id: String(item.id || ''),
                    item_name: String(item.name || ''),
                    item_variant: String(item.variant || ''),
                    price: Number(item.price) || 0,
                    quantity: Number(item.quantity) || 1,
                  }))
                : [],
            },
          });
          sessionStorage.setItem(storageKey, '1');
        }
      } catch (e) {}
    }
  }, [latestOrder]);

  const awb = latestOrder?.awbCode || latestOrder?.awb_code;
  const validAwb = awb && !['0', 'null', 'undefined'].includes(String(awb).trim().toLowerCase()) ? String(awb).trim() : null;
  const courier = latestOrder?.courierName || latestOrder?.courier_name;
  const validCourier = courier && !['0', 'null', 'undefined'].includes(String(courier).trim().toLowerCase()) ? String(courier).trim() : null;
  const srStatus = latestOrder?.status || 'Processing';

  return (
    <div className="min-h-[75vh] bg-[#EBE5D9] text-[#0A1E3F] py-8 sm:py-14 px-3 sm:px-4 md:px-5 font-['Ubuntu'] flex items-center justify-center">
      <div className="max-w-[620px] w-full mx-auto">
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-6 sm:p-9 text-center flex flex-col items-center justify-center shadow-sm">
          <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>

          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-emerald-700 mb-1">
            Order Confirmed &amp; Dispatched to Fulfillment
          </p>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-2.5 leading-tight">
            Thank You For Your Purchase!
          </h1>

          <p className="text-xs sm:text-sm text-[#0A1E3F]/80 max-w-md leading-relaxed mb-5">
            Your payment has been verified and your order is synced with our Shiprocket logistics network.{' '}
            <strong className="text-[#0A1E3F]">Estimated delivery within 3–5 business days.</strong>
          </p>

          {latestOrder?.id && (
            <div className="w-full space-y-3 mb-6 text-left">
              {/* Order Reference & Amount */}
              <div className="w-full bg-[#EBE5D9]/65 border border-[#D6CDB8] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                    Order Reference
                  </span>
                  <span className="font-bold font-mono text-[#0A1E3F]">{latestOrder.id}</span>
                </div>
                <div className="text-right">
                  <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                    Amount Paid
                  </span>
                  <span className="font-['Anton'] text-sm sm:text-base tracking-wide text-[#0A1E3F]">
                    ₹{Number(latestOrder.total ?? latestOrder.amount ?? 0).toLocaleString('en-IN')}
                  </span>
                </div>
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

              {/* Items Summary */}
              {Array.isArray(latestOrder.items) && latestOrder.items.length > 0 && (
                <div className="w-full bg-white border border-[#E2DAC8] rounded-xl p-3.5 space-y-2 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                    Items Ordered
                  </span>
                  {latestOrder.items.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-2 py-1 border-b border-gray-100 last:border-0">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0A1E3F] truncate">{item.name}</p>
                        {item.variant && (
                          <p className="text-[11px] text-blue-700 font-medium truncate">{item.variant}</p>
                        )}
                      </div>
                      <span className="font-bold text-[#0A1E3F] shrink-0">
                        x{item.quantity || 1} • ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Shipping Address */}
              {latestOrder.shippingDetails && (
                <div className="w-full bg-white border border-[#E2DAC8] rounded-xl p-3.5 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1 mb-1">
                    <MapPin className="w-3 h-3 text-[#0A1E3F]" /> Delivering To
                  </span>
                  <p className="font-bold text-[#0A1E3F]">{latestOrder.shippingDetails.name}</p>
                  <p className="text-gray-600 text-[11px]">
                    {latestOrder.shippingDetails.addressLine}, {latestOrder.shippingDetails.state} - {latestOrder.shippingDetails.pincode} • Phone: {latestOrder.shippingDetails.phone}
                  </p>
                  {latestOrder.shippingDetails.carModel && (
                    <p className="text-[11px] font-bold text-[#0A1E3F] mt-1">
                      Vehicle Fitment: {latestOrder.shippingDetails.carBrand} {latestOrder.shippingDetails.carModel}
                      {latestOrder.shippingDetails.modelYear ? ` (${latestOrder.shippingDetails.modelYear})` : ''}
                    </p>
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
