import { getSupabaseServiceClient } from "../coupons/service";
import { normalizeCouponCode } from "../coupons/normalization";

export interface OfferTemplateCouponSummary {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  max_discount_paise: number | null;
  is_active: boolean;
  archived: boolean;
  expires_at: string | null;
}

export interface OfferTemplateRecord {
  id: string;
  name: string;
  headline: string;
  subheadline: string;
  button_text: string;
  coupon_id: string | null;
  coupon_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  linked_coupon?: OfferTemplateCouponSummary | null;
}

export interface PublicActiveOffer {
  id: string;
  name: string;
  headline: string;
  subheadline: string;
  buttonText: string;
  couponCode: string | null;
  discountLabel?: string | null;
}

export const DEFAULT_OFFER_FALLBACK = {
  id: "default-fallback",
  name: "Merry Christmas Offer",
  headline: "Merry Christmas! Unlock ₹1,000 off your order.",
  subheadline:
    "Takes 5 seconds. Enter your mobile number to unlock your exclusive coupon code.",
  buttonText: "Yes, Unlock ₹1,000 Off",
  couponCode: "CHRITMAS1000",
  discountLabel: "₹1,000 OFF" as string | null,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "").toUpperCase();
  const message = String(error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("offer_templates") && (message.includes("does not exist") || message.includes("could not find"))
  );
}

function validateOfferTextField(
  value: unknown,
  label: string,
  maxLength: number
): { ok: boolean; value?: string; error?: string } {
  if (typeof value !== "string") {
    return { ok: false, error: `${label} is required.` };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, error: `${label} cannot be empty.` };
  }
  if (trimmed.length > maxLength) {
    return { ok: false, error: `${label} must be ${maxLength} characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

async function resolveCouponLink(
  db: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  rawCouponId: unknown,
  rawCouponCode: unknown
): Promise<{
  ok: boolean;
  coupon_id?: string | null;
  coupon_code?: string | null;
  error?: string;
}> {
  const couponIdStr = typeof rawCouponId === "string" ? rawCouponId.trim() : "";
  if (couponIdStr) {
    if (!UUID_REGEX.test(couponIdStr)) {
      return { ok: false, error: "Invalid coupon selection." };
    }
    const { data: couponRow, error: couponErr } = await db
      .from("coupons")
      .select("id, code, archived")
      .eq("id", couponIdStr)
      .maybeSingle();

    if (couponErr) {
      return { ok: false, error: `Failed to verify coupon: ${couponErr.message}` };
    }
    if (!couponRow) {
      return { ok: false, error: "Selected coupon was not found." };
    }
    return {
      ok: true,
      coupon_id: couponRow.id,
      coupon_code: normalizeCouponCode(couponRow.code),
    };
  }

  const normalizedManual = normalizeCouponCode(typeof rawCouponCode === "string" ? rawCouponCode : "");
  if (normalizedManual) {
    if (normalizedManual.length > 40) {
      return { ok: false, error: "Coupon code must be 40 characters or fewer." };
    }
    // Auto-link to matching coupon row if it exists in public.coupons
    const { data: matchedCoupon } = await db
      .from("coupons")
      .select("id, code")
      .eq("code", normalizedManual)
      .maybeSingle();

    return {
      ok: true,
      coupon_id: matchedCoupon?.id || null,
      coupon_code: matchedCoupon?.code || normalizedManual,
    };
  }

  return { ok: true, coupon_id: null, coupon_code: null };
}

/**
 * Public storefront lookup for the currently active offer popup.
 * Only exposes couponCode when the caller is authenticated (post-login reveal).
 */
export async function getActiveStorefrontOffer(options: {
  includeCouponCode: boolean;
}): Promise<{
  status: number;
  body: {
    active: boolean;
    source: "database" | "fallback";
    offer: PublicActiveOffer | null;
  };
}> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 200,
      body: {
        active: true,
        source: "fallback",
        offer: {
          ...DEFAULT_OFFER_FALLBACK,
          couponCode: options.includeCouponCode ? DEFAULT_OFFER_FALLBACK.couponCode : null,
        },
      },
    };
  }

  const { data: activeRow, error } = await db
    .from("offer_templates")
    .select("id, name, headline, subheadline, button_text, coupon_id, coupon_code, is_active")
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        status: 200,
        body: {
          active: true,
          source: "fallback",
          offer: {
            ...DEFAULT_OFFER_FALLBACK,
            couponCode: options.includeCouponCode ? DEFAULT_OFFER_FALLBACK.couponCode : null,
          },
        },
      };
    }
    console.error("[Offers] Failed to load active offer:", error.message);
    return {
      status: 200,
      body: {
        active: true,
        source: "fallback",
        offer: {
          ...DEFAULT_OFFER_FALLBACK,
          couponCode: options.includeCouponCode ? DEFAULT_OFFER_FALLBACK.couponCode : null,
        },
      },
    };
  }

  if (!activeRow) {
    return {
      status: 200,
      body: {
        active: false,
        source: "database",
        offer: null,
      },
    };
  }

  let resolvedCode: string | null = activeRow.coupon_code || null;
  let discountLabel: string | null = null;

  const formatCouponShortLabel = (c: {
    discount_type?: string | null;
    discount_value?: number | null;
  } | null): string | null => {
    if (!c || !c.discount_value) return null;
    if (c.discount_type === "fixed") {
      const inr = Math.round(Number(c.discount_value) / 100);
      return inr > 0 ? `₹${inr.toLocaleString("en-IN")} OFF` : null;
    }
    return `${c.discount_value}% OFF`;
  };

  if (activeRow.coupon_id) {
    const { data: linkedCoupon } = await db
      .from("coupons")
      .select("code, discount_type, discount_value")
      .eq("id", activeRow.coupon_id)
      .maybeSingle();
    if (linkedCoupon?.code) {
      resolvedCode = linkedCoupon.code;
      discountLabel = formatCouponShortLabel(linkedCoupon);
    }
  } else if (resolvedCode) {
    const { data: matchedByCode } = await db
      .from("coupons")
      .select("code, discount_type, discount_value")
      .eq("code", resolvedCode)
      .maybeSingle();
    if (matchedByCode) {
      discountLabel = formatCouponShortLabel(matchedByCode);
    }
  }

  return {
    status: 200,
    body: {
      active: true,
      source: "database",
      offer: {
        id: activeRow.id,
        name: activeRow.name,
        headline: activeRow.headline,
        subheadline: activeRow.subheadline,
        buttonText: activeRow.button_text,
        couponCode: options.includeCouponCode
          ? resolvedCode || DEFAULT_OFFER_FALLBACK.couponCode
          : null,
        discountLabel,
      },
    },
  };
}

/**
 * Admin: List all offer templates enriched with linked coupon metadata.
 */
export async function listAdminOfferTemplates(): Promise<{
  status: number;
  body: any;
}> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 503,
      body: {
        error: "Supabase service key is not configured on the server.",
      },
    };
  }

  const { data: rows, error } = await db
    .from("offer_templates")
    .select("*")
    .order("is_active", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        status: 200,
        body: {
          offers: [],
          tableMissing: true,
        },
      };
    }
    return { status: 500, body: { error: error.message } };
  }

  const offerRows = rows || [];
  const couponIds = Array.from(
    new Set(offerRows.map((r: any) => r.coupon_id).filter(Boolean))
  );

  const couponMap = new Map<string, OfferTemplateCouponSummary>();
  if (couponIds.length > 0) {
    const { data: couponsData } = await db
      .from("coupons")
      .select(
        "id, code, discount_type, discount_value, max_discount_paise, is_active, archived, expires_at"
      )
      .in("id", couponIds);
    for (const c of couponsData || []) {
      couponMap.set(c.id, c as OfferTemplateCouponSummary);
    }
  }

  const enriched: OfferTemplateRecord[] = offerRows.map((row: any) => {
    const linked = row.coupon_id ? couponMap.get(row.coupon_id) || null : null;
    return {
      ...row,
      coupon_code: linked?.code || row.coupon_code || null,
      linked_coupon: linked,
    };
  });

  return {
    status: 200,
    body: {
      offers: enriched,
      tableMissing: false,
    },
  };
}

/**
 * Admin: Create a new offer template (optionally setting it active immediately).
 */
export async function createAdminOfferTemplate(
  payload: Record<string, any>
): Promise<{ status: number; body: any }> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 503,
      body: { error: "Supabase service key is not configured on the server." },
    };
  }

  const nameRes = validateOfferTextField(payload.name, "Template name", 80);
  if (!nameRes.ok) return { status: 400, body: { error: nameRes.error } };

  const headlineRes = validateOfferTextField(payload.headline, "Headline", 180);
  if (!headlineRes.ok) return { status: 400, body: { error: headlineRes.error } };

  const subheadlineRes = validateOfferTextField(
    payload.subheadline,
    "Secondary headline",
    280
  );
  if (!subheadlineRes.ok) return { status: 400, body: { error: subheadlineRes.error } };

  const buttonRes = validateOfferTextField(payload.button_text, "Button text", 60);
  if (!buttonRes.ok) return { status: 400, body: { error: buttonRes.error } };

  const couponRes = await resolveCouponLink(
    db,
    payload.coupon_id,
    payload.coupon_code
  );
  if (!couponRes.ok) {
    return { status: 400, body: { error: couponRes.error } };
  }

  if (!couponRes.coupon_id && !couponRes.coupon_code) {
    return {
      status: 400,
      body: { error: "Please select an applicable coupon code for this offer." },
    };
  }

  const makeActive = Boolean(payload.is_active);
  if (makeActive) {
    const { error: deactivateErr } = await db
      .from("offer_templates")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("is_active", true);

    if (deactivateErr) {
      if (isMissingTableError(deactivateErr)) {
        return {
          status: 400,
          body: {
            error:
              "The offer_templates table has not been created in Supabase yet. Run the SQL migration first.",
            tableMissing: true,
          },
        };
      }
      return { status: 500, body: { error: deactivateErr.message } };
    }
  }

  const { data: created, error: insertErr } = await db
    .from("offer_templates")
    .insert({
      name: nameRes.value,
      headline: headlineRes.value,
      subheadline: subheadlineRes.value,
      button_text: buttonRes.value,
      coupon_id: couponRes.coupon_id,
      coupon_code: couponRes.coupon_code,
      is_active: makeActive,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (isMissingTableError(insertErr)) {
      return {
        status: 400,
        body: {
          error:
            "The offer_templates table has not been created in Supabase yet. Run the SQL migration first.",
          tableMissing: true,
        },
      };
    }
    return { status: 500, body: { error: insertErr.message } };
  }

  return { status: 201, body: { offer: created } };
}

/**
 * Admin: Update an offer template (fields, linked coupon, or active toggle).
 */
export async function updateAdminOfferTemplate(
  id: string,
  payload: Record<string, any>
): Promise<{ status: number; body: any }> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 503,
      body: { error: "Supabase service key is not configured on the server." },
    };
  }

  if (!UUID_REGEX.test(String(id || ""))) {
    return { status: 400, body: { error: "Invalid offer template ID." } };
  }

  const { data: existing, error: fetchErr } = await db
    .from("offer_templates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr) {
    return { status: 500, body: { error: fetchErr.message } };
  }
  if (!existing) {
    return { status: 404, body: { error: "Offer template not found." } };
  }

  const updates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) {
    const r = validateOfferTextField(payload.name, "Template name", 80);
    if (!r.ok) return { status: 400, body: { error: r.error } };
    updates.name = r.value;
  }

  if (payload.headline !== undefined) {
    const r = validateOfferTextField(payload.headline, "Headline", 180);
    if (!r.ok) return { status: 400, body: { error: r.error } };
    updates.headline = r.value;
  }

  if (payload.subheadline !== undefined) {
    const r = validateOfferTextField(payload.subheadline, "Secondary headline", 280);
    if (!r.ok) return { status: 400, body: { error: r.error } };
    updates.subheadline = r.value;
  }

  if (payload.button_text !== undefined) {
    const r = validateOfferTextField(payload.button_text, "Button text", 60);
    if (!r.ok) return { status: 400, body: { error: r.error } };
    updates.button_text = r.value;
  }

  if (payload.coupon_id !== undefined || payload.coupon_code !== undefined) {
    const couponRes = await resolveCouponLink(
      db,
      payload.coupon_id,
      payload.coupon_code
    );
    if (!couponRes.ok) {
      return { status: 400, body: { error: couponRes.error } };
    }
    if (!couponRes.coupon_id && !couponRes.coupon_code) {
      return {
        status: 400,
        body: { error: "Please select an applicable coupon code for this offer." },
      };
    }
    updates.coupon_id = couponRes.coupon_id;
    updates.coupon_code = couponRes.coupon_code;
  }

  if (payload.is_active !== undefined) {
    const nextActive = Boolean(payload.is_active);
    if (nextActive) {
      const { error: clearErr } = await db
        .from("offer_templates")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("is_active", true)
        .neq("id", id);
      if (clearErr) {
        return { status: 500, body: { error: clearErr.message } };
      }
    }
    updates.is_active = nextActive;
  }

  const { data: updated, error: updateErr } = await db
    .from("offer_templates")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr) {
    return { status: 500, body: { error: updateErr.message } };
  }

  return { status: 200, body: { offer: updated } };
}

/**
 * Admin: Delete an offer template.
 */
export async function deleteAdminOfferTemplate(
  id: string
): Promise<{ status: number; body: any }> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 503,
      body: { error: "Supabase service key is not configured on the server." },
    };
  }

  if (!UUID_REGEX.test(String(id || ""))) {
    return { status: 400, body: { error: "Invalid offer template ID." } };
  }

  const { error } = await db.from("offer_templates").delete().eq("id", id);
  if (error) {
    return { status: 500, body: { error: error.message } };
  }

  return { status: 200, body: { success: true, id } };
}
