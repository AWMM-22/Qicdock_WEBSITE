export interface LeadAttribution {
  source: string;
  utmMedium?: string;
  utmCampaign?: string;
  landingPage?: string;
  referrer?: string;
}

const ATTRIBUTION_STORAGE_KEY = 'qicdock_lead_attribution';

function sanitizeToken(value: string | null | undefined, maxLen = 60): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .trim()
    .replace(/[\r\n\t<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, maxLen);
  return cleaned || undefined;
}

function normalizeSourceName(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (!lower) return 'direct';
  if (lower.includes('insta') || lower === 'ig') return 'instagram';
  if (lower.includes('facebook') || lower === 'fb' || lower === 'meta') return 'facebook';
  if (lower.includes('google') || lower === 'gads') return 'google';
  if (lower.includes('youtube') || lower === 'yt') return 'youtube';
  if (lower.includes('whatsapp') || lower === 'wa') return 'whatsapp';
  return lower.replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'direct';
}

function detectSourceFromReferrer(referrer: string): string | null {
  if (!referrer) return null;
  try {
    const parsed = new URL(referrer);
    const host = parsed.hostname.toLowerCase();
    if (!host || host === window.location.hostname.toLowerCase()) return null;
    if (host.includes('instagram.')) return 'instagram';
    if (host.includes('facebook.') || host.includes('fb.')) return 'facebook';
    if (host.includes('google.')) return 'google';
    if (host.includes('youtube.') || host.includes('youtu.be')) return 'youtube';
    if (host.includes('whatsapp.')) return 'whatsapp';
    return host.replace(/^www\./, '').slice(0, 40);
  } catch {
    return null;
  }
}

export function captureLeadAttribution(): LeadAttribution | null {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const explicitSource = params.get('utm_source') || params.get('source') || params.get('ref');
    const utmMedium = sanitizeToken(params.get('utm_medium'), 60);
    const utmCampaign = sanitizeToken(params.get('utm_campaign'), 80);
    const fbclid = params.get('fbclid');
    const gclid = params.get('gclid');
    const referrerRaw = sanitizeToken(document.referrer, 240);
    const landingPage = sanitizeToken(
      `${window.location.pathname}${window.location.search}`,
      240
    );

    const hasExplicitCampaignSignal = Boolean(
      explicitSource || utmMedium || utmCampaign || fbclid || gclid
    );

    const existing = getLeadAttribution();
    if (existing && !hasExplicitCampaignSignal) {
      return existing;
    }

    let source = 'direct';
    if (explicitSource) {
      source = normalizeSourceName(explicitSource);
    } else if (gclid) {
      source = 'google';
    } else if (fbclid) {
      const refSrc = detectSourceFromReferrer(document.referrer);
      source = refSrc === 'instagram' ? 'instagram' : 'facebook';
    } else {
      const refSrc = detectSourceFromReferrer(document.referrer);
      if (refSrc) source = refSrc;
    }

    const attribution: LeadAttribution = {
      source,
      utmMedium: utmMedium || (gclid || fbclid ? 'paid' : undefined),
      utmCampaign,
      landingPage,
      referrer: referrerRaw,
    };

    try {
      sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(attribution));
      localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(attribution));
    } catch {
      // Ignore storage quota/privacy mode errors
    }

    return attribution;
  } catch {
    return null;
  }
}

export function getLeadAttribution(): LeadAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY) ||
      localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.source !== 'string') return null;
    return parsed as LeadAttribution;
  } catch {
    return null;
  }
}
