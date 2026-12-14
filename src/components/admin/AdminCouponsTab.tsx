import React, { useState, useEffect, useCallback } from 'react';
import {
  Tag,
  Plus,
  RefreshCw,
  Edit3,
  Eye,
  Archive,
  X,
  AlertTriangle,
  Lock,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';

interface ProductOption {
  id: string;
  name: string;
  category: string;
}

interface AdminCouponsTabProps {
  getBearerHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;
  products: ProductOption[];
}

type CouponFilter = 'all' | 'active' | 'paused' | 'expired' | 'archived';

interface CouponFormState {
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value_input: string; // percent (1-100) OR rupees (for fixed)
  max_discount_rupees: string;
  min_order_rupees: string;
  applicable_product_ids: string[];
  max_total_uses: string;
  max_uses_per_customer: string;
  starts_at_ist: string;
  expires_at_ist: string;
  allow_cod: boolean;
  stacks_with_prepaid: boolean;
  is_active: boolean;
}

const DEFAULT_FORM: CouponFormState = {
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value_input: '10',
  max_discount_rupees: '',
  min_order_rupees: '0',
  applicable_product_ids: [],
  max_total_uses: '',
  max_uses_per_customer: '1',
  starts_at_ist: '',
  expires_at_ist: '',
  allow_cod: true,
  stacks_with_prepaid: true,
  is_active: true,
};

/** Format UTC ISO string into readable IST display string */
function formatIstDisplay(iso?: string | null): string {
  if (!iso) return 'No expiry';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}

/** Convert UTC ISO string into YYYY-MM-DDTHH:mm in IST (+05:30) for datetime-local inputs */
function utcIsoToIstInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(
    ist.getUTCHours()
  )}:${pad(ist.getUTCMinutes())}`;
}

/** Convert IST datetime-local string (YYYY-MM-DDTHH:mm) into UTC ISO string */
function istInputToUtcIso(istLocal: string): string | null {
  const trimmed = istLocal.trim();
  if (!trimmed) return null;
  const d = new Date(`${trimmed}:00+05:30`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatRupeesFromPaise(paise?: number | null): string {
  const val = Number(paise || 0) / 100;
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function formatDiscountLabel(coupon: any): string {
  if (coupon.discount_type === 'fixed') {
    return `${formatRupeesFromPaise(coupon.discount_value)} flat`;
  }
  const pct = `${coupon.discount_value}%`;
  if (coupon.max_discount_paise) {
    return `${pct} up to ${formatRupeesFromPaise(coupon.max_discount_paise)}`;
  }
  return `${pct} off`;
}

export default function AdminCouponsTab({ getBearerHeaders, products }: AdminCouponsTabProps) {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [filter, setFilter] = useState<CouponFilter>('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Modal & drawer state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);
  const [form, setForm] = useState<CouponFormState>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailCoupon, setDetailCoupon] = useState<any | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pauseConfirmId, setPauseConfirmId] = useState<string | null>(null);

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/admin/coupons?filter=all', { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to load coupons.');
        return;
      }
      setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while loading coupons.');
    } finally {
      setLoading(false);
    }
  }, [getBearerHeaders]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const counts = {
    all: coupons.length,
    active: coupons.filter(c => c.derivedState === 'active').length,
    paused: coupons.filter(c => c.derivedState === 'paused').length,
    expired: coupons.filter(c => c.derivedState === 'expired').length,
    archived: coupons.filter(c => c.derivedState === 'archived').length,
  };

  const visibleCoupons =
    filter === 'all' ? coupons : coupons.filter(c => c.derivedState === filter);

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (coupon: any) => {
    setEditingCoupon(coupon);
    setForm({
      code: coupon.code || '',
      description: coupon.description || '',
      discount_type: coupon.discount_type === 'fixed' ? 'fixed' : 'percentage',
      discount_value_input:
        coupon.discount_type === 'fixed'
          ? String(Number(coupon.discount_value || 0) / 100)
          : String(coupon.discount_value || ''),
      max_discount_rupees: coupon.max_discount_paise
        ? String(Number(coupon.max_discount_paise) / 100)
        : '',
      min_order_rupees: String(Number(coupon.min_order_paise || 0) / 100),
      applicable_product_ids: Array.isArray(coupon.applicable_product_ids)
        ? coupon.applicable_product_ids
        : [],
      max_total_uses:
        coupon.max_total_uses !== null && coupon.max_total_uses !== undefined
          ? String(coupon.max_total_uses)
          : '',
      max_uses_per_customer: String(coupon.max_uses_per_customer || 1),
      starts_at_ist: utcIsoToIstInput(coupon.starts_at),
      expires_at_ist: utcIsoToIstInput(coupon.expires_at),
      allow_cod: coupon.allow_cod !== false,
      stacks_with_prepaid: coupon.stacks_with_prepaid !== false,
      is_active: Boolean(coupon.is_active),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const toggleProductScope = (productId: string) => {
    setForm(prev => {
      const exists = prev.applicable_product_ids.includes(productId);
      return {
        ...prev,
        applicable_product_ids: exists
          ? prev.applicable_product_ids.filter(id => id !== productId)
          : [...prev.applicable_product_ids, productId],
      };
    });
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      const discountValueNumeric = Number(form.discount_value_input);
      const discountValueForDb =
        form.discount_type === 'fixed'
          ? Math.round(discountValueNumeric * 100)
          : Math.trunc(discountValueNumeric);

      const maxDiscountPaise =
        form.discount_type === 'percentage' && form.max_discount_rupees.trim() !== ''
          ? Math.round(Number(form.max_discount_rupees) * 100)
          : null;

      const minOrderPaise =
        form.min_order_rupees.trim() !== ''
          ? Math.max(0, Math.round(Number(form.min_order_rupees) * 100))
          : 0;

      const isLocked = Boolean(editingCoupon?.stats?.hasAnyRedemption);

      const payload: Record<string, any> = {
        description: form.description.trim() || null,
        min_order_paise: minOrderPaise,
        applicable_product_ids:
          form.applicable_product_ids.length > 0 ? form.applicable_product_ids : null,
        max_total_uses:
          form.max_total_uses.trim() !== '' ? Math.trunc(Number(form.max_total_uses)) : null,
        max_uses_per_customer: Math.max(1, Math.trunc(Number(form.max_uses_per_customer) || 1)),
        starts_at: istInputToUtcIso(form.starts_at_ist),
        expires_at: istInputToUtcIso(form.expires_at_ist),
        allow_cod: form.allow_cod,
        stacks_with_prepaid: form.stacks_with_prepaid,
        is_active: form.is_active,
      };

      if (!isLocked) {
        payload.code = form.code.trim().toUpperCase();
        payload.discount_type = form.discount_type;
        payload.discount_value = discountValueForDb;
        payload.max_discount_paise = maxDiscountPaise;
      }

      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const url = editingCoupon
        ? `/api/admin/coupons/${encodeURIComponent(editingCoupon.id)}`
        : '/api/admin/coupons';
      const method = editingCoupon ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not save coupon.');
        return;
      }

      setModalOpen(false);
      setNoticeMsg(
        editingCoupon
          ? `Updated coupon ${data.coupon?.code || editingCoupon.code}.`
          : `Created coupon ${data.coupon?.code || payload.code}.`
      );
      await fetchCoupons();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: any, nextActive: boolean) => {
    setTogglingId(coupon.id);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to update coupon status.');
        return;
      }
      setPauseConfirmId(null);
      setNoticeMsg(
        nextActive
          ? `Coupon ${coupon.code} is now active.`
          : `Coupon ${coupon.code} paused. Checkouts already in progress (up to 20 min) will still complete.`
      );
      await fetchCoupons();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to toggle coupon.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleArchiveCoupon = async (coupon: any) => {
    setTogglingId(coupon.id);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ archived: !coupon.archived }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to update archive state.');
        return;
      }
      setNoticeMsg(
        !coupon.archived ? `Coupon ${coupon.code} archived.` : `Coupon ${coupon.code} restored from archive.`
      );
      await fetchCoupons();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to archive coupon.');
    } finally {
      setTogglingId(null);
    }
  };

  const isFormLocked = Boolean(editingCoupon?.stats?.hasAnyRedemption);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2DAC8]">
          <div>
            <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F] tracking-wide">
              Coupons &amp; Discounts
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Create, pause, and audit discount codes · All times shown in IST (stored in UTC)
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={fetchCoupons}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EBE5D9] border border-[#D6CDB8] text-[#0A1E3F] hover:bg-[#E2DAC8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Coupon
            </button>
          </div>
        </div>

        {/* Filter Segmented Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EBE5D9] rounded-xl border border-[#D6CDB8]">
            {(['all', 'active', 'paused', 'expired', 'archived'] as CouponFilter[]).map(tab => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab
                    ? 'bg-[#0A1E3F] text-[#F4F0E6]'
                    : 'text-[#0A1E3F]/70 hover:text-[#0A1E3F]'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            ))}
          </div>

          <div className="text-xs text-gray-500 tabular-nums">
            Total redemptions:{' '}
            <strong className="text-[#0A1E3F]">
              {coupons.reduce((sum, c) => sum + (c.stats?.totalUses || 0), 0)}
            </strong>{' '}
            · Active holds:{' '}
            <strong className="text-[#0A1E3F]">
              {coupons.reduce((sum, c) => sum + (c.stats?.activeReservations || 0), 0)}
            </strong>
          </div>
        </div>

        {/* Feedback Banners */}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="text-red-600 hover:text-red-900 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {noticeMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-2">
            <span>{noticeMsg}</span>
            <button onClick={() => setNoticeMsg(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Coupons Data Table */}
        {loading && coupons.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-500">Loading coupons from Supabase...</div>
        ) : visibleCoupons.length === 0 ? (
          <div className="py-14 text-center space-y-3 border border-dashed border-[#D6CDB8] rounded-2xl">
            <Tag className="w-8 h-8 text-[#0A1E3F]/30 mx-auto" />
            <p className="text-sm font-semibold text-[#0A1E3F]">
              {filter === 'all' ? 'No coupons created yet' : `No ${filter} coupons`}
            </p>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              Create your first coupon code to offer percentage or flat discounts across Prepaid and COD orders.
            </p>
            {filter === 'all' && (
              <button
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Coupon
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2DAC8] rounded-2xl bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2DAC8] bg-[#FAF7F0] text-[11px] font-semibold text-[#0A1E3F]/70">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-3">Discount</th>
                  <th className="py-3 px-3 text-right">Min Order</th>
                  <th className="py-3 px-3 text-right">Uses</th>
                  <th className="py-3 px-3 text-right">Discount Given</th>
                  <th className="py-3 px-3 text-right">Revenue</th>
                  <th className="py-3 px-3">Rules</th>
                  <th className="py-3 px-3">Expiry (IST)</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBE5D9]">
                {visibleCoupons.map(c => {
                  const st = c.stats || {};
                  const usesText = c.max_total_uses
                    ? `${st.totalUses || 0} / ${c.max_total_uses}`
                    : `${st.totalUses || 0} / ∞`;
                  const hasAlerts =
                    (st.overRedemptionCount || 0) > 0 || (st.repeatAddressFlagCount || 0) > 0;

                  return (
                    <React.Fragment key={c.id}>
                      <tr className="hover:bg-[#FAF7F0]/60 transition-colors align-top">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#0A1E3F] text-sm">
                              {c.code}
                            </span>
                            {st.hasAnyRedemption && (
                              <span title="Discount values locked after first redemption">
                                <Lock className="w-3 h-3 text-gray-400" />
                              </span>
                            )}
                          </div>
                          {c.description && (
                            <p className="text-[11px] text-gray-500 mt-0.5 max-w-[180px] truncate">
                              {c.description}
                            </p>
                          )}
                          {hasAlerts && (
                            <div className="text-[11px] text-amber-700 font-medium mt-1 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>
                                {st.overRedemptionCount > 0
                                  ? `${st.overRedemptionCount} over-redemption`
                                  : ''}
                                {st.overRedemptionCount > 0 && st.repeatAddressFlagCount > 0
                                  ? ' · '
                                  : ''}
                                {st.repeatAddressFlagCount > 0
                                  ? `${st.repeatAddressFlagCount} repeat-address flag`
                                  : ''}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 font-semibold text-[#0A1E3F] whitespace-nowrap">
                          {formatDiscountLabel(c)}
                          {Array.isArray(c.applicable_product_ids) &&
                            c.applicable_product_ids.length > 0 && (
                              <div className="text-[11px] font-normal text-gray-500 mt-0.5">
                                {c.applicable_product_ids.length} product
                                {c.applicable_product_ids.length === 1 ? '' : 's'} only
                              </div>
                            )}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-gray-700 whitespace-nowrap">
                          {c.min_order_paise > 0 ? formatRupeesFromPaise(c.min_order_paise) : 'None'}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#0A1E3F]">{usesText}</div>
                          {st.activeReservations > 0 && (
                            <div className="text-[11px] text-amber-700">
                              +{st.activeReservations} reserved
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-gray-800 whitespace-nowrap">
                          ₹{(st.totalDiscountInr || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800 whitespace-nowrap">
                          ₹{(st.totalRevenueInr || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 px-3 text-[11px] text-gray-600 whitespace-nowrap">
                          <div>{c.allow_cod ? 'COD allowed' : 'Prepaid only'}</div>
                          <div className="text-gray-500">
                            {c.stacks_with_prepaid ? 'Stacks w/ 2% prepaid' : 'No prepaid stack'}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-[11px] text-gray-600 whitespace-nowrap tabular-nums">
                          {formatIstDisplay(c.expires_at)}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="space-y-1">
                            <span
                              className={`text-xs font-semibold capitalize ${
                                c.derivedState === 'active'
                                  ? 'text-emerald-700'
                                  : c.derivedState === 'paused'
                                  ? 'text-amber-700'
                                  : c.derivedState === 'expired'
                                  ? 'text-red-700'
                                  : 'text-gray-500'
                              }`}
                            >
                              {c.derivedState}
                            </span>

                            {!c.archived && c.derivedState !== 'expired' && (
                              <div>
                                {c.is_active ? (
                                  pauseConfirmId === c.id ? (
                                    <div className="mt-1 p-2 rounded-lg bg-amber-50 border border-amber-200 max-w-[200px] whitespace-normal space-y-1.5">
                                      <p className="text-[11px] text-amber-900 leading-snug">
                                        Checkouts already in progress (up to 20 min) will still complete.
                                      </p>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() => handleToggleActive(c, false)}
                                          disabled={togglingId === c.id}
                                          className="px-2 py-1 rounded bg-amber-700 text-white text-[11px] font-semibold hover:bg-amber-800 cursor-pointer"
                                        >
                                          Confirm Pause
                                        </button>
                                        <button
                                          onClick={() => setPauseConfirmId(null)}
                                          className="px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => setPauseConfirmId(c.id)}
                                      disabled={togglingId === c.id}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:text-amber-950 cursor-pointer"
                                    >
                                      <PauseCircle className="w-3.5 h-3.5" />
                                      Pause
                                    </button>
                                  )
                                ) : (
                                  <button
                                    onClick={() => handleToggleActive(c, true)}
                                    disabled={togglingId === c.id}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                                  >
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    Activate
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setDetailCoupon(c)}
                              title="View stats & review flags"
                              className="p-1.5 rounded-lg text-gray-600 hover:text-[#0A1E3F] hover:bg-[#EBE5D9] transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openEditModal(c)}
                              title="Edit coupon"
                              className="p-1.5 rounded-lg text-gray-600 hover:text-[#0A1E3F] hover:bg-[#EBE5D9] transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleArchiveCoupon(c)}
                              disabled={togglingId === c.id}
                              title={c.archived ? 'Restore from archive' : 'Archive coupon'}
                              className="p-1.5 rounded-lg text-gray-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Coupon Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 max-w-2xl w-full shadow-2xl relative my-8 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-gray-500 hover:text-[#0A1E3F] p-1.5 rounded-xl bg-[#EBE5D9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-xl font-['Anton'] uppercase text-[#0A1E3F] tracking-wide mb-1">
              {editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create New Coupon'}
            </h3>
            <p className="text-xs text-gray-600 mb-5">
              {isFormLocked
                ? 'This coupon has been redeemed. Pause this and create a new code to change the discount.'
                : 'Configure discount rules, limits, and active window (IST).'}
            </p>

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-3.5 py-2.5 rounded-xl text-xs font-medium mb-4">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveForm} className="space-y-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isFormLocked}
                    title={
                      isFormLocked
                        ? 'Pause this and create a new code to change the discount.'
                        : undefined
                    }
                    value={form.code}
                    onChange={e =>
                      setForm(p => ({ ...p, code: e.target.value.toUpperCase().replace(/\s+/g, '') }))
                    }
                    placeholder="WELCOME10"
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono font-bold text-[#0A1E3F] disabled:bg-[#EBE5D9] disabled:text-gray-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#0A1E3F]">
                      Description / Terms &amp; Conditions{' '}
                      <span className="font-normal text-gray-500">(shown under &ldquo;View T&amp;C&rdquo; in Cart)</span>
                    </label>
                    <span className="text-[11px] text-gray-400">
                      {form.description.length}/1000
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={form.description}
                    onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                    placeholder="e.g. Valid on orders above ₹999. Applicable once per customer. Cannot be combined with other coupon codes."
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 text-[#0A1E3F] resize-y leading-relaxed"
                  />
                </div>
              </div>

              {/* Discount Type, Value, Cap */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">Discount Type</label>
                  <select
                    disabled={isFormLocked}
                    title={
                      isFormLocked
                        ? 'Pause this and create a new code to change the discount.'
                        : undefined
                    }
                    value={form.discount_type}
                    onChange={e =>
                      setForm(p => ({
                        ...p,
                        discount_type: e.target.value === 'fixed' ? 'fixed' : 'percentage',
                      }))
                    }
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 text-[#0A1E3F] disabled:bg-[#EBE5D9] disabled:text-gray-500"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    {form.discount_type === 'percentage' ? 'Percent Off (1–100) *' : 'Flat Discount (₹) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={form.discount_type === 'percentage' ? 100 : undefined}
                    step={form.discount_type === 'percentage' ? 1 : 1}
                    disabled={isFormLocked}
                    title={
                      isFormLocked
                        ? 'Pause this and create a new code to change the discount.'
                        : undefined
                    }
                    value={form.discount_value_input}
                    onChange={e => setForm(p => ({ ...p, discount_value_input: e.target.value }))}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono tabular-nums text-[#0A1E3F] disabled:bg-[#EBE5D9] disabled:text-gray-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Max Cap (₹, optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    disabled={isFormLocked || form.discount_type === 'fixed'}
                    title={
                      isFormLocked
                        ? 'Pause this and create a new code to change the discount.'
                        : undefined
                    }
                    value={form.discount_type === 'fixed' ? '' : form.max_discount_rupees}
                    onChange={e => setForm(p => ({ ...p, max_discount_rupees: e.target.value }))}
                    placeholder={form.discount_type === 'fixed' ? 'N/A for flat' : 'e.g. 300'}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono tabular-nums text-[#0A1E3F] disabled:bg-[#EBE5D9] disabled:text-gray-500"
                  />
                </div>
              </div>

              {/* Limits */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.min_order_rupees}
                    onChange={e => setForm(p => ({ ...p, min_order_rupees: e.target.value }))}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono tabular-nums text-[#0A1E3F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Max Total Uses (blank = ∞)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={form.max_total_uses}
                    onChange={e => setForm(p => ({ ...p, max_total_uses: e.target.value }))}
                    placeholder="Unlimited"
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono tabular-nums text-[#0A1E3F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Uses Per Customer
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={form.max_uses_per_customer}
                    onChange={e => setForm(p => ({ ...p, max_uses_per_customer: e.target.value }))}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 font-mono tabular-nums text-[#0A1E3F]"
                  />
                </div>
              </div>

              {/* Schedule in IST */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Starts At (IST, optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.starts_at_ist}
                    onChange={e => setForm(p => ({ ...p, starts_at_ist: e.target.value }))}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 text-[#0A1E3F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Expires At (IST, optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expires_at_ist}
                    onChange={e => setForm(p => ({ ...p, expires_at_ist: e.target.value }))}
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2 text-[#0A1E3F]"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 bg-white border border-[#D6CDB8] rounded-xl px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allow_cod}
                    onChange={e => setForm(p => ({ ...p, allow_cod: e.target.checked }))}
                    className="accent-[#0A1E3F] w-4 h-4"
                  />
                  <span className="font-semibold text-[#0A1E3F]">Allow on COD</span>
                </label>
                <label className="flex items-center gap-2 bg-white border border-[#D6CDB8] rounded-xl px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.stacks_with_prepaid}
                    onChange={e => setForm(p => ({ ...p, stacks_with_prepaid: e.target.checked }))}
                    className="accent-[#0A1E3F] w-4 h-4"
                  />
                  <span className="font-semibold text-[#0A1E3F]">Stack w/ 2% Prepaid</span>
                </label>
                <label className="flex items-center gap-2 bg-white border border-[#D6CDB8] rounded-xl px-3 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
                    className="accent-[#0A1E3F] w-4 h-4"
                  />
                  <span className="font-semibold text-[#0A1E3F]">Active Immediately</span>
                </label>
              </div>

              {/* Product Scope */}
              <div className="pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="font-semibold text-[#0A1E3F]">
                    Applicable Products{' '}
                    <span className="font-normal text-gray-500">
                      (
                      {form.applicable_product_ids.length === 0
                        ? 'Site-wide — all products'
                        : `${form.applicable_product_ids.length} of ${products.length} selected`}
                      )
                    </span>
                  </label>
                  <div className="flex items-center gap-3">
                    {form.applicable_product_ids.length < products.length && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm(p => ({
                            ...p,
                            applicable_product_ids: products.map(prod => prod.id),
                          }))
                        }
                        className="text-[11px] font-semibold text-[#0A1E3F] hover:underline cursor-pointer"
                      >
                        Select All ({products.length})
                      </button>
                    )}
                    {form.applicable_product_ids.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, applicable_product_ids: [] }))}
                        className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        Clear All (Site-wide)
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-36 overflow-y-auto bg-white border border-[#D6CDB8] rounded-xl p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {products.map(prod => (
                    <label
                      key={prod.id}
                      className="flex items-center gap-2 text-[11px] text-[#0A1E3F] cursor-pointer hover:bg-[#FAF7F0] px-1.5 py-1 rounded"
                    >
                      <input
                        type="checkbox"
                        checked={form.applicable_product_ids.includes(prod.id)}
                        onChange={() => toggleProductScope(prod.id)}
                        className="accent-[#0A1E3F]"
                      />
                      <span className="truncate">{prod.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2DAC8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:text-[#0A1E3F] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingCoupon ? 'Save Changes' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupon Analytics & Review Flags Detail Modal */}
      {detailCoupon && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 max-w-2xl w-full shadow-2xl relative my-8 max-h-[90vh] overflow-y-auto space-y-5">
            <button
              onClick={() => setDetailCoupon(null)}
              className="absolute top-5 right-5 text-gray-500 hover:text-[#0A1E3F] p-1.5 rounded-xl bg-[#EBE5D9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <h3 className="text-xl font-['Anton'] uppercase text-[#0A1E3F] tracking-wide">
                {detailCoupon.code} — Performance &amp; Audit
              </h3>
              <p className="text-xs text-gray-600 mt-0.5">
                {formatDiscountLabel(detailCoupon)} ·{' '}
                {detailCoupon.allow_cod ? 'COD Allowed' : 'Prepaid Only'} ·{' '}
                {detailCoupon.stacks_with_prepaid ? 'Stacks with 2% Prepaid' : 'No Prepaid Stack'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-white border border-[#E2DAC8] rounded-xl p-3">
                <span className="text-[11px] text-gray-500 block">Prepaid / COD</span>
                <strong className="text-base font-mono tabular-nums text-[#0A1E3F]">
                  {detailCoupon.stats?.prepaidCount || 0} / {detailCoupon.stats?.codCount || 0}
                </strong>
              </div>
              <div className="bg-white border border-[#E2DAC8] rounded-xl p-3">
                <span className="text-[11px] text-gray-500 block">Total Discount</span>
                <strong className="text-base font-mono tabular-nums text-[#0A1E3F]">
                  ₹{(detailCoupon.stats?.totalDiscountInr || 0).toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="bg-white border border-[#E2DAC8] rounded-xl p-3">
                <span className="text-[11px] text-gray-500 block">Net Revenue</span>
                <strong className="text-base font-mono tabular-nums text-emerald-800">
                  ₹{(detailCoupon.stats?.totalRevenueInr || 0).toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="bg-white border border-[#E2DAC8] rounded-xl p-3">
                <span className="text-[11px] text-gray-500 block">RTO Orders</span>
                <strong className="text-base font-mono tabular-nums text-[#0A1E3F]">
                  {detailCoupon.stats?.rtoCount || 0}
                </strong>
              </div>
            </div>

            {/* Over-Redemptions */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A1E3F]">
                Over-Redemptions ({detailCoupon.overRedemptions?.length || 0})
              </h4>
              {detailCoupon.overRedemptions?.length > 0 ? (
                <div className="bg-white border border-amber-200 rounded-xl divide-y divide-amber-100 text-xs">
                  {detailCoupon.overRedemptions.map((item: any, idx: number) => (
                    <div key={idx} className="p-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#0A1E3F]">{item.orderId}</span>
                        <span className="text-gray-500 ml-2">
                          {item.customerPhone || item.customerEmail || 'Guest'}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="text-amber-800 font-semibold">-₹{item.discountInr}</span>
                        <span className="text-gray-400 ml-2">{formatIstDisplay(item.redeemedAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  No over-redemptions recorded.
                </p>
              )}
            </div>

            {/* Repeat Address Fraud Flags (Informational only) */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A1E3F]">
                Possible Repeat Customer Flags — Same Delivery Address (
                {detailCoupon.repeatAddressFlags?.length || 0})
              </h4>
              <p className="text-[11px] text-gray-500">
                Advisory signal only (hostels, offices, and apartments share addresses and are never automatically blocked).
              </p>
              {detailCoupon.repeatAddressFlags?.length > 0 ? (
                <div className="bg-white border border-[#E2DAC8] rounded-xl divide-y divide-[#EBE5D9] text-xs">
                  {detailCoupon.repeatAddressFlags.map((flag: any, idx: number) => (
                    <div key={idx} className="p-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#0A1E3F]">{flag.orderId}</span>
                        <span className="text-gray-500 ml-2">
                          {flag.customerPhone || '—'} · {flag.customerEmail || '—'}
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-800 font-medium">
                        {flag.matchCount} orders at same address · {formatIstDisplay(flag.redeemedAt)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  No repeated delivery addresses flagged for this coupon.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
