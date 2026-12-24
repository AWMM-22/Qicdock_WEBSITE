import React, { useState, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { supabase } from '../lib/supabase';
import {
  Truck,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  X,
  BarChart3,
  PieChart as PieChartIcon,
  Users,
  ShoppingBag,
  TrendingUp,
  Sparkles,
  Car,
  DollarSign,
  Clock,
  ShieldCheck,
  Activity,
  Phone,
  PhoneCall,
  Copy,
  Check,
  Eye,
  Layers,
  Database,
  ArrowUpRight,
  Tag,
  FileText
} from 'lucide-react';
import AdminCouponsTab from '../components/admin/AdminCouponsTab';
import AdminOffersTab, { OFFER_TEMPLATES_SQL } from '../components/admin/AdminOffersTab';
import AdminBlogTab, { BLOG_POSTS_SQL } from '../components/admin/AdminBlogTab';

// Active products aligned with the current website categories & car console docks
const ALL_PRODUCTS = [
  // Primary Combos
  { id: 'car-combo-5in1', name: '5-in-1 Car Combo – 25W Wireless Charger + 5 Stands', category: 'Main Combos' },
  { id: 'car-combo-3in1', name: '3-in-1 Car Combo – 25W Wireless Charger + 3 Stands', category: 'Main Combos' },
  { id: 'home-office-combo', name: '2-in-1 Home and Office Combo – 25W Wireless Charger + 2 Stands', category: 'Main Combos' },

  // Vehicle Specific Car Combos
  { id: 'vehicle-specific-3xo', name: 'Mahindra XUV 3XO Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-fronx', name: 'Maruti Suzuki Fronx Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-baleno', name: 'Maruti Suzuki Baleno Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-swift', name: 'Maruti Suzuki Swift Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-dzire', name: 'Maruti Suzuki Dzire Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-ertiga', name: 'Maruti Suzuki Ertiga Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-taisor', name: 'Toyota Taisor Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },
  { id: 'vehicle-specific-glanza', name: 'Toyota Glanza Car Combo | 25W Wireless Charger', category: 'Vehicle Specific Combos' },

  // Car Console Dock Variants (Compatible Cars)
  { id: '3xo', name: 'Mahindra XUV 3XO Console Dock', category: 'Car Console Docks' },
  { id: 'fronx', name: 'Maruti Suzuki Fronx Console Dock', category: 'Car Console Docks' },
  { id: 'baleno', name: 'Maruti Suzuki Baleno Console Dock', category: 'Car Console Docks' },
  { id: 'swift', name: 'Maruti Suzuki Swift (2024–2025) Console Dock', category: 'Car Console Docks' },
  { id: 'dzire', name: 'Maruti Suzuki Dzire Console Dock', category: 'Car Console Docks' },
  { id: 'ertiga', name: 'Maruti Suzuki Ertiga Console Dock', category: 'Car Console Docks' },
  { id: 'taisor', name: 'Toyota Urban Cruiser Taisor Console Dock', category: 'Car Console Docks' },
  { id: 'glanza', name: 'Toyota Glanza Console Dock', category: 'Car Console Docks' },
  { id: 'universal', name: 'Universal Car Centre Console Dock', category: 'Car Console Docks' }
];

const SUPABASE_PRESERVE_SQL = `-- ============================================================================
-- OPTION 1 (RECOMMENDED): UPGRADE SCHEMA FOR ORDERS, SHIPROCKET & ANALYTICS
-- Run this in Supabase SQL Editor. It keeps 100% of your existing orders,
-- leads, and analytics while adding Shiprocket tracking & engagement columns.
-- ============================================================================

-- 1. Create or upgrade orders table (with full Shiprocket tracking columns)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  payment_id TEXT,
  payment_gateway TEXT DEFAULT 'Razorpay',
  amount NUMERIC,
  email TEXT,
  shipping_details JSONB DEFAULT '{}'::jsonb,
  items JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'Processing',
  shiprocket_order_id TEXT,
  shiprocket_shipment_id TEXT,
  awb_code TEXT,
  courier_name TEXT,
  pickup_status TEXT,
  pickup_scheduled_date TEXT,
  tracking_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_gateway TEXT DEFAULT 'Razorpay';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS amount NUMERIC;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipping_details JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Processing';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shiprocket_order_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shiprocket_shipment_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS awb_code TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pickup_status TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pickup_scheduled_date TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_url TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Create or upgrade analytics_events table (with engagement time & category)
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id TEXT PRIMARY KEY,
  "sessionId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  url TEXT,
  category TEXT,
  duration_seconds INTEGER DEFAULT 0,
  referrer TEXT,
  brand TEXT,
  model TEXT,
  question TEXT,
  answer TEXT,
  "productId" TEXT,
  "productName" TEXT,
  price NUMERIC,
  amount NUMERIC,
  source TEXT DEFAULT 'direct',
  metadata JSONB DEFAULT '{}'::jsonb
);

ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS url TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS duration_seconds INTEGER DEFAULT 0;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS referrer TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS model TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS question TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS answer TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS "productId" TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS "productName" TEXT;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS price NUMERIC;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS amount NUMERIC;
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'direct';
ALTER TABLE public.analytics_events ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Backfill legacy 4-charger / 3-charger URLs to new 3-in-1 and 5-in-1 categories
UPDATE public.analytics_events
SET category = '3-in-1 Car Combo',
    url = '/category/3-in-1-car-combo-25W-wireless-charger'
WHERE url ILIKE '%3-in-1%' OR url ILIKE '%car-combo%' OR url ILIKE '%three-charger%' OR url ILIKE '%four-charger%';

UPDATE public.analytics_events
SET category = '5-in-1 Car + Home & Office Combo',
    url = '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands'
WHERE url ILIKE '%5-in-1%' OR url ILIKE '%all-in-one%';

CREATE INDEX IF NOT EXISTS idx_analytics_events_timestamp ON public.analytics_events (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON public.analytics_events ("eventType");
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON public.analytics_events ("sessionId");
CREATE INDEX IF NOT EXISTS idx_analytics_events_category ON public.analytics_events (category);

-- 3. Sync inventory table with new 3-in-1, 5-in-1, 2-in-1 & Vehicle-Specific combos
CREATE TABLE IF NOT EXISTS public.inventory (
  product_id TEXT PRIMARY KEY,
  is_sold_out BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DELETE FROM public.inventory WHERE product_id IN ('ultimate-kit', 'core-charger', 'car-vent', 'car-rear', 'table-stand', 'wall-charger', 'table-base');

INSERT INTO public.inventory (product_id, is_sold_out) VALUES
  ('car-combo-3in1', false),
  ('car-combo-5in1', false),
  ('home-office-combo', false),
  ('vehicle-specific-3xo', false),
  ('vehicle-specific-fronx', false),
  ('vehicle-specific-baleno', false),
  ('vehicle-specific-swift', false),
  ('vehicle-specific-dzire', false),
  ('vehicle-specific-ertiga', false),
  ('vehicle-specific-taisor', false),
  ('vehicle-specific-glanza', false),
  ('3xo', false),
  ('fronx', false),
  ('baleno', false),
  ('swift', false),
  ('dzire', false),
  ('ertiga', false),
  ('taisor', false),
  ('glanza', false),
  ('universal', false)
ON CONFLICT (product_id) DO NOTHING;

-- 4. Create or upgrade customer_leads table (preserves old leads)
CREATE TABLE IF NOT EXISTS public.customer_leads (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  "formattedPhone" TEXT,
  brand TEXT,
  model TEXT,
  "productId" TEXT,
  "productName" TEXT,
  "consentGiven" BOOLEAN DEFAULT TRUE,
  "consentText" TEXT,
  "consentTimestamp" TIMESTAMPTZ DEFAULT NOW(),
  status TEXT DEFAULT 'New',
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Enable permissive RLS for server/anon tracking & admin reads
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on orders" ON public.orders;
CREATE POLICY "Allow all operations on orders"
  ON public.orders FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on analytics_events" ON public.analytics_events;
CREATE POLICY "Allow all operations on analytics_events"
  ON public.analytics_events FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on inventory" ON public.inventory;
CREATE POLICY "Allow all operations on inventory"
  ON public.inventory FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.customer_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all operations on customer_leads" ON public.customer_leads;
CREATE POLICY "Allow all operations on customer_leads"
  ON public.customer_leads FOR ALL USING (true) WITH CHECK (true);`;

const SUPABASE_RESET_ANALYTICS_SQL = `-- ============================================================================
-- OPTION 2: DELETE OLD ANALYTICS TABLE & CREATE FRESH ONE IN SUPABASE
-- Note: This ONLY resets analytics_events. Your orders, inventory, and
-- customer_leads tables remain 100% untouched.
-- ============================================================================

DROP TABLE IF EXISTS public.analytics_events;

CREATE TABLE public.analytics_events (
  id TEXT PRIMARY KEY,
  "sessionId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  url TEXT,
  category TEXT,
  duration_seconds INTEGER DEFAULT 0,
  referrer TEXT,
  brand TEXT,
  model TEXT,
  question TEXT,
  answer TEXT,
  "productId" TEXT,
  "productName" TEXT,
  price NUMERIC,
  amount NUMERIC,
  source TEXT DEFAULT 'direct',
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_analytics_events_timestamp ON public.analytics_events (timestamp DESC);
CREATE INDEX idx_analytics_events_type ON public.analytics_events ("eventType");
CREATE INDEX idx_analytics_events_session ON public.analytics_events ("sessionId");
CREATE INDEX idx_analytics_events_category ON public.analytics_events (category);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations on analytics_events"
  ON public.analytics_events FOR ALL USING (true) WITH CHECK (true);`;

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState<'analytics' | 'leads' | 'orders' | 'coupons' | 'offers' | 'blogs' | 'inventory' | 'database'>('analytics');
  const [analyticsRange, setAnalyticsRange] = useState<'all' | 'today' | '7days'>('all');
  const [analyticsStats, setAnalyticsStats] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [trackingModal, setTrackingModal] = useState<any | null>(null);
  const { isSoldOut, refreshInventory } = useInventory();

  // Leads State
  const [leads, setLeads] = useState<any[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'ALL' | 'New' | 'Contacted'>('ALL');
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);
  const [copiedSqlType, setCopiedSqlType] = useState<string | null>(null);
  const [confirmResetAnalytics, setConfirmResetAnalytics] = useState(false);
  const [resettingAnalytics, setResettingAnalytics] = useState(false);

  const getBearerHeaders = async (extraHeaders: Record<string, string> = {}): Promise<Record<string, string>> => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers: Record<string, string> = { ...extraHeaders };
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
    return headers;
  };

  const safeParseJson = async (res: Response): Promise<any | null> => {
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return null;
    }
    try {
      return await res.json();
    } catch {
      return null;
    }
  };

  const verifyAdminAccess = async (accessToken?: string): Promise<boolean> => {
    try {
      const tokenToUse = accessToken || (await supabase.auth.getSession()).data.session?.access_token;
      if (!tokenToUse) return false;
      const res = await fetch('/api/admin/verify', {
        headers: { Authorization: `Bearer ${tokenToUse}` },
      });
      if (!res.ok) return false;
      const data = await safeParseJson(res);
      return Boolean(data?.isAdmin);
    } catch {
      return false;
    }
  };

  useEffect(() => {
    let mounted = true;
    verifyAdminAccess().then((allowed) => {
      if (mounted) {
        setIsAuthenticated(allowed);
        setCheckingSession(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAnalytics();
      fetchLeads();
      fetchOrders();
      refreshInventory();

      // Auto-refresh analytics every 15 seconds while viewing admin dashboard
      const interval = setInterval(() => {
        fetchAnalytics(true);
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, analyticsRange]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError || !data.session?.access_token) {
        setError(signInError?.message || 'Authentication failed');
        return;
      }
      const allowed = await verifyAdminAccess(data.session.access_token);
      if (!allowed) {
        setError('Access denied: your account email is not in ADMIN_EMAILS.');
        return;
      }
      setIsAuthenticated(true);
      setPassword('');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    }
  };

  const fetchAnalytics = async (silent = false) => {
    if (!silent) setLoadingAnalytics(true);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch(`/api/analytics/stats?range=${analyticsRange}`, { headers });
      if (res.ok) {
        const data = await safeParseJson(res);
        if (data?.success && data.stats) {
          setAnalyticsStats(data.stats);
        }
      }
    } catch (err) {
      if (!silent) {
        console.error('Failed to fetch analytics stats:', err);
      }
    } finally {
      if (!silent) setLoadingAnalytics(false);
    }
  };

  const handleResetAnalytics = async () => {
    setResettingAnalytics(true);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/analytics/reset', { method: 'POST', headers });
      if (res.ok) {
        setConfirmResetAnalytics(false);
        await fetchAnalytics();
      }
    } catch (err) {
      console.error('Failed to reset analytics:', err);
    } finally {
      setResettingAnalytics(false);
    }
  };

  const fetchLeads = async () => {
    setLoadingLeads(true);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/leads', { headers });
      if (res.ok) {
        const data = await safeParseJson(res);
        if (data?.success && data.leads) {
          setLeads(data.leads);
        }
      }
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    } finally {
      setLoadingLeads(false);
    }
  };

  const toggleLeadStatus = async (leadId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'Contacted' ? 'New' : 'Contacted';
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, status: nextStatus } : l)));
      }
    } catch (err) {
      console.error('Failed to update lead status:', err);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLeadId(id);
    setTimeout(() => setCopiedLeadId(null), 2000);
  };

  const copySql = (sql: string, key: string) => {
    navigator.clipboard.writeText(sql);
    setCopiedSqlType(key);
    setTimeout(() => setCopiedSqlType(null), 2500);
  };

  const fetchOrders = async () => {
    setLoadingOrders(true);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/orders', { headers });
      if (res.ok) {
        const data = await safeParseJson(res);
        if (Array.isArray(data)) {
          setOrders(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleRetryShiprocket = async (orderId: string) => {
    setRetryingOrderId(orderId);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch(`/api/admin/shiprocket-retry/${orderId}`, {
        method: 'POST',
        headers,
      });
      const data = await safeParseJson(res);
      if (res.ok && data?.success) {
        fetchOrders();
      }
    } catch (err: any) {
      console.error('Shiprocket retry error:', err);
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleCancelOrderPreShip = async (orderId: string) => {
    setCancellingOrderId(orderId);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason: 'admin_cancelled_before_shipping' }),
      });
      if (res.ok) {
        await fetchOrders();
      }
    } catch (err) {
      console.error('Cancel order error:', err);
    } finally {
      setCancellingOrderId(null);
    }
  };

  const openLiveTracking = async (order: any) => {
    setTrackingModal({ order, loading: true });
    try {
      const params = new URLSearchParams();
      const awb = order.awbCode || order.awb_code;
      const shipmentId = order.shiprocketShipmentId || order.shiprocket_shipment_id;
      const srOrderId = order.shiprocketOrderId || order.shiprocket_order_id;
      if (awb) params.set('awb', awb);
      if (shipmentId) params.set('shipmentId', shipmentId);
      if (srOrderId) params.set('srOrderId', srOrderId);

      const res = await fetch(`/api/track-order/${encodeURIComponent(order.id)}?${params.toString()}`);
      const data = await safeParseJson(res);
      if (res.ok && data?.success) {
        setOrders(prev =>
          prev.map(o =>
            o.id === order.id
              ? {
                  ...o,
                  status: data.status || o.status,
                  awbCode: data.awbCode || o.awbCode,
                  courierName: data.courierName || o.courierName,
                  trackingUrl: data.trackingUrl || o.trackingUrl
                }
              : o
          )
        );
      }
      setTrackingModal({ order, loading: false, data });
    } catch {
      setTrackingModal({ order, loading: false, error: 'Failed to fetch tracking data' });
    }
  };

  const toggleSoldOut = async (productId: string) => {
    const currentStatus = isSoldOut(productId);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      await fetch('/api/inventory', {
        method: 'POST',
        headers,
        body: JSON.stringify({ productId, isSoldOut: !currentStatus })
      });
      await refreshInventory();
    } catch (err) {
      console.error('Failed to update inventory:', err);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F4F0E6] flex items-center justify-center p-4">
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-8 max-w-sm w-full shadow-lg">
          <div className="w-12 h-12 bg-[#0A1E3F] text-[#F4F0E6] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-['Anton'] uppercase text-center mb-1 text-[#0A1E3F]">Admin Portal</h1>
          <p className="text-xs text-gray-500 text-center mb-6 font-medium">QicDock Storefront &amp; Live Intelligence</p>
          {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-bold mb-4">{error}</div>}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0A1E3F] uppercase mb-1">Admin Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl px-4 py-3 focus:outline-none focus:border-[#0A1E3F] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0A1E3F] uppercase mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl px-4 py-3 focus:outline-none focus:border-[#0A1E3F] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={checkingSession}
              className="w-full bg-[#0A1E3F] text-[#F4F0E6] font-bold uppercase py-3.5 rounded-xl hover:bg-[#152B52] transition-colors cursor-pointer text-xs tracking-wider disabled:opacity-60"
            >
              {checkingSession ? 'Checking Session...' : 'Login to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const brandColors = ['#0A1E3F', '#2563EB', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

  return (
    <div className="min-h-screen bg-[#F4F0E6] text-[#0A1E3F] py-8 md:py-12 px-4 sm:px-6 lg:px-10">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-[11px] font-bold tracking-widest uppercase text-emerald-800">
                Live Storefront Telemetry • {analyticsStats?.activeUsersNow || 0} Active User{(analyticsStats?.activeUsersNow || 0) === 1 ? '' : 's'} Online Now
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-['Anton'] uppercase text-[#0A1E3F] tracking-wide">
              QicDock Admin &amp; <span className="text-[#0A1E3F]">Category Intelligence</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                fetchAnalytics();
                fetchLeads();
                fetchOrders();
                refreshInventory();
              }}
              className="flex items-center gap-1.5 text-xs font-bold bg-[#EBE5D9] border border-[#D6CDB8] px-4 py-2.5 rounded-xl text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#F4F0E6] transition-all cursor-pointer shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAnalytics || loadingOrders || loadingLeads ? 'animate-spin' : ''}`} />
              Sync Live Data
            </button>
            <button
              onClick={() => setIsAuthenticated(false)}
              className="text-xs font-bold text-gray-500 hover:text-red-600 uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-red-50 transition-colors cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-[#E2DAC8] pb-1 overflow-x-auto">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Live Category &amp; User Analytics
          </button>
          <button
            onClick={() => setActiveTab('leads')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'leads'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            Customer Phone Leads ({leads.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'orders'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            Orders &amp; Shiprocket ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab('coupons')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'coupons'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <Tag className="w-4 h-4" />
            Coupons
          </button>
          <button
            onClick={() => setActiveTab('offers')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'offers'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Offer Templates
          </button>
          <button
            onClick={() => setActiveTab('blogs')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'blogs'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <FileText className="w-4 h-4" />
            Blog Posts
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'inventory'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <Truck className="w-4 h-4" />
            Stock &amp; Inventory
          </button>
          <button
            onClick={() => setActiveTab('database')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'database'
                ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-md shadow-[#0A1E3F]/20'
                : 'bg-[#FAF7F0] text-gray-600 hover:text-[#0A1E3F] border border-[#E2DAC8]'
            }`}
          >
            <Database className="w-4 h-4" />
            Supabase DB Commands
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: ANALYTICS DASHBOARD (NEW WEBSITE CATEGORIES + PRESERVED RECORDS)    */}
        {/* ========================================================================= */}
        {activeTab === 'analytics' && (
          <div className="space-y-8 animate-in fade-in duration-300">

            {/* Filter Row */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Date Window:</span>
                {(['all', '7days', 'today'] as const).map(r => (
                  <button
                    key={r}
                    onClick={() => setAnalyticsRange(r)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      analyticsRange === r
                        ? 'bg-[#0A1E3F] text-[#F4F0E6]'
                        : 'bg-[#FAF7F0] text-gray-600 border border-[#E2DAC8] hover:border-[#D6CDB8]'
                    }`}
                  >
                    {r === 'all' ? 'All Time (Real-Time)' : r === '7days' ? 'Last 7 Days' : 'Today'}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs text-gray-500">
                  100% live real-time tracking (0 hardcoded data).
                </p>
                {!confirmResetAnalytics ? (
                  <button
                    onClick={() => setConfirmResetAnalytics(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-all cursor-pointer"
                  >
                    Reset Analytics to 0
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1 rounded-xl">
                    <span className="text-[11px] font-bold text-red-800">Clear all visitor &amp; view counts?</span>
                    <button
                      onClick={handleResetAnalytics}
                      disabled={resettingAnalytics}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                    >
                      {resettingAnalytics ? 'Resetting...' : 'Yes, Reset'}
                    </button>
                    <button
                      onClick={() => setConfirmResetAnalytics(false)}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* KPI Metrics Grid (6 Cards) */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">

              {/* Card 1: Live Active Users Now */}
              <div className="bg-[#0A1E3F] text-[#FAF7F0] border border-[#0A1E3F] rounded-2xl p-5 relative overflow-hidden shadow-md">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-widest">Active Users Now</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <div className="text-3xl font-['Anton'] text-white tracking-wide">
                  {analyticsStats?.activeUsersNow || 0}
                </div>
                <p className="text-[10px] text-gray-300 mt-1">Browsing in last 5 mins</p>
              </div>

              {/* Card 2: Unique Visitors */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 relative overflow-hidden group hover:border-[#0A1E3F] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Unique Visitors</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-['Anton'] text-[#0A1E3F] tracking-wide">
                  {analyticsStats?.totalVisitors || 0}
                </div>
                <p className="text-[10px] text-blue-700 font-semibold mt-1">
                  {analyticsStats?.totalPageViews || 0} total category/page views
                </p>
              </div>

              {/* Card 3: Avg. Engagement Time (Time Spent) */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 relative overflow-hidden group hover:border-[#0A1E3F] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Avg. Time Spent</span>
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-['Anton'] text-[#0A1E3F] tracking-wide">
                  {analyticsStats?.formattedAvgEngagementTime || '0s'}
                </div>
                <p className="text-[10px] text-indigo-700 font-semibold mt-1">
                  {analyticsStats?.formattedTotalEngagementTime || '0s'} total active time
                </p>
              </div>

              {/* Card 4: Assistant Engagement */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 relative overflow-hidden group hover:border-[#0A1E3F] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Assistant Users</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-['Anton'] text-[#0A1E3F] tracking-wide">
                  {analyticsStats?.assistantEngagements || 0}
                </div>
                <p className="text-[10px] text-purple-700 font-semibold mt-1">
                  {analyticsStats?.assistantAnswers || 0} assistant selections
                </p>
              </div>

              {/* Card 5: Adds to Cart & Combo Upgrades */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 relative overflow-hidden group hover:border-[#0A1E3F] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Added to Cart</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-['Anton'] text-[#0A1E3F] tracking-wide">
                  {analyticsStats?.totalAddToCart || 0}
                </div>
                <p className="text-[10px] text-amber-700 font-semibold mt-1">
                  {analyticsStats?.comboUpgrades || 0} combo upgrade clicks
                </p>
              </div>

              {/* Card 6: Orders & Revenue */}
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 relative overflow-hidden group hover:border-[#0A1E3F] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Orders ({analyticsStats?.conversionRate || 0}%)</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-['Anton'] text-emerald-800 tracking-wide">
                  {analyticsStats?.totalOrdersCount || 0}
                </div>
                <p className="text-[10px] text-emerald-700 font-bold mt-1">
                  ₹{(analyticsStats?.totalRevenue || 0).toLocaleString('en-IN')} GMV
                </p>
              </div>
            </div>

            {/* LIVE ACTIVE USERS BY CATEGORY PAGE RIGHT NOW */}
            <div className="bg-[#FAF7F0] border-2 border-[#0A1E3F] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2DAC8]">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                  <div>
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
                      Live Active Users by Category Page (Right Now)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Shows which category or product pages active visitors are viewing in real time (last 5 minutes)
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold bg-emerald-100 text-emerald-900 px-3 py-1 rounded-full self-start sm:self-auto">
                  {analyticsStats?.activeUsersNow || 0} Active Visitor{(analyticsStats?.activeUsersNow || 0) === 1 ? '' : 's'}
                </span>
              </div>

              {(!analyticsStats?.activeUsersByCategory || analyticsStats.activeUsersByCategory.length === 0) ? (
                <div className="py-6 text-center text-gray-500 text-xs">
                  No active visitors detected in the last 5 minutes. Open any category page in another tab to see it light up live!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {analyticsStats.activeUsersByCategory.map((item: any, idx: number) => (
                    <div
                      key={idx}
                      className="bg-white border border-[#D6CDB8] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          <span className="text-xs font-extrabold text-[#0A1E3F] truncate">{item.category}</span>
                        </div>
                        <span className="text-[10px] font-mono text-gray-400 truncate block mt-0.5">{item.path}</span>
                      </div>
                      <div className="shrink-0 bg-[#0A1E3F] text-[#F4F0E6] px-2.5 py-1 rounded-xl text-xs font-bold font-mono">
                        {item.activeUsers} online
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ROW 1: CATEGORY PAGE VIEWS BREAKDOWN (7 COLS) + NEW ASSISTANT SPACE CHOICES (5 COLS) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

              {/* Category Page Views Breakdown (7 cols) */}
              <div className="lg:col-span-7 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-5">
                <div className="flex justify-between items-center pb-4 border-b border-[#E2DAC8]">
                  <div>
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                      <Eye className="w-5 h-5 text-[#0A1E3F]" />
                      Category &amp; Page Views Breakdown (New Website)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Which category pages users view most, unique visitors per category, and cart adds
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-[#0A1E3F]/10 text-[#0A1E3F] px-2.5 py-1 rounded-full">
                    {analyticsStats?.totalPageViews || 0} Views
                  </span>
                </div>

                <div className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
                  {(analyticsStats?.categoryViewsDistribution || []).map((cat: any, idx: number) => {
                    const maxViews = Math.max(
                      ...(analyticsStats?.categoryViewsDistribution || []).map((c: any) => c.views || 0),
                      1
                    );
                    const barWidth = cat.views > 0 ? Math.round((cat.views / maxViews) * 100) : 0;

                    return (
                      <div key={idx} className="bg-white border border-[#E2DAC8] rounded-2xl p-3.5 space-y-2 shadow-2xs">
                        <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-[#0A1E3F] text-[#F4F0E6] text-[10px] flex items-center justify-center font-mono shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-[#0A1E3F] block truncate">{cat.category}</span>
                              <span className="text-[10px] font-mono text-gray-400 block truncate">{cat.path}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {cat.activeNow > 0 && (
                              <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                {cat.activeNow} active
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 font-semibold flex items-center gap-1">
                              <Clock className="w-3 h-3 text-indigo-600" />
                              {cat.formattedTotalTime || '0s'} ({cat.formattedAvgTime || '0s'}/user)
                            </span>
                            <span className="font-mono text-[11px] text-gray-600 bg-[#FAF7F0] px-2 py-0.5 rounded border border-[#E2DAC8]">
                              {cat.uniqueVisitors} visitor{cat.uniqueVisitors === 1 ? '' : 's'}
                            </span>
                            {cat.cartAdds > 0 && (
                              <span className="font-mono text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-bold">
                                {cat.cartAdds} cart{cat.cartAdds === 1 ? '' : 's'}
                              </span>
                            )}
                            <span className="font-bold font-mono text-[#0A1E3F] bg-[#EBE5D9] px-2.5 py-0.5 rounded-md">
                              {cat.views} view{cat.views === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>

                        {/* Visual Bar Track */}
                        <div className="w-full h-3.5 bg-[#EBE5D9] rounded-full overflow-hidden p-0.5">
                          <div
                            className="h-full bg-gradient-to-r from-[#0A1E3F] to-[#2563EB] rounded-full transition-all duration-700"
                            style={{ width: `${cat.views > 0 ? Math.max(barWidth, 6) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: New Assistant Choices + Top Products Added to Cart (5 cols) */}
              <div className="lg:col-span-5 space-y-8">

                {/* New Assistant "Where do you want to use the charger?" Breakdown */}
                <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-5">
                  <div className="pb-3 border-b border-[#E2DAC8]">
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#0A1E3F]" />
                      Assistant Charging Space Choices
                    </h3>
                    <p className="text-xs text-gray-500">
                      User responses to &ldquo;Where do you want to use the charger?&rdquo; in the updated Assistant
                    </p>
                  </div>

                  <div className="space-y-3">
                    {(analyticsStats?.assistantSpaceDistribution || []).map((space: any, idx: number) => (
                      <div key={idx} className="bg-white border border-[#E2DAC8] rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-[#0A1E3F] block">{space.label}</span>
                            <span className="text-[10px] text-purple-700 font-semibold">Recommends: {space.comboName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-gray-600 text-xs">{space.count} chosen</span>
                            <span className="font-bold text-[#0A1E3F] bg-[#EBE5D9] px-2 py-0.5 rounded">
                              {space.percentage}%
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-2.5 bg-[#EBE5D9] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-700 rounded-full transition-all duration-500"
                            style={{ width: `${space.count > 0 ? Math.max(space.percentage, 8) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Combos & Products Added to Cart */}
                <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-4">
                  <div className="pb-3 border-b border-[#E2DAC8] flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                        <ShoppingBag className="w-5 h-5 text-[#0A1E3F]" />
                        Top Products Added to Cart
                      </h3>
                      <p className="text-xs text-gray-500">Most popular combos &amp; chargers added to bag</p>
                    </div>
                  </div>

                  {(!analyticsStats?.topCartProducts || analyticsStats.topCartProducts.length === 0) ? (
                    <div className="py-8 text-center text-gray-400 text-xs">
                      No cart additions recorded in this date window yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                      {analyticsStats.topCartProducts.slice(0, 6).map((prod: any, idx: number) => (
                        <div
                          key={idx}
                          className="bg-white border border-[#E2DAC8] rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-[#0A1E3F] block truncate">{prod.productName}</span>
                            <span className="text-[10px] text-emerald-700 font-semibold">
                              Cart Value: ₹{(prod.totalValue || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <span className="shrink-0 bg-amber-100 text-amber-900 font-bold font-mono px-2.5 py-1 rounded-lg">
                            {prod.count}x added
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* ROW 2: CAR CONSOLE DOCK SELECTIONS & PRESERVED HISTORICAL CAR MODELS/BRANDS */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

              {/* Chart 1: Car Console Dock Models Selected (New Configurator + Preserved Legacy Assistant Records) (7 cols) */}
              <div className="lg:col-span-7 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-[#E2DAC8]">
                  <div>
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                      <Car className="w-5 h-5 text-[#0A1E3F]" />
                      Popular Car Console Docks &amp; Vehicle Models (Live + Preserved)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Combines car dock selections on 3-in-1, 5-in-1 &amp; Vehicle-Specific pages with preserved historical records
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-[#0A1E3F]/10 text-[#0A1E3F] px-2.5 py-1 rounded-full">
                    {analyticsStats?.modelDistribution?.length || 0} Models Tracked
                  </span>
                </div>

                {(!analyticsStats?.modelDistribution || analyticsStats.modelDistribution.length === 0) ? (
                  <div className="py-12 text-center text-gray-400 text-sm">
                    <Car className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    No car console dock selections recorded yet. Select a car dock on the 3-in-1, 5-in-1, or Vehicle Specific page!
                  </div>
                ) : (
                  <div className="space-y-3.5 pt-1">
                    {analyticsStats.modelDistribution.slice(0, 9).map((item: any, idx: number) => {
                      const maxCount = Math.max(...analyticsStats.modelDistribution.map((m: any) => m.count), 1);
                      const barWidth = Math.round((item.count / maxCount) * 100);

                      return (
                        <div key={idx} className="space-y-1.5">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-[#0A1E3F] flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-[#0A1E3F] text-[#F4F0E6] text-[10px] flex items-center justify-center font-mono">
                                #{idx + 1}
                              </span>
                              {item.model}
                            </span>
                            <span className="font-bold font-mono text-[#0A1E3F] bg-[#EBE5D9] px-2 py-0.5 rounded-md">
                              {item.count} selection{item.count > 1 ? 's' : ''}
                            </span>
                          </div>

                          <div className="w-full h-4 bg-[#EBE5D9] rounded-full overflow-hidden p-0.5">
                            <div
                              className="h-full bg-gradient-to-r from-[#0A1E3F] to-[#2563EB] rounded-full transition-all duration-700 flex items-center justify-end pr-2"
                              style={{ width: `${Math.max(barWidth, 8)}%` }}
                            >
                              <span className="text-[9px] font-bold text-white leading-none">{barWidth}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Chart 2: Car Brand Share (New Configurator + Preserved Historical Records) (5 cols) */}
              <div className="lg:col-span-5 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-6 flex flex-col justify-between">
                <div className="flex justify-between items-center pb-4 border-b border-[#E2DAC8]">
                  <div>
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                      <PieChartIcon className="w-5 h-5 text-[#0A1E3F]" />
                      Vehicle Brand Share (Live + Preserved)
                    </h3>
                    <p className="text-xs text-gray-500">Breakdown by car manufacturer (Maruti Suzuki, Mahindra, Toyota, Universal)</p>
                  </div>
                </div>

                {(!analyticsStats?.brandDistribution || analyticsStats.brandDistribution.length === 0) ? (
                  <div className="py-12 text-center text-gray-400 text-sm">
                    <PieChartIcon className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    No brand data recorded yet.
                  </div>
                ) : (
                  <div className="space-y-4 my-auto">
                    <div className="space-y-2.5">
                      {analyticsStats.brandDistribution.map((b: any, idx: number) => {
                        const color = brandColors[idx % brandColors.length];
                        return (
                          <div key={idx} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#EBE5D9]/60">
                            <div className="flex items-center gap-2.5">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }}></span>
                              <span className="font-bold text-[#0A1E3F]">{b.brand}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-gray-500">{b.count} selections</span>
                              <span className="font-bold text-[#0A1E3F] bg-[#FAF7F0] px-2 py-0.5 rounded border border-[#D6CDB8]">
                                {b.percentage}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ROW 3: CONVERSION FUNNEL (5 COLS) & LIVE USER INTERACTION STREAM (7 COLS) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

              {/* Conversion Funnel Breakdown (5 cols) */}
              <div className="lg:col-span-5 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-5">
                <div className="pb-3 border-b border-[#E2DAC8]">
                  <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                    <Activity className="w-5 h-5 text-[#0A1E3F]" />
                    Storefront Conversion Funnel
                  </h3>
                  <p className="text-xs text-gray-500">Progression from visitor session to completed order</p>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">1. Unique Site Visitors</span>
                      <span className="text-base font-bold text-[#0A1E3F]">
                        {analyticsStats?.totalVisitors || 0} sessions ({analyticsStats?.totalPageViews || 0} page views)
                      </span>
                    </div>
                    <span className="text-xs font-bold text-blue-900 bg-white px-2.5 py-1 rounded-full shadow-sm">100%</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-purple-800 uppercase tracking-wider block">2. Engaged with Assistant</span>
                      <span className="text-base font-bold text-[#0A1E3F]">{analyticsStats?.assistantEngagements || 0} engaged</span>
                    </div>
                    <span className="text-xs font-bold text-purple-900 bg-white px-2.5 py-1 rounded-full shadow-sm">
                      {analyticsStats?.totalVisitors
                        ? Math.round(((analyticsStats.assistantEngagements || 0) / analyticsStats.totalVisitors) * 100)
                        : 0}%
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">3. Added Combo / Charger to Cart</span>
                      <span className="text-base font-bold text-[#0A1E3F]">{analyticsStats?.totalAddToCart || 0} cart adds</span>
                    </div>
                    <span className="text-xs font-bold text-amber-900 bg-white px-2.5 py-1 rounded-full shadow-sm">
                      {analyticsStats?.totalVisitors
                        ? Math.round(((analyticsStats.totalAddToCart || 0) / analyticsStats.totalVisitors) * 100)
                        : 0}%
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">4. Completed Orders</span>
                      <span className="text-base font-bold text-emerald-900">{analyticsStats?.totalOrdersCount || 0} purchases</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-900 bg-white px-2.5 py-1 rounded-full shadow-sm">
                      {analyticsStats?.conversionRate || 0}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Category Engagement Time (Time Spent) Breakdown (7 cols) */}
              <div className="lg:col-span-7 bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2DAC8]">
                  <div>
                    <h3 className="text-lg font-bold font-['Anton'] uppercase tracking-wide text-[#0A1E3F] flex items-center gap-2">
                      <Clock className="w-5 h-5 text-[#0A1E3F]" />
                      Engagement Time Spent by Category (3-in-1, 5-in-1 &amp; Storefront)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Tracks active visible time users spend comparing combos and configuring docks on each category page
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-bold text-indigo-800 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                      Avg: {analyticsStats?.formattedAvgEngagementTime || '0s'} / visitor
                    </span>
                    <span className="text-xs font-bold text-[#0A1E3F] bg-[#EBE5D9] px-3 py-1 rounded-full">
                      Total: {analyticsStats?.formattedTotalEngagementTime || '0s'}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {(analyticsStats?.categoryViewsDistribution || []).slice(0, 7).map((cat: any, idx: number) => {
                    const maxTime = Math.max(
                      ...(analyticsStats?.categoryViewsDistribution || []).map((c: any) => c.totalDurationSeconds || 0),
                      1
                    );
                    const timeWidth = cat.totalDurationSeconds > 0 ? Math.round((cat.totalDurationSeconds / maxTime) * 100) : 0;

                    return (
                      <div key={idx} className="bg-white border border-[#E2DAC8] rounded-2xl p-3.5 space-y-2 shadow-2xs">
                        <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-bold text-[#0A1E3F] block truncate">{cat.category}</span>
                            <span className="text-[10px] font-mono text-gray-400 block truncate">{cat.path}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono text-gray-600 bg-[#FAF7F0] px-2 py-0.5 rounded border border-[#E2DAC8]">
                              Avg: <strong>{cat.formattedAvgTime || '0s'}</strong> / visitor
                            </span>
                            <span className="text-xs font-bold font-mono text-indigo-900 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-lg">
                              {cat.formattedTotalTime || '0s'} total
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-3 bg-[#EBE5D9] rounded-full overflow-hidden p-0.5">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-700 to-blue-500 rounded-full transition-all duration-700"
                            style={{ width: `${cat.totalDurationSeconds > 0 ? Math.max(timeWidth, 6) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: CUSTOMER PHONE LEADS */}
        {/* ========================================================================= */}
        {activeTab === 'leads' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-5 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Total Leads</span>
                  <div className="text-3xl font-['Anton'] text-[#0A1E3F]">{leads.length}</div>
                  <p className="text-[10px] text-gray-500 mt-1">Verified with calling consent</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#0A1E3F]/5 border border-[#0A1E3F]/15 flex items-center justify-center text-[#0A1E3F]">
                  <PhoneCall className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-5 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest block mb-1">New / Pending Follow-Up</span>
                  <div className="text-3xl font-['Anton'] text-amber-600">
                    {leads.filter(l => (l.status || 'New') === 'New').length}
                  </div>
                  <p className="text-[10px] text-amber-700 mt-1">Awaiting sales/order call</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600">
                  <Clock className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-5 shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Contacted Leads</span>
                  <div className="text-3xl font-['Anton'] text-emerald-700">
                    {leads.filter(l => l.status === 'Contacted').length}
                  </div>
                  <p className="text-[10px] text-emerald-700 mt-1">Successfully assisted</p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
              <div className="flex-1 max-w-md">
                <input
                  type="text"
                  value={leadSearch}
                  onChange={e => setLeadSearch(e.target.value)}
                  placeholder="Search by phone, car model, brand..."
                  className="w-full bg-white border border-[#D6CDB8] rounded-xl px-4 py-2.5 text-xs font-semibold text-[#0A1E3F] placeholder:text-gray-400 focus:outline-none focus:border-[#0A1E3F]"
                />
              </div>

              <div className="flex items-center gap-2">
                {(['ALL', 'New', 'Contacted'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setLeadStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      leadStatusFilter === st
                        ? 'bg-[#0A1E3F] text-[#F4F0E6]'
                        : 'bg-white text-gray-600 border border-[#E2DAC8] hover:border-[#D6CDB8]'
                    }`}
                  >
                    {st === 'ALL' ? 'All Leads' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl overflow-hidden shadow-sm">
              <div className="p-5 border-b border-[#E2DAC8] flex items-center justify-between">
                <h3 className="font-['Anton'] uppercase text-lg text-[#0A1E3F] tracking-wide flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#0A1E3F]" />
                  Customer Numbers &amp; Call Enquiries
                </h3>
                <span className="text-xs font-bold text-gray-500">
                  Showing{' '}
                  {
                    leads.filter(l => {
                      const matchesSearch =
                        !leadSearch ||
                        (l.phone && l.phone.includes(leadSearch)) ||
                        (l.brand && l.brand.toLowerCase().includes(leadSearch.toLowerCase())) ||
                        (l.model && l.model.toLowerCase().includes(leadSearch.toLowerCase()));
                      const matchesFilter = leadStatusFilter === 'ALL' || (l.status || 'New') === leadStatusFilter;
                      return matchesSearch && matchesFilter;
                    }).length
                  }{' '}
                  of {leads.length} leads
                </span>
              </div>

              {loadingLeads ? (
                <div className="py-16 text-center text-xs font-bold text-gray-500 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Loading customer leads...
                </div>
              ) : leads.length === 0 ? (
                <div className="py-16 text-center text-xs text-gray-500 space-y-1">
                  <p className="font-bold text-sm text-[#0A1E3F]">No customer phone leads captured yet</p>
                  <p>When users enter their mobile numbers, they will appear here live.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#EBE5D9]/60 text-gray-600 uppercase text-[10px] tracking-wider border-b border-[#E2DAC8]">
                        <th className="p-3.5 pl-5 font-bold">Customer Number</th>
                        <th className="p-3.5 font-bold">Vehicle / Interest</th>
                        <th className="p-3.5 font-bold">Source</th>
                        <th className="p-3.5 font-bold">Consent Status</th>
                        <th className="p-3.5 font-bold">Captured Date</th>
                        <th className="p-3.5 font-bold">Status</th>
                        <th className="p-3.5 pr-5 text-right font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2DAC8]">
                      {leads
                        .filter(l => {
                          const q = leadSearch.toLowerCase();
                          const matchesSearch =
                            !leadSearch ||
                            (l.phone && l.phone.includes(leadSearch)) ||
                            (l.brand && l.brand.toLowerCase().includes(q)) ||
                            (l.model && l.model.toLowerCase().includes(q)) ||
                            (l.source && l.source.toLowerCase().includes(q)) ||
                            (l.utmCampaign && l.utmCampaign.toLowerCase().includes(q));
                          const matchesFilter = leadStatusFilter === 'ALL' || (l.status || 'New') === leadStatusFilter;
                          return matchesSearch && matchesFilter;
                        })
                        .map(lead => {
                          const isContacted = lead.status === 'Contacted';
                          return (
                            <tr key={lead.id} className="hover:bg-white/60 transition-colors">
                              <td className="p-3.5 pl-5 font-bold text-[#0A1E3F]">
                                <div className="flex items-center gap-2">
                                  <span className="font-['Anton'] tracking-wider text-sm">
                                    {lead.formattedPhone || `+91 ${lead.phone}`}
                                  </span>
                                  <button
                                    onClick={() => copyToClipboard(lead.phone, lead.id)}
                                    title="Copy Phone Number"
                                    className="p-1 rounded-md text-gray-400 hover:text-[#0A1E3F] hover:bg-gray-100 transition-colors cursor-pointer"
                                  >
                                    {copiedLeadId === lead.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="p-3.5">
                                <div className="font-bold text-[#0A1E3F]">
                                  {lead.brand} - {lead.model}
                                </div>
                                <div className="text-[10px] text-gray-500">{lead.productName || 'Custom Vehicle Dock'}</div>
                              </td>
                              <td className="p-3.5">
                                <div className="font-bold text-[11px] uppercase tracking-wide text-[#0A1E3F]">
                                  {lead.source || 'direct'}
                                </div>
                                {(lead.utmCampaign || lead.utmMedium) && (
                                  <div className="text-[10px] text-gray-500 truncate max-w-[140px]">
                                    {[lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' · ')}
                                  </div>
                                )}
                              </td>
                              <td className="p-3.5">
                                <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Calling &amp; Delivery Consent
                                </span>
                              </td>
                              <td className="p-3.5 text-gray-600 text-[11px]">
                                {lead.createdAt
                                  ? new Date(lead.createdAt).toLocaleString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })
                                  : 'Recently'}
                              </td>
                              <td className="p-3.5">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                    isContacted
                                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}
                                >
                                  {isContacted ? 'Contacted' : 'New Lead'}
                                </span>
                              </td>
                              <td className="p-3.5 pr-5 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <a
                                    href={`tel:+91${lead.phone}`}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shadow-xs"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>Call</span>
                                  </a>
                                  <button
                                    onClick={() => toggleLeadStatus(lead.id, lead.status || 'New')}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                      isContacted
                                        ? 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                                        : 'bg-[#0A1E3F] text-white border-[#0A1E3F] hover:bg-[#152B52]'
                                    }`}
                                  >
                                    {isContacted ? 'Mark New' : 'Mark Contacted'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: ORDERS MANAGEMENT */}
        {/* ========================================================================= */}
        {activeTab === 'orders' && (
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-[#E2DAC8]">
              <div>
                <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">All Received Orders</h2>
                <p className="text-xs text-gray-500">Manage orders, payment status, and Shiprocket dispatching</p>
              </div>
              <span className="text-xs font-bold bg-[#0A1E3F] text-white px-3 py-1.5 rounded-full">{orders.length} total orders</span>
            </div>

            <div className="space-y-4 max-h-[900px] overflow-y-auto pr-1">
              {orders.length === 0 ? (
                <div className="py-16 text-center text-gray-500 text-sm">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  No orders received yet.
                </div>
              ) : (
                orders.map((order: any, idx: number) => {
                  const awb = order.awbCode || order.awb_code;
                  const courier = order.courierName || order.courier_name;
                  const srOrderId = order.shiprocketOrderId || order.shiprocket_order_id;
                  const srShipmentId = order.shiprocketShipmentId || order.shiprocket_shipment_id;

                  return (
                    <div key={idx} className="bg-white border border-[#D6CDB8] rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-gray-100">
                        <div>
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Order ID</span>
                          <p className="text-base font-bold text-[#0A1E3F] font-mono">{order.id}</p>
                          <p className="text-[11px] text-gray-500">
                            {order.date ? new Date(order.date).toLocaleString() : ''} • {order.email || order.shippingDetails?.email || 'N/A'}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">
                            {order.paymentGateway === 'COD' || order.paymentMethod === 'cod' ? 'COD Collectible' : 'Amount Paid'}
                          </span>
                          <p className="text-2xl font-['Anton'] text-emerald-700 tabular-nums">₹{order.amount || order.total}</p>
                          {(order.couponCode || order.prepaidDiscount > 0) && (
                            <p className="text-[11px] text-gray-600 font-medium">
                              {order.couponCode ? `Coupon ${order.couponCode} (-₹${order.couponDiscount || 0})` : ''}
                              {order.couponCode && order.prepaidDiscount > 0 ? ' · ' : ''}
                              {order.prepaidDiscount > 0 ? `Prepaid -₹${order.prepaidDiscount}` : ''}
                            </p>
                          )}
                          {order.status !== 'Cancelled' && order.status !== 'Delivered' && !String(order.status || '').toLowerCase().includes('rto') && (
                            <button
                              onClick={() => handleCancelOrderPreShip(order.id)}
                              disabled={cancellingOrderId === order.id}
                              className="mt-1.5 text-[11px] font-semibold text-red-700 hover:text-red-900 hover:underline cursor-pointer disabled:opacity-50"
                            >
                              {cancellingOrderId === order.id ? 'Cancelling...' : 'Cancel Order (Pre-Ship)'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Shiprocket Fulfillment Panel */}
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3.5 text-xs space-y-2">
                        <div className="flex justify-between items-center flex-wrap gap-2">
                          <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-emerald-700" /> Shiprocket Live Status:
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="bg-[#0A1E3F] text-white font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider">
                              {order.status || 'Processing'}
                            </span>
                            {awb ? (
                              <span className="bg-emerald-600 text-white font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider">
                                AWB Active
                              </span>
                            ) : (
                              <span className="bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider">
                                {srOrderId ? 'In Shiprocket (Awaiting Ship Now)' : 'Pending Sync'}
                              </span>
                            )}
                          </div>
                        </div>

                        {(awb || srOrderId || srShipmentId) ? (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                            <div>
                              <span className="text-gray-500 block">AWB Code:</span>
                              <strong className="font-mono text-[#0A1E3F]">{awb || 'Awaiting Ship Now'}</strong>
                            </div>
                            <div>
                              <span className="text-gray-500 block">Courier:</span>
                              <strong className="text-[#0A1E3F]">{courier || 'Unassigned'}</strong>
                            </div>
                            <div>
                              <span className="text-gray-500 block">SR Order ID:</span>
                              <strong className="font-mono text-[#0A1E3F]">{srOrderId || 'Generated'}</strong>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => openLiveTracking(order)}
                                className="inline-flex items-center gap-1 bg-[#0A1E3F] hover:bg-[#152B52] text-white px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" /> Sync &amp; Track
                              </button>
                              {!awb && (
                                <button
                                  onClick={() => handleRetryShiprocket(order.id)}
                                  disabled={retryingOrderId === order.id}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg font-bold text-[10px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <RefreshCw className={`w-3 h-3 ${retryingOrderId === order.id ? 'animate-spin' : ''}`} />
                                  {retryingOrderId === order.id ? 'Syncing...' : 'Sync Status'}
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-1">
                            <p className="text-amber-800 text-[11px]">Order not yet pushed to Shiprocket.</p>
                            <button
                              onClick={() => handleRetryShiprocket(order.id)}
                              disabled={retryingOrderId === order.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <RefreshCw className={`w-3 h-3 ${retryingOrderId === order.id ? 'animate-spin' : ''}`} />
                              {retryingOrderId === order.id ? 'Pushing...' : 'Push to Shiprocket'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Items Ordered */}
                      <div className="space-y-1 text-xs">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Purchased Items:</span>
                        {(order.items || []).map((it: any, i: number) => (
                          <div key={i} className="flex justify-between items-center py-1 border-b border-gray-50">
                            <span className="font-medium text-[#0A1E3F]">
                              {it.name || it.title} {it.variant ? `(${it.variant})` : ''} x {it.quantity || 1}
                            </span>
                            <span className="font-mono font-bold text-gray-700">₹{(it.price || 0) * (it.quantity || 1)}</span>
                          </div>
                        ))}
                      </div>

                      {/* Shipping Address */}
                      {order.shippingDetails && (
                        <div className="text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded-xl">
                          <strong className="text-gray-700 block mb-0.5">Shipping to:</strong>
                          {order.shippingDetails.name}, {order.shippingDetails.addressLine}, {order.shippingDetails.city || ''}{' '}
                          {order.shippingDetails.state} - {order.shippingDetails.pincode} • Phone: {order.shippingDetails.phone}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3B: COUPONS MANAGEMENT                                                */}
        {/* ========================================================================= */}
        {activeTab === 'coupons' && (
          <AdminCouponsTab getBearerHeaders={getBearerHeaders} products={ALL_PRODUCTS} />
        )}

        {/* ========================================================================= */}
        {/* TAB 3C: POPUP OFFER TEMPLATES                                             */}
        {/* ========================================================================= */}
        {activeTab === 'offers' && (
          <AdminOffersTab
            getBearerHeaders={getBearerHeaders}
            onOpenCouponsTab={() => setActiveTab('coupons')}
          />
        )}

        {/* ========================================================================= */}
        {/* TAB 3D: BLOG POSTS & SEO GUIDES (/blog)                                   */}
        {/* ========================================================================= */}
        {activeTab === 'blogs' && (
          <AdminBlogTab getBearerHeaders={getBearerHeaders} />
        )}

        {/* ========================================================================= */}
        {/* TAB 4: INVENTORY CONTROL */}
        {/* ========================================================================= */}
        {activeTab === 'inventory' && (
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-[#E2DAC8]">
              <div>
                <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">Product &amp; Category Stock Control</h2>
                <p className="text-xs text-gray-500">Toggle In Stock / Sold Out badges in real-time across all combos and car console docks</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ALL_PRODUCTS.map(prod => {
                const soldOut = isSoldOut(prod.id);
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-[#E2DAC8] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div>
                      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">{prod.category}</span>
                      <h4 className="text-sm font-bold text-[#0A1E3F] leading-snug">{prod.name}</h4>
                    </div>

                    <button
                      onClick={() => toggleSoldOut(prod.id)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
                        soldOut
                          ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {soldOut ? 'Sold Out' : 'In Stock'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: SUPABASE DB SETUP & MIGRATION COMMANDS                             */}
        {/* ========================================================================= */}
        {activeTab === 'database' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="bg-emerald-950 text-[#F4F0E6] border border-emerald-800 rounded-3xl p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                  Zero-Data-Loss Configuration Active • qicdock.store Only
                </span>
              </div>
              <h3 className="text-xl font-['Anton'] uppercase tracking-wide text-white">
                How Adding New Categories Works Without Losing Old Data
              </h3>
              <ul className="text-xs text-emerald-100/90 space-y-1.5 list-disc pl-5 leading-relaxed">
                <li>
                  <strong>Automatic Future Category Detection:</strong> Any new category URL added to the website (e.g.,{' '}
                  <code className="bg-emerald-900/80 px-1.5 py-0.5 rounded text-emerald-200">/category/new-combo-name</code> or{' '}
                  <code className="bg-emerald-900/80 px-1.5 py-0.5 rounded text-emerald-200">/product/new-car-dock</code>) is automatically detected, formatted into a clean category title, and added to the Analytics &amp; Engagement Time charts without affecting any existing category rows.
                </li>
                <li>
                  <strong>Schema-Resilient Supabase Storage:</strong> Every event stores its category and engagement time in both top-level columns and <code className="bg-emerald-900/80 px-1.5 py-0.5 rounded text-emerald-200">metadata</code> JSONB with automatic fallback—meaning even before you run any SQL update, <strong>0 events are ever dropped</strong>.
                </li>
                <li>
                  <strong>Permanent Historical Preservation:</strong> Old records (legacy categories, assistant answers, car models, orders, and phone leads) remain permanently merged from Supabase across all future code deployments.
                </li>
              </ul>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2DAC8]">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full mb-1">
                    Recommended • 100% Non-Destructive (Preserves All Historical Data)
                  </span>
                  <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">
                    Option 1: Upgrade Schema &amp; Preserve Old Records
                  </h2>
                  <p className="text-xs text-gray-500">
                    Safe to run anytime you add new categories or features. Uses <code className="font-mono">IF NOT EXISTS</code> and <code className="font-mono">ON CONFLICT DO NOTHING</code> so existing analytics, orders, leads, and inventory are 100% preserved.
                  </p>
                </div>
                <button
                  onClick={() => copySql(SUPABASE_PRESERVE_SQL, 'preserve')}
                  className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  {copiedSqlType === 'preserve' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedSqlType === 'preserve' ? 'Copied SQL!' : 'Copy Safe Upgrade SQL'}</span>
                </button>
              </div>

              <pre className="bg-[#0A1E3F] text-[#F4F0E6] p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed">
                {SUPABASE_PRESERVE_SQL}
              </pre>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2DAC8]">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-blue-800 bg-blue-100 px-2.5 py-0.5 rounded-full mb-1">
                    Popup Offer Templates • Safe &amp; Idempotent
                  </span>
                  <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">
                    Offer Templates Table SQL (Linked to Coupons)
                  </h2>
                  <p className="text-xs text-gray-500">
                    Run once in Supabase SQL Editor to create <code className="font-mono">public.offer_templates</code> for the Admin Offer Templates tab.
                  </p>
                </div>
                <button
                  onClick={() => copySql(OFFER_TEMPLATES_SQL, 'offers')}
                  className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  {copiedSqlType === 'offers' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedSqlType === 'offers' ? 'Copied SQL!' : 'Copy Offer Templates SQL'}</span>
                </button>
              </div>

              <pre className="bg-[#0A1E3F] text-[#F4F0E6] p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed">
                {OFFER_TEMPLATES_SQL}
              </pre>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2DAC8]">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-indigo-800 bg-indigo-100 px-2.5 py-0.5 rounded-full mb-1">
                    SEO Blog Templates • Safe &amp; Idempotent
                  </span>
                  <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">
                    Blog Posts Table SQL (/blog)
                  </h2>
                  <p className="text-xs text-gray-500">
                    Run once in Supabase SQL Editor to create <code className="font-mono">public.blog_posts</code> for the Admin Blog Posts tab.
                  </p>
                </div>
                <button
                  onClick={() => copySql(BLOG_POSTS_SQL, 'blogs')}
                  className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  {copiedSqlType === 'blogs' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedSqlType === 'blogs' ? 'Copied SQL!' : 'Copy Blog Posts SQL'}</span>
                </button>
              </div>

              <pre className="bg-[#0A1E3F] text-[#F4F0E6] p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed">
                {BLOG_POSTS_SQL}
              </pre>
            </div>

            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2DAC8]">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full mb-1">
                    Optional Clean Analytics Reset (Use Only When Starting From Zero)
                  </span>
                  <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">
                    Option 2: Drop Old Analytics Table &amp; Create Fresh One
                  </h2>
                  <p className="text-xs text-gray-500">
                    Do NOT run this if you want to keep historical analytics. Use this ONLY if you intentionally want to wipe analytics_events and start at 0.
                  </p>
                </div>
                <button
                  onClick={() => copySql(SUPABASE_RESET_ANALYTICS_SQL, 'reset')}
                  className="bg-amber-700 hover:bg-amber-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  {copiedSqlType === 'reset' ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedSqlType === 'reset' ? 'Copied SQL!' : 'Copy Clean Reset SQL'}</span>
                </button>
              </div>

              <pre className="bg-[#0A1E3F] text-[#F4F0E6] p-4 rounded-2xl text-xs font-mono overflow-x-auto leading-relaxed">
                {SUPABASE_RESET_ANALYTICS_SQL}
              </pre>
            </div>
          </div>
        )}

        {/* Live Tracking Modal */}
        {trackingModal && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 max-w-lg w-full shadow-2xl relative animate-in zoom-in-95">
              <button
                onClick={() => setTrackingModal(null)}
                className="absolute top-4 right-4 text-gray-500 hover:text-black p-1 rounded-full bg-[#EBE5D9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-['Anton'] uppercase text-[#0A1E3F] mb-4">Live Shipment Tracking</h3>

              {trackingModal.loading ? (
                <div className="py-12 text-center text-sm font-bold flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Fetching live tracking from Shiprocket...
                </div>
              ) : trackingModal.error ? (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl text-xs font-bold">{trackingModal.error}</div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="bg-white border border-[#E2DAC8] rounded-xl p-4 space-y-1.5">
                    <p className="font-bold text-[#0A1E3F]">
                      AWB:{' '}
                      <span className="font-mono">
                        {trackingModal.data?.awbCode || trackingModal.order?.awbCode || trackingModal.order?.awb_code || 'Pending'}
                      </span>
                    </p>
                    <p className="text-gray-600">
                      Courier:{' '}
                      <strong>
                        {trackingModal.data?.courierName ||
                          trackingModal.order?.courierName ||
                          trackingModal.order?.courier_name ||
                          'Shiprocket'}
                      </strong>
                    </p>
                    <p className="text-emerald-700 font-bold">
                      Live Status:{' '}
                      <span className="uppercase">{trackingModal.data?.status || trackingModal.order?.status || 'Processing'}</span>
                    </p>
                    {trackingModal.data?.etd && (
                      <p className="text-gray-600">
                        Estimated Delivery: <strong>{trackingModal.data.etd}</strong>
                      </p>
                    )}
                  </div>

                  {(trackingModal.data?.activities?.length > 0 ||
                    trackingModal.data?.liveTracking?.shipment_track_activities?.length > 0) && (
                    <div className="bg-white border border-[#E2DAC8] rounded-xl p-4 max-h-56 overflow-y-auto space-y-3">
                      <p className="font-bold uppercase text-[10px] text-gray-500 tracking-wider">Courier Scan History</p>
                      {(trackingModal.data.activities || trackingModal.data.liveTracking.shipment_track_activities).map(
                        (act: any, idx: number) => (
                          <div key={idx} className="border-l-2 border-emerald-500 pl-3 py-0.5">
                            <p className="font-bold text-[#0A1E3F]">{act['sr-status-label'] || act.activity || act.status}</p>
                            <p className="text-[11px] text-gray-500">
                              {act.location ? `${act.location} • ` : ''}
                              {act.date}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
