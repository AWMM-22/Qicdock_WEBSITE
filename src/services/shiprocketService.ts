interface ShiprocketAuthResponse {
  token: string;
  [key: string]: any;
}

interface ShiprocketOrderItem {
  name: string;
  sku?: string;
  units: number;
  selling_price: number;
  discount?: number;
}

interface ShiprocketCreateOrderPayload {
  order_id: string;
  order_date: string;
  pickup_location: string;
  billing_customer_name: string;
  billing_last_name?: string;
  billing_address: string;
  billing_city: string;
  billing_pincode: string;
  billing_state: string;
  billing_country: string;
  billing_email: string;
  billing_phone: string;
  shipping_is_billing: boolean;
  order_items: ShiprocketOrderItem[];
  payment_method: "Prepaid" | "COD";
  sub_total: number;
  total_discount?: number;
  length?: number;
  breadth?: number;
  height?: number;
  weight?: number;
}

export class ShiprocketService {
  private static token: string | null = null;
  private static tokenExpiry: number = 0; // timestamp in ms

  private static getCredentials() {
    const email = process.env.SHIPROCKET_EMAIL;
    const password = process.env.SHIPROCKET_PASSWORD;
    return { email, password };
  }

  /**
   * Authenticate and get JWT token from Shiprocket.
   * Caches token in memory until close to expiration (Shiprocket tokens typically valid for 240 hours/10 days).
   */
  public static async getToken(forceRefresh = false): Promise<string | null> {
    const { email, password } = this.getCredentials();

    if (!email || !password) {
      console.warn("[Shiprocket] Credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) not configured in .env");
      return null;
    }

    // Return cached token if valid
    const now = Date.now();
    if (!forceRefresh && this.token && this.tokenExpiry > now + 60000) {
      return this.token;
    }

    try {
      console.log("[Shiprocket] Authenticating with Shiprocket API...");
      const res = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json() as ShiprocketAuthResponse;
      if (!res.ok || !data.token) {
        console.error("[Shiprocket] Login failed:", data);
        return null;
      }

      this.token = data.token;
      // Cache for 24 hours conservatively
      this.tokenExpiry = now + 24 * 60 * 60 * 1000;
      console.log("[Shiprocket] Authentication successful, token cached.");
      return this.token;
    } catch (error) {
      console.error("[Shiprocket] Auth exception:", error);
      return null;
    }
  }

  /**
   * Fetch configured/existing pickup locations from Shiprocket account
   */
  public static async getPickupLocation(): Promise<string> {
    // If explicitly configured in env, prioritize that
    if (process.env.SHIPROCKET_PICKUP_LOCATION) {
      return process.env.SHIPROCKET_PICKUP_LOCATION;
    }

    const token = await this.getToken();
    if (!token) return "Primary";

    try {
      const res = await fetch("https://apiv2.shiprocket.in/v1/external/settings/company/pickup", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        const data = await res.json();
        const addressList = data?.data?.shipping_address || [];
        if (addressList.length > 0) {
          // Use primary or first pickup location
          const primary = addressList.find((loc: any) => loc.is_primary_location === 1) || addressList[0];
          if (primary && primary.pickup_location) {
            console.log(`[Shiprocket] Using existing pickup location: ${primary.pickup_location}`);
            return primary.pickup_location;
          }
        }
      }
    } catch (e) {
      console.error("[Shiprocket] Error fetching pickup locations:", e);
    }

    return "Primary";
  }

  /**
   * Sanitize AWB code (filters out empty strings, "0", "null", etc. returned by Shiprocket before AWB assignment)
   */
  public static cleanAwb(val: any): string | null {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (!str || ["0", "null", "undefined", "na", "n/a", "false"].includes(str.toLowerCase())) {
      return null;
    }
    return str;
  }

  /**
   * Sanitize Courier Name
   */
  public static cleanCourierName(val: any): string | null {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (!str || ["0", "null", "undefined", "na", "n/a", "false"].includes(str.toLowerCase())) {
      return null;
    }
    return str;
  }

  /**
   * Sanitize and format Estimated Delivery Date (ETD)
   * Filters out Shiprocket placeholder epoch dates like "1970-01-01 05:30:00" or "0000-00-00"
   * and handles delayed shipments where the initial ETD has passed.
   */
  public static cleanEtd(val: any, currentStatus?: string | null): string | null {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (
      !str ||
      str.startsWith("1970") ||
      str.startsWith("0000") ||
      ["0", "null", "undefined", "na", "n/a", "invalid date"].includes(str.toLowerCase())
    ) {
      return null;
    }

    const parsed = new Date(str.replace(" ", "T"));
    const validDate = !isNaN(parsed.getTime()) ? parsed : new Date(str);

    if (!isNaN(validDate.getTime())) {
      if (validDate.getFullYear() < 2024) return null;

      const isDelivered = String(currentStatus || "").toLowerCase() === "delivered";
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // If the shipment is NOT delivered yet and the courier's original ETD date has already passed (delivery is late)
      if (!isDelivered && validDate.getTime() < todayStart.getTime()) {
        const revisedDate = new Date();
        revisedDate.setDate(revisedDate.getDate() + 1);
        const formattedRevised = revisedDate.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        return `${formattedRevised} (Revised)`;
      }

      return validDate.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }

    return str;
  }

  /**
   * Sanitize Tracking URL so broken links like "https://shiprocket.co/tracking/" (without AWB) are never returned
   */
  public static cleanTrackUrl(url: any, awbCode: string | null): string | null {
    const validAwb = this.cleanAwb(awbCode);
    if (url && typeof url === "string") {
      const trimmed = url.trim();
      const lower = trimmed.toLowerCase();
      if (
        trimmed.startsWith("http") &&
        !lower.endsWith("/tracking/") &&
        !lower.endsWith("/tracking") &&
        !lower.endsWith("/tracking/0") &&
        !lower.endsWith("/tracking/null")
      ) {
        return trimmed;
      }
    }
    return validAwb ? `https://shiprocket.co/tracking/${validAwb}` : null;
  }

  /**
   * Pure builder for Shiprocket adhoc order payload so discount/invoice math is deterministic and unit-testable.
   * Preserves raw customer phone/email for shipping, applies per-line discounts & total_discount,
   * and sets sub_total = sum(selling_price * units) - total_discount (net payable / COD collectible amount).
   */
  public static buildOrderPayload(
    orderData: {
      orderId: string;
      amount: number;
      email: string;
      paymentMethod?: "Prepaid" | "COD";
      totalDiscount?: number;
      lineDiscounts?: Array<{
        itemId?: string;
        quantity?: number;
        totalDiscountPaise?: number;
        couponDiscountPaise?: number;
        prepaidDiscountPaise?: number;
      }>;
      shippingDetails: {
        name: string;
        phone: string;
        addressLine: string;
        city?: string;
        state: string;
        pincode: string;
        country?: string;
        carBrand?: string;
        carModel?: string;
        modelYear?: string;
      };
      items?: Array<{
        id?: string | number;
        name: string;
        variant?: string;
        quantity: number;
        price: number;
        sku?: string;
      }>;
    },
    pickupLocation: string,
    nowDate: Date = new Date()
  ): ShiprocketCreateOrderPayload {
    const nameParts = (orderData.shippingDetails?.name || "Customer").trim().split(/\s+/);
    const firstName = nameParts[0] || "Customer";
    const lastName = nameParts.slice(1).join(" ") || ".";

    const formattedDate = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")} ${String(nowDate.getHours()).padStart(2, "0")}:${String(nowDate.getMinutes()).padStart(2, "0")}`;

    // Clean phone number from raw shipping phone (10-digit Indian mobile number starting with 6-9)
    let phone = (orderData.shippingDetails?.phone || "9876543210").replace(/\D/g, "");
    if (phone.length > 10) phone = phone.slice(-10);
    if (phone.length < 10) phone = phone.padEnd(10, "9");
    if (!/^[6-9]/.test(phone)) {
      phone = "9" + phone.slice(1);
    }

    let pincode = String(orderData.shippingDetails?.pincode || "").replace(/\D/g, "");
    if (pincode.length !== 6) {
      pincode = "400001";
    }

    const vehicleTag = orderData.shippingDetails?.carModel
      ? ` [${[orderData.shippingDetails.carBrand, orderData.shippingDetails.carModel, orderData.shippingDetails.modelYear].filter(Boolean).join(" ")}]`
      : "";

    const lineDiscountsArr = Array.isArray(orderData.lineDiscounts) ? orderData.lineDiscounts : [];

    const orderItems: ShiprocketOrderItem[] =
      orderData.items && orderData.items.length > 0
        ? orderData.items.map((item, idx) => {
            const baseName = item.name || "QicDock Product";
            const variantPart = item.variant ? ` (${item.variant})` : "";
            const fullName = `${baseName}${variantPart}${vehicleTag}`.slice(0, 200);
            const cleanSku = String(item.sku || item.id || `QICDOCK_${idx + 1}`)
              .replace(/[^a-zA-Z0-9_-]/g, "_")
              .slice(0, 45);
            const units = Math.max(1, Number(item.quantity) || 1);
            const matchedLine =
              lineDiscountsArr[idx] ||
              lineDiscountsArr.find((ld) => String(ld.itemId || "") === String(item.id || ""));
            const lineTotalDiscountPaise = Number(matchedLine?.totalDiscountPaise || 0);
            // Per-unit discount rounded to 2 decimals for Shiprocket item-level display
            const perUnitDiscountInr =
              lineTotalDiscountPaise > 0
                ? Number((lineTotalDiscountPaise / 100 / units).toFixed(2))
                : 0;

            return {
              name: fullName,
              sku: cleanSku || `SKU_${idx + 1}`,
              units,
              selling_price: Number(item.price) || Number(orderData.amount) || 0,
              discount: perUnitDiscountInr,
            };
          })
        : [
            {
              name: `QicDock Order${vehicleTag}`.slice(0, 200),
              sku: `SKU_${orderData.orderId}`.slice(0, 45),
              units: 1,
              selling_price: Number(orderData.amount) || 0,
              discount: 0,
            },
          ];

    const grossPaise = orderItems.reduce(
      (sum, item) => sum + Math.round(Number(item.selling_price) * 100) * Number(item.units),
      0
    );

    const discountFromLinesPaise = lineDiscountsArr.reduce(
      (sum, ld) => sum + Math.round(Number(ld.totalDiscountPaise || 0)),
      0
    );
    const totalDiscountPaise =
      typeof orderData.totalDiscount === "number" && orderData.totalDiscount >= 0
        ? Math.round(orderData.totalDiscount * 100)
        : discountFromLinesPaise;

    const clampedDiscountPaise = Math.max(0, Math.min(totalDiscountPaise, Math.max(0, grossPaise - 100)));
    const netSubTotalPaise = grossPaise > 0 ? grossPaise - clampedDiscountPaise : Math.round((Number(orderData.amount) || 0) * 100);

    return {
      order_id: orderData.orderId,
      order_date: formattedDate,
      pickup_location: pickupLocation,
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: orderData.shippingDetails?.addressLine || "Shipping Address",
      billing_city: orderData.shippingDetails?.city || orderData.shippingDetails?.state || "Mumbai",
      billing_pincode: pincode,
      billing_state: orderData.shippingDetails?.state || "Maharashtra",
      billing_country: orderData.shippingDetails?.country || "India",
      billing_email:
        orderData.email && orderData.email.includes("@") ? orderData.email : "customer@qicdock.com",
      billing_phone: phone,
      shipping_is_billing: true,
      order_items: orderItems,
      payment_method: orderData.paymentMethod === "COD" ? "COD" : "Prepaid",
      sub_total: Number((netSubTotalPaise / 100).toFixed(2)),
      total_discount: Number((clampedDiscountPaise / 100).toFixed(2)),
      length: 15,
      breadth: 15,
      height: 10,
      weight: 0.5,
    };
  }

  /**
   * Create an adhoc order in Shiprocket
   */
  public static async createOrder(orderData: {
    orderId: string;
    amount: number;
    email: string;
    paymentMethod?: "Prepaid" | "COD";
    totalDiscount?: number;
    lineDiscounts?: Array<{
      itemId?: string;
      quantity?: number;
      totalDiscountPaise?: number;
      couponDiscountPaise?: number;
      prepaidDiscountPaise?: number;
    }>;
    shippingDetails: {
      name: string;
      phone: string;
      addressLine: string;
      city?: string;
      state: string;
      pincode: string;
      country?: string;
      carBrand?: string;
      carModel?: string;
      modelYear?: string;
    };
    items?: Array<{
      id?: string | number;
      name: string;
      variant?: string;
      quantity: number;
      price: number;
      sku?: string;
    }>;
  }) {
    const token = await this.getToken();
    if (!token) {
      return { success: false, error: "Shiprocket credentials missing or auth failed" };
    }

    const pickupLocation = await this.getPickupLocation();
    const payload = this.buildOrderPayload(orderData, pickupLocation);

    try {
      console.log(`[Shiprocket] Creating order for ID: ${orderData.orderId}...`);
      const res = await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data: any = await res.json();
      if (!res.ok || (data.status_code && data.status_code !== 200 && !data.order_id)) {
        console.error("[Shiprocket] Order creation failed:", data);
        return {
          success: false,
          error: data.message || "Failed to create Shiprocket order",
          details: data,
        };
      }

      const awbFromCreate = this.cleanAwb(data.awb_code);
      const courierFromCreate = this.cleanCourierName(data.courier_name);

      console.log(
        `[Shiprocket] Order created! Shiprocket Order ID: ${data.order_id}, Shipment ID: ${data.shipment_id}`
      );
      return {
        success: true,
        orderId: data.order_id,
        shipmentId: data.shipment_id,
        awbCode: awbFromCreate,
        courierName: courierFromCreate,
        status: data.status,
        raw: data,
      };
    } catch (error: any) {
      console.error("[Shiprocket] Create order exception:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Assign courier and generate AWB for the shipment
   */
  public static async assignCourierAndAWB(shipmentId: number | string, courierId?: number) {
    const token = await this.getToken();
    if (!token) return { success: false, error: "Auth failed" };

    try {
      console.log(`[Shiprocket] Generating AWB for shipment: ${shipmentId}...`);
      const bodyPayload: any = { shipment_id: shipmentId };
      if (courierId) {
        bodyPayload.courier_id = courierId;
      }

      const res = await fetch("https://apiv2.shiprocket.in/v1/external/courier/assign/awb", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
      });

      const data: any = await res.json();
      const awbData = data?.response?.data;
      const validAwb = this.cleanAwb(awbData?.awb_code);

      if (!res.ok || !validAwb) {
        console.warn("[Shiprocket] AWB assignment response:", data);
        return {
          success: false,
          error: data?.message || awbData?.awb_assign_error || "AWB assignment pending or failed",
          raw: data,
        };
      }

      const validCourier = this.cleanCourierName(awbData?.courier_name);
      console.log(`[Shiprocket] AWB Assigned: ${validAwb}, Courier: ${validCourier}`);
      return {
        success: true,
        awbCode: validAwb,
        courierName: validCourier,
        courierCompanyId: awbData.courier_company_id,
        appliedWeight: awbData.applied_weight,
        raw: data,
      };
    } catch (error: any) {
      console.error("[Shiprocket] AWB generation exception:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Generate pickup request for the shipment
   */
  public static async generatePickup(shipmentId: number | string) {
    const token = await this.getToken();
    if (!token) return { success: false, error: "Auth failed" };

    try {
      console.log(`[Shiprocket] Requesting pickup for shipment: ${shipmentId}...`);
      const res = await fetch("https://apiv2.shiprocket.in/v1/external/courier/generate/pickup", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          shipment_id: [Number(shipmentId)],
        }),
      });

      const data: any = await res.json();
      const pickupData = data?.response;

      if (!res.ok || data.status === 0) {
        console.warn("[Shiprocket] Pickup generation response:", data);
        return {
          success: false,
          error: data?.message || "Pickup generation response received",
          raw: data,
        };
      }

      console.log(`[Shiprocket] Pickup generated successfully for shipment: ${shipmentId}`);
      return {
        success: true,
        pickupStatus: pickupData?.pickup_status || "Scheduled",
        pickupScheduledDate: pickupData?.pickup_scheduled_date || new Date().toISOString(),
        raw: data,
      };
    } catch (error: any) {
      console.error("[Shiprocket] Pickup request exception:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Normalize raw Shiprocket status strings or status codes into clean display statuses
   */
  public static normalizeStatus(rawStatus: any, hasAwb = false): string {
    if (rawStatus === undefined || rawStatus === null || rawStatus === "") {
      return hasAwb ? "Ready to Ship" : "Processing";
    }

    const str = String(rawStatus).trim().toUpperCase();
    if (
      !str ||
      str === "0" ||
      str === "NULL" ||
      str === "UNDEFINED" ||
      str === "NA" ||
      str === "N/A" ||
      str === "UPCOMING" ||
      str === "NONE"
    ) {
      return hasAwb ? "Ready to Ship" : "Processing";
    }

    // Numeric status codes used by Shiprocket (order status_code, shipment_status, and sr-status)
    const codeMap: Record<string, string> = {
      "1": hasAwb ? "Ready to Ship" : "Processing",
      "2": hasAwb ? "Ready to Ship" : "Processing",
      "3": "Ready to Ship",
      "4": "Pickup Scheduled",
      "5": "Pickup Scheduled",
      "6": "Shipped",
      "7": "Delivered",
      "8": "Cancelled",
      "9": "RTO Initiated",
      "10": "RTO Delivered",
      "11": hasAwb ? "Ready to Ship" : "Processing",
      "12": "Lost",
      "13": "Pickup Error",
      "14": "RTO Acknowledged",
      "15": "Pickup Rescheduled",
      "16": "Cancellation Requested",
      "17": "Out for Delivery",
      "18": "In Transit",
      "19": "Out for Pickup",
      "20": "Pickup Exception",
      "21": "Undelivered",
      "22": "Delayed",
      "23": "Partially Delivered",
      "24": "Destroyed",
      "25": "Damaged",
      "26": "Delivered",
      "38": "Reached Destination Hub",
      "39": "In Transit",
      "40": "RTO In Transit",
      "41": "RTO Out for Delivery",
      "42": "Shipped",
      "43": "Shipped",
      "44": "Disposed Off",
      "45": "Cancelled",
      "46": "RTO In Transit",
      "47": "QC Failed",
      "48": "In Transit",
      "49": "In Transit",
      "50": "In Transit",
      "51": "Shipped",
      "52": "Ready to Ship",
      "53": "Pickup Exception",
      "54": "In Transit",
      "55": "In Transit",
      "56": "Reached Destination Hub",
      "57": "Out for Delivery",
    };

    if (codeMap[str]) {
      return codeMap[str];
    }

    if (
      str === "NEW" ||
      str === "INVOICED" ||
      str === "PENDING" ||
      str === "PROCESSING" ||
      str === "ORDER CONFIRMED" ||
      str === "ORDER CREATED" ||
      str === "ORDER PLACED"
    ) {
      return hasAwb ? "Ready to Ship" : "Processing";
    }
    if (
      str.includes("AWB ASSIGNED") ||
      str.includes("LABEL GENERATED") ||
      str.includes("READY TO SHIP") ||
      str.includes("SHIPMENT BOOKED") ||
      str === "BOOKED" ||
      str.includes("DATA RECEIVED") ||
      str.includes("COURIER ASSIGNED") ||
      str.includes("AWB GENERATED")
    ) {
      return "Ready to Ship";
    }
    if (
      str.includes("PICKUP SCHEDULED") ||
      str.includes("PICKUP QUEUED") ||
      str.includes("PICKUP GENERATED") ||
      str.includes("PICKUP RESCHEDULED") ||
      str.includes("PICKUP PENDING") ||
      str.includes("PENDING PICKUP") ||
      str.includes("PICKUP AWAITED") ||
      str.includes("READY FOR PICKUP") ||
      str.includes("NOT PICKED") ||
      str.includes("MANIFEST")
    ) {
      return "Pickup Scheduled";
    }
    if (str.includes("OUT FOR PICKUP")) {
      return "Out for Pickup";
    }
    if (
      str === "PICKED UP" ||
      str.includes("PICKED UP") ||
      str.includes("PICKUP DONE") ||
      str === "SHIPPED" ||
      str.includes("DISPATCHED") && !str.includes("DELIVERY") ||
      str.includes("HANDOVER TO COURIER")
    ) {
      return "Shipped";
    }
    if (
      str.includes("REACHED DESTINATION") ||
      str.includes("REACHED AT DESTINATION") ||
      str.includes("ARRIVED AT DESTINATION")
    ) {
      return "Reached Destination Hub";
    }
    if (
      str.includes("IN TRANSIT") ||
      str.includes("IN-TRANSIT") ||
      str.includes("IN FLIGHT") ||
      str.includes("REACHED WAREHOUSE") ||
      str.includes("ARRIVED AT HUB") ||
      str.includes("PROCESSED AT") ||
      str.includes("DEPARTED") ||
      str.includes("FORWARDED") ||
      str.includes("MISROUTED")
    ) {
      return "In Transit";
    }
    if (
      (str.includes("OUT FOR DELIVERY") ||
        str.includes("OUT-FOR-DELIVERY") ||
        str === "OFD" ||
        str.includes("DISPATCHED FOR DELIVERY")) &&
      !str.includes("RTO")
    ) {
      return "Out for Delivery";
    }
    if (str === "DELIVERED" || str === "DLVD" || str.includes("DELIVERED") || str === "FULFILLED") {
      if (str.includes("RTO")) return "RTO Delivered";
      if (str.includes("UNDELIVERED") || str.includes("NOT DELIVERED")) return "Undelivered";
      return "Delivered";
    }
    if (str.includes("CANCEL")) {
      return "Cancelled";
    }
    if (str.includes("RTO")) {
      if (str.includes("DELIVERED")) return "RTO Delivered";
      if (str.includes("OUT FOR DELIVERY")) return "RTO Out for Delivery";
      return "RTO In Transit";
    }
    if (str.includes("UNDELIVERED") || str.includes("NDR") || str.includes("DELIVERY FAILED")) {
      return "Delivery Attempt Failed";
    }
    if (str.includes("PICKUP EXCEPTION") || str.includes("PICKUP ERROR")) {
      return "Pickup Exception";
    }
    if (str.includes("DELAYED")) {
      return "Delayed";
    }

    // Fallback: convert UPPERCASE to Title Case cleanly
    return str
      .toLowerCase()
      .split("_")
      .join(" ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  /**
   * Check whether a normalized status represents a cancellation / RTO / delivery exception
   */
  public static isExceptionStatus(status?: string | null): boolean {
    if (!status) return false;
    const lower = status.toLowerCase();
    return (
      lower.includes("cancel") ||
      lower.includes("rto") ||
      lower.includes("undelivered") ||
      lower.includes("failed") ||
      lower.includes("lost") ||
      lower.includes("damaged") ||
      lower.includes("destroyed") ||
      lower.includes("disposed") ||
      lower.includes("pickup error") ||
      lower.includes("pickup exception")
    );
  }

  /**
   * Forward progression rank (0 to 8) for standard delivery lifecycle stages.
   * Ensures that once an order advances (e.g. AWB assigned -> Pickup Scheduled -> Shipped -> In Transit -> Out for Delivery -> Delivered),
   * a lagging secondary endpoint never downgrades the status back to an earlier stage.
   */
  public static getStatusRank(status?: string | null, hasAwb = false): number {
    if (!status) return hasAwb ? 1 : 0;
    const lower = status.trim().toLowerCase();

    if (lower === "delivered" || lower === "partially delivered") return 8;
    if (lower.includes("out for delivery") || lower === "ofd") return 7;
    if (lower.includes("reached destination")) return 6;
    if (lower.includes("in transit") || lower === "delayed") return 5;
    if (lower === "shipped" || lower.includes("picked up")) return 4;
    if (lower.includes("out for pickup")) return 3;
    if (lower.includes("pickup scheduled") || lower.includes("pickup rescheduled") || lower.includes("manifest")) return 2;
    if (lower.includes("ready to ship") || lower.includes("awb") || lower.includes("booked") || hasAwb) return 1;
    return 0;
  }

  /**
   * Given multiple raw or normalized status candidates from Shiprocket, pick the most accurate & progressed status.
   */
  public static pickBestStatus(
    candidates: Array<any>,
    hasAwb = false,
    allowException = true
  ): string {
    let bestStatus = hasAwb ? "Ready to Ship" : "Processing";
    let bestRank = this.getStatusRank(bestStatus, hasAwb);

    for (const raw of candidates) {
      if (raw === undefined || raw === null || raw === "" || String(raw).trim() === "0") continue;
      const norm = this.normalizeStatus(raw, hasAwb);
      if (allowException && this.isExceptionStatus(norm)) {
        return norm;
      }
      const rank = this.getStatusRank(norm, hasAwb);
      if (rank > bestRank) {
        bestRank = rank;
        bestStatus = norm;
      }
    }

    return bestStatus;
  }

  /**
   * Look up an order in Shiprocket by our website's channel_order_id (e.g. ord_1793622836494_en4q)
   * Used when shiprocketOrderId was not stored locally yet.
   */
  public static async findOrderByChannelOrderId(channelOrderId: string) {
    const token = await this.getToken();
    if (!token || !channelOrderId) return { success: false };

    try {
      const res = await fetch(
        `https://apiv2.shiprocket.in/v1/external/orders?search=${encodeURIComponent(channelOrderId)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      if (!res.ok) return { success: false };
      const json: any = await res.json();
      const list = Array.isArray(json?.data) ? json.data : [];
      const match =
        list.find((item: any) => String(item?.channel_order_id) === String(channelOrderId)) ||
        list[0];

      if (!match || !match.id) return { success: false };

      const primaryShipment = Array.isArray(match.shipments)
        ? match.shipments[0]
        : match.shipments;

      const awbCode = this.cleanAwb(
        primaryShipment?.awb || primaryShipment?.awb_code || match.awb_code
      );
      const courierName = this.cleanCourierName(
        primaryShipment?.courier || primaryShipment?.sr_courier_name || primaryShipment?.courier_name
      );
      const shipmentId = primaryShipment?.id || match.shipment_id || null;
      const status = this.pickBestStatus(
        [match.status, match.status_code, primaryShipment?.status, primaryShipment?.status_code],
        Boolean(awbCode)
      );

      return {
        success: true,
        shiprocketOrderId: String(match.id),
        shiprocketShipmentId: shipmentId ? String(shipmentId) : null,
        awbCode,
        courierName,
        status,
      };
    } catch {
      return { success: false };
    }
  }

  /**
   * Fetch order details directly from Shiprocket by Shiprocket Order ID
   * Useful even before AWB is generated or when AWB is assigned manually via "Ship Now" in Shiprocket dashboard
   */
  public static async getOrderDetails(shiprocketOrderId: string | number) {
    const token = await this.getToken();
    if (!token) return { success: false, error: "Auth failed" };

    try {
      const res = await fetch(`https://apiv2.shiprocket.in/v1/external/orders/show/${shiprocketOrderId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const json: any = await res.json();
      if (!res.ok || !json?.data) {
        return { success: false, error: json?.message || "Failed to fetch Shiprocket order details" };
      }

      const orderData = json.data;
      const primaryShipment = Array.isArray(orderData.shipments)
        ? orderData.shipments[0]
        : orderData.shipments;

      const awbCode = this.cleanAwb(
        primaryShipment?.awb || primaryShipment?.awb_code || orderData.awb_data?.awb || orderData.awb_code
      );
      const courierName = this.cleanCourierName(
        primaryShipment?.courier ||
          primaryShipment?.sr_courier_name ||
          primaryShipment?.courier_name ||
          orderData.courier_name
      );
      const shipmentId = primaryShipment?.id || orderData.shipment_id || null;
      const pickupScheduledDate = this.cleanEtd(
        primaryShipment?.pickup_scheduled_date || orderData.pickup_scheduled_date
      );
      const deliveredDate = this.cleanEtd(
        primaryShipment?.delivered_date || orderData.delivered_date
      );

      // Evaluate all status fields on both orderData and primaryShipment so a stale "NEW" on one never masks "AWB ASSIGNED" / "SHIPPED" / "DELIVERED" on the other
      const statusCandidates = [
        orderData.status,
        orderData.status_code,
        primaryShipment?.status,
        primaryShipment?.status_code,
        orderData.awb_data?.status,
        deliveredDate ? "Delivered" : null,
        awbCode && pickupScheduledDate ? "Pickup Scheduled" : null,
      ];

      const normalizedStatus = this.pickBestStatus(statusCandidates, Boolean(awbCode));
      const rawStatus =
        orderData.status ||
        orderData.status_code ||
        primaryShipment?.status ||
        null;

      const etd = this.cleanEtd(
        primaryShipment?.etd ||
          primaryShipment?.edd ||
          orderData.etd ||
          orderData.awb_data?.etd,
        normalizedStatus
      );

      return {
        success: true,
        shiprocketOrderId: String(orderData.id || shiprocketOrderId),
        shiprocketShipmentId: shipmentId ? String(shipmentId) : null,
        awbCode,
        courierName,
        etd,
        pickupScheduledDate,
        rawStatus,
        status: normalizedStatus,
        raw: orderData,
      };
    } catch (error: any) {
      console.error("[Shiprocket] getOrderDetails exception:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Live tracking by AWB code or Shipment ID
   */
  public static async trackShipment(identifier: { awbCode?: string; shipmentId?: string | number }) {
    const token = await this.getToken();
    if (!token) return { success: false, error: "Auth failed" };

    const cleanIdentifierAwb = this.cleanAwb(identifier.awbCode);

    try {
      let url = "";
      if (cleanIdentifierAwb) {
        url = `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${cleanIdentifierAwb}`;
      } else if (identifier.shipmentId) {
        url = `https://apiv2.shiprocket.in/v1/external/courier/track/shipment/${identifier.shipmentId}`;
      } else {
        return { success: false, error: "AWB code or Shipment ID required" };
      }

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data: any = await res.json();
      if (!res.ok) {
        return { success: false, error: data?.message || "Failed to fetch tracking details" };
      }

      // Shiprocket sometimes nests under tracking_data or under the AWB key
      let trackingData = data?.tracking_data;
      if (!trackingData && cleanIdentifierAwb && data?.[cleanIdentifierAwb]?.tracking_data) {
        trackingData = data[cleanIdentifierAwb].tracking_data;
      }
      if (!trackingData && data && typeof data === "object") {
        const firstVal: any = Object.values(data)[0];
        if (firstVal?.tracking_data) {
          trackingData = firstVal.tracking_data;
        }
      }
      trackingData = trackingData || data;

      const shipmentTrack = Array.isArray(trackingData?.shipment_track)
        ? trackingData.shipment_track[0]
        : null;
      const activities = Array.isArray(trackingData?.shipment_track_activities)
        ? trackingData.shipment_track_activities
        : [];

      const awbCode = this.cleanAwb(shipmentTrack?.awb_code || cleanIdentifierAwb);
      const courierName = this.cleanCourierName(
        shipmentTrack?.courier_name || trackingData?.courier_name
      );

      // Collect all status signals from shipment_track, tracking_data.shipment_status, and scan activities
      const activityStatuses: any[] = [];
      for (const act of activities) {
        if (act?.["sr-status"] && String(act["sr-status"]) !== "0") {
          activityStatuses.push(act["sr-status"]);
        }
        if (act?.["sr-status-label"]) {
          activityStatuses.push(act["sr-status-label"]);
        }
        if (act?.activity) {
          activityStatuses.push(act.activity);
        }
        if (act?.status) {
          activityStatuses.push(act.status);
        }
      }

      const topLevelCandidates = [
        shipmentTrack?.current_status,
        trackingData?.current_status,
        trackingData?.shipment_status && String(trackingData.shipment_status) !== "0"
          ? trackingData.shipment_status
          : null,
      ];

      // Check if top-level status is an explicit cancellation/RTO; otherwise pick the highest progressed stage across top-level + scan checkpoints
      const topStatus = this.pickBestStatus(topLevelCandidates, Boolean(awbCode), true);
      const currentStatus = this.isExceptionStatus(topStatus)
        ? topStatus
        : this.pickBestStatus([...topLevelCandidates, ...activityStatuses], Boolean(awbCode), false);

      const rawCurrentStatus =
        shipmentTrack?.current_status ||
        trackingData?.current_status ||
        trackingData?.shipment_status ||
        (activities.length > 0
          ? activities[0]?.["sr-status-label"] || activities[0]?.activity
          : null);

      const etd = this.cleanEtd(
        trackingData?.etd || shipmentTrack?.edd || shipmentTrack?.etd,
        currentStatus
      );
      const trackUrl = this.cleanTrackUrl(trackingData?.track_url, awbCode);

      return {
        success: true,
        tracking: trackingData,
        currentStatus,
        rawStatus: rawCurrentStatus || null,
        awbCode,
        courierName,
        etd,
        trackUrl,
        activities,
      };
    } catch (error: any) {
      console.error("[Shiprocket] Tracking exception:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Synchronize an order's latest status, AWB, courier, ETD, and tracking activities from Shiprocket
   */
  public static async syncOrderStatus(order: {
    orderId?: string | null;
    shiprocketOrderId?: string | number | null;
    shiprocketShipmentId?: string | number | null;
    awbCode?: string | null;
    status?: string | null;
    courierName?: string | null;
    trackingUrl?: string | null;
    etd?: string | null;
  }) {
    let awbCode = this.cleanAwb(order.awbCode);
    let shipmentId = order.shiprocketShipmentId ? String(order.shiprocketShipmentId) : null;
    let srOrderId = order.shiprocketOrderId ? String(order.shiprocketOrderId) : null;
    let courierName = this.cleanCourierName(order.courierName);
    const initialNormalized = this.normalizeStatus(order.status || "Processing", Boolean(awbCode));
    let latestStatus = initialNormalized;
    let trackingUrl = this.cleanTrackUrl(order.trackingUrl, awbCode);
    let activities: any[] = [];
    let liveTracking: any = null;
    let etd: string | null = this.cleanEtd(order.etd, latestStatus);
    let updated = false;

    // Step 0: If srOrderId is missing, search Shiprocket by our channel orderId
    if (!srOrderId && order.orderId) {
      const found = await this.findOrderByChannelOrderId(order.orderId);
      if (found.success && found.shiprocketOrderId) {
        srOrderId = found.shiprocketOrderId;
        updated = true;
        if (found.shiprocketShipmentId && !shipmentId) {
          shipmentId = found.shiprocketShipmentId;
        }
        if (found.awbCode && !awbCode) {
          awbCode = found.awbCode;
        }
        if (found.courierName && !courierName) {
          courierName = found.courierName;
        }
        if (found.status && found.status !== latestStatus) {
          latestStatus = found.status;
        }
      }
    }

    let orderDetailsStatus: string | null = null;

    // Step 1: Query Shiprocket Order Details whenever we have srOrderId
    // This catches manual "Ship Now" AWB assignments, courier selections, pickup scheduling, cancellations, and ETD from Shiprocket dashboard
    if (srOrderId) {
      const orderDetails = await this.getOrderDetails(srOrderId);
      if (orderDetails.success) {
        if (orderDetails.awbCode && orderDetails.awbCode !== awbCode) {
          awbCode = orderDetails.awbCode;
          updated = true;
        }
        if (orderDetails.shiprocketShipmentId && orderDetails.shiprocketShipmentId !== shipmentId) {
          shipmentId = orderDetails.shiprocketShipmentId;
          updated = true;
        }
        if (orderDetails.courierName && orderDetails.courierName !== courierName) {
          courierName = orderDetails.courierName;
          updated = true;
        }
        if (orderDetails.etd && orderDetails.etd !== etd) {
          etd = orderDetails.etd;
          updated = true;
        }
        if (orderDetails.status) {
          orderDetailsStatus = orderDetails.status;
          if (orderDetails.status !== latestStatus) {
            latestStatus = orderDetails.status;
            updated = true;
          }
        }
      }
    }

    // Step 2: If we have an AWB or Shipment ID, query live courier tracking for real-time scan activities & courier status
    if (awbCode || shipmentId) {
      const trackRes = await this.trackShipment({
        awbCode: awbCode || undefined,
        shipmentId: shipmentId || undefined,
      });

      if (trackRes.success) {
        liveTracking = trackRes.tracking;
        activities = trackRes.activities || [];
        if (trackRes.awbCode && trackRes.awbCode !== awbCode) {
          awbCode = trackRes.awbCode;
          updated = true;
        }
        if (trackRes.courierName && trackRes.courierName !== courierName) {
          courierName = trackRes.courierName;
          updated = true;
        }
        if (trackRes.currentStatus) {
          // If orderDetails explicitly reported Cancelled/RTO, keep that; otherwise pick the highest progressed stage
          // so an un-scanned AWB on trackShipment never downgrades "Ready to Ship" / "Pickup Scheduled" back to "Processing"
          if (orderDetailsStatus && this.isExceptionStatus(orderDetailsStatus)) {
            latestStatus = orderDetailsStatus;
          } else if (this.isExceptionStatus(trackRes.currentStatus)) {
            latestStatus = trackRes.currentStatus;
          } else {
            latestStatus = this.pickBestStatus(
              [latestStatus, orderDetailsStatus, trackRes.currentStatus],
              Boolean(awbCode),
              false
            );
          }
          if (latestStatus !== initialNormalized) {
            updated = true;
          }
        }
        if (trackRes.etd && trackRes.etd !== etd) {
          etd = trackRes.etd;
          updated = true;
        }
        if (trackRes.trackUrl) {
          trackingUrl = trackRes.trackUrl;
        }
      }
    }

    // Ensure that if an AWB is assigned and the order is not cancelled/exception, status is at least "Ready to Ship"
    if (awbCode && !this.isExceptionStatus(latestStatus) && this.getStatusRank(latestStatus, true) < 1) {
      latestStatus = "Ready to Ship";
      updated = true;
    }

    if (latestStatus !== (order.status || "Processing")) {
      updated = true;
    }

    const finalTrackingUrl = this.cleanTrackUrl(trackingUrl, awbCode);
    if (finalTrackingUrl !== order.trackingUrl) {
      trackingUrl = finalTrackingUrl;
      if (finalTrackingUrl) updated = true;
    }

    return {
      updated,
      status: latestStatus,
      awbCode,
      courierName,
      shiprocketOrderId: srOrderId,
      shiprocketShipmentId: shipmentId,
      trackingUrl,
      etd,
      activities,
      liveTracking,
    };
  }

  /**
   * Order placement fulfillment pipeline:
   * Creates the order in Shiprocket ("New" orders tab) WITHOUT auto-assigning AWB / Ship Now.
   * Admin manually clicks "Ship Now" inside the Shiprocket dashboard, and the website syncs AWB, courier & status automatically.
   */
  public static async fulfillOrder(orderData: {
    orderId: string;
    amount: number;
    email: string;
    paymentMethod?: "Prepaid" | "COD";
    totalDiscount?: number;
    lineDiscounts?: Array<{
      itemId?: string;
      quantity?: number;
      totalDiscountPaise?: number;
      couponDiscountPaise?: number;
      prepaidDiscountPaise?: number;
    }>;
    shippingDetails: any;
    items?: any[];
  }) {
    const orderResult = await this.createOrder(orderData);
    if (!orderResult.success) {
      return {
        success: false,
        step: "order_creation",
        error: orderResult.error,
        shiprocketOrderId: orderResult.orderId ? String(orderResult.orderId) : null,
        shiprocketShipmentId: orderResult.shipmentId ? String(orderResult.shipmentId) : null,
      };
    }

    const shipmentId = orderResult.shipmentId;
    const shiprocketOrderId = orderResult.orderId;
    const awbCode = this.cleanAwb(orderResult.awbCode);
    const courierName = this.cleanCourierName(orderResult.courierName);
    const trackingUrl = this.cleanTrackUrl(null, awbCode);
    const initialStatus = awbCode
      ? "Ready to Ship"
      : this.normalizeStatus(orderResult.status, false);

    return {
      success: true,
      status: initialStatus,
      shiprocketOrderId: shiprocketOrderId ? String(shiprocketOrderId) : null,
      shiprocketShipmentId: shipmentId ? String(shipmentId) : null,
      awbCode,
      courierName,
      pickupStatus: null,
      pickupScheduledDate: null,
      trackingUrl,
    };
  }
}
