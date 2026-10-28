import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ScrollStack, { ScrollStackItem } from '../components/ScrollStack';
import CompareModal from '../components/CompareModal';
import WhatsAppChatButton from '../components/WhatsAppChatButton';
import { Search, User, ShoppingBag, ChevronDown, Car, Smartphone, Check, RefreshCw, Zap, Star, Eye, CreditCard, Wind, MonitorSmartphone, Lightbulb, Layers, Home, BatteryCharging, Plus, ArrowRight, Facebook, Twitter, Instagram, Truck, ShieldCheck, CheckCircle2, Sparkles, Play, Pause, ChevronLeft, ChevronRight, Wrench, SlidersHorizontal } from 'lucide-react';
import { trackPageView } from '../lib/analytics';
import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import centerMountTransparentImg from '../assets/images/center-mount-transparent.webp';
import sharedHeroImg from '../assets/images/shared image.jpg';
import airVentImg from '../assets/images/air_vent_mount.webp';
import airVentJpg from '../assets/images/air_vent_mount.jpg';
import headrestMountImg from '../assets/images/headrest_mount.webp';
import headrestMountJpg from '../assets/images/headrest_mount.jpg';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import tableStandJpg from '../assets/images/table_stand_mount.jpg';
import wallStandImg from '../assets/images/wall_stand_mount.webp';
import wallStandJpg from '../assets/images/wall_stand_mount.jpg';
import m3Webp from '../assets/images/m3.webp';
import leftCarMountImg from '../assets/images/left_car_mount_1788721155876.webp';
import rightCarMountImg from '../assets/images/right_car_mount_1788721169113.webp';
import combinedImg from '../assets/images/3in1 copy.webp';
import comboImage1Img from '../assets/images/3in1 copy.webp';
import homeOfficeImg from '../assets/images/homeoffice1.jpeg';
import fronxEtcImg from '../assets/images/Fronx, Taisor, Glanza and Baleno.webp';
import ertigaImg from '../assets/images/Ertiga.webp';
import swiftDzireImg from '../assets/images/Dzire and Swift.webp';
import threeXoImg from '../assets/images/3XO.webp';
import universalPadImg from '../assets/images/Universal_.webp';
import twoInOneCombo1Img from '../assets/images/2in1combo_1.jpeg';
import fiveInOneLandingImg from '../assets/images/5in1landing1.jpeg';
import threeInOneLandingImg from '../assets/images/3in1landing2.jpeg';
import heroSection1Img from '../assets/images/herosection1.jpeg';
import brandPurposeShowcaseImg from '../assets/images/QICDOCK Brand Purpose Showcase (1) (1).png';

interface CategoryItem {
  id: string;
  title: string;
  tag: string;
  desc: string;
  price: string;
  originalPrice?: string;
  badge: string;
  img: string;
  link: string;
  cta: string;
}

const FAQS = [
  {
    q: "What makes QICDOCK different from a regular wireless charger?",
    a: "QICDOCK uses one 25W charging pad with interchangeable stands, reducing cable clutter. Its PCB is positioned near the connector instead of the centre of the pad to help minimise heat buildup."
  },
  {
    q: "Is QICDOCK compatible with all smartphones?",
    a: "QICDOCK works best with MagSafe-compatible iPhones and also supports Qi wireless charging standards. Charging speeds may vary for non-MagSafe smartphones."
  },
  {
    q: "Should I use my phone while charging?",
    a: "Avoid heavy phone usage, such as gaming or streaming, while charging. It generates additional heat and may slow down charging speed."
  },
  {
    q: "Does QICDOCK deliver 25W charging to every phone?",
    a: "QICDOCK supports up to 25W charging. Actual speed depends on your phone's compatibility, power adapter, battery level, and temperature."
  },
  {
    q: "Can I use QICDOCK with my phone case on?",
    a: "Yes, compatible magnetic wireless-charging cases can be used with QICDOCK. Thick cases, metal attachments, or cases without proper magnetic alignment may affect charging performance and magnetic attachment."
  },
  {
    q: "Will I face heating-related issues while charging?",
    a: "Some heating is normal. Temperatures above 28°C, heavy phone usage, and poor ventilation, especially inside a centre console, may increase heat and reduce charging speed."
  },
  {
    q: "Which power adapter should I use for 25W charging?",
    a: "QICDOCK supports up to 25W charging. Use a compatible power adapter, as an unsuitable adapter or heat generated during charging may slow down the charging speed."
  },
  {
    q: "Which cars are compatible with QICDOCK?",
    a: "QICDOCK offers a Universal Centre Console Dock (15 × 8 cm) designed for most cars, along with dedicated variants for Maruti Suzuki Fronx, Baleno, Swift, Dzire, and Ertiga; Toyota Taisor and Glanza; and Mahindra XUV 3XO. Fitment depends on the selected variant."
  },
  {
    q: "Does QICDOCK work only in cars?",
    a: "No! QICDOCK is a modular charging ecosystem designed for your car, home, and office. Choose from the 3-in-1 Car Combo, 2-in-1 Home & Office Combo, or 5-in-1 All-in-One Combo, all using the same interchangeable wireless charging pad."
  }
];

const HOW_IT_WORKS_STEPS = [
  {
    title: 'One Charger, Multiple Spots',
    desc: "Charge across your car, home, and office with one wireless charging pad. QICDOCK's interchangeable stands offer multiple charging spots without the need for separate chargers.",
    icon: Car,
    bgClass: 'bg-[#FAF7F0]',
    titleColor: 'text-[#0A1E3F]',
    descColor: 'text-gray-600',
    watermarkColor: 'text-[#0A1E3F]',
    badgeClass: 'bg-[#0A1E3F]/10 text-[#0A1E3F] border-[#0A1E3F]/20',
    numColor: 'text-[#0A1E3F]/60',
    pillClass: 'bg-white/80 text-[#0A1E3F] border-[#0A1E3F]/15',
    iconBoxClass: 'bg-[#0A1E3F]/5 border-[#0A1E3F]/20',
    iconColor: 'text-[#0A1E3F]'
  },
  {
    title: 'Set Up Your Stand',
    desc: "Easily install your preferred QICDOCK stand on your car's AC vent, centre console, rear headrest, desk, or wall for convenient charging access.",
    icon: MonitorSmartphone,
    bgClass: 'bg-[#F6EFE2]',
    titleColor: 'text-[#0A1E3F]',
    descColor: 'text-gray-600',
    watermarkColor: 'text-[#0A1E3F]',
    badgeClass: 'bg-[#0A1E3F]/10 text-[#0A1E3F] border-[#0A1E3F]/20',
    numColor: 'text-[#0A1E3F]/60',
    pillClass: 'bg-white/80 text-[#0A1E3F] border-[#0A1E3F]/15',
    iconBoxClass: 'bg-[#0A1E3F]/5 border-[#0A1E3F]/20',
    iconColor: 'text-[#0A1E3F]'
  },
  {
    title: 'Slide, Snap & Charge',
    desc: 'Slide the charging pad onto your stand, connect it to power, and magnetically attach your compatible phone for effortless wireless charging without plugging in your phone.',
    icon: RefreshCw,
    bgClass: 'bg-[#EFE7D4]',
    titleColor: 'text-[#0A1E3F]',
    descColor: 'text-gray-600',
    watermarkColor: 'text-[#0A1E3F]',
    badgeClass: 'bg-[#0A1E3F]/10 text-[#0A1E3F] border-[#0A1E3F]/20',
    numColor: 'text-[#0A1E3F]/60',
    pillClass: 'bg-white/80 text-[#0A1E3F] border-[#0A1E3F]/15',
    iconBoxClass: 'bg-[#0A1E3F]/5 border-[#0A1E3F]/20',
    iconColor: 'text-[#0A1E3F]'
  },
  {
    title: 'Switch Spots Effortlessly',
    desc: 'Simply detach the charging pad and move it to another QICDOCK stand. Enjoy flexible, convenient, and clutter-free charging wherever you need it.',
    icon: Zap,
    bgClass: 'bg-[#0A1E3F]',
    titleColor: 'text-[#FAF7F0]',
    descColor: 'text-[#FAF7F0]/85',
    watermarkColor: 'text-[#FAF7F0]',
    badgeClass: 'bg-[#FAF7F0]/15 text-[#FAF7F0] border-[#FAF7F0]/30',
    numColor: 'text-[#FAF7F0]/60',
    pillClass: 'bg-[#FAF7F0]/10 text-[#FAF7F0] border-[#FAF7F0]/20',
    iconBoxClass: 'bg-[#FAF7F0]/10 border-[#FAF7F0]/20',
    iconColor: 'text-[#FAF7F0]'
  }
];

export default function HomePage() {
  const navigate = useNavigate();
  const [activeHeroTabId, setActiveHeroTabId] = useState('hero-1');
  const [showAllFaqs, setShowAllFaqs] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const HERO_SLIDES = [
    {
      id: 'hero-1',
      line1: '',
      line2: '',
      img: heroSection1Img,
      path: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands'
    },
    {
      id: '5-in-1',
      line1: '5-IN-1',
      line2: 'CAR COMBO',
      img: fiveInOneLandingImg,
      path: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands'
    },
    {
      id: '3-in-1',
      line1: '3-IN-1',
      line2: 'CAR COMBO',
      img: threeInOneLandingImg,
      path: '/category/3-in-1-car-combo-25W-wireless-charger'
    },
    {
      id: '2-in-1',
      line1: '2-IN-1',
      line2: 'HOME & OFFICE',
      img: twoInOneCombo1Img,
      path: '/category/home-and-office-combo-25W-wireless-charger'
    }
  ];
  const HERO_TABS = HERO_SLIDES.slice(1);
  const currentSlideIndex = Math.max(0, HERO_SLIDES.findIndex(s => s.id === activeHeroTabId));
  const currentHeroTab = HERO_SLIDES[currentSlideIndex] || HERO_SLIDES[0];

  const touchStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const goToSlideIndex = (index: number) => {
    const wrappedIndex = (index + HERO_SLIDES.length) % HERO_SLIDES.length;
    setActiveHeroTabId(HERO_SLIDES[wrappedIndex].id);
  };

  const handleHeroPointerDown = (clientX: number) => {
    touchStartXRef.current = clientX;
    didSwipeRef.current = false;
  };

  const handleHeroPointerUp = (clientX: number) => {
    if (touchStartXRef.current === null) return;
    const deltaX = clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 40) {
      didSwipeRef.current = true;
      if (deltaX < 0) {
        goToSlideIndex(currentSlideIndex + 1);
      } else {
        goToSlideIndex(currentSlideIndex - 1);
      }
    }
  };

  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);
  const [playingCategories, setPlayingCategories] = useState<Record<string, boolean>>({});
  const marqueeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const toggleCategory = (id: string) => {
    setOpenCategoryId(prev => (prev === id ? null : id));
  };

  const togglePlay = (id: string) => {
    setPlayingCategories(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleScrollDrawer = (id: string, direction: 'left' | 'right') => {
    const container = marqueeRefs.current[id];
    if (container) {
      const scrollAmount = direction === 'left' ? -340 : 340;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const categoryTabs = [
    { id: '5-in-1-combo', name: '5-in-1 Car Combo', path: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands' },
    { id: 'car-combo', name: '3-in-1 Car Combo', path: '/category/3-in-1-car-combo-25W-wireless-charger' },
    { id: 'home-office', name: '2-in-1 Home and Office Combo', path: '/category/home-and-office-combo-25W-wireless-charger' },
  ];

  const categoryProductsMap: Record<string, CategoryItem[]> = {
    'vehicle-specific': [
      {
        id: 'fronx',
        title: 'Maruti Suzuki Fronx 25W Dock',
        tag: 'Fronx 2023-25',
        desc: 'Custom console tray fast wireless charging dock with MagSafe hold.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'Best Seller',
        img: fronxEtcImg,
        link: '/product/fronx',
        cta: 'View Fronx Dock'
      },
      {
        id: 'ertiga',
        title: 'Maruti Suzuki Ertiga 25W Dock',
        tag: 'Ertiga 2019-25',
        desc: 'Cooled console cavity integration with high-traction silicone.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'High Demand',
        img: ertigaImg,
        link: '/product/ertiga',
        cta: 'View Ertiga Dock'
      },
      {
        id: 'swift',
        title: 'Maruti Suzuki Swift (4th Gen) Dock',
        tag: 'Swift 2024-25',
        desc: 'Contoured dashboard console tray 25W magnetic pad.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'Latest Gen',
        img: swiftDzireImg,
        link: '/product/swift',
        cta: 'View Swift Dock'
      },
      {
        id: '3xo',
        title: 'Mahindra XUV 3XO 25W Dock',
        tag: '3XO 2024-25',
        desc: 'Center console tray dock tailored specifically for XUV 3XO cockpit.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'New Arrival',
        img: threeXoImg,
        link: '/product/3xo',
        cta: 'View 3XO Dock'
      },
      {
        id: 'baleno',
        title: 'Maruti Suzuki Baleno 25W Dock',
        tag: 'Baleno 2022-25',
        desc: 'Direct drop-in console cavity 25W wireless charging pad.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'OEM Direct',
        img: fronxEtcImg,
        link: '/product/baleno',
        cta: 'View Baleno Dock'
      },
      {
        id: 'taisor',
        title: 'Toyota Cruiser Taisor 25W Dock',
        tag: 'Taisor 2024-25',
        desc: 'Dashboard console OEM-fit 25W fast wireless dock.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'New Release',
        img: fronxEtcImg,
        link: '/product/taisor',
        cta: 'View Taisor Dock'
      },
      {
        id: 'glanza',
        title: 'Toyota Glanza 25W Dock',
        tag: 'Glanza 2022-25',
        desc: 'Lower gear storage 25W rapid magnetic charging tray.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'Direct Fit',
        img: fronxEtcImg,
        link: '/product/glanza',
        cta: 'View Glanza Dock'
      },
      {
        id: 'dzire',
        title: 'Maruti Suzuki Dzire 25W Dock',
        tag: 'Dzire 2020-25',
        desc: 'Custom console pocket 25W magnetic charging hub.',
        price: '₹2,349',
        originalPrice: '₹3,449',
        badge: 'OEM Fit',
        img: swiftDzireImg,
        link: '/product/dzire',
        cta: 'View Dzire Dock'
      },
      {
        id: 'universal',
        title: 'Universal Automotive Charging Pad',
        tag: 'Universal Fit',
        desc: 'High-friction nano-suction silicone 25W pad for any car dashboard or console.',
        price: '₹2,098',
        originalPrice: '₹3,299',
        badge: 'All Vehicles',
        img: universalPadImg,
        link: '/product/universal',
        cta: 'View Universal Pad'
      }
    ],
    'home-office': [
      {
        id: 'ho-combo',
        title: '2-in-1 Home and Office Combo 25W Wireless Charging Pad + 2 Stands',
        tag: 'Workstation Pack',
        desc: '',
        price: '₹2,335',
        originalPrice: '₹3,007',
        badge: '22% off',
        img: homeOfficeImg,
        link: '/category/home-and-office-combo-25W-wireless-charger',
        cta: 'Go to page'
      }
    ],
    'car-combo': [
      {
        id: 'car-combo-3in1',
        title: '3-in-1 Car Combo 25W Wireless Charging Pad + 3 Stands',
        tag: 'Cockpit Ready',
        desc: '',
        price: '₹2,335',
        originalPrice: '₹3,007',
        badge: '22% off',
        img: threeInOneLandingImg,
        link: '/category/3-in-1-car-combo-25W-wireless-charger',
        cta: 'Go to page'
      }
    ],
    '5-in-1-combo': [
      {
        id: 'car-combo-5in1',
        title: '5-in-1 Car Combo 25W Wireless Charging Pad + 4 Stands + 1 Dock',
        tag: 'New Arrival',
        desc: '',
        price: '₹2,634',
        originalPrice: '₹3,455',
        badge: 'New',
        img: fiveInOneLandingImg,
        link: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands',
        cta: 'Go to page'
      }
    ]
  };

  useEffect(() => {
    trackPageView('Home');
  }, []);

  return (
    <>
      {/* Hero Section */}
      <main className="relative flex flex-col items-center overflow-hidden pt-1 pb-5 sm:pt-2 sm:pb-6 md:pt-4 md:pb-8">
        
        {/* Abstract Background Curves */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden opacity-[0.04]">
          <svg viewBox="0 0 1440 800" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full object-cover" preserveAspectRatio="none">
            {/* Generate multiple dense parallel sine waves */}
            {Array.from({ length: 25 }).map((_, i) => (
              <path 
                key={i} 
                d={`M-100,${100 + i * 30} C300,${-50 + i * 30} 500,${350 + i * 30} 900,${200 + i * 30} C1300,${50 + i * 30} 1500,${250 + i * 30} 1600,${200 + i * 30}`} 
                stroke="#0A1E3F" 
                strokeWidth="4" 
              />
            ))}
          </svg>
        </div>

        {/* Foreground Content - Centered Layout optimized for both Mobile and Desktop */}
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 flex flex-col items-center justify-center text-center">

          {/* Hero Section Main Image Carousel */}
          <div className="w-full max-w-[460px] sm:max-w-[490px] md:max-w-[510px] lg:max-w-[530px] mx-auto relative z-30 mt-0 mb-2 sm:mb-2.5 transition-all duration-300">
            <div
              onTouchStart={(e) => handleHeroPointerDown(e.touches[0].clientX)}
              onTouchEnd={(e) => handleHeroPointerUp(e.changedTouches[0].clientX)}
              onMouseDown={(e) => handleHeroPointerDown(e.clientX)}
              onMouseUp={(e) => handleHeroPointerUp(e.clientX)}
              className="relative group overflow-hidden rounded-2xl sm:rounded-3xl border-2 border-[#D6CDB8] hover:border-[#0A1E3F] bg-[#FAF7F0] shadow-[0_8px_25px_rgba(10,30,63,0.08)] hover:shadow-[0_14px_35px_rgba(10,30,63,0.18)] transition-all duration-300 aspect-[827/1023] select-none"
            >
              <div
                className="flex w-full h-full transition-transform duration-300 ease-out"
                style={{ transform: `translateX(-${currentSlideIndex * 100}%)` }}
              >
                {HERO_SLIDES.map((slide, idx) => (
                  <div
                    key={slide.id}
                    onClick={() => {
                      if (!didSwipeRef.current) {
                        navigate(slide.path);
                      }
                    }}
                    className="w-full h-full shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={slide.img}
                      alt={slide.line1 ? `${slide.line1} ${slide.line2}` : 'QicDock Versatile Charger'}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      decoding={idx === 0 ? 'sync' : 'async'}
                      draggable={false}
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  </div>
                ))}
              </div>

              {/* Mobile Carousel Controls (Inside frame on small screens) */}
              <button
                type="button"
                aria-label="Previous slide"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlideIndex(currentSlideIndex - 1);
                }}
                className="md:hidden absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FAF7F0]/85 hover:bg-[#0A1E3F] text-[#0A1E3F] hover:text-[#FAF7F0] border border-[#0A1E3F]/20 flex items-center justify-center shadow-md transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlideIndex(currentSlideIndex + 1);
                }}
                className="md:hidden absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FAF7F0]/85 hover:bg-[#0A1E3F] text-[#0A1E3F] hover:text-[#FAF7F0] border border-[#0A1E3F]/20 flex items-center justify-center shadow-md transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>

            {/* Desktop Carousel Controls (Outside frame so Hero Section 1 graphics are 100% unobstructed) */}
            <button
              type="button"
              aria-label="Previous slide"
              onClick={(e) => {
                e.stopPropagation();
                goToSlideIndex(currentSlideIndex - 1);
              }}
              className="hidden md:flex absolute -left-13 lg:-left-15 top-1/2 -translate-y-1/2 z-20 w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#FAF7F0] hover:bg-[#0A1E3F] text-[#0A1E3F] hover:text-[#FAF7F0] border-2 border-[#0A1E3F]/25 hover:border-[#0A1E3F] items-center justify-center shadow-md transition-all duration-200 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={(e) => {
                e.stopPropagation();
                goToSlideIndex(currentSlideIndex + 1);
              }}
              className="hidden md:flex absolute -right-13 lg:-right-15 top-1/2 -translate-y-1/2 z-20 w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#FAF7F0] hover:bg-[#0A1E3F] text-[#0A1E3F] hover:text-[#FAF7F0] border-2 border-[#0A1E3F]/25 hover:border-[#0A1E3F] items-center justify-center shadow-md transition-all duration-200 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Carousel Dots Below Image Div */}
            <div className="flex items-center justify-center gap-1.5 mt-2">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  onClick={() => setActiveHeroTabId(slide.id)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    currentSlideIndex === idx ? 'w-5 bg-[#0A1E3F]' : 'w-2 bg-[#0A1E3F]/30 hover:bg-[#0A1E3F]/60'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Hero Section Action Bar - Width locked to match Hero Carousel on Desktop & Mobile */}
          <div className="flex flex-col items-center justify-center text-center mt-0.5 mb-1 z-30 w-full max-w-[460px] sm:max-w-[490px] md:max-w-[510px] lg:max-w-[530px] gap-2">
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className="flex-1 bg-[#FAF7F0] border-2 border-[#0A1E3F] text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#FAF7F0] font-bold text-sm sm:text-base uppercase tracking-wider px-3 py-2.5 sm:py-3 rounded-md flex items-center justify-center gap-1.5 cursor-pointer transition font-['Anton'] shadow-md"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>COMPARE</span>
              </button>
              <button 
                onClick={() => navigate(currentHeroTab.path)}
                className="flex-[2] bg-[#0A1E3F] text-[#FAF7F0] font-bold text-sm sm:text-base uppercase tracking-wider px-4 py-2.5 sm:py-3 rounded-md flex items-center justify-center cursor-pointer hover:bg-[#152B52] transition font-['Anton'] shadow-md"
              >
                KNOW MORE
              </button>
            </div>
            <div className="w-full bg-[#EBE5D9] rounded-md p-1 grid grid-cols-3 gap-1 text-[#0A1E3F] font-bold uppercase tracking-wider border-2 border-[#0A1E3F]">
              {HERO_TABS.map((tab) => {
                const isActive = activeHeroTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveHeroTabId(tab.id)}
                    className={`py-1 sm:py-1.5 px-1 rounded-md font-bold cursor-pointer transition-colors duration-200 flex flex-col items-center justify-center text-center w-full ${
                      isActive 
                        ? 'bg-[#0A1E3F] text-[#FAF7F0] shadow-sm' 
                        : 'bg-transparent text-[#0A1E3F] hover:bg-[#0A1E3F]/10 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span className="text-sm sm:text-base md:text-lg font-bold leading-tight">{tab.line1}</span>
                    <span className="text-xs sm:text-sm font-bold leading-tight opacity-95">{tab.line2}</span>
                  </button>
                );
              })}
            </div>
          </div>

        </div>
      </main>

      {/* Shop By Categories Section with optimized spacing */}
      <section className="bg-[#EBE5D9] w-full pt-6 sm:pt-8 md:pt-9 pb-8 sm:pb-10 md:pb-12 border-t border-[#0A1E3F]/20 relative overflow-hidden">
        <div className="max-w-[1400px] mx-auto px-4 md:px-10">
          {/* Header */}
          <div className="text-center space-y-1.5 sm:space-y-2 mb-5 sm:mb-6 md:mb-7 flex flex-col items-center">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase mt-1">
              Shop By <span className="text-[#0A1E3F] relative inline-block">
                Categories
                <span className="absolute -bottom-1 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#0A1E3F]/40 to-transparent" />
              </span>
            </h2>
            <p className="text-[#1A2C4F] text-xs sm:text-sm md:text-base max-w-2xl mx-auto font-medium">
              Need just a stand, a charger or the whole setup? Find what fits your space, your car and your everyday.
            </p>
          </div>

          {/* Six Horizontal Category Accordion List */}
          <div className="flex flex-col gap-2.5 sm:gap-3 max-w-5xl mx-auto">
            {categoryTabs.map((tab) => {
              const isOpen = openCategoryId === tab.id;
              const products = categoryProductsMap[tab.id] || [];
              const isPlaying = !!playingCategories[tab.id];

              return (
                <div 
                  key={tab.id}
                  className="w-full transition-all duration-300 rounded-none overflow-hidden"
                >
                  {/* Category Button Bar */}
                  <button
                    onClick={() => toggleCategory(tab.id)}
                    aria-expanded={isOpen}
                    className={`w-full flex items-center justify-between px-5 sm:px-8 py-3.5 sm:py-4.5 md:py-5 rounded-none border-2 transition-all duration-300 text-left group cursor-pointer shadow-sm ${
                      isOpen
                        ? 'bg-[#0A1E3F] text-[#FAF7F0] border-[#0A1E3F] shadow-[0_8px_25px_rgba(10,30,63,0.25)]'
                        : 'bg-[#FAF7F0] text-[#0A1E3F] border-[#D6CDB8] hover:border-[#0A1E3F] hover:bg-[#FAF7F0]'
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:gap-4 flex-nowrap shrink-0 min-w-0">
                      <span className="font-['Anton'] font-bold text-base sm:text-xl md:text-2xl uppercase tracking-wider whitespace-nowrap">
                        {tab.name}
                      </span>
                    </div>

                    {/* Right Side Arrow Button - Rotates Down when Open, Right when Closed */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline opacity-80">
                        {isOpen ? 'Close' : 'View Docks'}
                      </span>
                      <span
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 border transition-transform duration-300 ease-in-out ${
                          isOpen
                            ? 'bg-[#FAF7F0] text-[#0A1E3F] border-[#FAF7F0] shadow-sm rotate-90'
                            : 'bg-[#0A1E3F]/10 text-[#0A1E3F] border-[#0A1E3F]/20 group-hover:bg-[#0A1E3F] group-hover:text-[#FAF7F0] group-hover:border-[#0A1E3F] rotate-0 group-hover:translate-x-0.5'
                        }`}
                      >
                        <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                      </span>
                    </div>
                  </button>

                  {/* Horizontal Animation Drawer - Appears Directly Below the Clicked Button */}
                  {isOpen && (
                    <div className="bg-[#FAF7F0] border-2 border-t-0 border-[#0A1E3F] p-2.5 sm:p-4 shadow-xl animate-drawer-expand origin-top">
                      {/* Controls inside Drawer (only if multiple items, like Car Specific) */}
                      {products.length > 1 && (
                        <div className="flex items-center justify-end gap-2 mb-2 pb-1.5 border-b border-[#E2DAC8]">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => togglePlay(tab.id)}
                              className="p-1.5 rounded-none bg-[#F4F0E6] border border-[#D6CDB8] hover:border-[#0A1E3F] text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#FAF7F0] transition-all duration-200 shadow-sm cursor-pointer"
                              title={isPlaying ? "Pause Motion" : "Play Motion"}
                              aria-label={isPlaying ? "Pause Motion" : "Play Motion"}
                            >
                              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                            </button>

                            <button
                              onClick={() => handleScrollDrawer(tab.id, 'left')}
                              className="p-1.5 rounded-none bg-[#F4F0E6] border border-[#D6CDB8] hover:border-[#0A1E3F] text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#FAF7F0] transition-all duration-200 shadow-sm cursor-pointer"
                              title="Scroll Left"
                              aria-label="Scroll Left"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleScrollDrawer(tab.id, 'right')}
                              className="p-1.5 rounded-none bg-[#F4F0E6] border border-[#D6CDB8] hover:border-[#0A1E3F] text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#FAF7F0] transition-all duration-200 shadow-sm cursor-pointer"
                              title="Scroll Right"
                              aria-label="Scroll Right"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Moving Marquee or Single Showcase Track */}
                      <div className="relative w-full overflow-hidden">
                        {products.length === 1 ? (
                          <div className="py-1 px-1 flex justify-center">
                             <Link
                                to={products[0].link}
                                className="w-full max-w-[420px] bg-[#F4F0E6] rounded-none p-3.5 sm:p-4 flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:-translate-y-1 group shadow-sm hover:shadow-[0_12px_28px_rgba(10,30,63,0.16)] border border-[#D6CDB8] hover:border-[#0A1E3F] block"
                             >
                                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#0A1E3F] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                                <div className="relative z-10 flex flex-col">
                                  <div className="mb-2">
                                    <span className="text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 rounded-none mb-1 inline-block bg-[#0A1E3F]/10 border border-[#0A1E3F]/20 text-[#0A1E3F]">
                                      {products[0].tag}
                                    </span>
                                    <h3 className="text-base sm:text-lg font-['Anton'] text-[#0A1E3F] uppercase tracking-wide leading-tight group-hover:text-[#0A1E3F] transition-colors">
                                      {products[0].title}
                                    </h3>
                                  </div>

                                  {/* Product Image */}
                                  <div className="w-full h-40 sm:h-48 bg-white/40 rounded-none border border-[#E2DAC8] mb-2.5 flex items-center justify-center overflow-hidden p-1 relative group-hover:border-[#0A1E3F]/40 transition-colors">
                                    <img 
                                      src={products[0].img} 
                                      alt={products[0].title} 
                                      loading="lazy" 
                                      decoding="async" 
                                      className="w-full h-full object-contain rounded-none" 
                                    />
                                  </div>
                                </div>

                                <div className="mt-auto pt-2.5 border-t border-[#E2DAC8] relative z-10">
                                  <div className="flex items-baseline justify-between mb-2">
                                    <div>
                                      {products[0].originalPrice && (
                                        <span className="text-gray-500 line-through text-xs block font-medium leading-none mb-0.5">
                                          {products[0].originalPrice}
                                        </span>
                                      )}
                                      <span className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-none">
                                        {products[0].price}
                                      </span>
                                    </div>
                                    <span className="bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#15803d] text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-none uppercase tracking-wider">
                                      {products[0].badge}
                                    </span>
                                  </div>
                                  <div 
                                    className="w-full bg-[#0A1E3F] group-hover:bg-[#152B52] active:scale-98 text-[#FAF7F0] transition-all duration-200 py-2.5 rounded-none font-bold uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md text-center group-hover:shadow-[0_4px_16px_rgba(10,30,63,0.35)]"
                                  >
                                    <span>{products[0].cta}</span>
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                  </div>
                                </div>
                             </Link>
                          </div>
                        ) : (
                          <>
                            <div className="absolute left-0 top-0 bottom-0 w-4 sm:w-8 bg-gradient-to-r from-[#FAF7F0]/60 to-transparent z-20 pointer-events-none" />
                            <div className="absolute right-0 top-0 bottom-0 w-4 sm:w-8 bg-gradient-to-l from-[#FAF7F0]/60 to-transparent z-20 pointer-events-none" />

                            <div 
                              ref={(el) => (marqueeRefs.current[tab.id] = el)}
                              className="overflow-x-auto no-scrollbar py-1.5 px-1 cursor-grab active:cursor-grabbing snap-x snap-mandatory"
                            >
                              <div 
                                className={`flex gap-3 sm:gap-4 w-max ${isPlaying ? 'animate-combo-marquee' : ''}`}
                                onMouseEnter={() => {
                                  if (isPlaying) togglePlay(tab.id);
                                }}
                              >
                                {[...products, ...products].map((product, idx) => (
                                  <Link
                                    key={`${product.id}-${idx}`}
                                    to={product.link}
                                    className="w-[72vw] max-w-[260px] sm:w-[270px] md:w-[280px] shrink-0 bg-[#F4F0E6] rounded-none p-3 sm:p-3.5 flex flex-col justify-between relative overflow-hidden transition-all duration-300 hover:-translate-y-1 group shadow-sm hover:shadow-[0_12px_28px_rgba(10,30,63,0.16)] border border-[#D6CDB8] hover:border-[#0A1E3F] block snap-start"
                                  >
                                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#0A1E3F] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

                                    <div className="relative z-10 flex flex-col">
                                      <div className="mb-2">
                                        <span className="text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 rounded-none mb-1 inline-block bg-[#0A1E3F]/10 border border-[#0A1E3F]/20 text-[#0A1E3F]">
                                          {product.tag}
                                        </span>
                                        <h3 className="text-sm sm:text-base font-bold text-[#0A1E3F] leading-snug group-hover:text-[#0A1E3F] transition-colors line-clamp-1">
                                          {product.title}
                                        </h3>
                                        <p className="text-[#1A2C4F] text-[11px] font-medium line-clamp-1 mt-0.5">{product.desc}</p>
                                      </div>

                                      <div className="w-full h-32 sm:h-36 bg-transparent rounded-none border border-[#E2DAC8] mb-2 flex items-center justify-center overflow-hidden px-3 py-0 relative group-hover:border-[#0A1E3F]/40 transition-colors">
                                        <img 
                                          src={product.img} 
                                          alt={product.title} 
                                          loading="lazy" 
                                          decoding="async" 
                                          className="w-full h-full object-cover rounded-none" 
                                        />
                                      </div>
                                    </div>

                                    <div className="mt-auto pt-2 border-t border-[#E2DAC8] relative z-10">
                                      <div className="flex items-baseline justify-between mb-2">
                                        <div>
                                          {product.originalPrice && (
                                            <span className="text-gray-500 line-through text-[11px] block font-medium leading-none mb-0.5">{product.originalPrice}</span>
                                          )}
                                          <span className="text-lg sm:text-xl font-['Anton'] text-[#0A1E3F] tracking-wide leading-none">{product.price}</span>
                                        </div>
                                        <span className="bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#15803d] text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-none uppercase tracking-wider">
                                          {product.badge}
                                        </span>
                                      </div>
                                      <div 
                                        className="w-full bg-[#0A1E3F] group-hover:bg-[#152B52] active:scale-98 text-[#FAF7F0] transition-all duration-200 py-2 rounded-none font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 shadow-md text-center group-hover:shadow-[0_4px_16px_rgba(10,30,63,0.35)]"
                                      >
                                        <span>{product.cta}</span>
                                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                                      </div>
                                    </div>
                                  </Link>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Master Categories Page Link */}
          <div className="mt-6 sm:mt-8 text-center flex justify-center px-4 relative z-10">
            <Link
              to="/category"
              className="inline-flex items-center justify-center gap-3 bg-[#0A1E3F] hover:bg-[#152B52] active:scale-95 text-[#FAF7F0] font-bold text-xs sm:text-sm uppercase tracking-widest px-8 sm:px-10 py-3.5 sm:py-4 rounded-none shadow-xl shadow-[#0A1E3F]/20 transition-all group"
            >
              <span>Find your Qicdock</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* Vehicle Compatibility & Car Assistant Section */}
      <section id="compatibility" className="bg-[#F4F0E6] w-full py-5 sm:py-6 md:py-8 px-4 md:px-10">
        <div className="max-w-[1400px] mx-auto">
          {/* Interactive Assistant Launch Banner */}
          <div className="bg-[#FAF7F0] border-2 border-[#0A1E3F] rounded-none p-5 sm:p-6 md:p-7 flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 shadow-xl relative overflow-hidden">
            <div className="space-y-1.5 sm:space-y-2 text-center md:text-left z-10">
              <h3 className="text-xl sm:text-2xl md:text-3xl font-['Anton'] text-[#0A1E3F] uppercase">
                Not sure which Combo fits your requirements?
              </h3>
              <p className="text-gray-600 text-xs sm:text-sm max-w-xl">
                Chat with our assistant to match your exact combo and add the combo directly to cart in seconds!
              </p>
            </div>

            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('openCarFinderChatbot'));
              }}
              className="z-10 whitespace-nowrap bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-6 py-3.5 sm:py-4 rounded-none text-xs sm:text-sm font-bold tracking-widest uppercase transition-all shadow-md flex items-center gap-2.5 cursor-pointer transform hover:scale-105"
            >
              <span>Qicdock Assistant</span>
            </button>
          </div>
        </div>
      </section>

      {/* About Us Highlight Section */}
      <section className="bg-[#FAF7F0] w-full py-6 sm:py-7 md:py-8 px-4 md:px-8 border-t border-[#0A1E3F]/20">
        <div className="max-w-[1400px] mx-auto">
          <div className="space-y-3 max-w-4xl text-left">
            <span className="text-[#0A1E3F] text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase bg-[#0A1E3F]/10 border border-[#0A1E3F]/25 px-2.5 py-0.5 rounded-none inline-block">
              ABOUT QICDOCK
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase leading-tight m-0">
              Designed to Adapt
            </h2>
            <div className="space-y-2 text-gray-700 text-xs sm:text-sm leading-relaxed">
              <p>
                QicDock brings you innovative wireless charging solutions that features a 25W Wireless modular charger bundled with versatile stands/mounts combinations for flexible use. This includes AC air vent , car console, rear passenger headrest stand, table stand and wall stand. Equipped with MagSafe, it provides on the go charging for every occasion.
              </p>
              <p>
                The charger can be combined/used with car specific car console mount give it your car an aesthetic look. You can order custom car dock for Fronx, Baleno, Swift, Dzire, Ertiga, Glanza, Taisor and 3XO with more car models to be added soon.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-start gap-4 pt-1.5">
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A1E3F]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>100% Fit Guarantee</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A1E3F]">
                <Zap className="w-3.5 h-3.5 text-[#0A1E3F]" />
                <span>25W Qi2 Fast Wireless</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A1E3F]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0A1E3F]" />
                <span>6 Month Warranty</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Brand Purpose Showcase Banner - Full Width, No Left/Right Padding */}
      <section className="w-full px-0 border-t border-[#0A1E3F]/20 bg-[#FAF7F0]">
        <img
          src={brandPurposeShowcaseImg}
          alt="QICDOCK Brand Purpose Showcase"
          loading="lazy"
          decoding="async"
          className="w-full h-auto block object-cover"
        />
      </section>

      {/* Integrated Solutions Section (Clean, without side image) - Positioned below About QicDock */}
      <section className="bg-[#F4F0E6] text-[#0A1E3F] w-full py-8 sm:py-10 md:py-12 px-4 sm:px-6 lg:px-10 border-t border-[#0A1E3F]/15">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center space-y-2 mb-6 sm:mb-8 max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl md:text-5xl leading-tight font-['Anton'] tracking-tight text-[#0A1E3F] uppercase">
              VERSATILE CHARGING SOLUTIONS FOR EVERY LIFESTYLE
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Feature 1 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <h3 className="text-base sm:text-lg font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">1. One Charger, Multiple Possibilities</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                QICDOCK brings convenience to your everyday charging experience with versatile charging combinations designed for your car, home, and office. Switch between compatible stands and setups to create a charging solution that adapts to your needs.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <h3 className="text-base sm:text-lg font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">2. Less Clutter, More Convenience</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                Simplify your everyday setup with QICDOCK's innovative slide-and-snap design. Easily switch between compatible configurations while keeping your devices accessible and your space organised. One smart ecosystem, multiple ways to power your day.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <h3 className="text-base sm:text-lg font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">3. Designed for Smarter Charging</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                Every detail of QICDOCK is designed with functionality in mind. With thoughtfully engineered components and a practical design, QICDOCK delivers a convenient, streamlined charging experience that fits seamlessly into your daily routine.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section - Scroll Stack UI Theme */}
      <section className="bg-[#F4F0E6] w-full py-8 sm:py-10 md:py-14 px-4 md:px-10 border-t border-[#111]">
        <div className="max-w-[1000px] mx-auto">
          {/* Header */}
          <div className="text-center space-y-1.5 mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">
              How <span className="text-[#0A1E3F]">QICDOCK</span> Works
            </h2>
            <p className="text-gray-600 text-xs sm:text-sm md:text-base font-medium max-w-xl mx-auto">
              Scroll through the four modular steps—from combo matching to instant 25W wireless charging.
            </p>
          </div>

          {/* React Bits ScrollStack Component */}
          <ScrollStack
            useWindowScroll={true}
            itemDistance={120}
            itemStackDistance={24}
            stackPosition="15%"
            itemScale={0.04}
            dimAmount={0.12}
            holdDistance={160}
            className="w-full"
          >
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <ScrollStackItem
                key={step.title}
                itemClassName={`!h-auto !min-h-[17rem] sm:!min-h-[19rem] md:!min-h-[20rem] !rounded-2xl !border-2 !border-[#0A1E3F] !p-6 sm:!p-8 md:!p-10 shadow-[0_12px_36px_rgba(10,30,63,0.16)] ${step.bgClass} ${step.title === 'Switch Spots Effortlessly' ? '!bg-[#0A1E3F]' : ''}`}
              >
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 h-full">
                  <div className="space-y-2.5 sm:space-y-3.5 max-w-xl">
                    <h3 className={`text-xl sm:text-2xl md:text-3xl font-['Anton'] uppercase tracking-wide leading-tight ${step.titleColor}`}>
                      {step.title}
                    </h3>

                    <p className={`text-xs sm:text-sm md:text-base leading-relaxed ${step.descColor}`}>
                      {step.desc}
                    </p>
                  </div>

                  {/* Icon Badge Graphic (No Image) */}
                  <div className="shrink-0 self-start md:self-center">
                    <div className={`w-14 h-14 sm:w-18 sm:h-18 md:w-20 md:h-20 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 shadow-inner ${step.iconBoxClass}`}>
                      <step.icon className={`w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10 ${step.iconColor}`} />
                    </div>
                  </div>
                </div>
              </ScrollStackItem>
            ))}
          </ScrollStack>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="bg-[#F4F0E6] w-full py-8 sm:py-10 md:py-12 px-4 md:px-10 border-t border-[#111]">
        <div className="max-w-[800px] mx-auto">
          {/* Header */}
          <div className="text-center space-y-2 mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">
              Got Questions? <span className="text-[#0A1E3F]">We Have Answers.</span>
            </h2>
            <p className="text-gray-600 text-xs sm:text-sm md:text-base font-medium max-w-2xl mx-auto">
              Everything you need to know about compatibility, installation, and delivery.
            </p>
          </div>

          <div className="space-y-3 sm:space-y-4">
            {(showAllFaqs ? FAQS : FAQS.slice(0, 5)).map((faq, i) => (
              <details key={i} className="bg-[#FAF7F0] border-2 border-[#0A1E3F]/40 rounded-none group overflow-hidden transition-colors hover:border-[#0A1E3F] [&_summary::-webkit-details-marker]:hidden">
                <summary className="p-4 sm:p-6 flex justify-between items-center cursor-pointer list-none">
                  <h3 className="text-[#0A1E3F] font-medium text-sm sm:text-[15px] group-hover:text-[#0A1E3F] transition-colors pr-6 sm:pr-8">{faq.q}</h3>
                  <div className="relative w-5 h-5 flex-shrink-0 flex items-center justify-center text-gray-600 group-hover:text-[#0A1E3F] transition-colors">
                    <Plus className="w-5 h-5 absolute transition-transform duration-300 group-open:rotate-45" />
                  </div>
                </summary>
                <div className="px-4 sm:px-6 pb-4 sm:pb-6 text-gray-600 text-xs sm:text-sm leading-relaxed border-t border-[#E2DAC8] pt-3 sm:pt-4 mt-2">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>

          {!showAllFaqs && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setShowAllFaqs(true)}
                className="px-6 py-3 bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152B52] font-bold text-xs uppercase tracking-widest rounded-none transition-all cursor-pointer shadow-sm"
              >
                View More FAQs ({FAQS.length - 5} More)
              </button>
            </div>
          )}
        </div>
      </section>

      {/* CTA Section - Hidden on mobile */}
      <section className="hidden md:block bg-[#F4F0E6] w-full relative overflow-hidden border-t border-[#111]">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-20 mix-blend-luminosity"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#F4F0E6] via-[#F4F0E6]/80 to-transparent"></div>
        
        <div className="max-w-[1400px] mx-auto py-8 sm:py-10 md:py-12 px-4 md:px-10 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <span className="text-[#0A1E3F] font-bold tracking-[0.2em] text-xs md:text-sm uppercase mb-3 block">
              Automotive Interior
            </span>
            <p className="text-gray-600 text-xs sm:text-sm md:text-base mb-5 sm:mb-6 max-w-2xl mx-auto leading-relaxed">
              Find a charging solution engineered specifically around the way you drive. Zero messy cables, zero compromise.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <button 
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('openCarFinderChatbot'));
                }}
                className="bg-[#0A1E3F] text-[#F4F0E6] px-6 sm:px-8 py-3.5 sm:py-4 rounded-full font-bold uppercase tracking-widest text-xs sm:text-[13px] hover:bg-[#152B52] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                FIND YOUR CAR
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link 
                to="/category" 
                className="bg-transparent border border-[#0A1E3F] text-[#0A1E3F] px-6 sm:px-8 py-3.5 sm:py-4 rounded-full font-bold uppercase tracking-widest text-xs sm:text-[13px] hover:bg-[#152B52] hover:text-[#F4F0E6] transition-colors flex items-center justify-center gap-2"
              >
                SHOP UNIVERSAL
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Badges strip */}
        <div className="border-t border-b border-[#E2DAC8] bg-[#FAF7F0] py-4 sm:py-5 relative z-10">
          <div className="max-w-[1400px] mx-auto px-4 flex flex-col md:flex-row justify-center gap-6 md:gap-16">
            <div className="flex items-center gap-3 justify-center">
              <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-[#0A1E3F]" />
              <div className="text-left">
                <p className="text-[#0A1E3F] font-bold text-xs sm:text-sm">Free Express Shipping</p>
                <p className="text-gray-600 text-[11px] sm:text-xs">On all India orders above ₹999</p>
              </div>
            </div>
            <div className="flex items-center gap-3 justify-center">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#0A1E3F]" />
              <div className="text-left">
                <p className="text-[#0A1E3F] font-bold text-xs sm:text-sm">6 Month Warranty</p>
                <p className="text-gray-600 text-[11px] sm:text-xs">Reliable hardware warranty protection</p>
              </div>
            </div>
            <div className="flex items-center gap-3 justify-center">
              <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#0A1E3F]" />
              <div className="text-left">
                <p className="text-[#0A1E3F] font-bold text-xs sm:text-sm">100% Fit Guarantee</p>
                <p className="text-gray-600 text-[11px] sm:text-xs">Guaranteed vehicle compatibility</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WhatsApp Floating Chat Button */}
      <WhatsAppChatButton />

      {/* Comparison Modal */}
      <CompareModal isOpen={isCompareOpen} onClose={() => setIsCompareOpen(false)} />
    </>
  );
}
