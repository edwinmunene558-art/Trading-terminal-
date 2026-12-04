import { ArrowRight, MessageCircle } from 'lucide-react';
import { HERO_BANNER_IMAGE, OWNER_WHATSAPP_DISPLAY, OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';

interface HeroSectionProps {
  onShopNow: () => void;
  onTrackOrders: () => void;
  onWhatsAppClick: () => void;
}

export function HeroSection({ onShopNow, onTrackOrders, onWhatsAppClick }: HeroSectionProps) {
  return (
    <section className="relative border-b border-[#E4E1DA] bg-[#F8F7F4]">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12">
        {/* Editorial Copy Column */}
        <div className="lg:col-span-6 px-4 sm:px-6 lg:px-10 py-12 lg:py-20 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#8C5A3C] font-medium">
              Nairobi Curated House · Open Storefront
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] text-[#141413]">
              Crafted essentials across apparel, skincare &amp; footwear.
            </h1>
            <p className="text-base text-[#57544E] max-w-lg leading-relaxed">
              Shop directly with zero sign-up required. Reserve your pieces in seconds, confirm
              exact payment details with the owner on WhatsApp ({OWNER_WHATSAPP_DISPLAY}), and track
              every dispatch update live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onShopNow}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium hover:bg-[#2A2927] transition-colors"
            >
              <span>Browse Collection</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTrackOrders}
              className="px-6 py-3.5 bg-white border border-[#E4E1DA] text-[#141413] text-xs uppercase tracking-[0.16em] font-medium hover:border-[#141413] transition-colors"
            >
              Track Order
            </button>
            <a
              href={OWNER_WHATSAPP_WA_ME}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onWhatsAppClick}
              className="inline-flex items-center gap-2 px-5 py-3.5 text-xs uppercase tracking-[0.14em] text-[#8C5A3C] hover:text-[#141413] font-medium transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp {OWNER_WHATSAPP_DISPLAY}</span>
            </a>
          </div>
        </div>

        {/* Full-bleed Lookbook Photography */}
        <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-[520px] border-t lg:border-t-0 lg:border-l border-[#E4E1DA] overflow-hidden bg-[#ECE9E2]">
          <img
            src={HERO_BANNER_IMAGE}
            alt="CRAFIS MG SHOP curated studio collection"
            className="w-full h-full object-cover object-center"
          />
        </div>
      </div>
    </section>
  );
}
