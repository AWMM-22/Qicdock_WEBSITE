import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ShoppingBag, Wifi, Disc, Wind, Smartphone, Plus } from 'lucide-react';
import { addToCart } from '../lib/cart';

// Real product images from assets
import consoleDock3XoImg from '../assets/images/3XO.webp';
import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import headrestMountImg from '../assets/images/headrest_mount.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import wallStandImg from '../assets/images/wall_stand_mount.webp';

export type DockId = 'console' | 'backseat' | 'vent' | 'table' | 'wall';
export type ComboTab = '5-in-1' | '3-in-1' | '2-in-1' | 'individual' | 'customize';

const PRESETS: Record<Exclude<ComboTab, 'customize'>, DockId[]> = {
  '5-in-1': ['console', 'backseat', 'vent', 'table', 'wall'],
  '3-in-1': ['console', 'backseat', 'vent'],
  '2-in-1': ['table', 'wall'],
  'individual': ['console'],
};

const TAB_CONFIG: { id: ComboTab; label: string }[] = [
  { id: '5-in-1', label: '5-IN-1' },
  { id: '3-in-1', label: '3-IN-1' },
  { id: '2-in-1', label: '2-IN-1' },
  { id: 'individual', label: 'INDIVIDUAL' },
  { id: 'customize', label: 'CUSTOMIZE' },
];

export default function DesignedToDriveSection() {
  const navigate = useNavigate();
  // Default to 3-in-1 as shown in the screenshot
  const [activeTab, setActiveTab] = useState<ComboTab>('3-in-1');
  const [activeDocks, setActiveDocks] = useState<DockId[]>(PRESETS['3-in-1']);

  const isIncluded = (dockId: DockId) => activeDocks.includes(dockId);
  const isHomePairIncluded = isIncluded('table') && isIncluded('wall');

  // Dynamic price calculation
  const getPrice = (docksCount: number) => {
    switch (docksCount) {
      case 5:
        return 2499;
      case 4:
        return 2099;
      case 3:
        return 1699; // Matches exact ₹1,699 for 3-in-1 in screenshot
      case 2:
        return 1199;
      case 1:
        return 699;
      default:
        return docksCount * 600;
    }
  };

  const currentPrice = getPrice(activeDocks.length);

  const handleSelectTab = (tab: ComboTab) => {
    setActiveTab(tab);
    if (tab !== 'customize') {
      setActiveDocks(PRESETS[tab]);
    }
  };

  const handleToggleDock = (dockId: DockId) => {
    let updated: DockId[];
    if (activeTab === 'individual') {
      updated = [dockId];
    } else {
      if (activeDocks.includes(dockId)) {
        if (activeDocks.length === 1) return; // Keep at least one
        updated = activeDocks.filter((id) => id !== dockId);
      } else {
        updated = [...activeDocks, dockId];
      }
      setActiveTab('customize');
    }
    setActiveDocks(updated);
  };

  const handleToggleHomePair = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isHomePairIncluded) {
      const updated = activeDocks.filter((id) => id !== 'table' && id !== 'wall');
      setActiveDocks(updated.length > 0 ? updated : ['console']);
      setActiveTab('customize');
    } else {
      const updated = Array.from(new Set([...activeDocks, 'table' as DockId, 'wall' as DockId]));
      setActiveDocks(updated);
      if (updated.length === 5) {
        setActiveTab('5-in-1');
      } else {
        setActiveTab('customize');
      }
    }
  };

  const handleAddToCartAndCheckout = (redirect: boolean) => {
    addToCart({
      id: `ecosystem-bundle-${activeTab}-${activeDocks.sort().join('-')}`,
      name:
        activeTab === '3-in-1'
          ? '3-in-1 Car Combo – 25W Wireless Charger | Charging Pad + 3 Stands'
          : activeTab === '5-in-1'
          ? '5-in-1 Complete Car & Home Ecosystem'
          : activeTab === '2-in-1'
          ? '2-in-1 Home and Office Combo – 25W Wireless Charger'
          : 'Custom Modular Dock Setup',
      price: currentPrice,
      originalPrice: Math.round(currentPrice * 1.3),
      image: consoleDock3XoImg,
      quantity: 1,
      variant: `${activeDocks.length} Docks: ${activeDocks.join(', ')}`,
    });

    if (redirect) {
      navigate('/cart');
    }
  };

  return (
    <section className="w-full relative z-20 pt-0 pb-2 sm:pb-3 px-3 sm:px-4 font-['Oswald',sans-serif]">
      {/* Container: Centered max-width matching the industrial design mockup */}
      <div className="w-full max-w-[420px] xs:max-w-[440px] sm:max-w-[460px] mx-auto select-none font-['Oswald',sans-serif]">
        
        {/* ======================================================== */}
        {/* ROW 1: TOP FULL-WIDTH CARD - CAR CONSOLE DOCK            */}
        {/* ======================================================== */}
        <div
          onClick={() => handleToggleDock('console')}
          className={`relative w-full h-[160px] xs:h-[172px] sm:h-[182px] rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 bg-black group mb-2 sm:mb-2.5 ${
            isIncluded('console')
              ? 'border-[2.5px] border-[#2563EB] shadow-[0_0_20px_rgba(37,99,235,0.35)] ring-1 ring-[#2563EB]/50'
              : 'border-2 border-slate-700/60 opacity-60'
          }`}
        >
          {/* Background Image: 3XO.png */}
          <img
            src={consoleDock3XoImg}
            alt="Car Console Dock"
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.03] ${
              isIncluded('console') ? 'brightness-[0.98]' : 'grayscale brightness-75 contrast-125'
            }`}
          />

          {/* Ambient Lighting Gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 pointer-events-none" />

          {/* Top-Left Badge: INCLUDED */}
          <div className="absolute top-0 left-0 z-10 font-['Oswald',sans-serif]">
            {isIncluded('console') ? (
              <div className="bg-[#2563EB] text-white text-[10.5px] sm:text-[11px] font-bold px-2.5 py-1 rounded-br-md shadow-md uppercase tracking-wider">
                INCLUDED
              </div>
            ) : (
              <div className="bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md border-r border-b border-white/10 uppercase tracking-wide">
                + ADD
              </div>
            )}
          </div>

          {/* Bottom-Left Badge: CAR CONSOLE DOCK */}
          <div className="absolute bottom-0 left-0 z-10">
            <div className="bg-[#0F1B2D]/90 backdrop-blur-xs text-white text-[10.5px] sm:text-[11px] font-bold px-2.5 py-1.5 rounded-tr-lg border-t border-r border-white/10 tracking-wider uppercase shadow-md font-['Oswald',sans-serif]">
              CAR CONSOLE DOCK
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* ROW 2 & 3: 2-COLUMN SPLIT (LEFT: 2 CARDS, RIGHT: 1 TALL) */}
        {/* ======================================================== */}
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 w-full">
          
          {/* LEFT COLUMN: 2 Stacked Cards (Backseat Mount & AC Air Vent) */}
          <div className="flex flex-col gap-2 sm:gap-2.5">
            
            {/* 1. BACKSEAT MOUNT */}
            <div
              onClick={() => handleToggleDock('backseat')}
              className={`relative w-full h-[132px] xs:h-[142px] sm:h-[150px] rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 bg-black group ${
                isIncluded('backseat')
                  ? 'border-[2.5px] border-[#2563EB] shadow-[0_0_20px_rgba(37,99,235,0.35)] ring-1 ring-[#2563EB]/50'
                  : 'border-2 border-slate-700/60 opacity-60'
              }`}
            >
              <img
                src={headrestMountImg}
                alt="Backseat Mount"
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.03] ${
                  isIncluded('backseat') ? 'brightness-[0.98]' : 'grayscale brightness-75 contrast-125'
                }`}
              />

              {/* Top-Left Badge */}
              <div className="absolute top-0 left-0 z-10 font-['Oswald',sans-serif]">
                {isIncluded('backseat') ? (
                  <div className="bg-[#2563EB] text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md shadow-md uppercase tracking-wider">
                    INCLUDED
                  </div>
                ) : (
                  <div className="bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md border-r border-b border-white/10 uppercase tracking-wide">
                    + ADD
                  </div>
                )}
              </div>

              {/* Bottom-Left Badge */}
              <div className="absolute bottom-0 left-0 z-10">
                <div className="bg-[#0F1B2D]/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-1 rounded-tr-lg border-t border-r border-white/10 tracking-wider uppercase shadow-md font-['Oswald',sans-serif]">
                  BACKSEAT MOUNT
                </div>
              </div>
            </div>

            {/* 2. AC AIR VENT */}
            <div
              onClick={() => handleToggleDock('vent')}
              className={`relative w-full h-[132px] xs:h-[142px] sm:h-[150px] rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 bg-black group ${
                isIncluded('vent')
                  ? 'border-[2.5px] border-[#2563EB] shadow-[0_0_20px_rgba(37,99,235,0.35)] ring-1 ring-[#2563EB]/50'
                  : 'border-2 border-slate-700/60 opacity-60'
              }`}
            >
              <img
                src={airVentImg}
                alt="AC Air Vent"
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.03] ${
                  isIncluded('vent') ? 'brightness-[0.98]' : 'grayscale brightness-75 contrast-125'
                }`}
              />

              {/* Top-Left Badge */}
              <div className="absolute top-0 left-0 z-10 font-['Oswald',sans-serif]">
                {isIncluded('vent') ? (
                  <div className="bg-[#2563EB] text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md shadow-md uppercase tracking-wider">
                    INCLUDED
                  </div>
                ) : (
                  <div className="bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md border-r border-b border-white/10 uppercase tracking-wide">
                    + ADD
                  </div>
                )}
              </div>

              {/* Bottom-Left Badge */}
              <div className="absolute bottom-0 left-0 z-10">
                <div className="bg-[#0F1B2D]/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-1 rounded-tr-lg border-t border-r border-white/10 tracking-wider uppercase shadow-md font-['Oswald',sans-serif]">
                  AC AIR VENT
                </div>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: 1 Tall Card (Home Stand Pack: Table Stand + Wall Stand) */}
          <div
            onClick={handleToggleHomePair}
            className={`relative w-full h-[272px] xs:h-[292px] sm:h-[310px] rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 bg-[#1A1A1A] flex flex-col group ${
              isHomePairIncluded
                ? 'border-[2.5px] border-[#2563EB] shadow-[0_0_20px_rgba(37,99,235,0.35)] ring-1 ring-[#2563EB]/50'
                : 'border-2 border-slate-700/60'
            }`}
          >
            {/* Upper Half: Table / Desk Stand */}
            <div className="relative w-full h-1/2 overflow-hidden border-b border-black/40">
              <img
                src={tableStandImg}
                alt="Home Set Stand"
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.03] ${
                  isHomePairIncluded ? 'brightness-[0.98]' : 'grayscale brightness-75 contrast-125 opacity-70'
                }`}
              />

              {/* Badge: HOME SET STAND */}
              <div className="absolute top-0 left-0 z-10">
                <div className="bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-br-md border-r border-b border-white/10 uppercase tracking-wider font-['Oswald',sans-serif]">
                  TABLE STAND
                </div>
              </div>
            </div>

            {/* Lower Half: Wall Stand / Bedside Table */}
            <div className="relative w-full h-1/2 overflow-hidden">
              <img
                src={wallStandImg}
                alt="Wall / Table Stand"
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-[1.03] ${
                  isHomePairIncluded ? 'brightness-[0.98]' : 'grayscale brightness-75 contrast-125 opacity-70'
                }`}
              />

              {/* Badge: WALL / TABLE */}
              <div className="absolute bottom-0 left-0 z-10">
                <div className="bg-[#0F1B2D]/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-1 rounded-tr-lg border-t border-r border-white/10 uppercase tracking-wider font-['Oswald',sans-serif]">
                  WALL STAND
                </div>
              </div>

              {/* Badge: HOME STAND PACK */}
              <div className="absolute top-0 right-0 z-10">
                <div className={`backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-bl-md border-l border-b border-white/10 uppercase tracking-wider font-['Oswald',sans-serif] ${isHomePairIncluded ? 'bg-[#2563EB]' : 'bg-black/70'}`}>
                  {isHomePairIncluded ? 'INCLUDED' : 'HOME STAND'}
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* ======================================================== */}
        {/* FOOTER: EXACT ACTION BUTTONS & SEGMENTED TABS ROW         */}
        {/* ======================================================== */}
        <div className="w-full mt-1.5 space-y-1.5 font-['Oswald',sans-serif]">
          
          {/* Action Row: CART (3) • ₹1,699  |  CHECKOUT */}
          <div className="flex items-center gap-1.5 w-full">
            {/* Cart Button */}
            <button
              type="button"
              onClick={() => handleAddToCartAndCheckout(true)}
              className="flex-1 bg-[#111C2E] hover:bg-[#18263E] active:scale-[0.98] text-white font-bold py-1.5 sm:py-2 px-3 rounded-md flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer font-['Oswald',sans-serif]"
            >
              <span className="text-[11px] sm:text-xs tracking-wider uppercase font-bold font-['Oswald',sans-serif]">
                CART ({activeDocks.length}) • ₹{currentPrice.toLocaleString('en-IN')}
              </span>
            </button>

            {/* Checkout Button */}
            <button
              type="button"
              onClick={() => handleAddToCartAndCheckout(true)}
              className="bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] text-white text-[11px] sm:text-xs font-bold uppercase tracking-wider py-1.5 sm:py-2 px-4 rounded-md shadow-sm shadow-[#2563EB]/25 transition-all cursor-pointer font-['Oswald',sans-serif]"
            >
              CHECKOUT
            </button>
          </div>

          {/* Segmented Switcher Tabs Row: 5-IN-1 | 3-IN-1 | 2-IN-1 | INDIVIDUAL | CUSTOMIZE - Floating Dock */}
          <div className="fixed bottom-2 left-2 right-2 sm:static sm:mt-2 z-30 bg-[#EAE4D7]/95 backdrop-blur-md rounded-md sm:rounded-lg p-0.5 sm:p-1 flex items-center justify-between gap-0.5 shadow-[0_4px_15px_rgba(0,0,0,0.15)] border-2 border-[#111C2E] font-['Oswald',sans-serif]">
            {TAB_CONFIG.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex-1 py-1.5 px-0.5 rounded-sm text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer text-center font-['Oswald',sans-serif] ${
                    isSelected
                      ? 'bg-[#111C2E] text-white shadow-sm'
                      : 'text-[#111C2E]/75 hover:text-[#111C2E] hover:bg-[#DDD6C8]/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
}
