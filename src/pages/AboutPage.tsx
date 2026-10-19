import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import combinedImg from '../assets/images/3in1 copy.webp';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F4F0E6] text-[#0A1E3F] pt-16 sm:pt-20 pb-12 px-4 md:px-8">
      <div className="max-w-[1200px] mx-auto space-y-8 sm:space-y-10">
        
        {/* Header */}
        <div className="text-center space-y-2 max-w-3xl mx-auto">
          <span className="text-[#0A1E3F] text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase bg-[#0A1E3F]/10 border border-[#0A1E3F]/25 px-3 py-1 rounded-none inline-block">
            ABOUT QICDOCK
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-['Anton'] tracking-wide uppercase text-[#0A1E3F] m-0">
            ENGINEERED FOR <span className="text-[#0A1E3F]">SEAMLESS MOBILITY</span>
          </h1>
          <p className="text-gray-700 text-xs sm:text-sm md:text-base leading-relaxed">
            The world's first truly modular 25W Qi2 wireless charging ecosystem, bridging vehicle cockpits, workstation desks, and living spaces with zero cable clutter.
          </p>
        </div>

        {/* Hero Narrative Grid - Designed to Adapt */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-center bg-[#FAF7F0] border-2 border-[#0A1E3F]/30 p-4 sm:p-6 shadow-md">
          <div className="space-y-3">
            <span className="text-[10px] sm:text-xs font-bold tracking-widest uppercase text-[#0A1E3F] bg-[#0A1E3F]/10 px-2.5 py-0.5">
              DESIGNED TO ADAPT
            </span>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              Designed to Adapt
            </h2>
            <p className="text-gray-700 leading-relaxed text-xs sm:text-sm">
              QicDock brings you innovative wireless charging solutions that features a 25W Wireless modular charger bundled with versatile stands/mounts combinations for flexible use. This includes AC air vent , car console, rear passenger headrest stand, table stand and wall stand. Equipped with MagSafe, it provides on the go charging for every occasion.
            </p>
            <p className="text-gray-700 leading-relaxed text-xs sm:text-sm">
              The charger can be combined/used with car specific car console mount give it your car an aesthetic look. You can order custom car dock for Fronx, Baleno, Swift, Dzire, Ertiga, Glanza, Taisor and 3XO with more car models to be added soon.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <Link
                to="/category"
                className="inline-flex items-center gap-1.5 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] font-bold text-xs uppercase tracking-widest px-5 py-2.5 transition-all shadow-sm"
              >
                <span>Explore Ecosystem</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/category/vehicle-specific"
                className="inline-flex items-center gap-1.5 bg-[#0A1E3F]/10 hover:bg-[#0A1E3F] text-[#0A1E3F] hover:text-[#FAF7F0] border border-[#0A1E3F]/30 font-bold text-xs uppercase tracking-widest px-5 py-2.5 transition-all"
              >
                <span>Find Your Car</span>
              </Link>
            </div>
          </div>

          <div className="h-full min-h-[220px] sm:min-h-[280px] bg-[#FAF7F0] border border-[#D6CDB8] flex items-center justify-center p-3 overflow-hidden relative group">
            <img
              src={combinedImg}
              alt="QicDock Ecosystem"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          </div>
        </div>

        {/* Quality & Guarantee Banner */}
        <div className="bg-[#0A1E3F] text-[#F4F0E6] p-5 sm:p-7 md:p-8 relative overflow-hidden shadow-xl">
          <div className="relative z-10 max-w-3xl space-y-2.5">
            <span className="text-[10px] sm:text-xs font-bold tracking-widest uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-400/30 px-2.5 py-0.5 inline-block">
              OUR PROMISE TO YOU
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase tracking-wide m-0">
              The 100% Fit & Satisfaction Guarantee
            </h2>
            <p className="text-gray-300 text-xs sm:text-sm leading-relaxed">
              If your QicDock doesn't fit your car's cavity or vent seamlessly, we exchange it or refund 100% of your order without tedious paperwork.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#F4F0E6]/20">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">Free Express Delivery</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">7-Day Return Window</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider">24/7 Dedicated Support</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact / Help Strip */}
        <div className="bg-[#FAF7F0] border border-[#D6CDB8] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-0.5 text-center sm:text-left">
            <h3 className="font-bold text-sm sm:text-base text-[#0A1E3F]">Have custom requirements or fleet inquiries?</h3>
            <p className="text-gray-600 text-xs">
              Reach out to our engineering and support specialists anytime.
            </p>
          </div>
          <div className="flex items-center justify-center">
            <Link
              to="/support"
              className="bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] px-5 py-2.5 font-bold text-xs uppercase tracking-widest transition-colors shadow-sm"
            >
              Contact Support
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
