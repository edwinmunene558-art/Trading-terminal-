import { ShoppingBag, Lock, MessageCircle, LogOut } from 'lucide-react';
import { OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';

export type ActiveRoute = 'catalog' | 'account' | 'owner';

interface HeaderProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  cartCount: number;
  onOpenCart: () => void;
  onWhatsAppClick: () => void;
  buyerGmailEmail: string | null;
  buyerSigningIn: boolean;
  onBuyerGmailSignIn: () => void;
  onBuyerGmailSignOut: () => void;
}

export function Header({
  activeRoute,
  onNavigate,
  cartCount,
  onOpenCart,
  onWhatsAppClick,
  buyerGmailEmail,
  buyerSigningIn,
  onBuyerGmailSignIn,
  onBuyerGmailSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#F8F7F4]/95 backdrop-blur-md border-b border-[#E4E1DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('catalog')}
          className="text-left group focus:outline-none shrink-0"
        >
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141413] group-hover:text-[#8C5A3C] transition-colors">
            CRAFIS MG SHOP
          </span>
        </button>

        {/* Zone 2: Primary Navigation (4 concise links) */}
        <nav className="hidden md:flex items-center gap-7 text-sm">
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className={`py-1 border-b transition-colors ${
              activeRoute === 'catalog'
                ? 'border-[#141413] text-[#141413] font-medium'
                : 'border-transparent text-[#57544E] hover:text-[#141413]'
            }`}
          >
            Collection
          </button>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className={`py-1 border-b transition-colors ${
              activeRoute === 'account'
                ? 'border-[#141413] text-[#141413] font-medium'
                : 'border-transparent text-[#57544E] hover:text-[#141413]'
            }`}
          >
            Orders &amp; Profile
          </button>
          <a
            href={OWNER_WHATSAPP_WA_ME}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onWhatsAppClick}
            className="py-1 border-b border-transparent text-[#57544E] hover:text-[#141413] inline-flex items-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#8C5A3C]" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate('owner')}
            className={`py-1 border-b inline-flex items-center gap-1.5 transition-colors ${
              activeRoute === 'owner'
                ? 'border-[#141413] text-[#141413] font-medium'
                : 'border-transparent text-[#57544E] hover:text-[#141413]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Owner Portal</span>
          </button>
        </nav>

        {/* Zone 3: Buyer Gmail Sign Up / Account + Bag Action */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex md:hidden items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('catalog')}
              className={`px-1.5 py-1 ${activeRoute === 'catalog' ? 'font-semibold underline underline-offset-4' : 'text-[#57544E]'}`}
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className={`px-1.5 py-1 ${activeRoute === 'account' ? 'font-semibold underline underline-offset-4' : 'text-[#57544E]'}`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => onNavigate('owner')}
              className={`px-1.5 py-1 ${activeRoute === 'owner' ? 'font-semibold underline underline-offset-4' : 'text-[#57544E]'}`}
            >
              Owner
            </button>
          </div>

          {buyerGmailEmail ? (
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#E4E1DA] text-xs">
              <button
                type="button"
                onClick={onBuyerGmailSignIn}
                className="text-[#141413] font-medium max-w-[150px] truncate hover:text-[#8C5A3C]"
                title={`Signed in / linked: ${buyerGmailEmail}`}
              >
                {buyerGmailEmail}
              </button>
              <button
                type="button"
                onClick={onBuyerGmailSignOut}
                title="Remove Gmail from this session"
                className="text-[#8E8A82] hover:text-[#141413]"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={buyerSigningIn}
              onClick={onBuyerGmailSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E4E1DA] text-xs font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50 transition-colors"
            >
              <svg viewBox="0 0 48 48" className="w-3.5 h-3.5 shrink-0">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span className="hidden sm:inline">
                {buyerSigningIn ? 'Opening...' : 'Add Your Gmail'}
              </span>
              <span className="sm:hidden">{buyerSigningIn ? '...' : 'Gmail'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2A2927] transition-colors shrink-0"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
