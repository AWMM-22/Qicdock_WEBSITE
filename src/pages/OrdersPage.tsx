import React, { useEffect, useState } from 'react';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  X,
  MapPin,
  AlertCircle,
  Copy,
  Check,
  Calendar,
  Car,
  ShieldCheck,
  CreditCard,
  Box,
  ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

/**
 * Clean out placeholder values that Shiprocket or legacy localStorage might have stored
 */
function cleanField(val: any): string | null {
  if (!val) return null;
  const s = String(val).trim();
  const lower = s.toLowerCase();
  if (
    !s ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === '0' ||
    lower === 'pending' ||
    lower.includes('assigning') ||
    lower.includes('pending')
  ) {
    return null;
  }
  return s;
}

/**
 * Clean status field without stripping valid Shiprocket statuses like "Pickup Pending"
 */
function cleanStatusField(val: any): string | null {
  if (!val) return null;
  const s = String(val).trim();
  const lower = s.toLowerCase();
  if (
    !s ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'none' ||
    lower === 'n/a' ||
    lower === 'na' ||
    lower === '0' ||
    lower === 'upcoming'
  ) {
    return null;
  }
  return s;
}

/**
 * Filter out Shiprocket's default epoch placeholder ETD ("1970-01-01 05:30:00" or "0000-00-00")
 * and dynamically roll overdue ETDs forward so undelivered orders never show a past date.
 */
function formatCleanEtd(val: any): string | null {
  const cleaned = cleanField(val);
  if (!cleaned) return null;
  if (
    cleaned.startsWith('1970') ||
    cleaned.startsWith('0000') ||
    cleaned.startsWith('1969') ||
    cleaned.toLowerCase().includes('invalid')
  ) {
    return null;
  }
  if (cleaned.includes('(Revised)')) {
    return cleaned;
  }
  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 2020) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const etdDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    if (etdDay.getTime() < todayStart.getTime()) {
      const revised = new Date(todayStart);
      revised.setDate(revised.getDate() + 2);
      if (revised.getDay() === 0) {
        revised.setDate(revised.getDate() + 1);
      }
      return `${revised.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })} (Revised)`;
    }
    return parsed.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return cleaned;
}

/**
 * Ensure tracking URL is only returned if a valid AWB exists
 */
function cleanTrackingUrl(url: any, awb: string | null): string | null {
  if (!awb) return null;
  if (url && typeof url === 'string') {
    const trimmed = url.trim();
    if (trimmed && !trimmed.endsWith('/tracking/') && !trimmed.endsWith('/tracking/null')) {
      return trimmed;
    }
  }
  return `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`;
}

/**
 * Map normalized Shiprocket status, AWB assignment ("Ship Now"), and courier scan activities
 * to the 5-step Flipkart/Zomato-style visual order tracker:
 * Step 0: Order Confirmed
 * Step 1: Ready to Ship (AWB Assigned / Pickup Scheduled / Out for Pickup — triggered right after "Ship Now" in Shiprocket)
 * Step 2: In Transit (Shipped / Picked Up / In Transit / Reached Destination Hub)
 * Step 3: Out for Delivery
 * Step 4: Delivered
 */
function getStatusBadgeConfig(rawStatus?: string, hasAwb = false, activities?: any[]) {
  const status = cleanStatusField(rawStatus) || (hasAwb ? 'Ready to Ship' : 'Processing');
  const lower = status.toLowerCase();

  // Check if the primary status is an explicit cancellation / RTO / delivery exception
  if (
    lower.includes('cancel') ||
    lower.includes('rto') ||
    lower.includes('undelivered') ||
    lower.includes('failed') ||
    lower.includes('error') ||
    lower.includes('exception') ||
    lower.includes('lost') ||
    lower.includes('damaged') ||
    lower.includes('destroyed') ||
    lower.includes('disposed')
  ) {
    return {
      label: status,
      headline: `Shipment ${status}`,
      subtitle: 'There is a delivery exception or cancellation on this order.',
      pillClasses: 'bg-red-600 text-white border-red-700',
      bannerBg: 'bg-gradient-to-r from-red-950 via-red-900 to-red-800 text-white',
      accentColor: 'text-red-300',
      icon: AlertCircle,
      stepIndex: -1,
      isError: true,
    };
  }

  // Also inspect live courier scan activities from Shiprocket so a newer scan checkpoint
  // (e.g. Delivered, Out for Delivery, In Transit, Picked Up) is never missed
  const scanSignals: string[] = [lower];
  if (Array.isArray(activities)) {
    for (const act of activities) {
      if (act?.['sr-status']) scanSignals.push(String(act['sr-status']).trim().toLowerCase());
      if (act?.['sr-status-label']) scanSignals.push(String(act['sr-status-label']).trim().toLowerCase());
      if (act?.activity) scanSignals.push(String(act.activity).trim().toLowerCase());
      if (act?.status) scanSignals.push(String(act.status).trim().toLowerCase());
    }
  }

  const matchesDelivered = scanSignals.some(
    (s) =>
      s === '7' ||
      s === '23' ||
      s === '26' ||
      s === 'delivered' ||
      s === 'dlvd' ||
      s === 'partially delivered' ||
      (s.includes('delivered') && !s.includes('undelivered') && !s.includes('not delivered') && !s.includes('rto'))
  );

  if (matchesDelivered) {
    return {
      label: 'Delivered',
      headline: 'Package Delivered',
      subtitle: 'Your QicDock order has been delivered to your address.',
      pillClasses: 'bg-emerald-600 text-white border-emerald-700',
      bannerBg: 'bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-800 text-white',
      accentColor: 'text-emerald-400',
      icon: CheckCircle2,
      stepIndex: 4,
      isError: false,
    };
  }

  const matchesOfd = scanSignals.some(
    (s) =>
      s === '17' ||
      s === '57' ||
      s === 'ofd' ||
      ((s.includes('out for delivery') || s.includes('out-for-delivery') || s.includes('dispatched for delivery')) &&
        !s.includes('rto'))
  );

  if (matchesOfd) {
    return {
      label: 'Out for Delivery',
      headline: 'Out for Delivery Today',
      subtitle: 'Courier executive is on the way to deliver your package today.',
      pillClasses: 'bg-amber-500 text-white border-amber-600',
      bannerBg: 'bg-gradient-to-r from-[#0A1E3F] via-[#132E5E] to-[#1B3F7A] text-white',
      accentColor: 'text-amber-300',
      icon: Truck,
      stepIndex: 3,
      isError: false,
    };
  }

  const matchesTransit = scanSignals.some(
    (s) =>
      ['6', '18', '22', '38', '39', '42', '43', '48', '49', '50', '51', '54', '55', '56'].includes(s) ||
      s === 'shipped' ||
      s.includes('in transit') ||
      s.includes('in-transit') ||
      s.includes('in flight') ||
      s.includes('picked up') ||
      s.includes('pickup done') ||
      s.includes('handover to courier') ||
      s.includes('reached destination') ||
      s.includes('reached at destination') ||
      s.includes('arrived at') ||
      s.includes('reached warehouse') ||
      s.includes('departed') ||
      s.includes('forwarded') ||
      (s.includes('dispatched') && !s.includes('delivery')) ||
      s.includes('delayed')
  );

  if (matchesTransit) {
    const displayLabel =
      lower === 'processing' || lower === 'ready to ship' ? 'In Transit' : status;
    return {
      label: displayLabel,
      headline:
        displayLabel.toLowerCase().includes('reached')
          ? 'Reached Destination Hub'
          : displayLabel.toLowerCase().includes('shipped') || displayLabel.toLowerCase().includes('picked')
          ? 'Shipped & Dispatched'
          : 'In Transit with Courier',
      subtitle: 'Your package has been picked up and is moving through the courier network.',
      pillClasses: 'bg-indigo-600 text-white border-indigo-700',
      bannerBg: 'bg-gradient-to-r from-[#0A1E3F] via-[#132E5E] to-[#1B3F7A] text-white',
      accentColor: 'text-sky-300',
      icon: Truck,
      stepIndex: 2,
      isError: false,
    };
  }

  const matchesReadyToShip =
    hasAwb ||
    scanSignals.some(
      (s) =>
        ['3', '4', '5', '15', '19', '52'].includes(s) ||
        s.includes('pickup') ||
        s.includes('ready to ship') ||
        s.includes('manifest') ||
        s.includes('awb') ||
        s.includes('booked') ||
        s.includes('label generated') ||
        s.includes('data received') ||
        s.includes('courier assigned') ||
        s.includes('not picked')
    );

  if (matchesReadyToShip) {
    const displayLabel =
      lower === 'processing' || lower === 'new' || lower === 'invoiced' || lower === 'pending'
        ? 'Ready to Ship'
        : status;
    return {
      label: displayLabel,
      headline: lower.includes('out for pickup')
        ? 'Courier Out for Pickup'
        : lower.includes('pickup')
        ? 'Packed & Pickup Scheduled'
        : 'Packed & Ready to Ship',
      subtitle: 'Courier partner & AWB tracking number assigned in Shiprocket. Scheduled for dispatch.',
      pillClasses: 'bg-teal-600 text-white border-teal-700',
      bannerBg: 'bg-gradient-to-r from-[#0A1E3F] via-[#132E5E] to-[#1B3F7A] text-white',
      accentColor: 'text-teal-300',
      icon: Box,
      stepIndex: 1,
      isError: false,
    };
  }

  return {
    label: status === '0' ? 'Processing' : status,
    headline: 'Order Confirmed & Processing',
    subtitle: 'Your order is confirmed and registered in our fulfillment system for dispatch.',
    pillClasses: 'bg-blue-600 text-white border-blue-700',
    bannerBg: 'bg-gradient-to-r from-[#0A1E3F] via-[#132E5E] to-[#1B3F7A] text-white',
    accentColor: 'text-emerald-300',
    icon: Clock,
    stepIndex: 0,
    isError: false,
  };
}

const TRACKING_STEPS = [
  { key: 'confirmed', label: 'Order Confirmed', shortLabel: 'Confirmed', sub: 'Order received' },
  { key: 'ready', label: 'Ready to Ship', shortLabel: 'Packed', sub: 'AWB assigned' },
  { key: 'transit', label: 'In Transit', shortLabel: 'In Transit', sub: 'With courier' },
  { key: 'ofd', label: 'Out for Delivery', shortLabel: 'Out for Delivery', sub: 'Arriving today' },
  { key: 'delivered', label: 'Delivered', shortLabel: 'Delivered', sub: 'Handed over' },
];

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTracking, setActiveTracking] = useState<any | null>(null);
  const [loadingTracking, setLoadingTracking] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [copiedAwb, setCopiedAwb] = useState<string | null>(null);

  const handleCopyAwb = (awb: string) => {
    navigator.clipboard.writeText(awb);
    setCopiedAwb(awb);
    setTimeout(() => setCopiedAwb(null), 2000);
  };

  const filterOrdersForCurrentUser = (allLocalOrders: any[], currentEmail?: string | null) => {
    const normalizedEmail = (currentEmail || '').trim().toLowerCase();
    const validOrders = (Array.isArray(allLocalOrders) ? allLocalOrders : []).filter(
      (o) => Number(o?.total ?? o?.amount ?? 0) >= 1
    );
    if (!normalizedEmail) {
      return validOrders;
    }
    return validOrders.filter((o) => {
      const oEmail = (
        o.email ||
        o.userEmail ||
        o.shippingDetails?.email ||
        o.shippingDetails?.userEmail ||
        ''
      )
        .trim()
        .toLowerCase();
      return !oEmail || oEmail === normalizedEmail;
    });
  };

  useEffect(() => {
    const savedOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
    const cleanedSaved = Array.isArray(savedOrders)
      ? savedOrders.filter((o: any) => Number(o?.total ?? o?.amount ?? 0) >= 1)
      : [];
    if (cleanedSaved.length !== savedOrders.length) {
      localStorage.setItem('quickdoc_orders', JSON.stringify(cleanedSaved));
    }
    const userLocalOrders = filterOrdersForCurrentUser(cleanedSaved, user?.email);
    setOrders(userLocalOrders);
    fetchOrdersFromServer(userLocalOrders, user?.email);

    let lastSyncTime = Date.now();
    const FOCUS_COOLDOWN_MS = 10 * 1000; // 10s debounce on tab focus/revisit
    const POLL_INTERVAL_MS = 30 * 1000; // 30s active background interval

    const triggerRevisitSync = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncTime >= FOCUS_COOLDOWN_MS) {
        lastSyncTime = Date.now();
        fetchOrdersFromServer(undefined, user?.email, true);
      }
    };

    window.addEventListener('focus', triggerRevisitSync);
    document.addEventListener('visibilitychange', triggerRevisitSync);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastSyncTime = Date.now();
        fetchOrdersFromServer(undefined, user?.email, true);
      }
    }, POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener('focus', triggerRevisitSync);
      document.removeEventListener('visibilitychange', triggerRevisitSync);
      clearInterval(interval);
    };
  }, [user?.email]);

  const updateOrderInStateAndStorage = (orderId: string, updates: Record<string, any>) => {
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o));
      const allStored = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const updatedStored = allStored.map((o: any) =>
        o.id === orderId ? { ...o, ...updates } : o
      );
      localStorage.setItem('quickdoc_orders', JSON.stringify(updatedStored));
      return next;
    });
  };

  const fetchOrdersFromServer = async (
    localOrders?: any[],
    currentEmail?: string | null,
    silent = false
  ) => {
    const allStored = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
    const userEmail = (currentEmail ?? user?.email ?? '').trim().toLowerCase();
    const baseOrders = localOrders || filterOrdersForCurrentUser(allStored, userEmail);

    if (silent) {
      const hasAnyActiveOrder = baseOrders.some((o: any) => {
        const st = (o.status || '').toLowerCase();
        return st !== 'delivered' && st !== 'cancelled' && st !== 'rto delivered';
      });
      if (!hasAnyActiveOrder) return;
    }

    if (!silent) setSyncingAll(true);
    let merged = [...baseOrders];

    try {
      const localOrderIds = baseOrders.map((o: any) => o.id).filter(Boolean);
      const queryParams = new URLSearchParams();
      if (localOrderIds.length > 0) queryParams.set('orderIds', localOrderIds.join(','));

      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token || localOrderIds.length > 0) {
        const headers: Record<string, string> = {};
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
        const qs = queryParams.toString();
        const res = await fetch(qs ? `/api/orders?${qs}` : '/api/orders', { headers });
        if (res.ok) {
          const serverOrders = await res.json();
          if (Array.isArray(serverOrders) && serverOrders.length > 0) {
            serverOrders
              .filter((so: any) => Number(so?.total ?? so?.amount ?? 0) >= 1)
              .forEach((so: any) => {
                const idx = merged.findIndex((o) => o.id === so.id);
                if (idx >= 0) {
                  merged[idx] = { ...merged[idx], ...so };
                } else {
                  merged.push(so);
                }
              });
            merged.sort((a: any, b: any) => {
              const tA = a.date ? new Date(a.date).getTime() : 0;
              const tB = b.date ? new Date(b.date).getTime() : 0;
              return tB - tA;
            });
          }
        }
      }

      const activeLocalOrders = merged
        .filter((o) => {
          const st = (o.status || '').toLowerCase();
          const isTerminal = st === 'delivered' || st === 'cancelled' || st === 'rto delivered';
          return !isTerminal && Boolean(o.id);
        })
        .slice(0, 10);

      if (activeLocalOrders.length > 0) {
        await Promise.all(
          activeLocalOrders.map(async (ord) => {
            try {
              const params = new URLSearchParams();
              const awb = cleanField(ord.awbCode || ord.awb_code);
              const shipmentId = cleanField(
                ord.shiprocketShipmentId || ord.shiprocket_shipment_id
              );
              const srOrderId = cleanField(ord.shiprocketOrderId || ord.shiprocket_order_id);
              if (awb) params.set('awb', awb);
              if (shipmentId) params.set('shipmentId', shipmentId);
              if (srOrderId) params.set('srOrderId', srOrderId);

              const trackRes = await fetch(
                `/api/track-order/${encodeURIComponent(ord.id)}?${params.toString()}`
              );
              if (trackRes.ok) {
                const trackData = await trackRes.json();
                if (trackData.success) {
                  ord.status = cleanStatusField(trackData.status) || cleanStatusField(ord.status) || 'Processing';
                  ord.awbCode = cleanField(trackData.awbCode) || cleanField(ord.awbCode);
                  ord.courierName =
                    cleanField(trackData.courierName) || cleanField(ord.courierName);
                  ord.shiprocketOrderId =
                    cleanField(trackData.shiprocketOrderId) ||
                    cleanField(ord.shiprocketOrderId);
                  ord.shiprocketShipmentId =
                    cleanField(trackData.shiprocketShipmentId) ||
                    cleanField(ord.shiprocketShipmentId);
                  ord.trackingUrl = cleanTrackingUrl(
                    trackData.trackingUrl || ord.trackingUrl,
                    ord.awbCode
                  );
                  ord.etd = formatCleanEtd(trackData.etd || ord.etd);
                  if (Array.isArray(trackData.activities) && trackData.activities.length > 0) {
                    ord.activities = trackData.activities;
                  }
                }
              }
            } catch {}
          })
        );
      }

      setOrders([...merged]);
      localStorage.setItem('quickdoc_orders', JSON.stringify(merged));
    } catch (e) {
      console.warn('Could not sync with backend orders:', e);
    } finally {
      setSyncingAll(false);
    }
  };

  const handleOpenTracking = async (order: any) => {
    setActiveTracking({ order, loading: true });
    setLoadingTracking(true);

    try {
      const params = new URLSearchParams();
      const awb = cleanField(order.awbCode || order.awb_code);
      const shipmentId = cleanField(order.shiprocketShipmentId || order.shiprocket_shipment_id);
      const srOrderId = cleanField(order.shiprocketOrderId || order.shiprocket_order_id);
      if (awb) params.set('awb', awb);
      if (shipmentId) params.set('shipmentId', shipmentId);
      if (srOrderId) params.set('srOrderId', srOrderId);

      const res = await fetch(
        `/api/track-order/${encodeURIComponent(order.id)}?${params.toString()}`
      );
      const data = await res.json();
      if (res.ok && data.success) {
        const nextAwb = cleanField(data.awbCode) || awb || null;
        const updatedFields = {
          status: cleanStatusField(data.status) || cleanStatusField(order.status) || (nextAwb ? 'Ready to Ship' : 'Processing'),
          awbCode: nextAwb,
          courierName:
            cleanField(data.courierName) ||
            cleanField(order.courierName || order.courier_name) ||
            null,
          shiprocketOrderId:
            cleanField(data.shiprocketOrderId) ||
            cleanField(order.shiprocketOrderId || order.shiprocket_order_id) ||
            null,
          shiprocketShipmentId:
            cleanField(data.shiprocketShipmentId) ||
            cleanField(order.shiprocketShipmentId || order.shiprocket_shipment_id) ||
            null,
          trackingUrl: cleanTrackingUrl(
            data.trackingUrl || order.trackingUrl || order.tracking_url,
            nextAwb
          ),
          etd: formatCleanEtd(data.etd || order.etd),
          activities:
            Array.isArray(data.activities) && data.activities.length > 0
              ? data.activities
              : order.activities || [],
        };
        updateOrderInStateAndStorage(order.id, updatedFields);

        setActiveTracking({
          order: { ...order, ...updatedFields },
          loading: false,
          data: { ...data, ...updatedFields },
        });
      } else {
        setActiveTracking({
          order,
          loading: false,
          data: null,
          error: data.error || 'Tracking details are being updated by the carrier.',
        });
      }
    } catch {
      setActiveTracking({
        order,
        loading: false,
        data: null,
        error: 'Failed to connect to tracking server.',
      });
    } finally {
      setLoadingTracking(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 md:px-8 py-6 sm:py-10 min-h-[75vh] font-['Ubuntu',sans-serif]">
      {/* Page Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase text-[#0A1E3F] tracking-wide">
            My Orders
          </h1>
          <p className="text-gray-600 text-xs sm:text-sm mt-0.5">
            Live order status, courier updates, and delivery tracking
          </p>
        </div>
        {orders.length > 0 && (
          <button
            onClick={() => fetchOrdersFromServer(orders)}
            disabled={syncingAll}
            className="inline-flex items-center gap-2 bg-[#0A1E3F] text-[#F4F0E6] px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#152B52] transition-all disabled:opacity-60 self-start sm:self-auto cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            {syncingAll ? 'Syncing Live Status...' : 'Refresh Status'}
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#FAF7F0] border-2 border-[#D6CDB8] rounded-2xl p-10 sm:p-14 text-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#0A1E3F]/10 text-[#0A1E3F] flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-2">
            No Orders Placed Yet
          </h2>
          <p className="text-gray-600 mb-6 text-xs sm:text-sm max-w-md mx-auto">
            Once you place an order, your live shipment progress, courier partner, and expected delivery date will appear right here.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 bg-[#0A1E3F] text-[#F4F0E6] font-bold uppercase tracking-widest text-xs px-7 py-3.5 rounded-xl hover:bg-[#152B52] transition-colors shadow-sm"
          >
            <span>Explore Products</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {orders.map((order, idx) => {
            const srMeta = order.shippingDetails?.shiprocket || {};
            const awb = cleanField(order.awbCode || order.awb_code || srMeta.awbCode);
            const courier = cleanField(
              order.courierName || order.courier_name || srMeta.courierName
            );
            const etd = formatCleanEtd(order.etd || srMeta.etd);
            const trackingUrl = cleanTrackingUrl(
              order.trackingUrl || order.tracking_url || srMeta.trackingUrl,
              awb
            );
            const srOrderId = cleanField(
              order.shiprocketOrderId || order.shiprocket_order_id || srMeta.shiprocketOrderId
            );
            const orderActivities =
              Array.isArray(order.activities) && order.activities.length > 0
                ? order.activities
                : Array.isArray(srMeta.activities)
                ? srMeta.activities
                : [];
            const badge = getStatusBadgeConfig(
              order.status || srMeta.status,
              Boolean(awb),
              orderActivities
            );
            const BadgeIcon = badge.icon;
            const progressPercent =
              badge.stepIndex <= 0
                ? 8
                : Math.min(100, Math.round((badge.stepIndex / (TRACKING_STEPS.length - 1)) * 100));

            const latestScan = orderActivities.length > 0 ? orderActivities[0] : null;

            return (
              <div
                key={order.id || idx}
                className="bg-white border-2 border-[#D6CDB8] rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(10,30,63,0.06)] transition-all hover:border-[#0A1E3F]/50"
              >
                {/* ============================================================== */}
                {/* 1. ZOMATO / FLIPKART STYLE LIVE STATUS HERO HEADER             */}
                {/* ============================================================== */}
                <div className={`${badge.bannerBg} p-4 sm:p-5 md:p-6`}>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Live Status Icon + Headline + Subtitle */}
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
                        <BadgeIcon className={`w-6 h-6 ${badge.accentColor}`} />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-white/15 text-white border border-white/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            {badge.label}
                          </span>
                          <span className="text-[11px] text-white/75 font-mono">
                            Order #{order.id}
                          </span>
                        </div>
                        <h2 className="text-lg sm:text-xl md:text-2xl font-['Anton'] uppercase tracking-wide text-white leading-tight">
                          {badge.headline}
                        </h2>
                        <p className="text-xs sm:text-sm text-white/85 leading-snug max-w-xl">
                          {latestScan
                            ? `Latest Scan: ${latestScan['sr-status-label'] || latestScan.activity || badge.subtitle}${
                                latestScan.location ? ` (${latestScan.location})` : ''
                              }`
                            : badge.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Right: Delivery Estimate Card (Flipkart/Zomato ETA Box) */}
                    <div className="bg-white/10 backdrop-blur-xs border border-white/20 rounded-xl px-4 py-3 flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/75 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-emerald-300" />
                        {badge.label === 'Delivered' ? 'Delivery Status' : 'Estimated Delivery'}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-white tracking-wide">
                        {badge.label === 'Delivered'
                          ? 'Delivered ✓'
                          : etd || '3–5 Business Days'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* ============================================================== */}
                {/* 2. FLIPKART / ZOMATO 5-STAGE VISUAL ORDER TRACKER DIV          */}
                {/* ============================================================== */}
                {!badge.isError ? (
                  <div className="bg-[#FAF7F0] px-4 sm:px-6 py-5 border-b border-[#E2DAC8]">
                    {/* Desktop / Tablet Horizontal Connected Stepper */}
                    <div className="hidden sm:block relative">
                      {/* Continuous Background Track Line */}
                      <div className="absolute left-[10%] right-[10%] top-4 h-1.5 bg-[#E2DAC8] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all duration-500 rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-5 relative z-10">
                        {TRACKING_STEPS.map((step, sIdx) => {
                          const isCompleted = sIdx <= badge.stepIndex;
                          const isCurrent = sIdx === badge.stepIndex;
                          return (
                            <div
                              key={step.key}
                              className="flex flex-col items-center text-center px-1"
                            >
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                                  isCompleted
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-white border-2 border-[#D6CDB8] text-gray-400'
                                } ${
                                  isCurrent
                                    ? 'ring-4 ring-emerald-500/25 scale-110 bg-emerald-600 text-white'
                                    : ''
                                }`}
                              >
                                {isCompleted ? (
                                  <Check className="w-4 h-4 stroke-[3]" />
                                ) : (
                                  <span>{sIdx + 1}</span>
                                )}
                              </div>
                              <span
                                className={`mt-2 text-xs leading-tight ${
                                  isCurrent
                                    ? 'font-bold text-[#0A1E3F]'
                                    : isCompleted
                                    ? 'font-bold text-emerald-800'
                                    : 'font-medium text-gray-400'
                                }`}
                              >
                                {step.label}
                              </span>
                              <span
                                className={`text-[10px] mt-0.5 ${
                                  isCompleted ? 'text-gray-600' : 'text-gray-400'
                                }`}
                              >
                                {step.sub}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Mobile Compact Stepper Bar (Clean Zomato/Flipkart Mobile View) */}
                    <div className="sm:hidden space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0A1E3F] uppercase tracking-wider">
                          Step {badge.stepIndex + 1} of {TRACKING_STEPS.length}:{' '}
                          <span className="text-emerald-700">
                            {TRACKING_STEPS[badge.stepIndex]?.label || badge.label}
                          </span>
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700">
                          {progressPercent}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#E2DAC8] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all duration-500 rounded-full"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-5 gap-1 pt-0.5">
                        {TRACKING_STEPS.map((step, sIdx) => {
                          const isCompleted = sIdx <= badge.stepIndex;
                          const isCurrent = sIdx === badge.stepIndex;
                          return (
                            <div key={step.key} className="flex flex-col items-center text-center">
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold mb-1 ${
                                  isCompleted
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white border border-[#D6CDB8] text-gray-400'
                                } ${isCurrent ? 'ring-2 ring-emerald-400' : ''}`}
                              >
                                {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : sIdx + 1}
                              </div>
                              <span
                                className={`text-[9px] leading-tight ${
                                  isCurrent
                                    ? 'font-bold text-[#0A1E3F]'
                                    : isCompleted
                                    ? 'font-semibold text-emerald-800'
                                    : 'text-gray-400'
                                }`}
                              >
                                {step.shortLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-red-50 px-4 sm:px-6 py-3.5 border-b border-red-200 flex items-center gap-2.5 text-xs text-red-700 font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{badge.subtitle}</span>
                  </div>
                )}

                {/* ============================================================== */}
                {/* 3. COURIER, AWB & LIVE TRACKING ACTION BAR                     */}
                {/* ============================================================== */}
                <div className="bg-white border-b border-[#EBE5D9] px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs flex-1">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                        Courier Partner
                      </span>
                      <span className="font-bold text-[#0A1E3F] flex items-center gap-1.5 mt-0.5">
                        <Truck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        {courier || 'Assigning Courier'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                        AWB Tracking No.
                      </span>
                      {awb ? (
                        <div className="inline-flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-xs">
                            {awb}
                          </span>
                          <button
                            onClick={() => handleCopyAwb(awb)}
                            title="Copy AWB Number"
                            className="text-gray-500 hover:text-[#0A1E3F] p-0.5 rounded cursor-pointer"
                          >
                            {copiedAwb === awb ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-bold inline-block mt-0.5">
                          Pending Dispatch
                        </span>
                      )}
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                        Order Placed On
                      </span>
                      <span className="font-semibold text-[#0A1E3F] block mt-0.5">
                        {order.date
                          ? new Date(order.date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Today'}
                        {srOrderId ? ` • SR #${srOrderId}` : ''}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0 pt-1 sm:pt-0">
                    <button
                      onClick={() => handleOpenTracking(order)}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] px-4 py-2.5 rounded-xl hover:bg-[#152B52] transition-colors shadow-xs cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Track Shipment</span>
                    </button>
                    {trackingUrl && (
                      <a
                        href={trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#0A1E3F] bg-[#FAF7F0] border border-[#D6CDB8] px-3 py-2.5 rounded-xl hover:bg-[#EBE5D9] transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Courier Link</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* ============================================================== */}
                {/* 4. ORDERED ITEMS & DELIVERY SUMMARY                            */}
                {/* ============================================================== */}
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="divide-y divide-gray-100">
                    {(order.items || []).map((item: any, i: number) => {
                      const idStr = String(item.id || '').toLowerCase();
                      const nameStr = String(item.name || '').toLowerCase();
                      const varStr = String(item.variant || '').toLowerCase();
                      const isEligibleCombo =
                        !idStr.startsWith('vehicle-specific-') &&
                        !varStr.includes('— vehicle specific') &&
                        (idStr.includes('5-in-1') ||
                          idStr.includes('5in1') ||
                          idStr.includes('car-combo-') ||
                          idStr.includes('home-office-combo') ||
                          nameStr.includes('5-in-1') ||
                          nameStr.includes('3-in-1') ||
                          nameStr.includes('home and office') ||
                          nameStr.includes('home & office'));

                      let chosenVariantName = '';
                      if (isEligibleCombo) {
                        const rawVariant = String(item.variant || '').trim();
                        if (rawVariant) {
                          const beforeParen = rawVariant.split('(')[0].trim();
                          if (beforeParen && beforeParen.length <= 40) {
                            chosenVariantName = beforeParen;
                          } else {
                            chosenVariantName = rawVariant.split('—')[0].split('with')[0].trim();
                          }
                        }
                      }

                      return (
                        <div
                          key={i}
                          className="flex items-center gap-3.5 sm:gap-4 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl overflow-hidden bg-[#FAF7F0] border border-[#E2DAC8] shrink-0 p-1.5 flex items-center justify-center">
                            <img
                              src={
                                item.image ||
                                'https://placehold.co/150x150/0A1E3F/F4F0E6?text=QICDOCK'
                              }
                              alt={item.name}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-[#0A1E3F] leading-snug break-words">
                              {item.name}
                            </h4>
                            {item.variant && (
                              <p className="text-[11px] sm:text-xs text-[#152B52]/80 font-medium mt-0.5 break-words">
                                {item.variant}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                Qty: {item.quantity || 1}
                              </span>
                              {chosenVariantName && (
                                <span className="text-[11px] font-semibold text-[#0A1E3F] bg-[#EBE5D9] px-2 py-0.5 rounded border border-[#D6CDB8]">
                                  Variant: {chosenVariantName}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-sm sm:text-base font-['Anton'] tracking-wide text-[#0A1E3F]">
                              ₹{((item.price || 0) * (item.quantity || 1)).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Delivery Address, Vehicle Fitment & Payment Breakdown Grid */}
                  <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                    {order.shippingDetails && (
                      <div className="md:col-span-2 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#0A1E3F]" /> Delivery Address
                        </span>
                        <p className="font-bold text-[#0A1E3F]">
                          {order.shippingDetails.name}
                          {order.shippingDetails.phone ? ` • ${order.shippingDetails.phone}` : ''}
                        </p>
                        <p className="text-gray-600 text-[11px] leading-relaxed">
                          {order.shippingDetails.addressLine}
                          {order.shippingDetails.city ? `, ${order.shippingDetails.city}` : ''},{' '}
                          {order.shippingDetails.state} - {order.shippingDetails.pincode}
                        </p>
                        {Array.isArray(order.shippingDetails.vehicles) &&
                        order.shippingDetails.vehicles.length > 1 ? (
                          <div className="pt-1 space-y-1">
                            {order.shippingDetails.vehicles.map((v: any, vIdx: number) => (
                              <p
                                key={vIdx}
                                className="text-[11px] font-semibold text-[#0A1E3F] flex items-center gap-1"
                              >
                                <Car className="w-3.5 h-3.5 text-[#0A1E3F] shrink-0" />
                                <span>
                                  Vehicle {vIdx + 1}: {v.carBrand} {v.carModel}
                                  {v.modelYear ? ` (${v.modelYear})` : ''}
                                </span>
                              </p>
                            ))}
                          </div>
                        ) : (
                          order.shippingDetails.carModel && (
                            <p className="text-[11px] font-semibold text-[#0A1E3F] pt-1 flex items-center gap-1">
                              <Car className="w-3.5 h-3.5 text-[#0A1E3F]" />
                              Vehicle: {order.shippingDetails.carBrand}{' '}
                              {order.shippingDetails.carModel}
                              {order.shippingDetails.modelYear
                                ? ` (${order.shippingDetails.modelYear})`
                                : ''}
                            </p>
                          )
                        )}
                      </div>
                    )}

                    <div className="border-t md:border-t-0 md:border-l border-[#E2DAC8] pt-3 md:pt-0 md:pl-4 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5 text-[#0A1E3F]" /> Payment Summary
                        </span>
                        <div className="flex items-baseline justify-between mt-1">
                          <span className="text-xs text-gray-600 font-medium">Total Paid:</span>
                          <span className="text-base sm:text-lg font-['Anton'] text-[#0A1E3F] tracking-wide">
                            ₹{Number(order.total ?? order.amount ?? 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-[#E2DAC8]/70 flex items-center justify-between text-[11px]">
                        <span className="text-emerald-700 font-bold uppercase">
                          ✓ {order.paymentGateway || order.payment_gateway || 'Online'} Prepaid
                        </span>
                        <span className="text-gray-400 font-mono text-[10px] truncate max-w-[120px]">
                          {order.paymentId || order.payment_id || 'Verified'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* LIVE TRACKING TIMELINE MODAL                                   */}
      {/* ============================================================== */}
      {activeTracking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F0] border-2 border-[#D6CDB8] rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl relative animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setActiveTracking(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-[#0A1E3F] bg-white border border-[#D6CDB8] rounded-full p-1.5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-8">
              <div className="w-10 h-10 rounded-xl bg-[#0A1E3F] text-[#F4F0E6] flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-['Anton'] uppercase text-[#0A1E3F] leading-none tracking-wide">
                  Live Shipment Status
                </h2>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Synced directly with Shiprocket & courier partner
                </p>
              </div>
            </div>

            {(() => {
              const modalOrder = activeTracking.order || {};
              const modalData = activeTracking.data || {};
              const modalAwb = cleanField(
                modalData.awbCode || modalOrder.awbCode || modalOrder.awb_code
              );
              const modalCourier = cleanField(
                modalData.courierName || modalOrder.courierName || modalOrder.courier_name
              );
              const modalEtd = formatCleanEtd(modalData.etd || modalOrder.etd);
              const modalTrackUrl = cleanTrackingUrl(
                modalData.trackingUrl || modalOrder.trackingUrl || modalOrder.tracking_url,
                modalAwb
              );
              const modalActivities =
                (Array.isArray(modalData.activities) && modalData.activities.length > 0
                  ? modalData.activities
                  : null) ||
                (Array.isArray(modalData.liveTracking?.shipment_track_activities) &&
                modalData.liveTracking.shipment_track_activities.length > 0
                  ? modalData.liveTracking.shipment_track_activities
                  : null) ||
                (Array.isArray(modalOrder.activities) && modalOrder.activities.length > 0
                  ? modalOrder.activities
                  : []);
              const modalStatus =
                cleanStatusField(modalData.status || modalOrder.status) ||
                (modalAwb ? 'Ready to Ship' : 'Processing');
              const modalBadge = getStatusBadgeConfig(
                modalStatus,
                Boolean(modalAwb),
                modalActivities
              );

              return (
                <>
                  {/* Summary Details Box */}
                  <div className="bg-white border border-[#D6CDB8] rounded-2xl p-4 mb-4 space-y-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 font-bold uppercase text-[10px]">
                        Order ID
                      </span>
                      <span className="font-mono font-bold text-[#0A1E3F]">{modalOrder.id}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 font-bold uppercase text-[10px]">
                        Current Stage
                      </span>
                      <span
                        className={`font-bold px-2.5 py-0.5 rounded-full border text-[10px] uppercase tracking-wider ${modalBadge.pillClasses}`}
                      >
                        {modalBadge.label}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 font-bold uppercase text-[10px]">
                        Courier Partner
                      </span>
                      <span className="font-bold text-[#0A1E3F]">
                        {modalCourier || 'Assigning Courier Partner'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 font-bold uppercase text-[10px]">
                        AWB Tracking ID
                      </span>
                      {modalAwb ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            {modalAwb}
                          </span>
                          <button
                            onClick={() => handleCopyAwb(modalAwb)}
                            className="text-gray-400 hover:text-[#0A1E3F] cursor-pointer"
                            title="Copy AWB"
                          >
                            {copiedAwb === modalAwb ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-amber-700 font-semibold">
                          Generated upon courier dispatch
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500 font-bold uppercase text-[10px]">
                        Estimated Delivery
                      </span>
                      <span className="font-bold text-[#0A1E3F]">
                        {modalBadge.label === 'Delivered'
                          ? 'Delivered'
                          : modalEtd || '3–5 Business Days'}
                      </span>
                    </div>
                  </div>

                  {/* Tracking Content / Scan Activities */}
                  {activeTracking.loading || loadingTracking ? (
                    <div className="py-10 text-center text-gray-500 bg-white border border-[#E2DAC8] rounded-2xl mb-4">
                      <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-[#0A1E3F]" />
                      <p className="text-xs font-bold text-[#0A1E3F]">
                        Syncing live status from Shiprocket...
                      </p>
                    </div>
                  ) : modalActivities.length > 0 ? (
                    <div className="bg-white border border-[#D6CDB8] rounded-2xl p-4 mb-4">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-3">
                        Live Courier Checkpoints ({modalActivities.length})
                      </h4>
                      <div className="max-h-60 overflow-y-auto pr-1">
                        <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-emerald-200">
                          {modalActivities.map((act: any, i: number) => (
                            <div key={i} className="relative">
                              <div
                                className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${
                                  i === 0
                                    ? 'bg-emerald-600 ring-2 ring-emerald-100'
                                    : 'bg-gray-400'
                                }`}
                              />
                              <p className="text-xs font-bold text-[#0A1E3F]">
                                {act['sr-status-label'] ||
                                  act.activity ||
                                  act.status ||
                                  'Shipment Scan'}
                              </p>
                              {act.activity &&
                                act['sr-status-label'] &&
                                act.activity !== act['sr-status-label'] && (
                                  <p className="text-[11px] text-gray-600">{act.activity}</p>
                                )}
                              <p className="text-[11px] text-gray-500 flex flex-wrap items-center gap-1 mt-0.5">
                                {act.location && (
                                  <>
                                    <MapPin className="w-3 h-3 inline text-gray-400 shrink-0" />
                                    <span>{act.location} • </span>
                                  </>
                                )}
                                <span>{act.date}</span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 mb-4 text-center">
                      <ShieldCheck className="w-8 h-8 text-emerald-700 mx-auto mb-1.5" />
                      <h3 className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider mb-1">
                        {modalBadge.headline}
                      </h3>
                      <p className="text-xs text-gray-700 leading-relaxed">
                        {modalAwb
                          ? `AWB ${modalAwb} is assigned with ${
                              modalCourier || 'Shiprocket'
                            }. Live hub-by-hub courier scan checkpoints will appear here automatically as your package moves.`
                          : 'Your order is confirmed and registered in our Shiprocket fulfillment system. Once you click "Ship Now" in Shiprocket, the assigned AWB, courier partner, and live checkpoints will appear here automatically.'}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 mt-4">
                    <button
                      onClick={() => handleOpenTracking(modalOrder)}
                      disabled={loadingTracking}
                      className="flex-1 bg-[#EBE5D9] hover:bg-[#E2DAC8] text-[#0A1E3F] border border-[#D6CDB8] py-2.5 px-4 rounded-xl font-bold uppercase text-xs tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${loadingTracking ? 'animate-spin' : ''}`}
                      />
                      Refresh
                    </button>
                    {modalTrackUrl && (
                      <a
                        href={modalTrackUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 bg-[#0A1E3F] text-white text-center py-2.5 px-4 rounded-xl font-bold uppercase text-xs tracking-wider hover:bg-[#152B52] transition-colors flex items-center justify-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Courier Tracking
                      </a>
                    )}
                    <button
                      onClick={() => setActiveTracking(null)}
                      className="w-full sm:w-auto bg-white border border-[#D6CDB8] text-[#0A1E3F] py-2.5 px-5 rounded-xl font-bold uppercase text-xs tracking-wider hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
