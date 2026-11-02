import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import HomePage from './pages/HomePage';
import CarFinderChatbot from './components/CarFinderChatbot';
import { AuthProvider } from './context/AuthContext';
import { InventoryProvider } from './context/InventoryContext';
import { trackPageView, trackHeartbeat } from './lib/analytics';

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

export default function App() {
  return (
    <AuthProvider>
      <InventoryProvider>
        <BrowserRouter>
          <ScrollToTop />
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
          <Footer />
          <BottomNav />
          <CarFinderChatbot />
        </div>
      </BrowserRouter>
      </InventoryProvider>
    </AuthProvider>
  );
}
