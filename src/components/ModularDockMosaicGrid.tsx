import React from 'react';
import { Plus, Check, Zap, Wifi } from 'lucide-react';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import wallStandImg from '../assets/images/wall_stand_mount.webp';
import consoleDock3XoImg from '../assets/images/3XO.webp';
import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import headrestMountImg from '../assets/images/headrest_mount.webp';

export type DockId = 'table' | 'mobile' | 'console' | 'vent' | 'backseat';

export interface ModularDockMosaicGridProps {
  /** Map of dock IDs to their included status */
  includedDocks?: Record<DockId, boolean> | DockId[];
  /** Callback triggered when a card or + Add button is clicked */
  onToggleDock?: (dockId: DockId) => void;
  /** Optional custom container className */
  className?: string;
}

interface MosaicCardConfig {
  id: DockId;
  titleLines: string[];
  image: string;
  badgePlacement: 'bottom-left' | 'bottom-right';
  cornerIcon?: 'charge' | 'wifi' | 'speed';
  // Dedicated safe padding so badges never overlap the slanted seam lines
  safePadding: string;
  // Precise relative container bounding box inside the mosaic
  containerStyle: {
    top: string;
    left: string;
    width: string;
    height: string;
  };
  // Local clip-path coordinates (0 to 100%)
  clipPath: string;
  svgPoints: string;
}

const MOSAIC_CARDS: MosaicCardConfig[] = [
  // 1. Row 1: Full-width Table Stand (Tilted UPWARD to the right!)
  {
    id: 'table',
    titleLines: ['TABLE', 'STAND'],
    image: tableStandImg,
    badgePlacement: 'bottom-left',
    cornerIcon: 'charge',
    safePadding: 'pt-2 pl-2.5 pr-2.5 pb-2',
    containerStyle: {
      top: '0%',
      left: '0%',
      width: '100%',
      height: '32.5%',
    },
    clipPath: 'polygon(0% 0%, 100% 0%, 100% 78%, 0% 100%)',
    svgPoints: '0,0 100,0 100,78 0,100',
  },

  // 2. Row 2 Left: Mobile Stand
  {
    id: 'mobile',
    titleLines: ['MOBILE', 'STAND'],
    image: wallStandImg,
    badgePlacement: 'bottom-right',
    cornerIcon: 'speed',
    safePadding: 'pt-4 pl-2.5 pr-2.5 pb-2',
    containerStyle: {
      top: '29.8%',
      left: '0%',
      width: '49.8%',
      height: '38.5%',
    },
    clipPath: 'polygon(0% 10%, 100% 0%, 95% 89%, 0% 99%)',
    svgPoints: '0,10 100,0 95,89 0,99',
  },

  // 3. Row 2 Right: Car Console Dock (With highlighted debug corner dots for tuning)
  {
    id: 'console',
    titleLines: ['CAR CONSOLE', 'DOCK'],
    image: consoleDock3XoImg,
    badgePlacement: 'bottom-left',
    cornerIcon: 'wifi',
    safePadding: 'pt-4 pl-2.5 pr-2.5 pb-2',
    containerStyle: {
      top: '26.8%',
      left: '51.4%',
      width: '48.6%',
      height: '38.5%',
    },
    clipPath: 'polygon(0% 9.7%, 100% 0%, 100% 82.3%, 0% 92.5%)',
    svgPoints: '0,9.7 100,0 100,82.3 0,92.5',
  },

  // 4. Row 3 Left: AC Air Vent
  {
    id: 'vent',
    titleLines: ['AC AIR', 'VENT'],
    image: airVentImg,
    badgePlacement: 'bottom-left',
    cornerIcon: 'charge',
    safePadding: 'pt-5 pl-2.5 pr-2.5 pb-2',
    containerStyle: {
      top: '65.0%',
      left: '0%',
      width: '55.5%',
      height: '35.0%',
    },
    clipPath: 'polygon(0% 12.2%, 100% 0%, 81.1% 100%, 0% 100%)',
    svgPoints: '0,12.2 100,0 81.1,100 0,100',
  },

  // 5. Row 3 Right: Backseat Dock
  {
    id: 'backseat',
    titleLines: ['BACKSEAT'],
    image: headrestMountImg,
    badgePlacement: 'bottom-left',
    cornerIcon: 'speed',
    safePadding: 'pt-3.5 pl-6 pr-2.5 pb-2',
    containerStyle: {
      top: '62.0%',
      left: '46.4%',
      width: '53.6%',
      height: '38.0%',
    },
    clipPath: 'polygon(19.6% 8.6%, 100% 0%, 100% 100%, 0% 100%)',
    svgPoints: '19.6,8.6 100,0 100,100 0,100',
  },
];

export default function ModularDockMosaicGrid({
  includedDocks,
  onToggleDock,
  className = '',
}: ModularDockMosaicGridProps) {
  const isIncluded = (dockId: DockId): boolean => {
    if (!includedDocks) return true;
    if (Array.isArray(includedDocks)) {
      return includedDocks.includes(dockId);
    }
    return Boolean(includedDocks[dockId]);
  };

  const handleToggle = (dockId: DockId) => {
    if (onToggleDock) {
      onToggleDock(dockId);
    }
  };

  return (
    <div
      className={`relative w-full max-w-[410px] xs:max-w-[430px] sm:max-w-[460px] mx-auto aspect-[1/1.38] bg-[#F4F0E6] p-1.5 sm:p-2 rounded-none shadow-[0_16px_40px_rgba(10,30,63,0.18)] select-none overflow-hidden ${className}`}
    >
      {MOSAIC_CARDS.map((card) => {
        const included = isIncluded(card.id);
        const isConsole = card.id === 'console';

        return (
          <div
            key={card.id}
            onClick={() => handleToggle(card.id)}
            style={{
              top: card.containerStyle.top,
              left: card.containerStyle.left,
              width: card.containerStyle.width,
              height: card.containerStyle.height,
            }}
            className="absolute cursor-pointer group"
          >
            {/* 1. Non-rectangular Clipped Image Container */}
            <div
              style={{ clipPath: card.clipPath }}
              className="w-full h-full relative overflow-hidden bg-[#F4F0E6]"
            >
              <img
                src={card.image}
                alt={card.titleLines.join(' ')}
                loading="lazy"
                decoding="async"
                className={`w-full h-full object-cover object-center transition-all duration-500 ease-out group-hover:scale-105 ${
                  included
                    ? 'opacity-100 brightness-[0.98] contrast-[1.05]'
                    : 'opacity-40 grayscale contrast-125 brightness-[0.80]'
                }`}
              />

              {/* Ambient Navy Dark Gradient for Contrast */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A1E3F]/85 via-[#0A1E3F]/20 to-[#0A1E3F]/35 pointer-events-none" />
            </div>

            {/* 2. Overlaid Razor-Sharp SVG Border Polygon in Navy Blue #0A1E3F */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-10"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points={card.svgPoints}
                fill="none"
                stroke="#0A1E3F"
                strokeWidth={included ? 3.2 : 2}
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* 3. Anti-Clipping Inner Content Container with Card-Specific Safe Insets */}
            <div
              className={`absolute inset-0 ${card.safePadding} flex flex-col justify-between pointer-events-none z-20`}
            >
              {/* Top Row: Included status and industrial corner badges */}
              <div className="flex items-start justify-between gap-1 w-full">
                {/* Status Indicator (top left with safe margin so it never overlaps the div lines) */}
                <div>
                  {included ? (
                    <span className="inline-flex items-center gap-1 bg-[#0A1E3F] text-[#FAF7F0] font-extrabold text-[8.5px] sm:text-[9.5px] px-1.5 py-0.5 uppercase tracking-wider rounded-xs shadow-md border border-white/20">
                      <Check className="w-2.5 h-2.5 stroke-[3] text-emerald-400" />
                      <span>INCLUDED</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center bg-[#0A1E3F]/90 text-slate-300 text-[8px] sm:text-[8.5px] font-bold px-1.5 py-0.5 rounded-xs shadow-sm border border-white/10">
                      − NOT INCLUDED
                    </span>
                  )}
                </div>

                {/* Industrial Corner Icon Badge (inspired by original illustration) */}
                <div className="flex items-center gap-1">
                  {card.cornerIcon === 'charge' && (
                    <div className="bg-[#FAF7F0]/90 text-[#0A1E3F] text-[7.5px] sm:text-[8px] font-bold px-1 py-0.5 rounded border border-[#0A1E3F]/30 shadow-xs flex items-center gap-0.5">
                      <Zap className="w-2.5 h-2.5 fill-current" />
                    </div>
                  )}
                  {card.cornerIcon === 'wifi' && (
                    <div className="bg-[#FAF7F0]/90 text-[#0A1E3F] text-[7.5px] sm:text-[8px] font-bold px-1 py-0.5 rounded border border-[#0A1E3F]/30 shadow-xs flex items-center">
                      <Wifi className="w-2.5 h-2.5" />
                    </div>
                  )}
                  {card.cornerIcon === 'speed' && (
                    <div className="bg-[#FAF7F0]/90 text-[#0A1E3F] text-[7.5px] sm:text-[8px] font-bold px-1 py-0.5 rounded border border-[#0A1E3F]/30 shadow-xs">
                      5
                    </div>
                  )}
                </div>
              </div>

              {/* Middle Overlay: "+ Add" button when not included */}
              {!included && (
                <div className="flex items-center justify-center pointer-events-auto my-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(card.id);
                    }}
                    className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#FAF7F0] font-bold text-[10px] sm:text-[11px] px-3 py-1 rounded-full backdrop-blur-xs shadow-xl border border-white/20 transition-all duration-200 transform hover:scale-105 active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>+ Add</span>
                  </button>
                </div>
              )}

              {/* Bottom Row: Name Badge exactly matching original industrial style */}
              <div
                className={`flex w-full ${
                  card.badgePlacement === 'bottom-right' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div className="bg-[#0A1E3F]/95 border border-white/15 text-[#FAF7F0] px-2 py-1 rounded-xs shadow-md backdrop-blur-xs font-jakarta font-['Plus_Jakarta_Sans',sans-serif]">
                  {card.titleLines.map((line, idx) => (
                    <div
                      key={idx}
                      className="font-jakarta font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[10px] xs:text-[11px] sm:text-xs uppercase tracking-wider leading-[1.05]"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
