import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ScrollStack, { ScrollStackItem } from '../components/ScrollStack';
import { Search, User, ShoppingBag, ChevronDown, Car, Smartphone, Check, RefreshCw, Zap, Star, Eye, CreditCard, Wind, MonitorSmartphone, Lightbulb, Layers, Home, BatteryCharging, Plus, ArrowRight, Facebook, Twitter, Instagram, Truck, ShieldCheck, CheckCircle2, Sparkles, Play, Pause, ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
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
import fiveInOneLandingImg from '../assets/images/5in1combolanding.jpeg';
import threeInOneLandingImg from '../assets/images/3in1landing.jpeg';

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
    num: '01',
    tag: 'STEP 01 // SELECTION',
    title: 'Choose Your Vehicle Fit',
    desc: 'Select your vehicle Make, Model, and Year in our compatibility tool. Whether you drive a Maruti Fronx, Swift, Mahindra 3XO, or any car with a 15×8 cm console, we have a custom engineered fit.',
    highlights: ['50+ Vehicle Matches', 'OEM Console Fitment', 'Universal Center Tray Option'],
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
    num: '02',
    tag: 'STEP 02 // MODULARITY',
    title: 'Pick Your Mounting Base',
    desc: 'Choose between console docks, air vent mounts, table stands, or headrest clips. All mounting stands share the exact same high-output 25W magnetic wireless charging core for seamless modular interchangeability.',
    highlights: ['Single-Core Architecture', 'Swap Stands in 2 Seconds', 'Car, Desk & Wall Ready'],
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
    num: '03',
    tag: 'STEP 03 // QUICK SETUP',
    title: 'Plug & Play Installation',
    desc: 'Drop the dock directly into your vehicle console or clip onto the horizontal vent. Connect directly via your car existing USB-C or 12V port with zero wire splicing, drilling, or dashboard modifications.',
    highlights: ['Zero Wire Cutting', '2-Minute Tool-Free Install', 'Preserves Car Warranty'],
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
    num: '04',
    tag: 'STEP 04 // ACTIVE POWER',
    title: 'Drop, Snap & Fast Charge',
    desc: 'Simply place your smartphone on the dock. Strong magnetic alignment holds it securely even during hard braking or cornering, delivering consistent 25W wireless fast power with remote PCB thermal dissipation.',
    highlights: ['25W Qi2 Fast Output', 'Remote PCB Heat Isolation', 'Strong Magnetic Lock'],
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
  const [activeHeroTabId, setActiveHeroTabId] = useState('5-in-1');
  const [showAllFaqs, setShowAllFaqs] = useState(false);
  const HERO_TABS = [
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
      img: homeOfficeImg,
      path: '/category/home-and-office-combo-25W-wireless-charger'
    },
    {
      id: 'car-specific',
      line1: 'CAR',
      line2: 'SPECIFIC',
      img: fronxEtcImg,
      path: '/category/vehicle-specific'
    }
  ];
  const currentHeroTab = HERO_TABS.find(t => t.id === activeHeroTabId) || HERO_TABS[0];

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
        title: '2-in-1 Home and Office Combo 25 Watt Wireless Charging Pad + 3 Stands',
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
        title: '3-in-1 Car Combo 25 Watt Wireless Charging Pad + 3 Stands',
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
        title: '5-in-1 Car Combo 25 Watt Wireless Charging Pad + 4 Stands',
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
      <main className="relative flex flex-col items-center overflow-hidden pt-1 pb-5 sm:pt-2 sm:pb-6 md:pt-3 md:pb-7">
        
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

        {/* Foreground Content - Centered Layout with tight spacing */}
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 flex flex-col items-center justify-center text-center">

          {/* Hero Section Main Image */}
          <div className="w-full max-w-[760px] mx-auto relative z-30 mt-0 mb-2 sm:mb-3 transition-all duration-300">
            <Link
              to={currentHeroTab.path}
              className={`relative group overflow-hidden rounded-2xl sm:rounded-3xl border-2 border-[#D6CDB8] hover:border-[#0A1E3F] bg-[#FAF7F0] shadow-[0_8px_25px_rgba(10,30,63,0.08)] hover:shadow-[0_14px_35px_rgba(10,30,63,0.18)] transition-all duration-300 block cursor-pointer p-0 m-0 ${
                activeHeroTabId === '5-in-1' 
                  ? 'aspect-[1216/1294] flex items-center justify-center' 
                  : 'aspect-[2.1/2.6] sm:aspect-[2.1/2]'
              }`}
            >
              <img 
                src={currentHeroTab.img} 
                alt="Product Closeup" 
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                className={`${
                  activeHeroTabId === '5-in-1' 
                    ? 'w-full h-full object-contain' 
                    : 'w-full h-full object-cover object-center'
                } group-hover:scale-105 transition-transform duration-500 ease-out select-none`} 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A1E3F]/15 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
            </Link>
          </div>

          {/* Hero Section Action Bar */}
          <div className="flex flex-col items-center justify-center text-center mt-1 mb-1 z-30 w-full max-w-[760px] px-4 gap-2">
            <div className="flex w-full gap-2">
              <button 
                onClick={() => navigate(currentHeroTab.path)}
                className="flex-1 bg-[#0A1E3F] text-[#FAF7F0] font-bold text-sm sm:text-base uppercase tracking-wider px-4 py-3 sm:py-3.5 rounded-md flex items-center justify-center cursor-pointer hover:bg-[#152B52] transition font-['Anton'] shadow-md"
              >
                KNOW MORE
              </button>
            </div>
            <div className="w-full bg-[#EBE5D9] rounded-md p-1.5 sm:p-2 grid grid-cols-4 gap-1.5 sm:gap-2 text-[#0A1E3F] font-bold uppercase tracking-wider border-2 border-[#0A1E3F]">
              {HERO_TABS.map((tab) => {
                const isActive = activeHeroTabId === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveHeroTabId(tab.id)}
                    className={`py-2 sm:py-2.5 px-1 sm:px-2 rounded-md font-['Anton'] cursor-pointer transition-colors duration-200 flex flex-col items-center justify-center text-center w-full ${
                      isActive 
                        ? 'bg-[#0A1E3F] text-[#FAF7F0] shadow-sm' 
                        : 'bg-transparent text-[#0A1E3F] hover:bg-[#0A1E3F]/10 opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span className="text-xs sm:text-sm leading-tight">{tab.line1}</span>
                    <span className="text-[10px] sm:text-xs leading-tight opacity-95">{tab.line2}</span>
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
                                      className="w-full h-full object-contain rounded-none group-hover:scale-105 transition-transform duration-500" 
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

                                      <div className="w-full h-32 sm:h-36 bg-transparent rounded-none border border-[#E2DAC8] mb-2 flex items-center justify-center overflow-hidden p-0 relative group-hover:border-[#0A1E3F]/40 transition-colors">
                                        <img 
                                          src={product.img} 
                                          alt={product.title} 
                                          loading="lazy" 
                                          decoding="async" 
                                          className="w-full h-full object-cover rounded-none group-hover:scale-105 transition-transform duration-500" 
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
                Need help matching your Qicdock Wireless Dock?
              </h3>
              <p className="text-gray-600 text-xs sm:text-sm max-w-xl">
                Chat with our assistant to match your exact console cavity and add the 25W Qi2 wireless dock directly to cart in seconds!
              </p>
            </div>

            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('openCarFinderChatbot'));
              }}
              className="z-10 whitespace-nowrap bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-6 py-3.5 sm:py-4 rounded-none text-xs sm:text-sm font-bold tracking-widest uppercase transition-all shadow-md flex items-center gap-2.5 cursor-pointer transform hover:scale-105"
            >
              <span>Launch Car Assistant</span>
            </button>
          </div>
        </div>
      </section>

      {/* About Us Highlight Section */}
      <section className="bg-[#FAF7F0] w-full py-4 sm:py-5 md:py-6 px-4 md:px-8 border-t border-[#0A1E3F]/20">
        <div className="max-w-[1400px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-2 sm:space-y-2.5 max-w-2xl text-center lg:text-left">
            <span className="text-[#0A1E3F] text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase bg-[#0A1E3F]/10 border border-[#0A1E3F]/25 px-2.5 py-0.5 rounded-none inline-block">
              ABOUT QICDOCK
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase leading-tight m-0">
              PRECISION WIRELESS. <span className="text-[#0A1E3F]">ZERO CABLE CLUTTER.</span>
            </h2>
            <div className="space-y-1 text-gray-700 text-xs sm:text-sm leading-normal">
              <p>
                Our everyday spaces are filled with things that make life more complicated than they need to be. Wires, separate accessories, multiple mounts and products that solve one problem while creating another.
              </p>
              <p>
                QicDock was created to make things simpler. We wanted to bring together functionality, convenience and a premium feel without making everyday charging unnecessarily complicated or expensive.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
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
                <span>6-Month Warranty</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-center shrink-0">
            <Link
              to="/about"
              className="inline-flex items-center gap-2 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-5 sm:px-6 py-2.5 sm:py-3 rounded-none font-bold uppercase tracking-widest text-xs shadow-md transition-all hover:-translate-y-0.5"
            >
              <span>Learn More About Us</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Integrated Solutions Section (Clean, without side image) - Positioned below About QicDock */}
      <section className="bg-[#F4F0E6] text-[#0A1E3F] w-full py-8 sm:py-10 md:py-12 px-4 sm:px-6 lg:px-10 border-t border-[#0A1E3F]/15">
        <div className="max-w-[1400px] mx-auto">
          <div className="text-center space-y-2 mb-6 sm:mb-8 max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl md:text-5xl leading-tight font-['Anton'] tracking-tight text-[#0A1E3F] uppercase">
              Integrated Solutions for <span className="text-[#0A1E3F]">Every Space</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {/* Feature 1 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-[#0A1E3F]/10 flex items-center justify-center border border-[#0A1E3F]/25 text-[#0A1E3F] group-hover:bg-[#0A1E3F] group-hover:text-[#FAF7F0] transition-colors duration-300 mb-1.5 sm:mb-2">
                <Smartphone className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <h3 className="text-base sm:text-lg font-bold font-['Ubuntu'] tracking-wide text-[#0A1E3F]">Home + Office Versatility</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                Designed for both home and office setups. Switch QICDOCK between the wall mount and desk stand for convenient wireless charging wherever you work, relax or unwind.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-[#0A1E3F]/10 flex items-center justify-center border border-[#0A1E3F]/25 text-[#0A1E3F] group-hover:bg-[#0A1E3F] group-hover:text-[#FAF7F0] transition-colors duration-300 mb-1.5 sm:mb-2">
                <Car className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <h3 className="text-base sm:text-lg font-bold font-['Ubuntu'] tracking-wide text-[#0A1E3F]">Seamless Automotive Fit</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                Take the same QICDOCK charger on the road. Switch between the AC vent, console dock and rear-seat mount for a setup that fits every journey.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="space-y-2.5 sm:space-y-3 border-2 border-[#0A1E3F]/40 hover:border-[#0A1E3F] p-5 sm:p-6 rounded-none bg-[#FAF7F0] shadow-sm transition-all duration-300 hover:shadow-[0_10px_25px_rgba(10,30,63,0.1)] group">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-[#0A1E3F]/10 flex items-center justify-center border border-[#0A1E3F]/25 text-[#0A1E3F] group-hover:bg-[#0A1E3F] group-hover:text-[#FAF7F0] transition-colors duration-300 mb-1.5 sm:mb-2">
                <Zap className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <h3 className="text-base sm:text-lg font-bold font-['Ubuntu'] tracking-wide text-[#0A1E3F]">Smarter Thermal Design</h3>
              <p className="text-gray-600 leading-relaxed text-xs sm:text-sm">
                Designed for better heat management, QICDOCK places the PCB circuitry in the end connector rather than inside the main charging body, helping reduce heat around the charging pad during use.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section - Scroll Stack UI Theme */}
      <section className="bg-[#F4F0E6] w-full py-12 sm:py-16 md:py-24 px-4 md:px-10 border-t border-[#111]">
        <div className="max-w-[1000px] mx-auto">
          {/* Header */}
          <div className="text-center space-y-2 mb-8 sm:mb-12">
            <span className="text-[10px] sm:text-xs font-bold tracking-[0.25em] uppercase text-[#0A1E3F] bg-[#0A1E3F]/10 px-3 py-1 border border-[#0A1E3F]/20 inline-block">
              ENGINEERED SIMPLICITY
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase">
              How <span className="text-[#0A1E3F]">QICDOCK</span> Works
            </h2>
            <p className="text-gray-600 text-xs sm:text-sm md:text-base font-medium max-w-xl mx-auto">
              Scroll through the four modular steps—from vehicle matching to instant 25W wireless charging.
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
                key={step.num}
                itemClassName={`!h-auto !min-h-[17rem] sm:!min-h-[19rem] md:!min-h-[20rem] !rounded-2xl !border-2 !border-[#0A1E3F] !p-6 sm:!p-8 md:!p-10 shadow-[0_12px_36px_rgba(10,30,63,0.16)] ${step.bgClass}`}
              >
                {/* Large Background Watermark Number */}
                <span className={`absolute right-3 sm:right-6 -bottom-3 sm:-bottom-6 text-7xl sm:text-9xl md:text-[130px] font-['Anton'] opacity-15 select-none pointer-events-none leading-none ${step.watermarkColor}`}>
                  {step.num}
                </span>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 h-full">
                  <div className="space-y-2.5 sm:space-y-3.5 max-w-xl">
                    <div className="flex items-center gap-3">
                      <span className={`text-[10px] sm:text-xs font-bold tracking-widest uppercase px-2.5 py-1 rounded border ${step.badgeClass}`}>
                        {step.tag}
                      </span>
                      <span className={`text-xs font-mono font-bold ${step.numColor}`}>
                        0{idx + 1} / 04
                      </span>
                    </div>

                    <h3 className={`text-xl sm:text-2xl md:text-3xl font-['Anton'] uppercase tracking-wide leading-tight ${step.titleColor}`}>
                      {step.title}
                    </h3>

                    <p className={`text-xs sm:text-sm md:text-base leading-relaxed ${step.descColor}`}>
                      {step.desc}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {step.highlights.map((h, hIdx) => (
                        <span
                          key={hIdx}
                          className={`text-[11px] sm:text-xs font-semibold px-2.5 py-1 rounded-full border ${step.pillClass}`}
                        >
                          ✓ {h}
                        </span>
                      ))}
                    </div>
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
                <p className="text-[#0A1E3F] font-bold text-xs sm:text-sm">6-Month Warranty</p>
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

      {/* Footer */}
      
    </>
  );
}
