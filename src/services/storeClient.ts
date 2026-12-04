import type {
  AgentAnalysisReport,
  BuyerProfile,
  CartItem,
  DepartmentCategory,
  NotificationLog,
  Order,
  OrderStatus,
  OwnerAlert,
  OwnerBootstrapPayload,
  Product,
  ShareInfo,
  StoreBootstrapPayload,
} from '../types';

const BUYER_STORAGE_KEY = 'crafis_mg_buyer_id_v1';

export function getOrCreateBuyerId(): string {
  try {
    const existing = window.localStorage.getItem(BUYER_STORAGE_KEY);
    if (existing && /^shp_[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
        : Math.random().toString(36).slice(2, 16);
    const created = `shp_${randomPart}`;
    window.localStorage.setItem(BUYER_STORAGE_KEY, created);
    return created;
  } catch {
    return `shp_${Math.random().toString(36).slice(2, 14)}`;
  }
}

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${response.status}`,
    );
  }
  return data as T;
}

function buyerHeaders(buyerToken?: string | null): Record<string, string> {
  return buyerToken ? { 'x-buyer-token': buyerToken } : {};
}

export function fetchStoreBootstrap(
  buyerId: string,
  buyerToken?: string | null,
): Promise<StoreBootstrapPayload> {
  return apiJson<StoreBootstrapPayload>(
    `/api/store/bootstrap?buyerId=${encodeURIComponent(buyerId)}`,
    { headers: buyerHeaders(buyerToken) },
  );
}

export function authenticateBuyerWithGoogle(
  idToken: string,
  guestBuyerId?: string,
): Promise<{
  buyerId: string;
  buyerToken: string;
  profile: BuyerProfile;
  cart: CartItem[];
  orders: Order[];
  notifications: NotificationLog[];
}> {
  return apiJson('/api/buyer/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken, guestBuyerId }),
  });
}

export function linkBuyerOwnEmail(
  buyerId: string,
  payload: { email: string; displayName?: string; phone?: string },
  buyerToken?: string | null,
): Promise<{ profile: BuyerProfile }> {
  return apiJson<{ profile: BuyerProfile }>('/api/buyer/link-email', {
    method: 'POST',
    headers: buyerHeaders(buyerToken),
    body: JSON.stringify({ buyerId, ...payload }),
  });
}

export function saveBuyerProfile(
  buyerId: string,
  profile: Omit<BuyerProfile, 'buyerId' | 'updatedAt'>,
  buyerToken?: string | null,
): Promise<{ profile: BuyerProfile }> {
  return apiJson<{ profile: BuyerProfile }>('/api/buyer/profile', {
    method: 'PUT',
    headers: buyerHeaders(buyerToken),
    body: JSON.stringify({ buyerId, ...profile }),
  });
}

export function addItemToCart(
  buyerId: string,
  productId: string,
  qty: number,
  selectedSize: string,
  buyerToken?: string | null,
): Promise<{ cart: CartItem[] }> {
  return apiJson<{ cart: CartItem[] }>('/api/buyer/cart', {
    method: 'POST',
    headers: buyerHeaders(buyerToken),
    body: JSON.stringify({ buyerId, productId, qty, selectedSize }),
  });
}

export function updateCartItemQty(
  buyerId: string,
  itemId: string,
  qty: number,
  buyerToken?: string | null,
): Promise<{ cart: CartItem[] }> {
  return apiJson<{ cart: CartItem[] }>(`/api/buyer/cart/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    headers: buyerHeaders(buyerToken),
    body: JSON.stringify({ buyerId, qty }),
  });
}

export function removeCartItem(
  buyerId: string,
  itemId: string,
  buyerToken?: string | null,
): Promise<{ cart: CartItem[] }> {
  return apiJson<{ cart: CartItem[] }>(
    `/api/buyer/cart/${encodeURIComponent(itemId)}?buyerId=${encodeURIComponent(buyerId)}`,
    { method: 'DELETE', headers: buyerHeaders(buyerToken) },
  );
}

export function lookupOrders(
  query: string,
  buyerId: string,
): Promise<{ orders: Order[]; notifications: NotificationLog[] }> {
  return apiJson<{ orders: Order[]; notifications: NotificationLog[] }>(
    `/api/orders/lookup?query=${encodeURIComponent(query)}&buyerId=${encodeURIComponent(buyerId)}`,
  );
}

export function submitOrder(
  payload: {
    buyerId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    shippingCity: string;
    notes: string;
    items: Array<{ productId: string; qty: number; selectedSize: string }>;
  },
  buyerToken?: string | null,
): Promise<{ order: Order; notification: NotificationLog }> {
  return apiJson<{ order: Order; notification: NotificationLog }>('/api/orders', {
    method: 'POST',
    headers: buyerHeaders(buyerToken),
    body: JSON.stringify(payload),
  });
}

export function trackWhatsAppInquiry(buyerId: string, context: string): Promise<{ ok: boolean }> {
  return apiJson<{ ok: boolean }>('/api/buyer/whatsapp-inquiry', {
    method: 'POST',
    body: JSON.stringify({ buyerId, context }),
  });
}

export function verifyOwnerPasscode(
  passcode: string,
): Promise<{ token: string; expiresAt: string }> {
  return apiJson<{ token: string; expiresAt: string }>('/api/owner/verify', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
}

export function fetchOwnerBootstrap(token: string): Promise<OwnerBootstrapPayload> {
  return apiJson<OwnerBootstrapPayload>('/api/owner/bootstrap', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function transitionOrderStatus(
  token: string,
  orderId: string,
  newStatus: OrderStatus,
  note: string,
): Promise<{ order: Order; notification: NotificationLog }> {
  return apiJson<{ order: Order; notification: NotificationLog }>(
    '/api/owner/orders/transition-status',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId, newStatus, note }),
    },
  );
}

async function optimizeImageFileToDataUrl(file: File): Promise<string> {
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!validTypes.includes(file.type.toLowerCase())) {
    throw new Error('Please choose a JPEG, PNG, or WebP image file.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function uploadOwnerGalleryImage(
  token: string,
  file: File,
): Promise<{ url: string; fileName: string; sizeBytes: number }> {
  const dataUrl = await optimizeImageFileToDataUrl(file);
  return apiJson<{ url: string; fileName: string; sizeBytes: number }>('/api/owner/media/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ dataUrl }),
  });
}

export function createOwnerProduct(
  token: string,
  payload: {
    title: string;
    sku?: string;
    category: DepartmentCategory;
    priceKes: number;
    stockQty: number;
    description: string;
    imageUrl: string;
    sizes: string[];
    featured: boolean;
  },
): Promise<{ product: Product }> {
  return apiJson<{ product: Product }>('/api/owner/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export function updateOwnerProduct(
  token: string,
  productId: string,
  patch: Partial<Pick<Product, 'stockQty' | 'priceKes' | 'active' | 'featured' | 'imageUrl' | 'title'>>,
): Promise<{ product: Product }> {
  return apiJson<{ product: Product }>(`/api/owner/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
}

export function toggleHourlyAiDrops(
  token: string,
  enabled: boolean,
): Promise<{ aiAutoHourlyEnabled: boolean }> {
  return apiJson<{ aiAutoHourlyEnabled: boolean }>('/api/owner/ai-hourly-toggle', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ enabled }),
  });
}

export function acknowledgeOwnerAlert(
  token: string,
  alertId: string,
): Promise<{ alert: OwnerAlert }> {
  return apiJson<{ alert: OwnerAlert }>(`/api/owner/alerts/${encodeURIComponent(alertId)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ acknowledged: true }),
  });
}

export function triggerAiUniqueProductDrop(
  token: string,
  preferredCategory?: DepartmentCategory,
): Promise<{ product: Product; lastAiDropAt: string | null }> {
  return apiJson<{ product: Product; lastAiDropAt: string | null }>('/api/ai/agent/curate-product', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ preferredCategory }),
  });
}

export function runAiStoreScan(token: string): Promise<{ report: AgentAnalysisReport }> {
  return apiJson<{ report: AgentAnalysisReport }>('/api/ai/agent/analyze', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function askAiStoreAgent(token: string, question: string): Promise<{ answer: string }> {
  return apiJson<{ answer: string }>('/api/ai/agent/ask', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ question }),
  });
}

export function fetchShareInfo(): Promise<ShareInfo> {
  return apiJson<ShareInfo>('/api/store/share-info');
}
