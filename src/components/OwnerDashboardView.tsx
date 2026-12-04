import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Lock,
  Unlock,
  Copy,
  Check,
  MessageCircle,
  Plus,
  ImagePlus,
  Sparkles,
  RefreshCw,
  Send,
  Mail,
  Trash2,
  AlertTriangle,
  Share2,
  Clock,
  Activity,
  FileSpreadsheet,
  ExternalLink,
  Users,
  UserPlus,
  Search,
  Phone,
} from 'lucide-react';
import { CATEGORY_BANNER_IMAGES, OWNER_WHATSAPP_WA_ME } from '../data/seedCatalog';
import {
  connectOwnerGmail,
  createCrafisLedgerSpreadsheet,
  createOwnerContact,
  deleteOwnerContact,
  disconnectOwnerGmail,
  fetchGmailInbox,
  fetchOwnerContacts,
  fetchSpreadsheetTabs,
  getGmailAccessToken,
  initGmailAuth,
  listOwnerSpreadsheets,
  readSheetPreview,
  searchOwnerContacts,
  sendGmailMessage,
  trashGmailMessage,
  writeValuesToSheet,
  type GmailMessageSummary,
  type GoogleContactSummary,
  type SpreadsheetFileSummary,
  type SpreadsheetSheetInfo,
} from '../lib/gmailClient';
import {
  acknowledgeOwnerAlert,
  askAiStoreAgent,
  createOwnerProduct,
  fetchOwnerBootstrap,
  formatKes,
  runAiStoreScan,
  toggleHourlyAiDrops,
  transitionOrderStatus,
  triggerAiUniqueProductDrop,
  updateOwnerProduct,
  uploadOwnerGalleryImage,
  verifyOwnerPasscode,
} from '../services/storeClient';
import type {
  ActivityEvent,
  AgentAnalysisReport,
  DepartmentCategory,
  NotificationLog,
  Order,
  OrderStatus,
  OwnerAlert,
  Product,
  ShareInfo,
} from '../types';

type OwnerTab = 'orders' | 'inventory' | 'ai_agent' | 'gmail' | 'sheets' | 'contacts' | 'notifications';

interface OwnerDashboardViewProps {
  ownerToken: string | null;
  onAuthenticated: (token: string) => void;
  onLogout: () => void;
  liveOwnerSnapshot: {
    orders: Order[];
    products: Product[];
    notifications: NotificationLog[];
    activityEvents: ActivityEvent[];
    ownerAlerts: OwnerAlert[];
    aiAutoHourlyEnabled: boolean;
    lastAiDropAt: string | null;
  } | null;
  shareInfo: ShareInfo | null;
}

const NEXT_STATUS_OPTIONS: Record<OrderStatus, OrderStatus[]> = {
  'Awaiting Payment': ['Payment Confirmed', 'Preparing', 'Cancelled'],
  'Payment Confirmed': ['Preparing', 'Dispatched', 'Cancelled'],
  Preparing: ['Dispatched', 'Delivered', 'Cancelled'],
  Dispatched: ['Delivered', 'Cancelled'],
  Delivered: [],
  Cancelled: [],
};

type PendingGmailConfirmation =
  | {
      kind: 'send';
      to: string;
      subject: string;
      body: string;
      orderNumber?: string;
    }
  | {
      kind: 'trash';
      messageId: string;
      subject: string;
      from: string;
    };

type PendingSheetsConfirmation =
  | {
      kind: 'create_ledger';
      title: string;
    }
  | {
      kind: 'sync_rows';
      spreadsheetId: string;
      spreadsheetName: string;
      sheetTitle: string;
      dataset: 'orders' | 'catalog';
      rowCount: number;
    };

type PendingContactsConfirmation =
  | {
      kind: 'create';
      givenName: string;
      familyName: string;
      email: string;
      phone: string;
      address: string;
      note: string;
    }
  | {
      kind: 'delete';
      resourceName: string;
      name: string;
      emailOrPhone: string;
    };

export function OwnerDashboardView({
  ownerToken,
  onAuthenticated,
  onLogout,
  liveOwnerSnapshot,
  shareInfo,
}: OwnerDashboardViewProps) {
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const [activeTab, setActiveTab] = useState<OwnerTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [ownerAlerts, setOwnerAlerts] = useState<OwnerAlert[]>([]);
  const [aiAutoHourlyEnabled, setAiAutoHourlyEnabled] = useState(true);
  const [lastAiDropAt, setLastAiDropAt] = useState<string | null>(null);
  const [resolvedShareInfo, setResolvedShareInfo] = useState<ShareInfo | null>(shareInfo);
  const [loadingOwner, setLoadingOwner] = useState(false);

  // Share link copy state
  const [shareCategoryFilter, setShareCategoryFilter] = useState<'All' | DepartmentCategory>('All');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Order transition notes
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Inventory add-from-gallery form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<DepartmentCategory>('Women');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('12');
  const [newSizes, setNewSizes] = useState('S, M, L, XL');
  const [newDescription, setNewDescription] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [inventoryNotice, setInventoryNotice] = useState('');
  const rowFileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // AI Merchandising & Agent state
  const [aiPreferredCategory, setAiPreferredCategory] = useState<'' | DepartmentCategory>('');
  const [droppingAiItem, setDroppingAiItem] = useState(false);
  const [aiDropError, setAiDropError] = useState('');
  const [aiScanReport, setAiScanReport] = useState<AgentAnalysisReport | null>(null);
  const [scanningStore, setScanningStore] = useState(false);
  const [agentQuestion, setAgentQuestion] = useState('');
  const [agentAnswer, setAgentAnswer] = useState('');
  const [askingAgent, setAskingAgent] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState('Ready');

  // Owner Gmail Integration state (in-memory access token managed in gmailClient)
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingGmail, setLoadingGmail] = useState(false);
  const [gmailError, setGmailError] = useState('');
  const [gmailSuccess, setGmailSuccess] = useState('');
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [pendingGmailConfirm, setPendingGmailConfirm] =
    useState<PendingGmailConfirmation | null>(null);
  const [executingGmailAction, setExecutingGmailAction] = useState(false);

  // Owner Google Sheets Integration state
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetFileSummary[]>([]);
  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState('');
  const [selectedSpreadsheetName, setSelectedSpreadsheetName] = useState('');
  const [sheetTabs, setSheetTabs] = useState<SpreadsheetSheetInfo[]>([]);
  const [selectedSheetTitle, setSelectedSheetTitle] = useState('');
  const [sheetPreviewRows, setSheetPreviewRows] = useState<string[][]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [sheetsError, setSheetsError] = useState('');
  const [sheetsSuccess, setSheetsSuccess] = useState('');
  const [newLedgerTitle, setNewLedgerTitle] = useState('CRAFIS MG SHOP Live Ledger');
  const [pendingSheetsConfirm, setPendingSheetsConfirm] =
    useState<PendingSheetsConfirmation | null>(null);
  const [executingSheetsAction, setExecutingSheetsAction] = useState(false);

  // Owner Google Contacts Integration state
  const [contactsList, setContactsList] = useState<GoogleContactSummary[]>([]);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState('');
  const [contactsSuccess, setContactsSuccess] = useState('');
  const [contactGivenName, setContactGivenName] = useState('');
  const [contactFamilyName, setContactFamilyName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [pendingContactsConfirm, setPendingContactsConfirm] =
    useState<PendingContactsConfirmation | null>(null);
  const [executingContactsAction, setExecutingContactsAction] = useState(false);

  // Keep synced with WebSocket snapshots
  useEffect(() => {
    if (liveOwnerSnapshot) {
      setOrders(liveOwnerSnapshot.orders);
      setProducts(liveOwnerSnapshot.products);
      setNotifications(liveOwnerSnapshot.notifications);
      setActivityEvents(liveOwnerSnapshot.activityEvents);
      setOwnerAlerts(liveOwnerSnapshot.ownerAlerts);
      setAiAutoHourlyEnabled(liveOwnerSnapshot.aiAutoHourlyEnabled);
      setLastAiDropAt(liveOwnerSnapshot.lastAiDropAt);
    }
  }, [liveOwnerSnapshot]);

  useEffect(() => {
    if (shareInfo) setResolvedShareInfo(shareInfo);
  }, [shareInfo]);

  useEffect(() => {
    if (!ownerToken) return;
    setLoadingOwner(true);
    fetchOwnerBootstrap(ownerToken)
      .then((data) => {
        setOrders(data.orders);
        setProducts(data.products);
        setNotifications(data.notifications);
        setActivityEvents(data.activityEvents);
        setOwnerAlerts(data.ownerAlerts);
        setAiAutoHourlyEnabled(data.aiAutoHourlyEnabled);
        setLastAiDropAt(data.lastAiDropAt);
        setResolvedShareInfo(data.shareInfo);
      })
      .catch((err) => {
        if (/401|Owner authentication/i.test(String(err))) {
          onLogout();
        }
      })
      .finally(() => setLoadingOwner(false));
  }, [ownerToken]);

  // Countdown ticker for hourly AI drop
  useEffect(() => {
    const updateTicker = () => {
      if (!aiAutoHourlyEnabled) {
        setCountdownLabel('Paused');
        return;
      }
      if (!lastAiDropAt) {
        setCountdownLabel('Next check < 1m');
        return;
      }
      const nextMs = Date.parse(lastAiDropAt) + 3600_000;
      const diff = nextMs - Date.now();
      if (diff <= 0) {
        setCountdownLabel('Due now');
        return;
      }
      const mins = Math.floor(diff / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      setCountdownLabel(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    updateTicker();
    const timer = window.setInterval(updateTicker, 1000);
    return () => window.clearInterval(timer);
  }, [aiAutoHourlyEnabled, lastAiDropAt]);

  // Initialize Gmail auth state listener
  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        setGmailUser(user);
        setGmailConnected(true);
      },
      () => {
        setGmailUser(null);
        setGmailConnected(Boolean(getGmailAccessToken()));
      },
    );
    return () => unsub();
  }, []);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setVerifying(true);
    try {
      const res = await verifyOwnerPasscode(passcode);
      setPasscode('');
      onAuthenticated(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid Owner Passcode.');
    } finally {
      setVerifying(false);
    }
  };

  if (!ownerToken) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <form
          onSubmit={handlePasscodeSubmit}
          className="bg-white border border-[#E4E1DA] p-8 space-y-5"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#8C5A3C]">
              <Lock className="w-3.5 h-3.5" />
              <span>CRAFIS MG SHOP</span>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#141413]">
              Owner Operations Portal
            </h1>
            <p className="text-sm text-[#57544E]">
              Enter your Owner Passcode to manage orders, inventory gallery uploads, hourly AI drops,
              and your store Gmail inbox. Buyers never see this lock screen.
            </p>
          </div>

          {authError && (
            <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {authError}
            </p>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
              Owner Passcode
            </label>
            <input
              type="password"
              required
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter passcode"
              className="w-full px-3.5 py-2.5 border border-[#E4E1DA] text-sm font-mono focus:outline-none focus:border-[#141413]"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full py-3.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium hover:bg-[#2A2927] disabled:opacity-50"
          >
            {verifying ? 'Verifying...' : 'Unlock Owner Portal'}
          </button>
        </form>
      </div>
    );
  }

  const shareTargetUrl = resolvedShareInfo
    ? shareCategoryFilter === 'All'
      ? resolvedShareInfo.buyerStoreUrl
      : resolvedShareInfo.categoryLinks[shareCategoryFilter]
    : window.location.origin;

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareTargetUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleTransitionStatus = async (order: Order, newStatus: OrderStatus) => {
    setBusyOrderId(order.id);
    try {
      const note = statusNotes[order.id] || '';
      const res = await transitionOrderStatus(ownerToken, order.id, newStatus, note);
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      setNotifications((prev) => [res.notification, ...prev]);
      setStatusNotes((prev) => ({ ...prev, [order.id]: '' }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleGalleryUploadForNew = async (file: File) => {
    setUploadingPhoto(true);
    setInventoryNotice('');
    try {
      const uploaded = await uploadOwnerGalleryImage(ownerToken, file);
      setNewImageUrl(uploaded.url);
      setInventoryNotice('Photo uploaded cleanly from your files.');
    } catch (err) {
      setInventoryNotice(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGalleryUploadForExisting = async (productId: string, file: File) => {
    setInventoryNotice('');
    try {
      const uploaded = await uploadOwnerGalleryImage(ownerToken, file);
      const updated = await updateOwnerProduct(ownerToken, productId, { imageUrl: uploaded.url });
      setProducts((prev) => prev.map((p) => (p.id === updated.product.id ? updated.product : p)));
      setInventoryNotice(`Updated photo for "${updated.product.title}".`);
    } catch (err) {
      setInventoryNotice(err instanceof Error ? err.message : 'Unable to update photo.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingProduct(true);
    setInventoryNotice('');
    try {
      const parsedPrice = Number(newPrice);
      const parsedStock = Number(newStock);
      const sizeList = newSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await createOwnerProduct(ownerToken, {
        title: newTitle,
        category: newCategory,
        priceKes: parsedPrice,
        stockQty: parsedStock,
        description: newDescription,
        imageUrl: newImageUrl || CATEGORY_BANNER_IMAGES[newCategory],
        sizes: sizeList.length > 0 ? sizeList : ['S', 'M', 'L'],
        featured: true,
      });

      setProducts((prev) => [res.product, ...prev]);
      setNewTitle('');
      setNewPrice('');
      setNewStock('12');
      setNewDescription('');
      setNewImageUrl('');
      setShowAddForm(false);
      setInventoryNotice(`Published "${res.product.title}" live to the storefront.`);
    } catch (err) {
      setInventoryNotice(err instanceof Error ? err.message : 'Could not create item.');
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleStepStock = async (product: Product, delta: number) => {
    const nextQty = Math.max(0, product.stockQty + delta);
    const res = await updateOwnerProduct(ownerToken, product.id, { stockQty: nextQty });
    setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
  };

  const handleDropAiItemNow = async () => {
    setDroppingAiItem(true);
    setAiDropError('');
    try {
      const res = await triggerAiUniqueProductDrop(
        ownerToken,
        aiPreferredCategory || undefined,
      );
      setProducts((prev) => [res.product, ...prev.filter((p) => p.id !== res.product.id)]);
      setLastAiDropAt(res.lastAiDropAt);
    } catch (err) {
      setAiDropError(err instanceof Error ? err.message : 'Failed to curate unique AI item.');
    } finally {
      setDroppingAiItem(false);
    }
  };

  const handleRunScan = async () => {
    setScanningStore(true);
    setAiDropError('');
    try {
      const res = await runAiStoreScan(ownerToken);
      setAiScanReport(res.report);
    } catch (err) {
      setAiDropError(err instanceof Error ? err.message : 'AI store scan unavailable.');
    } finally {
      setScanningStore(false);
    }
  };

  const handleAskAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentQuestion.trim()) return;
    setAskingAgent(true);
    setAiDropError('');
    try {
      const res = await askAiStoreAgent(ownerToken, agentQuestion.trim());
      setAgentAnswer(res.answer);
    } catch (err) {
      setAiDropError(err instanceof Error ? err.message : 'Unable to ask AI agent.');
    } finally {
      setAskingAgent(false);
    }
  };

  const handleConnectGmail = async () => {
    setGmailError('');
    setGmailSuccess('');
    try {
      const { user } = await connectOwnerGmail();
      setGmailUser(user);
      setGmailConnected(true);
      setLoadingGmail(true);
      const msgs = await fetchGmailInbox(12);
      setGmailMessages(msgs);
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Could not connect Gmail.');
    } finally {
      setLoadingGmail(false);
    }
  };

  const handleRefreshGmailInbox = async () => {
    setGmailError('');
    setLoadingGmail(true);
    try {
      const msgs = await fetchGmailInbox(12);
      setGmailMessages(msgs);
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Failed to refresh Gmail inbox.');
    } finally {
      setLoadingGmail(false);
    }
  };

  const openGmailConfirmForOrder = (order: Order) => {
    const emailTo = order.customerEmail || '';
    const subject = `CRAFIS MG SHOP Update: Order ${order.orderNumber} (${order.status})`;
    const body = `Hello ${order.customerName},\n\nYour CRAFIS MG SHOP order ${order.orderNumber} (Total: ${formatKes(order.totalKes)}) is currently "${order.status}".\n${
      order.status === 'Awaiting Payment'
        ? 'Please reply here or message us on WhatsApp (+254 0108561563) so we can share exact payment instructions.'
        : order.trackingNote || 'Thank you for shopping with CRAFIS MG SHOP.'
    }\n\nWarm regards,\nCRAFIS MG SHOP`;

    setComposeTo(emailTo);
    setComposeSubject(subject);
    setComposeBody(body);
    setActiveTab('gmail');
    if (emailTo && gmailConnected) {
      setPendingGmailConfirm({
        kind: 'send',
        to: emailTo,
        subject,
        body,
        orderNumber: order.orderNumber,
      });
    }
  };

  const handleExecuteConfirmedGmailAction = async () => {
    if (!pendingGmailConfirm) return;
    setExecutingGmailAction(true);
    setGmailError('');
    setGmailSuccess('');
    try {
      if (pendingGmailConfirm.kind === 'send') {
        await sendGmailMessage(
          pendingGmailConfirm.to,
          pendingGmailConfirm.subject,
          pendingGmailConfirm.body,
        );
        setGmailSuccess(
          `Email sent via Gmail to ${pendingGmailConfirm.to} (${pendingGmailConfirm.subject}).`,
        );
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
      } else if (pendingGmailConfirm.kind === 'trash') {
        await trashGmailMessage(pendingGmailConfirm.messageId);
        setGmailMessages((prev) => prev.filter((m) => m.id !== pendingGmailConfirm.messageId));
        setGmailSuccess(`Moved "${pendingGmailConfirm.subject}" to Gmail Trash.`);
      }
      setPendingGmailConfirm(null);
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Gmail action failed.');
      setPendingGmailConfirm(null);
    } finally {
      setExecutingGmailAction(false);
    }
  };

  const handleLoadSpreadsheets = async () => {
    setSheetsError('');
    setLoadingSheets(true);
    try {
      const files = await listOwnerSpreadsheets();
      setSpreadsheets(files);
      if (files.length > 0 && !selectedSpreadsheetId) {
        await handleSelectSpreadsheet(files[0]);
      }
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Unable to load Google Sheets.');
    } finally {
      setLoadingSheets(false);
    }
  };

  const handleSelectSpreadsheet = async (file: SpreadsheetFileSummary) => {
    setSelectedSpreadsheetId(file.id);
    setSelectedSpreadsheetName(file.name);
    setSheetsError('');
    setLoadingSheets(true);
    try {
      const meta = await fetchSpreadsheetTabs(file.id);
      setSheetTabs(meta.sheets);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedSheetTitle(firstTab);
      if (firstTab) {
        const rows = await readSheetPreview(file.id, firstTab);
        setSheetPreviewRows(rows);
      } else {
        setSheetPreviewRows([]);
      }
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Unable to read spreadsheet tabs.');
    } finally {
      setLoadingSheets(false);
    }
  };

  const handleSelectSheetTab = async (tabTitle: string) => {
    setSelectedSheetTitle(tabTitle);
    if (!selectedSpreadsheetId || !tabTitle) return;
    setLoadingSheets(true);
    try {
      const rows = await readSheetPreview(selectedSpreadsheetId, tabTitle);
      setSheetPreviewRows(rows);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Unable to preview tab values.');
    } finally {
      setLoadingSheets(false);
    }
  };

  const buildOrderSheetRows = (): (string | number)[][] => {
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Email',
      'City',
      'Status',
      'Total (KES)',
      'Items',
    ];
    const body = orders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString(),
      o.customerName,
      o.customerPhone,
      o.customerEmail || '',
      o.shippingCity,
      o.status,
      o.totalKes,
      o.items.map((i) => `${i.qty}x ${i.title} (${i.selectedSize})`).join('; '),
    ]);
    return [header, ...body];
  };

  const buildCatalogSheetRows = (): (string | number)[][] => {
    const header = ['SKU', 'Title', 'Department', 'Price (KES)', 'Stock Qty', 'Visible', 'Source'];
    const body = products.map((p) => [
      p.sku,
      p.title,
      p.category,
      p.priceKes,
      p.stockQty,
      p.active ? 'Yes' : 'Hidden',
      p.sourceTag || 'curated',
    ]);
    return [header, ...body];
  };

  const handleExecuteConfirmedSheetsAction = async () => {
    if (!pendingSheetsConfirm) return;
    setExecutingSheetsAction(true);
    setSheetsError('');
    setSheetsSuccess('');
    try {
      if (pendingSheetsConfirm.kind === 'create_ledger') {
        const created = await createCrafisLedgerSpreadsheet(pendingSheetsConfirm.title);
        const orderRows = buildOrderSheetRows();
        const catalogRows = buildCatalogSheetRows();
        await writeValuesToSheet(created.spreadsheetId, 'Orders', orderRows);
        await writeValuesToSheet(created.spreadsheetId, 'Catalog', catalogRows);

        const newFile: SpreadsheetFileSummary = {
          id: created.spreadsheetId,
          name: pendingSheetsConfirm.title,
          webViewLink: created.spreadsheetUrl,
          modifiedTime: new Date().toISOString(),
        };
        setSpreadsheets((prev) => [newFile, ...prev]);
        setSelectedSpreadsheetId(created.spreadsheetId);
        setSelectedSpreadsheetName(pendingSheetsConfirm.title);
        setSheetTabs(created.sheets);
        setSelectedSheetTitle('Orders');
        setSheetPreviewRows(orderRows.map((r) => r.map(String)));
        setSheetsSuccess(
          `Created "${pendingSheetsConfirm.title}" and synced ${orders.length} order(s) + ${products.length} catalog item(s).`,
        );
      } else if (pendingSheetsConfirm.kind === 'sync_rows') {
        const rows =
          pendingSheetsConfirm.dataset === 'orders'
            ? buildOrderSheetRows()
            : buildCatalogSheetRows();
        const result = await writeValuesToSheet(
          pendingSheetsConfirm.spreadsheetId,
          pendingSheetsConfirm.sheetTitle,
          rows,
        );
        setSheetPreviewRows(rows.map((r) => r.map(String)));
        setSheetsSuccess(
          `Synced ${result.updatedRows} rows into "${pendingSheetsConfirm.spreadsheetName}" → "${pendingSheetsConfirm.sheetTitle}".`,
        );
      }
      setPendingSheetsConfirm(null);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Google Sheets update failed.');
      setPendingSheetsConfirm(null);
    } finally {
      setExecutingSheetsAction(false);
    }
  };

  const handleLoadContacts = async () => {
    setContactsError('');
    setLoadingContacts(true);
    try {
      const items = contactSearchQuery.trim()
        ? await searchOwnerContacts(contactSearchQuery.trim())
        : await fetchOwnerContacts(40);
      setContactsList(items);
    } catch (err) {
      setContactsError(err instanceof Error ? err.message : 'Unable to load Google Contacts.');
    } finally {
      setLoadingContacts(false);
    }
  };

  const handleSearchContactsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleLoadContacts();
  };

  const openSaveOrderBuyerToContacts = (order: Order) => {
    const nameParts = order.customerName.trim().split(/\s+/);
    const givenName = nameParts[0] || order.customerName;
    const familyName = nameParts.slice(1).join(' ');
    setContactGivenName(givenName);
    setContactFamilyName(familyName);
    setContactEmail(order.customerEmail || '');
    setContactPhone(order.customerPhone || '');
    setContactAddress(`${order.shippingAddress}, ${order.shippingCity}`);
    setContactNote(`CRAFIS MG SHOP Buyer · Order ${order.orderNumber}`);
    setActiveTab('contacts');
    if (gmailConnected) {
      setPendingContactsConfirm({
        kind: 'create',
        givenName,
        familyName,
        email: order.customerEmail || '',
        phone: order.customerPhone || '',
        address: `${order.shippingAddress}, ${order.shippingCity}`,
        note: `CRAFIS MG SHOP Buyer · Order ${order.orderNumber}`,
      });
    }
  };

  const handleExecuteConfirmedContactsAction = async () => {
    if (!pendingContactsConfirm) return;
    setExecutingContactsAction(true);
    setContactsError('');
    setContactsSuccess('');
    try {
      if (pendingContactsConfirm.kind === 'create') {
        const created = await createOwnerContact({
          givenName: pendingContactsConfirm.givenName,
          familyName: pendingContactsConfirm.familyName,
          email: pendingContactsConfirm.email,
          phone: pendingContactsConfirm.phone,
          organization: 'CRAFIS MG SHOP Customer',
          address: pendingContactsConfirm.address,
          note: pendingContactsConfirm.note,
        });
        setContactsList((prev) => [created, ...prev.filter((c) => c.resourceName !== created.resourceName)]);
        setContactsSuccess(`Saved "${created.name}" to your Google Contacts.`);
        setContactGivenName('');
        setContactFamilyName('');
        setContactEmail('');
        setContactPhone('');
        setContactAddress('');
        setContactNote('');
      } else if (pendingContactsConfirm.kind === 'delete') {
        await deleteOwnerContact(pendingContactsConfirm.resourceName);
        setContactsList((prev) =>
          prev.filter((c) => c.resourceName !== pendingContactsConfirm.resourceName),
        );
        setContactsSuccess(`Deleted "${pendingContactsConfirm.name}" from Google Contacts.`);
      }
      setPendingContactsConfirm(null);
    } catch (err) {
      setContactsError(err instanceof Error ? err.message : 'Google Contacts action failed.');
      setPendingContactsConfirm(null);
    } finally {
      setExecutingContactsAction(false);
    }
  };

  const totalRevenueKes = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalKes, 0);
  const awaitingPaymentCount = orders.filter((o) => o.status === 'Awaiting Payment').length;
  const lowStockCount = products.filter((p) => p.active && p.stockQty <= 4).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E1DA] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#8C5A3C] font-medium">
            CRAFIS MG SHOP · Live Operations
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#141413]">
            Owner Command Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E4E1DA] text-xs uppercase tracking-[0.14em] hover:border-[#141413] self-start md:self-auto"
        >
          <Unlock className="w-3.5 h-3.5" />
          <span>Lock Portal</span>
        </button>
      </div>

      {/* Share Buyer Storefront URL Banner */}
      <div className="bg-white border border-[#E4E1DA] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C5A3C] font-medium">
            <Share2 className="w-3.5 h-3.5" />
            <span>Shareable Buyer Storefront Link (Open Access — Zero Sign-Up)</span>
          </div>
          <p className="font-mono text-xs sm:text-sm text-[#141413] break-all">{shareTargetUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={shareCategoryFilter}
            onChange={(e) => setShareCategoryFilter(e.target.value as 'All' | DepartmentCategory)}
            className="px-3 py-2 border border-[#E4E1DA] bg-[#F8F7F4] text-xs focus:outline-none"
          >
            <option value="All">All Departments</option>
            <option value="Women">Women Link</option>
            <option value="Men">Men Link</option>
            <option value="Kids">Kids Link</option>
            <option value="Cosmetics">Cosmetics Link</option>
            <option value="Shoes">Shoes Link</option>
          </select>

          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium hover:bg-[#2A2927]"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Shop CRAFIS MG SHOP directly with zero sign-up required: ${shareTargetUrl}`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium hover:border-[#141413]"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#8C5A3C]" />
            <span>Share via WhatsApp</span>
          </a>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E1DA] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#57544E]">Order Volume</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {formatKes(totalRevenueKes)}
          </p>
        </div>
        <div className="bg-white border border-[#E4E1DA] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#57544E]">Awaiting WhatsApp Payment</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#8C5A3C]">
            {awaitingPaymentCount}
          </p>
        </div>
        <div className="bg-white border border-[#E4E1DA] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#57544E]">Active SKUs</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
            {products.filter((p) => p.active).length}
          </p>
        </div>
        <div className="bg-white border border-[#E4E1DA] p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#57544E]">Low Stock Watch</p>
          <p className="font-mono text-2xl font-semibold tabular-nums mt-1">{lowStockCount}</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-6 border-b border-[#E4E1DA]">
        {(
          [
            ['orders', `Orders (${orders.length})`],
            ['inventory', `Inventory & Gallery (${products.length})`],
            ['ai_agent', 'Hourly AI & Agent'],
            ['gmail', gmailConnected ? 'Gmail Hub (Connected)' : 'Gmail Hub'],
            ['sheets', gmailConnected ? 'Google Sheets (Connected)' : 'Google Sheets'],
            ['contacts', gmailConnected ? 'Contacts (Connected)' : 'Contacts'],
            ['notifications', `Email & SMS Logs (${notifications.length})`],
          ] as Array<[OwnerTab, string]>
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setActiveTab(tabKey)}
            className={`pb-3 text-sm border-b-2 transition-colors ${
              activeTab === tabKey
                ? 'border-[#141413] text-[#141413] font-semibold'
                : 'border-transparent text-[#57544E] hover:text-[#141413]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingOwner && (
        <p className="text-xs font-mono text-[#57544E]">Syncing live store state...</p>
      )}

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] p-10 text-center text-sm text-[#57544E]">
              No customer orders yet. Share your Buyer Storefront Link above to start receiving orders.
            </div>
          ) : (
            orders.map((order) => {
              const nextOptions = NEXT_STATUS_OPTIONS[order.status] || [];
              const waCustomerUrl = `https://wa.me/${order.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                `Hello ${order.customerName}, regarding your CRAFIS MG SHOP order ${order.orderNumber} (${formatKes(order.totalKes)}), here are our payment details:`,
              )}`;
              return (
                <div key={order.id} className="bg-white border border-[#E4E1DA] p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[#E4E1DA] pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-[#141413]">
                          {order.orderNumber}
                        </span>
                        <span className="px-2 py-0.5 bg-[#F8F7F4] border border-[#E4E1DA] font-mono text-xs">
                          {order.status}
                        </span>
                        <span className="text-xs text-[#57544E]">
                          {new Date(order.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#141413]">
                        {order.customerName} · {order.customerPhone}
                        {order.customerEmail ? ` · ${order.customerEmail}` : ''}
                      </p>
                      <p className="text-xs text-[#57544E]">
                        {order.shippingAddress}, {order.shippingCity}
                        {order.notes ? ` · Note: ${order.notes}` : ''}
                      </p>
                    </div>

                    <div className="text-left md:text-right">
                      <p className="font-mono text-lg font-semibold tabular-nums">
                        {formatKes(order.totalKes)}
                      </p>
                      <p className="font-mono text-xs text-[#57544E] tabular-nums">
                        Paid recorded: {formatKes(order.amountPaidKes)}
                      </p>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {order.items.map((item, i) => (
                      <div
                        key={`${item.productId}-${i}`}
                        className="p-2.5 bg-[#F8F7F4] border border-[#E4E1DA] flex justify-between"
                      >
                        <span>
                          {item.qty}× {item.title} ({item.selectedSize})
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatKes(item.priceKes * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Actions: WhatsApp + Gmail + Status Transitions */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={waCustomerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E4E1DA] text-xs font-medium hover:border-[#141413]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#8C5A3C]" />
                        <span>Send Payment Info on WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => openGmailConfirmForOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E4E1DA] text-xs font-medium hover:border-[#141413]"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#8C5A3C]" />
                        <span>Send via Gmail</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openSaveOrderBuyerToContacts(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E4E1DA] text-xs font-medium hover:border-[#141413]"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#8C5A3C]" />
                        <span>Save to Contacts</span>
                      </button>
                    </div>

                    {nextOptions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={statusNotes[order.id] || ''}
                          onChange={(e) =>
                            setStatusNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Optional rider / payment note"
                          className="px-3 py-1.5 border border-[#E4E1DA] text-xs w-52 focus:outline-none focus:border-[#141413]"
                        />
                        {nextOptions.map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => handleTransitionStatus(order, st)}
                            className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                              st === 'Cancelled'
                                ? 'border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2]'
                                : 'bg-[#141413] text-[#F8F7F4] border-[#141413] hover:bg-[#2A2927]'
                            }`}
                          >
                            Mark {st}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: INVENTORY & OWNER GALLERY UPLOAD */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Catalog Inventory &amp; Gallery Uploads
              </h2>
              <p className="text-xs text-[#57544E]">
                Upload new items directly from your device gallery/files or adjust live stock.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2A2927]"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddForm ? 'Close Form' : 'Add Item from Gallery / Files'}</span>
            </button>
          </div>

          {inventoryNotice && (
            <p className="p-3 bg-white border border-[#E4E1DA] text-xs text-[#141413]">
              {inventoryNotice}
            </p>
          )}

          {showAddForm && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-[#E4E1DA] p-6 space-y-4"
            >
              <h3 className="font-display text-2xl font-semibold">
                Publish New Item From Your Gallery / Device Files
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Gallery File Picker */}
                <div className="md:col-span-4 space-y-3">
                  <div className="aspect-[3/4] bg-[#F8F7F4] border border-dashed border-[#8C5A3C]/50 flex items-center justify-center overflow-hidden">
                    {newImageUrl ? (
                      <img
                        src={newImageUrl}
                        alt="New product preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="p-4 text-center space-y-2">
                        <ImagePlus className="w-7 h-7 mx-auto text-[#8C5A3C]" />
                        <p className="text-xs text-[#57544E]">
                          Choose JPEG, PNG, or WebP from your gallery/files
                        </p>
                      </div>
                    )}
                  </div>
                  <label className="block w-full text-center py-2.5 bg-[#F8F7F4] border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium cursor-pointer hover:border-[#141413]">
                    {uploadingPhoto ? 'Uploading Photo...' : 'Choose Gallery / File Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleGalleryUploadForNew(file);
                      }}
                    />
                  </label>
                </div>

                {/* Product Metadata */}
                <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Item Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. Lamu Woven Leather Sandal"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Department *
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as DepartmentCategory)}
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm bg-white focus:outline-none focus:border-[#141413]"
                    >
                      <option value="Women">Women</option>
                      <option value="Men">Men</option>
                      <option value="Kids">Kids</option>
                      <option value="Cosmetics">Cosmetics</option>
                      <option value="Shoes">Shoes</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Price (KES) *
                    </label>
                    <input
                      type="number"
                      required
                      min="100"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="4800"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm font-mono focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Initial Stock Quantity *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm font-mono focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Sizes (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={newSizes}
                      onChange={(e) => setNewSizes(e.target.value)}
                      placeholder="S, M, L, XL"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Material, finish, and fit details..."
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creatingProduct || uploadingPhoto}
                      className="px-6 py-3 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.16em] font-medium hover:bg-[#2A2927] disabled:opacity-50"
                    >
                      {creatingProduct ? 'Publishing...' : 'Publish Item to Live Store'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Inventory List */}
          <div className="bg-white border border-[#E4E1DA] divide-y divide-[#E4E1DA]">
            {products.map((product) => (
              <div
                key={product.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="w-14 h-18 object-cover border border-[#E4E1DA] bg-[#ECE9E2] shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#57544E]">
                      {product.category} · {product.sku}
                      {product.sourceTag === 'ai_hourly' ? ' · AI Drop' : ''}
                      {product.sourceTag === 'owner_gallery' ? ' · Owner Gallery' : ''}
                    </p>
                    <p className="text-sm font-medium text-[#141413] truncate">{product.title}</p>
                    <p className="font-mono text-xs tabular-nums text-[#57544E]">
                      {formatKes(product.priceKes)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    ref={(el) => {
                      rowFileInputRefs.current[product.id] = el;
                    }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleGalleryUploadForExisting(product.id, file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => rowFileInputRefs.current[product.id]?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E1DA] text-xs hover:border-[#141413]"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#8C5A3C]" />
                    <span>Update Photo</span>
                  </button>

                  <div className="inline-flex items-center border border-[#E4E1DA]">
                    <button
                      type="button"
                      onClick={() => handleStepStock(product, -1)}
                      className="px-2.5 py-1 text-xs hover:bg-[#F8F7F4]"
                    >
                      −
                    </button>
                    <span className="px-3 py-1 font-mono text-xs tabular-nums">
                      {product.stockQty} left
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepStock(product, 1)}
                      className="px-2.5 py-1 text-xs hover:bg-[#F8F7F4]"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      const res = await updateOwnerProduct(ownerToken, product.id, {
                        active: !product.active,
                      });
                      setProducts((prev) =>
                        prev.map((p) => (p.id === res.product.id ? res.product : p)),
                      );
                    }}
                    className={`px-3 py-1.5 text-xs border ${
                      product.active
                        ? 'border-[#E4E1DA] text-[#141413]'
                        : 'bg-[#F8F7F4] border-[#E4E1DA] text-[#8E8A82]'
                    }`}
                  >
                    {product.active ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: HOURLY AI MERCHANDISING ASSISTANT & STORE AGENT */}
      {activeTab === 'ai_agent' && (
        <div className="space-y-6">
          {aiDropError && (
            <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {aiDropError}
            </p>
          )}

          {/* Hourly Unique AI Item Assistant */}
          <div className="bg-white border border-[#E4E1DA] p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E1DA] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C5A3C] font-medium">
                  <Sparkles className="w-4 h-4" />
                  <span>Hourly Unique AI Merchandising Assistant (No Repeats)</span>
                </div>
                <p className="text-sm text-[#57544E]">
                  Automatically curates and publishes 1 unique catalog item every hour after checking
                  every existing title and SKU so items never repeat.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F8F7F4] border border-[#E4E1DA] font-mono text-xs tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-[#8C5A3C]" />
                  <span>Next Drop: {countdownLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await toggleHourlyAiDrops(ownerToken, !aiAutoHourlyEnabled);
                    setAiAutoHourlyEnabled(res.aiAutoHourlyEnabled);
                  }}
                  className={`px-4 py-1.5 text-xs uppercase tracking-wider font-medium border ${
                    aiAutoHourlyEnabled
                      ? 'bg-[#141413] text-[#F8F7F4] border-[#141413]'
                      : 'bg-white text-[#57544E] border-[#E4E1DA]'
                  }`}
                >
                  {aiAutoHourlyEnabled ? 'Auto-Hourly: ON' : 'Auto-Hourly: OFF'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={aiPreferredCategory}
                onChange={(e) => setAiPreferredCategory(e.target.value as '' | DepartmentCategory)}
                className="px-3 py-2.5 border border-[#E4E1DA] text-xs bg-white focus:outline-none"
              >
                <option value="">Auto-Pick Underrepresented Department</option>
                <option value="Women">Target: Women</option>
                <option value="Men">Target: Men</option>
                <option value="Kids">Target: Kids</option>
                <option value="Cosmetics">Target: Cosmetics</option>
                <option value="Shoes">Target: Shoes</option>
              </select>

              <button
                type="button"
                disabled={droppingAiItem}
                onClick={handleDropAiItemNow}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#8C5A3C] text-white text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#73482F] disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{droppingAiItem ? 'Curating Unique Item...' : 'Drop 1 Unique Item Now'}</span>
              </button>
            </div>
          </div>

          {/* Store Intelligence Scan + Owner Q&A */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4E1DA] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-semibold">AI Operations Briefing</h3>
                <button
                  type="button"
                  disabled={scanningStore}
                  onClick={handleRunScan}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scanningStore ? 'animate-spin' : ''}`} />
                  <span>{scanningStore ? 'Scanning...' : 'Run Store Scan'}</span>
                </button>
              </div>

              {aiScanReport ? (
                <div className="space-y-3 text-sm">
                  <p className="font-semibold text-[#141413]">{aiScanReport.headline}</p>
                  <p className="text-[#57544E]">{aiScanReport.summary}</p>
                  {aiScanReport.urgentActions.length > 0 && (
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#8C5A3C] font-medium mb-1">
                        Urgent Actions
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-[#141413]">
                        {aiScanReport.urgentActions.map((a, idx) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#57544E]">
                  Run an AI Store Scan to analyze pending WhatsApp orders, low-stock SKUs, and
                  recent shopper activity.
                </p>
              )}
            </div>

            <div className="bg-white border border-[#E4E1DA] p-6 space-y-4">
              <h3 className="font-display text-2xl font-semibold">Ask Operations Assistant</h3>
              <form onSubmit={handleAskAgent} className="flex gap-2">
                <input
                  type="text"
                  value={agentQuestion}
                  onChange={(e) => setAgentQuestion(e.target.value)}
                  placeholder="e.g. Which items need restocking before weekend?"
                  className="flex-1 px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                />
                <button
                  type="submit"
                  disabled={askingAgent}
                  className="px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium"
                >
                  {askingAgent ? 'Thinking...' : 'Ask'}
                </button>
              </form>
              {agentAnswer && (
                <div className="p-4 bg-[#F8F7F4] border border-[#E4E1DA] text-sm text-[#141413] whitespace-pre-line">
                  {agentAnswer}
                </div>
              )}
            </div>
          </div>

          {/* Owner Alerts & Activity Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E4E1DA] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#8C5A3C]" />
                <h3 className="font-display text-xl font-semibold">Owner Alerts ({ownerAlerts.length})</h3>
              </div>
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {ownerAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3 border text-xs space-y-1 ${
                      alert.acknowledged
                        ? 'bg-[#F8F7F4] border-[#E4E1DA] opacity-70'
                        : 'bg-white border-[#8C5A3C]/40'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[#141413]">{alert.title}</span>
                      {!alert.acknowledged && (
                        <button
                          type="button"
                          onClick={async () => {
                            await acknowledgeOwnerAlert(ownerToken, alert.id);
                            setOwnerAlerts((prev) =>
                              prev.map((a) => (a.id === alert.id ? { ...a, acknowledged: true } : a)),
                            );
                          }}
                          className="text-[11px] underline text-[#8C5A3C]"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                    <p className="text-[#57544E]">{alert.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E4E1DA] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#8C5A3C]" />
                <h3 className="font-display text-xl font-semibold">Live Store Activity</h3>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {activityEvents.map((evt) => (
                  <div key={evt.id} className="p-2.5 bg-[#F8F7F4] border border-[#E4E1DA] text-xs">
                    <div className="flex justify-between text-[11px] font-mono text-[#57544E]">
                      <span>{evt.type}</span>
                      <span>{new Date(evt.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-[#141413] mt-0.5">{evt.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: OWNER GMAIL HUB */}
      {activeTab === 'gmail' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E1DA] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Store Owner Gmail Integration
              </h2>
              <p className="text-sm text-[#57544E]">
                {gmailConnected && gmailUser
                  ? `Connected as ${gmailUser.email}. Read buyer inquiries and send real order confirmation emails directly from your Gmail.`
                  : 'Connect your Google Gmail account (owner-only) to read customer emails and dispatch real order updates via Gmail.'}
              </p>
            </div>

            {gmailConnected ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={loadingGmail}
                  onClick={handleRefreshGmailInbox}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium hover:border-[#141413]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingGmail ? 'animate-spin' : ''}`} />
                  <span>Refresh Inbox</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await disconnectOwnerGmail();
                    setGmailConnected(false);
                    setGmailUser(null);
                    setGmailMessages([]);
                  }}
                  className="px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium"
                >
                  Disconnect Gmail
                </button>
              </div>
            ) : (
              <button type="button" onClick={handleConnectGmail} className="gsi-material-button">
                <span className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" className="w-[18px] h-[18px] block">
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
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {gmailError && (
            <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {gmailError}
            </p>
          )}
          {gmailSuccess && (
            <p className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
              {gmailSuccess}
            </p>
          )}

          {gmailConnected && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Compose Email via Gmail */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) return;
                  setPendingGmailConfirm({
                    kind: 'send',
                    to: composeTo.trim(),
                    subject: composeSubject.trim(),
                    body: composeBody.trim(),
                  });
                }}
                className="lg:col-span-5 bg-white border border-[#E4E1DA] p-5 space-y-4"
              >
                <h3 className="font-display text-2xl font-semibold">Send Email via Gmail</h3>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Recipient Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="CRAFIS MG SHOP Order Update"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Message *
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Write order confirmation or delivery update..."
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Review &amp; Send via Gmail</span>
                </button>
              </form>

              {/* Inbox Viewer */}
              <div className="lg:col-span-7 bg-white border border-[#E4E1DA] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-2xl font-semibold">Recent Gmail Inbox</h3>
                  <span className="font-mono text-xs text-[#57544E]">
                    {gmailMessages.length} loaded
                  </span>
                </div>

                {loadingGmail ? (
                  <p className="text-xs text-[#57544E]">Loading messages from Gmail...</p>
                ) : gmailMessages.length === 0 ? (
                  <p className="text-xs text-[#57544E]">
                    No inbox messages found or click Refresh Inbox above.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E4E1DA] max-h-[480px] overflow-y-auto">
                    {gmailMessages.map((msg) => (
                      <div key={msg.id} className="py-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#141413] truncate">
                              {msg.subject}
                            </p>
                            <p className="text-xs text-[#57544E] truncate">{msg.from}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingGmailConfirm({
                                kind: 'trash',
                                messageId: msg.id,
                                subject: msg.subject,
                                from: msg.from,
                              })
                            }
                            title="Move to Gmail Trash"
                            className="p-1.5 text-[#8E8A82] hover:text-[#991B1B]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-[#57544E] line-clamp-2">{msg.snippet}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4B: GOOGLE SHEETS LEDGER SYNC */}
      {activeTab === 'sheets' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E1DA] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C5A3C] font-medium">
                <FileSpreadsheet className="w-4 h-4" />
                <span>Google Sheets Store Ledger</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Sync Orders &amp; Inventory to Google Sheets
              </h2>
              <p className="text-sm text-[#57544E]">
                {gmailConnected && gmailUser
                  ? `Connected as ${gmailUser.email}. Export live CRAFIS MG SHOP orders and inventory into your Google Sheets or browse existing spreadsheets.`
                  : 'Connect your Google account (owner-only) to create or update Google Sheets spreadsheets with live order and inventory rows.'}
              </p>
            </div>

            {gmailConnected ? (
              <button
                type="button"
                disabled={loadingSheets}
                onClick={handleLoadSpreadsheets}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium hover:border-[#141413] self-start md:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSheets ? 'animate-spin' : ''}`} />
                <span>Load Spreadsheets</span>
              </button>
            ) : (
              <button type="button" onClick={handleConnectGmail} className="gsi-material-button">
                <span className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" className="w-[18px] h-[18px] block">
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
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {sheetsError && (
            <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {sheetsError}
            </p>
          )}
          {sheetsSuccess && (
            <p className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
              {sheetsSuccess}
            </p>
          )}

          {gmailConnected && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Create or Choose Spreadsheet */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white border border-[#E4E1DA] p-5 space-y-3">
                  <h3 className="font-display text-xl font-semibold">
                    Create New Store Ledger Sheet
                  </h3>
                  <input
                    type="text"
                    value={newLedgerTitle}
                    onChange={(e) => setNewLedgerTitle(e.target.value)}
                    placeholder="CRAFIS MG SHOP Live Ledger"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newLedgerTitle.trim()) return;
                      setPendingSheetsConfirm({
                        kind: 'create_ledger',
                        title: newLedgerTitle.trim(),
                      });
                    }}
                    className="w-full py-2.5 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2A2927]"
                  >
                    Create &amp; Populate Orders + Catalog
                  </button>
                </div>

                <div className="bg-white border border-[#E4E1DA] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-semibold">Your Drive Spreadsheets</h3>
                    <span className="font-mono text-xs text-[#57544E]">{spreadsheets.length}</span>
                  </div>
                  {spreadsheets.length === 0 ? (
                    <p className="text-xs text-[#57544E]">
                      Click "Load Spreadsheets" above or create a new store ledger sheet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E4E1DA] max-h-72 overflow-y-auto">
                      {spreadsheets.map((file) => (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => handleSelectSpreadsheet(file)}
                          className={`w-full py-2.5 px-2 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                            selectedSpreadsheetId === file.id
                              ? 'bg-[#F8F7F4] font-semibold text-[#141413]'
                              : 'hover:bg-[#F8F7F4] text-[#57544E]'
                          }`}
                        >
                          <span className="truncate">{file.name}</span>
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#8C5A3C] shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Dynamic Tab Selector, Sync Buttons & Preview Table */}
              <div className="lg:col-span-7 bg-white border border-[#E4E1DA] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E1DA] pb-3">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#141413]">
                      {selectedSpreadsheetName || 'Select a Spreadsheet'}
                    </h3>
                    <p className="text-xs text-[#57544E]">
                      Choose a sheet tab below to preview rows or push live store data.
                    </p>
                  </div>

                  {selectedSpreadsheetId && selectedSheetTitle && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSheetsConfirm({
                            kind: 'sync_rows',
                            spreadsheetId: selectedSpreadsheetId,
                            spreadsheetName: selectedSpreadsheetName,
                            sheetTitle: selectedSheetTitle,
                            dataset: 'orders',
                            rowCount: orders.length + 1,
                          })
                        }
                        className="px-3 py-1.5 bg-[#141413] text-[#F8F7F4] text-xs font-medium hover:bg-[#2A2927]"
                      >
                        Sync Orders ({orders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSheetsConfirm({
                            kind: 'sync_rows',
                            spreadsheetId: selectedSpreadsheetId,
                            spreadsheetName: selectedSpreadsheetName,
                            sheetTitle: selectedSheetTitle,
                            dataset: 'catalog',
                            rowCount: products.length + 1,
                          })
                        }
                        className="px-3 py-1.5 border border-[#E4E1DA] text-xs font-medium hover:border-[#141413]"
                      >
                        Sync Catalog ({products.length})
                      </button>
                    </div>
                  )}
                </div>

                {sheetTabs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {sheetTabs.map((tab) => (
                      <button
                        key={tab.sheetId}
                        type="button"
                        onClick={() => handleSelectSheetTab(tab.title)}
                        className={`px-3 py-1 text-xs font-mono border ${
                          selectedSheetTitle === tab.title
                            ? 'bg-[#141413] text-[#F8F7F4] border-[#141413]'
                            : 'bg-[#F8F7F4] text-[#57544E] border-[#E4E1DA]'
                        }`}
                      >
                        {tab.title}
                      </button>
                    ))}
                  </div>
                )}

                {loadingSheets ? (
                  <p className="text-xs text-[#57544E]">Loading Google Sheets data...</p>
                ) : sheetPreviewRows.length === 0 ? (
                  <p className="text-xs text-[#57544E]">
                    This sheet tab is currently empty or no spreadsheet is selected yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#E4E1DA]">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-[#E4E1DA]">
                        {sheetPreviewRows.map((row, rIdx) => (
                          <tr key={rIdx} className={rIdx === 0 ? 'bg-[#F8F7F4] font-semibold' : ''}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4C: GOOGLE CONTACTS DIRECTORY */}
      {activeTab === 'contacts' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E1DA] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#8C5A3C] font-medium">
                <Users className="w-4 h-4" />
                <span>Google Contacts Customer Directory</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#141413]">
                Browse, Search &amp; Save Shopper Contacts
              </h2>
              <p className="text-sm text-[#57544E]">
                {gmailConnected && gmailUser
                  ? `Connected as ${gmailUser.email}. View your Google Contacts, save repeat buyers, or start WhatsApp & Gmail outreach directly.`
                  : 'Connect your Google account (owner-only) to access your Google Contacts and save buyers into your directory.'}
              </p>
            </div>

            {gmailConnected ? (
              <button
                type="button"
                disabled={loadingContacts}
                onClick={handleLoadContacts}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider font-medium hover:border-[#141413] self-start md:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingContacts ? 'animate-spin' : ''}`} />
                <span>Load Contacts</span>
              </button>
            ) : (
              <button type="button" onClick={handleConnectGmail} className="gsi-material-button">
                <span className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" className="w-[18px] h-[18px] block">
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
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {contactsError && (
            <p className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {contactsError}
            </p>
          )}
          {contactsSuccess && (
            <p className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
              {contactsSuccess}
            </p>
          )}

          {gmailConnected && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Create Contact Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!contactGivenName.trim()) return;
                  setPendingContactsConfirm({
                    kind: 'create',
                    givenName: contactGivenName.trim(),
                    familyName: contactFamilyName.trim(),
                    email: contactEmail.trim(),
                    phone: contactPhone.trim(),
                    address: contactAddress.trim(),
                    note: contactNote.trim(),
                  });
                }}
                className="lg:col-span-5 bg-white border border-[#E4E1DA] p-5 space-y-3.5"
              >
                <div className="flex items-center gap-2 border-b border-[#E4E1DA] pb-2.5">
                  <UserPlus className="w-4 h-4 text-[#8C5A3C]" />
                  <h3 className="font-display text-2xl font-semibold">Add Customer Contact</h3>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactGivenName}
                      onChange={(e) => setContactGivenName(e.target.value)}
                      placeholder="Amina"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={contactFamilyName}
                      onChange={(e) => setContactFamilyName(e.target.value)}
                      placeholder="Wanjiku"
                      className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+254 7XX XXX XXX"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="customer@gmail.com"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Delivery Address
                  </label>
                  <input
                    type="text"
                    value={contactAddress}
                    onChange={(e) => setContactAddress(e.target.value)}
                    placeholder="Kilimani, Nairobi"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57544E] mb-1">
                    Note
                  </label>
                  <input
                    type="text"
                    value={contactNote}
                    onChange={(e) => setContactNote(e.target.value)}
                    placeholder="Preferred size or VIP note"
                    className="w-full px-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#2A2927]"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Review &amp; Save to Google Contacts</span>
                </button>
              </form>

              {/* Right: Search & Directory List */}
              <div className="lg:col-span-7 bg-white border border-[#E4E1DA] p-5 space-y-4">
                <form onSubmit={handleSearchContactsSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#57544E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={contactSearchQuery}
                      onChange={(e) => setContactSearchQuery(e.target.value)}
                      placeholder="Search contacts by name, email, or phone..."
                      className="w-full pl-9 pr-3 py-2 border border-[#E4E1DA] text-sm focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingContacts}
                    className="px-4 py-2 bg-[#141413] text-[#F8F7F4] text-xs uppercase tracking-wider font-medium hover:bg-[#2A2927]"
                  >
                    {loadingContacts ? 'Searching...' : 'Search'}
                  </button>
                </form>

                {loadingContacts ? (
                  <p className="text-xs text-[#57544E]">Loading Google Contacts...</p>
                ) : contactsList.length === 0 ? (
                  <p className="text-xs text-[#57544E]">
                    Click &ldquo;Load Contacts&rdquo; above to view your Google Contacts or search by name/phone.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E4E1DA] max-h-[480px] overflow-y-auto">
                    {contactsList.map((contact) => {
                      const cleanPhone = contact.phone.replace(/[^0-9]/g, '');
                      return (
                        <div key={contact.resourceName} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-medium text-[#141413] truncate">
                              {contact.name}
                            </p>
                            <p className="text-xs text-[#57544E] truncate">
                              {[contact.email, contact.phone].filter(Boolean).join(' · ') || 'No email or phone'}
                            </p>
                            {(contact.organization || contact.address) && (
                              <p className="text-[11px] text-[#8E8A82] truncate">
                                {[contact.organization, contact.address].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {contact.email && (
                              <button
                                type="button"
                                onClick={() => {
                                  setComposeTo(contact.email);
                                  setComposeSubject('Hello from CRAFIS MG SHOP');
                                  setComposeBody(`Hello ${contact.name},\n\n`);
                                  setActiveTab('gmail');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E4E1DA] text-xs hover:border-[#141413]"
                              >
                                <Mail className="w-3 h-3 text-[#8C5A3C]" />
                                <span>Email</span>
                              </button>
                            )}
                            {cleanPhone && (
                              <a
                                href={`https://wa.me/${cleanPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E4E1DA] text-xs hover:border-[#141413]"
                              >
                                <Phone className="w-3 h-3 text-[#8C5A3C]" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {contact.source === 'connections' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingContactsConfirm({
                                    kind: 'delete',
                                    resourceName: contact.resourceName,
                                    name: contact.name,
                                    emailOrPhone: contact.email || contact.phone || 'Contact record',
                                  })
                                }
                                title="Delete contact from Google Contacts"
                                className="p-1.5 text-[#8E8A82] hover:text-[#991B1B]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: EMAIL & SMS LOGS */}
      {activeTab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="bg-white border border-[#E4E1DA] p-8 text-center text-sm text-[#57544E]">
              No automated order emails or SMS messages generated yet.
            </div>
          ) : (
            notifications.map((note) => (
              <div key={note.id} className="bg-white border border-[#E4E1DA] p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#141413]">
                    {note.orderNumber} · {note.triggerStatus}
                  </span>
                  <div className="flex items-center gap-3">
                    {note.recipientEmail && (
                      <button
                        type="button"
                        onClick={() => {
                          setComposeTo(note.recipientEmail);
                          setComposeSubject(note.emailSubject);
                          setComposeBody(note.emailBody);
                          setActiveTab('gmail');
                          if (gmailConnected) {
                            setPendingGmailConfirm({
                              kind: 'send',
                              to: note.recipientEmail,
                              subject: note.emailSubject,
                              body: note.emailBody,
                              orderNumber: note.orderNumber,
                            });
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#8C5A3C] hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Dispatch via Gmail</span>
                      </button>
                    )}
                    <span className="font-mono text-[11px] text-[#57544E]">
                      {new Date(note.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#57544E]">
                  To: {note.recipientEmail || 'No email'} · {note.recipientPhone}
                </p>
                <p className="text-sm font-medium text-[#141413]">{note.emailSubject}</p>
                <p className="text-xs text-[#57544E] whitespace-pre-line">{note.emailBody}</p>
                <p className="text-xs font-mono bg-[#F8F7F4] border border-[#E4E1DA] p-2 text-[#141413]">
                  SMS: {note.smsBody}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* MANDATORY GMAIL CONFIRMATION DIALOG */}
      {pendingGmailConfirm && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !executingGmailAction && setPendingGmailConfirm(null)}
        >
          <div
            className="bg-white border border-[#E4E1DA] max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-semibold text-[#141413]">
              {pendingGmailConfirm.kind === 'send'
                ? 'Confirm Sending Email via Gmail?'
                : 'Confirm Moving Email to Gmail Trash?'}
            </h3>

            {pendingGmailConfirm.kind === 'send' ? (
              <div className="space-y-2 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">To:</strong> {pendingGmailConfirm.to}
                </p>
                <p>
                  <strong className="text-[#141413]">Subject:</strong> {pendingGmailConfirm.subject}
                </p>
                <p className="whitespace-pre-line border-t border-[#E4E1DA] pt-2 text-[#141413]">
                  {pendingGmailConfirm.body}
                </p>
              </div>
            ) : (
              <div className="space-y-1 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">Subject:</strong> {pendingGmailConfirm.subject}
                </p>
                <p>
                  <strong className="text-[#141413]">From:</strong> {pendingGmailConfirm.from}
                </p>
                <p className="pt-1 text-[#991B1B]">
                  This will move the selected message into your Gmail Trash folder.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={executingGmailAction}
                onClick={() => setPendingGmailConfirm(null)}
                className="px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingGmailAction}
                onClick={handleExecuteConfirmedGmailAction}
                className={`px-5 py-2 text-xs uppercase tracking-wider font-medium text-white ${
                  pendingGmailConfirm.kind === 'trash'
                    ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                    : 'bg-[#141413] hover:bg-[#2A2927]'
                }`}
              >
                {executingGmailAction
                  ? 'Executing...'
                  : pendingGmailConfirm.kind === 'send'
                    ? 'Confirm & Send'
                    : 'Confirm Trash'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MANDATORY GOOGLE SHEETS CONFIRMATION DIALOG */}
      {pendingSheetsConfirm && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !executingSheetsAction && setPendingSheetsConfirm(null)}
        >
          <div
            className="bg-white border border-[#E4E1DA] max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-semibold text-[#141413]">
              {pendingSheetsConfirm.kind === 'create_ledger'
                ? 'Confirm Creating Google Sheet?'
                : 'Confirm Updating Google Sheet?'}
            </h3>

            {pendingSheetsConfirm.kind === 'create_ledger' ? (
              <div className="space-y-1.5 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">Spreadsheet Title:</strong>{' '}
                  {pendingSheetsConfirm.title}
                </p>
                <p>
                  This will create a new Google Sheets file in your Google Drive with tabs{' '}
                  <strong className="text-[#141413]">Orders</strong> ({orders.length + 1} rows) and{' '}
                  <strong className="text-[#141413]">Catalog</strong> ({products.length + 1} rows).
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">Spreadsheet:</strong>{' '}
                  {pendingSheetsConfirm.spreadsheetName}
                </p>
                <p>
                  <strong className="text-[#141413]">Target Tab:</strong>{' '}
                  {pendingSheetsConfirm.sheetTitle}
                </p>
                <p>
                  <strong className="text-[#141413]">Dataset:</strong>{' '}
                  {pendingSheetsConfirm.dataset === 'orders' ? 'Live Orders' : 'Catalog Inventory'}{' '}
                  ({pendingSheetsConfirm.rowCount} rows starting at cell A1)
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={executingSheetsAction}
                onClick={() => setPendingSheetsConfirm(null)}
                className="px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingSheetsAction}
                onClick={handleExecuteConfirmedSheetsAction}
                className="px-5 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#2A2927]"
              >
                {executingSheetsAction ? 'Writing Sheet...' : 'Confirm & Update Sheet'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MANDATORY GOOGLE CONTACTS CONFIRMATION DIALOG */}
      {pendingContactsConfirm && (
        <div
          className="fixed inset-0 z-50 bg-[#141413]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !executingContactsAction && setPendingContactsConfirm(null)}
        >
          <div
            className="bg-white border border-[#E4E1DA] max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-2xl font-semibold text-[#141413]">
              {pendingContactsConfirm.kind === 'create'
                ? 'Confirm Saving to Google Contacts?'
                : 'Confirm Deleting Google Contact?'}
            </h3>

            {pendingContactsConfirm.kind === 'create' ? (
              <div className="space-y-1.5 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">Name:</strong>{' '}
                  {`${pendingContactsConfirm.givenName} ${pendingContactsConfirm.familyName}`.trim()}
                </p>
                {pendingContactsConfirm.phone && (
                  <p>
                    <strong className="text-[#141413]">Phone:</strong> {pendingContactsConfirm.phone}
                  </p>
                )}
                {pendingContactsConfirm.email && (
                  <p>
                    <strong className="text-[#141413]">Email:</strong> {pendingContactsConfirm.email}
                  </p>
                )}
                {pendingContactsConfirm.address && (
                  <p>
                    <strong className="text-[#141413]">Address:</strong> {pendingContactsConfirm.address}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5 text-xs text-[#57544E] bg-[#F8F7F4] border border-[#E4E1DA] p-4">
                <p>
                  <strong className="text-[#141413]">Contact:</strong> {pendingContactsConfirm.name}
                </p>
                <p>
                  <strong className="text-[#141413]">Details:</strong>{' '}
                  {pendingContactsConfirm.emailOrPhone}
                </p>
                <p className="pt-1 text-[#991B1B]">
                  This permanently removes the selected contact from your Google Contacts.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={executingContactsAction}
                onClick={() => setPendingContactsConfirm(null)}
                className="px-4 py-2 border border-[#E4E1DA] text-xs uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingContactsAction}
                onClick={handleExecuteConfirmedContactsAction}
                className={`px-5 py-2 text-xs uppercase tracking-wider font-medium text-white ${
                  pendingContactsConfirm.kind === 'delete'
                    ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                    : 'bg-[#141413] hover:bg-[#2A2927]'
                }`}
              >
                {executingContactsAction
                  ? 'Processing...'
                  : pendingContactsConfirm.kind === 'create'
                    ? 'Confirm & Save Contact'
                    : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
