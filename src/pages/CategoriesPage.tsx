import { ShieldCheck, Layers, MonitorSmartphone, Car, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import fiveInOneImage from '../assets/images/5in1image.jpeg';
import mainCarousel2 from '../assets/images/main carousel 2 .png';
import homeOffice1 from '../assets/images/homeoffice1.jpeg';
import fronxEtcImg from '../assets/images/Fronx, Taisor, Glanza and Baleno.webp';
import WhatsAppChatButton from '../components/WhatsAppChatButton';

const categoriesData = [
  {
    productId: "car-combo-5in1",
    badgeText: "ULTIMATE BUNDLE",
    badgeIcon: Layers,
    title: "5 IN 1 CAR COMBO",
    description: "One charger, 5 stands, complete vehicle and workspace ecosystem. Keep your car, desk and home organised with a dedicated charging setup.",
    price: "₹2,634 Flat",
    savings: "Save ₹821",
    image: fiveInOneImage,
    link: "/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands"
  },
  {
    productId: "car-combo-3in1",
    badgeText: "COCKPIT READY",
    badgeIcon: Car,
    title: "3 IN 1 CAR COMBO",
    description: "One charger, three stands, multiple ways to charge. Keep your car more organised with a dedicated charging setup instead of loose cables and chargers moving around the cabin.",
    price: "₹2,335 Flat",
    savings: "Save ₹672",
    image: mainCarousel2,
    link: "/category/3-in-1-car-combo-25W-wireless-charger"
  },
  {
    productId: "home-office-combo",
    badgeText: "WORKSTATION",
    badgeIcon: MonitorSmartphone,
    title: "2-IN-1 HOME AND OFFICE COMBO",
    description: "One charger, two stands, multiple ways to charge. Keep your home and workspace organised with a 25W wireless charging pad that works seamlessly with both the Wall Stand and Table Stand, giving you convenient charging wherever you need it.",
    price: "₹2,335 Flat",
    savings: "Save ₹672",
    image: homeOffice1,
    link: "/category/home-and-office-combo-25W-wireless-charger"
  },
  {
    productId: "vehicle-specific-3xo",
    badgeText: "CUSTOM FIT",
    badgeIcon: Car,
    title: "VEHICLE SPECIFIC",
    description: "One charger, custom-fit console dock. Keep your car centre console organised and cable-free with a 25W wireless charging pad and a precision-engineered dock designed for your exact car model or universal fit.",
    price: "₹1,916 Flat",
    savings: "Save ₹655",
    image: fronxEtcImg,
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
            <span className="text-[#0A1E3F] font-bold">Category</span>
          </nav>

        </div>

        {/* Header */}
        <div className="text-center space-y-2 mb-6 md:mb-8">
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">
            Shop By <span className="text-[#0A1E3F]">Categories</span>
          </h1>
        </div>

        {/* Categories Grid (4 Category Divs - Centered & Compact Image Size) */}
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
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
                {/* Product Image Stage (Compact 1:1 Image Presentation - no top/bottom padding) */}
                <div className="w-full h-40 sm:h-44 md:h-48 bg-white/40 border-b border-[#E2DAC8] px-3 py-0 flex items-center justify-center overflow-hidden relative">
                  <img 
                    src={cat.image} 
                    alt={cat.title} 
                    loading="lazy"
                    decoding="async" 
                    className="max-h-full max-w-full aspect-square object-contain group-hover:scale-105 transition-transform duration-300 drop-shadow-xs" 
                  />
                  
                  {soldOut && (
                    <div className="absolute top-2.5 right-2.5">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-red-700 bg-red-100 px-2 py-0.5 rounded-none border border-red-300">
                        Sold Out
                      </span>
                    </div>
                  )}
                </div>

                {/* Content Section (Tight Spacing, No Extra Gaps) */}
                <div className="relative z-10 flex flex-col flex-1 justify-between p-3.5 sm:p-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-['Anton'] text-[#0A1E3F] uppercase tracking-wide group-hover:text-[#152B52] transition-colors mb-1.5 leading-snug">
                      {cat.title}
                    </h2>
                    <p className="text-gray-600 text-[11px] sm:text-xs leading-normal mb-2.5">
                      {cat.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E2DAC8] mt-auto flex flex-col gap-1.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[10px] sm:text-[11px] text-gray-600 uppercase tracking-wider block">Starting at</span>
                      <span className="text-sm sm:text-base font-['Anton'] text-[#0A1E3F] tracking-wide">{cat.price}</span>
                    </div>
                    <span className={`w-full text-center py-2 px-3 rounded-none font-bold text-[11px] sm:text-xs uppercase tracking-widest transition-all ${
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
              Not sure which Combo fits your requirements?
            </h3>
            <p className="text-gray-600 text-sm">
              Chat with our assistant to match your exact combo and add the combo directly to cart in seconds!
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              console.log('Opening assistant...');
              window.dispatchEvent(new CustomEvent('openCarFinderChatbot'));
            }}
            className="whitespace-nowrap px-6 py-3.5 rounded-none bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] font-bold text-xs uppercase tracking-widest transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[#EBE5D9]" />
            Qicdock Assistant
          </button>
        </div>

        {/* WhatsApp Floating Chat Button */}
        <WhatsAppChatButton />

      </div>
    </div>
  );
}
