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
import { trackCarDockSelect } from '../lib/analytics';
import { useInventory } from '../context/InventoryContext';
import CompareModal from '../components/CompareModal';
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
import mainCarousel2 from '../assets/images/main carousel 2 .png';
import mainCarousel3 from '../assets/images/main carousel 3.png';
import mainCarousel4 from '../assets/images/main carousel 4.jpeg';
import mainCarousel5 from '../assets/images/main carousel 5.png';
import mainCarousel6 from '../assets/images/main carousel 6.png';
import wallStandImg from '../assets/images/wallstand.jpeg';
import tableStandImg from '../assets/images/tablestand.jpeg';
import wallStand1Img from '../assets/images/wallstand_1.jpeg';
import tableStand1Img from '../assets/images/tablestand_1.jpeg';
import fiveInOneCarousel1 from '../assets/images/5in1combo_carousal1.jpeg';

// TOP CAROUSEL ITEMS
const TOP_CAROUSEL_ITEMS = [
  { type: 'video', src: '/videos/5-in1-video.mp4', alt: 'QICDOCK 5-in-1 Car Combo Video' },
  { type: 'image', src: fiveInOneCarousel1, alt: 'QICDOCK 5-in-1 Car Combo View 1' },
  { type: 'image', src: mainCarousel4, alt: 'QICDOCK 5-in-1 Car Combo View 4' },
  { type: 'image', src: mainCarousel5, alt: 'QICDOCK 5-in-1 Car Combo View 5' },
  { type: 'image', src: mainCarousel6, alt: 'QICDOCK 5-in-1 Car Combo View 6' },
  { type: 'image', src: wallStand1Img, alt: '5-in-1 Combo Wall Stand View' },
  { type: 'image', src: tableStand1Img, alt: '5-in-1 Combo Table Stand View' }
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
    price: 2870,
    mrp: 3703
  },
  {
    id: 'baleno',
    name: 'Baleno',
    brand: 'Maruti Suzuki',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: 'swift',
    name: 'Swift',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: 'dzire',
    name: 'Dzire',
    brand: 'Maruti Suzuki',
    yearRange: '2024 - 2025',
    trayFit: 'Center Slot Fit',
    imgThumb: dzireSwiftImg,
    plateImg: dzireSwiftImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: 'ertiga',
    name: 'Ertiga',
    brand: 'Maruti Suzuki',
    yearRange: '2019 - 2025',
    trayFit: 'Cup-Holder Slot',
    imgThumb: ertigaImg,
    plateImg: ertigaImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: 'taisor',
    name: 'Taisor',
    brand: 'Toyota',
    yearRange: '2024 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: 'glanza',
    name: 'Glanza',
    brand: 'Toyota',
    yearRange: '2022 - 2025',
    trayFit: 'Console Tray Fit',
    imgThumb: fronxEtcImg,
    plateImg: fronxEtcImg,
    price: 2870,
    mrp: 3703
  },
  {
    id: '3xo',
    name: '3XO',
    brand: 'Mahindra XUV',
    yearRange: '2024 - 2025',
    trayFit: 'XUV Tray Fit',
    imgThumb: xuv3xoImg,
    plateImg: xuv3xoImg,
    price: 2870,
    mrp: 3703
  }
];

// MODULE OPTIONS
interface ModuleOption {
  id: string;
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
    id: 'rear',
    name: 'Rear Passenger Headrest Stand',
    price: 499,
    mrp: 999,
    thumbImg: headrestMountImg,
    stageImg: headrestMountImg,
    slotStyles: { left: '460px', top: '340px', width: '210px', height: '210px', zIndex: 99 },
    description: 'QICDOCK brings wireless charging to rear passengers with a dedicated headrest mount. Enjoy easy phone access, hands-free entertainment, and convenient 25W magnetic wireless charging throughout your journey.',
    features: [
      '1) Easy Access: One hand operation with easy phone access for convinient on the go.',
      '2) Secure Headrest Grip: Strong metal hook design attaches firmly to the headrest rod, holding the mount steady even on bumpy rides.',
      '3) Easy Install & Clean Setup: Installs quickly without tools and keeps the phone mounted neatly behind the seat for a clutter-free rear-seat experience.'
    ],
    galleryImages: [
      headrestMountImg,
      combinedImg
    ]
  },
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
    id: 'wall',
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
      wallStandImg,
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
      combinedImg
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
  '1x Manual'
];

// FAQ matching the Car Combo 25W Wireless Charging Ecosystem
const FAQ_ITEMS = [
  {
    q: 'What is the Car Combo 25W Wireless Charger Ecosystem?',
    a: 'The QicDock Car Combo features a 25W Wireless Charger + 3 versatile stands (AC Air Vent Mobile Stand, Rear Passenger Headrest Stand, and Universal Centre Console Dock) for flexible mounting across your car. Designed for magnetic-safe iPhone charging, it keeps compatible phones aligned and charged at 25W.'
  },
  {
    q: 'What comes in the box with the Car Combo?',
    a: 'The package contains: (1) 25W Wireless Charging Pad, (2) AC Air Vent Mobile Stand, (3) Rear Passenger Headrest Stand, (4) Universal Centre Console Dock, and (5) User Manual.'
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



export default function FiveInOneCombo() {
  const navigate = useNavigate();
  const { isSoldOut } = useInventory();

  // State: selected car (defaults to Universal)
  const [selectedCarId, setSelectedCarId] = useState<string>('universal');

  const isComboSoldOut = isSoldOut('car-combo-5in1');
  const isCarDockSoldOut = isSoldOut(selectedCarId);
  const isCurrentSelectionSoldOut = isComboSoldOut || isCarDockSoldOut;

  // State: selected modules (default: all 5 modules selected in 5-in-1 combo)
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>(['vent', 'rear', 'tray', 'wall', 'table']);

  // State: "See it in action" toggle
  const [seeInAction, setSeeInAction] = useState<boolean>(false);

  // State: Cart count from storage
  const [cartCount, setCartCount] = useState<number>(0);

  // State: Car Vent Stand Video
  const [ventVideoUrl, setVentVideoUrl] = useState<string>('/videos/car-vent-stand.mp4');
  const [ventVideoError, setVentVideoError] = useState<boolean>(false);

  // State: Rear Seat Stand Video
  const [rearVideoUrl, setRearVideoUrl] = useState<string>('/videos/rear-seat-mount.mp4');
  const [rearVideoError, setRearVideoError] = useState<boolean>(false);

  // State: Vehicle Specific Tray Video
  const [trayVideoUrl, setTrayVideoUrl] = useState<string>('/videos/console video.mp4');
  const [trayVideoError, setTrayVideoError] = useState<boolean>(false);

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
  const [videoUrl, setVideoUrl] = useState<string>('/videos/5-in1-video.mp4');
  const [videoError, setVideoError] = useState<boolean>(false);
  const [isPastVideo, setIsPastVideo] = useState<boolean>(false);
  const [isVideoHovered, setIsVideoHovered] = useState<boolean>(false);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const mainVideoRef = useRef<HTMLVideoElement | null>(null);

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
      setTopCarouselIdx((prev) => (prev + 1) % TOP_CAROUSEL_ITEMS.length);
    } else if (distance < -40) {
      setTopCarouselIdx((prev) => (prev - 1 + TOP_CAROUSEL_ITEMS.length) % TOP_CAROUSEL_ITEMS.length);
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

  const handleVentVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setVentVideoUrl(url);
      setVentVideoError(false);
    }
  };

  const handleRearVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setRearVideoUrl(url);
      setRearVideoError(false);
    }
  };

  const handleTrayVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setTrayVideoUrl(url);
      setTrayVideoError(false);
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
    if (isCurrentSelectionSoldOut) return;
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
      id: `5-in-1-combo-${currentCar.id}-${selectedModuleIds.sort().join('-')}`,
      name: `5-in-1 Car Combo – 25W Wireless Charger | Charging Pad + 5 Stands`,
      price: totalPrice,
      originalPrice: totalMrp,
      image: fiveInOneCarousel1,
      quantity: 1,
      variant: `${currentCar.name} (${currentCar.brand}) with ${selectedNames || 'Standard Modules'}`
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
          <span>Added Car Combo to your bag!</span>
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
            <span className="text-[#0A1E3F] font-semibold">5-in-1 Car Combo</span>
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
              {TOP_CAROUSEL_ITEMS.map((item, idx) => (
                <div key={idx} className="w-full h-full min-w-full shrink-0 flex items-center justify-center p-0 m-0">
                  {item.type === 'video' ? (
                    <video
                      className="w-full h-full object-contain block m-0 p-0 bg-[#F4F0E6] scale-110 transform transition-transform"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                    >
                      <source src={item.src} type="video/mp4" />
                      Your browser does not support video.
                    </video>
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
              onClick={() => setTopCarouselIdx((prev) => (prev - 1 + TOP_CAROUSEL_ITEMS.length) % TOP_CAROUSEL_ITEMS.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Right Next Arrow Button */}
            <button
              type="button"
              onClick={() => setTopCarouselIdx((prev) => (prev + 1) % TOP_CAROUSEL_ITEMS.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 hover:bg-white text-[#0A1E3F] shadow-sm flex items-center justify-center transition opacity-80 hover:opacity-100 z-10 cursor-pointer"
              aria-label="Next image"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Carousel Dot Indicators */}
            <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 px-2 py-1 rounded-full bg-[#0A1E3F]/10 backdrop-blur-xs">
              {TOP_CAROUSEL_ITEMS.map((_, idx) => (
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
                5-in-1 Car Combo – 25W Wireless Charger | Charging Pad + 5 Stands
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
                {isCurrentSelectionSoldOut && (
                  <span className="text-[10px] sm:text-xs font-bold text-red-700 bg-red-100 border border-red-300 px-2 py-0.5 rounded uppercase tracking-wider leading-none">
                    Sold Out
                  </span>
                )}
                <span className="text-[10px] text-[#0A1E3F]/60 font-medium ml-1">
                  (Incl. all taxes)
                </span>
              </div>
            </div>

            {/* SELECT CAR NAME */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0A1E3F] my-0">
                  Choose <span className="text-[#0A1E3F]">Car Console</span> Dock Type
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    if (carScrollRef.current) {
                      carScrollRef.current.scrollBy({ left: 240, behavior: 'smooth' });
                    }
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-full bg-[#0A1E3F]/10 text-[#0A1E3F] hover:bg-[#0A1E3F]/20 transition cursor-pointer"
                  aria-label="Next car console dock type"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Horizontal Scrollable Container */}
              <div className="relative group">
                <div 
                  ref={carScrollRef}
                  className="flex gap-2 overflow-x-auto pb-1.5 pt-0.5 scroll-smooth no-scrollbar scrollbar-none snap-x snap-mandatory"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  {CAR_OPTIONS.map(car => {
                    const isSelected = selectedCarId === car.id;
                    const carSoldOut = isSoldOut(car.id);
                    return (
                      <button
                        type="button"
                        key={car.id} 
                        onClick={() => {
                          setSelectedCarId(car.id);
                          trackCarDockSelect(car.name, car.brand);
                        }}
                        className={`cursor-pointer shrink-0 snap-start w-[116px] min-w-[116px] flex flex-col rounded-[6px] select-none text-left transition-all group/card ${
                          isSelected 
                            ? 'shadow-sm' 
                            : 'hover:opacity-95'
                        } ${carSoldOut ? 'opacity-75' : ''}`}
                      >
                        {/* TOP DIV */}
                        <div className={`w-full p-2 h-[58px] flex flex-col justify-between rounded-t-[6px] bg-[#FAF7F2] ${
                          isSelected 
                            ? 'border-t-2 border-x-2 border-[#0A1E3F] bg-[#0A1E3F]/8' 
                            : 'border-[1.5px] border-b-[0.75px] border-[#0A1E3F]'
                        }`}>
                          {/* Status Checkmark */}
                          <div className="flex items-center justify-between w-full">
                            <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isSelected ? 'bg-[#0A1E3F] text-[#F4F0E6] shadow-2xs' : 'border border-[#0A1E3F]/25 bg-[#EFEAE1]'
                            }`}>
                              {isSelected ? (
                                <Check className="w-2 h-2 stroke-[3]" />
                              ) : (
                                <div className="w-1 h-1 rounded-full bg-transparent" />
                              )}
                            </div>
                            {carSoldOut && (
                              <span className="text-[8px] font-bold uppercase tracking-wider text-red-700 bg-red-100 px-1 py-0.2 rounded">
                                Sold Out
                              </span>
                            )}
                          </div>

                          {/* Title Text: Car Brand & Model */}
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] font-normal text-[#0A1E3F]/70 leading-tight truncate">
                              {car.brand}
                            </span>
                            <span className="text-[12px] font-bold text-[#0A1E3F] leading-tight truncate">
                              {car.name}
                            </span>
                          </div>
                        </div>

                        {/* BOTTOM DIV (Connected 2nd Div) */}
                        <div className={`w-full h-[24px] px-2 flex items-center rounded-b-[6px] bg-[#FAF7F2] ${
                          isSelected 
                            ? 'border-b-2 border-x-2 border-t border-[#0A1E3F] bg-[#0A1E3F]/12' 
                            : 'border-[1.5px] border-t-0 border-[#0A1E3F]'
                        }`}>
                          {carSoldOut ? (
                            <span className="w-full text-right text-[9px] font-bold text-red-700 uppercase tracking-wider">Sold Out</span>
                          ) : car.id === 'universal' ? (
                            <span className="w-full text-right text-[9px] font-medium text-[#0A1E3F]/70">15cm x 8cm</span>
                          ) : (
                            <span className="w-full text-right text-[9px] font-bold text-[#0A1E3F]/60 uppercase tracking-wider">Customized</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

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
                <strong className="font-bold text-[#0A1E3F]">One charger, 5 stands, complete vehicle and workspace ecosystem.</strong> Keep your car, desk and home organised with a dedicated charging setup.
              </p>

              {/* Module Cards Stack */}
              <div className="flex flex-col space-y-2.5 sm:space-y-3 w-full">
                {MODULE_OPTIONS.map(mod => {
                  const isSelected = selectedModuleIds.includes(mod.id);
                  const isWallOrTable = mod.id === 'wall' || mod.id === 'table';
                  const displayModName = mod.id === 'tray'
                    ? (currentCar.id === 'universal' ? 'Universal Centre Console Dock' : `${currentCar.name} Centre Console Dock`)
                    : mod.name;
                  const displayThumbImg = mod.id === 'tray' ? (currentCar.imgThumb || mod.thumbImg) : mod.thumbImg;
                  const moduleDesc = 
                    mod.id === 'vent' ? 'Keep your phone easily visible and within reach at the front of the car. The vent-mounted design makes it convenient for everyday driving and navigation.' :
                    mod.id === 'rear' ? 'Give rear passengers their own convenient charging position, keeping a phone accessible and charged during longer drives and road trips.' :
                    mod.id === 'tray' ? 'Designed to fit a wide range of car centre consoles with easy one-hand operation. Use it docked or simply pull up and slide right to undock the charger for handheld use.' :
                    mod.id === 'wall' ? 'Keep your phone securely mounted on the wall while charging, creating a dedicated charging spot without occupying desk or table space.' :
                    'Place on your desk, bedside table or workspace for a convenient upright charging setup that keeps your phone visible and accessible.';

                  return (
                    <div
                      key={mod.id}
                      className={`w-full p-2.5 sm:p-3 rounded-lg transition-all bg-[#FAF7F2] shadow-2xs flex items-center gap-2.5 sm:gap-3 ${
                        isWallOrTable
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
                disabled={isCurrentSelectionSoldOut}
                className={`w-full h-[48px] font-bold text-xs uppercase tracking-wider rounded-md shadow-sm flex items-center justify-center gap-2 transition ${
                  isCurrentSelectionSoldOut
                    ? 'bg-red-100 text-red-700 border-2 border-red-300 cursor-not-allowed'
                    : 'bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] cursor-pointer'
                }`}
              >
                {isCurrentSelectionSoldOut ? (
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
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    disablePictureInPicture
                    onError={() => setVideoError(true)}
                  >
                    <source src={videoUrl} type="video/mp4" />
                    <source src="/videos/5-in1-video.mp4" type="video/mp4" />
                    Your browser does not support HTML5 video.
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
                  <p className="text-xs sm:text-sm text-gray-300 max-w-md mx-auto leading-relaxed">
                    Place your video file in the codebase at:{' '}
                    <code className="bg-white/10 text-[#F4F0E6] px-2 py-0.5 rounded font-mono text-[11px] sm:text-xs">
                      public/videos/5-in1-video.mp4
                    </code>
                  </p>
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#0A1E3F] hover:bg-[#152E58] border border-white/20 text-[#F4F0E6] text-xs font-bold uppercase tracking-wider rounded-md transition shadow mt-2">
                    <Upload className="w-4 h-4" />
                    <span>Preview Local Video Now</span>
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
                  CHARGE ACROSS YOUR DAY.
                </h3>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed my-0">
                  The QicDock All-in-One Combo features a 25W Wireless Charging Pad with five dedicated stands for convenient phone placement across your daily routine. From in-car charging to your home and office setup, enjoy greater flexibility with one charger designed to work across multiple mounting options.
                </p>
              </div>
            </div>

            {/* 5-IN-1 COMBO SHOWCASE IMAGE (Directly connected below, no padding) */}
            <div className="w-screen relative left-1/2 -translate-x-1/2 m-0 p-0 overflow-hidden select-none bg-black">
              <img
                src={fiveInOneCarousel1}
                alt="5-in-1 Car Combo All-in-One Setup"
                className="w-full h-auto block m-0 p-0 object-cover"
                loading="lazy"
                decoding="async"
              />
            </div>


            {/* SECTION 1: CAR VENT MOBILE STAND (USER SPECIFIED COPY)   */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              {/* All texts left-aligned */}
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

              {/* Video Placeholder for Car Vent Mobile Stand */}
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                {!ventVideoError ? (
                  <div className="relative w-full h-full bg-[#0A1E3F] flex flex-col items-center justify-center">
                    <video
                      key={ventVideoUrl}
                      className="w-full h-full object-cover mx-auto block bg-black"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      onError={() => setVentVideoError(true)}
                    >
                      <source src={ventVideoUrl} type="video/mp4" />
                      <source src="/videos/car-vent-stand.mp4" type="video/mp4" />
                      Your browser does not support HTML5 video.
                    </video>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[#F4F0E6] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6] translate-x-0.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Car Vent Stand in Action
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#F4F0E6]/70 max-w-xs mt-0.5">
                      Place video file in codebase at <code className="text-[#F4F0E6] bg-white/10 px-1 py-0.5 rounded font-mono">public/videos/car-vent-stand.mp4</code>
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input 
                        type="file" 
                        accept="video/mp4,video/webm,video/*" 
                        onChange={handleVentVideoUpload}
                        className="hidden" 
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Single div container holding all 3 features in a row */}
              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Wind className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    AC Airflow Cooling
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Cool air from the AC vent helps manage heat buildup behind the charger, supporting consistent charging during navigation and long drives.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Secure Vent Grip
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Durable metal hook attachment holds the stand firmly onto compatible car vent slats, helping minimize movement and maintain stability on the road.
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
                    Powerful 25W magnetic wireless charging designed to meet applicable Qi standards, with easy phone alignment for compatible iPhones and Android devices.
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION 2: REAR PASSENGER HEADREST STAND                 */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Rear Passenger Headrest Stand
                </h2>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  QICDOCK brings wireless charging to rear passengers with a dedicated headrest mount. Enjoy easy phone access, hands-free entertainment, and convenient 25W magnetic wireless charging throughout your journey.
                </p>
              </div>

              {/* Video for Rear Seat (No overlay text) */}
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                {!rearVideoError ? (
                  <div className="relative w-full h-full bg-[#0A1E3F] flex flex-col items-center justify-center">
                    <video
                      key={rearVideoUrl}
                      className="w-full h-full object-cover mx-auto block bg-black"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      onError={() => setRearVideoError(true)}
                    >
                      <source src={rearVideoUrl} type="video/mp4" />
                      <source src="/videos/rear-seat-mount.mp4" type="video/mp4" />
                      Your browser does not support HTML5 video.
                    </video>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[#F4F0E6] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6] translate-x-0.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Rear Seat Mount in Action
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#F4F0E6]/70 max-w-xs mt-0.5">
                      Place video file in codebase at <code className="text-[#F4F0E6] bg-white/10 px-1 py-0.5 rounded font-mono">public/videos/rear-seat-mount.mp4</code>
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input 
                        type="file" 
                        accept="video/mp4,video/webm,video/*" 
                        onChange={handleRearVideoUpload}
                        className="hidden" 
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Single div container holding all 3 features in a row */}
              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Easy Access
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    One hand operation with easy phone access for convinient on the go.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Secure Headrest Grip
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Strong metal hook design attaches firmly to the headrest rod, holding the mount steady even on bumpy rides.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Easy Install & Clean Setup
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Installs quickly without tools and keeps the phone mounted neatly behind the seat for a clutter-free rear-seat experience.
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION 3: VEHICLE-SPECIFIC CONSOLE DOCK TRAY             */}
            <section className="pt-4 pb-3 border-t border-[#0A1E3F]/15 space-y-3">
              <div className="space-y-1 text-left">
                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#0A1E3F] tracking-tight uppercase leading-tight my-1 text-left">
                  Vehicle-Specific Console Dock Tray
                </h2>
                <p className="text-xs sm:text-sm font-normal uppercase tracking-wider text-[#0A1E3F]/80 leading-snug my-0 text-left">
                  LESS CLUTTER. MORE CONVENIENCE.
                </p>
                <p className="text-xs sm:text-[13px] text-[#0A1E3F]/80 leading-relaxed pt-0.5 my-0 text-left">
                  Say goodbye to messy cables and chargers scattered around your car. QICDOCK keeps your charging setup neat, organised, and securely positioned in the centre console. Enjoy easy one-hand access and effortlessly undock your charger whenever needed.
                </p>
              </div>

              {/* Video for Vehicle-Specific Console Dock Tray */}
              <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#0A1E3F] border border-[#0A1E3F]/20 shadow-md group">
                {!trayVideoError ? (
                  <div className="relative w-full h-full bg-[#0A1E3F] flex flex-col items-center justify-center">
                    <video
                      key={trayVideoUrl}
                      className="w-full h-full object-cover mx-auto block bg-black"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      onError={() => setTrayVideoError(true)}
                    >
                      <source src={trayVideoUrl} type="video/mp4" />
                      <source src="/videos/console video.mp4" type="video/mp4" />
                      Your browser does not support HTML5 video.
                    </video>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0A1E3F] via-[#112D5E] to-[#0A1E3F] flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[#F4F0E6] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6] translate-x-0.5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Console Dock Tray in Action
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-[#F4F0E6]/70 max-w-xs mt-0.5">
                      Place video file in codebase at <code className="text-[#F4F0E6] bg-white/10 px-1 py-0.5 rounded font-mono">public/videos/console video.mp4</code>
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input 
                        type="file" 
                        accept="video/mp4,video/webm,video/*" 
                        onChange={handleTrayVideoUpload}
                        className="hidden" 
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Single div container holding all 3 features in a row */}
              <div className="bg-[#FAF7F2] border-[1.5px] border-[#0A1E3F] rounded-lg p-2.5 sm:p-3 grid grid-cols-3 divide-x divide-[#0A1E3F]/30 shadow-2xs pt-2.5">
                <div className="px-2 sm:px-3 space-y-1 first:pl-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Convenient Console Placement
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Keeps your phone within easy reach on the centre console for effortless access while parked.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Stable & Secure Mounting
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Provides a firm, reliable base that keeps your charger securely positioned, even on bumpy roads.
                  </p>
                </div>

                <div className="px-2 sm:px-3 space-y-1 last:pr-0">
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-[#0A1E3F]/10 flex items-center justify-center text-[#0A1E3F]">
                    <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[11px] sm:text-xs font-bold text-[#0A1E3F] leading-tight">
                    Multiple Car Compatibility
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-[#0A1E3F]/75 leading-tight m-0">
                    Choose from Universal or car-specific dock variants designed for a neat, seamless fit in your vehicle.
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION: WALL STAND */}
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
                    <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6]" />
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Wall Stand in Action
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input type="file" accept="video/mp4,video/webm,video/*" onChange={handleWallVideoUpload} className="hidden" />
                    </label>
                  </div>
                )}
              </div>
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

            {/* SECTION: TABLE STAND */}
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
                    <Play className="w-5 h-5 fill-[#F4F0E6] text-[#F4F0E6]" />
                    <span className="text-xs sm:text-sm font-bold tracking-wider uppercase text-[#F4F0E6] mt-2">
                      Table Stand in Action
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-[#F4F0E6] text-[10px] font-bold uppercase tracking-wider rounded transition border border-white/20 mt-2.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Select Video File</span>
                      <input type="file" accept="video/mp4,video/webm,video/*" onChange={handleTableVideoUpload} className="hidden" />
                    </label>
                  </div>
                )}
              </div>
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

        {/* ======================================================== */}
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
            disabled={isCurrentSelectionSoldOut}
            className={`flex-[2] h-[46px] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1.5 transition shadow ${
              isCurrentSelectionSoldOut
                ? 'bg-red-100 text-red-700 border-2 border-red-300 cursor-not-allowed'
                : 'bg-[#0A1E3F] hover:bg-[#152E58] active:scale-[0.99] text-[#F4F0E6] cursor-pointer'
            }`}
          >
            {isCurrentSelectionSoldOut ? (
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
                      <img src={img} alt="thumbnail" loading="lazy" decoding="async" className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-[#0A1E3F]">
                  {activeModalModule.name}
                </h3>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 mt-1.5 rounded bg-[#0A1E3F]/10 text-[#0A1E3F] text-xs font-bold uppercase tracking-wider">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Included in Car Combo</span>
                </div>
              </div>

              <p className="text-xs text-[#0A1E3F]/80 leading-relaxed">
                {activeModalModule.description}
              </p>

              {/* Key Features */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A1E3F] mb-2">
                  Key Highlights
                </h4>
                <ul className="space-y-1.5">
                  {activeModalModule.features.map((feat, fIdx) => (
                    <li key={fIdx} className="text-xs text-[#0A1E3F]/80 flex items-start gap-2">
                      <span className="text-[#0A1E3F] font-bold">✓</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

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
