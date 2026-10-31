import React, { useEffect, useState } from 'react';
import { Package, Clock, ExternalLink, Truck, CheckCircle2, AlertCircle, X, RefreshCw, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getStatusBadgeConfig(statusRaw?: string) {
  const status = (statusRaw || 'Processing').trim();
  const lower = status.toLowerCase();

  if (lower === 'delivered') {
    return {
      label: status,
      classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: CheckCircle2,
    };
  }
  if (lower.includes('out for delivery')) {
    return {
      label: status,
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: Truck,
    };
  }
  if (lower.includes('in transit') || lower === 'shipped' || lower.includes('picked up') || lower.includes('reached')) {
    return {
      label: status,
      classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      icon: Truck,
    };
  }
  if (lower.includes('pickup') || lower.includes('ready to ship') || lower.includes('manifest')) {
    return {
      label: status,
      classes: 'bg-teal-50 text-teal-800 border-teal-200',
      icon: Package,
    };
  }
  if (lower.includes('cancel') || lower.includes('rto') || lower.includes('undelivered') || lower.includes('failed') || lower.includes('error')) {
    return {
      label: status,
      classes: 'bg-red-50 text-red-700 border-red-200',
      icon: AlertCircle,
    };
  }

  return {
    label: status,
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Clock,
  };
}

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [activeTracking, setActiveTracking] = useState<any | null>(null);
  const [loadingTracking, setLoadingTracking] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);

  const filterOrdersForCurrentUser = (allLocalOrders: any[], currentEmail?: string | null) => {
    const normalizedEmail = (currentEmail || '').trim().toLowerCase();
    // Exclude any old ₹5 test orders
    const validOrders = (Array.isArray(allLocalOrders) ? allLocalOrders : []).filter(
      (o) => Number(o?.total ?? o?.amount ?? 0) > 10
    );
    if (!normalizedEmail) {
      return validOrders;
    }
    return validOrders.filter((o) => {
      const oEmail = (o.email || o.userEmail || o.shippingDetails?.email || o.shippingDetails?.userEmail || '').trim().toLowerCase();
      // Keep orders that match the logged-in user's email or legacy local orders created in this browser without an email tag
      return !oEmail || oEmail === normalizedEmail;
    });
  };

  useEffect(() => {
    const savedOrders = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
    const cleanedSaved = Array.isArray(savedOrders)
      ? savedOrders.filter((o: any) => Number(o?.total ?? o?.amount ?? 0) > 10)
      : [];
    if (cleanedSaved.length !== savedOrders.length) {
      localStorage.setItem('quickdoc_orders', JSON.stringify(cleanedSaved));
    }
    const userLocalOrders = filterOrdersForCurrentUser(cleanedSaved, user?.email);
    setOrders(userLocalOrders);
    fetchOrdersFromServer(userLocalOrders, user?.email);
  }, [user?.email]);

  const updateOrderInStateAndStorage = (orderId: string, updates: Record<string, any>) => {
    setOrders(prev => {
      const next = prev.map(o => (o.id === orderId ? { ...o, ...updates } : o));
      const allStored = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
      const updatedStored = allStored.map((o: any) => (o.id === orderId ? { ...o, ...updates } : o));
      localStorage.setItem('quickdoc_orders', JSON.stringify(updatedStored));
      return next;
    });
  };

  const fetchOrdersFromServer = async (localOrders?: any[], currentEmail?: string | null) => {
    setSyncingAll(true);
    const allStored = JSON.parse(localStorage.getItem('quickdoc_orders') || '[]');
    const userEmail = (currentEmail ?? user?.email ?? '').trim().toLowerCase();
    const baseOrders = localOrders || filterOrdersForCurrentUser(allStored, userEmail);
    let merged = [...baseOrders];

    try {
      const localOrderIds = baseOrders.map((o: any) => o.id).filter(Boolean);
      const queryParams = new URLSearchParams();
      if (userEmail) queryParams.set('email', userEmail);
      if (localOrderIds.length > 0) queryParams.set('orderIds', localOrderIds.join(','));

      // Only query server if we have either a logged-in user email or local order IDs from this browser
      if (userEmail || localOrderIds.length > 0) {
        const res = await fetch(`/api/orders?${queryParams.toString()}`);
        if (res.ok) {
          const serverOrders = await res.json();
          if (Array.isArray(serverOrders) && serverOrders.length > 0) {
            serverOrders
              .filter((so: any) => Number(so?.total ?? so?.amount ?? 0) > 10)
              .forEach((so: any) => {
                const idx = merged.findIndex(o => o.id === so.id);
                if (idx >= 0) {
                  merged[idx] = { ...merged[idx], ...so };
                } else {
                  merged.push(so);
                }
              });
          }
        }
      }

      // Also sync any local orders that have Shiprocket identifiers so their live status is always up to date
      const activeLocalOrders = merged.filter(o => {
        const st = (o.status || '').toLowerCase();
        const isTerminal = st === 'delivered' || st === 'cancelled' || st === 'rto delivered';
        const hasSr = Boolean(o.awbCode || o.awb_code || o.shiprocketOrderId || o.shiprocket_order_id || o.shiprocketShipmentId || o.shiprocket_shipment_id);
        return !isTerminal && hasSr;
      }).slice(0, 10);

      if (activeLocalOrders.length > 0) {
        await Promise.all(
          activeLocalOrders.map(async (ord) => {
            try {
              const params = new URLSearchParams();
              const awb = ord.awbCode || ord.awb_code;
              const shipmentId = ord.shiprocketShipmentId || ord.shiprocket_shipment_id;
              const srOrderId = ord.shiprocketOrderId || ord.shiprocket_order_id;
              if (awb) params.set('awb', awb);
              if (shipmentId) params.set('shipmentId', shipmentId);
              if (srOrderId) params.set('srOrderId', srOrderId);

              const trackRes = await fetch(`/api/track-order/${encodeURIComponent(ord.id)}?${params.toString()}`);
              if (trackRes.ok) {
                const trackData = await trackRes.json();
                if (trackData.success) {
                  ord.status = trackData.status || ord.status;
                  ord.awbCode = trackData.awbCode || ord.awbCode;
                  ord.courierName = trackData.courierName || ord.courierName;
                  ord.trackingUrl = trackData.trackingUrl || ord.trackingUrl;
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
      const awb = order.awbCode || order.awb_code;
      const shipmentId = order.shiprocketShipmentId || order.shiprocket_shipment_id;
      const srOrderId = order.shiprocketOrderId || order.shiprocket_order_id;
      if (awb) params.set('awb', awb);
      if (shipmentId) params.set('shipmentId', shipmentId);
      if (srOrderId) params.set('srOrderId', srOrderId);

      const res = await fetch(`/api/track-order/${encodeURIComponent(order.id)}?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        const updatedFields = {
          status: data.status || order.status || 'Processing',
          awbCode: data.awbCode || awb || null,
          courierName: data.courierName || order.courierName || order.courier_name || null,
          trackingUrl: data.trackingUrl || order.trackingUrl || order.tracking_url || null,
        };
        updateOrderInStateAndStorage(order.id, updatedFields);

        setActiveTracking({
          order: { ...order, ...updatedFields },
          loading: false,
          data,
        });
      } else {
        setActiveTracking({
          order,
          loading: false,
          data: null,
          error: data.error || 'Tracking details are not yet available from carrier.',
        });
      }
    } catch (err: any) {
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
    <div className="max-w-4xl mx-auto p-4 md:p-8 py-12 min-h-[70vh]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-['Anton'] uppercase text-[#0A1E3F] mb-1">My Orders</h1>
          <p className="text-gray-600 text-sm">View your recent purchases and real-time Shiprocket delivery status.</p>
        </div>
        {orders.length > 0 && (
          <button
            onClick={() => fetchOrdersFromServer(orders)}
            disabled={syncingAll}
            className="inline-flex items-center gap-2 bg-[#0A1E3F] text-[#F4F0E6] px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#152B52] transition-colors disabled:opacity-60 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            {syncingAll ? 'Syncing Shiprocket...' : 'Refresh Live Status'}
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-12 text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[#0A1E3F] mb-2">No orders yet</h2>
          <p className="text-gray-500 mb-6">Looks like you haven't made any purchases.</p>
          <Link to="/" className="inline-block bg-[#0A1E3F] text-[#F4F0E6] font-bold uppercase tracking-widest text-xs px-8 py-3 rounded-xl hover:bg-[#152B52] transition-colors">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order, idx) => {
            const hasAwb = !!(order.awbCode || order.awb_code);
            const awb = order.awbCode || order.awb_code;
            const courier = order.courierName || order.courier_name || 'Shiprocket';
            const trackingUrl = order.trackingUrl || order.tracking_url || (awb ? `https://shiprocket.co/tracking/${awb}` : null);
            const badge = getStatusBadgeConfig(order.status);
            const BadgeIcon = badge.icon;

            return (
              <div key={idx} className="bg-white border border-[#D6CDB8] rounded-2xl overflow-hidden shadow-sm transition-all hover:shadow-md">
                {/* Order Header */}
                <div className="bg-[#FAF7F0] p-4 md:p-6 border-b border-[#D6CDB8] flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Order ID</span>
                      <span className="text-sm font-medium text-[#0A1E3F]">{order.id}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Placed on {order.date ? new Date(order.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Recent'}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Total Amount</span>
                      <span className="text-lg font-bold text-[#0A1E3F]">₹{order.total || order.amount}</span>
                    </div>
                    <div className="h-10 w-px bg-[#D6CDB8] hidden md:block"></div>
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wide ${badge.classes}`}>
                      <BadgeIcon className="w-3.5 h-3.5" />
                      <span>{badge.label}</span>
                    </div>
                  </div>
                </div>

                {/* Shipping / Shiprocket Status Banner */}
                <div className="bg-emerald-50/70 border-b border-emerald-100 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="text-gray-600">
                      Shipping via: <strong className="text-emerald-900">{courier}</strong>
                    </span>
                    {hasAwb && (
                      <span className="ml-2 bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono font-bold">
                        AWB: {awb}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenTracking(order)}
                      className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-700 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-800 transition-colors shadow-sm cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Live Tracking
                    </button>
                    {trackingUrl && (
                      <a
                        href={trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-white border border-emerald-200 px-3 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Shiprocket
                      </a>
                    )}
                  </div>
                </div>

                {/* Order Items */}
                <div className="p-4 md:p-6">
                  <div className="space-y-4">
                    {(order.items || []).map((item: any, i: number) => (
                      <div key={i} className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-gray-100 border border-[#EBE5D9] shrink-0 p-1 flex items-center justify-center">
                          <img 
                            src={item.image || 'https://placehold.co/150x150/0A1E3F/F4F0E6?text=QICDOCK'} 
                            alt={item.name} 
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain" 
                          />
                        </div>
                        <div className="flex-1">
                          <h4 className="text-sm font-bold text-[#0A1E3F]">{item.name}</h4>
                          <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                        </div>
                        <div className="text-sm font-bold text-[#0A1E3F]">
                          ₹{(item.price || 0) * (item.quantity || 1)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Order Footer */}
                <div className="bg-gray-50 p-4 border-t border-[#EBE5D9] flex flex-wrap justify-between items-center text-xs text-gray-500 gap-2">
                  <span className="font-medium">
                    Payment Gateway: <strong className="text-[#0A1E3F]">{order.paymentGateway || order.payment_gateway || 'Razorpay'}</strong>
                  </span>
                  <span className="font-medium">
                    Payment ID: <strong className="text-gray-700">{order.paymentId || order.payment_id || 'N/A'}</strong>
                  </span>
                  {(order.shiprocketOrderId || order.shiprocket_order_id) && (
                    <span className="font-medium text-emerald-700">
                      Shiprocket Order: #{order.shiprocketOrderId || order.shiprocket_order_id}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Tracking Modal */}
      {activeTracking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F0] border border-[#D6CDB8] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button 
              onClick={() => setActiveTracking(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 bg-white border border-[#D6CDB8] rounded-full p-1.5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <Truck className="w-6 h-6 text-[#0A1E3F]" />
              <h2 className="text-xl font-['Anton'] uppercase text-[#0A1E3F]">Live Shipment Tracking</h2>
            </div>

            <div className="bg-white border border-[#D6CDB8] rounded-2xl p-4 mb-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold uppercase">Order ID:</span>
                <span className="font-mono font-bold text-[#0A1E3F]">{activeTracking.order?.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold uppercase">Current Status:</span>
                <span className="font-bold text-emerald-700 uppercase">
                  {activeTracking.data?.status || activeTracking.order?.status || 'Processing'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold uppercase">Carrier:</span>
                <span className="font-bold text-[#0A1E3F]">
                  {activeTracking.data?.courierName || activeTracking.order?.courierName || activeTracking.order?.courier_name || 'Shiprocket'}
                </span>
              </div>
              {(activeTracking.data?.awbCode || activeTracking.order?.awbCode || activeTracking.order?.awb_code) && (
                <div className="flex justify-between">
                  <span className="text-gray-500 font-bold uppercase">AWB Number:</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {activeTracking.data?.awbCode || activeTracking.order?.awbCode || activeTracking.order?.awb_code}
                  </span>
                </div>
              )}
              {activeTracking.data?.etd && (
                <div className="flex justify-between">
                  <span className="text-gray-500 font-bold uppercase">Estimated Delivery:</span>
                  <span className="font-bold text-[#0A1E3F]">{activeTracking.data.etd}</span>
                </div>
              )}
            </div>

            {/* Tracking Content */}
            {activeTracking.loading || loadingTracking ? (
              <div className="py-12 text-center text-gray-500">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#0A1E3F]" />
                <p className="text-sm font-medium">Fetching real-time tracking data from Shiprocket...</p>
              </div>
            ) : (activeTracking.data?.activities?.length > 0 || activeTracking.data?.liveTracking?.shipment_track_activities?.length > 0) ? (
              <div className="max-h-60 overflow-y-auto pr-1 space-y-4 my-4">
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-emerald-200">
                  {(activeTracking.data.activities || activeTracking.data.liveTracking.shipment_track_activities).map((act: any, idx: number) => (
                    <div key={idx} className="relative">
                      <div className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-emerald-600 border-2 border-white"></div>
                      <p className="text-xs font-bold text-[#0A1E3F]">{act['sr-status-label'] || act.activity || act.status}</p>
                      <p className="text-[11px] text-gray-500 flex items-center gap-1">
                        {act.location && (
                          <>
                            <MapPin className="w-3 h-3 inline text-gray-400" />
                            <span>{act.location} • </span>
                          </>
                        )}
                        <span>{act.date}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 my-4 text-center">
                <CheckCircle2 className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <h3 className="text-sm font-bold text-blue-900 mb-1">
                  Live Shiprocket Status: {activeTracking.data?.status || activeTracking.order?.status || 'Processing'}
                </h3>
                <p className="text-xs text-blue-700">
                  {activeTracking.data?.message || (
                    (activeTracking.data?.awbCode || activeTracking.order?.awbCode)
                      ? `Tracking AWB ${activeTracking.data?.awbCode || activeTracking.order?.awbCode} via ${activeTracking.data?.courierName || activeTracking.order?.courierName || 'Shiprocket'}. Detailed scan checkpoints will appear here as the courier updates the route.`
                      : 'Your order is synced with Shiprocket. Courier scan checkpoints will appear as soon as the shipment is picked up.'
                  )}
                </p>
              </div>
            )}

            <div className="flex gap-3 mt-6">
              {(activeTracking.data?.awbCode || activeTracking.order?.awbCode || activeTracking.order?.awb_code) && (
                <a
                  href={`https://shiprocket.co/tracking/${activeTracking.data?.awbCode || activeTracking.order?.awbCode || activeTracking.order?.awb_code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 bg-[#0A1E3F] text-white text-center py-2.5 rounded-xl font-bold uppercase text-xs tracking-wider hover:bg-[#152B52] transition-colors flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  Shiprocket Live Portal
                </a>
              )}
              <button
                onClick={() => setActiveTracking(null)}
                className="flex-1 bg-white border border-[#D6CDB8] text-[#0A1E3F] py-2.5 rounded-xl font-bold uppercase text-xs tracking-wider hover:bg-gray-100 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
