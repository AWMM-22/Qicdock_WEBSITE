import React, { useEffect } from 'react';
import { CheckCircle2, Package, ArrowRight, ShoppingBag } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export default function ThankYouPage() {
  const location = useLocation();
  const stateOrder = (location.state as any)?.order;

  const latestOrder = React.useMemo(() => {
    // Clean up any leftover ₹5 test orders from localStorage
    try {
      const rawOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const cleanedOrders = Array.isArray(rawOrders)
        ? rawOrders.filter((o: any) => Number(o?.total ?? o?.amount ?? 0) > 10)
        : [];
      if (cleanedOrders.length !== rawOrders.length) {
        localStorage.setItem('quickdoc_orders', JSON.stringify(cleanedOrders));
      }
    } catch {}

    if (stateOrder && Number(stateOrder.total ?? stateOrder.amount ?? 0) > 10) {
      return stateOrder;
    }
    return null;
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
              value: Number(latestOrder.total) || 0,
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

  return (
    <div className="min-h-[75vh] bg-[#EBE5D9] text-[#0A1E3F] py-8 sm:py-14 px-3 sm:px-4 md:px-5 font-['Ubuntu'] flex items-center justify-center">
      <div className="max-w-[580px] w-full mx-auto">
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-6 sm:p-10 text-center flex flex-col items-center justify-center shadow-sm">
          <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>

          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-emerald-700 mb-1">
            Order Confirmed
          </p>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-2.5 leading-tight">
            Thank You For Your Purchase!
          </h1>

          <p className="text-xs sm:text-sm text-[#0A1E3F]/80 max-w-md leading-relaxed mb-5">
            Your payment has been verified and your order is now being processed. A confirmation email has been sent to you.{' '}
            <strong className="text-[#0A1E3F]">Your order will be delivered within 5 days.</strong>
          </p>

          {latestOrder?.id && (
            <div className="w-full bg-[#EBE5D9]/65 border border-[#D6CDB8] rounded-xl px-4 py-3 mb-6 text-left flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                  Order Reference
                </span>
                <span className="font-bold text-[#0A1E3F]">{latestOrder.id}</span>
              </div>
              {typeof latestOrder.total === 'number' && (
                <div className="text-right">
                  <span className="text-[#0A1E3F]/60 block text-[10px] uppercase tracking-wider font-bold">
                    Amount Paid
                  </span>
                  <span className="font-['Anton'] text-sm sm:text-base tracking-wide text-[#0A1E3F]">
                    ₹{latestOrder.total.toLocaleString('en-IN')}
                  </span>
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
              Back to Orders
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
