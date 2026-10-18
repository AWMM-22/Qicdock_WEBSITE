import React from 'react';
import { X, Check } from 'lucide-react';

interface CompareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CompareRow {
  feature: string;
  fiveInOne: boolean | string;
  threeInOne: boolean | string;
  twoInOne: boolean | string;
}

const COMPARE_DATA: CompareRow[] = [
  {
    feature: '25W Wireless Charging Pad',
    fiveInOne: true,
    threeInOne: true,
    twoInOne: true
  },
  {
    feature: 'Universal Center Console Dock',
    fiveInOne: true,
    threeInOne: true,
    twoInOne: false
  },
  {
    feature: 'Car-Specific Console Dock',
    fiveInOne: 'Upgradable',
    threeInOne: 'Upgradable',
    twoInOne: false
  },
  {
    feature: 'AC Air Vent Mobile Stand',
    fiveInOne: true,
    threeInOne: true,
    twoInOne: false
  },
  {
    feature: 'Rear Passenger Headrest Stand',
    fiveInOne: true,
    threeInOne: true,
    twoInOne: false
  },
  {
    feature: 'Wall Stand (Home / Bedside)',
    fiveInOne: true,
    threeInOne: false,
    twoInOne: true
  },
  {
    feature: 'Table Stand (Office Desk)',
    fiveInOne: true,
    threeInOne: false,
    twoInOne: true
  },
  {
    feature: 'Starting Price',
    fiveInOne: '₹2,634 Flat',
    threeInOne: '₹2,335 Flat',
    twoInOne: '₹2,335 Flat'
  }
];

export default function CompareModal({ isOpen, onClose }: CompareModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#FAF7F0] border-2 border-[#0A1E3F] w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-none shadow-2xl p-3 sm:p-4 relative">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-[#0A1E3F] hover:text-red-600 transition-colors p-1"
          aria-label="Close comparison"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="text-center mb-4">
          <h2 className="text-xl sm:text-2xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide">
            Compare Charging Combos
          </h2>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-[#0A1E3F]/20 bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A1E3F] text-[#F4F0E6] text-xs uppercase tracking-wider font-['Anton']">
                <th className="p-2 sm:p-3 border-r border-[#F4F0E6]/20">Feature / Component</th>
                <th className="p-2 sm:p-3 text-center border-r border-[#F4F0E6]/20 w-1/4">5-in-1 Car Combo</th>
                <th className="p-2 sm:p-3 text-center border-r border-[#F4F0E6]/20 w-1/4">3-in-1 Car Combo</th>
                <th className="p-2 sm:p-3 text-center w-1/4">2-in-1 Home & Office</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A1E3F]/10 text-xs sm:text-sm">
              {COMPARE_DATA.map((row, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-[#FAF7F0]/50'}>
                  <td className="p-2 sm:p-3 font-bold text-[#0A1E3F] border-r border-[#0A1E3F]/10">
                    {row.feature}
                  </td>
                  
                  {/* 5-in-1 */}
                  <td className="p-2 sm:p-3 text-center border-r border-[#0A1E3F]/10">
                    {typeof row.fiveInOne === 'boolean' ? (
                      row.fiveInOne ? (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ) : (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold">
                            <X className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      )
                    ) : (
                      <span className="font-semibold text-[#0A1E3F]">{row.fiveInOne}</span>
                    )}
                  </td>

                  {/* 3-in-1 */}
                  <td className="p-2 sm:p-3 text-center border-r border-[#0A1E3F]/10">
                    {typeof row.threeInOne === 'boolean' ? (
                      row.threeInOne ? (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ) : (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold">
                            <X className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      )
                    ) : (
                      <span className="font-semibold text-[#0A1E3F]">{row.threeInOne}</span>
                    )}
                  </td>

                  {/* 2-in-1 */}
                  <td className="p-2 sm:p-3 text-center">
                    {typeof row.twoInOne === 'boolean' ? (
                      row.twoInOne ? (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ) : (
                        <div className="flex justify-center">
                          <span className="w-5 h-5 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold">
                            <X className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      )
                    ) : (
                      <span className="font-semibold text-[#0A1E3F]">{row.twoInOne}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer actions */}
        <div className="mt-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#0A1E3F] text-[#F4F0E6] hover:bg-[#152E58] font-bold text-xs uppercase tracking-widest rounded-none transition-all cursor-pointer"
          >
            Close Comparison
          </button>
        </div>

      </div>
    </div>
  );
}
