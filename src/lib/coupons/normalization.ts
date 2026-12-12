import crypto from "crypto";

/**
 * Normalize a coupon code to trimmed uppercase.
 */
export function normalizeCouponCode(code?: string | null): string {
  if (typeof code !== "string") return "";
  return code.trim().toUpperCase();
}

/**
 * Normalize an Indian mobile number to its last 10 digits for per-customer matching.
 * Returns null if fewer than 10 digits are present.
 * Always store the raw phone separately for shipping, Shiprocket, and display.
 */
export function normalizePhoneForMatching(input?: string | null): string | null {
  if (typeof input !== "string") return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  if (!/^\d{10}$/.test(last10)) return null;
  return last10;
}

/**
 * Normalize an email address for per-customer matching:
 * - Trim and lowercase for all domains.
 * - For gmail.com / googlemail.com ONLY: strip `+alias`, remove dots in local part,
 *   and canonicalize `googlemail.com` -> `gmail.com`.
 * - Non-Gmail emails are ONLY trimmed and lowercased.
 * Always store the raw email separately for shipping, notifications, and display.
 */
export function normalizeEmailForMatching(input?: string | null): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed || trimmed === "n/a") return null;

  const atIdx = trimmed.lastIndexOf("@");
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return null;

  const localPart = trimmed.slice(0, atIdx);
  const domainPart = trimmed.slice(atIdx + 1);
  if (!localPart || !domainPart.includes(".")) return null;

  if (domainPart === "gmail.com" || domainPart === "googlemail.com") {
    const withoutPlus = localPart.split("+")[0];
    const withoutDots = withoutPlus.replace(/\./g, "");
    if (!withoutDots) return null;
    return `${withoutDots}@gmail.com`;
  }

  return `${localPart}@${domainPart}`;
}

/**
 * Compute a deterministic SHA-256 address fingerprint (pincode + normalized street/house line).
 * IMPORTANT: Fraud SIGNAL only (displayed in Admin as "possible repeat customer").
 * NEVER use this to reject a coupon — hostels, PGs, offices, and apartments share addresses.
 */
export function computeAddressFingerprint(address?: {
  street?: string | null;
  addressLine?: string | null;
  pincode?: string | null;
} | null): string | null {
  if (!address) return null;
  const pincode = String(address.pincode || "").replace(/\D/g, "");
  if (pincode.length !== 6) return null;

  const rawStreet = String(address.street || address.addressLine || "");
  const normalizedStreet = rawStreet
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (normalizedStreet.length < 4) return null;

  return crypto
    .createHash("sha256")
    .update(`${pincode}|${normalizedStreet}`, "utf8")
    .digest("hex");
}

/**
 * Explicit Cashfree boundary helper: convert rupees (number or decimal string, e.g. 2323.58)
 * to exact integer paise (232358) without floating-point drift.
 */
export function rupeesToPaise(rupees: number | string): number {
  if (typeof rupees === "string") {
    const cleaned = rupees.trim();
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
      throw new Error(`Invalid rupee amount: ${rupees}`);
    }
    const negative = cleaned.startsWith("-");
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [wholeStr, fracStr = ""] = unsigned.split(".");
    const whole = Number(wholeStr);
    const paddedFrac = (fracStr + "00").slice(0, 2);
    const extraDigit = fracStr.length > 2 ? Number(fracStr[2]) : 0;
    const paise = whole * 100 + Number(paddedFrac) + (extraDigit >= 5 ? 1 : 0);
    return negative ? -paise : paise;
  }

  if (typeof rupees !== "number" || !Number.isFinite(rupees)) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

/**
 * Explicit Cashfree boundary helper: convert exact integer paise (e.g. 232358)
 * to a 2-decimal rupee number (2323.58).
 */
export function paiseToRupees(paise: number): number {
  if (typeof paise !== "number" || !Number.isFinite(paise) || !Number.isInteger(paise)) {
    throw new Error(`Paise amount must be an integer, received: ${paise}`);
  }
  return Number((paise / 100).toFixed(2));
}
