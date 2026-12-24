import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  X,
  Check,
  Copy,
  Tag,
  AlertTriangle,
  Power,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';

export const OFFER_TEMPLATES_SQL = `-- Run this in Supabase SQL Editor to enable Admin Offer Templates
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.offer_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  headline TEXT NOT NULL,
  subheadline TEXT NOT NULL,
  button_text TEXT NOT NULL,
  coupon_id UUID NULL REFERENCES public.coupons(id) ON DELETE SET NULL,
  coupon_code TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_offer_templates_name_nonempty CHECK (LENGTH(BTRIM(name)) BETWEEN 1 AND 80),
  CONSTRAINT chk_offer_templates_headline_nonempty CHECK (LENGTH(BTRIM(headline)) BETWEEN 1 AND 180),
  CONSTRAINT chk_offer_templates_subheadline_nonempty CHECK (LENGTH(BTRIM(subheadline)) BETWEEN 1 AND 280),
  CONSTRAINT chk_offer_templates_button_nonempty CHECK (LENGTH(BTRIM(button_text)) BETWEEN 1 AND 60),
  CONSTRAINT chk_offer_templates_coupon_code_norm CHECK (
    coupon_code IS NULL OR (coupon_code = UPPER(BTRIM(coupon_code)) AND LENGTH(BTRIM(coupon_code)) > 0)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_offer_templates_single_active
  ON public.offer_templates (is_active)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_offer_templates_updated_at
  ON public.offer_templates (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_offer_templates_coupon_id
  ON public.offer_templates (coupon_id);

CREATE OR REPLACE FUNCTION public.set_offer_templates_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_offer_templates_updated_at ON public.offer_templates;
CREATE TRIGGER trg_offer_templates_updated_at
  BEFORE UPDATE ON public.offer_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_offer_templates_updated_at();

ALTER TABLE public.offer_templates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.offer_templates FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.offer_templates TO service_role;

INSERT INTO public.offer_templates (
  name,
  headline,
  subheadline,
  button_text,
  coupon_id,
  coupon_code,
  is_active
)
SELECT
  'Default First-Order Offer',
  'Unlock 5% off + an extra 2% off your first order.',
  'Takes 5 seconds. Enter your mobile number to unlock your exclusive coupon code.',
  'Yes, Unlock 7% Off',
  (SELECT id FROM public.coupons WHERE code = 'TEST10' LIMIT 1),
  'TEST10',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.offer_templates);`;

interface AdminOffersTabProps {
  getBearerHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;
  onOpenCouponsTab?: () => void;
}

interface OfferFormState {
  name: string;
  headline: string;
  subheadline: string;
  button_text: string;
  coupon_id: string;
  is_active: boolean;
}

const DEFAULT_OFFER_FORM: OfferFormState = {
  name: '',
  headline: 'Unlock 5% off + an extra 2% off your first order.',
  subheadline:
    'Takes 5 seconds. Enter your mobile number to unlock your exclusive coupon code.',
  button_text: 'Yes, Unlock 7% Off',
  coupon_id: '',
  is_active: false,
};

function formatCouponDiscount(coupon: any): string {
  if (!coupon) return '';
  if (coupon.discount_type === 'fixed') {
    const inr = Number(coupon.discount_value || 0) / 100;
    return `₹${inr.toLocaleString('en-IN', { maximumFractionDigits: 2 })} flat off`;
  }
  const pct = `${coupon.discount_value}% off`;
  if (coupon.max_discount_paise) {
    const cap = Number(coupon.max_discount_paise) / 100;
    return `${pct} (up to ₹${cap.toLocaleString('en-IN')})`;
  }
  return pct;
}

function getCouponWarning(coupon: any): string | null {
  if (!coupon) return 'Linked coupon not found in Coupons tab';
  if (coupon.archived) return 'Linked coupon is archived';
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    return 'Linked coupon has expired';
  }
  if (!coupon.is_active) return 'Linked coupon is currently paused';
  return null;
}

export default function AdminOffersTab({
  getBearerHeaders,
  onOpenCouponsTab,
}: AdminOffersTabProps) {
  const [offers, setOffers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<any | null>(null);
  const [form, setForm] = useState<OfferFormState>(DEFAULT_OFFER_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Inline action states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders();
      const [offersRes, couponsRes] = await Promise.all([
        fetch('/api/admin/offers', { headers }),
        fetch('/api/admin/coupons?filter=all', { headers }),
      ]);

      const offersData = await offersRes.json().catch(() => ({}));
      if (!offersRes.ok) {
        setErrorMsg(offersData.error || 'Failed to load offer templates.');
      } else {
        setOffers(Array.isArray(offersData.offers) ? offersData.offers : []);
        setTableMissing(Boolean(offersData.tableMissing));
      }

      const couponsData = await couponsRes.json().catch(() => ({}));
      if (couponsRes.ok && Array.isArray(couponsData.coupons)) {
        setCoupons(couponsData.coupons);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while loading offer templates.');
    } finally {
      setLoading(false);
    }
  }, [getBearerHeaders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectableCoupons = coupons.filter(c => !c.archived);
  const activeOffer = offers.find(o => o.is_active) || null;

  const openCreateModal = () => {
    const firstActiveCoupon =
      selectableCoupons.find(c => c.derivedState === 'active') || selectableCoupons[0] || null;
    setEditingOffer(null);
    setForm({
      ...DEFAULT_OFFER_FORM,
      coupon_id: firstActiveCoupon?.id || '',
      is_active: offers.length === 0,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (offer: any) => {
    const matchedCoupon =
      coupons.find(c => c.id === offer.coupon_id) ||
      coupons.find(c => c.code === offer.coupon_code) ||
      null;

    setEditingOffer(offer);
    setForm({
      name: offer.name || '',
      headline: offer.headline || '',
      subheadline: offer.subheadline || '',
      button_text: offer.button_text || '',
      coupon_id: matchedCoupon?.id || offer.coupon_id || '',
      is_active: Boolean(offer.is_active),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.coupon_id) {
      setFormError('Please select an applicable coupon code for this offer.');
      return;
    }

    setSaving(true);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const url = editingOffer
        ? `/api/admin/offers/${encodeURIComponent(editingOffer.id)}`
        : '/api/admin/offers';
      const method = editingOffer ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          name: form.name.trim(),
          headline: form.headline.trim(),
          subheadline: form.subheadline.trim(),
          button_text: form.button_text.trim(),
          coupon_id: form.coupon_id,
          is_active: form.is_active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not save offer template.');
        if (data.tableMissing) setTableMissing(true);
        return;
      }

      setModalOpen(false);
      setNoticeMsg(
        editingOffer
          ? `Updated offer template "${form.name.trim()}".`
          : `Created offer template "${form.name.trim()}".`
      );
      await loadData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save offer template.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (offer: any, nextActive: boolean) => {
    setBusyId(offer.id);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/offers/${encodeURIComponent(offer.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to update active offer.');
        return;
      }
      setNoticeMsg(
        nextActive
          ? `"${offer.name}" is now live on the storefront popup.`
          : `"${offer.name}" deactivated. Storefront popup is now hidden.`
      );
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to toggle active offer.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOffer = async (offer: any) => {
    setBusyId(offer.id);
    setErrorMsg(null);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch(`/api/admin/offers/${encodeURIComponent(offer.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to delete offer template.');
        return;
      }
      setConfirmDeleteId(null);
      setNoticeMsg(`Deleted offer template "${offer.name}".`);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete offer template.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(OFFER_TEMPLATES_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const selectedFormCoupon = coupons.find(c => c.id === form.coupon_id) || null;

  return (
    <div className="space-y-6">
      {/* Main Container */}
      <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-xs space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2DAC8]">
          <div>
            <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F] tracking-wide">
              Popup Offer Templates
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Create reusable templates for the slide-up discount popup, attach a coupon code from your Coupons list, and choose which one goes live.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EBE5D9] border border-[#D6CDB8] text-[#0A1E3F] hover:bg-[#E2DAC8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={openCreateModal}
              disabled={tableMissing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              New Offer Template
            </button>
          </div>
        </div>

        {/* Live Storefront Status Bar */}
        {!tableMissing && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E2DAC8] rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  activeOffer
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                {activeOffer ? <Power className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#0A1E3F]">
                    {activeOffer
                      ? `Live Popup: ${activeOffer.name}`
                      : 'Popup Hidden on Storefront'}
                  </span>
                  {activeOffer?.coupon_code && (
                    <span className="font-mono text-[11px] font-bold bg-[#EBE5D9] text-[#0A1E3F] px-2 py-0.5 rounded-md border border-[#D6CDB8]">
                      Code: {activeOffer.coupon_code}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 truncate mt-0.5">
                  {activeOffer
                    ? activeOffer.headline
                    : 'No offer template is currently active. Click "Set Live" on any template below to show the slide-up popup.'}
                </p>
              </div>
            </div>

            {activeOffer && (
              <button
                onClick={() => handleToggleActive(activeOffer, false)}
                disabled={busyId === activeOffer.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <EyeOff className="w-3.5 h-3.5" />
                Hide Popup
              </button>
            )}
          </div>
        )}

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

        {/* One-time Supabase SQL Setup Banner if table does not exist yet */}
        {tableMissing ? (
          <div className="bg-white border-2 border-[#0A1E3F] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0A1E3F]">
                  One-Time Supabase Table Setup Required
                </h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Run this SQL query once in your Supabase SQL Editor to create the{' '}
                  <code className="font-mono bg-[#EBE5D9] px-1.5 py-0.5 rounded">offer_templates</code>{' '}
                  table and seed your default offer, then click Refresh.
                </p>
              </div>
              <button
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer shrink-0"
              >
                {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSql ? 'Copied SQL!' : 'Copy SQL Query'}
              </button>
            </div>
            <pre className="bg-[#0A1E3F] text-[#F4F0E6] p-4 rounded-xl text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed">
              {OFFER_TEMPLATES_SQL}
            </pre>
          </div>
        ) : loading && offers.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-500">
            Loading offer templates from Supabase...
          </div>
        ) : offers.length === 0 ? (
          <div className="py-14 text-center space-y-3 border border-dashed border-[#D6CDB8] rounded-2xl">
            <Sparkles className="w-8 h-8 text-[#0A1E3F]/30 mx-auto" />
            <p className="text-sm font-semibold text-[#0A1E3F]">No offer templates created yet</p>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Create your first popup offer template (e.g., First-Order Welcome, Christmas Sale, or Festive Deal) and attach any coupon code from your Coupons tab.
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Offer Template
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {offers.map(offer => {
              const linkedCoupon =
                offer.linked_coupon ||
                coupons.find(c => c.id === offer.coupon_id) ||
                coupons.find(c => c.code === offer.coupon_code) ||
                null;
              const couponWarning = getCouponWarning(linkedCoupon);
              const isBusy = busyId === offer.id;

              return (
                <div
                  key={offer.id}
                  className={`rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 bg-white ${
                    offer.is_active
                      ? 'border-2 border-[#0A1E3F] shadow-sm'
                      : 'border-[#E2DAC8] hover:border-[#D6CDB8]'
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Top Meta Row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#0A1E3F] truncate">
                            {offer.name}
                          </h3>
                          {offer.is_active ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              Live Now
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-100 text-gray-500">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditModal(offer)}
                          title="Edit offer template"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#0A1E3F] hover:bg-[#EBE5D9] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            setConfirmDeleteId(confirmDeleteId === offer.id ? null : offer.id)
                          }
                          title="Delete offer template"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Constant Bottom-Sheet Mini Preview */}
                    <div className="rounded-xl bg-[#14223B] border border-[#2A3F66] px-4 py-4 text-center font-jakarta">
                      <p className="font-extrabold text-sm leading-snug text-[#EAE1D0] text-balance">
                        {offer.headline}
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#EAE1D0]/80">
                        {offer.subheadline}
                      </p>
                      <div className="mt-3 w-full py-2 px-3 rounded-lg bg-[#EAE1D0] text-[#14223B] font-black text-xs tracking-wide">
                        {offer.button_text}
                      </div>
                    </div>

                    {/* Linked Coupon Info */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F0] border border-[#E2DAC8] rounded-xl px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Tag className="w-3.5 h-3.5 text-[#0A1E3F] shrink-0" />
                        <span className="text-gray-600">Coupon:</span>
                        <strong className="font-mono text-[#0A1E3F]">
                          {offer.coupon_code || 'None selected'}
                        </strong>
                        {linkedCoupon && (
                          <span className="text-[11px] text-gray-500">
                            · {formatCouponDiscount(linkedCoupon)}
                          </span>
                        )}
                      </div>
                    </div>

                    {couponWarning && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{couponWarning}</span>
                      </div>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="pt-3 border-t border-[#EBE5D9] flex items-center justify-between gap-2">
                    {confirmDeleteId === offer.id ? (
                      <div className="flex items-center justify-between w-full gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                        <span className="text-[11px] font-semibold text-red-800">
                          Delete this template?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDeleteOffer(offer)}
                            disabled={isBusy}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold hover:bg-red-700 cursor-pointer"
                          >
                            {isBusy ? 'Deleting...' : 'Delete'}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] text-gray-600 hover:text-gray-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="text-[11px] text-gray-400">
                          Updated {new Date(offer.updated_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>

                        {offer.is_active ? (
                          <button
                            onClick={() => handleToggleActive(offer, false)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            {isBusy ? 'Updating...' : 'Deactivate'}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleToggleActive(offer, true)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] transition-colors cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            {isBusy ? 'Activating...' : 'Set Live'}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Offer Template Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 max-w-2xl w-full shadow-2xl relative my-8 max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-gray-500 hover:text-[#0A1E3F] p-1.5 rounded-xl bg-[#EBE5D9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-xl font-['Anton'] uppercase text-[#0A1E3F] tracking-wide mb-1">
              {editingOffer ? `Edit Offer: ${editingOffer.name}` : 'Create Offer Template'}
            </h3>
            <p className="text-xs text-gray-600 mb-5">
              Customize the 3 popup fields and select which coupon code customers unlock right after entering their mobile number.
            </p>

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-3.5 py-2.5 rounded-xl text-xs font-medium mb-4">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveOffer} className="space-y-4 text-xs">
              {/* Offer Template Name */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-[#0A1E3F]">
                    Template Name *
                  </label>
                  <span className="text-[11px] text-gray-400">
                    {form.name.length}/80
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., ₹500 OFF on your order, Christmas Sale"
                  className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 text-[#0A1E3F]"
                />
                <p className="mt-1 text-[11px] text-gray-500">
                  Sent as <strong className="font-mono text-[#0A1E3F]">{'{{1}}'}</strong> in your WhatsApp template (<code className="font-mono">whatsapp_coupon_code</code>). Keep it on one line, max 80 characters.
                </p>
              </div>

              {/* Field 1: Headline */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-[#0A1E3F]">
                    1. Headline *
                  </label>
                  <span className="text-[11px] text-gray-400">
                    {form.headline.length}/180
                  </span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={form.headline}
                  onChange={e => setForm(p => ({ ...p, headline: e.target.value }))}
                  placeholder="Unlock 5% off + an extra 2% off your first order."
                  className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 text-[#0A1E3F]"
                />
              </div>

              {/* Field 2: Secondary Headline */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-[#0A1E3F]">
                    2. Secondary Headline *
                  </label>
                  <span className="text-[11px] text-gray-400">
                    {form.subheadline.length}/280
                  </span>
                </div>
                <textarea
                  required
                  rows={2}
                  maxLength={280}
                  value={form.subheadline}
                  onChange={e => setForm(p => ({ ...p, subheadline: e.target.value }))}
                  placeholder="Takes 5 seconds. Enter your mobile number to unlock your exclusive coupon code."
                  className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 text-[#0A1E3F] resize-none"
                />
              </div>

              {/* Field 3: Button Text + Applicable Coupon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#0A1E3F]">
                      3. Button Text *
                    </label>
                    <span className="text-[11px] text-gray-400">
                      {form.button_text.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={form.button_text}
                    onChange={e => setForm(p => ({ ...p, button_text: e.target.value }))}
                    placeholder="Yes, Unlock 7% Off"
                    className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 text-[#0A1E3F]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#0A1E3F] mb-1">
                    Applicable Coupon Code *
                  </label>
                  {selectableCoupons.length > 0 ? (
                    <select
                      required
                      value={form.coupon_id}
                      onChange={e => setForm(p => ({ ...p, coupon_id: e.target.value }))}
                      className="w-full bg-white border border-[#D6CDB8] rounded-xl px-3 py-2.5 text-[#0A1E3F] font-semibold"
                    >
                      <option value="">-- Select a coupon --</option>
                      {selectableCoupons.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {formatCouponDiscount(c)} ({c.derivedState || (c.is_active ? 'active' : 'paused')})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] text-amber-900">
                      No coupons found.{' '}
                      {onOpenCouponsTab && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalOpen(false);
                            onOpenCouponsTab();
                          }}
                          className="font-bold underline cursor-pointer"
                        >
                          Create a coupon first
                        </button>
                      )}
                    </div>
                  )}
                  <p className="mt-1 text-[11px] text-gray-500">
                    Sent as <strong className="font-mono text-[#0A1E3F]">{'{{2}}'}</strong> &amp; the WhatsApp <strong>Copy offer code</strong> button (max 20 characters).
                  </p>
                </div>
              </div>

              {selectedFormCoupon && String(selectedFormCoupon.code || '').trim().length > 20 && (
                <div className="flex items-center gap-1.5 text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>{selectedFormCoupon.code}</strong> is longer than 20 characters — Meta&apos;s WhatsApp Copy offer code button only allows up to 20 characters.
                  </span>
                </div>
              )}

              {selectedFormCoupon && getCouponWarning(selectedFormCoupon) && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Note: <strong>{selectedFormCoupon.code}</strong> — {getCouponWarning(selectedFormCoupon)}. Make sure to activate it in Coupons before going live.
                  </span>
                </div>
              )}

              {/* Set Live Immediately */}
              <label className="flex items-center gap-2.5 bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))}
                  className="accent-[#0A1E3F] w-4 h-4"
                />
                <span className="font-semibold text-[#0A1E3F]">
                  Make this the live storefront popup immediately
                </span>
              </label>

              {/* Live Constant-Layout Preview */}
              <div className="pt-2">
                <span className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  Live Storefront Popup Preview
                </span>
                <div className="bg-[#EBE5D9] rounded-2xl pt-5 px-4 pb-0 flex flex-col items-center border border-[#D6CDB8] font-jakarta antialiased">
                  <div className="mb-2.5 w-8 h-8 rounded-full bg-[#14223B] text-[#EAE1D0] border border-[#EAE1D0]/30 flex items-center justify-center shadow-md">
                    <X className="w-3.5 h-3.5" />
                  </div>
                  <div className="w-full max-w-[460px] rounded-t-2xl bg-[#14223B] border-t border-x border-[#2A3F66] text-[#EAE1D0] px-6 py-6 text-center shadow-[0_-10px_28px_rgba(10,18,34,0.3)]">
                    <h4 className="font-extrabold text-lg sm:text-xl tracking-tight leading-snug text-balance text-[#EAE1D0]">
                      {form.headline.trim() || 'Your headline appears here'}
                    </h4>
                    <p className="mt-2 font-normal text-xs leading-relaxed text-[#EAE1D0]/80">
                      {form.subheadline.trim() || 'Your secondary headline appears here.'}
                    </p>
                    <div className="mt-4 w-full px-5 py-3 rounded-xl bg-[#EAE1D0] text-[#14223B] font-black text-xs sm:text-sm tracking-wide">
                      {form.button_text.trim() || 'Button text'}
                    </div>
                  </div>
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
                  disabled={saving || selectableCoupons.length === 0}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingOffer ? 'Save Changes' : 'Create Offer Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
