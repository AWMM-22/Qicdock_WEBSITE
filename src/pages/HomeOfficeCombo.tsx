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
  Award,
  SlidersHorizontal
} from 'lucide-react';
import { addToCart, getCartItems } from '../lib/cart';
import { useInventory } from '../context/InventoryContext';
import CompareModal from '../components/CompareModal';
import WhatsAppChatButton from '../components/WhatsAppChatButton';

import homeOffice1 from '../assets/images/homeoffice1.jpeg';
import homeOffice2 from '../assets/images/homeoffice2.jpeg';
import homeOffice3 from '../assets/images/homeoffice3.jpeg';
import dzireSwiftImg from '../assets/images/Dzire and Swift.webp';
import fronxEtcImg from '../assets/images/Fronx, Taisor, Glanza and Baleno.webp';
import ertigaImg from '../assets/images/Ertiga.webp';
import xuv3xoImg from '../assets/images/3XO.webp';
import combinedImg from '../assets/images/3in1 copy.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import headrestMountImg from '../assets/images/headrest_mount.webp';
import combined1Img from '../assets/images/homeoffice1.jpeg';
import wallStandImg from '../assets/images/wallstand.jpeg';
import tableStandImg from '../assets/images/tablestand.jpeg';
import wallStand1Img from '../assets/images/wallstand_1.jpeg';
import tableStand1Img from '../assets/images/tablestand_1.jpeg';

// TOP CAROUSEL ITEM INTERFACE
interface TopCarouselItem {
  type: 'video' | 'image';
  src: string;
  alt: string;
}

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
    price: 2335,
    mrp: 3007
  },
  {
    id: 'fronx',
    name: 'Fronx',
    brand: 'Maruti Suzuki',
    yearRange: '2023 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'baleno',
    name: 'Baleno',
    brand: 'Maruti Suzuki',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'swift',
    name: 'Swift',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'dzire',
    name: 'Dzire',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'ertiga',
    name: 'Ertiga',
    brand: 'Maruti Suzuki',
    yearRange: '2019 - 2025',
    trayFit: 'Cup-Holder Slot',
    imgThumb: ertigaImg,
    plateImg: ertigaImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'taisor',
    name: 'Taisor',
    brand: 'Toyota',
    yearRange: '2024 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: 'glanza',
    name: 'Glanza',
    brand: 'Toyota',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2571,
    mrp: 3255
  },
  {
    id: '3xo',
    name: '3XO',
    brand: 'Mahindra XUV',
    yearRange: '2024 - 2025',
    trayFit: 'XUV Tray Fit',
    imgThumb: xuv3xoImg,
    plateImg: xuv3xoImg,
    price: 2571,
    mrp: 3255
  }
];

// MODULE OPTIONS
interface ModuleOption {
  id: 'vent' | 'rear' | 'tray';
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
    name: 'Wall Stand',
    price: 499,
    mrp: 999,
    thumbImg: wallStandImg,
    stageImg: wallStandImg,
    slotStyles: { left: '160px', top: '340px', width: '210px', height: '210px', zIndex: 100 },
    description: 'A stable, secure mount for your wall.',
    features: [
      '1. Neatly positioned: Keep your phone neatly positioned on the wall and within easy reach while charging, helping create a dedicated charging spot without taking up table or desk space.',
      '2. 25W Wireless Charging: Powerful 25W magnetic wireless charging designed to meet applicable Qi standards, with easy phone alignment for compatible iPhones and Android devices.'
    ],
    galleryImages: [
      wallStand1Img,
      wallStandImg,
      homeOffice3
    ]
  },
  {
    id: 'rear',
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
      tableStand1Img,
      tableStandImg,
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
  '1x 25W Fast Wireless Charging Pad / Dock',
  '1x Wall Stand Mount',
  '1x Table Stand Mount',
  '1x USB Type-C Cable',
  '1x User Manual'
];

// FAQ matching the 2-in-1 Home and Office Combo 25W Wireless Charging Ecosystem
const FAQ_ITEMS = [
  {
    q: '1. Why should I buy the Home & Office Combo instead of a regular wireless charger?',
    a: 'QICDOCK offers two charging locations using a single 25W wireless charging pad. Switch between your desk and wall setup while keeping your space organised and reducing cable clutter.'
  },
  {
    q: '2. What is included in the QICDOCK Home & Office Combo?',
    a: 'The combo includes one 25W magnetic wireless charging pad, one Wall Stand, and one Table Stand. Both stands work with the same interchangeable charging pad.'
  },
  {
    q: '3. Do I need to drill holes to install the Wall Stand?',
    a: 'No. The Wall Stand uses an adhesive mounting system that can be installed on a suitable clean, dry, and smooth surface without drilling holes.'
  },
  {
    q: '4. Can I use my phone while it is charging on the Table Stand?',
    a: 'Yes, you can check notifications and attend calls while charging. However, heavy usage like gaming or streaming may generate additional heat and reduce charging speed.'
  },
  {
    q: '5. Can I keep the Wall Stand and Table Stand installed in different locations?',
    a: 'Yes! Keep the Wall Stand near your bedside and the Table Stand on your work desk. Simply slide the same charging pad between them whenever needed.'
  },
  {
    q: '6. Will the Wall Stand damage my wall when removed?',
    a: 'The adhesive may leave residue or affect delicate paint and wallpaper, depending on the surface. For best results, install it on a suitable smooth, clean, and dry surface.'
  },
  {
    q: '7. Will my phone stay securely attached to the Wall Stand?',
    a: 'QICDOCK uses magnetic alignment to hold compatible phones securely. For better grip, use a MagSafe-compatible iPhone or a suitable magnetic case, and ensure the stand is properly installed.'
  },
  {
    q: '8. Does the Table Stand require any installation?',
    a: 'No drilling or permanent installation is needed. Simply place the Table Stand on a stable, flat surface, slide in the charging pad, and connect it to power.'
  },
  {
    q: '9. Will I face heating-related issues while charging?',
    a: 'Some heating is normal. Temperatures above 28°C, heavy phone usage, and poor ventilation may increase heat and reduce charging speed.'
  },
  {
    q: '10. Does QICDOCK deliver 25W charging to every phone?',
    a: "QICDOCK supports up to 25W charging. Actual speed depends on your phone's compatibility, power adapter, battery level, and temperature."
  },
  {
    q: '11. Should I use my phone while charging?',
    a: 'Avoid heavy phone usage, such as gaming or streaming, while charging. It generates additional heat and may slow down charging speed.'
  }
];



export default function HomeOfficeCombo() {
  const navigate = useNavigate();
  const { isSoldOut } = useInventory();
  const isComboSoldOut = isSoldOut('home-office-combo');

  // State: selected car (defaults to Universal)
  const [selectedCarId, setSelectedCarId] = useState<string>('universal');

  // State: selected modules (default: all 3 modules selected)
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(['vent', 'rear']);

  // State: "See it in action" toggle
  const [seeInAction, setSeeInAction] = useState<boolean>(false);

  // State: Cart count from storage
  const [cartCount, setCartCount] = useState<number>(0);

  // State: Wall Stand Video
  const [wallVideoUrl, setWallVideoUrl] = useState<string>('/videos/wall-stand.mp4');
  const [wallVideoError, setWallVideoError] = useState<boolean>(false);

  // State: Table Stand Video
  const [tableVideoUrl, setTableVideoUrl] = useState<string>('/videos/table-stand.mp4');
  const [tableVideoError, setTableVideoError] = useState<boolean>(false);

  // State: Accordions
  const [openProductDetails, setOpenProductDetails] = useState<boolean>(false);
  const [openSpecs, setOpenSpecs] = useState<boolean>(false);
  const [openDelivery, setOpenDelivery] = useState<boolean>(false);
  const carScrollRef = useRef<HTMLDivElement>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showAllFaqs, setShowAllFaqs] = useState<boolean>(false);

  // State: Product Video
  const [videoUrl, setVideoUrl] = useState<string>('/videos/home-office-video.mp4');
  const [videoError, setVideoError] = useState<boolean>(false);
  const [isPastVideo, setIsPastVideo] = useState<boolean>(false);
  const [isVideoHovered, setIsVideoHovered] = useState<boolean>(false);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);

  // Top Carousel items including the same video as slide 0
  const topCarouselItems: TopCarouselItem[] = useMemo(() => [
    { type: 'video', src: videoUrl, alt: 'QICDOCK 2-in-1 Home and Office Combo Video' },
    { type: 'image', src: homeOffice1, alt: '2-in-1 Home and Office Combo View 1' },
    { type: 'image', src: homeOffice3, alt: '2-in-1 Home and Office Combo View 2' },
    { type: 'image', src: wallStand1Img, alt: '2-in-1 Home and Office Combo Wall Stand' },
    { type: 'image', src: tableStand1Img, alt: '2-in-1 Home and Office Combo Table Stand' },
    { type: 'image', src: homeOffice2, alt: '2-in-1 Home and Office Combo View 3' }
  ], [videoUrl]);

  // State & touch handlers for Top Image Carousel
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
      setTopCarouselIdx((prev) => (prev + 1) % topCarouselItems.length);
    } else if (distance < -40) {
      setTopCarouselIdx((prev) => (prev - 1 + topCarouselItems.length) % topCarouselItems.length);
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  // Play first video only when user scrolls or reaches it on screen
  useEffect(() => {
    const videoEl = mainVideoRef.current;
    if (!videoEl) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoEl.play().catch(() => {});
        } else {
          videoEl.pause();
        }
      },
      {
        threshold: 0.15
      }
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [videoUrl]);

  useEffect(() => {
    const checkScrollPosition = () => {
      if (!videoSectionRef.current) return;
      const rect = videoSectionRef.current.getBoundingClientRect();
      // When the top of the video enters viewport or is scrolled past, keep the top image hidden
      // so it never pops back up while browsing Car Vent Stand, Rear Seat Mount, Tray, or FAQs
      const reachedOrPast = rect.top <= window.innerHeight;
      setIsPastVideo(reachedOrPast);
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

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setVideoError(false);
    }
  };

  const handleWallVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setWallVideoUrl(url);
      setWallVideoError(false);
    }
  };

  const handleTableVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setTableVideoUrl(url);
      setTableVideoError(false);
    }
  };

  // State: Modal for "View more"
  const [activeModalModule, setActiveModalModule] = useState<ModuleOption | null>(null);
  const [activeModalImageIdx, setActiveModalImageIdx] = useState<number>(0);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);

  // Notification for added to cart
  const [addedToast, setAddedToast] = useState<boolean>(false);

  // Read initial cart items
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

  // Current selected car
  const currentCar = useMemo(() => {
    return CAR_OPTIONS.find(c => c.id === selectedCarId) || CAR_OPTIONS[0];
  }, [selectedCarId]);

  // Toggle Module selection
  const handleToggleModule = (moduleId: string) => {
    if (selectedModuleIds.includes(moduleId)) {
      if (selectedModuleIds.length > 1) {
        setSelectedModuleIds(selectedModuleIds.filter(id => id !== moduleId));
      }
    } else {
      setSelectedModuleIds([...selectedModuleIds, moduleId]);
    }
  };

  // Price calculations driven by selected car:
  // Universal: ₹2,335 (cancelled ₹3,007 -> 22% OFF)
  // All other cars: ₹2,571 (cancelled ₹3,255 -> 21% OFF)
  const totalPrice = useMemo(() => {
    return currentCar.price;
  }, [currentCar]);

  const totalMrp = useMemo(() => {
    return currentCar.mrp;
  }, [currentCar]);

  const discountPercent = useMemo(() => {
    if (totalMrp <= totalPrice) return 0;
    return Math.round(((totalMrp - totalPrice) / totalMrp) * 100);
  }, [totalPrice, totalMrp]);

  // Handle Add To Cart
  const handleAddToCart = () => {
    if (isComboSoldOut) return;
    const selectedNames = selectedModuleIds
      .map(id => MODULE_OPTIONS.find(m => m.id === id)?.name)
      .filter(Boolean)
      .join(', ');

    addToCart({
      id: `home-office-combo-${selectedModuleIds.sort().join('-')}`,
      name: `2-in-1 Home and Office Combo – 25W Wireless Charger | Charging Pad + 2 Stands`,
      price: totalPrice,
      originalPrice: totalMrp,
      image: homeOffice1,
      quantity: 1,
      variant: selectedNames || 'Wall Stand & Table Stand'
    });

    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3000);
  };

  return (
    <div className="w-full min-h-screen bg-[#F4F0E6] text-[#0A1E3F] font-sans antialiased selection:bg-[#0A1E3F] selection:text-[#F4F0E6]">
      
      {/* Toast Alert */}
      {addedToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:top-6 md:right-6 z-50 bg-[#0A1E3F] text-[#F4F0E6] px-5 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-fade-in text-sm font-semibold">
          <Check className="w-4 h-4 text-[#F4F0E6]" />
          <span>Added 2-in-1 Home and Office Combo to your bag!</span>
        </div>
      )}

      {/* Main Top 2-Column Container */}
      <div className="flex flex-col lg:flex-row w-full max-w-[1560px] mx-auto relative lg:items-start">
        
        {/* ======================================================== */}
        {/* TOP / LEFT: STICKY PREVIEW STAGE                         */}
        {/* ======================================================== */}
        <div className={`w-full lg:w-1/2 relative lg:sticky lg:top-20 lg:self-start bg-[#F4F0E6] border-b lg:border-b-0 lg:border-r border-[#0A1E3F]/10 flex flex-col z-20 overflow-hidden p-0 m-0 transition-all duration-500 ease-in-out ${
          shouldHideTopImage 
            ? 'max-lg:-translate-y-full max-lg:opacity-0 max-lg:pointer-events-none lg:translate-y-0 lg:opacity-100' 
            : 'translate-y-0 opacity-100'
        }`}>
        
          {/* Breadcrumb */}
          <div className="w-full px-3 py-1 text-[10px] font-medium text-[#0A1E3F]/70 flex items-center gap-1 bg-[#F4F0E6] border-b border-[#0A1E3F]/10 select-none">
            <span onClick={() => navigate('/')} className="hover:underline cursor-pointer">Home</span>
            <span>/</span>
            <span onClick={() => navigate('/category')} className="hover:underline cursor-pointer">Category</span>
            <span>/</span>
            <span className="text-[#0A1E3F] font-semibold">2-in-1 Home and Office Combo</span>
          </div>

          {/* Product Image Stage Carousel (Includes all_in_1combo, Matte Black Hook, Minimalist Wall-Mount, combo image 1) */}
          <div 
            className="relative w-full h-[35vh] sm:h-[45vh] lg:h-[calc(100vh-12rem)] flex items-center justify-center p-0 m-0 overflow-hidden bg-[#F4F0E6] select-none"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Carousel Images Track */}
            <div 
              className="w-full h-full flex transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${topCarouselIdx * 100}%)` }}
            >
              {topCarouselItems.map((item, idx) => (
                <div key={idx} className="w-full h-full min-w-full shrink-0 flex items-center justify-center p-0 m-0">
                  {item.type === 'video' ? (
                    !videoError ? (
                      <video
                        key={item.src}
                        className="w-full h-full object-contain block m-0 p-0 bg-[#F4F0E6] scale-105 transform transition-transform"
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        disablePictureInPicture
                        onError={() => setVideoError(true)}
                      >
                        <source src={item.src} type="video/mp4" />
                        <source src="/videos/home-office-video.mp4" type="video/mp4" />
                        Your browser does not support video.
                      </video>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] text-white text-center select-none">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-white mb-2 shadow-lg">
                          <Play className="w-6 h-6 fill-white text-white translate-x-0.5" />
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-white tracking-wider uppercase mt-1">
                          2-in-1 Home and Office Combo in Action
                        </h4>
                        <span className="text-[10px] sm:text-[11px] text-gray-300 max-w-xs mt-0.5">
                          Place video at <code className="bg-white/10 text-[#F4F0E6] px-1 py-0.5 rounded font-mono text-[10px]">public/videos/home-office-video.mp4</code>
                        </span>
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Select Video File</span>
                          <input 
                            type="file" 
                            accept="video/mp4,video/webm,video/*" 
                            onChange={handleVideoUpload}
                            className="hidden" 
                          />
                        </label>
                      </div>
                    )
                  ) : (
                    <img 
                      src={item.src}
                      alt={item.alt}
                      className="w-full h-full object-contain filter drop-shadow-md select-none p-0 m-0 block scale-110 transform transition-transform"
                      loading={idx === 0 ? "eager" : "lazy"}
                      fetchPriority={idx === 0 ? "high" : "low"}
                      decoding={idx === 0 ? "sync" : "async"}
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Left Prev Arrow Button */}
            <button
              type="button"
              onClick={() => setTopCarouselIdx((prev) => (prev - 1 + topCarouselItems.length) % topCarouselItems.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Right Next Arrow Button */}
            <button
              type="button"
              onClick={() => setTopCarouselIdx((prev) => (prev + 1) % topCarouselItems.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer"
              aria-label="Next image"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Carousel Dot Indicators */}
            <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 px-2 py-1 rounded-full bg-[#0A1E3F]/10 backdrop-blur-xs">
              {topCarouselItems.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTopCarouselIdx(idx)}
                  className={`h-1.5 sm:h-2 rounded-full transition-all cursor-pointer ${
                    topCarouselIdx === idx 
                      ? 'w-4 sm:w-5 bg-[#0A1E3F]' 
                      : 'w-1.5 sm:w-2 bg-[#0A1E3F]/35 hover:bg-[#0A1E3F]/60'
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>

        </div>

        {/* ======================================================== */}
        {/* BOTTOM / RIGHT: CONFIGURATOR CONTROLS & SELECTION         */}
        {/* ======================================================== */}
        <div className="w-full lg:w-1/2 flex flex-col justify-between px-3 sm:px-6 lg:px-10 pt-3 sm:pt-5 pb-2 sm:pb-2 lg:pb-2 bg-[#F4F0E6]">
          <div className="max-w-[620px] mx-auto w-full space-y-3 sm:space-y-4">
            
            {/* Header: Title & Pricing */}
            <div className="border-b border-[#0A1E3F]/15 pb-2 sm:pb-3">
              <h1 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1">
                2-in-1 Home and Office Combo – 25W Wireless Charger | Charging Pad + 2 Stands
              </h1>
              
              {/* Pricing Row */}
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
                {isComboSoldOut && (
                  <span className="text-[10px] sm:text-xs font-bold text-red-700 bg-red-100 border border-red-300 px-2 py-0.5 rounded uppercase tracking-wider leading-none">
                    Sold Out
                  </span>
                )}
                <span className="text-[10px] text-[#0A1E3F]/60 font-medium ml-1">
                  (Incl. all taxes)
                </span>
              </div>
            </div>



            {/* SELECT MODULES */}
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
                <strong className="font-bold text-[#0A1E3F]">One charger, two stands, multiple ways to charge.</strong> Keep your home and workspace organised with a 25W wireless charging pad that works seamlessly with both the Wall Stand and Table Stand, giving you convenient charging wherever you need it.
              </p>

              {/* Module Cards Stack */}
              <div className="flex flex-col space-y-2.5 sm:space-y-3 w-full">
                {MODULE_OPTIONS.map(mod => {
                  const isSelected = selectedModuleIds.includes(mod.id);
                  const moduleDesc = 
                    mod.id === 'vent' ? 'Keep your phone neatly positioned on the wall and within easy reach while charging, helping create a dedicated charging spot without taking up table or desk space.' :
                    mod.id === 'rear' ? 'Place the QicDock pad on your desk, bedside table or workspace for a convenient upright charging setup that keeps your phone visible and accessible.' :
                    '';

                  return (
                    <div
                      key={mod.id}
                      className={`w-full p-2.5 sm:p-3 rounded-lg transition-all bg-[#FAF7F2] shadow-2xs flex items-center gap-2.5 sm:gap-3 border-2 border-[#0A1E3F] ${
                        isSelected 
                          ? 'bg-[#0A1E3F]/8 shadow-sm ring-1 ring-[#0A1E3F]' 
                          : 'hover:bg-[#0A1E3F]/5'
                      }`}
                    >
                      {/* Left Thumbnail Box */}
                      <div 
                        onClick={() => {
                          setActiveModalModule(mod);
                          setActiveModalImageIdx(0);
                        }}
                        className="w-[75px] h-[75px] min-w-[75px] rounded-md bg-transparent border border-[#0A1E3F]/10 flex items-center justify-center p-0 m-0 overflow-hidden cursor-pointer shrink-0 hover:opacity-90 transition-opacity"
                        title="Click to view full module details"
                      >
                        <img 
                          src={mod.thumbImg} 
                          alt={mod.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover object-center p-0 m-0 block"
                        />
                      </div>

                      {/* Right Content Area */}
                      <div className="flex-1 min-w-0 flex flex-col">
                        <p className="text-[13px] sm:text-[14px] font-bold leading-snug text-[#0A1E3F]">
                          {mod.name}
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

            {/* Desktop-only Add to Cart Button & Compare Button */}
            <div className="hidden lg:block pt-1.5 space-y-2">
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className="w-full h-[42px] bg-[#FAF7F0] border-2 border-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#F4F0E6] text-[#0A1E3F] font-bold text-xs uppercase tracking-wider rounded-md transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Compare Combos</span>
              </button>
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isComboSoldOut}
                className={`w-full h-[48px] font-bold text-xs uppercase tracking-wider rounded-md shadow-sm flex items-center justify-center gap-2 transition ${
                  isComboSoldOut
                    ? 'bg-red-100 text-red-700 border-2 border-red-300 cursor-not-allowed'
                    : 'bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] cursor-pointer'
                }`}
              >
                {isComboSoldOut ? (
                  <span>SOLD OUT</span>
                ) : (
                  <>
                    <span>ADD TO CART</span>
                    <span>-</span>
                    <span>₹{totalPrice.toLocaleString('en-IN')}</span>
                  </>
                )}
              </button>
            </div>

            {/* ======================================================== */}
            {/* ACCORDIONS: PRODUCT DETAILS, SPECS, DELIVERY & RETURNS   */}
            {/* ======================================================== */}
            <div className="space-y-2 pt-2 border-t border-gray-200">
              
              {/* Technical Specifications Accordion */}
              <div className="border-b border-[#0A1E3F]/15 pb-2.5">
                <button
                  type="button"
                  onClick={() => setOpenSpecs(!openSpecs)}
                  className="w-full flex items-center justify-between text-left text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#0A1E3F] py-1 cursor-pointer"
                >
                  <span>Technical Specifications</span>
                  {openSpecs ? <ChevronUp className="w-4 h-4 text-[#0A1E3F]/60" /> : <ChevronDown className="w-4 h-4 text-[#0A1E3F]/60" />}
                </button>

                {openSpecs && (
                  <div className="mt-2 text-xs sm:text-[13px] text-[#0A1E3F]/80 space-y-3 leading-relaxed">
                    <div>
                      <div className="border border-[#0A1E3F]/15 rounded-md divide-y divide-[#0A1E3F]/10 overflow-hidden bg-[#FAF7F2]">
                        {TECHNICAL_SPECS.map((spec, sIdx) => (
                          <div key={sIdx} className="grid grid-cols-2 p-2 text-[11px] sm:text-xs">
                            <span className="font-semibold text-[#0A1E3F]/80">{spec.label}</span>
                            <span className="text-[#0A1E3F]">{spec.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Delivery Time & Returns Accordion */}
              <div className="border-b border-[#0A1E3F]/15 pb-2.5">
                <button
                  type="button"
                  onClick={() => setOpenDelivery(!openDelivery)}
                  className="w-full flex items-center justify-between text-left text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#0A1E3F] py-1 cursor-pointer"
                >
                  <span>Delivery Time & Returns</span>
                  {openDelivery ? <ChevronUp className="w-4 h-4 text-[#0A1E3F]/60" /> : <ChevronDown className="w-4 h-4 text-[#0A1E3F]/60" />}
                </button>

                {openDelivery && (
                  <div className="mt-2 text-xs sm:text-[13px] text-[#0A1E3F]/80 space-y-2.5 leading-relaxed">
                    <div>
                      <h5 className="font-bold text-[#0A1E3F] text-xs uppercase tracking-wider">DELIVERY</h5>
                      <p>Orders will be dispatched within 2–3 business days after order confirmation. Delivery timelines may vary depending on your location and courier service availability.</p>
                    </div>

                    <div>
                      <h5 className="font-bold text-[#0A1E3F] text-xs uppercase tracking-wider">RETURNS & REPLACEMENT</h5>
                      <p>QICDOCK products come with a <em>6 Month Warranty</em> covering manufacturing defects and functional issues.</p>
                      <p>We also offer a <em>7-day return or replacement policy</em> from the date of delivery, subject to eligibility and product condition.</p>
                    </div>


                  </div>
                )}
              </div>

            </div>

            {/* ======================================================== */}
            {/* CONFORMANCE / TRUST BADGES (QUICK DELIVERY, EASY RETURNS) */}
            {/* ======================================================== */}
            <div className="bg-[#FAF7F2] border border-[#0A1E3F]/15 rounded-lg p-3 my-2 shadow-2xs">
              <div className="grid grid-cols-3 gap-2 text-center divide-x divide-[#0A1E3F]/15">
                <div className="flex flex-col items-center justify-center p-1 space-y-1">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Truck className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-[#0A1E3F] leading-tight">
                    Quick Delivery
                  </span>
                  <span className="text-[9px] text-[#0A1E3F]/60 leading-tight">
                    within 3 Days Dispatch
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center p-1 space-y-1 pl-2">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-[#0A1E3F] leading-tight">
                    Easy Returns
                  </span>
                  <span className="text-[9px] text-[#0A1E3F]/60 leading-tight">
                    6 Month Warranty
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center p-1 space-y-1 pl-2">
                  <div className="w-8 h-8 rounded-full bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-[#0A1E3F] leading-tight">
                    Quality Assured
                  </span>
                  <span className="text-[9px] text-[#0A1E3F]/60 leading-tight">
                    Qi2 Standards
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* BELOW-THE-FOLD: VIDEO, ECOSYSTEM, STAND SECTIONS & FAQS  */}
      {/* ======================================================== */}
      <div className="w-full px-3 sm:px-6 lg:px-10 pb-2 sm:pb-2 lg:pb-10 bg-[#F4F0E6]">
        <div className="max-w-[620px] lg:max-w-[1040px] mx-auto w-full space-y-3 sm:space-y-4 lg:space-y-6">

            {/* ======================================================== */}
            {/* FULL-SCREEN WIDTH PRODUCT VIDEO SECTION                  */}
            {/* (Stretched edge-to-edge across screen, no outer container)*/}
            {/* (No start/voice buttons visible on hover)                */}
            {/* ======================================================== */}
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
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    disablePictureInPicture
                    onError={() => setVideoError(true)}
                  >
                    <source src={videoUrl} type="video/mp4" />
                    <source src="/videos/home-office-video.mp4" type="video/mp4" />
                    Your browser does not support HTML5 video.
                  </video>
                </div>
              ) : (
                <div className="w-full py-12 px-4 bg-gradient-to-b from-[#0A1E3F] via-[#112D5E] to-black text-white text-center flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white">
                    <Video className="w-7 h-7" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-wide">
                    2-in-1 Home and Office Combo – 25W Fast Wireless Charger in Action
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-300 max-w-md mx-auto leading-relaxed">
                    Place your video file in the codebase at:{' '}
                    <code className="bg-white/10 text-[#F4F0E6] px-2 py-0.5 rounded font-mono text-[11px] sm:text-xs">
                      public/videos/home-office-video.mp4
                    </code>
                  </p>
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#0A1E3F] hover:bg-[#152E58] border border-white/20 text-[#F4F0E6] text-xs font-bold uppercase tracking-wider rounded-md transition shadow mt-2">
                    <Upload className="w-4 h-4" />
                    <span>Select Video File</span>
                    <input 
                      type="file" 
                      accept="video/mp4,video/webm,video/*" 
                      onChange={handleVideoUpload}
                      className="hidden" 
                    />
                  </label>
                </div>
              )}
            </div>

            {/* 25W QI2 IN-CAR ECOSYSTEM SECTION (BETWEEN FIRST VIDEO AND COMBINED-1 IMAGE, NO ICONS) */}
            <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-4 sm:p-5 my-4 shadow-2xs">
              <div className="space-y-1.5 text-left">
                <h3 className="text-base sm:text-lg md:text-xl font-bold text-[#0A1E3F] tracking-tight leading-snug my-0">
                  QICDOCK 2-in-1 Home and Office Combo – A Better Way to Charge, Wherever You Are
                </h3>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed my-0">
                  Why limit charging to one spot? With QICDOCK's 25W Wireless Charging Pad and two versatile stands, keep your phone within reach wherever you need it. Enjoy a cleaner workspace, effortless magnetic charging, and a setup that fits your everyday routine.
                </p>
              </div>
            </div>

            {/* COMBINED-1 IMAGE (Directly connected below) */}
            <div className="w-screen relative left-1/2 -translate-x-1/2 m-0 p-0 overflow-hidden select-none bg-black">
              <img
                src={homeOffice3}
                alt="2-in-1 Home and Office Combo Overview"
                className="w-full h-auto object-cover"
                loading="lazy"
                decoding="async"
              />
            </div>

            {/* ======================================================== */}
            {/* SECTION 1: WALL STAND                                    */}
            {/* ======================================================== */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              {/* All texts left-aligned */}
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

              {/* Video Placeholder for Wall Stand */}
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
                      preload="metadata"
                      disablePictureInPicture
                      onError={() => setWallVideoError(true)}
                    >
                      <source src={wallVideoUrl} type="video/mp4" />
                      <source src="/videos/wall-stand.mp4" type="video/mp4" />
                      Your browser does not support HTML5 video.
                    </video>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[#F4F0E6] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6] translate-x-0.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Wall Stand in Action
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#F4F0E6]/70 max-w-xs mt-0.5">
                      Place video file in codebase at <code className="text-[#F4F0E6] bg-white/10 px-1 py-0.5 rounded font-mono">public/videos/wall-stand.mp4</code>
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input 
                        type="file" 
                        accept="video/mp4,video/webm,video/*" 
                        onChange={handleWallVideoUpload}
                        className="hidden" 
                      />
                    </label>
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

            {/* ======================================================== */}
            {/* SECTION 2: TABLE STAND                                   */}
            {/* ======================================================== */}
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

              {/* Video Placeholder for Table Stand */}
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
                      preload="metadata"
                      disablePictureInPicture
                      onError={() => setTableVideoError(true)}
                    >
                      <source src={tableVideoUrl} type="video/mp4" />
                      <source src="/videos/table-stand.mp4" type="video/mp4" />
                      Your browser does not support HTML5 video.
                    </video>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[#F4F0E6] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6] translate-x-0.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Table Stand in Action
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#F4F0E6]/70 max-w-xs mt-0.5">
                      Place video file in codebase at <code className="text-[#F4F0E6] bg-white/10 px-1 py-0.5 rounded font-mono">public/videos/table-stand.mp4</code>
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input 
                        type="file" 
                        accept="video/mp4,video/webm,video/*" 
                        onChange={handleTableVideoUpload}
                        className="hidden" 
                      />
                    </label>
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
            
            {/* ======================================================== */}
            {/* SECTION 7: FREQUENTLY ASKED QUESTIONS (BELOW VIDEO)      */}
            {/* ======================================================== */}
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
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between text-left p-3 sm:p-3.5 hover:bg-[#0A1E3F]/5 transition cursor-pointer"
                      >
                        <span className="text-xs sm:text-[13px] font-semibold text-[#0A1E3F] pr-2">
                          {faq.q}
                        </span>
                        <span className="shrink-0 text-[#0A1E3F]/60">
                          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </span>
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

        {/* MOBILE STICKY BOTTOM BAR (Fixed CTA Button) */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F4F0E6]/95 backdrop-blur border-t border-[#0A1E3F]/15 px-3 py-2 shadow-[0_-4px_16px_rgba(10,30,63,0.08)] flex gap-2">
          <button
            type="button"
            onClick={() => setIsCompareOpen(true)}
            className="flex-1 h-[46px] bg-[#FAF7F0] border-2 border-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#F4F0E6] text-[#0A1E3F] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Compare</span>
          </button>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isComboSoldOut}
            className={`flex-[2] h-[46px] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1.5 transition shadow ${
              isComboSoldOut
                ? 'bg-red-100 text-red-700 border-2 border-red-300 cursor-not-allowed'
                : 'bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] cursor-pointer'
            }`}
          >
            {isComboSoldOut ? (
              <span>SOLD OUT</span>
            ) : (
              <>
                <span>ADD TO CART</span>
                <span>-</span>
                <span>₹{totalPrice.toLocaleString('en-IN')}</span>
              </>
            )}
          </button>
        </div>

        {/* WhatsApp Floating Chat Button */}
        <WhatsAppChatButton />

        {/* Comparison Modal */}
        <CompareModal isOpen={isCompareOpen} onClose={() => setIsCompareOpen(false)} />

      {/* ======================================================== */}
      {/* MODAL: MODULE "VIEW MORE" DETAILS & GALLERY              */}
      {/* ======================================================== */}
      {activeModalModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-[#FAF7F2] rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl relative border border-[#0A1E3F]/15">
            {/* Close button */}
            <button
              type="button"
              onClick={() => setActiveModalModule(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#EFEAE1] hover:bg-[#D5CEBF] flex items-center justify-center text-[#0A1E3F] z-10 transition cursor-pointer"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Image Carousel */}
            <div className="bg-[#EFEAE1] p-4 flex flex-col items-center justify-center border-b border-[#0A1E3F]/10">
              <div className="w-full h-56 flex items-center justify-center">
                <img
                  src={activeModalModule.galleryImages[activeModalImageIdx] || activeModalModule.thumbImg}
                  alt={activeModalModule.name}
                  loading="lazy"
                  decoding="async"
                  className="max-h-52 max-w-full object-contain transition-all duration-300"
                />
              </div>

              {/* Thumbnails */}
              {activeModalModule.galleryImages.length > 1 && (
                <div className="flex gap-2 mt-3 overflow-x-auto pb-1 max-w-full">
                  {activeModalModule.galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveModalImageIdx(idx)}
                      className={`w-12 h-12 rounded border p-0.5 bg-[#FAF7F2] shrink-0 overflow-hidden cursor-pointer ${
                        activeModalImageIdx === idx ? 'border-[#0A1E3F] ring-2 ring-[#0A1E3F]/20' : 'border-[#0A1E3F]/15 opacity-60'
                      }`}
                    >
                      <img src={img} alt={`Thumbnail ${idx + 1}`} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
              
              {/* Action Button inside modal */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedModuleIds.includes(activeModalModule.id)) {
                      handleToggleModule(activeModalModule.id);
                    }
                    setActiveModalModule(null);
                  }}
                  className="w-full py-3 bg-[#0A1E3F] hover:bg-[#152E58] text-[#F4F0E6] font-bold text-xs uppercase tracking-wider rounded transition cursor-pointer"
                >
                  {selectedModuleIds.includes(activeModalModule.id) ? 'ALREADY IN COMBO' : 'ADD TO COMBO'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
