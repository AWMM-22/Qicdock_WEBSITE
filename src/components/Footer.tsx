import { Instagram, Youtube } from 'lucide-react';
import { Link } from 'react-router-dom';

interface FooterProps {
  onOpenDiscountSheet?: () => void;
  offerLabel?: string;
}

export default function Footer({ onOpenDiscountSheet, offerLabel = 'Exclusive Offer' }: FooterProps) {
  return (
    <footer className="bg-[#EBE5D9] pt-0 pb-24 sm:pb-28 md:pb-6 px-3 sm:px-6 lg:px-10 border-t border-[#E2DAC8] text-[#0A1E3F]">
      <div className="max-w-[1400px] mx-auto text-center">

        {/* Let's Get Social Section */}
        <div className="pt-2 pb-2 sm:pt-4 sm:pb-3 text-center">
          <h4 className="text-xs sm:text-sm font-medium text-gray-700 mb-2 tracking-wide">
            Let's get social
          </h4>
          <div className="flex items-center justify-center gap-6 sm:gap-8 text-gray-600 mb-3 sm:mb-4">
            <a 
              href="https://www.instagram.com/qicdock?vrfl=MWppamd2ODNiNGIwbg==" 
              target="_blank" 
              rel="noreferrer"
              aria-label="Instagram"
              className="hover:text-[#0A1E3F] transition-colors hover:scale-110 transform duration-200"
            >
              <Instagram className="w-4 h-4 sm:w-5 sm:h-5" />
            </a>
            <a 
              href="https://youtube.com/@qicdock?si=A3bASjH6a1pS99hK" 
              target="_blank" 
              rel="noreferrer"
              aria-label="YouTube"
              className="hover:text-[#0A1E3F] transition-colors hover:scale-110 transform duration-200"
            >
              <Youtube className="w-4 h-4 sm:w-5 sm:h-5" />
            </a>
          </div>

          {/* Copyright notice */}
          <p className="text-[10px] sm:text-xs text-gray-600 mb-1.5 tracking-wide">
            &copy; 2026 QICDOCK Technologies India Limited. All Rights Reserved.
          </p>

          {/* Company address block */}
          <p className="text-[10px] sm:text-[11px] text-gray-600 max-w-2xl mx-auto leading-relaxed px-4 mb-1">
            For queries contact us: QICDOCK, Avoir Corporate Park, Mulund West, Mumbai, Maharashtra, India
          </p>
          <p className="text-[10px] sm:text-xs text-gray-600 font-medium">
            Support: <a href="mailto:customercare@qicdock.in" className="text-[#0A1E3F] hover:underline transition-colors">customercare@qicdock.in</a> <span className="mx-1.5 text-gray-400">|</span> <a href="tel:9619149139" className="text-[#0A1E3F] font-semibold hover:underline transition-colors">9619149139</a>
            <span className="mx-1.5 text-gray-400">|</span>
            <Link to="/blog" className="text-[#0A1E3F] font-semibold hover:underline transition-colors">
              Blog
            </Link>
            {onOpenDiscountSheet && (
              <>
                <span className="mx-1.5 text-gray-400">|</span>
                <button
                  type="button"
                  onClick={onOpenDiscountSheet}
                  className="text-[#0A1E3F] font-semibold hover:underline transition-colors cursor-pointer"
                >
                  {offerLabel}
                </button>
              </>
            )}
          </p>
        </div>

      </div>
    </footer>
  );
}
