/**
 * Centralized Technical SEO configuration for QICDOCK Official Store (https://www.qicdock.store).
 * Shared by both Express SSR HTML injection (server.ts) and client-side RouteSeoManager (App.tsx).
 */

export const SITE_ORIGIN = "https://www.qicdock.store";
export const SITE_NAME = "QICDOCK";
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.jpg`;
export const BRAND_LOGO_URL = `${SITE_ORIGIN}/qicdocklogo.png`;

export interface RouteSeoConfig {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
  ogType?: "website" | "product";
  ogImage?: string;
  jsonLd?: Record<string, any> | Record<string, any>[];
}

export const SEO_LEGACY_REDIRECTS: Record<string, string> = {
  "/categories": "/category",
  "/block": "/blog",
  "/category/car-combo": "/category/3-in-1-car-combo-25W-wireless-charger",
  "/category/car-wireless-three-charger-combo": "/category/3-in-1-car-combo-25W-wireless-charger",
  "/category/car-wireless-four-charger-combo": "/category/3-in-1-car-combo-25W-wireless-charger",
  "/category/car-wireless-4-charger-combo": "/category/3-in-1-car-combo-25W-wireless-charger",
  "/category/car-wireless-car-charger-combo": "/category/3-in-1-car-combo-25W-wireless-charger",
  "/category/home-office": "/category/home-and-office-combo-25W-wireless-charger",
  "/category/vehicle-specific/Swfit-wireless-charging-combo":
    "/category/vehicle-specific/Swift-wireless-charging-combo",
};

const ORGANIZATION_SCHEMA = {
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: "QICDOCK",
  alternateName: ["QicDock", "QICDOCK Official Store", "QICDOCK Technologies India Limited"],
  url: `${SITE_ORIGIN}/`,
  logo: {
    "@type": "ImageObject",
    url: BRAND_LOGO_URL,
  },
  image: DEFAULT_OG_IMAGE,
  description:
    "QICDOCK designs modular 25W magnetic wireless charging solutions engineered for seamless integration in cars, homes, and offices across India.",
  email: "customercare@qicdock.in",
  telephone: "+91-9619149139",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Avoir Corporate Park, Mulund West",
    addressLocality: "Mumbai",
    addressRegion: "Maharashtra",
    addressCountry: "IN",
  },
  sameAs: [
    "https://www.instagram.com/qicdock?vrfl=MWppamd2ODNiNGIwbg==",
    "https://youtube.com/@qicdock?si=A3bASjH6a1pS99hK",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+91-9619149139",
    email: "customercare@qicdock.in",
    contactType: "customer service",
    areaServed: "IN",
    availableLanguage: ["English", "Hindi"],
  },
};

const WEBSITE_SCHEMA = {
  "@type": "WebSite",
  "@id": `${SITE_ORIGIN}/#website`,
  url: `${SITE_ORIGIN}/`,
  name: "QICDOCK Official Store",
  alternateName: "QicDock",
  publisher: { "@id": `${SITE_ORIGIN}/#organization` },
  inLanguage: "en-IN",
};

const STORE_SCHEMA = {
  "@type": "OnlineStore",
  "@id": `${SITE_ORIGIN}/#store`,
  name: "QICDOCK Official Store",
  url: `${SITE_ORIGIN}/`,
  image: DEFAULT_OG_IMAGE,
  logo: BRAND_LOGO_URL,
  telephone: "+91-9619149139",
  email: "customercare@qicdock.in",
  priceRange: "₹1,916 - ₹2,634",
  address: ORGANIZATION_SCHEMA.address,
  parentOrganization: { "@id": `${SITE_ORIGIN}/#organization` },
};

function buildProductSchema(params: {
  name: string;
  description: string;
  path: string;
  priceInr: number;
  sku: string;
}) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZATION_SCHEMA,
      {
        "@type": "Product",
        name: params.name,
        description: params.description,
        sku: params.sku,
        brand: {
          "@type": "Brand",
          name: "QICDOCK",
        },
        image: [DEFAULT_OG_IMAGE],
        url: `${SITE_ORIGIN}${params.path}`,
        offers: {
          "@type": "Offer",
          url: `${SITE_ORIGIN}${params.path}`,
          priceCurrency: "INR",
          price: String(params.priceInr),
          availability: "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": `${SITE_ORIGIN}/#organization` },
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingRate: {
              "@type": "MonetaryAmount",
              value: "0",
              currency: "INR",
            },
            shippingDestination: {
              "@type": "DefinedRegion",
              addressCountry: "IN",
            },
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE_ORIGIN}/category` },
          { "@type": "ListItem", position: 3, name: params.name, item: `${SITE_ORIGIN}${params.path}` },
        ],
      },
    ],
  };
}

const VEHICLE_SEO_MAP: Record<string, { label: string; canonicalSlug: string }> = {
  "universal-wireless-charging-combo": {
    label: "Universal Car",
    canonicalSlug: "Universal-wireless-charging-combo",
  },
  "mahindra3xo-wireless-charging-combo": {
    label: "Mahindra XUV 3XO",
    canonicalSlug: "Mahindra3XO-wireless-charging-combo",
  },
  "fronx-wireless-charging-combo": {
    label: "Maruti Suzuki Fronx",
    canonicalSlug: "Fronx-wireless-charging-combo",
  },
  "baleno-wireless-charging-combo": {
    label: "Maruti Suzuki Baleno",
    canonicalSlug: "Baleno-wireless-charging-combo",
  },
  "swift-wireless-charging-combo": {
    label: "Maruti Suzuki Swift",
    canonicalSlug: "Swift-wireless-charging-combo",
  },
  "swfit-wireless-charging-combo": {
    label: "Maruti Suzuki Swift",
    canonicalSlug: "Swift-wireless-charging-combo",
  },
  "dzire-wireless-charging-combo": {
    label: "Maruti Suzuki Dzire",
    canonicalSlug: "Dzire-wireless-charging-combo",
  },
  "ertiga-wireless-charging-combo": {
    label: "Maruti Suzuki Ertiga",
    canonicalSlug: "Ertiga-wireless-charging-combo",
  },
  "taisor-wireless-charging-combo": {
    label: "Toyota Urban Cruiser Taisor",
    canonicalSlug: "Taisor-wireless-charging-combo",
  },
  "glanza-wireless-charging-combo": {
    label: "Toyota Glanza",
    canonicalSlug: "Glanza-wireless-charging-combo",
  },
};

export const HOME_SEO: RouteSeoConfig = {
  title: "QICDOCK Official Store | 25W Modular Wireless Car Chargers",
  description:
    "QICDOCK designs 25W modular magnetic wireless chargers for your car, home & office. Shop custom-fit console docks, 3-in-1 & 5-in-1 combos with free India delivery.",
  canonicalPath: "/",
  robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
  ogType: "website",
  ogImage: DEFAULT_OG_IMAGE,
  jsonLd: {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZATION_SCHEMA,
      WEBSITE_SCHEMA,
      STORE_SCHEMA,
      {
        "@type": "ItemList",
        name: "QICDOCK Wireless Charging Combos",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "QICDOCK 3-in-1 Car Combo 25W Wireless Charger",
            url: `${SITE_ORIGIN}/category/3-in-1-car-combo-25W-wireless-charger`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "QICDOCK 5-in-1 All-in-One 25W Wireless Charger Combo",
            url: `${SITE_ORIGIN}/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "QICDOCK 2-in-1 Home & Office 25W Wireless Charger",
            url: `${SITE_ORIGIN}/category/home-and-office-combo-25W-wireless-charger`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: "QICDOCK Vehicle-Specific Custom Console Docks",
            url: `${SITE_ORIGIN}/category/vehicle-specific`,
          },
        ],
      },
    ],
  },
};

const NOINDEX_ROUTES = [
  "/admin_qicdock",
  "/admin_quickdoc",
  "/cart",
  "/checkout",
  "/login",
  "/orders",
  "/thank-you",
];

export function resolveRouteSeo(rawPathname: string): RouteSeoConfig {
  const cleanPath = (rawPathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  const lower = cleanPath.toLowerCase();

  // Private / transactional pages -> noindex
  if (NOINDEX_ROUTES.some((p) => lower === p || lower.startsWith(`${p}/`))) {
    const labelMap: Record<string, string> = {
      "/cart": "Your Cart | QICDOCK Official Store",
      "/checkout": "Checkout | QICDOCK Official Store",
      "/login": "Sign In | QICDOCK Official Store",
      "/orders": "Your Orders | QICDOCK Official Store",
      "/thank-you": "Order Confirmed | QICDOCK Official Store",
      "/admin_qicdock": "Admin | QICDOCK",
      "/admin_quickdoc": "Admin | QICDOCK",
    };
    return {
      title: labelMap[lower] || "QICDOCK Official Store",
      description: HOME_SEO.description,
      canonicalPath: cleanPath,
      robots: "noindex, nofollow",
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
    };
  }

  if (lower === "/") {
    return HOME_SEO;
  }

  if (lower === "/category" || lower === "/categories") {
    return {
      title: "Shop QICDOCK 25W Wireless Chargers & Car Combos",
      description:
        "Browse QICDOCK modular 25W magnetic wireless chargers: 3-in-1 Car Combo, 5-in-1 All-in-One Combo, Home & Office stands, and custom vehicle console docks.",
      canonicalPath: "/category",
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          ORGANIZATION_SCHEMA,
          {
            "@type": "CollectionPage",
            name: "QICDOCK 25W Wireless Chargers & Combos",
            url: `${SITE_ORIGIN}/category`,
            description:
              "Complete catalog of QICDOCK 25W modular wireless charging combos for cars, home, and office.",
          },
        ],
      },
    };
  }

  if (
    lower === "/category/3-in-1-car-combo-25w-wireless-charger" ||
    lower === "/category/car-combo" ||
    lower === "/category/car-wireless-three-charger-combo" ||
    lower === "/category/car-wireless-four-charger-combo" ||
    lower === "/category/car-wireless-4-charger-combo" ||
    lower === "/category/car-wireless-car-charger-combo"
  ) {
    const desc =
      "Shop the QICDOCK 3-in-1 Car Combo with one 25W magnetic wireless charging pad and 3 interchangeable mounts (AC Vent, Centre Console & Rear Headrest). Free India shipping.";
    return {
      title: "QICDOCK 3-in-1 Car Combo | 25W Wireless Car Charger",
      description: desc,
      canonicalPath: "/category/3-in-1-car-combo-25W-wireless-charger",
      robots: HOME_SEO.robots,
      ogType: "product",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: buildProductSchema({
        name: "QICDOCK 3-in-1 Car Combo 25W Wireless Charger",
        description: desc,
        path: "/category/3-in-1-car-combo-25W-wireless-charger",
        priceInr: 2300,
        sku: "QICDOCK-CAR-3IN1",
      }),
    };
  }

  if (lower === "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands") {
    const desc =
      "Get the QICDOCK 5-in-1 All-in-One Combo: one 25W magnetic wireless charging pad plus 4 stands and a custom dock for your car, desk, and wall. 6-month warranty.";
    return {
      title: "QICDOCK 5-in-1 Wireless Charger Combo | Car, Home & Office",
      description: desc,
      canonicalPath: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands",
      robots: HOME_SEO.robots,
      ogType: "product",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: buildProductSchema({
        name: "QICDOCK 5-in-1 All-in-One 25W Wireless Charger Combo",
        description: desc,
        path: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands",
        priceInr: 2634,
        sku: "QICDOCK-CAR-5IN1",
      }),
    };
  }

  if (
    lower.startsWith("/category/home-and-office-combo") ||
    lower === "/category/home-office"
  ) {
    const desc =
      "Upgrade your workspace with the QICDOCK 2-in-1 Home & Office Combo: one 25W magnetic wireless charging pad with interchangeable desk and wall mounts.";
    return {
      title: "QICDOCK 2-in-1 Home & Office 25W Wireless Charger Combo",
      description: desc,
      canonicalPath: "/category/home-and-office-combo-25W-wireless-charger",
      robots: HOME_SEO.robots,
      ogType: "product",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: buildProductSchema({
        name: "QICDOCK 2-in-1 Home & Office 25W Wireless Charger Combo",
        description: desc,
        path: "/category/home-and-office-combo-25W-wireless-charger",
        priceInr: 2335,
        sku: "QICDOCK-HOME-2IN1",
      }),
    };
  }

  if (lower === "/category/vehicle-specific") {
    return {
      title: "Vehicle-Specific 25W Wireless Car Charger Docks | QICDOCK",
      description:
        "Find a custom-fit QICDOCK 25W wireless charging console dock engineered for Maruti Fronx, Baleno, Swift, Dzire, Ertiga, Mahindra XUV 3XO, Toyota Taisor & Glanza.",
      canonicalPath: "/category/vehicle-specific",
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          ORGANIZATION_SCHEMA,
          {
            "@type": "CollectionPage",
            name: "QICDOCK Vehicle-Specific Wireless Charging Docks",
            url: `${SITE_ORIGIN}/category/vehicle-specific`,
          },
        ],
      },
    };
  }

  if (lower.startsWith("/category/vehicle-specific/")) {
    const slug = lower.slice("/category/vehicle-specific/".length);
    const vehicle = VEHICLE_SEO_MAP[slug];
    if (vehicle) {
      const canonicalPath = `/category/vehicle-specific/${vehicle.canonicalSlug}`;
      const desc = `Shop the QICDOCK custom-fit 25W magnetic wireless charging console dock for ${vehicle.label}. Clean OEM-style cockpit fit, zero messy cables, and free India delivery.`;
      return {
        title: `QICDOCK 25W Wireless Car Charger for ${vehicle.label}`,
        description: desc,
        canonicalPath,
        robots: HOME_SEO.robots,
        ogType: "product",
        ogImage: DEFAULT_OG_IMAGE,
        jsonLd: buildProductSchema({
          name: `QICDOCK 25W Wireless Charging Dock for ${vehicle.label}`,
          description: desc,
          path: canonicalPath,
          priceInr: 1916,
          sku: `QICDOCK-${vehicle.canonicalSlug.split("-")[0].toUpperCase()}`,
        }),
      };
    }
  }

  if (lower === "/about") {
    return {
      title: "About QICDOCK | Modular Automotive Wireless Charging",
      description:
        "QICDOCK is an Indian automotive hardware brand designing seamless 25W modular magnetic wireless charging docks for cars, homes, and offices.",
      canonicalPath: "/about",
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA],
      },
    };
  }

  if (lower === "/support") {
    return {
      title: "QICDOCK Support, 6-Month Warranty & Order Tracking",
      description:
        "Need help with your QICDOCK 25W wireless charger? Contact Mumbai customer support, check car compatibility, claim warranty, or track your order online.",
      canonicalPath: "/support",
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [ORGANIZATION_SCHEMA],
      },
    };
  }

  if (lower === "/blog" || lower === "/block") {
    return {
      title: "QICDOCK Guides & Blog | Wireless Car Charging Tips",
      description:
        "Practical guides, car fit checks, comparisons, and setup tips for 25W wireless car chargers and console docks on Indian roads.",
      canonicalPath: "/blog",
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          ORGANIZATION_SCHEMA,
          {
            "@type": "Blog",
            name: "QICDOCK Guides & Blog",
            url: `${SITE_ORIGIN}/blog`,
            publisher: { "@id": `${SITE_ORIGIN}/#organization` },
            inLanguage: "en-IN",
          },
        ],
      },
    };
  }

  if (lower.startsWith("/blog/") || lower.startsWith("/block/")) {
    const slug = cleanPath.replace(/^\/(blog|block)\//i, "").trim();
    const readableTitle = slug
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      title: `${readableTitle} | QICDOCK Blog`,
      description:
        "Read QICDOCK's practical buying guide, fit checks, comparisons, and setup advice for wireless car charging in India.",
      canonicalPath: `/blog/${slug}`,
      robots: HOME_SEO.robots,
      ogType: "website",
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [ORGANIZATION_SCHEMA],
      },
    };
  }

  return {
    ...HOME_SEO,
    canonicalPath: cleanPath,
  };
}

function escapeHtmlAttr(val: string): string {
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Server-side HTML meta & JSON-LD injector so crawlers (Googlebot, Bingbot, WhatsApp, X)
 * see exact route-specific SEO tags in the initial HTML payload before JS executes.
 */
export function injectRouteSeoIntoHtml(html: string, pathname: string): string {
  const seo = resolveRouteSeo(pathname);
  const canonicalUrl = `${SITE_ORIGIN}${seo.canonicalPath === "/" ? "/" : seo.canonicalPath}`;
  const ogImage = seo.ogImage || DEFAULT_OG_IMAGE;

  const headTags = [
    `<title>${escapeHtmlAttr(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:type" content="${seo.ogType || "website"}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}" />`,
    seo.jsonLd
      ? `<script id="qicdock-route-jsonld" type="application/ld+json">${JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c")}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("\n    ");

  const startMarker = "<!-- SEO_HEAD_START -->";
  const endMarker = "<!-- SEO_HEAD_END -->";
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    return (
      html.slice(0, startIdx + startMarker.length) +
      "\n    " +
      headTags +
      "\n    " +
      html.slice(endIdx)
    );
  }

  return html.replace("</head>", `    ${headTags}\n  </head>`);
}

export const SITEMAP_URLS: Array<{ path: string; changefreq: string; priority: string }> = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/category", changefreq: "weekly", priority: "0.9" },
  { path: "/category/3-in-1-car-combo-25W-wireless-charger", changefreq: "weekly", priority: "0.9" },
  {
    path: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands",
    changefreq: "weekly",
    priority: "0.9",
  },
  { path: "/category/home-and-office-combo-25W-wireless-charger", changefreq: "weekly", priority: "0.8" },
  { path: "/category/vehicle-specific", changefreq: "weekly", priority: "0.9" },
  { path: "/category/vehicle-specific/Universal-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Mahindra3XO-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Fronx-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Baleno-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Swift-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Dzire-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Ertiga-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Taisor-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/category/vehicle-specific/Glanza-wireless-charging-combo", changefreq: "monthly", priority: "0.8" },
  { path: "/blog", changefreq: "weekly", priority: "0.8" },
  { path: "/about", changefreq: "monthly", priority: "0.7" },
  { path: "/support", changefreq: "monthly", priority: "0.7" },
];
