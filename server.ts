import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ActivityEvent,
  ActivityEventType,
  AgentAnalysisReport,
  BuyerProfile,
  CartItem,
  DepartmentCategory,
  NotificationLog,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  OwnerAlert,
  Product,
  ShareInfo,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');

const isDevCommand =
  process.env.NODE_ENV === 'development' ||
  process.env.npm_lifecycle_event === 'dev' ||
  process.execArgv.some((arg) => arg.includes('tsx'));
const hasBuiltDist = fs.existsSync(DIST_INDEX);
const isProduction =
  hasBuiltDist &&
  !isDevCommand &&
  (process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE));

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const OWNER_WHATSAPP_DISPLAY = '+254 0108561563';
const OWNER_WHATSAPP_URL = 'https://wa.me/254108561563';
const OWNER_FALLBACK_SALT = 'crafis_owner_salt_v1';
const OWNER_FALLBACK_SCRYPT_HEX =
  '151e4f3cdcd6f7a3f1e59ccfd54b94dbfb4a0f687bd809c2e46c01f1d6152d2192db33a377e99c1ea19e302647cfd465aae4bbc10413d250d2308a87ebbbe720';
const OWNER_HMAC_SECRET =
  process.env.OWNER_TOKEN_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

let FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY?.trim() || '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!FIREBASE_WEB_API_KEY && fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    FIREBASE_WEB_API_KEY = parsedCfg.apiKey?.trim() || '';
  }
} catch {
  // Optional config load failure ignored
}

const VALID_CATEGORIES: DepartmentCategory[] = ['Men', 'Women', 'Kids', 'Cosmetics', 'Shoes'];

const CATEGORY_IMAGE_MAP: Record<DepartmentCategory, string> = {
  Women: '/src/assets/images/cat_women_collection_1796362325414.jpg',
  Men: '/src/assets/images/cat_men_collection_1796362326220.jpg',
  Kids: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
  Cosmetics: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
  Shoes: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
};

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  'Awaiting Payment': ['Payment Confirmed', 'Preparing', 'Cancelled'],
  'Payment Confirmed': ['Preparing', 'Dispatched', 'Cancelled'],
  Preparing: ['Dispatched', 'Delivered', 'Cancelled'],
  Dispatched: ['Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

const SEED_NOW = '2026-12-03T12:00:00.000Z';

const SEED_PRODUCTS: Product[] = [
  {
    id: 'crf-wom-01',
    title: 'Savanna Draped Linen Wrap Dress',
    sku: 'CRF-WOM-01',
    category: 'Women',
    priceKes: 6800,
    stockQty: 14,
    description:
      'Breathable mid-weight stone-washed linen wrap dress tailored for warm coastal evenings and crisp city mornings.',
    paymentGuidance:
      'Place your order and message the owner on WhatsApp (+254 0108561563) to receive exact payment instructions.',
    imageUrl: '/src/assets/images/cat_women_collection_1796362325414.jpg',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-wom-02',
    title: 'Sandstone Belted Trench Duster',
    sku: 'CRF-WOM-02',
    category: 'Women',
    priceKes: 9400,
    stockQty: 8,
    description:
      'Fluid unlined cotton-twill duster coat with horn-finish buttons, deep side welt pockets, and relaxed tailoring.',
    paymentGuidance:
      'Confirm sizing on order, then chat with CRAFIS MG SHOP on WhatsApp (+254 0108561563) for direct payment info.',
    imageUrl: '/src/assets/images/hero_crafis_atelier_1796362325141.jpg',
    sizes: ['S', 'M', 'L'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-men-01',
    title: 'Nairobi Structured Chore Overshirt',
    sku: 'CRF-MEN-01',
    category: 'Men',
    priceKes: 5600,
    stockQty: 19,
    description:
      'Heavyweight combed cotton canvas overshirt in warm charcoal with double chest utility pockets and clean felled seams.',
    paymentGuidance:
      'Submit order to lock stock; the owner sends M-Pesa or bank transfer details directly on WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_men_collection_1796362326220.jpg',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-men-02',
    title: 'Tailored Pleated Wool-Blend Trouser',
    sku: 'CRF-MEN-02',
    category: 'Men',
    priceKes: 6200,
    stockQty: 11,
    description:
      'Single-pleat tapered trouser in breathable tropical wool blend for effortless daily drape.',
    paymentGuidance:
      'Order first to reserve your waist size, then receive payment guidance from the owner on WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_men_collection_1796362326220.jpg',
    sizes: ['30', '32', '34', '36'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-kid-01',
    title: 'Organic Muslin Two-Piece Lounge Set',
    sku: 'CRF-KID-01',
    category: 'Kids',
    priceKes: 3400,
    stockQty: 16,
    description:
      'Ultra-soft double-gauze organic cotton shirt and drawstring shorts crafted for sensitive skin and active play.',
    paymentGuidance:
      'Reserve your child’s age size online and confirm dispatch & payment directly via WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
    sizes: ['2-3Y', '4-5Y', '6-7Y', '8-9Y'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-kid-02',
    title: 'Junior Heritage Knit Cardigan',
    sku: 'CRF-KID-02',
    category: 'Kids',
    priceKes: 3900,
    stockQty: 4,
    description:
      'Warm combed-cotton cable cardigan in natural oat with coconut-shell buttons.',
    paymentGuidance:
      'Low stock alert — place order now and message WhatsApp (+254 0108561563) for owner payment directions.',
    imageUrl: '/src/assets/images/cat_kids_collection_1796362326732.jpg',
    sizes: ['4-5Y', '6-7Y', '8-9Y'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-cos-01',
    title: 'Baobab & Vitamin C Radiance Serum',
    sku: 'CRF-COS-01',
    category: 'Cosmetics',
    priceKes: 2800,
    stockQty: 24,
    description:
      'Cold-pressed Kenyan baobab oil infused with stabilized 15% Vitamin C and hyaluronic botanical complex (30ml amber glass).',
    paymentGuidance:
      'Fresh batch sealed daily. Order here and message owner on WhatsApp (+254 0108561563) for payment details.',
    imageUrl: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
    sizes: ['30ml', '50ml'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-cos-02',
    title: 'Moringa Whipped Shea Body Balm',
    sku: 'CRF-COS-02',
    category: 'Cosmetics',
    priceKes: 2200,
    stockQty: 18,
    description:
      'Rich unrefined shea butter whipped with moringa seed extract and subtle neroli blossom oil.',
    paymentGuidance:
      'Place order and reach out on WhatsApp (+254 0108561563) for direct owner payment confirmation.',
    imageUrl: '/src/assets/images/cat_cosmetics_serum_1796362326264.jpg',
    sizes: ['200g'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-sho-01',
    title: 'Kilimani Hand-Stitched Suede Loafer',
    sku: 'CRF-SHO-01',
    category: 'Shoes',
    priceKes: 8500,
    stockQty: 9,
    description:
      'Supple unlined camel suede penny loafer set on a natural crepe sole with cushioned leather footbed.',
    paymentGuidance:
      'Order to reserve your EU size; the owner confirms delivery fee and payment details via WhatsApp (+254 0108561563).',
    imageUrl: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
    sizes: ['39', '40', '41', '42', '43', '44'],
    featured: true,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'crf-sho-02',
    title: 'Minimalist Calfskin Court Sneaker',
    sku: 'CRF-SHO-02',
    category: 'Shoes',
    priceKes: 7400,
    stockQty: 3,
    description:
      'Full-grain ivory leather low-top court sneaker with stitched cupsole and breathable calfskin lining.',
    paymentGuidance:
      'Final pairs available. Place order and message WhatsApp (+254 0108561563) for payment info.',
    imageUrl: '/src/assets/images/cat_shoes_footwear_1796362327389.jpg',
    sizes: ['38', '39', '40', '41', '42', '43'],
    featured: false,
    active: true,
    sourceTag: 'curated',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
];

interface PersistedStore {
  products: Product[];
  profiles: Record<string, BuyerProfile>;
  carts: Record<string, CartItem[]>;
  orders: Order[];
  notifications: NotificationLog[];
  activityEvents: ActivityEvent[];
  ownerAlerts: OwnerAlert[];
  aiAutoHourlyEnabled: boolean;
  lastAiDropAt: string | null;
  orderCounter: number;
}

function createInitialStore(): PersistedStore {
  return {
    products: SEED_PRODUCTS,
    profiles: {},
    carts: {},
    orders: [],
    notifications: [],
    activityEvents: [
      {
        id: `evt_${crypto.randomUUID().slice(0, 8)}`,
        type: 'low_stock_alert',
        actorId: 'system',
        actorName: 'Inventory Monitor',
        summary: 'Initial low-stock watch on Minimalist Calfskin Court Sneaker (3 left) & Junior Heritage Knit Cardigan (4 left).',
        metadata: { count: 2 },
        createdAt: new Date().toISOString(),
      },
    ],
    ownerAlerts: [
      {
        id: 'alert_seed_low_stock',
        severity: 'warning',
        title: 'Low Stock: 2 Catalog SKUs Below 5 Units',
        detail:
          'Minimalist Calfskin Court Sneaker (3 remaining) and Junior Heritage Knit Cardigan (4 remaining) are approaching sellout.',
        recommendedAction: 'Restock quantities in the Inventory tab or prepare replacement drops.',
        acknowledged: false,
        createdAt: new Date().toISOString(),
      },
    ],
    aiAutoHourlyEnabled: true,
    lastAiDropAt: new Date().toISOString(),
    orderCounter: 1000,
  };
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
        return {
          products: parsed.products,
          profiles: parsed.profiles || {},
          carts: parsed.carts || {},
          orders: parsed.orders || [],
          notifications: parsed.notifications || [],
          activityEvents: parsed.activityEvents || [],
          ownerAlerts: parsed.ownerAlerts || [],
          aiAutoHourlyEnabled:
            typeof parsed.aiAutoHourlyEnabled === 'boolean' ? parsed.aiAutoHourlyEnabled : true,
          lastAiDropAt: parsed.lastAiDropAt ?? null,
          orderCounter: typeof parsed.orderCounter === 'number' ? parsed.orderCounter : 1000,
        };
      }
    }
  } catch (err) {
    console.error('[Store] Failed to load existing store.json, starting fresh:', err);
  }
  const initial = createInitialStore();
  fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
  return initial;
}

const store: PersistedStore = loadStore();

let persistQueue: Promise<void> = Promise.resolve();
function saveStore(): Promise<void> {
  const snapshot = JSON.stringify(store, null, 2);
  persistQueue = persistQueue
    .then(async () => {
      const tmp = `${STORE_FILE}.tmp`;
      await fs.promises.writeFile(tmp, snapshot, 'utf8');
      await fs.promises.rename(tmp, STORE_FILE);
    })
    .catch((err) => {
      console.error('[Store] Failed to write store.json:', err);
    });
  return persistQueue;
}

function cleanString(value: unknown, maxLen = 240): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resolveBuyerStoreUrl(req?: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (req) {
    const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol;
    const proto = protoHeader.split(',')[0].trim() || 'https';
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.get('host');
    if (host) {
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }
  return `http://localhost:${PORT}`;
}

function buildShareInfo(req?: Request): ShareInfo {
  const baseUrl = resolveBuyerStoreUrl(req);
  return {
    buyerStoreUrl: baseUrl,
    whatsappNumber: OWNER_WHATSAPP_DISPLAY,
    whatsappUrl: OWNER_WHATSAPP_URL,
    categoryLinks: {
      Men: `${baseUrl}/?category=Men`,
      Women: `${baseUrl}/?category=Women`,
      Kids: `${baseUrl}/?category=Kids`,
      Cosmetics: `${baseUrl}/?category=Cosmetics`,
      Shoes: `${baseUrl}/?category=Shoes`,
    },
  };
}

function verifyOwnerPasscode(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  const envPass = process.env.OWNER_DASHBOARD_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(trimmed, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const derived = crypto.scryptSync(trimmed, OWNER_FALLBACK_SALT, 64);
  const expected = Buffer.from(OWNER_FALLBACK_SCRYPT_HEX, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function mintOwnerToken(): { token: string; expiresAt: string } {
  const expMs = Date.now() + 1000 * 60 * 60 * 12; // 12h
  const payload = Buffer.from(JSON.stringify({ role: 'owner', exp: expMs }), 'utf8').toString(
    'base64url',
  );
  const sig = crypto.createHmac('sha256', OWNER_HMAC_SECRET).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(expMs).toISOString(),
  };
}

function verifyOwnerToken(token: string | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', OWNER_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'owner' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

function requireOwnerBearer(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!verifyOwnerToken(token)) {
    res.status(401).json({ error: 'Owner authentication required. Unlock with your Owner Passcode.' });
    return;
  }
  next();
}

function mintBuyerToken(buyerId: string): string {
  const expMs = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7d
  const payload = Buffer.from(JSON.stringify({ buyerId, exp: expMs }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', OWNER_HMAC_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyBuyerToken(token: unknown, expectedBuyerId: string): boolean {
  if (typeof token !== 'string' || !token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', OWNER_HMAC_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      buyerId?: string;
      exp?: number;
    };
    return (
      parsed.buyerId === expectedBuyerId &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function assertBuyerAccess(req: Request, buyerId: string): boolean {
  if (!buyerId.startsWith('gmail_')) return true;
  const headerToken = req.headers['x-buyer-token'];
  return verifyBuyerToken(headerToken, buyerId);
}

// ==========================================
// WebSocket Hub
// ==========================================
interface ClientSocketMeta {
  ws: WebSocket;
  buyerId: string | null;
  isOwner: boolean;
}

const clients = new Set<ClientSocketMeta>();

function sendWs(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastProductsUpdated(): void {
  const activeProducts = store.products.filter((p) => p.active);
  for (const client of clients) {
    sendWs(client.ws, {
      type: 'products:updated',
      products: activeProducts,
      aiAutoHourlyEnabled: store.aiAutoHourlyEnabled,
      lastAiDropAt: store.lastAiDropAt,
    });
  }
}

function broadcastBuyerUpdated(buyerId: string): void {
  const buyerOrders = store.orders
    .filter((o) => o.buyerId === buyerId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const buyerNotifications = store.notifications
    .filter((n) => n.buyerId === buyerId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const payload = {
    type: 'buyer:updated',
    buyerId,
    profile: store.profiles[buyerId] ?? null,
    cart: store.carts[buyerId] ?? [],
    orders: buyerOrders,
    notifications: buyerNotifications,
  };
  for (const client of clients) {
    if (client.buyerId === buyerId) {
      sendWs(client.ws, payload);
    }
  }
}

function broadcastOwnerUpdated(): void {
  const payload = {
    type: 'owner:updated',
    orders: [...store.orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    products: store.products,
    notifications: [...store.notifications].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    ),
    activityEvents: [...store.activityEvents].slice(0, 80),
    ownerAlerts: [...store.ownerAlerts].slice(0, 40),
    aiAutoHourlyEnabled: store.aiAutoHourlyEnabled,
    lastAiDropAt: store.lastAiDropAt,
  };
  for (const client of clients) {
    if (client.isOwner) {
      sendWs(client.ws, payload);
    }
  }
}

// ==========================================
// Gemini Helper (gemini-4-hydrogen + Backoff)
// ==========================================
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

let aiCooldownUntilMs = 0;

function parseGeminiError(err: unknown): {
  isQuotaExceeded: boolean;
  statusCode: number;
  friendlyMessage: string;
  retryAfterSec: number;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const isQuota = /429|RESOURCE_EXHAUSTED|quota exceeded/i.test(raw);
  if (isQuota) {
    const matchSec = raw.match(/"retryDelay"\s*:\s*"(\d+)s"/i) || raw.match(/retry in\s+([\dhms.]+)/i);
    let retryAfterSec = 1800; // default 30m
    if (matchSec && /^\d+$/.test(matchSec[1])) {
      retryAfterSec = Math.max(60, Number(matchSec[1]));
    }
    aiCooldownUntilMs = Date.now() + Math.min(retryAfterSec * 1000, 6 * 3600 * 1000);
    const mins = Math.ceil(retryAfterSec / 60);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    const waitText = hrs > 0 ? `${hrs}h ${remMins}m` : `${mins}m`;
    return {
      isQuotaExceeded: true,
      statusCode: 429,
      retryAfterSec,
      friendlyMessage: `Daily Gemini AI request limit reached. AI drops and scans will pause cleanly for ~${waitText} until quota resets.`,
    };
  }
  return {
    isQuotaExceeded: false,
    statusCode: 500,
    retryAfterSec: 0,
    friendlyMessage: raw || 'AI service temporarily unavailable.',
  };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxAttempts = 2,
) {
  if (Date.now() < aiCooldownUntilMs) {
    const err = new Error('Daily Gemini AI quota cooldown active.');
    (err as Error & { statusCode?: number }).statusCode = 429;
    throw err;
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: unknown) {
      lastError = err;
      const parsed = parseGeminiError(err);
      if (parsed.isQuotaExceeded) {
        const quotaErr = new Error(parsed.friendlyMessage);
        (quotaErr as Error & { statusCode?: number }).statusCode = 429;
        throw quotaErr;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient503 = /503|UNAVAILABLE|overloaded/i.test(msg);
      if (!isTransient503 || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 600 * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

// ==========================================
// Notification Dispatch Service
// ==========================================
async function buildAndLogNotification(order: Order, triggerStatus: OrderStatus): Promise<NotificationLog> {
  const fallbackTemplates: Record<OrderStatus, { subject: string; email: string; sms: string }> = {
    'Awaiting Payment': {
      subject: `CRAFIS MG SHOP Order ${order.orderNumber} Received — WhatsApp Payment Info`,
      email: `Hello ${order.customerName},\n\nThank you for ordering from CRAFIS MG SHOP (${order.orderNumber}, total KES ${order.totalKes.toLocaleString()}).\n\nYour items are reserved. Please message our owner directly on WhatsApp (${OWNER_WHATSAPP_DISPLAY}) to receive exact payment instructions and finalize dispatch.\n\nWarm regards,\nCRAFIS MG SHOP`,
      sms: `CRAFIS MG SHOP: Order ${order.orderNumber} (KES ${order.totalKes.toLocaleString()}) received. Message owner on WhatsApp ${OWNER_WHATSAPP_DISPLAY} for payment instructions.`,
    },
    'Payment Confirmed': {
      subject: `CRAFIS MG SHOP Payment Confirmed — ${order.orderNumber}`,
      email: `Hello ${order.customerName},\n\nGreat news! Your payment for order ${order.orderNumber} (KES ${order.totalKes.toLocaleString()}) has been confirmed by CRAFIS MG SHOP.\n\nWe are queueing your order for preparation. Questions? Reply on WhatsApp ${OWNER_WHATSAPP_DISPLAY}.`,
      sms: `CRAFIS MG SHOP: Payment confirmed for ${order.orderNumber} (KES ${order.totalKes.toLocaleString()}). Your parcel is entering preparation.`,
    },
    Preparing: {
      subject: `CRAFIS MG SHOP Preparing Your Order — ${order.orderNumber}`,
      email: `Hello ${order.customerName},\n\nOur team is carefully packing your order ${order.orderNumber} for delivery to ${order.shippingAddress}, ${order.shippingCity}.${order.trackingNote ? `\nNote: ${order.trackingNote}` : ''}\n\nThank you for shopping with CRAFIS MG SHOP.`,
      sms: `CRAFIS MG SHOP: Order ${order.orderNumber} is now being packed for ${order.shippingCity}.`,
    },
    Dispatched: {
      subject: `CRAFIS MG SHOP Dispatched — ${order.orderNumber} Is On The Way`,
      email: `Hello ${order.customerName},\n\nYour CRAFIS MG SHOP order ${order.orderNumber} has been dispatched to ${order.shippingAddress}, ${order.shippingCity}.${order.trackingNote ? `\nRider/Courier Note: ${order.trackingNote}` : ''}\n\nReach us anytime on WhatsApp ${OWNER_WHATSAPP_DISPLAY}.`,
      sms: `CRAFIS MG SHOP: Order ${order.orderNumber} dispatched to ${order.shippingCity}!${order.trackingNote ? ` ${order.trackingNote}` : ''}`,
    },
    Delivered: {
      subject: `CRAFIS MG SHOP Delivered — Thank You (${order.orderNumber})`,
      email: `Hello ${order.customerName},\n\nYour order ${order.orderNumber} has been marked Delivered. We hope you love your pieces from CRAFIS MG SHOP!\n\nMessage us anytime on WhatsApp ${OWNER_WHATSAPP_DISPLAY}.`,
      sms: `CRAFIS MG SHOP: Order ${order.orderNumber} delivered. Thank you for shopping with us!`,
    },
    Cancelled: {
      subject: `CRAFIS MG SHOP Order Update — ${order.orderNumber} Cancelled`,
      email: `Hello ${order.customerName},\n\nYour order ${order.orderNumber} has been cancelled.${order.trackingNote ? ` Reason: ${order.trackingNote}` : ''}\n\nIf you need assistance, message us on WhatsApp ${OWNER_WHATSAPP_DISPLAY}.`,
      sms: `CRAFIS MG SHOP: Order ${order.orderNumber} was cancelled. Contact ${OWNER_WHATSAPP_DISPLAY} on WhatsApp for help.`,
    },
  };

  let emailSubject = fallbackTemplates[triggerStatus].subject;
  let emailBody = fallbackTemplates[triggerStatus].email;
  let smsBody = fallbackTemplates[triggerStatus].sms;

  const ai = getGeminiClient();
  if (ai && Date.now() >= aiCooldownUntilMs) {
    try {
      const response = await generateContentWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: `Write a concise, warm, luxury storefront customer email and SMS for CRAFIS MG SHOP.
Order: ${order.orderNumber}
Status: ${triggerStatus}
Customer: ${order.customerName}
Total: KES ${order.totalKes}
City: ${order.shippingCity}
Note: ${order.trackingNote || 'None'}
Owner WhatsApp: ${OWNER_WHATSAPP_DISPLAY}
Rules: Never mention AI Studio or any deposit percentage. If status is Awaiting Payment, politely tell the customer to message the owner on WhatsApp ${OWNER_WHATSAPP_DISPLAY} for payment instructions. Keep SMS under 155 characters.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              emailSubject: { type: Type.STRING },
              emailBody: { type: Type.STRING },
              smsBody: { type: Type.STRING },
            },
            required: ['emailSubject', 'emailBody', 'smsBody'],
          },
        },
      });
      const parsed = JSON.parse(response.text || '{}') as {
        emailSubject?: string;
        emailBody?: string;
        smsBody?: string;
      };
      if (parsed.emailSubject && parsed.emailBody && parsed.smsBody) {
        emailSubject = parsed.emailSubject;
        emailBody = parsed.emailBody;
        smsBody = parsed.smsBody.slice(0, 160);
      }
    } catch {
      // Deterministic template fallback already populated
    }
  }

  let deliveryMode: 'simulated' | 'live_smtp_twilio' = 'simulated';
  const channelsDispatched: string[] = [];

  if (order.customerEmail) channelsDispatched.push('email');
  if (order.customerPhone) channelsDispatched.push('sms');

  // Optional Twilio live SMS dispatch when configured
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom && order.customerPhone) {
    try {
      const body = new URLSearchParams({
        To: order.customerPhone,
        From: twilioFrom,
        Body: smsBody,
      });
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body,
        },
      );
      if (resp.ok) {
        deliveryMode = 'live_smtp_twilio';
      }
    } catch (err) {
      console.warn('[Twilio] Live SMS failed, logged locally:', err);
    }
  }

  const log: NotificationLog = {
    id: `ntf_${crypto.randomUUID().slice(0, 10)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    buyerId: order.buyerId,
    recipientEmail: order.customerEmail,
    recipientPhone: order.customerPhone,
    triggerStatus,
    emailSubject,
    emailBody,
    smsBody,
    channelsDispatched,
    deliveryMode,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(log);
  return log;
}

function recordActivity(
  type: ActivityEventType,
  actorId: string,
  actorName: string,
  summary: string,
  metadata: Record<string, string | number | boolean> = {},
): void {
  store.activityEvents.unshift({
    id: `evt_${crypto.randomUUID().slice(0, 8)}`,
    type,
    actorId,
    actorName,
    summary,
    metadata,
    createdAt: new Date().toISOString(),
  });
  if (store.activityEvents.length > 200) {
    store.activityEvents.length = 200;
  }
}

function recordAlert(
  severity: 'info' | 'warning' | 'urgent',
  title: string,
  detail: string,
  recommendedAction: string,
): void {
  store.ownerAlerts.unshift({
    id: `alt_${crypto.randomUUID().slice(0, 8)}`,
    severity,
    title,
    detail,
    recommendedAction,
    acknowledged: false,
    createdAt: new Date().toISOString(),
  });
  if (store.ownerAlerts.length > 60) {
    store.ownerAlerts.length = 60;
  }
}

// ==========================================
// Hourly Unique AI Merchandising Assistant
// ==========================================
let aiCurateInFlight: Promise<Product> | null = null;

async function curateUniqueAiProduct(preferredCategory?: DepartmentCategory): Promise<Product> {
  if (aiCurateInFlight) {
    return aiCurateInFlight;
  }
  aiCurateInFlight = (async () => {
    const ai = getGeminiClient();
    if (!ai) {
      const error = new Error('GEMINI_API_KEY is not configured on the server.');
      (error as Error & { statusCode?: number }).statusCode = 503;
      throw error;
    }

    const existingTitles = store.products.map((p) => p.title);
    const existingKeys = new Set(existingTitles.map((t) => normalizeTitleKey(t)));
    const existingSkus = new Set(store.products.map((p) => p.sku.toUpperCase()));

    const targetCategoryHint =
      preferredCategory && VALID_CATEGORIES.includes(preferredCategory)
        ? `Target category MUST be "${preferredCategory}".`
        : `Choose the best underrepresented department among: Men, Women, Kids, Cosmetics, Shoes.`;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const response = await generateContentWithRetry(ai, {
        model: 'gemini-4-hydrogen',
        contents: `You are the Chief Merchandising Curator for CRAFIS MG SHOP (Kenya contemporary apparel, footwear & botanical skincare house).
Invent ONE brand-new, commercially appealing product to add to our live storefront drop.
${targetCategoryHint}

CRITICAL NO-REPEAT RULE:
Do NOT repeat, paraphrase, or slightly rename any of these existing catalog titles:
${JSON.stringify(existingTitles)}

Constraints:
- Title must be distinct, evocative, 3–6 words.
- priceKes: realistic Kenyan Shilling retail price between 1800 and 14500 (rounded to nearest 100).
- stockQty: integer between 6 and 22.
- sizes: appropriate size list for the chosen category (e.g., ["S","M","L","XL"], ["39","40","41","42","43"], ["30ml","50ml"], or ["4-5Y","6-7Y","8-9Y"]).
- description: 1-2 crisp editorial sentences describing material, cut, or botanicals.
- featured: boolean.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING, enum: VALID_CATEGORIES },
              priceKes: { type: Type.INTEGER },
              stockQty: { type: Type.INTEGER },
              description: { type: Type.STRING },
              sizes: { type: Type.ARRAY, items: { type: Type.STRING } },
              featured: { type: Type.BOOLEAN },
            },
            required: ['title', 'category', 'priceKes', 'stockQty', 'description', 'sizes', 'featured'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}') as {
        title?: string;
        category?: DepartmentCategory;
        priceKes?: number;
        stockQty?: number;
        description?: string;
        sizes?: string[];
        featured?: boolean;
      };

      const candidateTitle = cleanString(parsed.title, 100);
      const candidateKey = normalizeTitleKey(candidateTitle);
      if (!candidateTitle || existingKeys.has(candidateKey)) {
        if (attempt === 3) {
          throw new Error('AI curator failed to produce a unique non-repeating item after retries.');
        }
        continue;
      }

      const category: DepartmentCategory =
        preferredCategory && VALID_CATEGORIES.includes(preferredCategory)
          ? preferredCategory
          : parsed.category && VALID_CATEGORIES.includes(parsed.category)
            ? parsed.category
            : 'Women';

      const catPrefix = category.slice(0, 3).toUpperCase();
      let skuNum = 1;
      while (existingSkus.has(`CRF-AI-${catPrefix}-${String(skuNum).padStart(2, '0')}`)) {
        skuNum += 1;
      }
      const sku = `CRF-AI-${catPrefix}-${String(skuNum).padStart(2, '0')}`;
      const priceKes = Math.max(500, Math.min(80000, Math.round((parsed.priceKes || 4500) / 100) * 100));
      const stockQty = Math.max(3, Math.min(50, Math.round(parsed.stockQty || 10)));
      const sizes =
        Array.isArray(parsed.sizes) && parsed.sizes.length > 0
          ? parsed.sizes.slice(0, 6).map((s) => cleanString(s, 16)).filter(Boolean)
          : category === 'Shoes'
            ? ['39', '40', '41', '42', '43']
            : category === 'Cosmetics'
              ? ['30ml', '50ml']
              : ['S', 'M', 'L', 'XL'];

      const now = new Date().toISOString();
      const newProduct: Product = {
        id: `crf-ai-${crypto.randomUUID().slice(0, 8)}`,
        title: candidateTitle,
        sku,
        category,
        priceKes,
        stockQty,
        description:
          cleanString(parsed.description, 420) ||
          'Limited editorial edition released for CRAFIS MG SHOP.',
        paymentGuidance: `Place order to lock your item, then message the owner on WhatsApp (${OWNER_WHATSAPP_DISPLAY}) for payment instructions.`,
        imageUrl: CATEGORY_IMAGE_MAP[category],
        sizes,
        featured: Boolean(parsed.featured),
        active: true,
        sourceTag: 'ai_hourly',
        createdAt: now,
        updatedAt: now,
      };

      store.products.unshift(newProduct);
      store.lastAiDropAt = now;
      recordActivity(
        'ai_catalog_drop',
        'ai-curator',
        'Hourly Merchandising AI',
        `Released new unique item "${newProduct.title}" (${newProduct.sku}) in ${newProduct.category} at KES ${newProduct.priceKes.toLocaleString()}.`,
        { productId: newProduct.id, sku: newProduct.sku, category: newProduct.category },
      );
      recordAlert(
        'info',
        `New AI Catalog Drop: ${newProduct.title}`,
        `Added ${newProduct.sku} (${newProduct.category}, KES ${newProduct.priceKes.toLocaleString()}, ${newProduct.stockQty} units) without repeating existing catalog items.`,
        'Review photo or upload a bespoke gallery shot in Inventory if desired.',
      );
      await saveStore();
      broadcastProductsUpdated();
      broadcastOwnerUpdated();
      return newProduct;
    }

    throw new Error('Failed to generate unique catalog item.');
  })();

  try {
    return await aiCurateInFlight;
  } finally {
    aiCurateInFlight = null;
  }
}

// Hourly background scheduler (checks every 60s, respects quota cooldown silently)
setInterval(() => {
  if (!store.aiAutoHourlyEnabled) return;
  if (!getGeminiClient()) return;
  if (Date.now() < aiCooldownUntilMs) return;
  const lastMs = store.lastAiDropAt ? Date.parse(store.lastAiDropAt) : 0;
  if (!lastMs || Date.now() - lastMs >= 60 * 60 * 1000) {
    curateUniqueAiProduct().catch((err) => {
      const parsed = parseGeminiError(err);
      if (parsed.isQuotaExceeded) {
        console.log(`[Hourly AI Drop] Paused for quota reset (${Math.ceil(parsed.retryAfterSec / 60)}m).`);
      } else {
        console.log('[Hourly AI Drop] Skipped cycle:', parsed.friendlyMessage);
      }
    });
  }
}, 60_000);

// ==========================================
// Express Server & Routes
// ==========================================
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    brand: 'CRAFIS MG SHOP',
    activeProducts: store.products.filter((p) => p.active).length,
    totalOrders: store.orders.length,
    aiConfigured: Boolean(getGeminiClient()),
  });
});

app.get('/api/store/share-info', (req: Request, res: Response) => {
  res.json(buildShareInfo(req));
});

app.get('/api/store/bootstrap', (req: Request, res: Response) => {
  const rawBuyerId = cleanString(req.query.buyerId, 80);
  const authorizedBuyerId = rawBuyerId && assertBuyerAccess(req, rawBuyerId) ? rawBuyerId : '';
  const activeProducts = store.products.filter((p) => p.active);
  const profile = authorizedBuyerId ? (store.profiles[authorizedBuyerId] ?? null) : null;
  const cart = authorizedBuyerId ? (store.carts[authorizedBuyerId] ?? []) : [];
  const orders = authorizedBuyerId
    ? store.orders
        .filter((o) => o.buyerId === authorizedBuyerId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    : [];
  const notifications = authorizedBuyerId
    ? store.notifications
        .filter((n) => n.buyerId === authorizedBuyerId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    : [];

  res.json({
    products: activeProducts,
    profile,
    cart,
    orders,
    notifications,
    aiAutoHourlyEnabled: store.aiAutoHourlyEnabled,
    lastAiDropAt: store.lastAiDropAt,
    shareInfo: buildShareInfo(req),
  });
});

app.post('/api/buyer/auth/google', async (req: Request, res: Response) => {
  const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
  const guestBuyerId = cleanString(req.body?.guestBuyerId, 80);
  if (!idToken) {
    res.status(400).json({ error: 'Google ID token is required.' });
    return;
  }
  if (!FIREBASE_WEB_API_KEY) {
    res.status(503).json({ error: 'Firebase authentication is not configured on the server.' });
    return;
  }

  try {
    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!verifyResp.ok) {
      res.status(401).json({ error: 'Invalid or expired Google sign-in token.' });
      return;
    }
    const verifyData = (await verifyResp.json()) as {
      users?: Array<{ localId?: string; email?: string; displayName?: string }>;
    };
    const userInfo = verifyData.users?.[0];
    if (!userInfo?.localId || !userInfo?.email) {
      res.status(401).json({ error: 'Google account email verification failed.' });
      return;
    }

    const gmailBuyerId = `gmail_${userInfo.localId}`;
    const existingProfile = store.profiles[gmailBuyerId];
    const guestProfile =
      guestBuyerId && guestBuyerId.startsWith('shp_') ? store.profiles[guestBuyerId] : undefined;

    const mergedProfile: BuyerProfile = {
      buyerId: gmailBuyerId,
      displayName:
        existingProfile?.displayName ||
        guestProfile?.displayName ||
        cleanString(userInfo.displayName, 100) ||
        userInfo.email.split('@')[0],
      email: cleanString(userInfo.email, 140),
      phone: existingProfile?.phone || guestProfile?.phone || '',
      address: existingProfile?.address || guestProfile?.address || '',
      city: existingProfile?.city || guestProfile?.city || 'Nairobi',
      preferredSize: existingProfile?.preferredSize || guestProfile?.preferredSize || '',
      updatedAt: new Date().toISOString(),
    };
    store.profiles[gmailBuyerId] = mergedProfile;

    // Merge guest bag items & orders into verified Gmail buyer account
    if (guestBuyerId && guestBuyerId.startsWith('shp_')) {
      const guestCart = store.carts[guestBuyerId] || [];
      if (guestCart.length > 0) {
        const currentCart = store.carts[gmailBuyerId] || [];
        for (const item of guestCart) {
          const existing = currentCart.find((c) => c.id === item.id);
          if (existing) {
            existing.qty += item.qty;
          } else {
            currentCart.push(item);
          }
        }
        store.carts[gmailBuyerId] = currentCart;
        store.carts[guestBuyerId] = [];
      }

      for (const order of store.orders) {
        if (order.buyerId === guestBuyerId) {
          order.buyerId = gmailBuyerId;
        }
      }
      for (const note of store.notifications) {
        if (note.buyerId === guestBuyerId) {
          note.buyerId = gmailBuyerId;
        }
      }
    }

    await saveStore();
    const buyerToken = mintBuyerToken(gmailBuyerId);
    const orders = store.orders
      .filter((o) => o.buyerId === gmailBuyerId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const notifications = store.notifications
      .filter((n) => n.buyerId === gmailBuyerId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    res.json({
      buyerId: gmailBuyerId,
      buyerToken,
      profile: mergedProfile,
      cart: store.carts[gmailBuyerId] ?? [],
      orders,
      notifications,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to complete Gmail sign-in.',
    });
  }
});

app.post('/api/buyer/link-email', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80);
  const email = cleanString(req.body?.email, 140).toLowerCase();
  const displayName = cleanString(req.body?.displayName, 100);
  const phone = cleanString(req.body?.phone, 40);

  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
    return;
  }

  const existing = store.profiles[buyerId];
  const profile: BuyerProfile = {
    buyerId,
    displayName: displayName || existing?.displayName || email.split('@')[0],
    email,
    phone: phone || existing?.phone || '',
    address: existing?.address || '',
    city: existing?.city || 'Nairobi',
    preferredSize: existing?.preferredSize || '',
    updatedAt: new Date().toISOString(),
  };

  store.profiles[buyerId] = profile;
  await saveStore();
  broadcastBuyerUpdated(buyerId);
  res.json({ profile });
});

app.put('/api/buyer/profile', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80);
  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }
  const profile: BuyerProfile = {
    buyerId,
    displayName: cleanString(req.body?.displayName, 100),
    email: cleanString(req.body?.email, 140),
    phone: cleanString(req.body?.phone, 40),
    address: cleanString(req.body?.address, 240),
    city: cleanString(req.body?.city, 80),
    preferredSize: cleanString(req.body?.preferredSize, 20),
    updatedAt: new Date().toISOString(),
  };
  store.profiles[buyerId] = profile;
  await saveStore();
  broadcastBuyerUpdated(buyerId);
  res.json({ profile });
});

app.post('/api/buyer/cart', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80);
  const productId = cleanString(req.body?.productId, 80);
  const selectedSize = cleanString(req.body?.selectedSize, 24) || 'Standard';
  const qty = Number(req.body?.qty ?? 1);
  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }
  if (!productId || !Number.isFinite(qty) || qty < 1) {
    res.status(400).json({ error: 'Valid buyerId, productId, and positive qty required.' });
    return;
  }

  const product = store.products.find((p) => p.id === productId && p.active);
  if (!product) {
    res.status(404).json({ error: 'Product not found or currently unavailable.' });
    return;
  }

  const currentCart = store.carts[buyerId] ?? [];
  const itemKey = `${product.id}__${selectedSize}`;
  const existingIndex = currentCart.findIndex((i) => i.id === itemKey);
  const clampedQty = Math.min(product.stockQty, Math.floor(qty));

  if (clampedQty <= 0) {
    res.status(409).json({ error: 'This item is currently out of stock.' });
    return;
  }

  if (existingIndex >= 0) {
    const nextQty = Math.min(product.stockQty, currentCart[existingIndex].qty + clampedQty);
    currentCart[existingIndex] = { ...currentCart[existingIndex], qty: nextQty };
  } else {
    currentCart.push({
      id: itemKey,
      productId: product.id,
      title: product.title,
      sku: product.sku,
      category: product.category,
      priceKes: product.priceKes,
      qty: clampedQty,
      selectedSize,
      imageUrl: product.imageUrl,
    });
  }

  store.carts[buyerId] = currentCart;
  recordActivity(
    'cart_add',
    buyerId,
    store.profiles[buyerId]?.displayName || 'Shopper',
    `Added ${clampedQty}× ${product.title} (${selectedSize}) to bag.`,
    { productId: product.id, qty: clampedQty },
  );
  await saveStore();
  broadcastBuyerUpdated(buyerId);
  broadcastOwnerUpdated();
  res.json({ cart: currentCart });
});

app.patch('/api/buyer/cart/:itemId', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80);
  const itemId = cleanString(req.params.itemId, 120);
  const qty = Number(req.body?.qty);
  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }
  if (!itemId || !Number.isFinite(qty)) {
    res.status(400).json({ error: 'buyerId, itemId, and qty are required.' });
    return;
  }
  const cart = store.carts[buyerId] ?? [];
  const idx = cart.findIndex((c) => c.id === itemId);
  if (idx < 0) {
    res.status(404).json({ error: 'Cart item not found.' });
    return;
  }
  if (qty <= 0) {
    cart.splice(idx, 1);
  } else {
    const product = store.products.find((p) => p.id === cart[idx].productId);
    const maxStock = product ? Math.max(1, product.stockQty) : 99;
    cart[idx] = { ...cart[idx], qty: Math.min(maxStock, Math.floor(qty)) };
  }
  store.carts[buyerId] = cart;
  await saveStore();
  broadcastBuyerUpdated(buyerId);
  res.json({ cart });
});

app.delete('/api/buyer/cart/:itemId', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.query.buyerId || req.body?.buyerId, 80);
  const itemId = cleanString(req.params.itemId, 120);
  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }
  if (!itemId) {
    res.status(400).json({ error: 'buyerId and itemId are required.' });
    return;
  }
  const cart = (store.carts[buyerId] ?? []).filter((c) => c.id !== itemId);
  store.carts[buyerId] = cart;
  await saveStore();
  broadcastBuyerUpdated(buyerId);
  res.json({ cart });
});

app.get('/api/orders/lookup', (req: Request, res: Response) => {
  const query = cleanString(req.query.query, 120).toLowerCase();
  const buyerId = cleanString(req.query.buyerId, 80);
  if (!query) {
    res.status(400).json({ error: 'Enter an order number (e.g. CRF-1001), email, or phone number.' });
    return;
  }

  const matched = store.orders
    .filter((o) => {
      if (o.orderNumber.toLowerCase() === query) return true;
      if (o.customerEmail && o.customerEmail.toLowerCase() === query) return true;
      const cleanOrderPhone = o.customerPhone.replace(/\s+/g, '').toLowerCase();
      const cleanQueryPhone = query.replace(/\s+/g, '');
      if (cleanOrderPhone && cleanQueryPhone.length >= 7 && cleanOrderPhone.endsWith(cleanQueryPhone.slice(-7))) {
        return true;
      }
      if (buyerId && o.buyerId === buyerId && o.orderNumber.toLowerCase().includes(query)) return true;
      return false;
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const orderIds = new Set(matched.map((o) => o.id));
  const matchedNotifications = store.notifications.filter((n) => orderIds.has(n.orderId));

  res.json({
    orders: matched,
    notifications: matchedNotifications,
  });
});

app.post('/api/orders', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80);
  const customerName = cleanString(req.body?.customerName, 100);
  const customerEmail = cleanString(req.body?.customerEmail, 140);
  const customerPhone = cleanString(req.body?.customerPhone, 40);
  const shippingAddress = cleanString(req.body?.shippingAddress, 240);
  const shippingCity = cleanString(req.body?.shippingCity, 80);
  const notes = cleanString(req.body?.notes, 320);

  if (!buyerId || !assertBuyerAccess(req, buyerId)) {
    res.status(401).json({ error: 'Valid buyer session required.' });
    return;
  }

  if (!customerName || !customerPhone || !shippingAddress || !shippingCity) {
    res.status(400).json({
      error: 'Please fill in your full name, WhatsApp/phone number, delivery address, and city.',
    });
    return;
  }

  const rawItems = Array.isArray(req.body?.items) ? (req.body.items as Array<Record<string, unknown>>) : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Your bag is empty.' });
    return;
  }

  const verifiedItems: OrderItemSnapshot[] = [];
  for (const rawItem of rawItems) {
    const productId = cleanString(rawItem.productId, 80);
    const qty = Math.floor(Number(rawItem.qty ?? 0));
    const selectedSize = cleanString(rawItem.selectedSize, 24) || 'Standard';
    const product = store.products.find((p) => p.id === productId && p.active);
    if (!product) {
      res.status(404).json({ error: 'An item in your bag is no longer available.' });
      return;
    }
    if (!Number.isFinite(qty) || qty < 1) {
      res.status(400).json({ error: `Invalid quantity for ${product.title}.` });
      return;
    }
    if (product.stockQty < qty) {
      res.status(409).json({
        error: `Only ${product.stockQty} unit(s) of "${product.title}" left in stock.`,
      });
      return;
    }
    verifiedItems.push({
      productId: product.id,
      title: product.title,
      sku: product.sku,
      category: product.category,
      priceKes: product.priceKes,
      qty,
      selectedSize,
      imageUrl: product.imageUrl,
    });
  }

  // Atomic stock decrement inside single-threaded store update
  for (const item of verifiedItems) {
    const prod = store.products.find((p) => p.id === item.productId);
    if (prod) {
      prod.stockQty = Math.max(0, prod.stockQty - item.qty);
      prod.updatedAt = new Date().toISOString();
      if (prod.stockQty <= 4) {
        recordActivity(
          'low_stock_alert',
          'system',
          'Inventory Monitor',
          `"${prod.title}" (${prod.sku}) dropped to ${prod.stockQty} units after order placement.`,
          { productId: prod.id, stockQty: prod.stockQty },
        );
        recordAlert(
          prod.stockQty === 0 ? 'urgent' : 'warning',
          `${prod.stockQty === 0 ? 'Sold Out' : 'Low Stock'}: ${prod.title}`,
          `${prod.sku} now has ${prod.stockQty} unit(s) remaining.`,
          'Restock via the Inventory tab in Owner Portal.',
        );
      }
    }
  }

  store.orderCounter += 1;
  const orderNumber = `CRF-${store.orderCounter}`;
  const totalKes = verifiedItems.reduce((sum, item) => sum + item.priceKes * item.qty, 0);
  const now = new Date().toISOString();

  const order: Order = {
    id: `ord_${crypto.randomUUID().slice(0, 10)}`,
    orderNumber,
    buyerId,
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    shippingCity,
    notes,
    items: verifiedItems,
    totalKes,
    amountPaidKes: 0,
    status: 'Awaiting Payment',
    paymentChannel: 'WhatsApp Owner Payment Guidance',
    whatsappContact: OWNER_WHATSAPP_DISPLAY,
    trackingNote: `Order placed. Message owner on WhatsApp (${OWNER_WHATSAPP_DISPLAY}) for payment instructions.`,
    statusHistory: [
      {
        status: 'Awaiting Payment',
        changedAt: now,
        changedBy: customerName,
        note: 'Order submitted; awaiting direct WhatsApp payment guidance from owner.',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  store.orders.unshift(order);
  store.carts[buyerId] = [];
  store.profiles[buyerId] = {
    buyerId,
    displayName: customerName,
    email: customerEmail,
    phone: customerPhone,
    address: shippingAddress,
    city: shippingCity,
    preferredSize: store.profiles[buyerId]?.preferredSize || verifiedItems[0]?.selectedSize || '',
    updatedAt: now,
  };

  recordActivity(
    'order_created',
    buyerId,
    customerName,
    `New order ${orderNumber} placed for KES ${totalKes.toLocaleString()} (${verifiedItems.length} line item(s)) — Awaiting WhatsApp payment.`,
    { orderId: order.id, orderNumber, totalKes },
  );

  const notification = await buildAndLogNotification(order, 'Awaiting Payment');
  await saveStore();
  broadcastProductsUpdated();
  broadcastBuyerUpdated(buyerId);
  broadcastOwnerUpdated();

  res.status(201).json({ order, notification });
});

app.post('/api/buyer/whatsapp-inquiry', async (req: Request, res: Response) => {
  const buyerId = cleanString(req.body?.buyerId, 80) || 'guest';
  const context = cleanString(req.body?.context, 200) || 'Storefront WhatsApp payment inquiry';
  const actorName = store.profiles[buyerId]?.displayName || 'Shopper';
  recordActivity('whatsapp_inquiry', buyerId, actorName, context, {
    channel: 'WhatsApp',
    contact: OWNER_WHATSAPP_DISPLAY,
  });
  await saveStore();
  broadcastOwnerUpdated();
  res.json({ ok: true });
});

// ==========================================
// Owner Authentication & Portal Endpoints
// ==========================================
app.post('/api/owner/verify', (req: Request, res: Response) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!verifyOwnerPasscode(passcode)) {
    res.status(401).json({ error: 'Incorrect Owner Passcode.' });
    return;
  }
  const { token, expiresAt } = mintOwnerToken();
  res.json({ token, expiresAt });
});

app.get('/api/owner/bootstrap', requireOwnerBearer, (req: Request, res: Response) => {
  res.json({
    orders: [...store.orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    products: store.products,
    notifications: [...store.notifications].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    ),
    activityEvents: [...store.activityEvents].slice(0, 80),
    ownerAlerts: [...store.ownerAlerts].slice(0, 40),
    aiAutoHourlyEnabled: store.aiAutoHourlyEnabled,
    lastAiDropAt: store.lastAiDropAt,
    shareInfo: buildShareInfo(req),
  });
});

app.post('/api/owner/orders/transition-status', requireOwnerBearer, async (req: Request, res: Response) => {
  const orderId = cleanString(req.body?.orderId, 80);
  const newStatus = cleanString(req.body?.newStatus, 40) as OrderStatus;
  const note = cleanString(req.body?.note, 300);

  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const allowed = VALID_TRANSITIONS[order.status] || [];
  if (!allowed.includes(newStatus)) {
    res.status(400).json({
      error: `Cannot transition order ${order.orderNumber} from "${order.status}" to "${newStatus}".`,
    });
    return;
  }

  const now = new Date().toISOString();
  order.status = newStatus;
  if (newStatus !== 'Cancelled' && newStatus !== 'Awaiting Payment') {
    order.amountPaidKes = order.totalKes;
  }
  if (note) {
    order.trackingNote = note;
  }
  order.updatedAt = now;
  order.statusHistory.push({
    status: newStatus,
    changedAt: now,
    changedBy: 'Owner',
    note: note || `Status updated to ${newStatus}.`,
  });

  recordActivity(
    'order_status_change',
    'owner',
    'Store Owner',
    `Order ${order.orderNumber} updated to "${newStatus}".${note ? ` Note: ${note}` : ''}`,
    { orderId: order.id, orderNumber: order.orderNumber, newStatus },
  );

  const notification = await buildAndLogNotification(order, newStatus);
  await saveStore();
  broadcastBuyerUpdated(order.buyerId);
  broadcastOwnerUpdated();

  res.json({ order, notification });
});

app.post('/api/owner/media/upload', requireOwnerBearer, async (req: Request, res: Response) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Upload a valid JPEG, PNG, or WebP image file.' });
    return;
  }

  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length < 16 || buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image size must be under 5 MB.' });
    return;
  }

  // Magic byte verification
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    ((mime === 'image/jpeg' || mime === 'image/jpg') && !isJpeg) ||
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    res.status(400).json({ error: 'Uploaded file signature does not match declared image type.' });
    return;
  }

  const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
  const fileName = `crafis_${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const destPath = path.join(UPLOADS_DIR, fileName);
  await fs.promises.writeFile(destPath, buffer);

  res.status(201).json({
    url: `/api/media/${fileName}`,
    fileName,
    sizeBytes: buffer.length,
    mimeType: mime,
  });
});

app.get('/api/media/:fileName', (req: Request, res: Response) => {
  const fileName = req.params.fileName;
  if (!/^[a-zA-Z0-9._-]{1,120}$/.test(fileName)) {
    res.status(400).json({ error: 'Invalid media filename.' });
    return;
  }
  const resolvedBase = path.resolve(UPLOADS_DIR) + path.sep;
  const resolvedTarget = path.resolve(UPLOADS_DIR, fileName);
  if (!resolvedTarget.startsWith(resolvedBase)) {
    res.status(403).json({ error: 'Forbidden path.' });
    return;
  }
  if (!fs.existsSync(resolvedTarget)) {
    res.status(404).json({ error: 'Media file not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolvedTarget);
});

app.post('/api/owner/products', requireOwnerBearer, async (req: Request, res: Response) => {
  const title = cleanString(req.body?.title, 100);
  const category = cleanString(req.body?.category, 30) as DepartmentCategory;
  const priceKes = Number(req.body?.priceKes);
  const stockQty = Number(req.body?.stockQty);
  const description = cleanString(req.body?.description, 500);
  const imageUrl = cleanString(req.body?.imageUrl, 300);
  const featured = Boolean(req.body?.featured);
  const rawSizes = Array.isArray(req.body?.sizes)
    ? (req.body.sizes as unknown[]).map((s) => cleanString(s, 16)).filter(Boolean)
    : [];

  if (!title || !VALID_CATEGORIES.includes(category) || !Number.isFinite(priceKes) || priceKes <= 0) {
    res.status(400).json({ error: 'Title, valid department category, and positive priceKes are required.' });
    return;
  }

  const normalized = normalizeTitleKey(title);
  if (store.products.some((p) => normalizeTitleKey(p.title) === normalized)) {
    res.status(409).json({ error: `An item named "${title}" already exists in your catalog.` });
    return;
  }

  const skuInput = cleanString(req.body?.sku, 40).toUpperCase();
  const sku =
    skuInput ||
    `CRF-OWN-${category.slice(0, 3).toUpperCase()}-${String(store.products.length + 1).padStart(2, '0')}`;

  const now = new Date().toISOString();
  const product: Product = {
    id: `crf-own-${crypto.randomUUID().slice(0, 8)}`,
    title,
    sku,
    category,
    priceKes: Math.round(priceKes),
    stockQty: Number.isFinite(stockQty) && stockQty >= 0 ? Math.floor(stockQty) : 10,
    description: description || 'Curated piece uploaded directly by CRAFIS MG SHOP.',
    paymentGuidance: `Place order to reserve your item, then message the owner on WhatsApp (${OWNER_WHATSAPP_DISPLAY}) for payment instructions.`,
    imageUrl:
      imageUrl && (imageUrl.startsWith('/api/media/') || imageUrl.startsWith('/src/assets/images/'))
        ? imageUrl
        : CATEGORY_IMAGE_MAP[category],
    sizes: rawSizes.length > 0 ? rawSizes : ['S', 'M', 'L', 'XL'],
    featured,
    active: true,
    sourceTag: 'owner_gallery',
    createdAt: now,
    updatedAt: now,
  };

  store.products.unshift(product);
  recordActivity(
    'inventory_update',
    'owner',
    'Store Owner',
    `Added new gallery item "${product.title}" (${product.sku}) in ${product.category} at KES ${product.priceKes.toLocaleString()}.`,
    { productId: product.id, sku: product.sku },
  );
  await saveStore();
  broadcastProductsUpdated();
  broadcastOwnerUpdated();
  res.status(201).json({ product });
});

app.patch('/api/owner/products/:id', requireOwnerBearer, async (req: Request, res: Response) => {
  const id = cleanString(req.params.id, 80);
  const product = store.products.find((p) => p.id === id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  if (typeof req.body?.stockQty === 'number' && req.body.stockQty >= 0) {
    product.stockQty = Math.floor(req.body.stockQty);
  }
  if (typeof req.body?.priceKes === 'number' && req.body.priceKes > 0) {
    product.priceKes = Math.round(req.body.priceKes);
  }
  if (typeof req.body?.active === 'boolean') {
    product.active = req.body.active;
  }
  if (typeof req.body?.featured === 'boolean') {
    product.featured = req.body.featured;
  }
  if (typeof req.body?.imageUrl === 'string') {
    const img = req.body.imageUrl.trim();
    if (img.startsWith('/api/media/') || img.startsWith('/src/assets/images/')) {
      product.imageUrl = img;
    }
  }
  if (typeof req.body?.title === 'string' && req.body.title.trim()) {
    product.title = cleanString(req.body.title, 100);
  }
  product.updatedAt = new Date().toISOString();

  recordActivity(
    'inventory_update',
    'owner',
    'Store Owner',
    `Updated "${product.title}" (${product.sku}): Stock ${product.stockQty}, KES ${product.priceKes.toLocaleString()}.`,
    { productId: product.id, stockQty: product.stockQty },
  );
  await saveStore();
  broadcastProductsUpdated();
  broadcastOwnerUpdated();
  res.json({ product });
});

app.post('/api/owner/ai-hourly-toggle', requireOwnerBearer, async (req: Request, res: Response) => {
  store.aiAutoHourlyEnabled = Boolean(req.body?.enabled);
  await saveStore();
  broadcastProductsUpdated();
  broadcastOwnerUpdated();
  res.json({ aiAutoHourlyEnabled: store.aiAutoHourlyEnabled });
});

app.patch('/api/owner/alerts/:id', requireOwnerBearer, async (req: Request, res: Response) => {
  const alert = store.ownerAlerts.find((a) => a.id === req.params.id);
  if (!alert) {
    res.status(404).json({ error: 'Alert not found.' });
    return;
  }
  alert.acknowledged = Boolean(req.body?.acknowledged ?? true);
  await saveStore();
  broadcastOwnerUpdated();
  res.json({ alert });
});

// ==========================================
// AI Operations & Hourly Curator Endpoints
// ==========================================
app.post('/api/ai/agent/curate-product', requireOwnerBearer, async (req: Request, res: Response) => {
  try {
    const catRaw = cleanString(req.body?.preferredCategory, 30) as DepartmentCategory;
    const preferredCategory = VALID_CATEGORIES.includes(catRaw) ? catRaw : undefined;
    const product = await curateUniqueAiProduct(preferredCategory);
    res.status(201).json({ product, lastAiDropAt: store.lastAiDropAt });
  } catch (err: unknown) {
    const explicitCode = (err as { statusCode?: number })?.statusCode;
    const parsed = parseGeminiError(err);
    const code = explicitCode || parsed.statusCode;
    res.status(code).json({ error: parsed.friendlyMessage });
  }
});

app.post('/api/ai/agent/analyze', requireOwnerBearer, async (_req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  try {
    const activeOrders = store.orders.filter((o) => o.status !== 'Cancelled');
    const revenueSnapshotKes = activeOrders.reduce((s, o) => s + o.totalKes, 0);
    const pendingOrdersCount = store.orders.filter((o) => o.status === 'Awaiting Payment').length;
    const lowStock = store.products.filter((p) => p.active && p.stockQty <= 5);

    const response = await generateContentWithRetry(ai, {
      model: 'gemini-4-hydrogen',
      contents: `Analyze CRAFIS MG SHOP live operations:
- Total non-cancelled order value: KES ${revenueSnapshotKes}
- Pending WhatsApp payment orders: ${pendingOrdersCount}
- Total orders: ${store.orders.length}
- Active catalog SKUs: ${store.products.filter((p) => p.active).length}
- Low stock items (<=5): ${JSON.stringify(lowStock.map((p) => ({ title: p.title, sku: p.sku, stock: p.stockQty })))}
- Recent events: ${JSON.stringify(store.activityEvents.slice(0, 12).map((e) => e.summary))}

Return an actionable store owner briefing.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            summary: { type: Type.STRING },
            urgentActions: { type: Type.ARRAY, items: { type: Type.STRING } },
            restockRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['headline', 'summary', 'urgentActions', 'restockRecommendations'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      headline?: string;
      summary?: string;
      urgentActions?: string[];
      restockRecommendations?: string[];
    };

    const report: AgentAnalysisReport = {
      headline: parsed.headline || 'Store Operations Briefing',
      summary: parsed.summary || 'Operations snapshot generated.',
      urgentActions: Array.isArray(parsed.urgentActions) ? parsed.urgentActions : [],
      restockRecommendations: Array.isArray(parsed.restockRecommendations)
        ? parsed.restockRecommendations
        : [],
      revenueSnapshotKes,
      pendingOrdersCount,
      generatedAt: new Date().toISOString(),
    };

    res.json({ report });
  } catch (err) {
    const explicitCode = (err as { statusCode?: number })?.statusCode;
    const parsed = parseGeminiError(err);
    res.status(explicitCode || parsed.statusCode).json({ error: parsed.friendlyMessage });
  }
});

app.post('/api/ai/agent/ask', requireOwnerBearer, async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }
  const question = cleanString(req.body?.question, 500);
  if (!question) {
    res.status(400).json({ error: 'Please provide a question for the AI agent.' });
    return;
  }

  try {
    const context = {
      brand: 'CRAFIS MG SHOP',
      whatsapp: OWNER_WHATSAPP_DISPLAY,
      totalProducts: store.products.length,
      lowStock: store.products
        .filter((p) => p.stockQty <= 5)
        .map((p) => `${p.title} (${p.sku}: ${p.stockQty} left)`),
      recentOrders: store.orders.slice(0, 10).map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        totalKes: o.totalKes,
        city: o.shippingCity,
      })),
      recentEvents: store.activityEvents.slice(0, 15).map((e) => e.summary),
    };

    const response = await generateContentWithRetry(ai, {
      model: 'gemini-4-hydrogen',
      contents: `You are the CRAFIS MG SHOP Operations Assistant. Answer the owner's question concisely using the live store snapshot below.
Snapshot: ${JSON.stringify(context)}
Owner Question: ${question}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    res.json({ answer: response.text || 'No insights generated.' });
  } catch (err) {
    const explicitCode = (err as { statusCode?: number })?.statusCode;
    const parsed = parseGeminiError(err);
    res.status(explicitCode || parsed.statusCode).json({ error: parsed.friendlyMessage });
  }
});

// ==========================================
// HTTP + WebSocket + Vite/Static Entrypoint
// ==========================================
async function startServer() {
  if (isProduction) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(DIST_INDEX);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const reqUrl = new URL(req.url || '/ws', `http://localhost:${PORT}`);
    const rawBuyerId = cleanString(reqUrl.searchParams.get('buyerId'), 80) || null;
    const initialBuyerId =
      rawBuyerId && !rawBuyerId.startsWith('gmail_') ? rawBuyerId : null;
    const meta: ClientSocketMeta = { ws, buyerId: initialBuyerId, isOwner: false };
    clients.add(meta);

    sendWs(ws, {
      type: 'ws:connected',
      buyerId: initialBuyerId,
      activeProductsCount: store.products.filter((p) => p.active).length,
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          buyerId?: string;
          buyerToken?: string;
          token?: string;
        };
        if (msg.type === 'buyer:identify' && typeof msg.buyerId === 'string') {
          const requestedId = cleanString(msg.buyerId, 80);
          if (requestedId && (!requestedId.startsWith('gmail_') || verifyBuyerToken(msg.buyerToken, requestedId))) {
            meta.buyerId = requestedId;
          }
        } else if (msg.type === 'owner:auth' && verifyOwnerToken(msg.token)) {
          meta.isOwner = true;
          sendWs(ws, { type: 'owner:authed' });
        } else if (msg.type === 'owner:logout') {
          meta.isOwner = false;
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      clients.delete(meta);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[CRAFIS MG SHOP] Server running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[CRAFIS MG SHOP] Fatal startup error:', err);
  process.exit(1);
});
