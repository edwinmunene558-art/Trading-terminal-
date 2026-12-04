import { useEffect, useState } from 'react';
import { MessageCircle, Search, Package, Mail, Save, Check, LogOut } from 'lucide-react';
import { OWNER_WHATSAPP_DISPLAY, OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';
import { formatKes, lookupOrders } from '../services/storeClient';
import type { BuyerProfile, NotificationLog, Order } from '../types';

interface BuyerAccountViewProps {
  buyerId: string;
  profile: BuyerProfile | null;
  orders: Order[];
  notifications: NotificationLog[];
  onSaveProfile: (profile: Omit<BuyerProfile, 'buyerId' | 'updatedAt'>) => Promise<void>;
  onWhatsAppClick: (context: string) => void;
  buyerGmailEmail: string | null;
  buyerSigningIn: boolean;
  buyerAuthError: string;
  onBuyerGmailSignIn: () => void;
  onBuyerGmailSignOut: () => void;
}

export function BuyerAccountView({
  buyerId,
  profile,
  orders,
  notifications,
  onSaveProfile,
  onWhatsAppClick,
  buyerGmailEmail,
  buyerSigningIn,
  buyerAuthError,
  onBuyerGmailSignIn,
  onBuyerGmailSignOut,
}: BuyerAccountViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || 'Nairobi');
  const [preferredSize, setPreferredSize] = useState(profile?.preferredSize || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookedUpOrders, setLookedUpOrders] = useState<Order[] | null>(null);
  const [lookedUpNotifications, setLookedUpNotifications] = useState<NotificationLog[]>([]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setEmail(profile.email || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCity(profile.city || 'Nairobi');
      setPreferredSize(profile.preferredSize || '');
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({ displayName, email, phone, address, city, preferredSize });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupError('');
    setLookupLoading(true);
    try {
      const res = await lookupOrders(lookupQuery.trim(), buyerId);
      setLookedUpOrders(res.orders);
      setLookedUpNotifications(res.notifications);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to look up orders.');
    } finally {
      setLookupLoading(false);
    }
  };

  const displayedOrders = lookedUpOrders ?? orders;
  const displayedNotifications = lookedUpOrders ? lookedUpNotifications : notifications;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E1DA] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#8C5A3C] font-medium">
            {buyerGmailEmail
              ? `Synced Gmail Account · ${buyerGmailEmail}`
              : 'Open Storefront · Optional Gmail Sign Up'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] mt-1">
            Orders, Receipts &amp; Delivery Profile
          </h1>
        </div>
        <a
          href={OWNER_WHATSAPP_WA_ME}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onWhatsAppClick('Opened WhatsApp from Orders & Profile page')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E4E1DA] text-xs uppercase tracking-[0.14em] font-medium hover:border-[#141413]"
        >
          <MessageCircle className="w-4 h-4 text-[#8C5A3C]" />
          <span>WhatsApp Owner ({OWNER_WHATSAPP_DISPLAY})</span>
        </a>
      </div>

      {/* Buyer Gmail Sign-Up & Cross-Device Account Sync */}
      <div className="bg-white border border-[#E4E1DA] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#141413]">
            {buyerGmailEmail ? 'Your Gmail Is Linked' : 'Add Your Own Gmail'}
          </h2>
          <p className="text-sm text-[#57544E]">
            {buyerGmailEmail
              ? `Using ${buyerGmailEmail} for your receipts, delivery profile, and orders.`
              : 'Enter your own Gmail address or choose your Google account so your order receipts and delivery updates go straight to your inbox.'}
          </p>
          {buyerAuthError && <p className="text-xs text-[#991B1B] pt-1">{buyerAuthError}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={buyerSigningIn}
            onClick={onBuyerGmailSignIn}
            className="px-4 py-2.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium hover:bg-[#2A2927]"
          >
            {buyerGmailEmail ? 'Change Gmail' : 'Add Your Gmail'}
          </button>

          {buyerGmailEmail && (
            <button
              type="button"
              onClick={onBuyerGmailSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium hover:border-[#141413]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Cross-Device Order Lookup */}
      <div className="bg-white border border-[#E4E1DA] p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#141413]">
              Track Any Order by Number, Phone, or Email
            </h2>
            <p className="text-sm text-[#57544E]">
              Enter your Order Number (e.g. <span className="font-mono">CRF-1001</span>), phone
              number, or email to pull live updates instantly.
            </p>
          </div>
          {lookedUpOrders !== null && (
            <button
              type="button"
              onClick={() => {
                setLookedUpOrders(null);
                setLookedUpNotifications([]);
                setLookupQuery('');
              }}
              className="text-xs uppercase tracking-wider text-[#8C5A3C] underline underline-offset-4 self-start md:self-center"
            >
              Show My Orders ({orders.length})
            </button>
          )}
        </div>

        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#57544E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Order # (CRF-1001), Phone (+254...), or Email"
              className="w-full pl-9 pr-3 py-2.5 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading}
            className="px-6 py-2.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2A2927]"
          >
            {lookupLoading ? 'Searching...' : 'Find Order'}
          </button>
        </form>
        {lookupError && <p className="text-xs text-[#991B1B]">{lookupError}</p>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Saved Delivery Details */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-[#E4E1DA] p-6 space-y-4"
          >
            <div className="border-b border-[#E4E1DA] pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Saved Delivery Details
              </h2>
              <p className="text-xs text-[#57544E] mt-0.5">
                Auto-fills your bag checkout ({buyerGmailEmail || buyerId}).
              </p>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                  Email (Receipts)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                Delivery Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Estate, street, apartment"
                className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Nairobi"
                  className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                  Preferred Size
                </label>
                <input
                  type="text"
                  value={preferredSize}
                  onChange={(e) => setPreferredSize(e.target.value)}
                  placeholder="M / 41"
                  className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927]"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Delivery Details'}</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right: Orders + Automated Email/SMS Inbox */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-[#8C5A3C]" />
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                {lookedUpOrders !== null ? 'Matched Orders' : 'Your Orders'} ({displayedOrders.length})
              </h2>
            </div>

            {displayedOrders.length === 0 ? (
              <div className="bg-white border border-[#E4E1DA] p-8 text-center text-sm text-[#57544E]">
                No orders yet. Add items to your bag or search your Order Number above.
              </div>
            ) : (
              displayedOrders.map((order) => {
                const waUrl = `${OWNER_WHATSAPP_WA_ME}?text=${encodeURIComponent(
                  `Hello CRAFIS MG SHOP, checking on Order ${order.orderNumber} (${formatKes(order.totalKes)}) currently "${order.status}".`,
                )}`;
                return (
                  <div key={order.id} className="bg-white border border-[#E4E1DA] p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E1DA] pb-3">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#141413]">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-[#57544E]">
                          {new Date(order.createdAt).toLocaleString()} · {order.shippingCity}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-1 bg-[#F8F7F4] border border-[#E4E1DA] font-mono text-xs text-[#141413]">
                          {order.status}
                        </span>
                        <p className="font-mono text-sm font-medium tabular-nums text-[#141413] mt-1">
                          {formatKes(order.totalKes)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-sm">
                      {order.items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="flex justify-between">
                          <span className="text-[#141413]">
                            {item.qty}× {item.title} ({item.selectedSize})
                          </span>
                          <span className="font-mono text-xs tabular-nums text-[#57544E]">
                            {formatKes(item.priceKes * item.qty)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.trackingNote && (
                      <p className="text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-3">
                        {order.trackingNote}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] uppercase tracking-wider text-[#57544E]">
                        {order.status === 'Awaiting Payment'
                          ? `Owner gives payment details on WhatsApp (${OWNER_WHATSAPP_DISPLAY})`
                          : `Updated ${new Date(order.updatedAt).toLocaleString()}`}
                      </span>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onWhatsAppClick(`Opened WhatsApp for ${order.orderNumber}`)}
                        className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-medium text-[#8C5A3C] hover:text-[#141413]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Message Owner</span>
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Automated Email & SMS Inbox */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#8C5A3C]" />
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Automated Email &amp; SMS Updates ({displayedNotifications.length})
              </h2>
            </div>

            {displayedNotifications.length === 0 ? (
              <div className="bg-white border border-[#E4E1DA] p-6 text-xs text-[#57544E]">
                Automated confirmation emails and SMS alerts will appear here as orders progress.
              </div>
            ) : (
              displayedNotifications.map((note) => (
                <div key={note.id} className="bg-white border border-[#E4E1DA] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#141413]">
                      {note.orderNumber} · {note.triggerStatus}
                    </span>
                    <span className="font-mono text-[11px] text-[#57544E]">
                      {new Date(note.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#141413]">{note.emailSubject}</p>
                  <p className="text-xs text-[#57544E] whitespace-pre-line">{note.emailBody}</p>
                  <p className="text-[11px] font-mono text-[#8C5A3C] bg-[#F8F7F4] p-2 border border-[#E4E1DA]">
                    SMS: {note.smsBody}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
