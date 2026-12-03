import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Share2, 
  ShoppingBag, 
  Plus, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  ChevronLeft,
  ChevronRight,
  X,
  Truck,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Zap,
  CheckCircle2,
  Video,
  Upload,
  Play,
  Star,
  Wind,
  ThermometerSnowflake,
  Smartphone,
  Layers,
  Award
} from 'lucide-react';
import { addToCart, getCartItems } from '../lib/cart';
import WhatsAppChatButton from '../components/WhatsAppChatButton';

import fiveInOneImage from '../assets/images/5in1image.jpeg';
import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import headrestMountImg from '../assets/images/headrest_mount.webp';
import fronxEtcImg from '../assets/images/Fronx, Taisor, Glanza and Baleno.webp';
import dzireSwiftImg from '../assets/images/Dzire and Swift.webp';
import ertigaImg from '../assets/images/Ertiga.webp';
import xuv3xoImg from '../assets/images/3XO.webp';
import combinedImg from '../assets/images/3in1 copy.webp';
import combined1Img from '../assets/images/homeoffice1.jpeg';
import mainCarousel4 from '../assets/images/main carousel 4.jpeg';
import mainCarousel5 from '../assets/images/homeoffice3.jpeg';
import mainCarousel6 from '../assets/images/wallstand_1.jpeg';
import wallStandImg from '../assets/images/wallstand.jpeg';
import tableStandImg from '../assets/images/tablestand.jpeg';
import homeOffice3 from '../assets/images/homeoffice3.jpeg';
import wallStand1Img from '../assets/images/wallstand_1.jpeg';
import tableStand1Img from '../assets/images/tablestand_1.jpeg';

// TOP CAROUSEL ITEMS
const TOP_CAROUSEL_ITEMS = [
  { type: 'video', src: '/videos/5-in1-video.mp4', alt: 'QICDOCK 5-in-1 Car Combo Video' },
  { type: 'image', src: mainCarousel5, alt: 'QICDOCK 5-in-1 Car Combo View 5' },
  { type: 'image', src: mainCarousel6, alt: 'QICDOCK 5-in-1 Car Combo View 6' },
  { type: 'image', src: wallStand1Img, alt: '5-in-1 Car Combo Wall Stand' },
  { type: 'image', src: tableStand1Img, alt: '5-in-1 Car Combo Table Stand' }
];

// CAR MODEL OPTIONS
interface CarOption {
  id: string;
  name: string;
  brand: string;
  yearRange: string;
  trayFit: string;
  imgThumb: string;
  plateImg: string;
  price: number;
  mrp: number;
}

const CAR_OPTIONS: CarOption[] = [
  {
    id: 'universal',
    name: 'Universal',
    brand: 'Universal Fit',
    yearRange: 'All Cars & Models',
    trayFit: 'Center Console Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 2634,
    mrp: 3455
  },
  {
    id: 'fronx',
    name: 'Fronx',
    brand: 'Maruti Suzuki',
    yearRange: '2023 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'baleno',
    name: 'Baleno',
    brand: 'Maruti Suzuki',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'swift',
    name: 'Swift',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'dzire',
    name: 'Dzire',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'ertiga',
    name: 'Ertiga',
    brand: 'Maruti Suzuki',
    yearRange: '2019 - 2025',
    trayFit: 'Cup-Holder Slot',
    imgThumb: ertigaImg,
    plateImg: ertigaImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'taisor',
    name: 'Taisor',
    brand: 'Toyota',
    yearRange: '2024 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: 'glanza',
    name: 'Glanza',
    brand: 'Toyota',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 3699,
    mrp: 4899
  },
  {
    id: '3xo',
    name: '3XO',
    brand: 'Mahindra XUV',
    yearRange: '2024 - 2025',
    trayFit: 'XUV Tray Fit',
    imgThumb: xuv3xoImg,
    plateImg: xuv3xoImg,
    price: 3699,
    mrp: 4899
  }
];

// MODULE OPTIONS (5 INCLUDED DOCKS)
interface ModuleOption {
  id: 'vent' | 'rear' | 'tray' | 'table' | 'wall';
  name: string;
  price: number;
  mrp: number;
  thumbImg: string;
  stageImg: string;
  slotStyles: { left: string; top: string; width: string; height: string; zIndex: number };
  description: string;
  features: string[];
  galleryImages: string[];
}

const MODULE_OPTIONS: ModuleOption[] = [
  {
    id: 'vent',
    name: 'AC Air Vent Mobile Stand',
    price: 499,
    mrp: 999,
    thumbImg: airVentImg,
    stageImg: airVentImg,
    slotStyles: { left: '160px', top: '340px', width: '210px', height: '210px', zIndex: 100 },
    description: 'A stable, secure mount for your car AC vent.',
    features: [
      '1. AC Airflow Cooling: Cool air from the AC vent helps manage heat buildup behind the charger, supporting consistent charging during navigation and long drives.',
      '2. Secure Vent Grip: Durable metal hook attachment holds the stand firmly onto compatible car vent slats, helping minimize movement and maintain stability on the road.',
      '3. 25W Wireless Charging: Powerful 25W magnetic wireless charging designed to meet applicable Qi standards, with easy phone alignment for compatible iPhones and Android devices.'
    ],
    galleryImages: [
      airVentImg,
      combinedImg
    ]
  },
  {
    id: 'rear',
    name: 'Rear Passenger Headrest Stand',
    price: 499,
    mrp: 999,
    thumbImg: headrestMountImg,
    stageImg: headrestMountImg,
    slotStyles: { left: '460px', top: '340px', width: '210px', height: '210px', zIndex: 99 },
    description: 'QICDOCK brings wireless charging to rear passengers with a dedicated headrest mount. Enjoy easy phone access, hands-free entertainment, and convenient 25W magnetic wireless charging throughout your journey.',
    features: [
      '1) Easy Access: One hand operation with easy phone access for convenient on the go.',
      '2) Secure Headrest Grip: Strong metal hook design attaches firmly to the headrest rod, holding the mount steady even on bumpy rides.',
      '3) Easy Install & Clean Setup: Installs quickly without tools and keeps the phone mounted neatly behind the seat for a clutter-free rear-seat experience.'
    ],
    galleryImages: [
      headrestMountImg,
      combinedImg
    ]
  },
  {
    id: 'tray',
    name: 'Universal Centre Console Dock',
    price: 500,
    mrp: 899,
    thumbImg: dzireSwiftImg,
    stageImg: dzireSwiftImg,
    slotStyles: { left: '300px', top: '510px', width: '220px', height: '220px', zIndex: 98 },
    description: 'Precision molded charging base engineered for the lower center console with non-slip silicone backing and factory OEM dashboard finish.',
    features: [
      'Direct OEM console fitment with zero rattle or slide during acceleration',
      'Dual-coil 25W Qi2 fast charging architecture with thermal management',
      'Copper dissipation core keeps device cool during continuous GPS navigation',
      'Includes stealth low-profile Type-C power connector for clean cabin wiring'
    ],
    galleryImages: [
      dzireSwiftImg,
      combinedImg
    ]
  },
  {
    id: 'table',
    name: 'Table Stand',
    price: 499,
    mrp: 999,
    thumbImg: tableStandImg,
    stageImg: tableStandImg,
    slotStyles: { left: '460px', top: '340px', width: '210px', height: '210px', zIndex: 99 },
    description: 'Place the QicDock pad on your desk, bedside table or workspace for a convenient upright charging setup that keeps your phone visible and accessible.',
    features: [
      '1. Convenient: Place the QicDock pad on your desk, bedside table or workspace for a convenient upright charging setup that keeps your phone visible and accessible.',
      '2. 25W Wireless Charging: Powerful 25W magnetic wireless charging designed to meet applicable Qi standards, with easy phone alignment for compatible iPhones and Android devices.'
    ],
    galleryImages: [
      tableStandImg,
      homeOffice3
    ]
  },
  {
    id: 'wall',
    name: 'Wall Stand',
    price: 499,
    mrp: 999,
    thumbImg: wallStandImg,
    stageImg: wallStandImg,
    slotStyles: { left: '160px', top: '340px', width: '210px', height: '210px', zIndex: 100 },
    description: 'A stable, secure mount for your wall.',
    features: [
      '1. Space-Saving Design: Free up your desk and bedside table by keeping your phone neatly mounted on the wall.',
      '2. 25W Wireless Charging: Powerful 25W magnetic wireless charging designed to meet applicable Qi standards, with easy phone alignment for compatible iPhones and Android devices.'
    ],
    galleryImages: [
      wallStandImg,
      homeOffice3
    ]
  }
];

const TECHNICAL_SPECS = [
  { label: 'Wireless Protocol', value: 'Qi Standards' },
  { label: 'Power Output', value: '25W Peak Wireless Fast Charging' },
  { label: 'Input Interface', value: 'USB Type-C' },
  { label: 'Power Input', value: '12 Volts / 3 Amps' },
  { label: 'Materials', value: 'Aluminium, ABS (Plastic), Mild Steel' },
  { label: 'Warranty', value: '6 Month Warranty' }
];

const WHATS_IN_THE_BOX = [
  '1x 25W Qi2 Fast Wireless Charging Pad / Dock',
  '1x Precision-Fit / Universal Car Centre Console Dock',
  '1x AC Air Vent Mount',
  '1x Backseat Passenger Headrest Mount',
  '1x Table Stand Mount',
  '1x Wall Stand Mount',
  '1x Manual'
];

const FAQ_ITEMS = [
  {
    q: 'What is the 5-in-1 Car Combo 25W Wireless Charger Ecosystem?',
    a: 'The QicDock 5-in-1 Car Combo features a 25W Wireless Charger + 4 versatile stands (AC Air Vent Mobile Stand, Rear Passenger Headrest Stand, Universal Centre Console Dock, Table Stand, and Wall Stand) for complete vehicle, home, and office coverage.'
  },
  {
    q: 'What comes in the box with the 5-in-1 Car Combo?',
    a: 'The package contains: (1) 25W Wireless Charging Pad, (2) AC Air Vent Mobile Stand, (3) Rear Passenger Headrest Stand, (4) Centre Console Dock, (5) Table Stand Mount, (6) Wall Stand Mount, and (7) User Manual.'
  },
  {
    q: 'Will the custom console dock fit my specific car model?',
    a: 'Yes! When configuring your combo, you select your car or choose universal. Each dock is precision-molded for your specific vehicle console or universal fit to drop snugly into place without adhesives or drilling.'
  },
  {
    q: 'Which phone models are compatible?',
    a: 'Supports Apple iPhones (12 through 18 Pro Max/Pro/Plus/mini/Air series), Samsung Galaxy, Google Pixel, and other Qi-standard compatible smartphones. Note: Some phones require an external magnetic case for optimal alignment.'
  }
];

export default function FiveInOneCarCombo() {
  const navigate = useNavigate();

  const [selectedCarId, setSelectedCarId] = useState<string>('universal');
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(['vent', 'rear', 'tray', 'table', 'wall']);
  const [cartCount, setCartCount] = useState<number>(0);

  const [ventVideoUrl, setVentVideoUrl] = useState<string>('/videos/car-vent-stand.mp4');
  const [ventVideoError, setVentVideoError] = useState<boolean>(false);
  const [rearVideoUrl, setRearVideoUrl] = useState<string>('/videos/rear-seat-mount.mp4');
  const [rearVideoError, setRearVideoError] = useState<boolean>(false);
  const [trayVideoUrl, setTrayVideoUrl] = useState<string>('/videos/console video.mp4');
  const [trayVideoError, setTrayVideoError] = useState<boolean>(false);
  const [wallVideoUrl, setWallVideoUrl] = useState<string>('/videos/wall-stand.mp4');
  const [wallVideoError, setWallVideoError] = useState<boolean>(false);
  const [tableVideoUrl, setTableVideoUrl] = useState<string>('/videos/table-stand.mp4');
  const [tableVideoError, setTableVideoError] = useState<boolean>(false);

  const [openSpecs, setOpenSpecs] = useState<boolean>(false);
  const [openDelivery, setOpenDelivery] = useState<boolean>(false);
  const carScrollRef = useRef<HTMLDivElement>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const [videoUrl, setVideoUrl] = useState<string>('/videos/car-combo-video.mp4');
  const [videoError, setVideoError] = useState<boolean>(false);
  const [isPastVideo, setIsPastVideo] = useState<boolean>(false);
  const [isVideoHovered, setIsVideoHovered] = useState<boolean>(false);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);

  const [topCarouselIdx, setTopCarouselIdx] = useState<number>(0);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    if (distance > 40) {
      setTopCarouselIdx((prev) => (prev + 1) % TOP_CAROUSEL_ITEMS.length);
    } else if (distance < -40) {
      setTopCarouselIdx((prev) => (prev - 1 + TOP_CAROUSEL_ITEMS.length) % TOP_CAROUSEL_ITEMS.length);
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  useEffect(() => {
    const videoEl = mainVideoRef.current;
    if (!videoEl) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
    }, { threshold: 0.15 });
    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [videoUrl]);

  useEffect(() => {
    const checkScrollPosition = () => {
      if (!videoSectionRef.current) return;
      const rect = videoSectionRef.current.getBoundingClientRect();
      setIsPastVideo(rect.top <= window.innerHeight);
    };
    window.addEventListener('scroll', checkScrollPosition, { passive: true });
    window.addEventListener('resize', checkScrollPosition, { passive: true });
    checkScrollPosition();
    return () => {
      window.removeEventListener('scroll', checkScrollPosition);
      window.removeEventListener('resize', checkScrollPosition);
    };
  }, []);

  const shouldHideTopImage = isPastVideo || isVideoHovered;

  const [activeModalModule, setActiveModalModule] = useState<ModuleOption | null>(null);
  const [activeModalImageIdx, setActiveModalImageIdx] = useState<number>(0);
  const [addedToast, setAddedToast] = useState<boolean>(false);

  useEffect(() => {
    const updateCount = () => {
      const items = getCartItems();
      const count = items.reduce((acc, i) => acc + (i.quantity || 1), 0);
      setCartCount(count);
    };
    updateCount();
    window.addEventListener('cartUpdated', updateCount);
    return () => window.removeEventListener('cartUpdated', updateCount);
  }, []);

  const currentCar = useMemo(() => {
    return CAR_OPTIONS.find(c => c.id === selectedCarId) || CAR_OPTIONS[0];
  }, [selectedCarId]);

  const handleToggleModule = (moduleId: string) => {
    if (selectedModuleIds.includes(moduleId)) {
      if (selectedModuleIds.length > 1) {
        setSelectedModuleIds(selectedModuleIds.filter(id => id !== moduleId));
      }
    } else {
      setSelectedModuleIds([...selectedModuleIds, moduleId]);
    }
  };

  const totalPrice = useMemo(() => currentCar.price, [currentCar]);
  const totalMrp = useMemo(() => currentCar.mrp, [currentCar]);
  const discountPercent = useMemo(() => {
    if (totalMrp <= totalPrice) return 0;
    return Math.round(((totalMrp - totalPrice) / totalMrp) * 100);
  }, [totalPrice, totalMrp]);

  const handleAddToCart = () => {
    const selectedNames = selectedModuleIds
      .map(id => {
        if (id === 'tray') {
          return currentCar.id === 'universal'
            ? 'Universal Centre Console Dock'
            : `${currentCar.name} Centre Console Dock`;
        }
        return MODULE_OPTIONS.find(m => m.id === id)?.name;
      })
      .filter(Boolean)
      .join(', ');

    addToCart({
      id: `car-combo-5in1-${currentCar.id}-${selectedModuleIds.sort().join('-')}`,
      name: `5-in-1 Car Combo – 25W Wireless Charger | Charging Pad + 4 Stands`,
      price: totalPrice,
      originalPrice: totalMrp,
      image: currentCar.imgThumb,
      quantity: 1,
      variant: `${currentCar.name} (${currentCar.brand}) with ${selectedNames || '5-in-1 Full Ecosystem'}`
    });

    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3000);
  };

  return (
    <div className="w-full min-h-screen bg-[#F4F0E6] text-[#0A1E3F] font-sans antialiased selection:bg-[#0A1E3F] selection:text-[#F4F0E6]">
      {addedToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:top-6 md:right-6 z-50 bg-[#0A1E3F] text-[#F4F0E6] px-5 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-fade-in text-sm font-semibold">
          <Check className="w-4 h-4 text-[#F4F0E6]" />
          <span>Added 5-in-1 Car Combo to your bag!</span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row w-full max-w-[1720px] mx-auto min-h-screen relative">
        {/* Left Stage */}
        <div className={`w-full lg:w-1/2 relative lg:sticky lg:top-12 lg:self-start bg-[#F4F0E6] border-b lg:border-b-0 lg:border-r border-[#0A1E3F]/10 flex flex-col z-20 overflow-hidden p-0 m-0 transition-all duration-500 ease-in-out ${
          shouldHideTopImage ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
        }`}>
          <div className="w-full px-3 py-1 text-[10px] font-medium text-[#0A1E3F]/70 flex items-center gap-1 bg-[#F4F0E6] border-b border-[#0A1E3F]/10 select-none">
            <span onClick={() => navigate('/')} className="hover:underline cursor-pointer">Home</span>
            <span>/</span>
            <span onClick={() => navigate('/category')} className="hover:underline cursor-pointer">Category</span>
            <span>/</span>
            <span className="text-[#0A1E3F] font-semibold">5-in-1 Car Combo</span>
          </div>

          <div 
            className="relative w-full h-[35vh] sm:h-[45vh] lg:h-[calc(100vh-12rem)] flex items-center justify-center p-0 m-0 overflow-hidden bg-[#F4F0E6] select-none"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div 
              className="w-full h-full flex transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${topCarouselIdx * 100}%)` }}
            >
              {TOP_CAROUSEL_ITEMS.map((item, idx) => (
                <div key={idx} className="w-full h-full min-w-full shrink-0 flex items-center justify-center p-0 m-0">
                  {item.type === 'video' ? (
                    <video className="w-full h-full object-contain block m-0 p-0 bg-[#F4F0E6] scale-110 transform transition-transform" autoPlay muted loop playsInline preload="auto" disablePictureInPicture>
                      <source src={item.src} type="video/mp4" />
                    </video>
                  ) : (
                    <img src={item.src} alt={item.alt} className="w-full h-full object-contain filter drop-shadow-md select-none p-0 m-0 block scale-110 transform transition-transform" loading={idx === 0 ? "eager" : "lazy"} fetchPriority={idx === 0 ? "high" : "low"} decoding={idx === 0 ? "sync" : "async"} />
                  )}
                </div>
              ))}
            </div>

            <button type="button" onClick={() => setTopCarouselIdx((prev) => (prev - 1 + TOP_CAROUSEL_ITEMS.length) % TOP_CAROUSEL_ITEMS.length)} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setTopCarouselIdx((prev) => (prev + 1) % TOP_CAROUSEL_ITEMS.length)} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 px-2 py-1 rounded-full bg-[#0A1E3F]/10 backdrop-blur-xs">
              {TOP_CAROUSEL_ITEMS.map((_, idx) => (
                <button key={idx} type="button" onClick={() => setTopCarouselIdx(idx)} className={`h-1.5 sm:h-2 rounded-full transition-all cursor-pointer ${topCarouselIdx === idx ? 'w-4 sm:w-5 bg-[#0A1E3F]' : 'w-1.5 sm:w-2 bg-[#0A1E3F]/35 hover:bg-[#0A1E3F]/60'}`} />
              ))}
            </div>
          </div>
        </div>

        {/* Right Configurator Controls */}
        <div className="w-full lg:w-1/2 flex flex-col justify-between px-3 sm:px-6 lg:px-10 pt-3 sm:pt-5 pb-2 sm:pb-2 lg:pb-2 bg-[#F4F0E6]">
          <div className="max-w-[620px] mx-auto w-full space-y-3 sm:space-y-4">
            
            <div className="border-b border-[#0A1E3F]/15 pb-2 sm:pb-3">
              <h1 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1">
                5-in-1 Car Combo – 25W Wireless Charger | Charging Pad + 4 Stands
              </h1>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-xl sm:text-2xl font-extrabold text-[#0A1E3F] tracking-tight leading-none">
                  ₹{totalPrice.toLocaleString('en-IN')}
                </span>
                <span className="text-xs sm:text-sm text-[#0A1E3F]/50 line-through font-normal">
                  ₹{totalMrp.toLocaleString('en-IN')}
                </span>
                {discountPercent > 0 && (
                  <span className="text-[10px] sm:text-xs font-bold text-[#0A1E3F] bg-[#0A1E3F]/10 px-1.5 py-0.5 rounded leading-none">
                    {discountPercent}% OFF
                  </span>
                )}
                <span className="text-[10px] text-[#0A1E3F]/60 font-medium ml-1">(Incl. all taxes)</span>
              </div>
            </div>

            {/* Select Car */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0A1E3F] my-0">
                  Choose <span className="text-[#0A1E3F]">Car Console</span> Dock Type
                </h2>
                <button type="button" onClick={() => carScrollRef.current?.scrollBy({ left: 240, behavior: 'smooth' })} className="w-7 h-7 flex items-center justify-center rounded-full bg-[#0A1E3F]/10 text-[#0A1E3F] hover:bg-[#0A1E3F]/20 transition cursor-pointer">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="relative group">
                <div ref={carScrollRef} className="flex gap-2 overflow-x-auto pb-1.5 pt-0.5 scroll-smooth no-scrollbar scrollbar-none snap-x snap-mandatory" style={{ WebkitOverflowScrolling: 'touch' }}>
                  {CAR_OPTIONS.map(car => {
                    const isSelected = selectedCarId === car.id;
                    return (
                      <button type="button" key={car.id} onClick={() => setSelectedCarId(car.id)} className={`cursor-pointer shrink-0 snap-start w-[116px] min-w-[116px] flex flex-col rounded-[6px] select-none text-left transition-all ${isSelected ? 'shadow-sm' : ''}`}>
                        <div className={`w-full p-2 h-[58px] flex flex-col justify-between rounded-t-[6px] bg-[#FAF7F2] ${isSelected ? 'border-t-2 border-x-2 border-[#0A1E3F] bg-[#0A1E3F]/8' : 'border-[1.5px] border-b-[0.75px] border-[#0A1E3F]'}`}>
                          <div className="flex items-center justify-between w-full">
                            <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-[#0A1E3F] text-[#F4F0E6]' : 'border border-[#0A1E3F]/25 bg-[#EFEAE1]'}`}>
                              {isSelected && <Check className="w-2 h-2 stroke-[3]" />}
                            </div>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] font-normal text-[#0A1E3F]/70 leading-tight truncate">{car.brand}</span>
                            <span className="text-[12px] font-bold text-[#0A1E3F] leading-tight truncate">{car.name}</span>
                          </div>
                        </div>
                        <div className={`w-full h-[24px] px-2 flex items-center rounded-b-[6px] bg-[#FAF7F2] ${isSelected ? 'border-b-2 border-x-2 border-t border-[#0A1E3F] bg-[#0A1E3F]/12' : 'border-[1.5px] border-t-0 border-[#0A1E3F]'}`}>
                          <span className="w-full text-right text-[9px] font-bold text-[#0A1E3F]/60 uppercase tracking-wider">{car.id === 'universal' ? '15cm x 8cm' : 'Customized'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Modules Included: Exactly 5 DIVS */}
            <section className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#0A1E3F] my-0">
                  Modules Included
                </h2>
                <span className="text-[11px] sm:text-xs font-semibold text-[#0A1E3F]/70">
                  {selectedModuleIds.length} of {MODULE_OPTIONS.length} Added
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed">
                <strong className="font-bold text-[#0A1E3F]">One charger, 4 stands, complete vehicle & workspace ecosystem.</strong> Keep your car, desk, and home organised with a dedicated charging setup.
              </p>

              {/* Module Cards Stack (5 Cards: Vent, Rear, Tray, Table Stand, Wall Stand) */}
              <div className="flex flex-col space-y-2.5 sm:space-y-3 w-full">
                {MODULE_OPTIONS.map(mod => {
                  const isSelected = selectedModuleIds.includes(mod.id);
                  const displayModName = mod.id === 'tray'
                    ? (currentCar.id === 'universal' ? 'Universal Centre Console Dock' : `${currentCar.name} Centre Console Dock`)
                    : mod.name;
                  const displayThumbImg = mod.id === 'tray' ? (currentCar.imgThumb || mod.thumbImg) : mod.thumbImg;
                  const moduleDesc = 
                    mod.id === 'vent' ? 'Keep your phone easily visible and within reach at the front of the car. The vent-mounted design makes it convenient for everyday driving and navigation.' :
                    mod.id === 'rear' ? 'Give rear passengers their own convenient charging position, keeping a phone accessible and charged during longer drives and road trips.' :
                    mod.id === 'tray' ? 'Designed to fit a wide range of car centre consoles with easy one-hand operation. Use it docked or simply pull up and slide right to undock the charger for handheld use.' :
                    mod.id === 'table' ? 'Keep your phone elevated and visible on your desk for easy video calls, notification checks and upright magnetic charging.' :
                    'Mount your phone cleanly on the wall next to your bed or workspace for a dedicated charging station without clutter.';

                  return (
                    <div
                      key={mod.id}
                      className={`w-full p-2.5 sm:p-3 rounded-lg transition-all bg-[#FAF7F2] shadow-2xs flex items-center gap-2.5 sm:gap-3 ${
                        (mod.id === 'wall' || mod.id === 'table')
                          ? 'border-2 border-[#0A1E3F] bg-[#0A1E3F]/8 shadow-sm ring-1 ring-[#0A1E3F]'
                          : isSelected 
                            ? 'border-2 border-[#0A1E3F] bg-[#0A1E3F]/8 shadow-sm ring-1 ring-[#0A1E3F]' 
                            : 'border-[1.5px] border-[#0A1E3F] hover:bg-[#0A1E3F]/5'
                      }`}
                    >
                      {/* Left Thumbnail Box */}
                      <div 
                        onClick={() => {
                          setActiveModalModule({ ...mod, name: displayModName, thumbImg: displayThumbImg });
                          setActiveModalImageIdx(0);
                        }}
                        className="w-[75px] h-[75px] min-w-[75px] rounded-md bg-transparent border border-[#0A1E3F]/10 flex items-center justify-center p-0 m-0 overflow-hidden cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
                        title="Click to view full module details"
                      >
                        <img 
                          src={displayThumbImg} 
                          alt={displayModName}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-center p-0 m-0 block"
                        />
                      </div>

                      {/* Right Content Area */}
                      <div className="flex-1 min-w-0 flex flex-col">
                        <p className="text-[13px] sm:text-[14px] font-bold leading-snug text-[#0A1E3F]">
                          {displayModName}
                        </p>
                        <p className="text-[11px] sm:text-[12px] text-[#0A1E3F]/75 leading-relaxed mt-1">
                          {moduleDesc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Desktop Add to Cart */}
            <div className="hidden lg:block pt-1.5">
              <button type="button" onClick={handleAddToCart} className="w-full h-[48px] bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] font-bold text-xs uppercase tracking-wider rounded-md shadow-sm flex items-center justify-center gap-2 transition cursor-pointer">
                <span>ADD TO CART</span>
                <span>-</span>
                <span>₹{totalPrice.toLocaleString('en-IN')}</span>
              </button>
            </div>

            {/* Accordions */}
            <div className="space-y-2 pt-2 border-t border-gray-200">
              <div className="border-b border-[#0A1E3F]/15 pb-2.5">
                <button type="button" onClick={() => setOpenSpecs(!openSpecs)} className="w-full flex items-center justify-between text-left text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#0A1E3F] py-1 cursor-pointer">
                  <span>Technical Specifications</span>
                  {openSpecs ? <ChevronUp className="w-4 h-4 text-[#0A1E3F]/60" /> : <ChevronDown className="w-4 h-4 text-[#0A1E3F]/60" />}
                </button>
                {openSpecs && (
                  <div className="mt-2 text-xs sm:text-[13px] text-[#0A1E3F]/80 space-y-3 leading-relaxed">
                    <div className="border border-[#0A1E3F]/15 rounded-md divide-y divide-[#0A1E3F]/10 overflow-hidden bg-[#FAF7F2]">
                      {TECHNICAL_SPECS.map((spec, sIdx) => (
                        <div key={sIdx} className="grid grid-cols-2 p-2 text-[11px] sm:text-xs">
                          <span className="font-semibold text-[#0A1E3F]/80">{spec.label}</span>
                          <span className="text-[#0A1E3F]">{spec.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-b border-[#0A1E3F]/15 pb-2.5">
                <button type="button" onClick={() => setOpenDelivery(!openDelivery)} className="w-full flex items-center justify-between text-left text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#0A1E3F] py-1 cursor-pointer">
                  <span>Delivery Time & Returns</span>
                  {openDelivery ? <ChevronUp className="w-4 h-4 text-[#0A1E3F]/60" /> : <ChevronDown className="w-4 h-4 text-[#0A1E3F]/60" />}
                </button>
                {openDelivery && (
                  <div className="mt-2 text-xs sm:text-[13px] text-[#0A1E3F]/80 space-y-2.5 leading-relaxed">
                    <div>
                      <h5 className="font-bold text-[#0A1E3F] text-xs uppercase tracking-wider">DELIVERY</h5>
                      <p>Orders will be dispatched within 2–3 business days after order confirmation.</p>
                    </div>
                    <div>
                      <h5 className="font-bold text-[#0A1E3F] text-xs uppercase tracking-wider">RETURNS & REPLACEMENT</h5>
                      <p>6 Month Warranty and 7-day return policy.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Trust Badges */}
            <div className="bg-[#FAF7F2] border border-[#0A1E3F]/15 rounded-lg p-3 my-2 shadow-2xs">
              <div className="grid grid-cols-3 gap-2 text-center divide-x divide-[#0A1E3F]/15">
                <div className="flex flex-col items-center justify-center p-1 space-y-1">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Truck className="w-4 h-4" /></div>
                  <span className="text-[11px] font-bold text-[#0A1E3F]">Quick Delivery</span>
                  <span className="text-[9px] text-[#0A1E3F]/60">within 3 Days Dispatch</span>
                </div>
                <div className="flex flex-col items-center justify-center p-1 space-y-1 pl-2">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><RotateCcw className="w-4 h-4" /></div>
                  <span className="text-[11px] font-bold text-[#0A1E3F]">Easy Returns</span>
                  <span className="text-[9px] text-[#0A1E3F]/60">6 Month Warranty</span>
                </div>
                <div className="flex flex-col items-center justify-center p-1 space-y-1 pl-2">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><ShieldCheck className="w-4 h-4" /></div>
                  <span className="text-[11px] font-bold text-[#0A1E3F]">Quality Assured</span>
                  <span className="text-[9px] text-[#0A1E3F]/60">Qi2 Standards</span>
                </div>
              </div>
            </div>

            {/* Below Trust Badges: Video Section & All sections */}
            <div 
              ref={videoSectionRef}
              onMouseEnter={() => setIsVideoHovered(true)}
              onMouseLeave={() => setIsVideoHovered(false)}
              className="w-screen relative left-1/2 -translate-x-1/2 mt-4 mb-0 bg-black overflow-hidden shadow-sm select-none"
            >
              {!videoError ? (
                <div className="relative w-full bg-black flex flex-col items-center justify-center">
                  <video
                    ref={mainVideoRef}
                    key={videoUrl}
                    className="w-full h-auto max-h-[85vh] min-h-[220px] object-cover sm:object-contain mx-auto block bg-black"
                    muted
                    loop
                    playsInline
                    preload="auto"
                    disablePictureInPicture
                    onError={() => setVideoError(true)}
                  >
                    <source src={videoUrl} type="video/mp4" />
                  </video>
                </div>
              ) : (
                <div className="w-full py-12 px-4 bg-gradient-to-b from-[#0A1E3F] via-[#112D5E] to-black text-white text-center flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white">
                    <Video className="w-7 h-7" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-wide">
                    5-in-1 Car Combo – 25W Fast Wireless Charger in Action
                  </h3>
                </div>
              )}
            </div>

            {/* Ecosystem Section */}
            <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-4 sm:p-5 my-4 shadow-2xs">
              <div className="space-y-1.5 text-left">
                <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#0A1E3F] tracking-tight leading-snug my-0">
                  QICDOCK 5-in-1 Car Combo – One Charger, Four Mounting Options, Complete Ecosystem
                </h3>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed my-0">
                  Experience effortless charging with the QICDOCK 5-in-1 Car Combo, combining a powerful 25W magnetic wireless charger with 4 adaptable mounting solutions for both your car, work desk, and bedside.
                </p>
              </div>
            </div>

            {/* COMBINED-1 IMAGE */}
            <div className="w-screen relative left-1/2 -translate-x-1/2 m-0 p-0 overflow-hidden select-none bg-black">
              <img src={combined1Img} alt="5-in-1 Combo Ecosystem" className="w-full h-auto block m-0 p-0 object-cover" loading="lazy" decoding="async" />
            </div>

            {/* Section 1: AC Air Vent */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  AC Air Vent Mobile Stand
                </h2>
                <p className="text-xs sm:text-sm font-normal uppercase tracking-wider text-[#0A1E3F]/80 leading-snug my-0 text-left">
                  COOLER AIR. BETTER CHARGING.
                </p>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  Positioned right at your car’s AC vent, QICDOCK benefits from cool airflow to help reduce heat buildup and support consistent wireless charging performance.
                </p>
              </div>

              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                <video className="w-full h-full object-cover mx-auto block bg-black" autoPlay muted loop playsInline preload="auto" disablePictureInPicture>
                  <source src="/videos/car-vent-stand.mp4" type="video/mp4" />
                </video>
              </div>

              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Wind className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">AC Airflow Cooling</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Cool air from the AC vent helps manage heat buildup behind the charger.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><ShieldCheck className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Secure Vent Grip</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Durable metal hook attachment holds the stand firmly onto vent slats.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Zap className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">25W Wireless Charging</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Powerful 25W magnetic wireless charging designed to meet Qi standards.</p>
                </div>
              </div>
            </section>

            {/* Section 2: Rear Passenger Headrest Stand */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Rear Passenger Headrest Stand
                </h2>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  QICDOCK brings wireless charging to rear passengers with dedicated headrest mounts. Enjoy easy phone access and convenient 25W magnetic wireless charging.
                </p>
              </div>

              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                <video className="w-full h-full object-cover mx-auto block bg-black" autoPlay muted loop playsInline preload="auto" disablePictureInPicture>
                  <source src="/videos/rear-seat-mount.mp4" type="video/mp4" />
                </video>
              </div>

              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Smartphone className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Easy Access</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">One hand operation with easy phone access on the go.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><ShieldCheck className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Secure Grip</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Strong metal hook design attaches firmly to headrest rods.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Zap className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Easy Install</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Installs quickly without tools for a clutter-free rear-seat experience.</p>
                </div>
              </div>
            </section>

            {/* Section 3: Vehicle-Specific Console Dock Tray */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Vehicle-Specific Console Dock Tray
                </h2>
                <p className="text-xs sm:text-sm font-normal uppercase tracking-wider text-[#0A1E3F]/80 leading-snug my-0 text-left">
                  LESS CLUTTER. MORE CONVENIENCE.
                </p>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  Say goodbye to messy cables. QICDOCK keeps your charging setup neat, organised, and securely positioned in the centre console.
                </p>
              </div>

              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                <video className="w-full h-full object-cover mx-auto block bg-black" autoPlay muted loop playsInline preload="auto" disablePictureInPicture>
                  <source src="/videos/console video.mp4" type="video/mp4" />
                </video>
              </div>

              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Smartphone className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Console Placement</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Keeps your phone within easy reach on the centre console.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><ShieldCheck className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Stable & Secure</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Provides a firm, reliable base on bumpy roads.</p>
                </div>
                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]"><Layers className="w-3.5 h-3.5" /></div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F]">Car Compatibility</h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 m-0">Choose from Universal or car-specific dock variants.</p>
                </div>
              </div>
            </section>

            {/* Section 4: Wall Stand (copied from Home & Office Combo) */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Wall Stand
                </h2>
                <p className="text-xs sm:text-sm font-normal uppercase tracking-wider text-[#0A1E3F]/80 leading-snug my-0 text-left">
                  SAVE SPACE. CHARGE SMARTER.
                </p>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  Keep your phone securely mounted on the wall while charging. QICDOCK's Wall Stand creates a dedicated charging spot without occupying valuable desk or table space.
                </p>
              </div>

              {/* Video / Photo for Wall Stand */}
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                {!wallVideoError ? (
                  <div className="relative w-full h-full bg-[#0A1E3F] flex flex-col items-center justify-center">
                    <video
                      key={wallVideoUrl}
                      className="w-full h-full object-cover mx-auto block bg-black"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="auto"
                      disablePictureInPicture
                      onError={() => setWallVideoError(true)}
                    >
                      <source src={wallVideoUrl} type="video/mp4" />
                      <source src="/videos/wall-stand.mp4" type="video/mp4" />
                    </video>
                  </div>
                ) : (
                  <div className="relative w-full h-full bg-black">
                    <img 
                      src={wallStandImg} 
                      alt="Wall Stand in Action"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Single div container holding all 3 features in a row */}
              <div className="bg-[#FAF7F2] border-2 border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Space-Saving Design
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Free up your desk and bedside table by keeping your phone neatly mounted on the wall.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Easy Phone Access
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Keep your phone visible and within reach for notifications, calls, and everyday use.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    25W Wireless Charging
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Works with QICDOCK's 25W magnetic wireless charging pad for easy charging with compatible iPhones.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 5: Table Stand (copied from Home & Office Combo) */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Table Stand
                </h2>
                <p className="text-xs sm:text-sm font-normal uppercase tracking-wider text-[#0A1E3F]/80 leading-snug my-0 text-left">
                  WORK SMARTER. CHARGE EASIER.
                </p>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  Keep your phone upright and within easy reach while charging. QICDOCK's Table Stand creates a dedicated charging spot on your desk, bedside table, or workspace without interrupting your daily routine.
                </p>
              </div>

              {/* Video / Photo for Table Stand */}
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                {!tableVideoError ? (
                  <div className="relative w-full h-full bg-[#0A1E3F] flex flex-col items-center justify-center">
                    <video
                      key={tableVideoUrl}
                      className="w-full h-full object-cover mx-auto block bg-black"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="auto"
                      disablePictureInPicture
                      onError={() => setTableVideoError(true)}
                    >
                      <source src={tableVideoUrl} type="video/mp4" />
                      <source src="/videos/table-stand.mp4" type="video/mp4" />
                    </video>
                  </div>
                ) : (
                  <div className="relative w-full h-full bg-black">
                    <img 
                      src={tableStandImg} 
                      alt="Table Stand in Action"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Single div container holding all 3 features in a row */}
              <div className="bg-[#FAF7F2] border-2 border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Upright Viewing
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Keeps your phone at a comfortable angle for checking notifications, calls, and everyday use.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Desk-Friendly Design
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    A compact setup that fits neatly into your workspace while keeping your desk organised.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Hands-Free Accessibility
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Stay focused on your work while keeping your phone securely positioned and easy to view without constantly picking it up.
                  </p>
                </div>
              </div>
            </section>

            {/* FAQs */}
            <section className="pt-0 pb-0 border-t border-[#0A1E3F]/15">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm sm:text-base font-bold text-[#0A1E3F] tracking-tight my-0">
                  Frequently Asked Questions
                </h3>
              </div>
              <div className="divide-y divide-[#0A1E3F]/10 border-[1.5px] border-[#0A1E3F] rounded-lg overflow-hidden bg-[#FAF7F2] shadow-2xs">
                {FAQ_ITEMS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={idx} className="transition-colors">
                      <button type="button" onClick={() => setOpenFaqIndex(isOpen ? null : idx)} className="w-full flex items-center justify-between text-left p-3 sm:p-3.5 hover:bg-[#0A1E3F]/5 transition cursor-pointer">
                        <span className="text-xs sm:text-[13px] font-semibold text-[#0A1E3F] pr-2">{faq.q}</span>
                        <span className="shrink-0 text-[#0A1E3F]/60">{isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</span>
                      </button>
                      {isOpen && (
                        <div className="px-3 pb-3 sm:px-3.5 sm:pb-3.5 pt-0 text-xs text-[#0A1E3F]/80 leading-relaxed border-t border-[#0A1E3F]/5">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

          </div>
        </div>

        {/* Mobile Sticky Bottom Bar */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F4F0E6]/95 backdrop-blur border-t border-[#0A1E3F]/15 px-3 py-2 shadow-[0_-4px_16px_rgba(10,30,63,0.08)]">
          <button type="button" onClick={handleAddToCart} className="w-full h-[46px] bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-2 transition shadow cursor-pointer">
            <span>ADD TO CART</span>
            <span>-</span>
            <span>₹{totalPrice.toLocaleString('en-IN')}</span>
          </button>
        </div>

        {/* WhatsApp Floating Chat Button */}
        <WhatsAppChatButton />

      </div>

      {/* Modal: Module "View More" Details */}
      {activeModalModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl relative border border-[#0A1E3F]/15">
            <button type="button" onClick={() => setActiveModalModule(null)} className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#EFEAE1] hover:bg-[#D5CEBF] flex items-center justify-center text-[#0A1E3F] z-10 transition cursor-pointer">
              <X className="w-4 h-4" />
            </button>
            <div className="bg-[#EFEAE1] p-4 flex flex-col items-center justify-center border-b border-[#0A1E3F]/10">
              <div className="w-full h-56 flex items-center justify-center">
                <img src={activeModalModule.galleryImages[activeModalImageIdx] || activeModalModule.thumbImg} alt={activeModalModule.name} loading="lazy" decoding="async" className="max-h-52 max-w-full object-contain" />
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-[#0A1E3F]">{activeModalModule.name}</h3>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 mt-1.5 rounded bg-[#0A1E3F]/10 text-[#0A1E3F] text-xs font-bold uppercase tracking-wider">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Included in 5-in-1 Combo</span>
                </div>
              </div>
              <p className="text-xs text-[#0A1E3F]/80 leading-relaxed">{activeModalModule.description}</p>
              <div className="pt-2">
                <button type="button" onClick={() => setActiveModalModule(null)} className="w-full py-3 bg-[#0A1E3F] hover:bg-[#152E58] text-[#F4F0E6] font-bold text-xs uppercase tracking-wider rounded transition cursor-pointer">
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
