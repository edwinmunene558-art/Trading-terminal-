import { useEffect, useRef, useState } from 'react';
import { BuyerAccountView } from './components/BuyerAccountView';
import { BuyerGmailModal } from './components/BuyerGmailModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CatalogSection, type CategoryFilter } from './components/CatalogSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type ActiveRoute } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OwnerDashboardView } from './components/OwnerDashboardView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { INITIAL_CATALOG, OWNER_WHATSAPP_DISPLAY } from './data/seedCatalog';
import {
  onFirebaseBuyerAuthChange,
  signInBuyerWithGmail,
  signOutBuyerGmail,
} from './lib/gmailClient';
import {
  addItemToCart,
  authenticateBuyerWithGoogle,
  fetchStoreBootstrap,
  getOrCreateBuyerId,
  linkBuyerOwnEmail,
  removeCartItem,
  saveBuyerProfile,
  submitOrder,
  trackWhatsAppInquiry,
  updateCartItemQty,
} from './services/storeClient';
import type {
  ActivityEvent,
  BuyerProfile,
  CartItem,
  DepartmentCategory,
  NotificationLog,
  Order,
  OwnerAlert,
  Product,
  ShareInfo,
} from './types';

const VALID_CATEGORIES: DepartmentCategory[] = ['Men', 'Women', 'Kids', 'Cosmetics', 'Shoes'];

function StorefrontApp() {
  const [guestBuyerId] = useState<string>(() => getOrCreateBuyerId());
  const [activeBuyerId, setActiveBuyerId] = useState<string>(() => getOrCreateBuyerId());
  const [buyerToken, setBuyerToken] = useState<string | null>(null);
  const [buyerGmailEmail, setBuyerGmailEmail] = useState<string | null>(null);
  const [buyerSigningIn, setBuyerSigningIn] = useState(false);
  const [buyerAuthError, setBuyerAuthError] = useState('');
  const [gmailModalOpen, setGmailModalOpen] = useState(false);

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('catalog');
  const [products, setProducts] = useState<Product[]>(INITIAL_CATALOG);
  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [shareInfo, setShareInfo] = useState<ShareInfo | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Owner session held strictly in memory
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [liveOwnerSnapshot, setLiveOwnerSnapshot] = useState<{
    orders: Order[];
    products: Product[];
    notifications: NotificationLog[];
    activityEvents: ActivityEvent[];
    ownerAlerts: OwnerAlert[];
    aiAutoHourlyEnabled: boolean;
    lastAiDropAt: string | null;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  // Parse URL query parameters (?category=Women or ?product=id)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category') as DepartmentCategory | null;
    if (cat && VALID_CATEGORIES.includes(cat)) {
      setSelectedCategory(cat);
    }
  }, []);

  // Sync Firebase Buyer Gmail session only for isolated buyerAuth instance
  useEffect(() => {
    const unsub = onFirebaseBuyerAuthChange(async (user) => {
      if (user && user.email) {
        try {
          const idToken = await user.getIdToken();
          const authRes = await authenticateBuyerWithGoogle(idToken, guestBuyerId);
          setActiveBuyerId(authRes.buyerId);
          setBuyerToken(authRes.buyerToken);
          setBuyerGmailEmail(user.email);
          setProfile(authRes.profile);
          setCart(authRes.cart);
          setOrders(authRes.orders);
          setNotifications(authRes.notifications);
        } catch {
          // Keep guest session if token refresh fails
        }
      } else {
        setActiveBuyerId(guestBuyerId);
        setBuyerToken(null);
      }
    });
    return () => unsub();
  }, [guestBuyerId]);

  // Bootstrap store state
  useEffect(() => {
    fetchStoreBootstrap(activeBuyerId, buyerToken)
      .then((data) => {
        setProducts(data.products);
        setProfile(data.profile);
        setCart(data.cart);
        setOrders(data.orders);
        setNotifications(data.notifications);
        setShareInfo(data.shareInfo);
        if (data.profile?.email && !buyerGmailEmail) {
          setBuyerGmailEmail(data.profile.email);
        }

        const params = new URLSearchParams(window.location.search);
        const prodId = params.get('product');
        if (prodId) {
          const match = data.products.find((p) => p.id === prodId || p.sku === prodId);
          if (match) setInspectedProduct(match);
        }
      })
      .catch(() => {
        // Seed catalog remains visible while backend recovers
      });
  }, [activeBuyerId, buyerToken]);

  // Real-time WebSocket synchronization
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(
        `${proto}//${window.location.host}/ws?buyerId=${encodeURIComponent(
          activeBuyerId.startsWith('gmail_') ? '' : activeBuyerId,
        )}`,
      );
      wsRef.current = socket;

      socket.onopen = () => {
        if (activeBuyerId.startsWith('gmail_') && buyerToken) {
          socket.send(
            JSON.stringify({
              type: 'buyer:identify',
              buyerId: activeBuyerId,
              buyerToken,
            }),
          );
        }
        if (ownerToken) {
          socket.send(JSON.stringify({ type: 'owner:auth', token: ownerToken }));
        }
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === 'products:updated' && Array.isArray(msg.products)) {
            setProducts(msg.products as Product[]);
          } else if (msg.type === 'buyer:updated' && msg.buyerId === activeBuyerId) {
            if ('profile' in msg) {
              const p = (msg.profile as BuyerProfile | null) ?? null;
              setProfile(p);
              if (p?.email) setBuyerGmailEmail(p.email);
            }
            if (Array.isArray(msg.cart)) setCart(msg.cart as CartItem[]);
            if (Array.isArray(msg.orders)) setOrders(msg.orders as Order[]);
            if (Array.isArray(msg.notifications)) setNotifications(msg.notifications as NotificationLog[]);
          } else if (msg.type === 'owner:updated') {
            setLiveOwnerSnapshot({
              orders: (msg.orders as Order[]) || [],
              products: (msg.products as Product[]) || [],
              notifications: (msg.notifications as NotificationLog[]) || [],
              activityEvents: (msg.activityEvents as ActivityEvent[]) || [],
              ownerAlerts: (msg.ownerAlerts as OwnerAlert[]) || [],
              aiAutoHourlyEnabled: Boolean(msg.aiAutoHourlyEnabled),
              lastAiDropAt: (msg.lastAiDropAt as string | null) ?? null,
            });
          }
        } catch {
          // Ignore invalid socket frame
        }
      };

      socket.onclose = () => {
        if (!closedByCleanup) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [activeBuyerId, buyerToken, ownerToken]);

  const handleOpenBuyerGmailModal = () => {
    setBuyerAuthError('');
    setGmailModalOpen(true);
  };

  const handleSubmitOwnEmail = async (email: string, displayName: string) => {
    const res = await linkBuyerOwnEmail(
      activeBuyerId,
      { email, displayName: displayName || undefined },
      buyerToken,
    );
    setProfile(res.profile);
    setBuyerGmailEmail(res.profile.email);
  };

  const handleBuyerGooglePicker = async (): Promise<boolean> => {
    setBuyerAuthError('');
    setBuyerSigningIn(true);
    try {
      const { user, idToken } = await signInBuyerWithGmail();
      const authRes = await authenticateBuyerWithGoogle(idToken, guestBuyerId);
      setActiveBuyerId(authRes.buyerId);
      setBuyerToken(authRes.buyerToken);
      setBuyerGmailEmail(user.email || authRes.profile.email);
      setProfile(authRes.profile);
      setCart(authRes.cart);
      setOrders(authRes.orders);
      setNotifications(authRes.notifications);
      return true;
    } catch (err) {
      setBuyerAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      return false;
    } finally {
      setBuyerSigningIn(false);
    }
  };

  const handleBuyerGmailSignOut = async () => {
    await signOutBuyerGmail();
    setActiveBuyerId(guestBuyerId);
    setBuyerToken(null);
    setBuyerGmailEmail(null);
    if (profile && !activeBuyerId.startsWith('gmail_')) {
      const cleared = await saveBuyerProfile(guestBuyerId, {
        displayName: profile.displayName,
        email: '',
        phone: profile.phone,
        address: profile.address,
        city: profile.city,
        preferredSize: profile.preferredSize,
      }).catch(() => null);
      if (cleared) setProfile(cleared.profile);
    }
  };

  const handleOwnerAuthenticated = (token: string) => {
    setOwnerToken(token);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'owner:auth', token }));
    }
  };

  const handleOwnerLogout = () => {
    setOwnerToken(null);
    setLiveOwnerSnapshot(null);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'owner:logout' }));
    }
  };

  const handleAddToCart = async (product: Product, qty: number, size: string) => {
    const res = await addItemToCart(activeBuyerId, product.id, qty, size, buyerToken);
    setCart(res.cart);
  };

  const handleQuickAdd = async (product: Product) => {
    const defaultSize = product.sizes[0] || 'Standard';
    await handleAddToCart(product, 1, defaultSize);
    setCartOpen(true);
  };

  const handleUpdateQty = async (itemId: string, qty: number) => {
    const res = await updateCartItemQty(activeBuyerId, itemId, qty, buyerToken);
    setCart(res.cart);
  };

  const handleRemoveCartItem = async (itemId: string) => {
    const res = await removeCartItem(activeBuyerId, itemId, buyerToken);
    setCart(res.cart);
  };

  const handlePlaceOrder = async (form: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    notes: string;
  }) => {
    const res = await submitOrder(
      {
        buyerId: activeBuyerId,
        ...form,
        items: cart.map((i) => ({ productId: i.productId, qty: i.qty, selectedSize: i.selectedSize })),
      },
      buyerToken,
    );
    setCart([]);
    setOrders((prev) => [res.order, ...prev]);
    setNotifications((prev) => [res.notification, ...prev]);
    return res;
  };

  const handleSaveProfile = async (data: Omit<BuyerProfile, 'buyerId' | 'updatedAt'>) => {
    const res = await saveBuyerProfile(activeBuyerId, data, buyerToken);
    setProfile(res.profile);
  };

  const handleWhatsAppTrack = (context = 'Clicked WhatsApp owner contact link') => {
    trackWhatsAppInquiry(activeBuyerId, context).catch(() => {});
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#141413]">
      <Header
        activeRoute={activeRoute}
        onNavigate={(route) => {
          setActiveRoute(route);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cartCount={totalBagCount}
        onOpenCart={() => setCartOpen(true)}
        onWhatsAppClick={() => handleWhatsAppTrack('Header WhatsApp link clicked')}
        buyerGmailEmail={buyerGmailEmail}
        buyerSigningIn={buyerSigningIn}
        onBuyerGmailSignIn={handleOpenBuyerGmailModal}
        onBuyerGmailSignOut={handleBuyerGmailSignOut}
      />

      <main className="flex-1">
        {activeRoute === 'catalog' && (
          <>
            <HeroSection
              onShopNow={() => {
                document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              onTrackOrders={() => setActiveRoute('account')}
              onWhatsAppClick={() => handleWhatsAppTrack('Hero WhatsApp link clicked')}
            />
            <CatalogSection
              products={products}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onInspectProduct={setInspectedProduct}
              onQuickAdd={handleQuickAdd}
            />
          </>
        )}

        {activeRoute === 'account' && (
          <BuyerAccountView
            buyerId={activeBuyerId}
            profile={profile}
            orders={orders}
            notifications={notifications}
            onSaveProfile={handleSaveProfile}
            onWhatsAppClick={handleWhatsAppTrack}
            buyerGmailEmail={buyerGmailEmail}
            buyerSigningIn={buyerSigningIn}
            buyerAuthError={buyerAuthError}
            onBuyerGmailSignIn={handleOpenBuyerGmailModal}
            onBuyerGmailSignOut={handleBuyerGmailSignOut}
          />
        )}

        {activeRoute === 'owner' && (
          <OwnerDashboardView
            ownerToken={ownerToken}
            onAuthenticated={handleOwnerAuthenticated}
            onLogout={handleOwnerLogout}
            liveOwnerSnapshot={liveOwnerSnapshot}
            shareInfo={shareInfo}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E1DA] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#57544E]">
          <div>
            <p className="font-display text-lg font-semibold text-[#141413]">CRAFIS MG SHOP</p>
            <p>Men · Women · Kids · Cosmetics · Shoes · Direct WhatsApp Payment ({OWNER_WHATSAPP_DISPLAY})</p>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveRoute('catalog')}
              className="hover:text-[#141413]"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('account')}
              className="hover:text-[#141413]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('owner')}
              className="hover:text-[#141413]"
            >
              Owner Portal
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
        onWhatsAppClick={handleWhatsAppTrack}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        profile={profile}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onPlaceOrder={handlePlaceOrder}
        onWhatsAppClick={handleWhatsAppTrack}
        onViewOrders={() => setActiveRoute('account')}
        buyerGmailEmail={buyerGmailEmail}
        buyerSigningIn={buyerSigningIn}
        onBuyerGmailSignIn={handleOpenBuyerGmailModal}
      />

      <BuyerGmailModal
        open={gmailModalOpen}
        onClose={() => setGmailModalOpen(false)}
        currentEmail={buyerGmailEmail}
        currentName={profile?.displayName || ''}
        signingIn={buyerSigningIn}
        error={buyerAuthError}
        onSubmitOwnEmail={handleSubmitOwnEmail}
        onGoogleAccountPicker={handleBuyerGooglePicker}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
