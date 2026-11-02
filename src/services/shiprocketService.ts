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
   * Create an adhoc order in Shiprocket
   */
  public static async createOrder(orderData: {
    orderId: string;
    amount: number;
    email: string;
    paymentMethod?: "Prepaid" | "COD";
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
    const nameParts = (orderData.shippingDetails?.name || "Customer").trim().split(/\s+/);
    const firstName = nameParts[0] || "Customer";
    const lastName = nameParts.slice(1).join(" ") || ".";

    // Current date in YYYY-MM-DD HH:mm format
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    // Clean phone number (must be 10-digit valid Indian mobile number starting with 6-9)
    let phone = (orderData.shippingDetails?.phone || "9876543210").replace(/\D/g, "");
    if (phone.length > 10) phone = phone.slice(-10);
    if (phone.length < 10) phone = phone.padEnd(10, "9");
    if (!/^[6-9]/.test(phone)) {
      phone = "9" + phone.slice(1);
    }

    // Clean pincode (6 digits)
    let pincode = String(orderData.shippingDetails?.pincode || "").replace(/\D/g, "");
    if (pincode.length !== 6) {
      pincode = "400001";
    }

    const vehicleTag = orderData.shippingDetails?.carModel
      ? ` [${[orderData.shippingDetails.carBrand, orderData.shippingDetails.carModel, orderData.shippingDetails.modelYear].filter(Boolean).join(" ")}]`
      : "";

    const orderItems: ShiprocketOrderItem[] =
      orderData.items && orderData.items.length > 0
        ? orderData.items.map((item, idx) => {
            const baseName = item.name || "QicDock Product";
            const variantPart = item.variant ? ` (${item.variant})` : "";
            const fullName = `${baseName}${variantPart}${vehicleTag}`.slice(0, 200);
            const cleanSku = String(item.sku || item.id || `QICDOCK_${idx + 1}`)
              .replace(/[^a-zA-Z0-9_-]/g, "_")
              .slice(0, 45);
            return {
              name: fullName,
              sku: cleanSku || `SKU_${idx + 1}`,
              units: Number(item.quantity) || 1,
              selling_price: Number(item.price) || Number(orderData.amount) || 0,
              discount: 0,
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

    const itemsSubTotal = orderItems.reduce(
      (sum, item) => sum + Number(item.selling_price) * Number(item.units),
      0
    );

    const payload: ShiprocketCreateOrderPayload = {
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
      sub_total: itemsSubTotal > 0 ? itemsSubTotal : Number(orderData.amount) || 0,
      length: 15,
      breadth: 15,
      height: 10,
      weight: 0.5,
    };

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
      str === "UPCOMING"
    ) {
      return hasAwb ? "Ready to Ship" : "Processing";
    }

    // Numeric status codes used by Shiprocket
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
      "45": "Cancelled",
      "46": "RTO In Transit",
      "48": "In Transit",
      "50": "In Transit",
      "51": "Shipped",
      "52": "Ready to Ship",
      "54": "In Transit",
      "55": "In Transit",
    };

    if (codeMap[str]) {
      return codeMap[str];
    }

    if (str === "NEW" || str === "INVOICED" || str === "PENDING" || str === "PROCESSING" || str === "ORDER CONFIRMED") {
      return hasAwb ? "Ready to Ship" : "Processing";
    }
    if (
      str.includes("AWB ASSIGNED") ||
      str.includes("LABEL GENERATED") ||
      str.includes("READY TO SHIP") ||
      str.includes("SHIPMENT BOOKED")
    ) {
      return "Ready to Ship";
    }
    if (
      str.includes("PICKUP SCHEDULED") ||
      str.includes("PICKUP QUEUED") ||
      str.includes("PICKUP GENERATED") ||
      str.includes("PICKUP RESCHEDULED") ||
      str.includes("MANIFEST")
    ) {
      return "Pickup Scheduled";
    }
    if (str.includes("OUT FOR PICKUP")) {
      return "Out for Pickup";
    }
    if (str === "PICKED UP" || str === "SHIPPED" || str.includes("HANDOVER TO COURIER")) {
      return "Shipped";
    }
    if (str.includes("REACHED DESTINATION") || str.includes("REACHED AT DESTINATION")) {
      return "Reached Destination Hub";
    }
    if (str.includes("IN TRANSIT") || str.includes("IN-TRANSIT") || str.includes("IN FLIGHT")) {
      return "In Transit";
    }
    if (str.includes("OUT FOR DELIVERY") || str === "OFD") {
      return "Out for Delivery";
    }
    if (str === "DELIVERED" || str.includes("DELIVERED")) {
      if (str.includes("RTO")) return "RTO Delivered";
      if (str.includes("UNDELIVERED")) return "Undelivered";
      return "Delivered";
    }
    if (str.includes("CANCEL")) {
      return "Cancelled";
    }
    if (str.includes("RTO")) {
      return "RTO In Transit";
    }
    if (str.includes("UNDELIVERED") || str.includes("NDR")) {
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

      // Prefer order-level status/status_code in orders/show since primaryShipment.status can stay "NEW" even after AWB is assigned
      const rawStatus =
        orderData.status ||
        orderData.status_code ||
        primaryShipment?.status ||
        null;

      let normalizedStatus = this.normalizeStatus(rawStatus, Boolean(awbCode));
      if (
        awbCode &&
        pickupScheduledDate &&
        (normalizedStatus === "Processing" || normalizedStatus === "Ready to Ship")
      ) {
        normalizedStatus = "Pickup Scheduled";
      }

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

      const rawCurrentStatus =
        shipmentTrack?.current_status ||
        trackingData?.current_status ||
        (activities.length > 0
          ? activities[0]?.["sr-status-label"] || activities[0]?.activity
          : null) ||
        (trackingData?.shipment_status && String(trackingData.shipment_status) !== "0"
          ? trackingData.shipment_status
          : null);

      const currentStatus =
        rawCurrentStatus && String(rawCurrentStatus).trim() !== "0"
          ? this.normalizeStatus(rawCurrentStatus, Boolean(awbCode))
          : null;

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
    const srOrderId = order.shiprocketOrderId ? String(order.shiprocketOrderId) : null;
    let courierName = this.cleanCourierName(order.courierName);
    let latestStatus = this.normalizeStatus(order.status || "Processing", Boolean(awbCode));
    let trackingUrl = this.cleanTrackUrl(order.trackingUrl, awbCode);
    let activities: any[] = [];
    let liveTracking: any = null;
    let etd: string | null = this.cleanEtd(order.etd, latestStatus);
    let updated = false;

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
        if (orderDetails.status && orderDetails.status !== latestStatus) {
          latestStatus = orderDetails.status;
          updated = true;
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
          // If AWB was just discovered via shipment tracking and status was still Processing, upgrade to Ready to Ship
          if (latestStatus === "Processing") {
            latestStatus = "Ready to Ship";
          }
        }
        if (trackRes.courierName && trackRes.courierName !== courierName) {
          courierName = trackRes.courierName;
          updated = true;
        }
        if (trackRes.currentStatus && trackRes.currentStatus !== latestStatus) {
          // Only override with "Processing" if we don't already have a more specific status like "Pickup Scheduled" or "Ready to Ship"
          const isDowngradeToProcessing =
            trackRes.currentStatus === "Processing" &&
            latestStatus !== "Processing";
          if (!isDowngradeToProcessing) {
            latestStatus = trackRes.currentStatus;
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
