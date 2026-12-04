import { useEffect, useState } from 'react';
import { X, Trash2, MessageCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { OWNER_WHATSAPP_DISPLAY, OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';
import { formatKes } from '../services/storeClient';
import type { BuyerProfile, CartItem, NotificationLog, Order } from '../types';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  profile: BuyerProfile | null;
  onUpdateQty: (itemId: string, qty: number) => Promise<void>;
  onRemoveItem: (itemId: string) => Promise<void>;
  onPlaceOrder: (form: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    notes: string;
  }) => Promise<{ order: Order; notification: NotificationLog }>;
  onWhatsAppClick: (context: string) => void;
  onViewOrders: () => void;
  buyerGmailEmail: string | null;
  buyerSigningIn: boolean;
  onBuyerGmailSignIn: () => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  cart,
  profile,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onWhatsAppClick,
  onViewOrders,
  buyerGmailEmail,
  buyerSigningIn,
  onBuyerGmailSignIn,
}: CartCheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('Nairobi');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile) {
      if (profile.displayName && !customerName) setCustomerName(profile.displayName);
      setCustomerEmail(profile.email || '');
      if (profile.phone && !customerPhone) setCustomerPhone(profile.phone);
      if (profile.address && !shippingAddress) setShippingAddress(profile.address);
      if (profile.city && !shippingCity) setShippingCity(profile.city);
    } else {
      setCustomerEmail('');
    }
  }, [profile]);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.priceKes * item.qty, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await onPlaceOrder({
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        shippingCity,
        notes,
      });
      setPlacedOrder(result.order);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappOrderLink = placedOrder
    ? `${OWNER_WHATSAPP_WA_ME}?text=${encodeURIComponent(
        `Hello CRAFIS MG SHOP, I just placed order ${placedOrder.orderNumber} (${formatKes(placedOrder.totalKes)}) under ${placedOrder.customerName}. Please share payment instructions.`,
      )}`
    : OWNER_WHATSAPP_WA_ME;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141413]/45 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg bg-[#F8F7F4] h-full border-l border-[#E4E1DA] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-white border-b border-[#E4E1DA] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#141413]">
              {placedOrder ? 'Order Confirmed' : 'Your Shopping Bag'}
            </h2>
            <p className="text-xs text-[#57544E]">
              {placedOrder
                ? `Reference ${placedOrder.orderNumber} · Awaiting Payment`
                : buyerGmailEmail
                  ? `Signed in as ${buyerGmailEmail}`
                  : `${cart.reduce((s, i) => s + i.qty, 0)} item(s) · Guest or Gmail checkout`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPlacedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-2 text-[#57544E] hover:text-[#141413]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {placedOrder ? (
            <div className="bg-white border border-[#E4E1DA] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#8C5A3C] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-mono text-xs uppercase tracking-wider text-[#8C5A3C]">
                    Order {placedOrder.orderNumber} Placed
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-[#141413]">
                    Complete Payment via Owner WhatsApp
                  </h3>
                  <p className="text-sm text-[#57544E] leading-relaxed">
                    Your items are reserved at{' '}
                    <span className="font-mono font-medium text-[#141413]">
                      {formatKes(placedOrder.totalKes)}
                    </span>
                    . Message the owner directly on WhatsApp ({OWNER_WHATSAPP_DISPLAY}) to get exact
                    payment instructions and delivery coordination.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-[#F8F7F4] border border-[#E4E1DA] space-y-1 text-xs text-[#57544E]">
                <p>
                  <strong className="text-[#141413]">Order Number:</strong>{' '}
                  <span className="font-mono">{placedOrder.orderNumber}</span>
                </p>
                <p>
                  <strong className="text-[#141413]">Status:</strong> {placedOrder.status}
                </p>
                <p>
                  <strong className="text-[#141413]">Delivery:</strong> {placedOrder.shippingAddress},{' '}
                  {placedOrder.shippingCity}
                </p>
              </div>

              <div className="space-y-2.5">
                <a
                  href={whatsappOrderLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    onWhatsAppClick(`Opened WhatsApp for payment info on ${placedOrder.orderNumber}`)
                  }
                  className="w-full py-3.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Message Owner on WhatsApp ({OWNER_WHATSAPP_DISPLAY})</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setPlacedOrder(null);
                    onClose();
                    onViewOrders();
                  }}
                  className="w-full py-3 bg-white border border-[#E4E1DA] text-[#141413] text-xs uppercase tracking-[0.14em] font-medium hover:border-[#141413]"
                >
                  Track Order &amp; View Automated Receipt
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] p-8 text-center space-y-3">
              <p className="font-display text-2xl text-[#141413]">Your bag is empty</p>
              <p className="text-sm text-[#57544E]">
                Select any piece from Men, Women, Kids, Cosmetics, or Shoes to reserve it.
              </p>
            </div>
          ) : (
            <>
              {/* Bag Items */}
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-[#E4E1DA] p-3.5 flex gap-3.5 items-center"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-16 h-20 object-cover bg-[#ECE9E2] border border-[#E4E1DA] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-medium text-[#141413] truncate">{item.title}</p>
                      <p className="font-mono text-xs text-[#57544E]">
                        {item.selectedSize} · {formatKes(item.priceKes)}
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <div className="inline-flex items-center border border-[#E4E1DA]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, item.qty - 1)}
                            className="px-2 py-0.5 text-xs hover:bg-[#F8F7F4]"
                          >
                            −
                          </button>
                          <span className="px-2.5 py-0.5 font-mono text-xs tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, item.qty + 1)}
                            className="px-2 py-0.5 text-xs hover:bg-[#F8F7F4]"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="text-[#8E8A82] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-medium tabular-nums text-[#141413]">
                      {formatKes(item.priceKes * item.qty)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Optional Add Your Own Gmail Banner */}
              {!buyerGmailEmail && (
                <div className="bg-white border border-[#E4E1DA] p-4 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#57544E]">
                    <p className="font-medium text-[#141413]">Add your own Gmail for order receipts</p>
                    <p>Save your Gmail in one tap or check out directly below.</p>
                  </div>
                  <button
                    type="button"
                    disabled={buyerSigningIn}
                    onClick={onBuyerGmailSignIn}
                    className="gsi-material-button shrink-0"
                  >
                    <span className="gsi-material-button-icon">
                      <svg viewBox="0 0 48 48" className="w-[16px] h-[16px] block">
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
                    </span>
                    <span className="text-xs">{buyerSigningIn ? '...' : 'Add Gmail'}</span>
                  </button>
                </div>
              )}

              {/* Direct Checkout Form */}
              <form onSubmit={handleSubmit} className="bg-white border border-[#E4E1DA] p-5 space-y-4">
                <div className="border-b border-[#E4E1DA] pb-3">
                  <h3 className="font-display text-xl font-semibold text-[#141413]">
                    Delivery &amp; Order Details
                  </h3>
                  <p className="text-xs text-[#57544E] mt-0.5">
                    After ordering, message the owner on WhatsApp ({OWNER_WHATSAPP_DISPLAY}) for
                    exact payment details.
                  </p>
                </div>

                {error && (
                  <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Amina Wanjiku"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Phone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+254 7XX XXX XXX"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Email (For Order Receipt)
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      City / Town *
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="Nairobi"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Delivery Address / Pickup Stage *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Street, building, or estate"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Order Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferred delivery window or sizing note"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="pt-2 border-t border-[#E4E1DA] flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-[#57544E]">Order Total</span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-[#141413]">
                    {formatKes(subtotal)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927] disabled:opacity-50"
                >
                  <span>{submitting ? 'Submitting Order...' : 'Place Order & Get Payment Info'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
