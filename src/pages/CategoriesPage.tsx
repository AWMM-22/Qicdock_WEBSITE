import { ShieldCheck, Layers, MonitorSmartphone, Car, ArrowRight, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import centerMountTransparentImg from '../assets/images/center-mount-transparent.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import combinedImg from '../assets/images/3in1 copy.webp';

const categoriesData = [
  {
    productId: "five-in-one-combo",
    badgeText: "ULTIMATE BUNDLE",
    badgeIcon: Layers,
    title: "5 IN 1 CAR COMBO",
    subtitle: "Complete 5-Module Setup",
    description: "Universal 25W wireless charging pad with four versatile stands: AC vent, rear seat headrest, center console dock, and multi-position mounts.",
    price: "₹2,634 Flat",
    savings: "Save ₹821",
    image: combinedImg,
    link: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands"
  },
  {
    productId: "car-combo",
    badgeText: "COCKPIT READY",
    badgeIcon: Car,
    title: "3 IN 1 CAR COMBO",
    subtitle: "Front & Rear Passenger Charging",
    description: "Tailored automotive bundle including center console pad, 360° air vent clip, and rear passenger headrest bracket.",
    price: "₹2,335 Flat",
    savings: "Save ₹672",
    image: airVentImg,
    link: "/category/3-in-1-car-combo-25W-wireless-charger"
  },
  {
    productId: "home-office-combo",
    badgeText: "WORKSTATION",
    badgeIcon: MonitorSmartphone,
    title: "2-IN-1 HOME AND OFFICE COMBO",
    subtitle: "Desk Stand & Wall Mount",
    description: "High-stability weighted desktop dock paired with an ultra-slim flush wall bracket for clutter-free 25W fast wireless charging.",
    price: "₹2,335 Flat",
    savings: "Save ₹672",
    image: tableStandImg,
    link: "/category/home-and-office-combo-25W-wireless-charger"
  },
  {
    productId: "vehicle-specific",
    badgeText: "OEM INTEGRATION",
    badgeIcon: ShieldCheck,
    title: "CAR SPECIFIC",
    subtitle: "Precision Molded For Your Car",
    description: "Custom-fit wireless charging docks engineered specifically for Fronx, Baleno, Glanza, Ertiga, Swift, and more.",
    price: "₹2,098 Flat",
    savings: "100% Fit Guarantee",
    image: centerMountTransparentImg,
    link: "/category/vehicle-specific"
  }
];

export default function CategoriesPage() {
  const { isSoldOut } = useInventory();
  return (
    <div className="w-full py-2 sm:py-4 px-3 sm:px-6 lg:px-10 bg-[#F4F0E6] min-h-screen">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Compact Navigation Breadcrumb & Top Test Action */}
        <div className="mb-3 flex items-center justify-between flex-wrap gap-2">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[10px] sm:text-xs text-gray-600 leading-tight flex-wrap">
            <Link to="/" className="hover:text-[#0A1E3F] transition-colors">
              Home
            </Link>
            <span className="text-gray-400">/</span>
            <span className="text-[#0A1E3F] font-bold">Categories</span>
          </nav>

        </div>

        {/* Header */}
        <div className="text-center space-y-2 mb-6 md:mb-8">
          <span className="text-[#0A1E3F] text-[11px] sm:text-xs font-bold tracking-[0.2em] uppercase block">
            Automotive & Desk Charging Architecture
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">
            Shop By <span className="text-[#0A1E3F]">Categories</span>
          </h1>
          <p className="text-gray-600 text-xs sm:text-sm font-normal max-w-2xl mx-auto leading-relaxed">
            Choose from specialized 25W wireless charging combos and car-specific docks engineered for seamless automotive and workstation power.
          </p>

        </div>

        {/* Categories Grid (4 Category Divs) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {categoriesData.map((cat, idx) => {
            const soldOut = cat.productId ? isSoldOut(cat.productId) : false;
            return (
              <Link 
                to={cat.link} 
                key={idx} 
                className={`bg-[#FAF7F0] border-2 rounded-none overflow-hidden relative group transition-all duration-300 flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg ${
                  soldOut ? 'border-red-300 opacity-90' : 'border-[#0A1E3F]/40 hover:border-[#0A1E3F]'
                }`}
              >
                {/* Product Image Stage (Edge-to-Edge) */}
                <div className="w-full h-48 sm:h-56 bg-transparent border-b border-[#E2DAC8] p-0 flex items-center justify-center overflow-hidden relative">
                  <img 
                    src={cat.image} 
                    alt={cat.title} 
                    loading="lazy"
                    decoding="async" 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                  />
                  
                  {soldOut && (
                    <div className="absolute top-3 right-3">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-red-700 bg-red-100 px-2 py-1 rounded-none border border-red-300">
                        Sold Out
                      </span>
                    </div>
                  )}
                </div>

                {/* Content Section */}
                <div className="relative z-10 flex flex-col flex-1 justify-between p-4 sm:p-6">
                  <div>
                    <p className="text-[#0A1E3F] text-[10px] sm:text-xs font-semibold tracking-wider uppercase mb-1">
                      {cat.subtitle}
                    </p>
                    <h2 className="text-base sm:text-xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide group-hover:text-[#152B52] transition-colors mb-2 leading-tight">
                      {cat.title}
                    </h2>
                    <p className="text-gray-600 text-xs sm:text-sm leading-relaxed mb-4 line-clamp-2">
                      {cat.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2DAC8] mt-auto flex flex-col gap-2.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[10px] sm:text-xs text-gray-600 uppercase tracking-wider block">Starting at</span>
                      <span className="text-base sm:text-lg font-['Anton'] text-[#0A1E3F] tracking-wide">{cat.price}</span>
                    </div>
                    <span className={`w-full text-center py-2.5 px-4 rounded-none font-bold text-xs uppercase tracking-widest transition-all ${
                      soldOut 
                        ? 'bg-red-100 text-red-700 hover:bg-red-200' 
                        : 'bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6]'
                    }`}>
                      {soldOut ? 'View (Sold Out)' : 'Explore'}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Bottom Guarantee Banner */}
        <div className="mt-16 bg-[#FAF7F0] border-2 border-[#0A1E3F] rounded-none p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
          <div className="space-y-1">
            <h3 className="text-xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide">
              Not sure which setup fits your vehicle?
            </h3>
            <p className="text-gray-600 text-sm">
              Use our interactive Vehicle Compatibility Engine to filter by your exact car make, model, and year.
            </p>
          </div>
          <Link
            to="/#compatibility"
            className="whitespace-nowrap px-6 py-3.5 rounded-none bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] font-bold text-xs uppercase tracking-widest transition-all shadow-md"
          >
            Launch Vehicle Engine
          </Link>
        </div>

      </div>
    </div>
  );
}
