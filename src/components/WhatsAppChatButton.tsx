import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface WhatsAppChatButtonProps {
  phoneNumber?: string;
  message?: string;
  className?: string;
}

export default function WhatsAppChatButton({
  phoneNumber = '919619149139',
  message = 'Hi, I had some query regarding the product.',
  className = ''
}: WhatsAppChatButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const location = useLocation();

  const isTargetPage = location.pathname === '/' || location.pathname === '/category';

  const [isFooterBarActive, setIsFooterBarActive] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (!isTargetPage) return true;
    const threshold = Math.min(window.innerHeight * 0.4, 280);
    return window.scrollY > threshold;
  });

  useEffect(() => {
    if (!isTargetPage) {
      setIsFooterBarActive(true);
      return;
    }

    const handleScroll = () => {
      const threshold = Math.min(window.innerHeight * 0.4, 280);
      setIsFooterBarActive(window.scrollY > threshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname, isTargetPage]);

  useEffect(() => {
    const handleChatbotVisibility = (e: Event) => {
      const customEvent = e as CustomEvent<{ isOpen?: boolean }>;
      if (customEvent.detail && typeof customEvent.detail.isOpen === 'boolean') {
        setIsChatbotOpen(customEvent.detail.isOpen);
      }
    };
    window.addEventListener('chatbotVisibilityChanged', handleChatbotVisibility);
    return () => window.removeEventListener('chatbotVisibilityChanged', handleChatbotVisibility);
  }, []);

  const encodedMessage = encodeURIComponent(message);
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodedMessage}`;

  // On target pages (landing & categories), appear only when footer bar appears, placed directly above Find Your Car assistant
  const containerClasses = isTargetPage
    ? `fixed right-3 sm:right-6 z-40 flex items-center justify-end gap-2 transition-all duration-300 ease-out ${
        isFooterBarActive && !isChatbotOpen
          ? 'opacity-100 translate-y-0 pointer-events-auto bottom-[128px] sm:bottom-[138px] md:bottom-[78px]'
          : 'opacity-0 translate-y-8 pointer-events-none bottom-[76px] sm:bottom-[84px] md:bottom-6'
      } ${className}`
    : `fixed bottom-20 right-4 lg:bottom-8 lg:right-8 z-40 flex items-center justify-end gap-2 pointer-events-auto transition-all duration-300 ${className}`;

  return (
    <div
      className={containerClasses}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Tooltip on Desktop hover */}
      <div
        className={`hidden sm:flex items-center bg-[#0A1E3F] text-[#FAF7F0] text-xs font-semibold px-3 py-1.5 rounded-full shadow-lg border border-[#FAF7F0]/20 transition-all duration-300 ${
          isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2 pointer-events-none'
        }`}
      >
        <span>Chat on WhatsApp</span>
      </div>

      {/* Circular WhatsApp Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(37,211,102,0.4)] hover:shadow-[0_6px_24px_rgba(37,211,102,0.55)] hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer group"
      >
        {/* WhatsApp Vector Icon */}
        <svg
          viewBox="0 0 32 32"
          className="w-7 h-7 sm:w-8 sm:h-8 fill-current relative z-10 transition-transform duration-300 group-hover:rotate-6"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M16 2C8.28 2 2 8.28 2 16c0 2.72.78 5.26 2.13 7.42L2.73 29.3l6.09-1.37A13.91 13.91 0 0 0 16 30c7.72 0 14-6.28 14-14S23.72 2 16 2zm0 25.64c-2.3 0-4.46-.66-6.3-1.8l-.45-.28-3.77.85.86-3.66-.29-.46A11.58 11.58 0 0 1 4.36 16c0-6.42 5.22-11.64 11.64-11.64S27.64 9.58 27.64 16 22.42 27.64 16 27.64zm6.47-8.73c-.35-.18-2.09-1.03-2.41-1.15-.32-.12-.56-.18-.79.18-.24.35-.91 1.15-1.12 1.39-.21.24-.41.26-.76.09-.35-.18-1.48-.55-2.82-1.74-1.04-.93-1.74-2.08-1.95-2.43-.21-.35-.02-.54.15-.71.16-.16.35-.41.53-.62.18-.21.24-.35.35-.59.12-.24.06-.44-.03-.62-.09-.18-.79-1.91-1.09-2.62-.29-.69-.59-.6-.79-.61h-.68c-.24 0-.62.09-.94.44-.32.35-1.24 1.21-1.24 2.95s1.27 3.42 1.44 3.66c.18.24 2.49 3.8 6.03 5.33.84.36 1.5.58 2.01.74.85.27 1.62.23 2.23.14.68-.1 2.09-.85 2.38-1.68.3-.82.3-1.53.21-1.68-.09-.15-.32-.24-.67-.41z" />
        </svg>
      </a>
    </div>
  );
}
