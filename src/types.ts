export type DepartmentCategory = 'Men' | 'Women' | 'Kids' | 'Cosmetics' | 'Shoes';

export type OrderStatus =
  | 'Awaiting Payment'
  | 'Payment Confirmed'
  | 'Preparing'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export interface Product {
  id: string;
  title: string;
  sku: string;
  category: DepartmentCategory;
  priceKes: number;
  stockQty: number;
  description: string;
  paymentGuidance: string;
  imageUrl: string;
  sizes: string[];
  featured: boolean;
  active: boolean;
  sourceTag?: 'curated' | 'owner_gallery' | 'ai_hourly';
  createdAt: string;
  updatedAt: string;
}

export interface BuyerProfile {
  buyerId: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  preferredSize: string;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  title: string;
  sku: string;
  category: DepartmentCategory;
  priceKes: number;
  qty: number;
  selectedSize: string;
  imageUrl: string;
}

export interface OrderItemSnapshot {
  productId: string;
  title: string;
  sku: string;
  category: DepartmentCategory;
  priceKes: number;
  qty: number;
  selectedSize: string;
  imageUrl: string;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  changedBy: string;
  note: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  notes: string;
  items: OrderItemSnapshot[];
  totalKes: number;
  amountPaidKes: number;
  status: OrderStatus;
  paymentChannel: string;
  whatsappContact: string;
  trackingNote: string;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLog {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerId: string;
  recipientEmail: string;
  recipientPhone: string;
  triggerStatus: OrderStatus;
  emailSubject: string;
  emailBody: string;
  smsBody: string;
  channelsDispatched: string[];
  deliveryMode: 'simulated' | 'live_smtp_twilio';
  createdAt: string;
}

export type ActivityEventType =
  | 'order_created'
  | 'order_status_change'
  | 'whatsapp_inquiry'
  | 'cart_add'
  | 'inventory_update'
  | 'ai_catalog_drop'
  | 'low_stock_alert';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  actorId: string;
  actorName: string;
  summary: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface OwnerAlert {
  id: string;
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  detail: string;
  recommendedAction: string;
  acknowledged: boolean;
  createdAt: string;
}

export interface AgentAnalysisReport {
  headline: string;
  summary: string;
  urgentActions: string[];
  restockRecommendations: string[];
  revenueSnapshotKes: number;
  pendingOrdersCount: number;
  generatedAt: string;
}

export interface ShareInfo {
  buyerStoreUrl: string;
  whatsappNumber: string;
  whatsappUrl: string;
  categoryLinks: Record<DepartmentCategory, string>;
}

export interface StoreBootstrapPayload {
  products: Product[];
  profile: BuyerProfile | null;
  cart: CartItem[];
  orders: Order[];
  notifications: NotificationLog[];
  aiAutoHourlyEnabled: boolean;
  lastAiDropAt: string | null;
  shareInfo: ShareInfo;
}

export interface OwnerBootstrapPayload {
  orders: Order[];
  products: Product[];
  notifications: NotificationLog[];
  activityEvents: ActivityEvent[];
  ownerAlerts: OwnerAlert[];
  aiAutoHourlyEnabled: boolean;
  lastAiDropAt: string | null;
  shareInfo: ShareInfo;
}
