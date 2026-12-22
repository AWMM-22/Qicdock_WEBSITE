import express from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import crypto from "crypto";
import Razorpay from "razorpay";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { createClient } from "@supabase/supabase-js";
import { ShiprocketService } from "./src/services/shiprocketService";
import { WhatsAppBotService } from "./src/services/whatsappBotService";
import {
  normalizePhoneForMatching,
  rupeesToPaise,
  paiseToRupees,
} from "./src/lib/coupons/normalization";
import { PREPAID_DISCOUNT_PERCENT } from "./src/lib/coupons/pricing";
import {
  isCouponsEnabled,
  getSupabaseServiceClient,
  createCouponRateLimiter,
  verifyRazorpayWebhookSignature,
  verifyCashfreeWebhookSignature,
  validateCouponAndPreviewPricing,
  createFrozenQuote,
  linkGatewayOrderToQuote,
  lookupQuoteByGatewayOrderId,
  finalizeCouponForQuote,
  releaseCouponRedemption,
  listAdminCouponsWithStats,
  createAdminCoupon,
  updateAdminCoupon,
} from "./src/lib/coupons/service";
import {
  getActiveStorefrontOffer,
  listAdminOfferTemplates,
  createAdminOfferTemplate,
  updateAdminOfferTemplate,
  deleteAdminOfferTemplate,
} from "./src/lib/offers/service";
import {
  listPublicBlogPosts,
  getPublicBlogPostBySlug,
  listAdminBlogPosts,
  createAdminBlogPost,
  updateAdminBlogPost,
  deleteAdminBlogPost,
  getPublishedBlogSitemapEntries,
} from "./src/lib/blogs/service";
import {
  SITE_ORIGIN,
  SEO_LEGACY_REDIRECTS,
  SITEMAP_URLS,
  resolveRouteSeo,
  injectRouteSeoIntoHtml,
} from "./src/lib/seo";

dotenv.config();

// In-memory fallback state + local file persistence for orders & inventory
const ORDERS_FILE = path.join(process.cwd(), "orders_state.json");
let orders: any[] = [];
try {
  if (fs.existsSync(ORDERS_FILE)) {
    const rawOrders = fs.readFileSync(ORDERS_FILE, "utf-8");
    const parsedOrders = JSON.parse(rawOrders);
    if (Array.isArray(parsedOrders)) {
      orders = parsedOrders;
    }
  }
} catch (e) {
  console.warn("[Orders] Could not load local orders file, starting fresh.");
}

function saveOrdersLocal() {
  try {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders.slice(0, 2000), null, 2), "utf-8");
  } catch (e) {
    console.error("[Orders] Error saving local orders:", e);
  }
}

const INVENTORY_FILE = path.join(process.cwd(), "inventory_state.json");
let inventory: Record<string, boolean> = {}; // { productId: isSoldOut }

try {
  if (fs.existsSync(INVENTORY_FILE)) {
    const rawInv = fs.readFileSync(INVENTORY_FILE, "utf-8");
    inventory = JSON.parse(rawInv);
  }
} catch (e) {
  console.warn("[Inventory] Could not load local inventory file, starting fresh.");
}

function saveInventoryLocal() {
  try {
    fs.writeFileSync(INVENTORY_FILE, JSON.stringify(inventory, null, 2), "utf-8");
  } catch (e) {
    console.error("[Inventory] Error saving local inventory:", e);
  }
}

// Analytics storage with local persistence fallback
const ANALYTICS_FILE = path.join(process.cwd(), "analytics_events.json");
let analyticsEvents: any[] = [];

try {
  if (fs.existsSync(ANALYTICS_FILE)) {
    const raw = fs.readFileSync(ANALYTICS_FILE, "utf-8");
    analyticsEvents = JSON.parse(raw);
  }
} catch (e) {
  console.warn("[Analytics] Could not load local analytics file, starting fresh.");
}

function saveAnalyticsLocal() {
  try {
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(analyticsEvents.slice(-5000), null, 2), "utf-8");
  } catch (e) {
    console.error("[Analytics] Error saving local analytics:", e);
  }
}

// Customer Phone Leads storage with local persistence fallback
const LEADS_FILE = path.join(process.cwd(), "phone_leads.json");
let phoneLeads: any[] = [];

try {
  if (fs.existsSync(LEADS_FILE)) {
    const raw = fs.readFileSync(LEADS_FILE, "utf-8");
    phoneLeads = JSON.parse(raw);
  }
} catch (e) {
  console.warn("[Leads] Could not load local leads file, starting fresh.");
}

function saveLeadsLocal() {
  try {
    fs.writeFileSync(LEADS_FILE, JSON.stringify(phoneLeads.slice(-5000), null, 2), "utf-8");
  } catch (e) {
    console.error("[Leads] Error saving local leads:", e);
  }
}

// Supabase client initialization (server-side)
const supabaseUrl =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://sqkdwltnkgjbylwykbsb.supabase.co";

const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNxa2R3bHRua2dqYnlsd3lrYnNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwMzg4MTEsImV4cCI6MjEwNDYxNDgxMX0.8uYJ8KDXN1wikXv2oOwMcgEUI4LcVjRjiVeN2Bxnasc";

const supabase = createClient(supabaseUrl, supabaseKey);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Trust proxy hop count for Render + Cloudflare (never boolean true; verify req.ip logs in prod)
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 2);
  app.set("trust proxy", Number.isFinite(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 2);

  // Canonical SEO redirects (301): apex qicdock.store -> www.qicdock.store & legacy alias paths
  app.use((req, res, next) => {
    const rawHost = String(req.headers.host || "").toLowerCase().split(":")[0];
    if (rawHost === "qicdock.store") {
      return res.redirect(301, `${SITE_ORIGIN}${req.originalUrl}`);
    }
    if (req.method === "GET" || req.method === "HEAD") {
      const legacyTarget = SEO_LEGACY_REDIRECTS[req.path];
      if (legacyTarget) {
        const qs = req.originalUrl.includes("?")
          ? req.originalUrl.slice(req.originalUrl.indexOf("?"))
          : "";
        return res.redirect(301, `${legacyTarget}${qs}`);
      }
    }
    next();
  });

  // Explicit robots.txt & sitemap.xml routes (always available with proper Content-Type)
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin_qicdock",
        "Disallow: /admin_quickdoc",
        "Disallow: /api/",
        "Disallow: /cart",
        "Disallow: /checkout",
        "Disallow: /login",
        "Disallow: /orders",
        "Disallow: /thank-you",
        "",
        `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
      ].join("\n")
    );
  });

  app.get("/sitemap.xml", async (_req, res) => {
    res.type("application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    let dynamicBlogEntries: Array<{ path: string; lastmod?: string; changefreq: string; priority: string }> = [];
    try {
      dynamicBlogEntries = await getPublishedBlogSitemapEntries();
    } catch {
      dynamicBlogEntries = [];
    }
    const allUrls: Array<{ path: string; lastmod?: string; changefreq: string; priority: string }> = [
      ...SITEMAP_URLS,
      ...dynamicBlogEntries,
    ];
    const entries = allUrls
      .map(
        (u) =>
          `  <url>\n    <loc>${SITE_ORIGIN}${u.path}</loc>${
            u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""
          }\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join("\n");
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
    );
  });

  // Middleware (preserve rawBody UTF-8 string for Razorpay & Cashfree HMAC webhook verification)
  app.use(cors());
  app.use(
    express.json({
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString("utf8");
      },
    })
  );

  const checkCouponValidateRateLimit = createCouponRateLimiter(10);

  // Inventory API (synced with Supabase + local file persistence)
  app.get("/api/inventory", async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("inventory")
        .select("product_id, is_sold_out");
      if (!error && data && Array.isArray(data)) {
        let changed = false;
        for (const row of data) {
          if (row.product_id && inventory[row.product_id] === undefined) {
            inventory[row.product_id] = Boolean(row.is_sold_out);
            changed = true;
          }
        }
        if (changed) saveInventoryLocal();
      }
    } catch {}
    res.json(inventory);
  });

  app.post("/api/inventory", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) {
      return res.status(403).json({ error: "Admin access required" });
    }
    const { productId, isSoldOut } = req.body;
    const status = Boolean(isSoldOut);
    inventory[productId] = status;

    // Keep aliases in sync so all pages reflect changes immediately
    const aliasGroups: string[][] = [
      ["car-combo-5in1", "five-in-one-combo", "5-in-1-combo"],
      ["car-combo-3in1", "car-combo"],
      ["home-office-combo", "ho-combo", "home-office"],
      ["swift", "swift-2024"],
      ["vehicle-specific-3xo", "vehicle-specific"]
    ];
    for (const group of aliasGroups) {
      if (group.includes(productId)) {
        for (const alias of group) {
          inventory[alias] = status;
        }
      }
    }

    saveInventoryLocal();

    try {
      await supabase
        .from("inventory")
        .upsert(
          { product_id: productId, is_sold_out: status, updated_at: new Date().toISOString() },
          { onConflict: "product_id" }
        );
    } catch {}

    res.json({ success: true, inventory });
  });

  // --- Authentication API ---
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { email, password, name } = req.body;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } }
      });

      if (error) return res.status(400).json({ error: error.message });
      
      res.status(200).json({
        success: true,
        user: data.user,
        session: data.session
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to create account." });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) return res.status(400).json({ error: error.message });
      
      res.status(200).json({
        success: true,
        user: data.user,
        session: data.session
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Authentication failed." });
    }
  });

  app.post("/api/auth/otp/send", async (req, res) => {
    try {
      const { email } = req.body;
      const { error } = await supabase.auth.signInWithOtp({ email });
      if (error) return res.status(400).json({ error: error.message });

      res.status(200).json({ success: true, message: "OTP sent" });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to send code." });
    }
  });

  app.post("/api/auth/otp/verify", async (req, res) => {
    try {
      const { email, token: otpCode } = req.body;
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: 'email'
      });
      if (error) return res.status(400).json({ error: error.message });

      res.status(200).json({
        success: true,
        user: data.user,
        session: data.session
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to verify code." });
    }
  });

  // MSG91 OTP session signing helpers (in-memory random fallback when SESSION_SECRET is unset)
  const msg91SessionSecret = (process.env.SESSION_SECRET || "").trim() || crypto.randomBytes(32).toString("hex");
  const msg91VerifyHits = new Map<string, number[]>();
  function checkMsg91VerifyRateLimit(ip: string): boolean {
    const now = Date.now();
    const windowMs = 60_000;
    const recent = (msg91VerifyHits.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= 15) {
      msg91VerifyHits.set(ip, recent);
      return false;
    }
    recent.push(now);
    msg91VerifyHits.set(ip, recent);
    if (msg91VerifyHits.size > 5000) {
      for (const [k, v] of msg91VerifyHits.entries()) {
        if (v.every((ts) => now - ts >= windowMs)) msg91VerifyHits.delete(k);
      }
    }
    return true;
  }

  interface Msg91SessionPayload {
    id: string;
    phone?: string;
    email?: string;
    provider: "msg91";
    iat: number;
    exp: number;
  }

  function createMsg91SessionToken(payload: Msg91SessionPayload): string {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = crypto
      .createHmac("sha256", msg91SessionSecret)
      .update(encoded)
      .digest("base64url");
    return `otp_${encoded}.${sig}`;
  }

  function verifyMsg91SessionToken(token: string): Msg91SessionPayload | null {
    if (!token || !token.startsWith("otp_")) return null;
    const raw = token.slice(4);
    const dotIdx = raw.indexOf(".");
    if (dotIdx <= 0) return null;
    const encoded = raw.slice(0, dotIdx);
    const sig = raw.slice(dotIdx + 1);
    if (!encoded || !sig) return null;

    const expectedSig = crypto
      .createHmac("sha256", msg91SessionSecret)
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    try {
      const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
      if (!parsed || parsed.provider !== "msg91" || typeof parsed.id !== "string") return null;
      if (typeof parsed.exp !== "number" || Date.now() >= parsed.exp) return null;
      return parsed as Msg91SessionPayload;
    } catch {
      return null;
    }
  }

  function decodeVerifiedJwtClaims(jwtToken: string): Record<string, any> | null {
    const parts = jwtToken.split(".");
    if (parts.length !== 3) return null;
    try {
      return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      return null;
    }
  }

  function extractVerifiedIdentifier(
    msg91Data: any,
    verifiedAccessToken: string,
    hintedIdentifier?: string
  ): { phone?: string; email?: string } {
    const candidates: string[] = [];
    if (typeof msg91Data?.message === "string") candidates.push(msg91Data.message.trim());
    if (typeof msg91Data?.mobile === "string") candidates.push(msg91Data.mobile.trim());
    if (typeof msg91Data?.email === "string") candidates.push(msg91Data.email.trim());

    const claims = decodeVerifiedJwtClaims(verifiedAccessToken);
    if (claims) {
      for (const k of ["mobile", "phone", "identifier", "email", "sub"]) {
        if (typeof claims[k] === "string" && claims[k].trim()) {
          candidates.push(claims[k].trim());
        }
      }
    }
    if (hintedIdentifier) candidates.push(hintedIdentifier.trim());

    let phone: string | undefined;
    let email: string | undefined;
    for (const c of candidates) {
      if (!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) {
        email = c.toLowerCase();
      } else if (!phone) {
        const digits = c.replace(/\D/g, "");
        if (digits.length >= 10 && digits.length <= 15 && !/verified|success|token|jwt/i.test(c)) {
          phone = digits;
        }
      }
    }
    return { phone, email };
  }

  app.post("/api/auth/msg91/verify", async (req, res) => {
    try {
      const clientIp =
        String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
        req.socket.remoteAddress ||
        "unknown";
      if (!checkMsg91VerifyRateLimit(clientIp)) {
        return res.status(429).json({
          error: "Too many verification attempts. Please wait a minute and try again.",
        });
      }

      const accessToken =
        typeof req.body?.accessToken === "string"
          ? req.body.accessToken.trim()
          : typeof req.body?.["access-token"] === "string"
          ? req.body["access-token"].trim()
          : "";
      const hintedIdentifier =
        typeof req.body?.identifier === "string" ? req.body.identifier.trim().slice(0, 120) : "";

      if (!accessToken || accessToken.length > 4096) {
        return res.status(400).json({ error: "Missing or invalid OTP access token." });
      }

      const authkey = (process.env.MSG91_AUTHKEY || "").trim();
      if (!authkey) {
        console.error("[MSG91] MSG91_AUTHKEY is not set on the server.");
        return res.status(503).json({
          error: "OTP verification service is not configured yet. Please set MSG91_AUTHKEY on the server.",
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      let response: globalThis.Response;
      try {
        response = await fetch("https://control.msg91.com/api/v5/widget/verifyAccessToken", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authkey,
            "access-token": accessToken,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      const data = await response.json().catch(() => ({}));
      const isVerified = response.ok && data?.type === "success";
      console.log("[MSG91] verifyAccessToken result:", {
        httpStatus: response.status,
        type: data?.type || "unknown",
      });

      if (!isVerified) {
        const msg =
          typeof data?.message === "string" && data.message.trim()
            ? data.message.trim()
            : "OTP verification failed or expired. Please try again.";
        return res.status(401).json({ error: msg });
      }

      const { phone, email } = extractVerifiedIdentifier(data, accessToken, hintedIdentifier);
      const subjectHash = crypto
        .createHash("sha256")
        .update(phone || email || accessToken)
        .digest("hex")
        .slice(0, 24);
      const now = Date.now();
      const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
      const sessionPayload: Msg91SessionPayload = {
        id: `msg91_${subjectHash}`,
        phone,
        email,
        provider: "msg91",
        iat: now,
        exp: expiresAt,
      };
      const sessionToken = createMsg91SessionToken(sessionPayload);

      const userObject = {
        id: sessionPayload.id,
        email: email || undefined,
        phone: phone || undefined,
        app_metadata: { provider: "msg91", providers: ["msg91"] },
        user_metadata: {
          phone: phone || undefined,
          email: email || undefined,
          verified_via: "msg91",
        },
      };

      return res.status(200).json({
        success: true,
        verified: true,
        user: userObject,
        session: {
          access_token: sessionToken,
          expires_at: Math.floor(expiresAt / 1000),
          user: userObject,
        },
      });
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return res.status(504).json({
          error: "OTP verification timed out. Please try again.",
        });
      }
      console.error("[MSG91] verifyAccessToken error:", err?.message || err);
      return res.status(500).json({ error: "Could not verify OTP token. Please try again." });
    }
  });

  app.get("/api/auth/session", async (req, res) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.substring(7).trim() : "";
      if (!token) return res.json({ session: null, user: null });

      if (token.startsWith("otp_")) {
        const otpSession = verifyMsg91SessionToken(token);
        if (!otpSession) return res.json({ session: null, user: null });
        const userObject = {
          id: otpSession.id,
          email: otpSession.email || undefined,
          phone: otpSession.phone || undefined,
          app_metadata: { provider: "msg91", providers: ["msg91"] },
          user_metadata: {
            phone: otpSession.phone || undefined,
            email: otpSession.email || undefined,
            verified_via: "msg91",
          },
        };
        return res.json({
          session: {
            access_token: token,
            expires_at: Math.floor(otpSession.exp / 1000),
            user: userObject,
          },
          user: userObject,
        });
      }

      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) return res.json({ session: null, user: null });

      res.json({
        session: { access_token: token, user: data.user },
        user: data.user
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to fetch session." });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      await supabase.auth.signOut();
      res.json({ success: true });
    } catch {
      res.json({ success: true });
    }
  });

  // Phone normalization & validation for Indian numbers
  function normalizeIndianPhone(input: string): string | null {
    if (!input || typeof input !== "string") return null;
    const digits = input.replace(/\D/g, "");
    let normalized = digits;
    if (digits.length === 12 && digits.startsWith("91")) {
      normalized = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
      normalized = digits.slice(1);
    }
    if (/^[6-9]\d{9}$/.test(normalized)) {
      return normalized;
    }
    return null;
  }

  // --- Personalized Deal Optimization API ---
  app.post("/api/deals/quote", (req, res) => {
    try {
      const { productId = "fronx", phone, brand, model } = req.body;
      const normalizedPhone = normalizeIndianPhone(phone);
      if (!normalizedPhone) {
        return res.status(400).json({
          error: "That doesn't look like a valid Indian mobile number. Please enter your 10-digit mobile number."
        });
      }

      // Authentic catalog pricing
      const basePrice = 2098;
      const baseOriginal = 3299;
      const addonPrice = 149;
      const addonOriginal = 599;
      const mountSavings = addonOriginal - addonPrice; // 450
      const couponDiscount = 100;
      const totalSavings = mountSavings + couponDiscount; // 550

      const deal = {
        dealId: `deal_${Date.now()}`,
        title: "Vehicle Dock + Workspace Desk Stand Bundle",
        badge: "Smart Bundle Deal",
        description: "Adding the Weighted Aluminum Table Stand to your order unlocks special bundle pricing + an exclusive coupon.",
        baseProductPrice: basePrice,
        baseProductOriginalPrice: baseOriginal,
        addonItem: {
          id: "table-base",
          name: "Weighted Aluminum Table Stand Base",
          variant: "Add-on: Workspace Mount",
          price: addonPrice,
          originalPrice: addonOriginal,
          addonSavings: mountSavings
        },
        bundlePrice: basePrice + addonPrice,
        totalOriginalPrice: baseOriginal + addonOriginal,
        mountSavings: mountSavings,
        couponSavings: couponDiscount,
        totalSavings: totalSavings,
        coupon: {
          code: "QIC100",
          discountAmount: couponDiscount,
          minOrderValue: 1999,
          description: "₹100 OFF coupon applied for your order"
        }
      };

      res.json({
        success: true,
        deal,
        maskedPhone: `+91 ${normalizedPhone.slice(0, 2)}******${normalizedPhone.slice(8)}`
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to generate deal quote" });
    }
  });

  // --- Coupon Validation API ---
  app.post("/api/deals/validate-coupon", (req, res) => {
    try {
      const { code, subtotal = 0 } = req.body;
      const cleanCode = (code || "").trim().toUpperCase();

      if (cleanCode === "QIC100") {
        if (subtotal < 1999) {
          return res.json({
            valid: false,
            message: "Coupon QIC100 requires a minimum order value of ₹1,999."
          });
        }
        return res.json({
          valid: true,
          code: "QIC100",
          discountAmount: 100,
          discountType: "fixed",
          message: "₹100 discount applied!"
        });
      }

      if (cleanCode === "WELCOME10" || cleanCode === "SAVE10") {
        const discount = Math.floor(subtotal * 0.1);
        return res.json({
          valid: true,
          code: cleanCode,
          discountAmount: discount,
          discountType: "percentage",
          message: "10% discount applied!"
        });
      }

      return res.status(400).json({
        valid: false,
        message: "Invalid or expired coupon code."
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to validate coupon" });
    }
  });

  // --- Customer Phone Leads API ---
  app.post("/api/leads", async (req, res) => {
    try {
      const { phone, brand, model, productId, productName, consentGiven, consentText } = req.body;
      const normalized = normalizeIndianPhone(phone);
      if (!normalized) {
        return res.status(400).json({ error: "Invalid Indian mobile number." });
      }

      const leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const formattedPhone = `+91 ${normalized.slice(0, 5)} ${normalized.slice(5)}`;
      const newLead = {
        id: leadId,
        phone: normalized,
        formattedPhone,
        brand: brand || "Unknown",
        model: model || "Universal",
        productId: productId || "fronx",
        productName: productName || "Vehicle Wireless Dock",
        consentGiven: Boolean(consentGiven),
        consentText: consentText || "Agreed to contact for enquiry, purchase, delivery & support and accepted Terms & Privacy Policy",
        consentTimestamp: new Date().toISOString(),
        status: "New",
        createdAt: new Date().toISOString()
      };

      // Check if lead already exists with same phone in last 24h, update if needed
      const existingIdx = phoneLeads.findIndex(l => l.phone === normalized);
      if (existingIdx >= 0) {
        phoneLeads[existingIdx] = { ...phoneLeads[existingIdx], ...newLead };
      } else {
        phoneLeads.unshift(newLead);
      }
      saveLeadsLocal();

      // Supabase insert (non-blocking fallback)
      supabase.from("customer_leads").insert([newLead]).then(() => {}, () => {});

      res.json({ success: true, leadId, lead: newLead });
    } catch (e: any) {
      res.status(500).json({ error: e.message || "Failed to save lead" });
    }
  });

  app.get("/api/leads", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) {
        return res.status(403).json({ error: "Admin access required" });
      }
      let dbLeads: any[] = [];
      try {
        const { data, error } = await supabase.from("customer_leads").select("*").order("createdAt", { ascending: false });
        if (!error && data) {
          dbLeads = data;
        }
      } catch {}

      const dbIds = new Set(dbLeads.map(l => l.id));
      const memoryOnly = phoneLeads.filter(l => !dbIds.has(l.id));
      res.json({ success: true, leads: [...dbLeads, ...memoryOnly] });
    } catch (e: any) {
      res.json({ success: true, leads: phoneLeads });
    }
  });

  app.patch("/api/leads/:id", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const { id } = req.params;
      const { status } = req.body;
      const lead = phoneLeads.find(l => l.id === id);
      if (lead) {
        lead.status = status;
        saveLeadsLocal();
      }
      try {
        await supabase.from("customer_leads").update({ status }).eq("id", id);
      } catch {}
      res.json({ success: true, status });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  function formatSlugToTitle(slug: string): string {
    return slug
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .trim();
  }

  // Helper to map any URL or path to the website's category structure (preserving old & auto-detecting future categories)
  function mapUrlToCategory(rawUrl?: string | null, explicitCategory?: string | null): { category: string; path: string } {
    const cleanPath = (rawUrl || "/").split("?")[0];
    const decoded = decodeURIComponent(cleanPath).toLowerCase();

    if (decoded.includes("admin_qicdock") || decoded.includes("admin_quickdoc")) {
      return { category: "Admin Portal", path: cleanPath };
    }
    // Canonical remapping for legacy & current core categories first
    if (
      decoded.includes("3-in-1") ||
      decoded.includes("car-combo") ||
      decoded.includes("three-charger") ||
      decoded.includes("four-charger") ||
      decoded.includes("car-wireless-car-charger-combo")
    ) {
      return { category: "3-in-1 Car Combo", path: "/category/3-in-1-car-combo-25W-wireless-charger" };
    }
    if (decoded.includes("5-in-1") || decoded.includes("all-in-one")) {
      return {
        category: "5-in-1 Car + Home & Office Combo",
        path: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands"
      };
    }
    if (decoded.includes("home-and-office") || decoded.includes("home-office")) {
      return { category: "2-in-1 Home & Office Combo", path: "/category/home-and-office-combo-25W-wireless-charger" };
    }
    if (decoded.includes("vehicle-specific")) {
      return { category: "Vehicle Specific (XUV 3XO / Custom Dock)", path: "/category/vehicle-specific" };
    }
    // Preserve any explicit historical or newly-added category label stored on the event
    if (
      explicitCategory &&
      explicitCategory !== "Other Page" &&
      explicitCategory !== "Four-Charger — Complete Car Combo" &&
      explicitCategory !== "Three-Charger — Driver & Rear Combo"
    ) {
      return { category: explicitCategory, path: cleanPath };
    }
    // Automatically format any newly added /category/<new-slug> route in the future
    if (decoded.startsWith("/category/")) {
      const slug = cleanPath.replace(/^\/category\//i, "").split("/")[0];
      return {
        category: slug ? formatSlugToTitle(decodeURIComponent(slug)) : "Custom Category",
        path: cleanPath
      };
    }
    if (decoded.startsWith("/product/") || decoded.startsWith("/car-product/")) {
      const slug = cleanPath.replace(/^\/(car-)?product\//i, "").split("/")[0];
      return {
        category: slug ? `Vehicle Product: ${formatSlugToTitle(decodeURIComponent(slug))}` : "Vehicle Product Detail",
        path: cleanPath
      };
    }
    if (decoded === "/" || decoded === "") {
      return { category: "Home / Landing Page", path: "/" };
    }
    if (decoded === "/category" || decoded === "/categories") {
      return { category: "All Categories Hub", path: "/category" };
    }
    if (decoded === "/cart") {
      return { category: "Cart & Checkout", path: "/cart" };
    }
    if (decoded === "/orders") {
      return { category: "Orders & Live Tracking", path: "/orders" };
    }
    if (decoded === "/support") {
      return { category: "Customer Support", path: "/support" };
    }
    if (decoded === "/about") {
      return { category: "About QicDock", path: "/about" };
    }
    if (decoded === "/login") {
      return { category: "Customer Login", path: "/login" };
    }
    return { category: explicitCategory || "Other Page", path: cleanPath };
  }

  function formatDurationLabel(totalSecs: number): string {
    const secs = Math.max(0, Math.round(totalSecs || 0));
    if (secs === 0) return "0s";
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    if (mins < 60) {
      return remSecs > 0 ? `${mins}m ${remSecs}s` : `${mins}m`;
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }

  // --- Analytics Tracking API ---
  app.post("/api/analytics/track", async (req, res) => {
    try {
      const rawUrl = req.body.url || req.body.page || "/";
      if (String(rawUrl).includes("admin_qicdock") || String(rawUrl).includes("admin_quickdoc")) {
        return res.json({ success: true, ignored: true });
      }

      // Strictly record traffic only from qicdock.store (ignore Google AI Studio preview / run.app / localhost)
      const clientHost = String(
        req.body.metadata?.hostname ||
        req.headers["x-forwarded-host"] ||
        req.headers.origin ||
        req.headers.host ||
        ""
      ).toLowerCase();

      if (!clientHost.includes("qicdock.store")) {
        return res.json({ success: true, ignored: true, reason: "non_production_domain" });
      }

      const { category, path: normalizedPath } = mapUrlToCategory(rawUrl, req.body.category || req.body.metadata?.category);
      const durationSeconds = Number(req.body.durationSeconds || req.body.metadata?.durationSeconds || 0) || 0;

      // Base event compatible with every version of the Supabase analytics_events table
      const baseEvent = {
        id: "evt_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
        sessionId: req.body.sessionId || "sess_unknown",
        eventType: req.body.eventType || "unknown",
        timestamp: req.body.timestamp || new Date().toISOString(),
        url: normalizedPath,
        referrer: req.body.referrer || null,
        brand: req.body.brand || null,
        model: req.body.model || null,
        question: req.body.question || null,
        answer: req.body.answer || null,
        productId: req.body.productId || null,
        productName: req.body.productName || category || null,
        price: req.body.price !== undefined ? req.body.price : null,
        amount: req.body.amount !== undefined ? req.body.amount : null,
        source: req.body.source || "direct",
        metadata: {
          ...(req.body.metadata || {}),
          category,
          durationSeconds
        }
      };

      const fullEvent = {
        ...baseEvent,
        category,
        duration_seconds: durationSeconds
      };

      analyticsEvents.push(fullEvent);
      if (analyticsEvents.length > 10000) {
        analyticsEvents = analyticsEvents.slice(-10000);
      }
      saveAnalyticsLocal();

      // Persist events to Supabase with automatic schema fallback so data is NEVER lost
      // even if new columns haven't been added via SQL yet
      supabase.from("analytics_events").insert([fullEvent]).then(({ error }) => {
        if (error) {
          supabase.from("analytics_events").insert([baseEvent]).then(() => {}, () => {});
        }
      }, () => {});

      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // --- Analytics Reset API (Clear all test/old analytics data to 0) ---
  app.post("/api/analytics/reset", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) {
        return res.status(403).json({ error: "Admin access required" });
      }
      analyticsEvents = [];
      saveAnalyticsLocal();
      try {
        await supabase.from("analytics_events").delete().neq("id", "__none__");
      } catch {}
      res.json({ success: true, message: "All analytics data reset to 0." });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // --- Analytics Aggregated Stats API ---
  app.get("/api/analytics/stats", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const range = (req.query.range as string) || "all";
      const now = Date.now();

      // Merge historical Supabase events with in-memory/local file events so old data is never lost
      try {
        const { data: dbEvents, error: dbErr } = await supabase
          .from("analytics_events")
          .select("*")
          .order("timestamp", { ascending: false })
          .limit(10000);

        if (!dbErr && dbEvents && dbEvents.length > 0) {
          const existingIds = new Set(analyticsEvents.map((e: any) => e.id));
          let addedAny = false;
          for (const row of dbEvents) {
            const rowMeta = row.metadata || {};
            const rowDuration = Number(row.duration_seconds ?? row.durationSeconds ?? rowMeta.durationSeconds ?? 0) || 0;
            const normalizedRow = {
              id: row.id,
              sessionId: row.sessionId || row.session_id || "sess_legacy",
              eventType: row.eventType || row.event_type || "page_view",
              timestamp: row.timestamp || row.created_at || new Date().toISOString(),
              url: row.url || "/",
              category: row.category || rowMeta.category || undefined,
              durationSeconds: rowDuration,
              referrer: row.referrer || null,
              brand: row.brand || null,
              model: row.model || null,
              question: row.question || null,
              answer: row.answer || null,
              productId: row.productId || row.product_id || null,
              productName: row.productName || row.product_name || null,
              price: row.price ?? null,
              amount: row.amount ?? null,
              source: row.source || "direct",
              metadata: {
                ...rowMeta,
                durationSeconds: rowDuration,
                category: row.category || rowMeta.category || undefined
              }
            };
            if (!existingIds.has(normalizedRow.id)) {
              analyticsEvents.push(normalizedRow);
              existingIds.add(normalizedRow.id);
              addedAny = true;
            }
          }
          if (addedAny) {
            analyticsEvents.sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
            if (analyticsEvents.length > 10000) {
              analyticsEvents = analyticsEvents.slice(-10000);
            }
            saveAnalyticsLocal();
          }
        }
      } catch {}

      // Exclude admin portal visits
      const customerEvents = analyticsEvents.filter((e: any) => {
        const u = String(e.url || "");
        return !u.includes("admin_qicdock") && !u.includes("admin_quickdoc");
      });

      // 1. Live Active Users (active within last 5 minutes across the entire site)
      const fiveMinsAgo = now - 5 * 60 * 1000;
      const activeSessionsMap = new Map<string, { category: string; path: string; lastSeen: string }>();

      customerEvents.forEach((e: any) => {
        const ts = new Date(e.timestamp).getTime();
        if (ts >= fiveMinsAgo) {
          const { category, path } = mapUrlToCategory(e.url, e.metadata?.category || e.category);
          activeSessionsMap.set(e.sessionId, {
            category,
            path,
            lastSeen: e.timestamp
          });
        }
      });

      const activeUsersNow = activeSessionsMap.size;
      const activeByCategoryCounts: Record<string, { category: string; path: string; activeUsers: number; lastSeen: string }> = {};
      activeSessionsMap.forEach((info) => {
        if (!activeByCategoryCounts[info.category]) {
          activeByCategoryCounts[info.category] = {
            category: info.category,
            path: info.path,
            activeUsers: 0,
            lastSeen: info.lastSeen
          };
        }
        activeByCategoryCounts[info.category].activeUsers += 1;
        if (new Date(info.lastSeen) > new Date(activeByCategoryCounts[info.category].lastSeen)) {
          activeByCategoryCounts[info.category].lastSeen = info.lastSeen;
        }
      });
      const activeUsersByCategory = Object.values(activeByCategoryCounts).sort((a, b) => b.activeUsers - a.activeUsers);

      // 2. Filter events by requested date window (today, 7days, all)
      let filteredEvents = [...customerEvents];
      if (range === "today") {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        filteredEvents = filteredEvents.filter((e: any) => new Date(e.timestamp).getTime() >= startOfDay.getTime());
      } else if (range === "7days") {
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
        filteredEvents = filteredEvents.filter((e: any) => new Date(e.timestamp).getTime() >= sevenDaysAgo);
      }

      // Fetch latest orders count & revenue
      let totalOrdersCount = orders.length;
      let totalRevenue = orders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
      try {
        const { data: dbOrders } = await supabase.from("orders").select("id, amount, created_at");
        if (dbOrders && dbOrders.length > 0) {
          totalOrdersCount = dbOrders.length;
          totalRevenue = dbOrders.reduce((sum: number, o: any) => sum + (Number(o.amount) || 0), 0);
        }
      } catch {}

      // Unique visitors (strictly actual distinct sessions, 0 when empty)
      const sessionSet = new Set(filteredEvents.map((e: any) => e.sessionId).filter(Boolean));
      const totalVisitors = sessionSet.size;

      // 3. Category Page Views & Engagement Time Breakdown (New Website Categories)
      const ALL_KNOWN_CATEGORIES: Array<{ category: string; path: string }> = [
        { category: "3-in-1 Car Combo", path: "/category/3-in-1-car-combo-25W-wireless-charger" },
        { category: "5-in-1 Car + Home & Office Combo", path: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands" },
        { category: "2-in-1 Home & Office Combo", path: "/category/home-and-office-combo-25W-wireless-charger" },
        { category: "Vehicle Specific (XUV 3XO / Custom Dock)", path: "/category/vehicle-specific" },
        { category: "All Categories Hub", path: "/category" },
        { category: "Home / Landing Page", path: "/" },
        { category: "Cart & Checkout", path: "/cart" },
        { category: "Orders & Live Tracking", path: "/orders" }
      ];

      const categoryStatsMap: Record<
        string,
        { category: string; path: string; views: number; sessions: Set<string>; cartAdds: number; durationSeconds: number }
      > = {};
      ALL_KNOWN_CATEGORIES.forEach(c => {
        categoryStatsMap[c.category] = {
          category: c.category,
          path: c.path,
          views: 0,
          sessions: new Set(),
          cartAdds: 0,
          durationSeconds: 0
        };
      });

      let totalPageViews = 0;
      let totalEngagementSeconds = 0;

      filteredEvents.forEach((e: any) => {
        const { category, path } = mapUrlToCategory(e.url, e.metadata?.category || e.category);
        if (!categoryStatsMap[category]) {
          categoryStatsMap[category] = { category, path, views: 0, sessions: new Set(), cartAdds: 0, durationSeconds: 0 };
        }
        categoryStatsMap[category].sessions.add(e.sessionId);

        if (e.eventType === "page_view") {
          totalPageViews++;
          categoryStatsMap[category].views++;
        }
        if (e.eventType === "add_to_cart") {
          categoryStatsMap[category].cartAdds++;
        }

        // Accumulate active engagement time from heartbeat & interaction events
        const evtDuration = Number(e.durationSeconds ?? e.duration_seconds ?? e.metadata?.durationSeconds ?? 0) || 0;
        if (evtDuration > 0) {
          totalEngagementSeconds += evtDuration;
          categoryStatsMap[category].durationSeconds += evtDuration;
        } else if (e.eventType === "heartbeat") {
          // Fallback for any older heartbeat without explicit durationSeconds
          totalEngagementSeconds += 15;
          categoryStatsMap[category].durationSeconds += 15;
        }
      });

      const avgEngagementSecondsPerVisitor = totalVisitors > 0 ? Math.round(totalEngagementSeconds / totalVisitors) : 0;
      const formattedTotalEngagementTime = formatDurationLabel(totalEngagementSeconds);
      const formattedAvgEngagementTime = formatDurationLabel(avgEngagementSecondsPerVisitor);

      const categoryViewsDistribution = Object.values(categoryStatsMap)
        .map(item => {
          const visitorCount = item.sessions.size;
          const avgCategorySeconds = visitorCount > 0 ? Math.round(item.durationSeconds / visitorCount) : 0;
          return {
            category: item.category,
            path: item.path,
            views: item.views,
            uniqueVisitors: visitorCount,
            cartAdds: item.cartAdds,
            activeNow: activeByCategoryCounts[item.category]?.activeUsers || 0,
            percentage: totalPageViews > 0 ? Math.round((item.views / totalPageViews) * 100) : 0,
            totalDurationSeconds: item.durationSeconds,
            avgDurationSeconds: avgCategorySeconds,
            formattedTotalTime: formatDurationLabel(item.durationSeconds),
            formattedAvgTime: formatDurationLabel(avgCategorySeconds),
            timeSharePercentage: totalEngagementSeconds > 0 ? Math.round((item.durationSeconds / totalEngagementSeconds) * 100) : 0
          };
        })
        .sort((a, b) => b.views - a.views || b.totalDurationSeconds - a.totalDurationSeconds || b.uniqueVisitors - a.uniqueVisitors);

      // 4. Assistant engagement & New Assistant Space Choices + Preserved Legacy Car Models
      const assistantSessions = new Set(
        filteredEvents
          .filter((e: any) => e.eventType === "assistant_open" || e.eventType === "assistant_answer")
          .map((e: any) => e.sessionId)
      );
      const assistantEngagements = assistantSessions.size;

      const spaceCounts: Record<string, { label: string; comboName: string; count: number }> = {
        "Home and Office space": {
          label: "Home and Office space",
          comboName: "2-in-1 Home & Office Combo",
          count: 0
        },
        "Car Space": {
          label: "Car Space",
          comboName: "3-in-1 Car Combo",
          count: 0
        },
        "Both": {
          label: "Both (Car + Home & Office)",
          comboName: "5-in-1 Car Combo",
          count: 0
        }
      };

      const brandCounts: Record<string, number> = {};
      const modelCounts: Record<string, number> = {};
      let totalAnswers = 0;
      let totalSpaceAnswers = 0;

      filteredEvents.forEach((e: any) => {
        if (e.eventType === "assistant_answer") {
          totalAnswers++;
          const ans = (e.answer || "").trim();
          if (ans === "Home and Office space" || ans.toLowerCase().includes("home")) {
            spaceCounts["Home and Office space"].count++;
            totalSpaceAnswers++;
          } else if (ans === "Car Space" || ans.toLowerCase() === "car space") {
            spaceCounts["Car Space"].count++;
            totalSpaceAnswers++;
          } else if (ans === "Both" || ans.toLowerCase().includes("both")) {
            spaceCounts["Both"].count++;
            totalSpaceAnswers++;
          } else {
            // Legacy Car Brand / Model answer from previous chatbot version (preserved!)
            if (e.brand) {
              brandCounts[e.brand] = (brandCounts[e.brand] || 0) + 1;
            }
            if (e.model) {
              modelCounts[e.model] = (modelCounts[e.model] || 0) + 1;
            } else if (ans) {
              modelCounts[ans] = (modelCounts[ans] || 0) + 1;
            }
          }
        } else if (e.eventType === "car_dock_select") {
          if (e.brand) {
            brandCounts[e.brand] = (brandCounts[e.brand] || 0) + 1;
          }
          if (e.model) {
            modelCounts[e.model] = (modelCounts[e.model] || 0) + 1;
          }
        } else if (e.eventType === "add_to_cart") {
          if (e.brand) {
            brandCounts[e.brand] = (brandCounts[e.brand] || 0) + 1;
          }
          if (e.model) {
            modelCounts[e.model] = (modelCounts[e.model] || 0) + 1;
          }
        }
      });

      const assistantSpaceDistribution = Object.values(spaceCounts)
        .map(s => ({
          ...s,
          percentage: totalSpaceAnswers > 0 ? Math.round((s.count / totalSpaceAnswers) * 100) : 0
        }))
        .sort((a, b) => b.count - a.count);

      const totalBrandSelections = Object.values(brandCounts).reduce((a, b) => a + b, 0);
      const brandDistribution = Object.entries(brandCounts)
        .map(([brand, count]) => ({
          brand,
          count,
          percentage: totalBrandSelections > 0 ? Math.round((count / totalBrandSelections) * 100) : 0
        }))
        .sort((a, b) => b.count - a.count);

      const modelDistribution = Object.entries(modelCounts)
        .map(([model, count]) => ({
          model,
          count
        }))
        .sort((a, b) => b.count - a.count);

      // 5. Add to cart & Top Products & Combo Upgrades
      const addToCartEvents = filteredEvents.filter((e: any) => e.eventType === "add_to_cart");
      const totalAddToCart = addToCartEvents.length;
      const addedFromAssistant = addToCartEvents.filter(
        (e: any) => e.source === "assistant" || e.source === "chatbot" || e.source === "assistant_deal"
      ).length;

      const productCartMap: Record<string, { productName: string; count: number; totalValue: number }> = {};
      addToCartEvents.forEach((e: any) => {
        const name = e.productName || "QicDock Wireless Charger";
        if (!productCartMap[name]) {
          productCartMap[name] = { productName: name, count: 0, totalValue: 0 };
        }
        productCartMap[name].count += 1;
        productCartMap[name].totalValue += Number(e.price) || 0;
      });
      const topCartProducts = Object.values(productCartMap).sort((a, b) => b.count - a.count);

      const upgradeEvents = filteredEvents.filter((e: any) => e.eventType === "combo_upgrade_click");
      const comboUpgrades = upgradeEvents.length;

      // Conversion rate
      const conversionRate = totalVisitors > 0 ? Number(((totalOrdersCount / totalVisitors) * 100).toFixed(1)) : 0;
      const assistantToCartRate = assistantEngagements > 0 ? Number(((addedFromAssistant / assistantEngagements) * 100).toFixed(1)) : 0;

      // 6. Daily Trends (last 7 days)
      const dailyTrends: Record<
        string,
        { date: string; label: string; visitors: Set<string>; pageViews: number; assistant: Set<string>; carts: number; orders: number }
      > = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now - i * 24 * 60 * 60 * 1000);
        const dateKey = d.toISOString().split("T")[0];
        const label = d.toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" });
        dailyTrends[dateKey] = { date: dateKey, label, visitors: new Set(), pageViews: 0, assistant: new Set(), carts: 0, orders: 0 };
      }

      customerEvents.forEach((e: any) => {
        const dateKey = String(e.timestamp || "").split("T")[0];
        if (dailyTrends[dateKey]) {
          dailyTrends[dateKey].visitors.add(e.sessionId);
          if (e.eventType === "page_view") {
            dailyTrends[dateKey].pageViews++;
          }
          if (e.eventType === "assistant_open" || e.eventType === "assistant_answer") {
            dailyTrends[dateKey].assistant.add(e.sessionId);
          }
          if (e.eventType === "add_to_cart") {
            dailyTrends[dateKey].carts++;
          }
        }
      });

      const trendsArray = Object.values(dailyTrends).map(t => ({
        date: t.date,
        label: t.label,
        visitors: t.visitors.size,
        pageViews: t.pageViews,
        assistant: t.assistant.size,
        carts: t.carts,
        orders: 0
      }));

      res.json({
        success: true,
        stats: {
          activeUsersNow,
          activeUsersByCategory,
          totalVisitors,
          totalPageViews,
          totalEngagementSeconds,
          avgEngagementSecondsPerVisitor,
          formattedTotalEngagementTime,
          formattedAvgEngagementTime,
          assistantEngagements,
          assistantAnswers: totalAnswers,
          totalAddToCart,
          addedFromAssistant,
          comboUpgrades,
          totalOrdersCount,
          totalRevenue,
          conversionRate,
          assistantToCartRate,
          categoryViewsDistribution,
          assistantSpaceDistribution,
          brandDistribution,
          modelDistribution,
          topCartProducts,
          dailyTrends: trendsArray
        }
      });
    } catch (err: any) {
      console.error("[Analytics Stats Error]:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Helper: Verify Supabase Bearer token and check ADMIN_EMAILS allow-list
  async function verifyRequestUser(
    req: express.Request
  ): Promise<{ authenticatedEmail: string; isAdmin: boolean }> {
    let authenticatedEmail = "";
    const authHeader = String(req.headers.authorization || "");
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (bearerToken) {
      try {
        const { data: authData, error: authErr } = await supabase.auth.getUser(bearerToken);
        if (!authErr && authData?.user?.email) {
          authenticatedEmail = authData.user.email.trim().toLowerCase();
        }
      } catch {
        // Invalid or expired token -> treated as unauthenticated
      }
    }

    const adminEmailsRaw = (process.env.ADMIN_EMAILS || "").trim();
    const adminAllowList = new Set(
      adminEmailsRaw
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    );
    const isAdmin = Boolean(authenticatedEmail && adminAllowList.has(authenticatedEmail));

    return { authenticatedEmail, isAdmin };
  }

  // Admin session verification endpoint (verifies Supabase Bearer token against ADMIN_EMAILS)
  app.get("/api/admin/verify", async (req, res) => {
    const { authenticatedEmail, isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) {
      return res.status(403).json({ isAdmin: false, error: "Forbidden" });
    }
    res.json({ isAdmin: true, email: authenticatedEmail });
  });

  // Orders API (fetches from Supabase with in-memory fallback & live Shiprocket status sync)
  app.get("/api/orders", async (req, res) => {
    try {
      const filterOrderIdsRaw = typeof req.query.orderIds === "string" ? req.query.orderIds.trim() : "";
      const filterOrderIds = filterOrderIdsRaw
        ? new Set(filterOrderIdsRaw.split(",").map((s) => s.trim()).filter(Boolean))
        : null;

      // Authenticate caller via Supabase Bearer token; ignore any ?email= query param
      const { authenticatedEmail, isAdmin } = await verifyRequestUser(req);

      // Block unauthenticated bulk listing when no specific orderIds and no verified user/admin session are provided
      if (!isAdmin && (!filterOrderIds || filterOrderIds.size === 0) && !authenticatedEmail) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      let combinedOrders: any[] = [];

      if (error) {
        console.warn("[Supabase] Orders fetch error, falling back to in-memory:", error.message);
        combinedOrders = [...orders];
      } else {
        const formatted = (data || []).map((row: any) => {
          const srMeta = row.shipping_details?.shiprocket || {};
          const rawAwb = row.awb_code || srMeta.awbCode || null;
          const awbCode = ShiprocketService.cleanAwb(rawAwb);
          const courierName = ShiprocketService.cleanCourierName(row.courier_name || srMeta.courierName);
          const srOrderId = row.shiprocket_order_id || srMeta.shiprocketOrderId || null;
          const srShipmentId = row.shiprocket_shipment_id || srMeta.shiprocketShipmentId || null;
          const trackingUrl = ShiprocketService.cleanTrackUrl(
            row.tracking_url || srMeta.trackingUrl,
            awbCode
          );
          const etd = ShiprocketService.cleanEtd(row.etd || srMeta.etd);
          const rawRowStatus = String(row.status || srMeta.status || "Processing");
          const normalizedStatus =
            rawRowStatus === "payment_review"
              ? "payment_review"
              : ShiprocketService.normalizeStatus(rawRowStatus, Boolean(awbCode));

          return {
            id: row.id,
            paymentId: row.payment_id,
            paymentGateway: row.payment_gateway,
            amount: row.amount,
            total: row.amount,
            email: row.email,
            shippingDetails: row.shipping_details,
            items: row.items || [],
            status: normalizedStatus,
            date: row.created_at,
            shiprocketOrderId: srOrderId ? String(srOrderId) : null,
            shiprocketShipmentId: srShipmentId ? String(srShipmentId) : null,
            awbCode,
            courierName,
            pickupStatus: row.pickup_status || srMeta.pickupStatus || null,
            pickupScheduledDate: row.pickup_scheduled_date || srMeta.pickupScheduledDate || null,
            trackingUrl,
            etd,
            activities: Array.isArray(srMeta.activities) ? srMeta.activities : [],
          };
        });

        const dbIds = new Set(formatted.map((o: any) => o.id));
        const memoryOnly = orders.filter((o) => !dbIds.has(o.id));
        combinedOrders = [...formatted, ...memoryOnly];
      }

      // Isolate to verified token email or requested orderIds unless admin
      if (!isAdmin || (filterOrderIds && filterOrderIds.size > 0)) {
        combinedOrders = combinedOrders.filter((o) => {
          const orderEmail = (o.email || "").trim().toLowerCase();
          const shipEmail = (o.shippingDetails?.email || "").trim().toLowerCase();
          const userEmail = (o.shippingDetails?.userEmail || "").trim().toLowerCase();

          const matchesTokenEmail =
            Boolean(authenticatedEmail) &&
            (orderEmail === authenticatedEmail ||
              shipEmail === authenticatedEmail ||
              userEmail === authenticatedEmail);
          const matchesId = Boolean(filterOrderIds && filterOrderIds.has(String(o.id)));

          return matchesTokenEmail || matchesId;
        });
      }

      // Dynamically sync active orders with Shiprocket so status updates reflect automatically on revisit/refresh
      const activeOrdersToSync = combinedOrders
        .filter((o) => {
          const st = (o.status || "").toLowerCase();
          const isTerminal =
            st === "delivered" ||
            st === "cancelled" ||
            st === "rto delivered" ||
            st === "payment_review";
          return !isTerminal && Boolean(o.id);
        })
        .slice(0, 10);

      if (activeOrdersToSync.length > 0) {
        let anyLocalUpdated = false;
        await Promise.all(
          activeOrdersToSync.map(async (ord) => {
            try {
              const syncResult = await ShiprocketService.syncOrderStatus({
                orderId: ord.id,
                shiprocketOrderId: ord.shiprocketOrderId,
                shiprocketShipmentId: ord.shiprocketShipmentId,
                awbCode: ord.awbCode,
                status: ord.status,
                courierName: ord.courierName,
                trackingUrl: ord.trackingUrl,
                etd: ord.etd,
              });

              if (syncResult.etd && !ord.etd) {
                ord.etd = syncResult.etd;
              }
              if (Array.isArray(syncResult.activities) && syncResult.activities.length > 0) {
                ord.activities = syncResult.activities;
              }

              if (syncResult.updated) {
                ord.status = syncResult.status;
                ord.awbCode = syncResult.awbCode || ord.awbCode;
                ord.courierName = syncResult.courierName || ord.courierName;
                ord.shiprocketOrderId = syncResult.shiprocketOrderId || ord.shiprocketOrderId;
                ord.shiprocketShipmentId = syncResult.shiprocketShipmentId || ord.shiprocketShipmentId;
                ord.trackingUrl = syncResult.trackingUrl || ord.trackingUrl;
                ord.etd = syncResult.etd || ord.etd;

                const updatedShippingDetails = {
                  ...(ord.shippingDetails || {}),
                  shiprocket: {
                    ...(ord.shippingDetails?.shiprocket || {}),
                    status: ord.status,
                    shiprocketOrderId: ord.shiprocketOrderId,
                    shiprocketShipmentId: ord.shiprocketShipmentId,
                    awbCode: ord.awbCode,
                    courierName: ord.courierName,
                    trackingUrl: ord.trackingUrl,
                    etd: ord.etd,
                    activities: ord.activities || [],
                    updatedAt: new Date().toISOString(),
                  },
                };
                ord.shippingDetails = updatedShippingDetails;

                // Update in-memory copy strictly by unique order ID
                const memOrder = orders.find((m) => m.id === ord.id);
                if (memOrder) {
                  memOrder.status = ord.status;
                  memOrder.awbCode = ord.awbCode;
                  memOrder.courierName = ord.courierName;
                  memOrder.shiprocketOrderId = ord.shiprocketOrderId;
                  memOrder.shiprocketShipmentId = ord.shiprocketShipmentId;
                  memOrder.trackingUrl = ord.trackingUrl;
                  memOrder.etd = ord.etd;
                  memOrder.activities = ord.activities;
                  memOrder.shippingDetails = updatedShippingDetails;
                  anyLocalUpdated = true;
                }

                // Persist updated status back to Supabase strictly for this order ID
                const { error: fullUpdErr } = await supabase
                  .from("orders")
                  .update({
                    status: ord.status,
                    awb_code: ord.awbCode,
                    courier_name: ord.courierName,
                    shiprocket_order_id: ord.shiprocketOrderId,
                    shiprocket_shipment_id: ord.shiprocketShipmentId,
                    tracking_url: ord.trackingUrl,
                    shipping_details: updatedShippingDetails,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", ord.id);

                if (fullUpdErr) {
                  await supabase
                    .from("orders")
                    .update({
                      status: ord.status,
                      shipping_details: updatedShippingDetails,
                    })
                    .eq("id", ord.id);
                }
              }
            } catch (syncErr) {
              console.warn(`[Shiprocket Sync] Could not sync order ${ord.id}:`, syncErr);
            }
          })
        );
        if (anyLocalUpdated) {
          saveOrdersLocal();
        }
      }

      // Redact PII unless the caller is an authenticated admin or the signed-in owner of the order
      const responseOrders = combinedOrders.map((o) => {
        const orderEmail = (o.email || "").trim().toLowerCase();
        const shipEmail = (o.shippingDetails?.email || "").trim().toLowerCase();
        const userEmail = (o.shippingDetails?.userEmail || "").trim().toLowerCase();
        const isOwner = Boolean(
          authenticatedEmail &&
            (authenticatedEmail === orderEmail ||
              authenticatedEmail === shipEmail ||
              authenticatedEmail === userEmail)
        );

        if (isAdmin || isOwner) {
          return o;
        }

        return {
          id: o.id,
          total: Number(o.total ?? o.amount) || 0,
          status: o.status || "Processing",
          items: Array.isArray(o.items) ? o.items : [],
        };
      });

      res.json(responseOrders);
    } catch (err: any) {
      console.error("[Orders] Error:", err);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Live order tracking & status sync API
  app.get("/api/track-order/:orderId", async (req, res) => {
    try {
      const { orderId } = req.params;
      const queryAwb = ShiprocketService.cleanAwb(req.query.awb);
      const queryShipmentId = (req.query.shipmentId as string) || null;
      const querySrOrderId = (req.query.srOrderId as string) || null;

      // 1. Fetch order details from Supabase or memory
      let order: any = null;
      try {
        const { data } = await supabase
          .from("orders")
          .select("*")
          .eq("id", orderId)
          .single();
        order = data;
      } catch (e) {
        // ignore
      }

      if (!order) {
        order = orders.find((o) => o.id === orderId);
      }

      const srMeta = order?.shipping_details?.shiprocket || order?.shippingDetails?.shiprocket || {};
      const awbCode = ShiprocketService.cleanAwb(
        order?.awb_code || order?.awbCode || srMeta.awbCode || queryAwb
      );
      const shipmentId =
        order?.shiprocket_shipment_id ||
        order?.shiprocketShipmentId ||
        srMeta.shiprocketShipmentId ||
        queryShipmentId ||
        null;
      const srOrderId =
        order?.shiprocket_order_id ||
        order?.shiprocketOrderId ||
        srMeta.shiprocketOrderId ||
        querySrOrderId ||
        null;
      const currentStatus = ShiprocketService.normalizeStatus(
        order?.status || srMeta.status || "Processing",
        Boolean(awbCode)
      );

      // 2. Sync live status & tracking activities from Shiprocket (by AWB, Shipment ID, SR Order ID, or Channel Order ID)
      const syncResult = await ShiprocketService.syncOrderStatus({
        orderId,
        shiprocketOrderId: srOrderId,
        shiprocketShipmentId: shipmentId,
        awbCode,
        status: currentStatus,
        courierName: order?.courier_name || order?.courierName || srMeta.courierName || null,
        trackingUrl: order?.tracking_url || order?.trackingUrl || srMeta.trackingUrl || null,
        etd: order?.etd || srMeta.etd || null,
      });

      // 3. Persist any status or AWB updates to Supabase and memory
      if (syncResult.updated || (syncResult.activities && syncResult.activities.length > 0)) {
        const baseShipping = order?.shipping_details || order?.shippingDetails || {};
        const updatedShippingDetails = {
          ...baseShipping,
          shiprocket: {
            ...(baseShipping.shiprocket || {}),
            status: syncResult.status,
            shiprocketOrderId: syncResult.shiprocketOrderId || srOrderId,
            shiprocketShipmentId: syncResult.shiprocketShipmentId || shipmentId,
            awbCode: syncResult.awbCode,
            courierName: syncResult.courierName,
            trackingUrl: syncResult.trackingUrl,
            etd: syncResult.etd,
            activities: syncResult.activities || [],
            updatedAt: new Date().toISOString(),
          },
        };

        try {
          const { error: updErr } = await supabase
            .from("orders")
            .update({
              status: syncResult.status,
              awb_code: syncResult.awbCode,
              courier_name: syncResult.courierName,
              shiprocket_shipment_id: syncResult.shiprocketShipmentId,
              tracking_url: syncResult.trackingUrl,
              shipping_details: updatedShippingDetails,
              updated_at: new Date().toISOString(),
            })
            .eq("id", orderId);

          if (updErr) {
            await supabase
              .from("orders")
              .update({
                status: syncResult.status,
                shipping_details: updatedShippingDetails,
              })
              .eq("id", orderId);
          }
        } catch (dbErr) {
          console.warn("[Supabase] Failed to update order during tracking sync:", dbErr);
        }

        const memOrder = orders.find((o) => o.id === orderId);
        if (memOrder) {
          memOrder.status = syncResult.status;
          memOrder.awbCode = syncResult.awbCode;
          memOrder.courierName = syncResult.courierName;
          memOrder.shiprocketShipmentId = syncResult.shiprocketShipmentId;
          memOrder.trackingUrl = syncResult.trackingUrl;
          memOrder.etd = syncResult.etd;
          memOrder.activities = syncResult.activities || [];
          memOrder.shippingDetails = updatedShippingDetails;
          saveOrdersLocal();
        }
      }

      res.json({
        success: true,
        orderId,
        status: syncResult.status,
        awbCode: syncResult.awbCode,
        courierName: syncResult.courierName,
        shiprocketOrderId: syncResult.shiprocketOrderId || srOrderId,
        shiprocketShipmentId: syncResult.shiprocketShipmentId || shipmentId,
        trackingUrl: syncResult.trackingUrl,
        etd: syncResult.etd,
        activities: syncResult.activities || [],
        liveTracking: syncResult.liveTracking || null,
      });
    } catch (error: any) {
      console.error("[Tracking Error]:", error);
      res.status(500).json({ error: error.message || "Failed to track order" });
    }
  });

  // Shiprocket Webhook Health Check / Browser Visit Endpoint
  app.get("/api/webhooks/shiprocket", (_req, res) => {
    res.status(200).json({
      status: "active",
      service: "QicDock Shiprocket Webhook",
      message: "Webhook endpoint is live and ready. Shiprocket automatically sends background POST requests to this URL whenever an order status changes.",
    });
  });

  // Shiprocket Webhook Endpoint for Real-Time Status Updates (In Transit, Out for Delivery, Delivered, etc.)
  app.post("/api/webhooks/shiprocket", async (req, res) => {
    try {
      const payload = req.body || {};
      const awb = ShiprocketService.cleanAwb(payload.awb || payload.awb_code);
      const channelOrderId = payload.order_id || payload.channel_order_id || null;
      const srOrderId = payload.sr_order_id ? String(payload.sr_order_id) : null;
      const rawStatus = payload.current_status || payload.shipment_status || payload.current_status_id || null;
      const courierName = ShiprocketService.cleanCourierName(payload.courier_name);
      const etd = ShiprocketService.cleanEtd(payload.etd);
      const scans = Array.isArray(payload.scans) ? payload.scans : null;

      // If Shiprocket sends an empty test ping during "Save Webhook", respond 200 OK immediately
      if (!awb && !channelOrderId && !srOrderId && !rawStatus) {
        return res.status(200).json({ status: "success", message: "Webhook test ping received" });
      }

      const normalizedStatus = ShiprocketService.normalizeStatus(rawStatus, Boolean(awb));
      console.log(`[Shiprocket Webhook] Order: ${channelOrderId || srOrderId}, AWB: ${awb}, Status: ${rawStatus} -> ${normalizedStatus}`);

      // Acknowledge immediately so Shiprocket never times out
      res.status(200).json({ status: "success", normalizedStatus });

      // Update in-memory order if present
      const memOrder = orders.find(
        (o) =>
          (channelOrderId && o.id === channelOrderId) ||
          (srOrderId && String(o.shiprocketOrderId) === srOrderId) ||
          (awb && String(o.awbCode) === String(awb))
      );

      if (memOrder) {
        memOrder.status = normalizedStatus;
        if (awb) memOrder.awbCode = String(awb);
        if (courierName) memOrder.courierName = String(courierName);
        if (etd) memOrder.etd = etd;
        if (scans) memOrder.activities = scans;
        if (awb && !memOrder.trackingUrl) {
          memOrder.trackingUrl = `https://shiprocket.co/tracking/${awb}`;
        }
        memOrder.shippingDetails = {
          ...(memOrder.shippingDetails || {}),
          shiprocket: {
            ...(memOrder.shippingDetails?.shiprocket || {}),
            status: normalizedStatus,
            awbCode: memOrder.awbCode,
            courierName: memOrder.courierName,
            trackingUrl: memOrder.trackingUrl,
            etd: memOrder.etd,
            ...(scans ? { activities: scans } : {}),
            updatedAt: new Date().toISOString(),
          },
        };
        saveOrdersLocal();
      }

      // Update in Supabase
      try {
        const updatePayload: Record<string, any> = {
          status: normalizedStatus,
          updated_at: new Date().toISOString(),
        };
        if (awb) {
          updatePayload.awb_code = String(awb);
          updatePayload.tracking_url = `https://shiprocket.co/tracking/${awb}`;
        }
        if (courierName) {
          updatePayload.courier_name = String(courierName);
        }

        if (channelOrderId) {
          await supabase.from("orders").update(updatePayload).eq("id", String(channelOrderId));
        } else if (awb) {
          await supabase.from("orders").update(updatePayload).eq("awb_code", String(awb));
        } else if (srOrderId) {
          await supabase.from("orders").update(updatePayload).eq("shiprocket_order_id", srOrderId);
        }

        // Lifecycle rule: if cancelled BEFORE shipping (rank < 4), release coupon.
        // NEVER release on RTO!
        const prevStatus = memOrder?.status || "";
        const isCancelled = normalizedStatus === "Cancelled";
        const isRto = normalizedStatus.toLowerCase().includes("rto");
        const wasShippedOrBeyond = ShiprocketService.getStatusRank(prevStatus, Boolean(awb)) >= 4;
        if (isCouponsEnabled() && isCancelled && !isRto && !wasShippedOrBeyond && channelOrderId) {
          await releaseCouponRedemption({
            orderId: String(channelOrderId),
            reason: "shiprocket_cancelled_before_shipping",
          });
        }
      } catch (dbErr) {
        console.warn("[Shiprocket Webhook] Supabase update warning:", dbErr);
      }
    } catch (err: any) {
      console.error("[Shiprocket Webhook Error]:", err);
      if (!res.headersSent) {
        res.status(200).json({ status: "success", received: true });
      }
    }
  });

  // Admin retry Shiprocket generation / AWB assignment for an order
  app.post("/api/admin/shiprocket-retry/:orderId", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const { orderId } = req.params;

      // Find order
      let order: any = null;
      try {
        const { data } = await supabase
          .from("orders")
          .select("*")
          .eq("id", orderId)
          .single();
        order = data;
      } catch (e) {
        // ignore
      }

      if (!order) {
        order = orders.find((o) => o.id === orderId);
      }

      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      const shippingDetails = order.shipping_details || order.shippingDetails || {};
      const srMeta = shippingDetails.shiprocket || {};
      const items = order.items || [];
      const amount = order.amount;
      const email = order.email;
      const existingSrOrderId = order.shiprocket_order_id || order.shiprocketOrderId || srMeta.shiprocketOrderId || null;
      const existingShipmentId = order.shiprocket_shipment_id || order.shiprocketShipmentId || srMeta.shiprocketShipmentId || null;

      console.log(`[Admin] Retrying Shiprocket fulfillment for order ${orderId}...`);

      let shiprocketResult: any = null;

      // If order already exists in Shiprocket, sync the latest AWB, Courier, ETD & Status (assigned manually via "Ship Now" in Shiprocket dashboard)
      if (existingSrOrderId || existingShipmentId) {
        const syncCheck = await ShiprocketService.syncOrderStatus({
          shiprocketOrderId: existingSrOrderId,
          shiprocketShipmentId: existingShipmentId,
          awbCode: order.awb_code || order.awbCode || srMeta.awbCode || null,
          status: order.status,
          courierName: order.courier_name || order.courierName || srMeta.courierName || null,
          trackingUrl: order.tracking_url || order.trackingUrl || srMeta.trackingUrl || null,
          etd: order.etd || srMeta.etd || null,
        });

        const awbCode = syncCheck.awbCode;
        const courierName = syncCheck.courierName;
        const targetShipmentId = syncCheck.shiprocketShipmentId || existingShipmentId;
        const pickupStatus = order.pickup_status || srMeta.pickupStatus || null;
        const pickupScheduledDate = order.pickup_scheduled_date || srMeta.pickupScheduledDate || null;
        const trackingUrl = ShiprocketService.cleanTrackUrl(syncCheck.trackingUrl, awbCode);
        const status = syncCheck.status || (awbCode ? "Ready to Ship" : "Processing");

        shiprocketResult = {
          success: true,
          status,
          shiprocketOrderId: syncCheck.shiprocketOrderId || existingSrOrderId,
          shiprocketShipmentId: targetShipmentId,
          awbCode,
          courierName,
          pickupStatus,
          pickupScheduledDate,
          trackingUrl,
          etd: syncCheck.etd,
        };
      } else {
        shiprocketResult = await ShiprocketService.fulfillOrder({
          orderId,
          amount,
          email,
          shippingDetails,
          items,
        });
      }

      if (!shiprocketResult.success) {
        return res.status(400).json({
          error: "Shiprocket fulfillment retry failed",
          details: shiprocketResult,
        });
      }

      const newStatus = shiprocketResult.status || (shiprocketResult.awbCode ? "Ready to Ship" : "Processing");
      const updatedShippingDetails = {
        ...shippingDetails,
        shiprocket: {
          ...(shippingDetails.shiprocket || {}),
          status: newStatus,
          shiprocketOrderId: shiprocketResult.shiprocketOrderId,
          shiprocketShipmentId: shiprocketResult.shiprocketShipmentId,
          awbCode: shiprocketResult.awbCode,
          courierName: shiprocketResult.courierName,
          pickupStatus: shiprocketResult.pickupStatus,
          pickupScheduledDate: shiprocketResult.pickupScheduledDate,
          trackingUrl: shiprocketResult.trackingUrl,
          etd: shiprocketResult.etd || null,
          updatedAt: new Date().toISOString(),
        },
      };

      // Update Supabase
      try {
        const { error: updErr } = await supabase
          .from("orders")
          .update({
            shiprocket_order_id: shiprocketResult.shiprocketOrderId,
            shiprocket_shipment_id: shiprocketResult.shiprocketShipmentId,
            awb_code: shiprocketResult.awbCode,
            courier_name: shiprocketResult.courierName,
            pickup_status: shiprocketResult.pickupStatus,
            pickup_scheduled_date: shiprocketResult.pickupScheduledDate,
            tracking_url: shiprocketResult.trackingUrl,
            shipping_details: updatedShippingDetails,
            status: newStatus,
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId);

        if (updErr) {
          await supabase
            .from("orders")
            .update({
              status: newStatus,
              shipping_details: updatedShippingDetails,
            })
            .eq("id", orderId);
        }
      } catch (dbErr) {
        console.warn("[Supabase] Update failed on retry:", dbErr);
      }

      // Update memory & disk
      const memOrder = orders.find((o) => o.id === orderId);
      if (memOrder) {
        memOrder.status = newStatus;
        memOrder.shiprocketOrderId = shiprocketResult.shiprocketOrderId;
        memOrder.shiprocketShipmentId = shiprocketResult.shiprocketShipmentId;
        memOrder.awbCode = shiprocketResult.awbCode;
        memOrder.courierName = shiprocketResult.courierName;
        memOrder.trackingUrl = shiprocketResult.trackingUrl;
        memOrder.shippingDetails = updatedShippingDetails;
        saveOrdersLocal();
      }

      res.json({ success: true, shiprocket: shiprocketResult });
    } catch (error: any) {
      console.error("[Admin Retry Error]:", error);
      res.status(500).json({ error: error.message || "Failed to retry Shiprocket fulfillment" });
    }
  });

  // Payment, Logistics & WhatsApp Configuration Status Check (safe boolean flags only)
  app.get("/api/config-status", (_req, res) => {
    res.json({
      razorpay: {
        keyIdConfigured: Boolean(process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID),
        secretConfigured: Boolean(process.env.RAZORPAY_KEY_SECRET),
        clientFallbackActive: true,
      },
      cashfree: {
        appIdConfigured: Boolean(process.env.CASHFREE_APP_ID),
        secretConfigured: Boolean(process.env.CASHFREE_SECRET_KEY),
        env: process.env.CASHFREE_ENV || "AUTO",
      },
      shiprocket: {
        emailConfigured: Boolean(process.env.SHIPROCKET_EMAIL),
        passwordConfigured: Boolean(process.env.SHIPROCKET_PASSWORD),
      },
      whatsapp: {
        tokenConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
        phoneNumberIdConfigured: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
        verifyTokenConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN),
        webhookPath: "/api/whatsapp/webhook",
      },
      coupons: {
        enabled: isCouponsEnabled(),
        serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        prepaidDiscountPercent: PREPAID_DISCOUNT_PERCENT,
        razorpayWebhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      },
    });
  });

  // Public feature-flag check for Cart & Checkout UI
  app.get("/api/coupons/config", (_req, res) => {
    res.json({
      enabled: isCouponsEnabled(),
      prepaidDiscountPercent: PREPAID_DISCOUNT_PERCENT,
    });
  });

  // Customer read-only coupon validation & authoritative server pricing preview
  app.post("/api/coupons/validate", async (req, res) => {
    try {
      if (!isCouponsEnabled()) {
        return res.json({
          enabled: false,
          valid: false,
          message: "Coupons are currently disabled.",
        });
      }

      const rl = checkCouponValidateRateLimit(req);
      if (!rl.allowed) {
        return res.status(429).json({
          valid: false,
          reason: "rate_limited",
          message: "Too many coupon attempts. Please wait a minute and try again.",
        });
      }

      const { code, items, paymentMethod = "prepaid", phone, email } = req.body || {};

      // Enforce single coupon string only (never allow arrays / stacking)
      if (Array.isArray(code)) {
        return res.status(400).json({
          valid: false,
          reason: "multiple_coupons_not_allowed",
          message: "Only one coupon code can be applied per order.",
        });
      }

      // Extract authenticated user ID if Bearer token provided
      let verifiedUserId: string | null = null;
      const authHeader = String(req.headers.authorization || "");
      const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (bearerToken) {
        try {
          const { data: authData } = await supabase.auth.getUser(bearerToken);
          if (authData?.user?.id) verifiedUserId = authData.user.id;
        } catch {}
      }

      const methodNormalized = String(paymentMethod).toLowerCase() === "cod" ? "cod" : "prepaid";
      // Shipping and COD fees are strictly server-controlled (never trust client-supplied fee values)
      const result = await validateCouponAndPreviewPricing({
        code: typeof code === "string" ? code : null,
        items: Array.isArray(items) ? items : [],
        paymentMethod: methodNormalized,
        phone: typeof phone === "string" ? phone : null,
        email: typeof email === "string" ? email : null,
        userId: verifiedUserId,
        shippingPaise: 0,
        codFeePaise: 0,
      });

      return res.status(result.status).json({
        enabled: true,
        ...result.body,
      });
    } catch (err: any) {
      console.error("[Coupons Validate Error]:", err);
      return res.status(500).json({ valid: false, message: "Failed to validate coupon." });
    }
  });

  // Admin Coupon CRUD Endpoints (protected by verifyRequestUser + ADMIN_EMAILS)
  app.get("/api/admin/coupons", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const filter = typeof req.query.filter === "string" ? req.query.filter : "all";
    const result = await listAdminCouponsWithStats(filter);
    return res.status(result.status).json(result.body);
  });

  app.post("/api/admin/coupons", async (req, res) => {
    const { isAdmin, authenticatedEmail } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await createAdminCoupon(req.body || {}, authenticatedEmail);
    return res.status(result.status).json(result.body);
  });

  app.patch("/api/admin/coupons/:id", async (req, res) => {
    const { isAdmin, authenticatedEmail } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await updateAdminCoupon(req.params.id, req.body || {}, authenticatedEmail);
    return res.status(result.status).json(result.body);
  });

  // Public Storefront Active Offer Popup & Nav Disclaimer Endpoint
  app.get("/api/offers/active", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const result = await getActiveStorefrontOffer({
        includeCouponCode: false,
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      console.error("[Offers Active Error]:", err);
      return res.status(500).json({ active: false, offer: null });
    }
  });

  // Public Offer Claim Endpoint: validates 10-digit Indian mobile number, records lead, and returns active coupon code immediately (no login required)
  app.post("/api/offers/claim", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const rawPhone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
      const normalized = normalizeIndianPhone(rawPhone);
      if (!normalized) {
        return res.status(400).json({
          success: false,
          error: "Please enter a valid 10-digit mobile number.",
        });
      }

      const activeResult = await getActiveStorefrontOffer({ includeCouponCode: true });
      const activeOffer = activeResult.body?.active ? activeResult.body?.offer : null;
      if (!activeOffer || !activeOffer.couponCode) {
        return res.status(404).json({
          success: false,
          error: "No active offer is currently available.",
        });
      }

      // Record phone number in Customer Phone Leads (deduped in memory + non-blocking Supabase insert)
      const leadId = `lead_offer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const formattedPhone = `+91 ${normalized.slice(0, 5)} ${normalized.slice(5)}`;
      const newLead = {
        id: leadId,
        phone: normalized,
        formattedPhone,
        brand: "Offer Popup",
        model: activeOffer.couponCode,
        productId: "offer-popup",
        productName: activeOffer.name || "Discount Popup Offer",
        consentGiven: true,
        consentText: "Claimed discount coupon via storefront offer popup",
        consentTimestamp: new Date().toISOString(),
        status: "New",
        createdAt: new Date().toISOString(),
      };

      const existingIdx = phoneLeads.findIndex((l) => l.phone === normalized);
      if (existingIdx >= 0) {
        phoneLeads[existingIdx] = { ...phoneLeads[existingIdx], ...newLead };
      } else {
        phoneLeads.unshift(newLead);
      }
      saveLeadsLocal();

      supabase
        .from("customer_leads")
        .insert([newLead])
        .then(() => {}, () => {});

      return res.status(200).json({
        success: true,
        code: activeOffer.couponCode,
        offerName: activeOffer.name,
      });
    } catch (err: any) {
      console.error("[Offers Claim Error]:", err);
      return res.status(500).json({
        success: false,
        error: "Could not unlock your coupon code right now. Please try again.",
      });
    }
  });

  // Admin Offer Templates CRUD Endpoints (protected by verifyRequestUser + ADMIN_EMAILS)
  app.get("/api/admin/offers", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await listAdminOfferTemplates();
    return res.status(result.status).json(result.body);
  });

  app.post("/api/admin/offers", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await createAdminOfferTemplate(req.body || {});
    return res.status(result.status).json(result.body);
  });

  app.patch("/api/admin/offers/:id", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await updateAdminOfferTemplate(req.params.id, req.body || {});
    return res.status(result.status).json(result.body);
  });

  app.delete("/api/admin/offers/:id", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await deleteAdminOfferTemplate(req.params.id);
    return res.status(result.status).json(result.body);
  });

  // Public Blog Endpoints
  app.get("/api/blogs", async (_req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const result = await listPublicBlogPosts();
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      console.error("[Blogs List Error]:", err);
      return res.status(500).json({ posts: [], error: "Failed to load blog posts." });
    }
  });

  app.get("/api/blogs/:slug", async (req, res) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const result = await getPublicBlogPostBySlug(req.params.slug);
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      console.error("[Blog Detail Error]:", err);
      return res.status(500).json({ post: null, relatedPosts: [], error: "Failed to load blog post." });
    }
  });

  // Admin Blog CRUD Endpoints (protected by verifyRequestUser + ADMIN_EMAILS)
  app.get("/api/admin/blogs", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await listAdminBlogPosts();
    return res.status(result.status).json(result.body);
  });

  app.post("/api/admin/blogs", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await createAdminBlogPost(req.body || {});
    return res.status(result.status).json(result.body);
  });

  app.patch("/api/admin/blogs/:id", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await updateAdminBlogPost(req.params.id, req.body || {});
    return res.status(result.status).json(result.body);
  });

  app.delete("/api/admin/blogs/:id", async (req, res) => {
    const { isAdmin } = await verifyRequestUser(req);
    if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

    const result = await deleteAdminBlogPost(req.params.id);
    return res.status(result.status).json(result.body);
  });

  // Admin pre-shipment order cancellation (releases coupon ONLY if order has NOT shipped / RTO'd)
  app.post("/api/admin/orders/:orderId/cancel", async (req, res) => {
    try {
      const { isAdmin } = await verifyRequestUser(req);
      if (!isAdmin) return res.status(403).json({ error: "Admin access required" });

      const { orderId } = req.params;
      const reason = String(req.body?.reason || "admin_cancelled_before_shipping").trim();

      let order: any = null;
      const db = getSupabaseServiceClient() || supabase;
      try {
        const { data } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
        order = data;
      } catch {}
      if (!order) {
        order = orders.find((o) => o.id === orderId);
      }
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      const currentStatus = String(order.status || "Processing");
      const isRto = currentStatus.toLowerCase().includes("rto");
      const hasShipped =
        ShiprocketService.getStatusRank(currentStatus, Boolean(order.awb_code || order.awbCode)) >= 4;

      await db
        .from("orders")
        .update({ status: "Cancelled", updated_at: new Date().toISOString() })
        .eq("id", orderId);

      const mem = orders.find((o) => o.id === orderId);
      if (mem) {
        mem.status = "Cancelled";
        saveOrdersLocal();
      }

      let couponReleased = false;
      if (isCouponsEnabled() && !isRto && !hasShipped) {
        couponReleased = await releaseCouponRedemption({ orderId, reason });
      }

      return res.json({
        success: true,
        orderId,
        status: "Cancelled",
        couponReleased,
        note: hasShipped || isRto ? "Order already shipped/RTO; coupon was NOT released." : undefined,
      });
    } catch (err: any) {
      console.error("[Admin Cancel Order Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to cancel order" });
    }
  });

  // Helper to look up orders for the automated WhatsApp chatbot
  async function lookupOrderForWhatsApp(query: { phone?: string; orderId?: string }) {
    const { phone, orderId } = query;
    if (orderId) {
      const cleanOrderId = orderId.trim();
      try {
        const { data } = await supabase.from("orders").select("*").eq("id", cleanOrderId).single();
        if (data) return data;
      } catch {}
      const mem = orders.find((o) => (o.id || "").toLowerCase() === cleanOrderId.toLowerCase());
      if (mem) return mem;
    }
    if (phone) {
      const cleanDigits = phone.replace(/\D/g, "");
      const last10 = cleanDigits.slice(-10);
      if (last10.length === 10) {
        try {
          const { data } = await supabase
            .from("orders")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(50);
          if (data && Array.isArray(data)) {
            const match = data.find((o: any) => {
              const shipPhone = (o.shipping_details?.phone || "").replace(/\D/g, "").slice(-10);
              return shipPhone && shipPhone === last10;
            });
            if (match) return match;
          }
        } catch {}
        const mem = orders.find((o) => {
          const shipPhone = (o.shippingDetails?.phone || "").replace(/\D/g, "").slice(-10);
          return shipPhone && shipPhone === last10;
        });
        if (mem) return mem;
      }
    }
    return null;
  }

  // --- Automated WhatsApp Chatbot Webhooks ---
  // Meta Webhook Verification (handles challenge handshake)
  app.get("/api/whatsapp/webhook", (req, res) => {
    const mode = req.query["hub.mode"] as string;
    const token = req.query["hub.verify_token"] as string;
    const challenge = req.query["hub.challenge"] as string;

    const verifiedChallenge = WhatsAppBotService.verifyWebhook(mode, token, challenge);
    if (verifiedChallenge) {
      console.log("[WhatsApp Bot] Webhook verified successfully by Meta.");
      return res.status(200).send(verifiedChallenge);
    }
    console.warn("[WhatsApp Bot] Webhook verification failed. Tokens did not match.");
    return res.status(403).send("Forbidden: Invalid verification token");
  });

  // Meta Webhook Incoming Message Receiver (instant automated response)
  app.post("/api/whatsapp/webhook", async (req, res) => {
    // 1. Immediately acknowledge event with 200 OK to prevent Meta delivery timeouts
    res.status(200).send("EVENT_RECEIVED");

    // 2. Process query and send automated response immediately
    try {
      await WhatsAppBotService.processWebhookPayload(req.body, lookupOrderForWhatsApp);
    } catch (err) {
      console.error("[WhatsApp Bot] Webhook processing exception:", err);
    }
  });

  // Interactive WhatsApp Bot Query Testing & Simulation Endpoint
  app.post("/api/whatsapp/simulate", async (req, res) => {
    try {
      const { message = "Hi", phone = "919619149139" } = req.body;
      const result = await WhatsAppBotService.generateBotReply(message, phone, lookupOrderForWhatsApp);
      res.json({
        success: true,
        query: message,
        senderPhone: phone,
        reply: result.replyText,
        intent: result.intent,
        quickReplies: result.quickReplies,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Simulation failed" });
    }
  });

  // Helper: Resolve authoritative server-side unit price (in INR) for a cart item
  function resolveServerCatalogItemPrice(item: any): number {
    const id = String(item?.id || "").trim().toLowerCase();
    const name = String(item?.name || "").trim().toLowerCase();
    const variant = String(item?.variant || "").trim().toLowerCase();
    const clientPrice = Number(item?.price) || 0;

    const isKnownSpecificCar = /(fronx|baleno|swift|dzire|ertiga|3xo|taisor|glanza)/i.test(
      `${id} ${name} ${variant}`
    );
    const isUniversal = id.includes("universal") || !isKnownSpecificCar;

    // 1. 5-in-1 Car Combo (FiveInOneCombo.tsx & FiveInOneCarCombo.tsx)
    if (id.startsWith("car-combo-5in1")) {
      return isUniversal ? 2634 : 3699;
    }
    if (id.startsWith("5-in-1-combo") || name.includes("5-in-1") || name.includes("5 in 1")) {
      return isUniversal ? 2634 : 2870;
    }

    // 2. Vehicle Specific / 3-in-1 toggle page (VehicleSpecific.tsx)
    if (id.startsWith("vehicle-specific")) {
      if (id.startsWith("vehicle-specific-3in1") || variant.includes("3-in-1 combo")) {
        return id.includes("-universal") ? 2300 : 2500;
      }
      if (id.includes("-universal")) {
        return 2499;
      }
      return 1916;
    }

    // 3. 3-in-1 Car Combo (CarCombo.tsx)
    if (id.startsWith("car-combo") || name.includes("3-in-1") || name.includes("3 in 1")) {
      return isUniversal ? 2300 : 2500;
    }

    // 4. 2-in-1 Home & Office Combo (HomeOfficeCombo.tsx)
    if (
      id.startsWith("home-office-combo") ||
      name.includes("home and office") ||
      name.includes("home & office")
    ) {
      return isUniversal ? 2335 : 2571;
    }

    // 5. Individual Stand / Add-on Modules (CartPage.tsx & Deal Bundle)
    if (
      id === "table-base" ||
      id === "wall-base" ||
      id === "rear-base" ||
      id === "vent-base" ||
      id === "tray-base"
    ) {
      return clientPrice === 149 ? 149 : 299;
    }

    // 6. Direct car dock IDs from CarFinderChatbot / DesignedToDriveSection
    if (isKnownSpecificCar) {
      if (clientPrice === 2098) return 2098;
      return 1916;
    }

    return clientPrice > 0 ? clientPrice : 0;
  }

  // Helper: Recompute authoritative cart total on the server
  function computeServerCartTotal(rawItems: any[]): { total: number; sanitizedItems: any[] } {
    // When the 10% prepaid discount or coupons go live, computeServerCartTotal() must apply them too, or orders will go to payment_review.
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return { total: 0, sanitizedItems: [] };
    }

    let total = 0;
    const sanitizedItems = rawItems
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
        const unitPrice = resolveServerCatalogItemPrice(item);
        total += unitPrice * quantity;
        return {
          ...item,
          price: unitPrice,
          quantity,
        };
      });

    return { total: Math.round(total), sanitizedItems };
  }

  // Temporary in-memory shipping details keyed by gateway_order_id so webhooks can fulfill orders even if the browser closes
  const pendingShippingByGatewayOrder = new Map<
    string,
    { shippingDetails: any; addressDetails: any; email: string; createdAt: number }
  >();

  function rememberPendingShipping(
    gatewayOrderId: string,
    payload: { shippingDetails?: any; addressDetails?: any; email?: string }
  ) {
    if (!gatewayOrderId) return;
    pendingShippingByGatewayOrder.set(gatewayOrderId, {
      shippingDetails: payload.shippingDetails || null,
      addressDetails: payload.addressDetails || null,
      email: payload.email || "",
      createdAt: Date.now(),
    });
    // Prune entries older than 6 hours
    if (pendingShippingByGatewayOrder.size > 2000) {
      const cutoff = Date.now() - 6 * 60 * 60 * 1000;
      for (const [k, v] of pendingShippingByGatewayOrder.entries()) {
        if (v.createdAt < cutoff) pendingShippingByGatewayOrder.delete(k);
      }
    }
  }

  // Helper: Resolve authenticated Supabase user ID from Authorization Bearer token (optional)
  async function resolveOptionalUserId(req: express.Request): Promise<string | null> {
    const authHeader = String(req.headers.authorization || "");
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!bearerToken) return null;
    try {
      const { data } = await supabase.auth.getUser(bearerToken);
      return data?.user?.id || null;
    } catch {
      return null;
    }
  }

  // Razorpay API Routes
  app.post("/api/create-razorpay-order", async (req, res) => {
    let reservedQuoteId: string | null = null;
    try {
      const {
        amount,
        items,
        couponCode,
        customerPhone,
        customerEmail,
        shippingDetails,
        addressDetails,
      } = req.body || {};

      if (Array.isArray(couponCode)) {
        return res.status(400).json({ error: "Only one coupon code can be applied per order." });
      }

      const key_id = (
        process.env.RAZORPAY_KEY_ID ||
        process.env.VITE_RAZORPAY_KEY_ID ||
        "rzp_live_Se717N240N1cN0"
      ).trim();
      const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

      if (!key_id || !key_secret) {
        return res.status(500).json({
          error: "Razorpay server secret not configured, using client checkout.",
        });
      }

      let amountPaise = 0;
      let quoteSummary: any = null;

      if (isCouponsEnabled()) {
        const userId = await resolveOptionalUserId(req);
        const quoteRes = await createFrozenQuote({
          items: Array.isArray(items) ? items : [],
          couponCode: typeof couponCode === "string" ? couponCode : null,
          gateway: "Razorpay",
          paymentMethod: "prepaid",
          phoneRaw: customerPhone || shippingDetails?.phone || addressDetails?.phone || null,
          emailRaw: customerEmail || shippingDetails?.email || addressDetails?.email || null,
          userId,
          shippingDetails: shippingDetails || addressDetails || null,
        });

        if (quoteRes.ok === false) {
          const fail = quoteRes as Extract<typeof quoteRes, { ok: false }>;
          return res.status(fail.status).json({ error: fail.message, reason: fail.reason });
        }

        reservedQuoteId = quoteRes.quoteId;
        amountPaise = quoteRes.pricing.finalAmountPaise;
        quoteSummary = {
          quote_id: quoteRes.quoteId,
          coupon_code: quoteRes.couponCode,
          subtotal_paise: quoteRes.pricing.subtotalPaise,
          coupon_discount_paise: quoteRes.pricing.couponDiscountPaise,
          prepaid_discount_paise: quoteRes.pricing.prepaidDiscountPaise,
          final_amount_paise: quoteRes.pricing.finalAmountPaise,
        };
      } else {
        const { total: computedTotal } = computeServerCartTotal(items);
        const effectiveInrAmount = computedTotal > 0 ? computedTotal : Number(amount) || 0;
        if (effectiveInrAmount <= 0) {
          return res.status(400).json({ error: "Invalid order amount" });
        }
        amountPaise = Math.round(effectiveInrAmount * 100);
      }

      const instance = new Razorpay({
        key_id,
        key_secret,
      });

      const options: any = {
        amount: amountPaise, // exact integer paise
        currency: "INR",
        receipt: `receipt_order_${Date.now()}`,
        payment_capture: 1,
        notes: {
          quote_id: reservedQuoteId || "",
          coupon_code: quoteSummary?.coupon_code || "",
          customer_name: String(shippingDetails?.name || addressDetails?.fullName || "").slice(0, 120),
          customer_phone: String(customerPhone || shippingDetails?.phone || "").slice(0, 32),
          customer_email: String(customerEmail || shippingDetails?.email || "").slice(0, 120),
          shipping_address: String(shippingDetails?.addressLine || addressDetails?.street || "").slice(0, 200),
          shipping_city: String(shippingDetails?.city || addressDetails?.city || "").slice(0, 60),
          shipping_state: String(shippingDetails?.state || addressDetails?.state || "").slice(0, 60),
          shipping_pincode: String(shippingDetails?.pincode || addressDetails?.pincode || "").slice(0, 16),
        },
      };

      let order: any;
      try {
        order = await instance.orders.create(options);
      } catch (rzpCreateErr: any) {
        // Immediately release reservation if gateway order creation fails
        if (reservedQuoteId) {
          await releaseCouponRedemption({
            quoteId: reservedQuoteId,
            reason: "razorpay_order_creation_failed",
          });
        }
        throw rzpCreateErr;
      }

      if (reservedQuoteId) {
        const linked = await linkGatewayOrderToQuote(reservedQuoteId, order.id);
        if (!linked) {
          await releaseCouponRedemption({
            quoteId: reservedQuoteId,
            reason: "quote_gateway_link_failed",
          });
          return res.status(500).json({ error: "Could not link checkout quote to Razorpay order." });
        }
      }

      rememberPendingShipping(order.id, {
        shippingDetails,
        addressDetails,
        email: customerEmail || shippingDetails?.email || "",
      });

      res.json({
        id: order.id,
        currency: order.currency,
        amount: order.amount,
        key_id,
        ...(quoteSummary || {}),
      });
    } catch (error: any) {
      console.error("Razorpay Error:", error);
      res.status(500).json({ error: error.message || "Failed to create order" });
    }
  });

  // Cashfree API Routes (with automatic Production/Sandbox detection & exact rupee <-> paise conversion)
  app.post("/api/create-cashfree-order", async (req, res) => {
    let reservedQuoteId: string | null = null;
    try {
      const {
        amount,
        items,
        couponCode,
        customerName,
        customerEmail,
        customerPhone,
        shippingDetails,
        addressDetails,
      } = req.body || {};

      if (Array.isArray(couponCode)) {
        return res.status(400).json({ error: "Only one coupon code can be applied per order." });
      }

      const appId = (process.env.CASHFREE_APP_ID || "").trim();
      const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
      const rawEnv = (process.env.CASHFREE_ENV || "").trim().toUpperCase();

      if (!appId || !secretKey) {
        return res.status(500).json({
          error: "Cashfree credentials are not configured. Please add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in .env.",
        });
      }

      let finalAmountPaise = 0;
      let quoteSummary: any = null;

      if (isCouponsEnabled()) {
        const userId = await resolveOptionalUserId(req);
        const quoteRes = await createFrozenQuote({
          items: Array.isArray(items) ? items : [],
          couponCode: typeof couponCode === "string" ? couponCode : null,
          gateway: "Cashfree",
          paymentMethod: "prepaid",
          phoneRaw: customerPhone || shippingDetails?.phone || addressDetails?.phone || null,
          emailRaw: customerEmail || shippingDetails?.email || addressDetails?.email || null,
          userId,
          shippingDetails: shippingDetails || addressDetails || null,
        });

        if (quoteRes.ok === false) {
          const fail = quoteRes as Extract<typeof quoteRes, { ok: false }>;
          return res.status(fail.status).json({ error: fail.message, reason: fail.reason });
        }

        reservedQuoteId = quoteRes.quoteId;
        finalAmountPaise = quoteRes.pricing.finalAmountPaise;
        quoteSummary = {
          quote_id: quoteRes.quoteId,
          coupon_code: quoteRes.couponCode,
          subtotal_paise: quoteRes.pricing.subtotalPaise,
          coupon_discount_paise: quoteRes.pricing.couponDiscountPaise,
          prepaid_discount_paise: quoteRes.pricing.prepaidDiscountPaise,
          final_amount_paise: quoteRes.pricing.finalAmountPaise,
        };
      } else {
        const { total: computedTotal } = computeServerCartTotal(items);
        const effectiveInrAmount = computedTotal > 0 ? computedTotal : Number(amount) || 0;
        if (effectiveInrAmount <= 0) {
          return res.status(400).json({ error: "Invalid order amount" });
        }
        finalAmountPaise = Math.round(effectiveInrAmount * 100);
      }

      let phone = (customerPhone || shippingDetails?.phone || "9999999999").replace(/\D/g, "");
      if (phone.length < 10) phone = "9999999999";
      if (phone.length > 10) phone = phone.slice(-10);

      const cfOrderId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      // Explicit Cashfree boundary: convert integer paise to 2-decimal rupees
      const cashfreeOrderAmountRupees = paiseToRupees(finalAmountPaise);
      const payload = {
        order_id: cfOrderId,
        order_amount: cashfreeOrderAmountRupees,
        order_currency: "INR",
        customer_details: {
          customer_id: `cust_${Date.now()}`,
          customer_name: customerName || shippingDetails?.name || "Customer",
          customer_email: customerEmail || shippingDetails?.email || "customer@example.com",
          customer_phone: phone,
        },
      };

      const headers = {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2023-08-01",
      };

      const looksLikeSandbox =
        rawEnv === "TEST" ||
        rawEnv === "SANDBOX" ||
        appId.startsWith("TEST") ||
        secretKey.includes("_test_");

      let isProduction = rawEnv === "PRODUCTION" || rawEnv === "PROD" ? true : !looksLikeSandbox;
      let baseUrl = isProduction
        ? "https://api.cashfree.com/pg/orders"
        : "https://sandbox.cashfree.com/pg/orders";

      let response: Response;
      let data: any;
      try {
        response = await fetch(baseUrl, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        if (response.status === 401) {
          isProduction = !isProduction;
          baseUrl = isProduction
            ? "https://api.cashfree.com/pg/orders"
            : "https://sandbox.cashfree.com/pg/orders";
          response = await fetch(baseUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          });
        }

        data = await response.json();
      } catch (cfNetErr: any) {
        if (reservedQuoteId) {
          await releaseCouponRedemption({
            quoteId: reservedQuoteId,
            reason: "cashfree_network_error",
          });
        }
        throw cfNetErr;
      }

      if (!response.ok) {
        if (reservedQuoteId) {
          await releaseCouponRedemption({
            quoteId: reservedQuoteId,
            reason: "cashfree_order_creation_failed",
          });
        }
        console.error("Cashfree Order Creation Failed:", data);
        return res.status(response.status).json({
          error: data.message || "Failed to create Cashfree order",
        });
      }

      if (reservedQuoteId) {
        const linked = await linkGatewayOrderToQuote(reservedQuoteId, data.order_id || cfOrderId);
        if (!linked) {
          await releaseCouponRedemption({
            quoteId: reservedQuoteId,
            reason: "quote_gateway_link_failed",
          });
          return res.status(500).json({ error: "Could not link checkout quote to Cashfree order." });
        }
      }

      rememberPendingShipping(data.order_id || cfOrderId, {
        shippingDetails,
        addressDetails,
        email: customerEmail || shippingDetails?.email || "",
      });

      res.json({
        payment_session_id: data.payment_session_id,
        order_id: data.order_id,
        environment: isProduction ? "production" : "sandbox",
        ...(quoteSummary || {}),
      });
    } catch (error: any) {
      console.error("Cashfree Error:", error);
      res.status(500).json({ error: error.message || "Failed to create Cashfree order" });
    }
  });

  // COD Order Creation Route (behind COUPONS_ENABLED; max 2 open COD orders per phone)
  app.post("/api/create-cod-order", async (req, res) => {
    try {
      if (!isCouponsEnabled()) {
        return res.status(400).json({ error: "COD checkout is currently disabled." });
      }

      const {
        items = [],
        couponCode = null,
        shippingDetails,
        addressDetails,
        email,
      } = req.body || {};

      if (Array.isArray(couponCode)) {
        return res.status(400).json({ error: "Only one coupon code can be applied per order." });
      }

      const rawPhone = String(shippingDetails?.phone || addressDetails?.phone || "").trim();
      const phoneNorm = normalizePhoneForMatching(rawPhone);
      if (!phoneNorm) {
        return res.status(400).json({ error: "A valid 10-digit Indian phone number is required for COD orders." });
      }

      const rawName = String(shippingDetails?.name || addressDetails?.fullName || "").trim();
      const rawAddress = String(shippingDetails?.addressLine || addressDetails?.street || "").trim();
      const rawPincode = String(shippingDetails?.pincode || addressDetails?.pincode || "").replace(/\D/g, "");
      if (!rawName || !rawAddress || rawPincode.length !== 6) {
        return res.status(400).json({
          error: "Complete shipping name, address, and a valid 6-digit pincode are required for COD orders.",
        });
      }

      const rawEmail = String(email || shippingDetails?.email || addressDetails?.email || "").trim();
      const userId = await resolveOptionalUserId(req);

      // Enforce max 2 open (not yet Delivered / Cancelled / RTO) COD orders per phone
      const closedStatuses = new Set(["delivered", "cancelled", "rto delivered", "rto initiated", "rto in transit", "rto acknowledged"]);
      const db = getSupabaseServiceClient() || supabase;
      let openCodCount = 0;
      try {
        const { data: recentOrders } = await db
          .from("orders")
          .select("id, status, payment_method, payment_gateway, shipping_details")
          .order("created_at", { ascending: false })
          .limit(300);

        if (Array.isArray(recentOrders)) {
          for (const row of recentOrders) {
            const isCod =
              String(row.payment_method || "").toLowerCase() === "cod" ||
              String(row.payment_gateway || "").toUpperCase() === "COD";
            if (!isCod) continue;
            const rowPhone = normalizePhoneForMatching(row.shipping_details?.phone || "");
            if (rowPhone !== phoneNorm) continue;
            const st = String(row.status || "Processing").trim().toLowerCase();
            if (!closedStatuses.has(st) && !st.includes("cancel") && !st.includes("rto") && st !== "delivered") {
              openCodCount += 1;
            }
          }
        }
      } catch (codLookupErr) {
        console.warn("[COD] Could not query open COD orders from Supabase:", codLookupErr);
      }

      if (openCodCount >= 2) {
        return res.status(400).json({
          error: "You already have 2 active Cash on Delivery orders in progress. Please wait for delivery or pay online.",
        });
      }

      // Create frozen COD quote (no 2% prepaid discount; validates allow_cod & per-customer limits)
      const quoteRes = await createFrozenQuote({
        items: Array.isArray(items) ? items : [],
        couponCode: typeof couponCode === "string" ? couponCode : null,
        gateway: "COD",
        paymentMethod: "cod",
        phoneRaw: rawPhone,
        emailRaw: rawEmail || null,
        userId,
        shippingDetails: shippingDetails || addressDetails || null,
      });

      if (quoteRes.ok === false) {
        const fail = quoteRes as Extract<typeof quoteRes, { ok: false }>;
        return res.status(fail.status).json({ error: fail.message, reason: fail.reason });
      }

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const finalAmountInr = paiseToRupees(quoteRes.pricing.finalAmountPaise);
      const subtotalInr = paiseToRupees(quoteRes.pricing.subtotalPaise);
      const couponDiscountInr = paiseToRupees(quoteRes.pricing.couponDiscountPaise);
      const itemsToSave = quoteRes.pricing.sanitizedItems;

      // Trigger Shiprocket COD fulfillment (raw phone & raw email for shipping)
      let shiprocketData: any = null;
      try {
        shiprocketData = await ShiprocketService.fulfillOrder({
          orderId,
          amount: finalAmountInr,
          email: rawEmail,
          paymentMethod: "COD",
          shippingDetails,
          items: itemsToSave,
          totalDiscount: couponDiscountInr,
          lineDiscounts: quoteRes.pricing.lineDiscounts,
        } as any);
      } catch (srErr) {
        console.error("[COD] Shiprocket fulfillment error (non-fatal):", srErr);
      }

      const awbCode = ShiprocketService.cleanAwb(shiprocketData?.awbCode);
      const courierName = ShiprocketService.cleanCourierName(shiprocketData?.courierName);
      const shiprocketOrderId = shiprocketData?.shiprocketOrderId || null;
      const shiprocketShipmentId = shiprocketData?.shiprocketShipmentId || null;
      const pickupStatus = shiprocketData?.pickupStatus || null;
      const pickupScheduledDate = shiprocketData?.pickupScheduledDate || null;
      const trackingUrl = ShiprocketService.cleanTrackUrl(shiprocketData?.trackingUrl, awbCode);
      const initialOrderStatus = shiprocketData?.status || (awbCode ? "Ready to Ship" : "Processing");

      const enrichedShippingDetails = {
        ...(shippingDetails || {}),
        shiprocket: {
          status: initialOrderStatus,
          shiprocketOrderId,
          shiprocketShipmentId,
          awbCode,
          courierName,
          pickupStatus,
          pickupScheduledDate,
          trackingUrl,
          updatedAt: new Date().toISOString(),
        },
      };

      const dbOrderRecord = {
        id: orderId,
        payment_id: null,
        payment_gateway: "COD",
        payment_method: "cod",
        amount: finalAmountInr,
        subtotal_amount: subtotalInr,
        coupon_code: quoteRes.couponCode,
        coupon_discount: couponDiscountInr,
        prepaid_discount: 0,
        quote_id: quoteRes.quoteId,
        line_discounts: quoteRes.pricing.lineDiscounts,
        email: rawEmail,
        shipping_details: enrichedShippingDetails,
        items: itemsToSave,
        status: initialOrderStatus,
        shiprocket_order_id: shiprocketOrderId,
        shiprocket_shipment_id: shiprocketShipmentId,
        awb_code: awbCode,
        courier_name: courierName,
        pickup_status: pickupStatus,
        pickup_scheduled_date: pickupScheduledDate,
        tracking_url: trackingUrl,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error: dbError } = await db.from("orders").insert([dbOrderRecord]);
      if (dbError) {
        console.warn("[COD] Full insert warning, retrying with core schema:", dbError.message);
        await db.from("orders").insert([
          {
            id: orderId,
            payment_id: null,
            payment_gateway: "COD",
            amount: finalAmountInr,
            email: rawEmail,
            shipping_details: enrichedShippingDetails,
            items: itemsToSave,
            status: initialOrderStatus,
            created_at: new Date().toISOString(),
          },
        ]);
      }

      // Finalize coupon redemption immediately on COD order placement
      await finalizeCouponForQuote({
        quoteId: quoteRes.quoteId,
        orderId,
        paymentId: null,
      });

      const newOrder = {
        id: orderId,
        paymentId: null,
        paymentGateway: "COD",
        paymentMethod: "cod",
        amount: finalAmountInr,
        total: finalAmountInr,
        subtotalAmount: subtotalInr,
        couponCode: quoteRes.couponCode,
        couponDiscount: couponDiscountInr,
        prepaidDiscount: 0,
        quoteId: quoteRes.quoteId,
        lineDiscounts: quoteRes.pricing.lineDiscounts,
        email: rawEmail,
        shippingDetails: enrichedShippingDetails,
        items: itemsToSave,
        date: new Date().toISOString(),
        status: initialOrderStatus,
        shiprocketOrderId,
        shiprocketShipmentId,
        awbCode,
        courierName,
        pickupStatus,
        pickupScheduledDate,
        trackingUrl,
      };
      orders.unshift(newOrder);
      saveOrdersLocal();

      return res.json({
        success: true,
        order: newOrder,
        shiprocket: shiprocketData,
      });
    } catch (err: any) {
      console.error("[COD Order Error]:", err);
      return res.status(500).json({ error: err.message || "Failed to place COD order." });
    }
  });

  // Helper: SHA-256 hex digest for Meta Conversions API user_data fields
  function sha256Hex(value: string): string {
    return crypto.createHash("sha256").update(value, "utf8").digest("hex");
  }

  // Helper: Parse cookie header into key-value pairs for _fbp and _fbc extraction
  function parseRequestCookies(cookieHeader?: string): Record<string, string> {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx > 0) {
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key && val) {
          try {
            out[key] = decodeURIComponent(val);
          } catch {
            out[key] = val;
          }
        }
      }
    }
    return out;
  }

  // Helper: Check if request originated from live hosts (qicdock.store / www.qicdock.store) or server META_TEST_EVENT_CODE
  function isMetaCapiAllowedForRequest(req: express.Request, hasTestEventCode: boolean): boolean {
    if (hasTestEventCode) {
      return true;
    }
    const candidates = [
      String(req.headers["x-forwarded-host"] || ""),
      String(req.headers.host || ""),
      String(req.headers.origin || ""),
      String(req.headers.referer || ""),
    ];
    for (const raw of candidates) {
      if (!raw) continue;
      try {
        const host = raw.includes("://") ? new URL(raw).hostname.toLowerCase() : raw.split(":")[0].toLowerCase().trim();
        if (host === "qicdock.store" || host === "www.qicdock.store") {
          return true;
        }
      } catch {
        // Ignore malformed URL headers
      }
    }
    return false;
  }

  // Helper: Fire-and-forget Meta Conversions API Purchase event (5-second timeout, never blocks checkout)
  async function sendMetaCapiPurchaseEvent(params: {
    req: express.Request;
    orderId: string;
    serverVerifiedValueInr: number;
    email?: string;
    shippingDetails?: any;
    addressDetails?: any;
    items?: any[];
  }): Promise<void> {
    const pixelId = (process.env.META_PIXEL_ID || "1429918735959506").trim();
    const capiToken = (process.env.META_CAPI_TOKEN || "").trim();
    const testEventCode = (process.env.META_TEST_EVENT_CODE || "").trim();

    if (!capiToken) {
      console.log("[Meta CAPI] Skipping server Purchase event: META_CAPI_TOKEN is not set.");
      return;
    }

    if (!isMetaCapiAllowedForRequest(params.req, Boolean(testEventCode))) {
      console.log("[Meta CAPI] Skipping server Purchase event: non-live host without META_TEST_EVENT_CODE.");
      return;
    }

    const {
      req,
      orderId,
      serverVerifiedValueInr,
      email,
      shippingDetails = {},
      addressDetails = {},
      items = [],
    } = params;
    const value = Number(serverVerifiedValueInr) || 0;
    if (!orderId || value <= 0) return;

    // Normalize user_data identically to browser buildMetaAdvancedMatching, then SHA-256 hex as single-item arrays
    const userData: Record<string, any> = {};

    // em: lowercase trimmed email
    const rawEmail = String(
      shippingDetails?.email || email || addressDetails?.email || ""
    )
      .trim()
      .toLowerCase();
    if (rawEmail && rawEmail !== "n/a" && rawEmail.includes("@")) {
      userData.em = [sha256Hex(rawEmail)];
    }

    // ph: digits only, with 91 prefix for 10-digit Indian numbers
    const rawPhone = String(shippingDetails?.phone || addressDetails?.phone || "").replace(/\D/g, "");
    const cleanedPhone = rawPhone.replace(/^0+/, "");
    if (cleanedPhone) {
      const normalizedPhone =
        cleanedPhone.length === 10
          ? `91${cleanedPhone}`
          : cleanedPhone.length > 10
          ? cleanedPhone
          : "";
      if (normalizedPhone) {
        userData.ph = [sha256Hex(normalizedPhone)];
      }
    }

    // fn, ln: lowercase letters only
    const rawName = String(shippingDetails?.name || addressDetails?.fullName || "")
      .trim()
      .toLowerCase();
    if (rawName) {
      const parts = rawName.split(/\s+/).filter(Boolean);
      if (parts.length > 0) {
        const fn = parts[0].replace(/[^a-z]/g, "");
        if (fn) userData.fn = [sha256Hex(fn)];
      }
      if (parts.length > 1) {
        const ln = parts.slice(1).join("").replace(/[^a-z]/g, "");
        if (ln) userData.ln = [sha256Hex(ln)];
      }
    }

    // ct: lowercase, no spaces
    const rawCity = String(shippingDetails?.city || addressDetails?.city || "")
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    if (rawCity) {
      userData.ct = [sha256Hex(rawCity)];
    }

    // st: lowercase, no spaces
    const rawState = String(shippingDetails?.state || addressDetails?.state || "")
      .toLowerCase()
      .replace(/[^a-z]/g, "");
    if (rawState) {
      userData.st = [sha256Hex(rawState)];
    }

    // zp: pincode trimmed, no spaces
    const rawZip = String(shippingDetails?.pincode || addressDetails?.pincode || "")
      .trim()
      .replace(/\s+/g, "");
    if (rawZip) {
      userData.zp = [sha256Hex(rawZip)];
    }

    // country: 'in'
    userData.country = [sha256Hex("in")];

    // external_id: orderId
    userData.external_id = [sha256Hex(orderId)];

    // Unhashed network & cookie parameters from customer request
    const forwardedFor = String(req.headers["x-forwarded-for"] || "");
    const firstIp = forwardedFor
      .split(",")
      .map((s) => s.trim())
      .find(Boolean);
    const clientIp = firstIp || req.socket?.remoteAddress || "";
    if (clientIp) {
      userData.client_ip_address = clientIp;
    }

    const userAgent = String(req.headers["user-agent"] || "").trim();
    if (userAgent) {
      userData.client_user_agent = userAgent;
    }

    const cookies = parseRequestCookies(req.headers.cookie);
    if (cookies._fbp) {
      userData.fbp = cookies._fbp;
    }
    if (cookies._fbc) {
      userData.fbc = cookies._fbc;
    }

    const safeItems = Array.isArray(items) ? items : [];
    const contentIds = safeItems.map((item: any) => String(item?.id || ""));
    const contents = safeItems.map((item: any) => ({
      id: String(item?.id || ""),
      quantity: Number(item?.quantity) || 1,
      item_price: Number(item?.price) || 0,
    }));
    const numItems = safeItems.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 1), 0);

    const payload: Record<string, any> = {
      data: [
        {
          event_name: "Purchase",
          event_time: Math.floor(Date.now() / 1000),
          event_id: `purchase_${orderId}`,
          action_source: "website",
          event_source_url: `https://qicdock.store/thank-you?orderId=${encodeURIComponent(orderId)}`,
          user_data: userData,
          custom_data: {
            currency: "INR",
            value,
            order_id: orderId,
            content_type: "product",
            content_ids: contentIds,
            contents,
            num_items: numItems,
          },
        },
      ],
    };

    if (testEventCode) {
      payload.test_event_code = testEventCode;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const url = `https://graph.facebook.com/v23.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(capiToken)}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const respBody = await response.text().catch(() => "");
      if (!response.ok) {
        console.error(`[Meta CAPI] Error (${response.status}) for order ${orderId}:`, respBody);
      } else {
        console.log(`[Meta CAPI] Purchase event sent for order ${orderId} (event_id: purchase_${orderId}, value: ₹${value}):`, respBody);
      }
    } catch (err: any) {
      console.error(`[Meta CAPI] Request failed/timed out for order ${orderId}:`, err?.message || err);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Helper: Look up an existing order by gateway paymentId for idempotency (one payment ID = one order)
  async function findExistingOrderByPaymentId(targetPaymentId: string): Promise<any | null> {
    const cleanId = String(targetPaymentId || "").trim();
    if (!cleanId) return null;

    const memMatch = orders.find(
      (o) => o && (String(o.paymentId) === cleanId || String(o.payment_id) === cleanId)
    );
    if (memMatch) return memMatch;

    try {
      const db = getSupabaseServiceClient() || supabase;
      const { data } = await db
        .from("orders")
        .select("*")
        .eq("payment_id", cleanId)
        .limit(1);
      if (Array.isArray(data) && data.length > 0) {
        const row = data[0];
        return {
          id: row.id,
          paymentId: row.payment_id,
          paymentGateway: row.payment_gateway,
          paymentMethod: row.payment_method || (row.payment_gateway === "COD" ? "cod" : "prepaid"),
          amount: row.amount,
          total: row.amount,
          subtotalAmount: row.subtotal_amount ?? row.amount,
          couponCode: row.coupon_code || null,
          couponDiscount: row.coupon_discount || 0,
          prepaidDiscount: row.prepaid_discount || 0,
          quoteId: row.quote_id || null,
          lineDiscounts: row.line_discounts || [],
          email: row.email,
          shippingDetails: row.shipping_details,
          items: row.items || [],
          date: row.created_at,
          status: row.status,
          shiprocketOrderId: row.shiprocket_order_id || null,
          shiprocketShipmentId: row.shiprocket_shipment_id || null,
          awbCode: row.awb_code || null,
          courierName: row.courier_name || null,
          pickupStatus: row.pickup_status || null,
          pickupScheduledDate: row.pickup_scheduled_date || null,
          trackingUrl: row.tracking_url || null,
        };
      }
    } catch {
      // Ignore DB lookup errors and rely on memory fallback
    }
    return null;
  }

  // Shared, Idempotent Paid-Order Finalisation (used by /api/confirm-payment AND Razorpay/Cashfree webhooks)
  // Prevents duplicate orders when browser + webhook arrive simultaneously, and still creates the order
  // + finalises the coupon even if the customer closes their browser tab after paying.
  const inflightPaymentLocks = new Map<string, Promise<any>>();

  async function finalizePaidOrder(params: {
    req?: express.Request;
    paymentGateway: "Razorpay" | "Cashfree";
    gatewayOrderId: string;
    canonicalPaymentId: string;
    paidAmountPaise: number;
    items?: any[];
    email?: string;
    shippingDetails?: any;
    addressDetails?: any;
    extraReviewReasons?: string[];
  }): Promise<{
    idempotent: boolean;
    paymentReview: boolean;
    order: any;
    shiprocket: any;
  }> {
    const lockKey = params.canonicalPaymentId || params.gatewayOrderId;
    const inflight = inflightPaymentLocks.get(lockKey);
    if (inflight) {
      return inflight;
    }

    const work = (async () => {
      const {
        req,
        paymentGateway,
        gatewayOrderId,
        canonicalPaymentId,
        paidAmountPaise,
        extraReviewReasons = [],
      } = params;

      // 1. Idempotency check: one gateway payment ID = one order
      const existingOrder = await findExistingOrderByPaymentId(canonicalPaymentId);
      if (existingOrder) {
        console.log(
          `[Order Finalisation] Idempotent hit for paymentId ${canonicalPaymentId} -> existing order ${existingOrder.id}`
        );
        return {
          idempotent: true,
          paymentReview: existingOrder.status === "payment_review",
          order: existingOrder,
          shiprocket: null,
        };
      }

      // 2. Look up frozen server quote by gateway_order_id (when COUPONS_ENABLED or quote exists)
      const frozenQuote = gatewayOrderId ? await lookupQuoteByGatewayOrderId(gatewayOrderId) : null;
      const pendingMeta = gatewayOrderId ? pendingShippingByGatewayOrder.get(gatewayOrderId) : null;

      const resolvedItemsRaw =
        Array.isArray(params.items) && params.items.length > 0
          ? params.items
          : Array.isArray(frozenQuote?.items_snapshot) && frozenQuote.items_snapshot.length > 0
          ? frozenQuote.items_snapshot
          : [];

      const { total: serverComputedTotal, sanitizedItems } = computeServerCartTotal(resolvedItemsRaw);
      const fallbackExpectedPaise = Math.round(serverComputedTotal * 100);

      // Compare paid amount against frozen quote final_amount_paise (ignoring expires_at so late payments succeed!)
      // Fall back to computeServerCartTotal only when no quote exists (e.g. COUPONS_ENABLED=false)
      const expectedAmountPaise =
        frozenQuote && typeof frozenQuote.final_amount_paise === "number"
          ? frozenQuote.final_amount_paise
          : fallbackExpectedPaise;

      const reviewReasons: string[] = [...extraReviewReasons];
      if (expectedAmountPaise <= 0 || (sanitizedItems.length === 0 && resolvedItemsRaw.length === 0)) {
        reviewReasons.push("empty_or_unrecognized_cart_items");
      }
      if (paidAmountPaise !== expectedAmountPaise) {
        reviewReasons.push(
          `amount_paise_mismatch(paid=${paidAmountPaise},expected=${expectedAmountPaise},quoteId=${frozenQuote?.id || "none"})`
        );
      }

      const isPaymentReview = reviewReasons.length > 0;
      if (isPaymentReview) {
        console.warn(
          `[Order Finalisation] Payment ${canonicalPaymentId} is captured/PAID, flagged for payment_review: ${reviewReasons.join("; ")}`
        );
      }

      const verifiedServerAmountInr = paiseToRupees(paidAmountPaise);
      const subtotalAmountInr = frozenQuote
        ? paiseToRupees(frozenQuote.subtotal_paise)
        : serverComputedTotal;
      const couponCode: string | null = frozenQuote?.coupon_code || null;
      const couponDiscountInr = frozenQuote ? paiseToRupees(frozenQuote.coupon_discount_paise || 0) : 0;
      const prepaidDiscountInr = frozenQuote ? paiseToRupees(frozenQuote.prepaid_discount_paise || 0) : 0;
      const totalDiscountInr = Number((couponDiscountInr + prepaidDiscountInr).toFixed(2));
      const lineDiscounts = Array.isArray(frozenQuote?.line_discounts) ? frozenQuote.line_discounts : [];

      const resolvedShippingDetails =
        params.shippingDetails ||
        pendingMeta?.shippingDetails || {
          name: "Customer",
          phone: frozenQuote?.customer_phone_raw || "",
          email: frozenQuote?.customer_email_raw || "",
        };
      const resolvedAddressDetails = params.addressDetails || pendingMeta?.addressDetails || undefined;
      const resolvedEmail =
        params.email ||
        pendingMeta?.email ||
        resolvedShippingDetails?.email ||
        frozenQuote?.customer_email_raw ||
        "";

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const itemsToSave =
        sanitizedItems.length > 0
          ? sanitizedItems
          : Array.isArray(resolvedItemsRaw)
          ? resolvedItemsRaw
          : [];

      console.log(
        `[Order Finalisation] Saving order: ${orderId} (${paymentGateway}, PayID: ${canonicalPaymentId}, Amount: ₹${verifiedServerAmountInr}, Coupon: ${couponCode || "none"}, payment_review: ${isPaymentReview})`
      );

      // 3. Trigger Shiprocket Fulfillment ONLY if not flagged for payment_review
      let shiprocketData: any = null;
      if (!isPaymentReview) {
        try {
          shiprocketData = await ShiprocketService.fulfillOrder({
            orderId,
            amount: verifiedServerAmountInr,
            email: resolvedEmail,
            paymentMethod: "Prepaid",
            shippingDetails: resolvedShippingDetails,
            items: itemsToSave,
            totalDiscount: totalDiscountInr,
            lineDiscounts,
          } as any);
        } catch (srErr) {
          console.error("[Order Finalisation] Shiprocket fulfillment error (non-fatal):", srErr);
        }
      }

      const awbCode = ShiprocketService.cleanAwb(shiprocketData?.awbCode);
      const courierName = ShiprocketService.cleanCourierName(shiprocketData?.courierName);
      const shiprocketOrderId = shiprocketData?.shiprocketOrderId || null;
      const shiprocketShipmentId = shiprocketData?.shiprocketShipmentId || null;
      const pickupStatus = shiprocketData?.pickupStatus || null;
      const pickupScheduledDate = shiprocketData?.pickupScheduledDate || null;
      const trackingUrl = ShiprocketService.cleanTrackUrl(shiprocketData?.trackingUrl, awbCode);
      const initialOrderStatus = isPaymentReview
        ? "payment_review"
        : shiprocketData?.status || (awbCode ? "Ready to Ship" : "Processing");

      const enrichedShippingDetails = {
        ...(resolvedShippingDetails || {}),
        ...(isPaymentReview ? { paymentReviewReasons: reviewReasons } : {}),
        shiprocket: {
          status: initialOrderStatus,
          shiprocketOrderId,
          shiprocketShipmentId,
          awbCode,
          courierName,
          pickupStatus,
          pickupScheduledDate,
          trackingUrl,
          updatedAt: new Date().toISOString(),
        },
      };

      // 4. Persist order in Supabase (with additive coupon/quote columns)
      const db = getSupabaseServiceClient() || supabase;
      const dbOrderRecord = {
        id: orderId,
        payment_id: canonicalPaymentId,
        payment_gateway: paymentGateway,
        payment_method: "prepaid",
        amount: verifiedServerAmountInr,
        subtotal_amount: subtotalAmountInr,
        coupon_code: couponCode,
        coupon_discount: couponDiscountInr,
        prepaid_discount: prepaidDiscountInr,
        quote_id: frozenQuote?.id || null,
        line_discounts: lineDiscounts,
        email: resolvedEmail,
        shipping_details: enrichedShippingDetails,
        items: itemsToSave,
        status: initialOrderStatus,
        shiprocket_order_id: shiprocketOrderId,
        shiprocket_shipment_id: shiprocketShipmentId,
        awb_code: awbCode,
        courier_name: courierName,
        pickup_status: pickupStatus,
        pickup_scheduled_date: pickupScheduledDate,
        tracking_url: trackingUrl,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      try {
        const { error: dbError } = await db.from("orders").insert([dbOrderRecord]);
        if (dbError) {
          console.warn("[Supabase] Full insert order warning, retrying with core schema:", dbError.message);
          const fallbackRecord = {
            id: orderId,
            payment_id: canonicalPaymentId,
            payment_gateway: paymentGateway,
            amount: verifiedServerAmountInr,
            email: resolvedEmail,
            shipping_details: enrichedShippingDetails,
            items: itemsToSave,
            status: initialOrderStatus,
            created_at: new Date().toISOString(),
          };
          await db.from("orders").insert([fallbackRecord]);
        }
      } catch (dbEx) {
        console.warn("[Supabase] Exception writing order to database:", dbEx);
      }

      // 5. Finalize coupon redemption atomically (NEVER blocks/rejects a paid order; logs over_redemption if needed)
      let couponFinalization: any = null;
      if (frozenQuote?.id) {
        couponFinalization = await finalizeCouponForQuote({
          quoteId: frozenQuote.id,
          orderId,
          paymentId: canonicalPaymentId,
        });
        if (couponFinalization?.overRedemption) {
          console.warn(
            `[Coupons] Over-redemption recorded for order ${orderId}, coupon ${couponCode} (order still honoured).`
          );
        }
      }

      // 6. Save in-memory / local fallback state
      const newOrder = {
        id: orderId,
        paymentId: canonicalPaymentId,
        paymentGateway,
        paymentMethod: "prepaid",
        amount: verifiedServerAmountInr,
        total: verifiedServerAmountInr,
        subtotalAmount: subtotalAmountInr,
        couponCode,
        couponDiscount: couponDiscountInr,
        prepaidDiscount: prepaidDiscountInr,
        quoteId: frozenQuote?.id || null,
        lineDiscounts,
        overRedemption: Boolean(couponFinalization?.overRedemption),
        email: resolvedEmail,
        shippingDetails: enrichedShippingDetails,
        items: itemsToSave,
        date: new Date().toISOString(),
        status: initialOrderStatus,
        shiprocketOrderId,
        shiprocketShipmentId,
        awbCode,
        courierName,
        pickupStatus,
        pickupScheduledDate,
        trackingUrl,
      };
      orders.unshift(newOrder);
      saveOrdersLocal();

      // 7. Fire-and-forget Meta CAPI Purchase event (net paid amount ONLY; skip on payment_review)
      if (!isPaymentReview && req) {
        void sendMetaCapiPurchaseEvent({
          req,
          orderId,
          serverVerifiedValueInr: verifiedServerAmountInr,
          email: resolvedEmail,
          shippingDetails: enrichedShippingDetails,
          addressDetails: resolvedAddressDetails,
          items: itemsToSave,
        }).catch((capiErr) => {
          console.error("[Meta CAPI] Unhandled promise error:", capiErr);
        });
      }

      // 8. Send confirmation email
      const smtpPass = process.env.RESEND_API_KEY || process.env.SMTP_PASSWORD;
      if (smtpPass && resolvedEmail && resolvedEmail.includes("@")) {
        try {
          const transporter = nodemailer.createTransport({
            host: "smtp.resend.com",
            port: 465,
            secure: true,
            auth: { user: "resend", pass: smtpPass },
          });

          const trackingSection = isPaymentReview
            ? `<p style="font-size: 14px; color: #555;">Payment received, we're confirming your order — we'll contact you on WhatsApp.</p>`
            : awbCode
            ? `<div style="background: #E8F5E9; border: 1px solid #A5D6A7; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #2E7D32;">Shipment & Tracking Information</h3>
                <p><strong>Courier:</strong> ${courierName || "Shiprocket Express"}</p>
                <p><strong>AWB / Tracking Number:</strong> ${awbCode}</p>
                <p><a href="${trackingUrl}" style="background: #2E7D32; color: #ffffff; padding: 8px 16px; text-decoration: none; border-radius: 4px; display: inline-block; font-weight: bold; margin-top: 8px;">Track Your Shipment</a></p>
              </div>`
            : `<p style="font-size: 14px; color: #555;">Our logistics partner (Shiprocket) is preparing your shipment. You will receive live tracking updates once the courier is dispatched.</p>`;

          const esc = (val: unknown) =>
            String(val ?? "")
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#39;");

          await transporter.sendMail({
            from: "onboarding@resend.dev",
            to: resolvedEmail,
            subject: `Order Confirmation #${orderId} - QICDOCK`,
            html: `
              <div style="font-family: sans-serif; color: #0A1E3F; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h1 style="color: #0A1E3F;">Thank you for your order!</h1>
                <p>${
                  isPaymentReview
                    ? "Payment received, we're confirming your order — we'll contact you on WhatsApp."
                    : "Your payment was successful and your order has been dispatched to fulfillment."
                }</p>
                <div style="background: #FAF7F0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0;">Order Summary</h3>
                  <p><strong>Order ID:</strong> ${esc(orderId)}</p>
                  <p><strong>Payment Method:</strong> ${esc(paymentGateway)}</p>
                  <p><strong>Payment ID:</strong> ${esc(canonicalPaymentId)}</p>
                  ${couponCode ? `<p><strong>Coupon Applied:</strong> ${esc(couponCode)} (-₹${couponDiscountInr})</p>` : ""}
                  ${prepaidDiscountInr > 0 ? `<p><strong>Prepaid Discount:</strong> -₹${prepaidDiscountInr}</p>` : ""}
                  <p><strong>Amount Paid:</strong> ₹${verifiedServerAmountInr}</p>
                </div>
                ${trackingSection}
                <div style="background: #FAF7F0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0;">Shipping To:</h3>
                  <p>${esc(resolvedShippingDetails?.name || "")}<br/>
                  ${esc(resolvedShippingDetails?.addressLine || "")}<br/>
                  ${esc(resolvedShippingDetails?.state || "")}, ${esc(resolvedShippingDetails?.pincode || "")}<br/>
                  ${esc(resolvedShippingDetails?.country || "India")}<br/>
                  Phone: ${esc(resolvedShippingDetails?.phone || "")}</p>
                </div>
                <p style="font-size: 16px; font-weight: bold; color: #22C55E;">Estimated delivery in 3-5 business days.</p>
              </div>
            `,
          });
        } catch (mailErr) {
          console.error("Failed to send email confirmation:", mailErr);
        }
      }

      return {
        idempotent: false,
        paymentReview: isPaymentReview,
        order: newOrder,
        shiprocket: shiprocketData,
      };
    })();

    inflightPaymentLocks.set(lockKey, work);
    try {
      return await work;
    } finally {
      inflightPaymentLocks.delete(lockKey);
    }
  }

  // Browser confirmation endpoint -> verifies signature/status with gateway then calls shared finalizePaidOrder
  app.post("/api/confirm-payment", async (req, res) => {
    try {
      const {
        paymentId,
        razorpay_payment_id,
        razorpay_order_id,
        razorpay_signature,
        razorpayOrderId,
        razorpaySignature,
        paymentGateway = "Razorpay",
        shippingDetails,
        addressDetails,
        email,
        items = [],
      } = req.body || {};

      const gatewayNormalized = String(paymentGateway || "Razorpay").trim().toLowerCase();
      const canonicalPaymentId = String(razorpay_payment_id || paymentId || "").trim();

      if (!canonicalPaymentId) {
        return res.status(400).json({ error: "Missing payment ID" });
      }

      // Fast idempotency check
      const existingOrder = await findExistingOrderByPaymentId(canonicalPaymentId);
      if (existingOrder) {
        const isExistingReview = existingOrder.status === "payment_review";
        return res.json({
          success: true,
          idempotent: true,
          paymentReview: isExistingReview,
          message: isExistingReview
            ? "Payment received, we're confirming your order — we'll contact you on WhatsApp"
            : undefined,
          order: existingOrder,
        });
      }

      let paidAmountPaise = 0;
      let resolvedGatewayOrderId = "";
      const extraReviewReasons: string[] = [];

      try {
        if (gatewayNormalized === "razorpay") {
          const rzpPaymentId = canonicalPaymentId;
          const rzpOrderId = String(razorpay_order_id || razorpayOrderId || "").trim();
          const rzpSignature = String(razorpay_signature || razorpaySignature || "").trim();
          const rzpSecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
          const rzpKeyId = (
            process.env.RAZORPAY_KEY_ID ||
            process.env.VITE_RAZORPAY_KEY_ID ||
            "rzp_live_Se717N240N1cN0"
          ).trim();

          if (!rzpSecret || !rzpPaymentId || !rzpKeyId) {
            return res.status(400).json({
              error: "Razorpay payment verification failed: missing payment ID or server secret.",
            });
          }

          if (rzpOrderId || rzpSignature) {
            if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
              return res.status(400).json({
                error: "Razorpay verification failed: missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.",
              });
            }

            const expectedSignature = crypto
              .createHmac("sha256", rzpSecret)
              .update(`${rzpOrderId}|${rzpPaymentId}`)
              .digest("hex");

            const expectedBuf = Buffer.from(expectedSignature, "utf8");
            const actualBuf = Buffer.from(rzpSignature, "utf8");
            if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
              return res.status(400).json({ error: "Invalid Razorpay payment signature" });
            }
          }

          const basicAuth = Buffer.from(`${rzpKeyId}:${rzpSecret}`).toString("base64");
          const rzpRes = await fetch(
            `https://api.razorpay.com/v1/payments/${encodeURIComponent(rzpPaymentId)}`,
            {
              method: "GET",
              headers: { Authorization: `Basic ${basicAuth}`, "Content-Type": "application/json" },
            }
          );

          if (!rzpRes.ok) {
            return res.status(400).json({ error: "Could not verify payment with Razorpay API" });
          }

          let rzpPaymentData: any = await rzpRes.json();
          let paymentStatus = String(rzpPaymentData?.status || "").toLowerCase();
          paidAmountPaise = Math.round(Number(rzpPaymentData?.amount) || 0);

          if (paymentStatus === "authorized" && paidAmountPaise > 0) {
            const captureRes = await fetch(
              `https://api.razorpay.com/v1/payments/${encodeURIComponent(rzpPaymentId)}/capture`,
              {
                method: "POST",
                headers: { Authorization: `Basic ${basicAuth}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                  amount: paidAmountPaise,
                  currency: rzpPaymentData?.currency || "INR",
                }),
              }
            );
            if (captureRes.ok) {
              rzpPaymentData = await captureRes.json();
              paymentStatus = String(rzpPaymentData?.status || "").toLowerCase();
              paidAmountPaise = Math.round(Number(rzpPaymentData?.amount) || paidAmountPaise);
            }
          }

          if (paymentStatus !== "captured") {
            return res.status(400).json({
              error: `Payment is not captured (current status: ${rzpPaymentData?.status || "unknown"})`,
            });
          }

          if (rzpOrderId && String(rzpPaymentData?.order_id || "") !== rzpOrderId) {
            extraReviewReasons.push(
              `razorpay_order_id_mismatch(expected=${rzpOrderId},actual=${rzpPaymentData?.order_id})`
            );
          }

          resolvedGatewayOrderId = String(rzpPaymentData?.order_id || rzpOrderId || "").trim();
        } else if (gatewayNormalized === "cashfree") {
          const cfOrderId = canonicalPaymentId;
          const appId = (process.env.CASHFREE_APP_ID || "").trim();
          const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
          const rawEnv = (process.env.CASHFREE_ENV || "").trim().toUpperCase();

          if (!cfOrderId || !appId || !secretKey) {
            return res.status(400).json({
              error: "Cashfree payment verification failed: missing order ID or server credentials.",
            });
          }

          const headers = {
            "Content-Type": "application/json",
            "x-client-id": appId,
            "x-client-secret": secretKey,
            "x-api-version": "2023-08-01",
          };
          const looksLikeSandbox =
            rawEnv === "TEST" ||
            rawEnv === "SANDBOX" ||
            appId.startsWith("TEST") ||
            secretKey.includes("_test_");
          let isProduction = rawEnv === "PRODUCTION" || rawEnv === "PROD" ? true : !looksLikeSandbox;
          let baseUrl = isProduction
            ? "https://api.cashfree.com/pg/orders"
            : "https://sandbox.cashfree.com/pg/orders";

          let cfRes = await fetch(`${baseUrl}/${encodeURIComponent(cfOrderId)}`, { method: "GET", headers });
          if (cfRes.status === 401) {
            isProduction = !isProduction;
            baseUrl = isProduction
              ? "https://api.cashfree.com/pg/orders"
              : "https://sandbox.cashfree.com/pg/orders";
            cfRes = await fetch(`${baseUrl}/${encodeURIComponent(cfOrderId)}`, { method: "GET", headers });
          }

          if (!cfRes.ok) {
            return res.status(400).json({ error: "Could not verify order status with Cashfree API" });
          }

          const cfOrderData: any = await cfRes.json();
          const cfStatus = String(cfOrderData?.order_status || "").toUpperCase();
          if (cfStatus !== "PAID") {
            return res.status(400).json({
              error: `Cashfree order is not PAID (current status: ${cfStatus || "unknown"})`,
            });
          }

          // Explicit Cashfree boundary: convert rupee decimal amount to integer paise
          paidAmountPaise = rupeesToPaise(cfOrderData?.order_amount ?? 0);
          resolvedGatewayOrderId = cfOrderId;
        } else {
          return res.status(400).json({ error: "Unsupported payment gateway" });
        }
      } catch (verifyErr: any) {
        console.error("[Order Confirmation] Verification exception:", verifyErr?.message || verifyErr);
        return res.status(400).json({ error: "Payment verification failed" });
      }

      const result = await finalizePaidOrder({
        req,
        paymentGateway: gatewayNormalized === "cashfree" ? "Cashfree" : "Razorpay",
        gatewayOrderId: resolvedGatewayOrderId,
        canonicalPaymentId,
        paidAmountPaise,
        items,
        email,
        shippingDetails,
        addressDetails,
        extraReviewReasons,
      });

      return res.json({
        success: true,
        idempotent: result.idempotent,
        paymentReview: result.paymentReview,
        message: result.paymentReview
          ? "Payment received, we're confirming your order — we'll contact you on WhatsApp"
          : undefined,
        order: result.order,
        shiprocket: result.shiprocket,
      });
    } catch (error: any) {
      console.error("Confirmation Error:", error);
      res.status(500).json({ error: error.message || "Failed to confirm payment" });
    }
  });

  // Razorpay Payment Webhook (payment.captured / order.paid) -> shares idempotent finalizePaidOrder
  app.post("/api/webhooks/razorpay", async (req: any, res) => {
    try {
      const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
      const signature = String(req.headers["x-razorpay-signature"] || "");
      const rawBody = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});

      if (!webhookSecret || !verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
        console.warn("[Razorpay Webhook] Invalid or missing webhook signature.");
        return res.status(400).json({ error: "Invalid webhook signature" });
      }

      const eventType = String(req.body?.event || "");
      if (eventType !== "payment.captured" && eventType !== "order.paid") {
        return res.status(200).json({ status: "ignored", event: eventType });
      }

      const paymentEntity = req.body?.payload?.payment?.entity;
      const paymentId = String(paymentEntity?.id || "").trim();
      const rzpOrderId = String(paymentEntity?.order_id || req.body?.payload?.order?.entity?.id || "").trim();
      const paidAmountPaise = Math.round(Number(paymentEntity?.amount) || 0);
      const paymentStatus = String(paymentEntity?.status || "").toLowerCase();

      if (!paymentId || paymentStatus !== "captured" || paidAmountPaise <= 0) {
        return res.status(200).json({ status: "skipped" });
      }

      const notes = paymentEntity?.notes || {};
      const shippingFromNotes = notes.shipping_address
        ? {
            name: notes.customer_name || "Customer",
            phone: notes.customer_phone || paymentEntity?.contact || "",
            email: notes.customer_email || paymentEntity?.email || "",
            addressLine: notes.shipping_address || "",
            city: notes.shipping_city || "",
            state: notes.shipping_state || "",
            pincode: notes.shipping_pincode || "",
            country: "India",
          }
        : undefined;

      const result = await finalizePaidOrder({
        req,
        paymentGateway: "Razorpay",
        gatewayOrderId: rzpOrderId,
        canonicalPaymentId: paymentId,
        paidAmountPaise,
        email: notes.customer_email || paymentEntity?.email || undefined,
        shippingDetails: shippingFromNotes,
      });

      return res.status(200).json({
        status: "ok",
        orderId: result.order?.id,
        idempotent: result.idempotent,
      });
    } catch (err: any) {
      console.error("[Razorpay Webhook Error]:", err);
      return res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Cashfree Payment Webhook (PAYMENT_SUCCESS_WEBHOOK) -> shares idempotent finalizePaidOrder
  app.post("/api/webhooks/cashfree", async (req: any, res) => {
    try {
      const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
      const signature = String(req.headers["x-webhook-signature"] || "");
      const timestamp = String(req.headers["x-webhook-timestamp"] || "");
      const rawBody = typeof req.rawBody === "string" ? req.rawBody : JSON.stringify(req.body || {});

      if (!secretKey || !verifyCashfreeWebhookSignature(rawBody, timestamp, signature, secretKey)) {
        console.warn("[Cashfree Webhook] Invalid or missing webhook signature.");
        return res.status(400).json({ error: "Invalid webhook signature" });
      }

      const eventType = String(req.body?.type || "");
      const paymentData = req.body?.data?.payment;
      const orderData = req.body?.data?.order;
      const paymentStatus = String(paymentData?.payment_status || "").toUpperCase();

      if (eventType !== "PAYMENT_SUCCESS_WEBHOOK" && paymentStatus !== "SUCCESS") {
        return res.status(200).json({ status: "ignored", type: eventType });
      }

      const cfOrderId = String(orderData?.order_id || "").trim();
      const rawAmount = paymentData?.payment_amount ?? orderData?.order_amount;
      if (!cfOrderId || rawAmount === undefined || rawAmount === null) {
        return res.status(200).json({ status: "skipped" });
      }

      // Explicit Cashfree boundary: convert decimal rupees to integer paise
      const paidAmountPaise = rupeesToPaise(rawAmount);
      const cust = req.body?.data?.customer_details || {};

      const result = await finalizePaidOrder({
        req,
        paymentGateway: "Cashfree",
        gatewayOrderId: cfOrderId,
        canonicalPaymentId: cfOrderId,
        paidAmountPaise,
        email: cust.customer_email || undefined,
      });

      return res.status(200).json({
        status: "ok",
        orderId: result.order?.id,
        idempotent: result.idempotent,
      });
    } catch (err: any) {
      console.error("[Cashfree Webhook Error]:", err);
      return res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Ensure unmatched /api/* routes always return JSON (never SPA index.html)
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Determine production mode (either explicit NODE_ENV=production or running compiled dist/server.cjs)
  const isProduction =
    process.env.NODE_ENV === "production" ||
    Boolean(process.argv[1] && (process.argv[1].endsWith("server.cjs") || process.argv[1].endsWith("server.js")));

  if (isProduction) {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "365d",
        immutable: true,
      })
    );
    app.use(
      "/videos",
      express.static(path.join(distPath, "videos"), {
        maxAge: "30d",
        setHeaders: (res) => {
          res.setHeader("Cache-Control", "public, max-age=2592000, s-maxage=2592000");
        },
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: "7d",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (/\.(jpg|jpeg|png|webp|svg|gif|ico|mp4|webm|woff2?)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
          }
        },
      })
    );

    const indexHtmlPath = path.join(distPath, "index.html");
    let cachedIndexHtml: string | null = null;
    app.get("*", (req, res) => {
      try {
        if (!cachedIndexHtml) {
          cachedIndexHtml = fs.readFileSync(indexHtmlPath, "utf-8");
        }
        const routeSeo = resolveRouteSeo(req.path);
        const enrichedHtml = injectRouteSeoIntoHtml(cachedIndexHtml, req.path);
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        if (routeSeo.robots.includes("noindex")) {
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }
        res.send(enrichedHtml);
      } catch {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexHtmlPath);
      }
    });
  } else {
    let viteMiddlewares: express.RequestHandler | null = null;
    const viteReady = import("vite").then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          watch: null,
          allowedHosts: true,
        },
        appType: "spa",
      }).then((vite) => {
        viteMiddlewares = vite.middlewares;
        return vite.middlewares;
      })
    );

    viteReady.catch((err) => {
      console.error("Failed to initialize Vite middleware:", err);
    });

    app.use((req, res, next) => {
      if (viteMiddlewares) {
        return viteMiddlewares(req, res, next);
      }
      viteReady
        .then((mw) => mw(req, res, next))
        .catch(next);
    });
  }

  const serverPort = isProduction ? Number(process.env.PORT) || PORT : PORT;
  app.listen(serverPort, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${serverPort}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
