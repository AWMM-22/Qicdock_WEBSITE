import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Car, Layers } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import WhatsAppChatButton from '../components/WhatsAppChatButton';

interface CarSelectOption {
  id: string;
  name: string;
  subLabel?: string;
  path: string;
}

interface CarBrandGroup {
  groupTitle: string;
  groupSubtitle: string;
  cars: CarSelectOption[];
}

const CAR_GROUPS: CarBrandGroup[] = [
  {
    groupTitle: 'Universal Fit',
    groupSubtitle: 'Compatible with most car centre consoles (15 × 8 cm)',
    cars: [
      {
        id: 'universal',
        name: 'Universal',
        subLabel: 'All Cars & Models',
        path: '/category/vehicle-specific/Universal-wireless-charging-combo',
      },
    ],
  },
  {
    groupTitle: 'Maruti Suzuki',
    groupSubtitle: 'Precision-molded console docks for Maruti Suzuki models',
    cars: [
      {
        id: 'fronx',
        name: 'Maruti Suzuki Fronx',
        path: '/category/vehicle-specific/Fronx-wireless-charging-combo',
      },
      {
        id: 'baleno',
        name: 'Maruti Suzuki Baleno',
        path: '/category/vehicle-specific/Baleno-wireless-charging-combo',
      },
      {
        id: 'swift',
        name: 'Maruti Suzuki Swift',
        path: '/category/vehicle-specific/Swift-wireless-charging-combo',
      },
      {
        id: 'dzire',
        name: 'Maruti Suzuki Dzire',
        path: '/category/vehicle-specific/Dzire-wireless-charging-combo',
      },
      {
        id: 'ertiga',
        name: 'Maruti Suzuki Ertiga',
        path: '/category/vehicle-specific/Ertiga-wireless-charging-combo',
      },
    ],
  },
  {
    groupTitle: 'Toyota',
    groupSubtitle: 'Precision-molded console docks for Toyota models',
    cars: [
      {
        id: 'taisor',
        name: 'Toyota Taisor',
        path: '/category/vehicle-specific/Taisor-wireless-charging-combo',
      },
      {
        id: 'glanza',
        name: 'Toyota Glanza',
        path: '/category/vehicle-specific/Glanza-wireless-charging-combo',
      },
    ],
  },
  {
    groupTitle: 'Mahindra',
    groupSubtitle: 'Precision-molded console dock for Mahindra SUVs',
    cars: [
      {
        id: '3xo',
        name: 'Mahindra XUV 3XO',
        path: '/category/vehicle-specific/Mahindra3XO-wireless-charging-combo',
      },
    ],
  },
];

export default function VehicleSpecificSelectPage() {
  const { isSoldOut } = useInventory();

  return (
    <div className="w-full py-3 sm:py-6 px-4 sm:px-6 lg:px-10 bg-[#EBE5D9] min-h-screen">
      <div className="max-w-[1400px] mx-auto">
        {/* Breadcrumb */}
        <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[10px] sm:text-xs text-[#0A1E3F]/75 leading-tight flex-wrap"
          >
            <Link to="/" className="hover:text-[#0A1E3F] transition-colors">
              Home
            </Link>
            <span className="text-[#0A1E3F]/40">/</span>
            <Link to="/category" className="hover:text-[#0A1E3F] transition-colors">
              Category
            </Link>
            <span className="text-[#0A1E3F]/40">/</span>
            <span className="text-[#0A1E3F] font-bold">Vehicle Specific</span>
          </nav>
        </div>

        {/* Top Heading: Choose Your Car */}
        <div className="text-center space-y-1.5 sm:space-y-2 mb-6 sm:mb-8 md:mb-10 flex flex-col items-center">
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-['Anton'] tracking-wide text-[#0A1E3F] uppercase mt-1">
            Choose Your{' '}
            <span className="text-[#0A1E3F] relative inline-block">
              Car
              <span className="absolute -bottom-1 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#0A1E3F]/40 to-transparent" />
            </span>
          </h1>
          <p className="text-[#1A2C4F] text-xs sm:text-sm md:text-base max-w-2xl mx-auto font-medium">
            Select Universal fit or your vehicle model below to get a dedicated 25W wireless charging setup designed for your centre console.
          </p>
        </div>

        {/* Grouped 9 Car Divs using exact Shop By Categories font & bar styling */}
        <div className="flex flex-col gap-6 sm:gap-8 max-w-5xl mx-auto pb-10">
          {CAR_GROUPS.map((group) => (
            <div key={group.groupTitle} className="space-y-2.5 sm:space-y-3">
              {/* Group Header */}
              <div className="flex items-baseline justify-between border-b border-[#0A1E3F]/15 pb-1.5 px-1">
                <h2 className="font-['Anton'] text-sm sm:text-lg uppercase tracking-wider text-[#0A1E3F]">
                  {group.groupTitle}
                </h2>
                <span className="text-[11px] sm:text-xs text-[#0A1E3F]/70 font-medium hidden sm:inline">
                  {group.groupSubtitle}
                </span>
              </div>

              {/* Group Car Divs */}
              <div className="flex flex-col gap-2.5 sm:gap-3">
                {group.cars.map((car) => {
                  const soldOut = isSoldOut(car.id) || isSoldOut(`vehicle-specific-${car.id}`);
                  return (
                    <Link
                      key={car.id}
                      to={car.path}
                      className="w-full flex items-center justify-between px-5 sm:px-8 py-3.5 sm:py-4.5 md:py-5 rounded-none border-2 transition-all duration-300 text-left group cursor-pointer shadow-sm bg-[#FAF7F0] text-[#0A1E3F] border-[#D6CDB8] hover:border-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#FAF7F0]"
                    >
                      <div className="flex items-center gap-2 sm:gap-4 flex-nowrap shrink-0 min-w-0">
                        <span className="font-['Anton'] font-bold text-base sm:text-xl md:text-2xl uppercase tracking-wider whitespace-nowrap">
                          {car.name}
                        </span>
                        {car.subLabel && (
                          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2 py-0.5 bg-[#0A1E3F]/10 text-[#0A1E3F] group-hover:bg-[#FAF7F0]/20 group-hover:text-[#FAF7F0] border border-[#0A1E3F]/20 group-hover:border-[#FAF7F0]/30">
                            {car.subLabel}
                          </span>
                        )}
                        {soldOut && (
                          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 bg-red-100 text-red-700 border border-red-300">
                            Sold Out
                          </span>
                        )}
                      </div>

                      {/* Right Side Arrow Button matching Shop By Categories on Landing Page */}
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline opacity-80">
                          View Dock
                        </span>
                        <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 border transition-transform duration-300 ease-in-out bg-[#0A1E3F]/10 text-[#0A1E3F] border-[#0A1E3F]/20 group-hover:bg-[#FAF7F0] group-hover:text-[#0A1E3F] group-hover:border-[#FAF7F0] rotate-0 group-hover:translate-x-0.5">
                          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* WhatsApp Floating Chat Button */}
        <WhatsAppChatButton />
      </div>
    </div>
  );
}
