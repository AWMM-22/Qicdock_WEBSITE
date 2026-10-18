import { Mail, Phone, HelpCircle, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

export default function SupportPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    {
      question: "How do I request a custom bespoke dock?",
      answer: "We offer custom 3D-scanned docks for luxury and performance cars. Simply send a photo of your vehicle's center console to customercare@qicdock.in with the subject 'Custom Dock Request'. Our engineering team will review it and get back to you with the fabrication process and timeline."
    },
    {
      question: "What is your warranty policy?",
      answer: "All QICDOCK products come with a comprehensive 6 Month Warranty. We offer an Instant Hardware Replacement Guarantee — if there are any defects or performance issues, we provide a direct door-to-door (D2D) replacement."
    },
    {
      question: "Do you offer free shipping?",
      answer: "Yes! We offer Free Express Shipping on all India orders above ₹999."
    },
    {
      question: "What is the 100% Fit Guarantee?",
      answer: "We meticulously design our vehicle-specific mounts to perfectly match OEM dashboard and console lines. If your designated mount doesn't fit your specified car model perfectly, we will accept a return or exchange it for a proper fit at no extra cost."
    },
    {
      question: "Can I use the Universal Pad in any car?",
      answer: "Absolutely. The Universal Automotive Charging Pad is designed with a non-slip, adaptable silicone base that conforms to most flat dashboard and center console surfaces, making it compatible with almost any vehicle."
    }
  ];

  return (
    <div className="bg-[#F4F0E6] min-h-screen pt-4 sm:pt-6 pb-8 sm:pb-10 px-3 sm:px-5 lg:px-8">
      <div className="max-w-[960px] mx-auto">
        
        {/* Header section */}
        <div className="text-center mb-5 sm:mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0A1E3F]/10 border border-[#0A1E3F]/30 text-[#0A1E3F] text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-2.5">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Support: 9619149139</span>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-2">
            How can we <span className="text-[#0A1E3F]">help you?</span>
          </h1>
          <p className="text-gray-600 text-xs sm:text-sm max-w-xl mx-auto leading-relaxed">
            From vehicle compatibility questions to warranty claims, our dedicated support team is here to ensure your QICDOCK experience is seamless.
          </p>
        </div>

        {/* Contact Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 mb-6 sm:mb-7">
          <div className="bg-[#FAF7F0] border border-[#E2DAC8] hover:border-[#0A1E3F]/50 transition-colors rounded-xl p-4 sm:p-5 flex flex-col items-center text-center">
            <div className="w-10 h-10 bg-[#0A1E3F]/10 rounded-full flex items-center justify-center mb-2.5">
              <Mail className="w-5 h-5 text-[#0A1E3F]" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#0A1E3F] mb-1">
              Support <span className="text-[#0A1E3F]/80 font-semibold text-sm sm:text-base">• 9619149139</span>
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 mb-3.5 flex-1">
              For general inquiries, compatibility checks, and custom dock requests. We typically reply within 24 hours.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
              <a href="mailto:customercare@qicdock.in" className="bg-[#152B52] text-[#F4F0E6] hover:bg-[#0A1E3F] transition-colors font-bold uppercase tracking-widest text-[11px] sm:text-xs px-4 py-2.5 rounded-lg inline-flex items-center justify-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                customercare@qicdock.in
              </a>
              <a href="tel:9619149139" className="bg-[#0A1E3F]/10 border border-[#0A1E3F]/30 text-[#0A1E3F] hover:bg-[#0A1E3F] hover:text-[#F4F0E6] transition-colors font-bold uppercase tracking-widest text-[11px] sm:text-xs px-4 py-2.5 rounded-lg inline-flex items-center justify-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                9619149139
              </a>
            </div>
          </div>

          <div className="bg-[#FAF7F0] border border-[#E2DAC8] hover:border-[#0A1E3F]/50 transition-colors rounded-xl p-4 sm:p-5 flex flex-col items-center text-center">
            <div className="w-10 h-10 bg-[#0A1E3F]/10 rounded-full flex items-center justify-center mb-2.5">
              <ShieldCheck className="w-5 h-5 text-[#0A1E3F]" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#0A1E3F] mb-1">Warranty & Replacements</h3>
            <p className="text-xs sm:text-sm text-gray-600 mb-3.5 flex-1">
              Facing hardware issues? Claim your 6 Month Warranty for instant D2D replacement.
            </p>
            <a href="mailto:customercare@qicdock.in?subject=Warranty%20Claim" className="bg-[#E2DAC8] border border-[#D6CDB8] hover:border-[#0A1E3F] text-[#0A1E3F] transition-colors font-bold uppercase tracking-widest text-[11px] sm:text-xs px-5 py-2.5 rounded-lg w-full sm:w-auto inline-block">
              File a Claim
            </a>
          </div>
        </div>

        {/* FAQs Section */}
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-4 sm:p-6">
          <h2 className="text-xl sm:text-2xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] mb-4 text-center">
            Frequently Asked <span className="text-[#0A1E3F]">Questions</span>
          </h2>
          
          <div className="space-y-2.5">
            {faqs.map((faq, index) => (
              <div 
                key={index} 
                className={`border rounded-xl transition-colors ${openFaq === index ? 'bg-[#FAF7F0] border-[#0A1E3F]/30' : 'bg-[#FAF7F0] border-[#E2DAC8] hover:border-[#D6CDB8]'}`}
              >
                <button 
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  className="w-full flex items-center justify-between p-3.5 sm:p-4 text-left focus:outline-none"
                >
                  <span className={`font-bold text-xs sm:text-sm md:text-base ${openFaq === index ? 'text-[#0A1E3F]' : 'text-gray-800'}`}>
                    {faq.question}
                  </span>
                  {openFaq === index ? (
                    <ChevronUp className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1E3F] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 shrink-0" />
                  )}
                </button>
                
                {openFaq === index && (
                  <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed border-t border-[#E2DAC8] pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
