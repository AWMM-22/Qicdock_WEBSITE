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

  // Middleware
  app.use(cors());
  app.use(express.json());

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

  app.get("/api/auth/session", async (req, res) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.substring(7) : "";
      if (!token) return res.json({ session: null, user: null });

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

  // Orders API (fetches from Supabase with in-memory fallback & live Shiprocket status sync)
  app.get("/api/orders", async (req, res) => {
    try {
      const filterEmail = typeof req.query.email === "string" ? req.query.email.trim().toLowerCase() : "";
      const filterOrderIdsRaw = typeof req.query.orderIds === "string" ? req.query.orderIds.trim() : "";
      const filterOrderIds = filterOrderIdsRaw
        ? new Set(filterOrderIdsRaw.split(",").map((s) => s.trim()).filter(Boolean))
        : null;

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
          const normalizedStatus = ShiprocketService.normalizeStatus(
            row.status || srMeta.status || "Processing",
            Boolean(awbCode)
          );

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

      // If requested by a specific customer (via ?email= or ?orderIds=), strictly isolate to that customer's orders
      if (filterEmail || (filterOrderIds && filterOrderIds.size > 0)) {
        combinedOrders = combinedOrders.filter((o) => {
          const orderEmail = (o.email || "").trim().toLowerCase();
          const shipEmail = (o.shippingDetails?.email || "").trim().toLowerCase();
          const userEmail = (o.shippingDetails?.userEmail || "").trim().toLowerCase();

          const matchesEmail =
            filterEmail &&
            (orderEmail === filterEmail || shipEmail === filterEmail || userEmail === filterEmail);
          const matchesId = filterOrderIds && filterOrderIds.has(String(o.id));

          return Boolean(matchesEmail || matchesId);
        });
      }

      // Dynamically sync active orders with Shiprocket so status updates (Processing, Ready to Ship, In Transit, Out for Delivery, Delivered, etc.) reflect automatically on revisit/refresh
      const activeOrdersToSync = combinedOrders
        .filter((o) => {
          const st = (o.status || "").toLowerCase();
          const isTerminal = st === "delivered" || st === "cancelled" || st === "rto delivered";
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

      res.json(combinedOrders);
    } catch (err: any) {
      console.error("[Orders] Error:", err);
      res.json(orders);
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
    });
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

  // Razorpay API Routes
  app.post("/api/create-razorpay-order", async (req, res) => {
    try {
      const { amount } = req.body;
      const key_id = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID;
      const key_secret = process.env.RAZORPAY_KEY_SECRET;

      if (!key_id || !key_secret) {
        return res.status(500).json({
          error: "Razorpay server secret not configured, using client checkout.",
        });
      }

      const instance = new Razorpay({
        key_id,
        key_secret,
      });

      const options = {
        amount: Math.round(Number(amount) * 100), // amount in smallest currency unit (paise)
        currency: "INR",
        receipt: `receipt_order_${Date.now()}`,
      };

      const order = await instance.orders.create(options);

      res.json({
        id: order.id,
        currency: order.currency,
        amount: order.amount,
        key_id,
      });
    } catch (error: any) {
      console.error("Razorpay Error:", error);
      res.status(500).json({ error: error.message || "Failed to create order" });
    }
  });

  // Cashfree API Routes (with automatic Production/Sandbox detection)
  app.post("/api/create-cashfree-order", async (req, res) => {
    try {
      const { amount, customerName, customerEmail, customerPhone } = req.body;
      const appId = (process.env.CASHFREE_APP_ID || "").trim();
      const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
      const rawEnv = (process.env.CASHFREE_ENV || "").trim().toUpperCase();

      if (!appId || !secretKey) {
        return res.status(500).json({
          error: "Cashfree credentials are not configured. Please add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in .env.",
        });
      }

      let phone = (customerPhone || "9999999999").replace(/\D/g, "");
      if (phone.length < 10) phone = "9999999999";
      if (phone.length > 10) phone = phone.slice(-10);

      const orderId = `order_${Date.now()}`;
      const payload = {
        order_id: orderId,
        order_amount: Number(amount),
        order_currency: "INR",
        customer_details: {
          customer_id: `cust_${Date.now()}`,
          customer_name: customerName || "Customer",
          customer_email: customerEmail || "customer@example.com",
          customer_phone: phone,
        },
      };

      const headers = {
        "Content-Type": "application/json",
        "x-client-id": appId,
        "x-client-secret": secretKey,
        "x-api-version": "2023-08-01",
      };

      // Determine primary environment: if CASHFREE_ENV is set, respect it; otherwise infer from appId/secretKey prefix and auto-fallback on 401
      const looksLikeSandbox =
        rawEnv === "TEST" ||
        rawEnv === "SANDBOX" ||
        appId.startsWith("TEST") ||
        secretKey.includes("_test_");

      let isProduction = rawEnv === "PRODUCTION" || rawEnv === "PROD" ? true : !looksLikeSandbox;
      let baseUrl = isProduction
        ? "https://api.cashfree.com/pg/orders"
        : "https://sandbox.cashfree.com/pg/orders";

      let response = await fetch(baseUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      // If CASHFREE_ENV was misconfigured (e.g. set to TEST with PROD keys or vice versa), automatically try the other endpoint on 401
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

      const data: any = await response.json();

      if (!response.ok) {
        console.error("Cashfree Order Creation Failed:", data);
        return res.status(response.status).json({
          error: data.message || "Failed to create Cashfree order",
        });
      }

      res.json({
        payment_session_id: data.payment_session_id,
        order_id: data.order_id,
        environment: isProduction ? "production" : "sandbox",
      });
    } catch (error: any) {
      console.error("Cashfree Error:", error);
      res.status(500).json({ error: error.message || "Failed to create Cashfree order" });
    }
  });

  // Single Integration Point: Confirm Payment & Automate Shiprocket Fulfillment
  app.post("/api/confirm-payment", async (req, res) => {
    try {
      const {
        paymentId,
        paymentGateway = "Razorpay",
        shippingDetails,
        amount,
        email,
        items = [],
      } = req.body;

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      console.log(`[Order Confirmation] Processing order: ${orderId} (${paymentGateway}, PayID: ${paymentId})`);

      // 1. Trigger Shiprocket Fulfillment Pipeline
      let shiprocketData: any = null;
      try {
        console.log(`[Order Confirmation] Triggering Shiprocket for order: ${orderId}...`);
        shiprocketData = await ShiprocketService.fulfillOrder({
          orderId,
          amount,
          email,
          shippingDetails,
          items,
        });
        console.log(`[Order Confirmation] Shiprocket response:`, shiprocketData);
      } catch (srErr) {
        console.error("[Order Confirmation] Shiprocket fulfillment error (non-fatal):", srErr);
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

      // 2. Persist in Supabase PostgreSQL (with schema-resilient fallback)
      const dbOrderRecord = {
        id: orderId,
        payment_id: paymentId,
        payment_gateway: paymentGateway,
        amount: Number(amount),
        email: email,
        shipping_details: enrichedShippingDetails,
        items: items,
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
        const { error: dbError } = await supabase.from("orders").insert([dbOrderRecord]);
        if (dbError) {
          console.warn("[Supabase] Full insert order warning, retrying with core schema:", dbError.message);
          const fallbackRecord = {
            id: orderId,
            payment_id: paymentId,
            payment_gateway: paymentGateway,
            amount: Number(amount),
            email: email,
            shipping_details: enrichedShippingDetails,
            items: items,
            status: initialOrderStatus,
            created_at: new Date().toISOString(),
          };
          const { error: retryErr } = await supabase.from("orders").insert([fallbackRecord]);
          if (retryErr) {
            console.warn("[Supabase] Fallback order insert warning:", retryErr.message);
          } else {
            console.log(`[Supabase] Order ${orderId} saved via core schema fallback.`);
          }
        } else {
          console.log(`[Supabase] Order ${orderId} successfully saved to PostgreSQL.`);
        }
      } catch (dbEx) {
        console.warn("[Supabase] Exception writing to database:", dbEx);
      }

      // 3. Fallback in-memory + local disk state
      const newOrder = {
        id: orderId,
        paymentId,
        paymentGateway,
        amount,
        total: amount,
        email,
        shippingDetails: enrichedShippingDetails,
        items,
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

      // 4. Send confirmation email with shipment details
      const smtpPass = process.env.RESEND_API_KEY || process.env.SMTP_PASSWORD;
      if (smtpPass) {
        try {
          const transporter = nodemailer.createTransport({
            host: "smtp.resend.com",
            port: 465,
            secure: true,
            auth: {
              user: "resend",
              pass: smtpPass,
            },
          });

          const trackingSection = awbCode
            ? `
            <div style="background: #E8F5E9; border: 1px solid #A5D6A7; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #2E7D32;">Shipment & Tracking Information</h3>
              <p><strong>Courier:</strong> ${courierName || "Shiprocket Express"}</p>
              <p><strong>AWB / Tracking Number:</strong> ${awbCode}</p>
              <p><a href="${trackingUrl}" style="background: #2E7D32; color: #ffffff; padding: 8px 16px; text-decoration: none; border-radius: 4px; display: inline-block; font-weight: bold; margin-top: 8px;">Track Your Shipment</a></p>
            </div>
            `
            : `
            <p style="font-size: 14px; color: #555;">
              Our logistics partner (Shiprocket) is preparing your shipment. You will receive live tracking updates once the courier is dispatched.
            </p>
            `;

          await transporter.sendMail({
            from: "onboarding@resend.dev",
            to: email,
            subject: `Order Confirmation #${orderId} - QICDOCK`,
            html: `
              <div style="font-family: sans-serif; color: #0A1E3F; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h1 style="color: #0A1E3F;">Thank you for your order!</h1>
                <p>Your payment was successful and your order has been dispatched to fulfillment.</p>
                
                <div style="background: #FAF7F0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0;">Order Summary</h3>
                  <p><strong>Order ID:</strong> ${orderId}</p>
                  <p><strong>Payment Method:</strong> ${paymentGateway}</p>
                  <p><strong>Payment ID:</strong> ${paymentId}</p>
                  <p><strong>Amount Paid:</strong> ₹${amount}</p>
                </div>

                ${trackingSection}

                <div style="background: #FAF7F0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="margin-top: 0;">Shipping To:</h3>
                  <p>${shippingDetails.name}<br/>
                  ${shippingDetails.addressLine}<br/>
                  ${shippingDetails.state}, ${shippingDetails.pincode}<br/>
                  ${shippingDetails.country || "India"}<br/>
                  Phone: ${shippingDetails.phone}</p>
                </div>

                <p style="font-size: 16px; font-weight: bold; color: #22C55E;">
                  Estimated delivery in 3-5 business days.
                </p>
              </div>
            `,
          });
        } catch (mailErr) {
          console.error("Failed to send email confirmation:", mailErr);
        }
      }

      res.json({
        success: true,
        order: newOrder,
        shiprocket: shiprocketData,
      });
    } catch (error: any) {
      console.error("Confirmation Error:", error);
      res.status(500).json({ error: error.message || "Failed to confirm payment" });
    }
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
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const serverPort = Number(process.env.PORT) || PORT;
  app.listen(serverPort, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${serverPort}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
