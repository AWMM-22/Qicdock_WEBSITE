/**
 * WhatsApp Chatbot Automation Service for QicDock
 * Handles automated replies for product queries, car dock compatibility,
 * universal combos, live order tracking, phone compatibility, and human handover.
 *
 * Designed to connect seamlessly with Meta WhatsApp Cloud API without hardcoded tokens.
 */

export interface WhatsAppIncomingMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string; description?: string };
  };
}

export interface BotReplyResult {
  replyText: string;
  intent: string;
  quickReplies?: string[];
}

export class WhatsAppBotService {
  private static getCredentials() {
    return {
      accessToken: (process.env.WHATSAPP_ACCESS_TOKEN || "").trim(),
      phoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim(),
      verifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || "").trim() || "qicdock_secure_verify_token",
      couponTemplateName:
        (process.env.WHATSAPP_COUPON_TEMPLATE_NAME || "").trim() || "whatsapp_coupon_code",
      couponTemplateLang: (process.env.WHATSAPP_COUPON_TEMPLATE_LANG || "").trim() || "en",
    };
  }

  public static isConfigured(): boolean {
    const { accessToken, phoneNumberId } = this.getCredentials();
    return Boolean(accessToken && phoneNumberId);
  }

  public static getVerifyToken(): string {
    return this.getCredentials().verifyToken;
  }

  /**
   * Verify Webhook challenge from Meta WhatsApp Cloud API
   */
  public static verifyWebhook(mode?: string, token?: string, challenge?: string): string | null {
    const expectedToken = this.getVerifyToken();
    if (mode === "subscribe" && token === expectedToken && challenge) {
      return challenge;
    }
    return null;
  }

  /**
   * Normalize phone number to standard digits
   */
  public static cleanPhone(rawPhone?: string): string {
    if (!rawPhone) return "";
    let cleaned = rawPhone.replace(/\D/g, "");
    if (cleaned.startsWith("91") && cleaned.length === 12) {
      cleaned = cleaned.substring(2);
    }
    return cleaned;
  }

  /**
   * Intelligently analyze customer query and formulate immediate response
   */
  public static async generateBotReply(
    queryText: string,
    senderPhone?: string,
    orderLookupFn?: (lookup: { phone?: string; orderId?: string }) => Promise<any>
  ): Promise<BotReplyResult> {
    const text = (queryText || "").trim();
    const lower = text.toLowerCase();
    const cleanPhone = this.cleanPhone(senderPhone);

    // 1. Order Tracking by Order ID pattern (e.g. ord_..., ord-..., or standalone 6-12 digit string)
    const orderIdMatch = text.match(/\b(ord[_\-][a-zA-Z0-9_\-]+)\b/i) || text.match(/\b(\d{6,14})\b/);
    const asksTracking =
      lower.includes("track") ||
      lower.includes("order status") ||
      lower.includes("where is my order") ||
      lower.includes("shipping status") ||
      lower.includes("delivery status") ||
      lower.includes("awb") ||
      lower.includes("courier") ||
      lower === "3" ||
      lower === "track order";

    if (orderIdMatch || (asksTracking && orderLookupFn)) {
      let matchedOrder: any = null;
      const extractedId = orderIdMatch ? orderIdMatch[1] : undefined;

      if (orderLookupFn) {
        try {
          matchedOrder = await orderLookupFn({
            orderId: extractedId,
            phone: cleanPhone || undefined,
          });
        } catch (e) {
          console.warn("[WhatsApp Bot] Order lookup error:", e);
        }
      }

      if (matchedOrder) {
        const sr = matchedOrder.shipping_details?.shiprocket || matchedOrder.shippingDetails?.shiprocket || {};
        const awb = matchedOrder.awb_code || matchedOrder.awbCode || sr.awbCode;
        const courier = matchedOrder.courier_name || matchedOrder.courierName || sr.courierName || "Shiprocket Express";
        const status = matchedOrder.status || sr.status || "Processing";
        const trackingUrl =
          matchedOrder.tracking_url ||
          matchedOrder.trackingUrl ||
          sr.trackingUrl ||
          (awb ? `https://shiprocket.co//tracking/${awb}` : `https://qicdock.store/orders?id=${matchedOrder.id}`);

        const reply = [
          `📦 *Order Status for #${matchedOrder.id}*`,
          ``,
          `• *Status:* ${status}`,
          `• *Amount:* ₹${matchedOrder.amount || matchedOrder.total || "N/A"}`,
          `• *Courier Partner:* ${courier}`,
          awb ? `• *AWB / Tracking Number:* ${awb}` : `• *Tracking:* Generating courier dispatch`,
          ``,
          `🔗 *Live Tracking Link:*`,
          `${trackingUrl}`,
          ``,
          `Estimated delivery: 3–5 business days. Let us know if you need any other help!`,
        ].join("\n");

        return {
          replyText: reply,
          intent: "order_tracking_found",
          quickReplies: ["View Products", "Talk to Support"],
        };
      } else if (extractedId) {
        return {
          replyText: `📦 We couldn't find an order matching *"${extractedId}"*. Please check the Order ID from your confirmation email or message us with your registered email address.`,
          intent: "order_not_found",
          quickReplies: ["Talk to Support", "Browse Products"],
        };
      } else {
        return {
          replyText: [
            `📦 *Track Your QicDock Order*`,
            ``,
            `Please reply with your *Order ID* (for example: *ord_173000...*) or your *registered email address*, and I will fetch your live courier status immediately!`,
            ``,
            `You can also view all your orders anytime here:`,
            `https://qicdock.store/orders`,
          ].join("\n"),
          intent: "order_tracking_prompt",
          quickReplies: ["Browse Products", "Talk to Support"],
        };
      }
    }

    // 2. Car Specific Center Console Dock Inquiries
    const carBrandsAndModels = [
      {
        names: ["fronx", "baleno", "glanza", "taisor"],
        title: "Maruti Suzuki Fronx / Baleno & Toyota Taisor / Glanza",
        desc: "Precision OEM drop-in dock engineered for the factory center console tray with 25W Qi2 wireless charging, dual-phone slots, magnetic snap & heat-dissipation vents.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["3xo", "xuv 3xo", "xuv3xo", "300"],
        title: "Mahindra XUV 3XO Center Console Dock",
        desc: "Tailored specifically for the XUV 3XO console. Seamless flush factory look, zero dangling cables, active airflow channels and high-speed Qi2 wireless charging.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["brezza", "grand vitara", "vitara", "hyryder", "urban cruiser"],
        title: "Brezza / Grand Vitara / Toyota Urban Cruiser Hyryder",
        desc: "Engineered factory center tray fitment. Magnetic alignment holds your phone rock-steady even on bumpy roads.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["swift", "dzire", "ertiga", "xl6"],
        title: "Maruti Suzuki Swift / Dzire / Ertiga / XL6",
        desc: "Drop-in center console Qi2 dock. Factory finish with built-in surge and overheat protection.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["xuv700", "xuv 700", "thar", "thar roxx", "scorpio", "scorpio-n", "scorpio n"],
        title: "Mahindra XUV700 / Thar Roxx / Scorpio-N",
        desc: "Heavy-duty console dock engineered for rugged performance and ultra-fast Qi2 charging.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["creta", "seltos", "venue", "sonet", "alcazar", "carens"],
        title: "Hyundai Creta / Venue & Kia Seltos / Sonet",
        desc: "Custom fitted dock for Hyundai and Kia cockpits. Clean cable management, Qi2 MagSafe alignment, and ambient vehicle finish.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
      {
        names: ["nexon", "punch", "curvv", "harrier", "safari"],
        title: "Tata Nexon / Punch / Curvv / Harrier / Safari",
        desc: "Tailored center console fitment for Tata cockpits with rapid Qi2 wireless charging and anti-slip grip.",
        price: "₹2,098 (MRP ₹3,299)",
        link: "https://qicdock.store/category/vehicle-specific",
      },
    ];

    for (const car of carBrandsAndModels) {
      if (car.names.some((name) => lower.includes(name))) {
        const reply = [
          `🚗 *Yes! We have a custom Qi2 Dock for ${car.title}!*`,
          ``,
          `${car.desc}`,
          ``,
          `⚡ *Fast Wireless Charging:* 15W/25W Qi2 MagSafe certified`,
          `🔒 *Mounting:* Seamless factory console drop-in — Zero loose wires`,
          `💰 *Special Price:* ${car.price}`,
          `🎁 *Coupon:* Use code *QIC100* for an extra ₹100 OFF`,
          ``,
          `🛒 *View & Order Details:*`,
          `${car.link}`,
        ].join("\n");

        return {
          replyText: reply,
          intent: "car_dock_found",
          quickReplies: ["5-in-1 Combo", "Phone Compatibility", "Track Order"],
        };
      }
    }

    // General car dock query
    if (lower.includes("car dock") || lower.includes("vehicle") || lower === "1" || lower.includes("car specific")) {
      const reply = [
        `🚗 *QicDock Vehicle Specific Center Console Docks*`,
        ``,
        `We build precision drop-in wireless docks tailored to your exact car model:`,
        `• *Maruti Suzuki:* Fronx, Baleno, Brezza, Grand Vitara, Swift (2024+ / older), Dzire, Ertiga, XL6, Jimny`,
        `• *Mahindra:* XUV 3XO, XUV700, Thar Roxx, Thar 4x4, Scorpio-N`,
        `• *Hyundai & Kia:* Creta, Seltos, Venue, Sonet, Alcazar, Carens`,
        `• *Tata:* Nexon, Curvv, Punch, Harrier, Safari`,
        `• *Toyota:* Taisor, Urban Cruiser Hyryder, Glanza`,
        ``,
        `💡 *What car do you drive?* Reply with your car model (e.g. *Fronx*, *3XO*, *Creta*) and I'll share the exact fitment!`,
        ``,
        `🔗 *Browse All Vehicle Docks:* https://qicdock.store/category/vehicle-specific`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "car_dock_general",
        quickReplies: ["Fronx Dock", "XUV 3XO Dock", "Universal Combos"],
      };
    }

    // 3. Universal Combos (5-in-1, 3-in-1, 2-in-1)
    if (
      lower.includes("5 in 1") ||
      lower.includes("5in1") ||
      lower.includes("3 in 1") ||
      lower.includes("3in1") ||
      lower.includes("2 in 1") ||
      lower.includes("2in1") ||
      lower.includes("combo") ||
      lower.includes("universal") ||
      lower === "2"
    ) {
      const reply = [
        `⚡ *QicDock Universal Modular Combos*`,
        ``,
        `1️⃣ *5-in-1 Car + Home & Office Complete Combo* — *₹2,634* (MRP ₹3,455)`,
        `• 25W Qi2 Wireless Charging Pad`,
        `• 4 Modular Stands: AC Vent Mount, Dashboard Suction, Rear Headrest, Weighted Aluminum Table Stand`,
        `• 1 Center Console Dock`,
        `🔗 https://qicdock.store/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands`,
        ``,
        `2️⃣ *3-in-1 Car Combo* — *₹2,300* (MRP ₹3,007)`,
        `• 25W Qi2 Pad + AC Vent, Dashboard & Headrest mounts for any vehicle`,
        `🔗 https://qicdock.store/category/3-in-1-car-combo-25W-wireless-charger`,
        ``,
        `3️⃣ *2-in-1 Home & Office Combo* — *₹2,335* (MRP ₹3,007)`,
        `• 25W Qi2 Pad + Weighted Aluminum Desk Stand + Bedside Mount`,
        `🔗 https://qicdock.store/category/home-and-office-combo-25W-wireless-charger`,
        ``,
        `🎁 *Special Offer:* Use coupon *QIC100* for ₹100 instant discount on orders above ₹1,999!`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "universal_combos",
        quickReplies: ["5-in-1 Combo", "Check Car Dock", "Talk to Support"],
      };
    }

    // 4. Phone Compatibility (iPhone vs Android / MagSafe)
    if (
      lower.includes("iphone") ||
      lower.includes("samsung") ||
      lower.includes("android") ||
      lower.includes("oneplus") ||
      lower.includes("pixel") ||
      lower.includes("phone") ||
      lower.includes("magsafe") ||
      lower.includes("compatible") ||
      lower === "4"
    ) {
      const reply = [
        `📱 *Phone Compatibility Guide*`,
        ``,
        `*Apple iPhone:*`,
        `• iPhone 12, 13, 14, 15, and 16 snap directly via built-in MagSafe magnets with 15W Qi2 fast charging.`,
        ``,
        `*Android (Samsung, OnePlus, Google Pixel, etc.):*`,
        `• Fully compatible with all Qi wireless charging phones!`,
        `• 🎁 *FREE GIFT IN EVERY BOX:* We include an ultra-thin, sleek magnetic alignment ring that attaches to any phone or case so you get strong magnetic lock and optimal fast charging!`,
        ``,
        `Zero overheating, active heat dissipation vents, and automatic foreign object detection built-in.`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "phone_compatibility",
        quickReplies: ["Check Car Fit", "5-in-1 Combo", "Discounts"],
      };
    }

    // 5. Pricing, Offers & Coupons
    if (
      lower.includes("price") ||
      lower.includes("cost") ||
      lower.includes("offer") ||
      lower.includes("discount") ||
      lower.includes("coupon") ||
      lower.includes("how much")
    ) {
      const reply = [
        `💰 *QicDock Pricing & Active Offers*`,
        ``,
        `• *Vehicle Specific Docks:* ₹2,098 (MRP ₹3,299)`,
        `• *2-in-1 Home & Office Combo:* ₹2,335 (MRP ₹3,007)`,
        `• *3-in-1 Car Combo:* ₹2,300 (MRP ₹3,007)`,
        `• *5-in-1 Complete Car & Desk Combo:* ₹2,634 (MRP ₹3,455)`,
        ``,
        `🎉 *Exclusive WhatsApp Offer:*`,
        `Use code *QIC100* at checkout for an instant *₹100 discount* on orders over ₹1,999!`,
        ``,
        `🛒 *Shop directly:* https://qicdock.store`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "pricing_offers",
        quickReplies: ["5-in-1 Combo", "Vehicle Specific", "Track Order"],
      };
    }

    // 6. Payment & Cash on Delivery (COD)
    if (
      lower.includes("cod") ||
      lower.includes("cash on delivery") ||
      lower.includes("payment") ||
      lower.includes("pay") ||
      lower.includes("upi")
    ) {
      const reply = [
        `💳 *Payment Options at QicDock*`,
        ``,
        `We provide 100% secure, encrypted digital payments powered by Razorpay & Cashfree:`,
        `• UPI (Google Pay, PhonePe, Paytm, BHIM)`,
        `• Credit & Debit Cards (Visa, MasterCard, RuPay, Amex)`,
        `• Net Banking across all major Indian banks`,
        `• Easy EMI options`,
        ``,
        `🚚 *Shipping is 100% FREE* on all prepaid orders across India!`,
        `Shop securely at: https://qicdock.store`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "payment_info",
        quickReplies: ["Browse Products", "Track Order"],
      };
    }

    // 7. Delivery Time & Shipping
    if (
      lower.includes("delivery") ||
      lower.includes("shipping") ||
      lower.includes("how many days") ||
      lower.includes("when will i get") ||
      lower.includes("dispatch")
    ) {
      const reply = [
        `🚚 *Fast & Reliable Shipping via Shiprocket Express*`,
        ``,
        `• *Delivery Time:* 3 to 5 business days anywhere in India.`,
        `• *Dispatch:* Orders are processed and dispatched within 24 business hours.`,
        `• *Tracking:* You receive live SMS and WhatsApp tracking links as soon as your courier (BlueDart, Delhivery, DTDC, Ekart) picks up your package.`,
        ``,
        `Already ordered? Reply with your *Order ID* or phone number to check current live tracking!`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "shipping_info",
        quickReplies: ["Track My Order", "Browse Combos"],
      };
    }

    // 8. Warranty & Returns
    if (
      lower.includes("warranty") ||
      lower.includes("guarantee") ||
      lower.includes("return") ||
      lower.includes("refund") ||
      lower.includes("replacement")
    ) {
      const reply = [
        `🛡️ *QicDock Quality & Warranty Assurance*`,
        ``,
        `• *1-Year Comprehensive Replacement Warranty:* Full replacement protection against any manufacturing defects.`,
        `• *7-Day Hassle-Free Returns:* If it doesn't fit your car or meet your expectations, we've got you covered.`,
        `• *Qi2 Certified Hardware:* Tested for safe temperature regulation, over-voltage protection, and zero battery degradation.`,
        ``,
        `Need assistance with an existing order? Reply here or contact us at support@qicdock.store!`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "warranty_info",
        quickReplies: ["Talk to Support", "Browse Products"],
      };
    }

    // 9. Talk to Human / Support
    if (
      lower.includes("human") ||
      lower.includes("agent") ||
      lower.includes("support") ||
      lower.includes("call") ||
      lower.includes("help") ||
      lower.includes("executive") ||
      lower === "5"
    ) {
      const reply = [
        `💬 *QicDock Customer Care*`,
        ``,
        `I've noted your message and flagged it for our support executive! One of our team members will review this chat and reply to you right here on WhatsApp shortly.`,
        ``,
        `📞 *Direct Helpline:* +91 96191 49139`,
        `📧 *Email:* support@qicdock.store`,
        `⏰ *Hours:* Mon–Sat, 10:00 AM – 7:00 PM IST`,
        ``,
        `Feel free to describe your query in detail in the meantime!`,
      ].join("\n");

      return {
        replyText: reply,
        intent: "human_support",
      };
    }

    // 10. Default Welcome & Menu for greetings / unhandled queries
    const defaultWelcome = [
      `👋 Welcome to *QicDock* — Smart Qi2 Wireless Docks for Your Car & Desk! 🚗⚡`,
      ``,
      `How can I assist you today? Reply with a number or simply type your question:`,
      ``,
      `1️⃣ *Vehicle Specific Center Console Dock* (Fronx, 3XO, Creta, Grand Vitara, Baleno, Swift, etc.)`,
      `2️⃣ *Universal Modular Combos* (5-in-1, 3-in-1, 2-in-1)`,
      `3️⃣ *Track My Order* 📦`,
      `4️⃣ *Phone Compatibility* (iPhone & Android)`,
      `5️⃣ *Talk to Human Support* 💬`,
      ``,
      `🎁 *Tip:* Use code *QIC100* at checkout for ₹100 OFF on orders above ₹1,999!`,
      `🌐 *Website:* https://qicdock.store`,
    ].join("\n");

    return {
      replyText: defaultWelcome,
      intent: "default_greeting",
      quickReplies: ["Vehicle Specific Dock", "5-in-1 Combo", "Track Order", "Support"],
    };
  }

  /**
   * Send WhatsApp text message via Meta WhatsApp Cloud API
   * If credentials are not yet configured in .env, cleanly logs the automated response
   * without crashing or throwing unhandled errors.
   */
  public static async sendWhatsAppMessage(
    toPhone: string,
    messageText: string,
    quickReplies?: string[]
  ): Promise<{ success: boolean; simulated?: boolean; error?: string }> {
    const { accessToken, phoneNumberId } = this.getCredentials();
    const recipient = this.cleanPhone(toPhone);

    if (!recipient) {
      console.warn("[WhatsApp Bot] Cannot send message: recipient phone number is missing.");
      return { success: false, error: "Missing recipient phone" };
    }

    const internationalPhone = recipient.startsWith("91") ? recipient : `91${recipient}`;

    if (!accessToken || !phoneNumberId) {
      console.log(
        `[WhatsApp Bot SIMULATED REPLY] To: +${internationalPhone}\n` +
          `--- Response ---\n${messageText}\n----------------\n` +
          `ℹ️ (Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env to transmit live via Meta Cloud API)`
      );
      return { success: true, simulated: true };
    }

    try {
      const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;

      let payload: any = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: internationalPhone,
        type: "text",
        text: {
          preview_url: true,
          body: messageText,
        },
      };

      // If quickReplies are provided and there are 1-3 buttons, send interactive quick reply buttons
      if (quickReplies && quickReplies.length > 0 && quickReplies.length <= 3) {
        payload = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: internationalPhone,
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: messageText },
            action: {
              buttons: quickReplies.slice(0, 3).map((title, idx) => ({
                type: "reply",
                reply: {
                  id: `btn_${idx}_${title.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 20)}`,
                  title: title.slice(0, 20),
                },
              })),
            },
          },
        };
      }

      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        console.error("[WhatsApp Bot API Error]:", data);
        // Fallback to plain text if interactive button failed (e.g. text too long for button body)
        if (payload.type === "interactive") {
          const fallbackRes = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: internationalPhone,
              type: "text",
              text: { preview_url: true, body: messageText },
            }),
          });
          const fallbackData = await fallbackRes.json();
          return { success: fallbackRes.ok, error: fallbackRes.ok ? undefined : JSON.stringify(fallbackData) };
        }
        return { success: false, error: JSON.stringify(data) };
      }

      console.log(`[WhatsApp Bot] Automated reply delivered to +${internationalPhone} (MsgID: ${data.messages?.[0]?.id})`);
      return { success: true };
    } catch (err: any) {
      console.error("[WhatsApp Bot Dispatch Exception]:", err);
      return { success: false, error: err.message || "Failed to dispatch WhatsApp message" };
    }
  }

  /**
   * Send an approved Meta WhatsApp Marketing template containing the dynamic offer label ({{1}}),
   * coupon code ({{2}}), and dynamic Copy Offer Code button (index 0).
   */
  public static async sendCouponTemplateMessage(params: {
    toPhone: string;
    offerLabel: string;
    couponCode: string;
    templateName?: string;
    languageCode?: string;
  }): Promise<{
    success: boolean;
    notConfigured?: boolean;
    messageId?: string;
    error?: string;
    userError?: string;
  }> {
    const creds = this.getCredentials();
    const { accessToken, phoneNumberId } = creds;
    const templateName = (params.templateName || creds.couponTemplateName).trim();
    const languageCode = (params.languageCode || creds.couponTemplateLang).trim();

    const recipient = this.cleanPhone(params.toPhone);
    if (!recipient || recipient.length < 10) {
      return {
        success: false,
        error: "Invalid recipient phone",
        userError: "Please enter a valid 10-digit WhatsApp mobile number.",
      };
    }
    const internationalPhone =
      recipient.length === 10 ? `91${recipient}` : recipient.startsWith("91") ? recipient : `91${recipient.slice(-10)}`;

    if (!accessToken || !phoneNumberId) {
      console.error("[WhatsApp Coupon] WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing.");
      return {
        success: false,
        notConfigured: true,
        error: "WhatsApp Cloud API credentials are not configured.",
        userError: "WhatsApp delivery is not configured yet. Please try again shortly.",
      };
    }

    // Meta rejects newlines, tabs, or 4+ consecutive spaces inside template text parameters
    const safeOfferLabel =
      String(params.offerLabel || "Special Discount on your order")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/\s{2,}/g, " ")
        .trim()
        .slice(0, 80) || "Special Discount on your order";

    const safeCouponCode = String(params.couponCode || "")
      .replace(/[\r\n\t]+/g, "")
      .trim()
      .toUpperCase()
      .slice(0, 20);

    if (!safeCouponCode) {
      return {
        success: false,
        error: "Missing coupon code",
        userError: "No active coupon code is available right now.",
      };
    }

    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
    const payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: internationalPhone,
      type: "template",
      template: {
        name: templateName,
        language: { code: languageCode },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: safeOfferLabel },
              { type: "text", text: safeCouponCode },
            ],
          },
          {
            type: "button",
            sub_type: "copy_code",
            index: "0",
            parameters: [
              {
                type: "coupon_code",
                coupon_code: safeCouponCode,
              },
            ],
          },
        ],
      },
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const data: any = await response.json().catch(() => ({}));
      if (!response.ok) {
        const metaCode = data?.error?.code;
        const metaMsg = data?.error?.message || "Meta Graph API error";
        console.error("[WhatsApp Coupon API Error]:", {
          httpStatus: response.status,
          code: metaCode,
          subcode: data?.error?.error_subcode,
          message: metaMsg,
          templateName,
          languageCode,
        });

        let userError = "Could not deliver the coupon to WhatsApp right now. Please try again.";
        if (metaCode === 131026 || metaCode === 131047 || /not a valid whatsapp/i.test(String(metaMsg))) {
          userError = "We couldn't reach that number on WhatsApp. Please double-check and try again.";
        }
        return {
          success: false,
          error: `${metaCode || response.status}: ${metaMsg}`,
          userError,
        };
      }

      const messageId = data?.messages?.[0]?.id;
      console.log("[WhatsApp Coupon] Template delivered:", {
        toSuffix: internationalPhone.slice(-4),
        templateName,
        messageId,
      });
      return { success: true, messageId };
    } catch (err: any) {
      if (err?.name === "AbortError") {
        console.error("[WhatsApp Coupon] Meta API request timed out.");
        return {
          success: false,
          error: "Meta API timeout",
          userError: "WhatsApp took too long to respond. Please try again.",
        };
      }
      console.error("[WhatsApp Coupon Exception]:", err?.message || err);
      return {
        success: false,
        error: err?.message || "Network error",
        userError: "Could not send to WhatsApp right now. Please try again.",
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Process raw Meta webhook payload from POST /api/whatsapp/webhook
   */
  public static async processWebhookPayload(
    body: any,
    orderLookupFn?: (lookup: { phone?: string; orderId?: string }) => Promise<any>
  ): Promise<{ processed: number; repliesSent: number }> {
    let processed = 0;
    let repliesSent = 0;

    try {
      const entryList = body.entry || [];
      for (const entry of entryList) {
        const changes = entry.changes || [];
        for (const change of changes) {
          const value = change.value;
          if (value && value.messages && Array.isArray(value.messages)) {
            for (const msg of value.messages) {
              processed++;
              const from = msg.from;
              let incomingText = "";

              if (msg.type === "text" && msg.text?.body) {
                incomingText = msg.text.body;
              } else if (msg.type === "interactive") {
                incomingText =
                  msg.interactive?.button_reply?.title ||
                  msg.interactive?.button_reply?.id ||
                  msg.interactive?.list_reply?.title ||
                  "";
              }

              if (from && incomingText) {
                console.log(`[WhatsApp Bot] Incoming message from +${from}: "${incomingText}"`);
                const replyResult = await this.generateBotReply(incomingText, from, orderLookupFn);
                const sendRes = await this.sendWhatsAppMessage(from, replyResult.replyText, replyResult.quickReplies);
                if (sendRes.success) {
                  repliesSent++;
                }
              }
            }
          }
        }
      }
    } catch (e) {
      console.error("[WhatsApp Bot] Error processing webhook payload:", e);
    }

    return { processed, repliesSent };
  }
}
