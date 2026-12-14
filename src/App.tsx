import React, { useEffect, useState, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import HomePage from './pages/HomePage';
import CarFinderChatbot from './components/CarFinderChatbot';
import DiscountBottomSheet, {
  DEFAULT_OFFER_BUTTON_TEXT,
  DEFAULT_OFFER_HEADLINE,
  DEFAULT_OFFER_SUBHEADLINE,
  DEFAULT_REWARD_COUPON_CODE,
  DISCOUNT_UNLOCKED_CODE_KEY,
  DiscountUnlockedPayload,
} from './components/DiscountBottomSheet';
import { AuthProvider, useAuth } from './context/AuthContext';
import { InventoryProvider } from './context/InventoryContext';
import { supabase } from './lib/supabase';
import { trackPageView, trackHeartbeat } from './lib/analytics';
import { resolveRouteSeo, SITE_ORIGIN, DEFAULT_OG_IMAGE } from './lib/seo';

const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const HomeOfficeCombo = lazy(() => import('./pages/HomeOfficeCombo'));
const VehicleSpecific = lazy(() => import('./pages/VehicleSpecific'));
const VehicleSpecificSelectPage = lazy(() => import('./pages/VehicleSpecificSelectPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const CarCombo = lazy(() => import('./pages/CarCombo'));
const FiveInOneCombo = lazy(() => import('./pages/FiveInOneCombo'));
const ThankYouPage = lazy(() => import('./pages/ThankYouPage'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    trackPageView(pathname);
    if (hash) {
      const element = document.getElementById(hash.replace('#', ''));
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  useEffect(() => {
    let lastFlushTime = Date.now();
    const currentPath = pathname;

    const flushEngagement = (force = false) => {
      if (!force && document.visibilityState !== 'visible') {
        lastFlushTime = Date.now();
        return;
      }
      const now = Date.now();
      const elapsedSec = Math.round((now - lastFlushTime) / 1000);
      if (elapsedSec >= 3 && elapsedSec <= 300) {
        trackHeartbeat(currentPath, elapsedSec);
        lastFlushTime = now;
      }
    };

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushEngagement(false);
      } else {
        lastFlushTime = Date.now();
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushEngagement(true);
      } else {
        lastFlushTime = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (document.visibilityState === 'visible') {
        flushEngagement(true);
      }
    };
  }, [pathname]);

  return null;
}

function RouteSeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = resolveRouteSeo(pathname);
    const canonicalUrl = `${SITE_ORIGIN}${seo.canonicalPath === '/' ? '/' : seo.canonicalPath}`;
    const ogImage = seo.ogImage || DEFAULT_OG_IMAGE;

    document.title = seo.title;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', seo.description);
    upsertMeta('name', 'robots', seo.robots);
    upsertMeta('property', 'og:type', seo.ogType || 'website');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', seo.title);
    upsertMeta('property', 'og:description', seo.description);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('name', 'twitter:title', seo.title);
    upsertMeta('name', 'twitter:description', seo.description);
    upsertMeta('name', 'twitter:image', ogImage);

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const existingScript = document.getElementById('qicdock-route-jsonld');
    if (seo.jsonLd) {
      let scriptEl = existingScript as HTMLScriptElement | null;
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = 'qicdock-route-jsonld';
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(seo.jsonLd);
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [pathname]);

  return null;
}

interface ActiveStorefrontOfferState {
  active: boolean;
  offer: {
    id: string;
    name: string;
    headline: string;
    subheadline: string;
    buttonText: string;
    couponCode: string | null;
  } | null;
}

function StorefrontDiscountLayer({
  forceOpenTrigger,
  onOfferAvailabilityChange,
}: {
  forceOpenTrigger: number;
  onOfferAvailabilityChange?: (info: { active: boolean; name?: string }) => void;
}) {
  const { user, isLoading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [offerLoading, setOfferLoading] = useState(true);
  const [offerState, setOfferState] = useState<ActiveStorefrontOfferState>({
    active: true,
    offer: {
      id: 'default-fallback',
      name: 'Exclusive Offer',
      headline: DEFAULT_OFFER_HEADLINE,
      subheadline: DEFAULT_OFFER_SUBHEADLINE,
      buttonText: DEFAULT_OFFER_BUTTON_TEXT,
      couponCode: null,
    },
  });

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;

    const loadActiveOffer = async () => {
      setOfferLoading(true);
      try {
        const headers: Record<string, string> = {};
        if (user) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
        }
        const res = await fetch('/api/offers/active', { headers, cache: 'no-store' });
        if (!res.ok) {
          if (!cancelled) setOfferLoading(false);
          return;
        }
        const data = await res.json().catch(() => null);
        if (!cancelled && data && typeof data.active === 'boolean') {
          setOfferState({
            active: data.active,
            offer: data.offer || null,
          });
          onOfferAvailabilityChange?.({
            active: Boolean(data.active && data.offer),
            name: data.offer?.name,
          });
        }
      } catch {
        // Keep graceful fallback offer if network hiccups
      } finally {
        if (!cancelled) setOfferLoading(false);
      }
    };

    loadActiveOffer();
    return () => {
      cancelled = true;
    };
  }, [user?.id, isLoading]);

  const isExcludedRoute =
    pathname.startsWith('/admin_qicdock') ||
    pathname.startsWith('/admin_quickdoc') ||
    pathname === '/login' ||
    pathname === '/checkout' ||
    pathname === '/thank-you';

  const handleRequestLogin = (phone: string) => {
    navigate('/login', {
      state: {
        from: { pathname: pathname === '/login' ? '/' : pathname },
        fromOfferSheet: true,
        offerPhone: phone,
      },
    });
  };

  const handleDiscountUnlocked = (payload: DiscountUnlockedPayload) => {
    try {
      localStorage.setItem(DISCOUNT_UNLOCKED_CODE_KEY, payload.code);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('qicdockOfferUnlocked', { detail: payload }));
  };

  const activeOffer = offerState.active ? offerState.offer : null;

  return (
    <DiscountBottomSheet
      isLoggedIn={Boolean(user)}
      authLoading={isLoading}
      offerLoading={offerLoading}
      disabled={isExcludedRoute || !activeOffer}
      headline={activeOffer?.headline || DEFAULT_OFFER_HEADLINE}
      subheadline={activeOffer?.subheadline || DEFAULT_OFFER_SUBHEADLINE}
      buttonText={activeOffer?.buttonText || DEFAULT_OFFER_BUTTON_TEXT}
      rewardCode={activeOffer?.couponCode || DEFAULT_REWARD_COUPON_CODE}
      forceOpenTrigger={forceOpenTrigger}
      onRequestLogin={handleRequestLogin}
      onDiscountUnlocked={handleDiscountUnlocked}
    />
  );
}

export default function App() {
  const [discountSheetTrigger, setDiscountSheetTrigger] = useState(0);
  const [offerAvailability, setOfferAvailability] = useState<{ active: boolean; name?: string }>({
    active: true,
    name: 'Exclusive Offer',
  });

  return (
    <AuthProvider>
      <InventoryProvider>
        <BrowserRouter>
          <ScrollToTop />
          <RouteSeoManager />
          <div className="min-h-screen bg-[#F4F0E6] text-[#0A1E3F] flex flex-col font-['Ubuntu',sans-serif] selection:bg-[#0A1E3F] selection:text-[#F4F0E6]">
          <Header />
          <main className="flex-1 w-full overflow-x-clip">
            <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><div className="w-8 h-8 border-3 border-[#0A1E3F]/20 border-t-[#0A1E3F] rounded-full animate-spin" /></div>}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/thank-you" element={<ThankYouPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/category" element={<CategoriesPage />} />
                <Route path="/categories" element={<Navigate to="/category" replace />} />
                <Route path="/category/3-in-1-car-combo-25W-wireless-charger" element={<CarCombo />} />
                <Route path="/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands" element={<FiveInOneCombo />} />
                <Route path="/category/car-wireless-three-charger-combo" element={<Navigate to="/category/3-in-1-car-combo-25W-wireless-charger" replace />} />
                <Route path="/category/car-wireless-four-charger-combo" element={<Navigate to="/category/3-in-1-car-combo-25W-wireless-charger" replace />} />
                <Route path="/category/car-wireless-car-charger-combo" element={<CarCombo />} />
                <Route path="/category/car-combo" element={<Navigate to="/category/3-in-1-car-combo-25W-wireless-charger" replace />} />
                <Route path="/category/car-wireless-4-charger-combo" element={<Navigate to="/category/3-in-1-car-combo-25W-wireless-charger" replace />} />
                <Route path="/category/home-and-office-combo-25W-wireless-charger" element={<HomeOfficeCombo />} />
                <Route path="/category/home-and-office-combo–25W-wireless -charger" element={<HomeOfficeCombo />} />
                <Route path="/category/home-and-office-combo–25W-wireless-charger" element={<HomeOfficeCombo />} />
                <Route path="/category/home-and-office-combo-25W-wireless -charger" element={<HomeOfficeCombo />} />
                <Route path="/category/home-office" element={<Navigate to="/category/home-and-office-combo-25W-wireless-charger" replace />} />
                <Route path="/category/vehicle-specific" element={<VehicleSpecificSelectPage />} />
                <Route path="/category/vehicle-specific/Universal-wireless-charging-combo" element={<VehicleSpecific defaultCarId="universal" />} />
                <Route path="/category/vehicle-specific/Mahindra3XO-wireless-charging-combo" element={<VehicleSpecific defaultCarId="3xo" />} />
                <Route path="/category/vehicle-specific/Fronx-wireless-charging-combo" element={<VehicleSpecific defaultCarId="fronx" />} />
                <Route path="/category/vehicle-specific/Baleno-wireless-charging-combo" element={<VehicleSpecific defaultCarId="baleno" />} />
                <Route path="/category/vehicle-specific/Swift-wireless-charging-combo" element={<VehicleSpecific defaultCarId="swift" />} />
                <Route path="/category/vehicle-specific/Swfit-wireless-charging-combo" element={<VehicleSpecific defaultCarId="swift" />} />
                <Route path="/category/vehicle-specific/Dzire-wireless-charging-combo" element={<VehicleSpecific defaultCarId="dzire" />} />
                <Route path="/category/vehicle-specific/Ertiga-wireless-charging-combo" element={<VehicleSpecific defaultCarId="ertiga" />} />
                <Route path="/category/vehicle-specific/Taisor-wireless-charging-combo" element={<VehicleSpecific defaultCarId="taisor" />} />
                <Route path="/category/vehicle-specific/Glanza-wireless-charging-combo" element={<VehicleSpecific defaultCarId="glanza" />} />
                <Route path="/category/vehicle-specific/:carSlug" element={<VehicleSpecific />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/admin_qicdock" element={<AdminPage />} />
                <Route path="/admin_quickdoc" element={<AdminPage />} />
              </Routes>
            </Suspense>
          </main>
          <Footer
            onOpenDiscountSheet={
              offerAvailability.active ? () => setDiscountSheetTrigger(n => n + 1) : undefined
            }
            offerLabel={offerAvailability.name || 'Exclusive Offer'}
          />
          <BottomNav />
          <CarFinderChatbot />
          <StorefrontDiscountLayer
            forceOpenTrigger={discountSheetTrigger}
            onOfferAvailabilityChange={setOfferAvailability}
          />
        </div>
      </BrowserRouter>
      </InventoryProvider>
    </AuthProvider>
  );
}
