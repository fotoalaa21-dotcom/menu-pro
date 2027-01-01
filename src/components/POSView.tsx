import React, { useState, useEffect, useMemo, useRef } from 'react';
import { openSafeExternalUrl, requestConfirmDialog, showAppToast } from '../utils/uiFeedback';
import {
  Search,
  Trash2,
  Receipt,
  CreditCard,
  Send,
  CheckCircle,
  Printer,
  X,
  ShoppingBag,
  Bike,
  Armchair,
  FileText,
  Wifi,
  WifiOff,
  Volume2,
  VolumeX,
  RefreshCw,
  Clock,
  Sliders,
  Check,
  Edit2,
  Scale,
  UtensilsCrossed,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  Sparkles,
  History,
  ChefHat,
  RotateCcw,
  RotateCw,
  Tag,
  Percent,
  LayoutGrid,
  Zap,
  Monitor,
  LogOut,
  ExternalLink,
  PhoneCall
} from 'lucide-react';
import { MenuItem, Category, Order, SiteSettings, Driver } from '../types';
import { ElectronicInvoiceModal } from './ElectronicInvoiceModal';
import { KitchenTicketModal } from './KitchenTicketModal';
import { POSTerminalModal } from './POSTerminalModal';
import { CashierPaymentModal, PaymentCompletionDetails } from './CashierPaymentModal';
import { DigitalScaleModal } from './DigitalScaleModal';
import { soundEngine } from '../lib/soundEffects';
import { useOperationalTheme } from '../context/OperationalThemeContext';
import { POSCatalog } from './pos/POSCatalog';
import { POSBill } from './pos/POSBill';
import { POSTablesGrid } from './pos/POSTablesGrid';
import { POSDeliveryDrawer } from './pos/POSDeliveryDrawer';
import { CashierDeliveryDriverAssignModal } from './pos/CashierDeliveryDriverAssignModal';
import { AiPhoneCallAgentModal } from './AiPhoneCallAgentModal';
import { triggerThermalPrint, exportReceiptToPDF, formatReceiptText } from '../utils/thermalPrinter';
import { BluetoothScaleManager } from './BluetoothScaleManager';
import { triggerHapticFeedback } from '../utils/haptic';
import { findCustomerByPhone, saveOrUpdateCustomerCRM } from '../utils/customerCrm';
import { db, auth, isVerifiedSuperAdminUser, handleFirestoreError, isQuotaExceeded } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where, limit } from 'firebase/firestore';
import { PWAInstallButton } from './ui/PWAInstallButton';

interface POSViewProps {
  menuItems: MenuItem[];
  categories: Category[];
  siteSettings: SiteSettings;
  orders: Order[];
  drivers?: Driver[];
  onLoadActiveTableToPOS: (order: Order) => void;
  onSubmitPOSOrder: (
    targetType: 'kitchen' | 'direct' | 'direct_and_print',
    table: string,
    cart: { item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[],
    discount: number,
    paymentMethod: string,
    customerData?: { name: string; phone: string; address: string },
    paymentCategory?: 'cash' | 'pos_terminal' | 'iban_transfer' | 'online_qr',
    transactionReferenceId?: string,
    posTerminalDetails?: any
  ) => void;
  onAssignDriverToOrder?: (orderId: string, driverName: string) => void;
  onConfirmDeliveryPaymentAndHandover?: (orderId: string) => void;
  onSettleDriverCash?: (driverName: string) => void;
  onUpdateOrderStatus?: (orderId: string, status: 'preparing' | 'ready' | 'served' | 'delivered') => void;
  onDeleteOrder?: (orderId: string) => void;
  onNavigateView?: (view: any) => void;
  onLogout?: () => void;
  onRefreshOrders?: () => Promise<void>;
  slug?: string;
}

export const POSView: React.FC<POSViewProps> = ({
  menuItems = [],
  categories = [],
  siteSettings,
  orders = [],
  drivers = [],
  slug,
  onLoadActiveTableToPOS,
  onSubmitPOSOrder,
  onAssignDriverToOrder,
  onConfirmDeliveryPaymentAndHandover,
  onSettleDriverCash,
  onUpdateOrderStatus,
  onDeleteOrder,
  onNavigateView,
  onLogout,
  onRefreshOrders,
}) => {
  const { theme } = useOperationalTheme();

  const currentSlug = slug || (() => {
    try {
      const match = window.location.pathname.match(/\/m\/qr\/([^/]+)/);
      if (match) return match[1];
      const params = new URLSearchParams(window.location.search);
      return params.get('slug') || params.get('store') || 'demo-master';
    } catch {
      return 'demo-master';
    }
  })();

  // 🔄 POS Auto-Refresh Polling and Countdown Timer (30s)
  const [autoRefresh, setAutoRefresh] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('garson_pos_auto_refresh');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [isPolling, setIsPolling] = useState<boolean>(false);

  const handlePollRefresh = async () => {
    if (isPolling) return;
    setIsPolling(true);
    try {
      if (onRefreshOrders) {
        await onRefreshOrders();
      }
    } catch (err) {
      console.error('POS auto-refresh error:', err);
    } finally {
      setIsPolling(false);
      setSecondsLeft(30);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('garson_pos_auto_refresh', autoRefresh ? 'true' : 'false');
    } catch {}

    if (!autoRefresh) {
      setSecondsLeft(30);
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          handlePollRefresh();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoRefresh]);

  const handleExitPOS = () => {
    if (onLogout) {
      onLogout();
    } else if (onNavigateView) {
      onNavigateView('admin');
    } else {
      window.location.href = '/';
    }
  };

  // Core POS State
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [orderType, setOrderType] = useState<'takeaway' | 'dinein' | 'delivery'>('takeaway');
  const [selectedTable, setSelectedTable] = useState<string>('سفري / Takeaway');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [posCart, setPosCart] = useState<{ item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('نقداً');
  const [mobileActiveTab, setMobileActiveTab] = useState<'catalog' | 'cart'>('catalog');
  const [isCategoriesDrawerOpen, setIsCategoriesDrawerOpen] = useState<boolean>(false);
  const [isDeliveryDrawerOpen, setIsDeliveryDrawerOpen] = useState<boolean>(false);

  // Kitchen Ready Delivery Orders & Driver Assignment State (إشعار جاهزية التوصيل من المطبخ)
  const [readyDeliveryAlertOrder, setReadyDeliveryAlertOrder] = useState<Order | null>(null);
  const [isDriverAssignModalOpen, setIsDriverAssignModalOpen] = useState<boolean>(false);
  const seenReadyDeliveryOrdersRef = useRef<Set<string>>(new Set());

  // Real-time listener for kitchen delivery ready custom events
  useEffect(() => {
    const handleKitchenDeliveryReady = (e: any) => {
      const target = e.detail?.order || orders.find(o => o.id === e.detail?.orderId);
      if (target && !target.assignedDriver) {
        setReadyDeliveryAlertOrder(target);
        setIsDriverAssignModalOpen(true);
      }
    };
    window.addEventListener('kitchen-delivery-ready', handleKitchenDeliveryReady);
    return () => window.removeEventListener('kitchen-delivery-ready', handleKitchenDeliveryReady);
  }, [orders]);

  // Auto-detect when an order in `orders` transitions to 'ready' without an assigned driver
  useEffect(() => {
    const newlyReady = orders.find(o => 
      (o.type === 'توصيل' || (o.type as string) === 'delivery') &&
      o.status === 'ready' &&
      !o.assignedDriver &&
      !seenReadyDeliveryOrdersRef.current.has(o.id)
    );
    if (newlyReady) {
      seenReadyDeliveryOrdersRef.current.add(newlyReady.id);
      setReadyDeliveryAlertOrder(newlyReady);
      setIsDriverAssignModalOpen(true);
    }
  }, [orders]);

  // Orders finished in the kitchen awaiting driver assignment
  const unassignedReadyDeliveryOrders = orders.filter(o => 
    (o.type === 'توصيل' || (o.type as string) === 'delivery') &&
    o.status === 'ready' &&
    !o.assignedDriver
  );

  // Delivery Customer Details
  const [custName, setCustName] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('');
  const [custAddress, setCustAddress] = useState<string>('');
  const [isLoyalCustomer, setIsLoyalCustomer] = useState<boolean>(false);

  // Auto-detect CRM returning loyal customer
  useEffect(() => {
    if (custPhone && custPhone.trim().length >= 5) {
      const found = findCustomerByPhone(custPhone);
      if (found) {
        setIsLoyalCustomer(true);
        if (!custName || custName === 'عميل دائم' || custName === 'عميل كريم') {
          setCustName(found.name);
        }
        if (!custAddress && found.address) {
          setCustAddress(found.address);
        }
      } else {
        setIsLoyalCustomer(false);
      }
    } else {
      setIsLoyalCustomer(false);
    }
  }, [custPhone]);

  // Modifiers & Customization
  const [modifyingItem, setModifyingItem] = useState<{
    item: MenuItem;
    cartIndex?: number;
    modifiers: string[];
    notes: string;
  } | null>(null);

  // Modals & Panels
  const [isFloorMapModalOpen, setIsFloorMapModalOpen] = useState<boolean>(false);
  const [isKitchenOrdersModalOpen, setIsKitchenOrdersModalOpen] = useState<boolean>(false);
  const [showPaymentArchiveModal, setShowPaymentArchiveModal] = useState<boolean>(false);
  const [isCheckoutPaymentModalOpen, setIsCheckoutPaymentModalOpen] = useState<boolean>(false);
  const [isTerminalModalOpen, setIsTerminalModalOpen] = useState<boolean>(false);
  const [isScaleModalOpen, setIsScaleModalOpen] = useState<boolean>(false);
  const [isBluetoothScaleSidebarOpen, setIsBluetoothScaleSidebarOpen] = useState<boolean>(false);
  const [isKitchenTicketModalOpen, setIsKitchenTicketModalOpen] = useState<boolean>(false);
  const [ticketOrder, setTicketOrder] = useState<Order | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState<boolean>(false);
  const [invoiceModalOrder, setInvoiceModalOrder] = useState<Order | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [printReceiptData, setPrintReceiptData] = useState<any | null>(null);
  const [selectedPrinter, setSelectedPrinter] = useState<string>(() => {
    try {
      return localStorage.getItem('pos_default_printer') || 'cashier_main';
    } catch {
      return 'cashier_main';
    }
  });

  // System & Environment State
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('garson_pos_muted') === 'true';
    } catch {
      return false;
    }
  });

  // Alerts & Notifications
  const [loadedNotice, setLoadedNotice] = useState<string | null>(null);
  const [outOfStockWarning, setOutOfStockWarning] = useState<string | null>(null);
  const [driverHandoverAlert, setDriverHandoverAlert] = useState<{ driverName: string; orderId: string; amount: number } | null>(null);
  const [aiPhoneOrderAlert, setAiPhoneOrderAlert] = useState<{
    orderId: string;
    customerName: string;
    customerPhone: string;
    amount: number;
  } | null>(null);
  const [showAiPhoneSimulator, setShowAiPhoneSimulator] = useState<boolean>(false);
  const knownDeliveredOrdersRef = React.useRef<Set<string>>(new Set());
  const knownAiPhoneOrdersRef = React.useRef<Set<string>>(new Set());
  const isInitialLoadRef = React.useRef<boolean>(true);

  // 📱 WhatsApp Web POS Drawer & Parser States
  const [isWhatsAppWebDrawerOpen, setIsWhatsAppWebDrawerOpen] = useState<boolean>(false);
  const [whatsAppActiveTab, setWhatsAppActiveTab] = useState<'chat' | 'parser' | 'embed'>('chat');
  const [whatsAppPhoneInput, setWhatsAppPhoneInput] = useState<string>('');
  const [whatsAppCustomText, setWhatsAppCustomText] = useState<string>('');
  const [whatsAppMessageInput, setWhatsAppMessageInput] = useState<string>('');

  // 📋 Unified All Orders (POS + Tablet + Delivery) Modal & Search States
  const [isAllOrdersModalOpen, setIsAllOrdersModalOpen] = useState<boolean>(false);
  const [allOrdersTab, setAllOrdersTab] = useState<'all' | 'pos' | 'waiter' | 'delivery'>('all');
  const [allOrdersSearch, setAllOrdersSearch] = useState<string>('');
  const [allOrdersStatusFilter, setAllOrdersStatusFilter] = useState<'active' | 'all'>('active');

  const parseWhatsAppMessage = (text: string) => {
    if (!text || !text.trim()) {
      showAppToast('الرجاء لصق نص الرسالة أولاً', 'warning');
      return;
    }

    const lines = text.split('\n');
    const matchedItems: { item: MenuItem; qty: number; notes?: string }[] = [];

    const convertArabicNumerals = (str: string) => {
      const numerals: Record<string, string> = {
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
        '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
      };
      return str.replace(/[٠-٩]/g, d => numerals[d] || d);
    };

    lines.forEach(line => {
      if (!line.trim()) return;

      const normalizedLine = convertArabicNumerals(line.toLowerCase().trim());
      
      let bestMatch: MenuItem | null = null;
      let maxMatchLength = 0;

      menuItems.forEach(menuItem => {
        const itemName = menuItem.name.toLowerCase();
        if (normalizedLine.includes(itemName)) {
          if (itemName.length > maxMatchLength) {
            maxMatchLength = itemName.length;
            bestMatch = menuItem;
          }
        }
      });

      if (bestMatch) {
        const matchNum = normalizedLine.match(/\d+/);
        let qty = 1;
        if (matchNum) {
          qty = parseInt(matchNum[0], 10);
        }
        if (qty <= 0) qty = 1;

        matchedItems.push({
          item: bestMatch,
          qty,
          notes: 'مستورد من الواتساب ⚡'
        });
      }
    });

    if (matchedItems.length > 0) {
      setPosCart(prev => {
        const updated = [...prev];
        matchedItems.forEach(matched => {
          const existingIdx = updated.findIndex(c => c.item.id === matched.item.id);
          if (existingIdx !== -1) {
            updated[existingIdx].qty += matched.qty;
          } else {
            updated.push({
              item: matched.item,
              qty: matched.qty,
              notes: matched.notes,
              modifiers: []
            });
          }
        });
        return updated;
      });

      try {
        soundEngine.playSuccess();
      } catch {}

      setLoadedNotice(`⚡ تم بنجاح تحليل الرسالة وتنزيل ${matchedItems.length} أطباق في سلة الكاشير!`);
      setTimeout(() => setLoadedNotice(null), 4000);
      setIsWhatsAppWebDrawerOpen(false);
      setWhatsAppMessageInput('');
    } else {
      showAppToast('⚠️ لم يتم العثور على أطباق مطابقة في نص الرسالة. يرجى التأكد من كتابة أسماء الأطباق تماماً كما هي في منيو الكاشير.', 'warning', 4000);
    }
  };

  // Monitor orders prop for real-time driver handover alert
  useEffect(() => {
    if (!orders || orders.length === 0) return;

    if (isInitialLoadRef.current) {
      orders.forEach((o) => {
        if (o?.status === 'delivered') {
          knownDeliveredOrdersRef.current.add(o.id);
        }
      });
      isInitialLoadRef.current = false;
      return;
    }

    orders.forEach((o) => {
      // 1. Detection of AI Phone Voice Orders
      if (o && (o.orderSource === 'ai_phone_call' || o.isAiPhoneOrder)) {
        if (!knownAiPhoneOrdersRef.current.has(o.id)) {
          knownAiPhoneOrdersRef.current.add(o.id);
          const cName = o.customerName || 'عميل اتصال';
          const cPhone = o.customerPhone || '';
          const amt = o.total || o.totalAmountTL || 0;

          setAiPhoneOrderAlert({
            orderId: o.id,
            customerName: cName,
            customerPhone: cPhone,
            amount: amt
          });

          if (!isSoundMuted) {
            soundEngine.playNewOrderSound();
            soundEngine.playCashRegisterSound();
            soundEngine.speakArabic(`طلب هاتفي آلي جديد وارد من المساعد الصوتي بقيمة ${amt} ليرة`);
          }

          setTimeout(() => {
            setAiPhoneOrderAlert(null);
          }, 14000);
        }
      }

      // 2. Detection of Driver Deliveries
      if (o && o.type === 'توصيل' && o.status === 'delivered') {
        if (!knownDeliveredOrdersRef.current.has(o.id)) {
          knownDeliveredOrdersRef.current.add(o.id);

          const driverName = o.assignedDriver || o.deliveredByDriverName || 'سائق التوصيل';
          const amount = o.total || 0;

          setDriverHandoverAlert({
            driverName,
            orderId: o.id,
            amount
          });

          if (!isSoundMuted) {
            soundEngine.playCashRegisterSound();
            soundEngine.speakArabic(`الكابتن ${driverName} سلّم الطلب رقم ${o.id} وتسلّم المبلغ بنجاح`);
          }

          setTimeout(() => {
            setDriverHandoverAlert(null);
          }, 8000);
        }
      }
    });
  }, [orders, isSoundMuted]);

  // Firestore Real-time listener for instant handover alerts (scoped to authorized user)
  useEffect(() => {
    if (!db || isQuotaExceeded()) return;

    let unsubOrders = () => {};
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubOrders();
      unsubOrders = () => {};
      const isAdmin = isVerifiedSuperAdminUser(user);
      if (!user || (!isAdmin && !user.emailVerified) || isQuotaExceeded()) return;

      try {
        const ordersQuery = isAdmin
          ? query(collection(db, 'orders'), limit(150))
          : query(collection(db, 'orders'), where('ownerUid', '==', user.uid), limit(150));
        unsubOrders = onSnapshot(
          ordersQuery,
          (snapshot) => {
            snapshot.docChanges().forEach((change) => {
              if (change.type === 'modified' || change.type === 'added') {
                const data = change.doc.data() as Order;
                const orderId = data?.id || change.doc.id;

                if (data && data.type === 'توصيل' && data.status === 'delivered') {
                  if (!knownDeliveredOrdersRef.current.has(orderId)) {
                    knownDeliveredOrdersRef.current.add(orderId);

                    if (!isInitialLoadRef.current) {
                      const driverName = data.assignedDriver || data.deliveredByDriverName || 'سائق التوصيل';
                      const amount = data.total || 0;

                      setDriverHandoverAlert({
                        driverName,
                        orderId,
                        amount
                      });

                      if (!isSoundMuted) {
                        soundEngine.playCashRegisterSound();
                        soundEngine.speakArabic(`الكابتن ${driverName} سلّم الطلب رقم ${orderId} وتسلّم المبلغ بنجاح`);
                      }

                      setTimeout(() => {
                        setDriverHandoverAlert(null);
                      }, 8000);
                    }
                  }
                }
              }
            });
          },
          (err) => {
            handleFirestoreError(err, 'POSView handover alert', 'orders');
            if (isQuotaExceeded()) unsubOrders();
          }
        );
      } catch (e) {
        handleFirestoreError(e, 'POSView handover alert init', 'orders');
      }
    });

    return () => {
      unsubAuth();
      unsubOrders();
    };
  }, [isSoundMuted]);

  const [posLiveClock, setPosLiveClock] = useState<string>(() =>
    new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => {
    try {
      const q = JSON.parse(localStorage.getItem('offline_pos_orders_queue') || '[]');
      return Array.isArray(q) ? q.length : 0;
    } catch {
      return 0;
    }
  });

  // Table Configuration
  const totalTableCount = siteSettings?.totalTables || 25;
  const allTables = useMemo(
    () => Array.from({ length: totalTableCount }, (_, i) => `طاولة ${i + 1}`),
    [totalTableCount]
  );

  // Active Orders Breakdown
  // 1. Hall Dining Tables: Unique occupied tables with active orders (matches Waiter Tablet view 100%)
  const occupiedTablesList = useMemo(() => {
    const tableSet = new Set<string>();
    (orders || []).forEach((o) => {
      const isHallTable = o?.type === 'صالة' || (o?.type as any) === 'dinein' || (o?.table && o?.table.startsWith('طاولة'));
      const isActive = o?.status !== 'delivered' && o?.status !== 'cancelled' && (o?.status === 'pending' || o?.status === 'preparing' || o?.status === 'ready' || o?.status === 'served');
      if (isHallTable && isActive && o.table) {
        tableSet.add(o.table);
      }
    });
    return Array.from(tableSet);
  }, [orders]);
  const occupiedTablesCount = occupiedTablesList.length;

  const activeTableOrders = useMemo(
    () => (orders || []).filter((o) => {
      const isHall = o?.type === 'صالة' || (o?.type as any) === 'dinein' || (o?.table && o?.table.startsWith('طاولة'));
      const isActive = o?.status !== 'delivered' && o?.status !== 'cancelled';
      return isHall && isActive;
    }),
    [orders]
  );

  // 2. Active Kitchen Orders: Orders currently in kitchen (preparing, ready, or pending)
  const activeKitchenOrders = useMemo(
    () => (orders || []).filter((o) => o?.status === 'preparing' || o?.status === 'ready' || o?.status === 'pending'),
    [orders]
  );

  // 3. Delivery Active Orders: Only pending, preparing, ready, or on-the-way (excludes delivered/cancelled)
  const activeDeliveryOrdersList = useMemo(
    () => (orders || []).filter((o) => {
      const isDeliv = o?.type === 'توصيل' || (o?.type as any) === 'delivery' || (o?.table && o.table.includes('توصيل'));
      const isActive = o?.status !== 'delivered' && o?.status !== 'cancelled';
      return isDeliv && isActive;
    }),
    [orders]
  );
  const activeDeliveryOrdersCount = activeDeliveryOrdersList.length;

  // 4. POS Takeaway Active Orders
  const activePosOrdersList = useMemo(
    () => (orders || []).filter((o) => {
      const isTakeaway = o?.type === 'سفري' || o?.table?.includes('سفري') || (o?.type as any) === 'takeaway' || (!o?.type && !o?.table?.startsWith('طاولة') && !o?.table?.includes('توصيل'));
      const isActive = o?.status !== 'delivered' && o?.status !== 'cancelled';
      return isTakeaway && isActive;
    }),
    [orders]
  );

  // 5. Total Active Orders across all sources (Hall + Delivery + POS)
  const activeOrdersList = useMemo(
    () => (orders || []).filter((o) => o?.status !== 'delivered' && o?.status !== 'cancelled'),
    [orders]
  );
  const totalActiveOrdersCount = activeOrdersList.length;
  const totalAllOrdersCount = (orders || []).length;

  const deliveredOrders = useMemo(() => (orders || []).filter((o) => o?.status === 'delivered'), [orders]);

  // Unified Orders Categorization (POS + Tablet + Delivery) filtered by status selection
  const posOrdersList = useMemo(
    () => (orders || []).filter((o) => {
      const isPos = o?.type === 'سفري' || o?.table?.includes('سفري') || (o?.type as any) === 'takeaway' || (!o?.type && !o?.table?.startsWith('طاولة') && !o?.table?.includes('توصيل'));
      if (allOrdersStatusFilter === 'active') {
        return isPos && o?.status !== 'delivered' && o?.status !== 'cancelled';
      }
      return isPos;
    }),
    [orders, allOrdersStatusFilter]
  );
  const waiterOrdersList = useMemo(
    () => (orders || []).filter((o) => {
      const isWaiter = o?.type === 'صالة' || o?.table?.startsWith('طاولة') || (o?.type as any) === 'dinein';
      if (allOrdersStatusFilter === 'active') {
        return isWaiter && o?.status !== 'delivered' && o?.status !== 'cancelled';
      }
      return isWaiter;
    }),
    [orders, allOrdersStatusFilter]
  );
  const deliveryOrdersList = useMemo(
    () => (orders || []).filter((o) => {
      const isDeliv = o?.type === 'توصيل' || o?.table?.includes('توصيل') || (o?.type as any) === 'delivery';
      if (allOrdersStatusFilter === 'active') {
        return isDeliv && o?.status !== 'delivered' && o?.status !== 'cancelled';
      }
      return isDeliv;
    }),
    [orders, allOrdersStatusFilter]
  );

  const filteredUnifiedOrders = useMemo(() => {
    return (orders || []).filter((o) => {
      if (allOrdersStatusFilter === 'active') {
        if (o?.status === 'delivered' || o?.status === 'cancelled') return false;
      }

      if (allOrdersTab === 'pos') {
        const isPos = o?.type === 'سفري' || o?.table?.includes('سفري') || (o?.type as any) === 'takeaway' || (!o?.type && !o?.table?.startsWith('طاولة') && !o?.table?.includes('توصيل'));
        if (!isPos) return false;
      } else if (allOrdersTab === 'waiter') {
        const isWaiter = o?.type === 'صالة' || o?.table?.startsWith('طاولة') || (o?.type as any) === 'dinein';
        if (!isWaiter) return false;
      } else if (allOrdersTab === 'delivery') {
        const isDelivery = o?.type === 'توصيل' || o?.table?.includes('توصيل') || (o?.type as any) === 'delivery';
        if (!isDelivery) return false;
      }

      if (allOrdersSearch.trim()) {
        const q = allOrdersSearch.toLowerCase().trim();
        const idMatch = (o.id || '').toString().toLowerCase().includes(q);
        const tableMatch = (o.table || '').toLowerCase().includes(q);
        const custNameMatch = (o.customerName || o.customer?.name || '').toLowerCase().includes(q);
        const custPhoneMatch = (o.customerPhone || o.customer?.phone || '').includes(q);
        const itemsMatch = (o.items || []).some(i => (i.name || '').toLowerCase().includes(q));
        return idMatch || tableMatch || custNameMatch || custPhoneMatch || itemsMatch;
      }
      return true;
    });
  }, [orders, allOrdersTab, allOrdersSearch, allOrdersStatusFilter]);

  // Live Clock Update
  useEffect(() => {
    const timer = setInterval(() => {
      setPosLiveClock(new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Track Network & Offline Queue
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleQueueChange = (e: any) => {
      if (e?.detail?.count !== undefined) {
        setOfflineQueueCount(e.detail.count);
      } else {
        try {
          const q = JSON.parse(localStorage.getItem('offline_pos_orders_queue') || '[]');
          setOfflineQueueCount(Array.isArray(q) ? q.length : 0);
        } catch {
          setOfflineQueueCount(0);
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('offline-pos-sync-change', handleQueueChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('offline-pos-sync-change', handleQueueChange);
    };
  }, []);

  // Update order type and table name
  const handleSelectOrderType = (type: 'takeaway' | 'dinein' | 'delivery') => {
    setOrderType(type);
    if (type === 'takeaway') {
      setSelectedTable('سفري / Takeaway');
    } else if (type === 'delivery') {
      setSelectedTable('توصيل خارجي / Delivery');
    } else if (type === 'dinein') {
      if (!selectedTable.startsWith('طاولة')) {
        setSelectedTable('طاولة 1');
      }
      setIsFloorMapModalOpen(true);
    }
  };

  // Sound Mute Toggle
  const toggleSoundMute = () => {
    const next = !isSoundMuted;
    setIsSoundMuted(next);
    try {
      localStorage.setItem('garson_pos_muted', next ? 'true' : 'false');
    } catch {}
  };

  // Filter Menu Items with Global Search Fallback
  const queryLower = searchQuery.trim().toLowerCase();
  const filteredItems = useMemo(() => {
    if (!queryLower) {
      return (menuItems || []).filter((item) => selectedCategory === 'all' || item.category === selectedCategory);
    }
    return (menuItems || []).filter((item) => {
      const nameMatch = (item.name || '').toLowerCase().includes(queryLower);
      const catMatch = (item.category || '').toLowerCase().includes(queryLower);
      const descMatch = item.desc ? item.desc.toLowerCase().includes(queryLower) : false;
      const priceMatch = item.price !== undefined ? item.price.toString().includes(queryLower) : false;
      return nameMatch || catMatch || descMatch || priceMatch;
    });
  }, [menuItems, selectedCategory, queryLower]);

  // Cart Calculations
  const subtotal = useMemo(
    () => posCart.reduce((sum, item) => sum + (item.item.price || 0) * (item.qty || 0), 0),
    [posCart]
  );
  const isTaxActive = useMemo(() => {
    if (siteSettings?.enableTax === false) return false;
    if (siteSettings?.enableTaxCalculation === false) return false;
    const rate = siteSettings?.taxPercentage ?? siteSettings?.taxRate ?? 15;
    return rate > 0;
  }, [siteSettings]);

  const effectiveTaxPercentage = useMemo(() => {
    if (!isTaxActive) return 0;
    return siteSettings?.taxPercentage ?? siteSettings?.taxRate ?? 15;
  }, [isTaxActive, siteSettings]);

  const taxRate = useMemo(() => {
    if (!isTaxActive || effectiveTaxPercentage <= 0) return 0;
    return effectiveTaxPercentage > 1 ? effectiveTaxPercentage / 100 : effectiveTaxPercentage;
  }, [isTaxActive, effectiveTaxPercentage]);

  const deliveryFeeAmount = useMemo(() => {
    return (orderType === 'delivery' && siteSettings?.enableDeliveryFee === true) ? (siteSettings.deliveryFee || 0) : 0;
  }, [orderType, siteSettings]);

  const tax = useMemo(() => isTaxActive ? Math.max(0, subtotal - discount) * taxRate : 0, [isTaxActive, subtotal, discount, taxRate]);
  const grandTotal = useMemo(() => Math.max(0, subtotal - discount + (isTaxActive ? tax : 0) + deliveryFeeAmount), [subtotal, discount, isTaxActive, tax, deliveryFeeAmount]);

  // 💾 LOCALSTORAGE AUTO-SAVE / RESTORE FOR POS CART
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem('menupro_pos_draft_cart_v1');
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed && Array.isArray(parsed.cart) && parsed.cart.length > 0) {
          setPosCart(parsed.cart);
          if (parsed.selectedTable) setSelectedTable(parsed.selectedTable);
          if (parsed.orderType) setOrderType(parsed.orderType);
          if (parsed.discount) setDiscount(parsed.discount);
          if (parsed.custName) setCustName(parsed.custName);
          if (parsed.custPhone) setCustPhone(parsed.custPhone);
          if (parsed.custAddress) setCustAddress(parsed.custAddress);
          setLoadedNotice(`💾 تم استعادة الطلب المحفوظ تلقائياً في السلة (${parsed.cart.length} أصناف)`);
          setTimeout(() => setLoadedNotice(null), 4000);
        }
      }
    } catch (e) {
      console.warn('Failed to restore POS draft cart from localStorage:', e);
    }
  }, []);

  useEffect(() => {
    try {
      if (posCart.length > 0) {
        const draft = {
          cart: posCart,
          selectedTable,
          orderType,
          discount,
          custName,
          custPhone,
          custAddress,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem('menupro_pos_draft_cart_v1', JSON.stringify(draft));
      } else {
        localStorage.removeItem('menupro_pos_draft_cart_v1');
      }
    } catch (e) {
      console.warn('Failed to auto-save POS draft cart to localStorage:', e);
    }
  }, [posCart, selectedTable, orderType, discount, custName, custPhone, custAddress]);

  // Lock scale weight directly to current selected item or cart
  const handleLockScaleWeightToCart = (weightKg: number, weightGrams: number) => {
    triggerHapticFeedback([40, 60, 40]);
    const targetItem = modifyingItem?.item || (posCart.length > 0 ? posCart[posCart.length - 1].item : (filteredItems[0] || menuItems[0]));
    if (!targetItem) return;

    handleApplyWeightedItem(targetItem, weightGrams, Number((targetItem.price * weightKg).toFixed(2)));
    setLoadedNotice(`⚖️ تم تثبيت الوزن (${weightKg.toFixed(3)} كغم) للصنف (${targetItem.name}) وإضافته للسلة بنجاح!`);
    setTimeout(() => setLoadedNotice(null), 4000);
  };

  // Add Item to Cart
  const handleAddToCart = (item: MenuItem) => {
    triggerHapticFeedback(20);
    if (item.status === 'out_of_stock') {
      setOutOfStockWarning(`⚠️ صنف (${item.name}) نفد من المطبخ حالياً وغير متاح للطلب.`);
      setTimeout(() => setOutOfStockWarning(null), 3500);
      return;
    }

    if (!isSoundMuted) {
      soundEngine.playAddToCartSound();
    }

    setPosCart((prev) => {
      const foundIndex = prev.findIndex(
        (p) => p.item.id === item.id && !p.notes && (!p.modifiers || p.modifiers.length === 0)
      );
      if (foundIndex > -1) {
        return prev.map((p, idx) => (idx === foundIndex ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  // Quantity Change
  const handleChangeQty = (index: number, delta: number) => {
    triggerHapticFeedback(15);
    if (!isSoundMuted) soundEngine.playRobotChirp(720, 0.04);
    setPosCart((prev) => {
      return prev
        .map((p, idx) => {
          if (idx === index) {
            const newQty = p.qty + delta;
            return newQty > 0 ? { ...p, qty: newQty } : null;
          }
          return p;
        })
        .filter(Boolean) as { item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[];
    });
  };

  // Remove Item
  const handleRemoveItem = (index: number) => {
    triggerHapticFeedback(20);
    if (!isSoundMuted) soundEngine.playRobotChirp(480, 0.05);
    setPosCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Clear Cart
  const handleClearCart = async () => {
    triggerHapticFeedback(30);
    if (posCart.length === 0) return;
    const confirmed = await requestConfirmDialog({
      message: 'هل تريد بالتأكيد إفراغ السلة الحالية بالكامل؟',
      danger: true,
    });
    if (confirmed) {
      setPosCart([]);
      setDiscount(0);
      try {
        localStorage.removeItem('menupro_pos_draft_cart_v1');
      } catch {}
    }
  };

  // Load Order to POS
  const handleLoadTable = (order: Order) => {
    setSelectedTable(order.table);
    if (order.table.includes('سفري')) {
      setOrderType('takeaway');
    } else if (order.table.includes('توصيل')) {
      setOrderType('delivery');
      if (order.customerName) setCustName(order.customerName);
      if (order.customerPhone) setCustPhone(order.customerPhone);
    } else {
      setOrderType('dinein');
    }

    const loadedCart = order.items.map((i) => {
      const match = menuItems.find((m) => m.name === i.name) || {
        id: Math.floor(Math.random() * 1000000),
        name: i.name,
        price: i.price,
        category: i.category || 'all',
        desc: '',
        icon: '🍽️',
        status: 'available',
      };
      return { item: match, qty: i.qty, notes: i.notes, modifiers: i.modifiers };
    });

    setPosCart(loadedCart);
    setLoadedNotice(`✅ تم استدعاء فاتورة (${order.table}) المفتوحة بنجاح - المجموع: ${(order.total || 0).toFixed(2)} ${siteSettings.currency}`);
    setTimeout(() => setLoadedNotice(null), 4000);

    if (onLoadActiveTableToPOS) {
      onLoadActiveTableToPOS(order);
    }
    setIsFloorMapModalOpen(false);
  };

  // Apply Weight from Digital Scale
  const handleApplyWeightedItem = (item: MenuItem, weightGrams: number, calculatedPrice: number) => {
    const weightLabel = weightGrams >= 1000 ? `${(weightGrams / 1000).toFixed(3)} كجم` : `${weightGrams} غرام`;
    const weightedItem: MenuItem = {
      ...item,
      id: Number(item.id + '' + Math.floor(Math.random() * 9000 + 1000)),
      name: `${item.name} (${weightLabel})`,
      price: calculatedPrice,
    };

    setPosCart((prev) => [
      ...prev,
      {
        item: weightedItem,
        qty: 1,
        notes: `وزن دقيق بالميزان: ${weightLabel}`,
        modifiers: [`⚖️ ${weightLabel}`],
      },
    ]);
  };

  // Modifiers Save
  const handleSaveModifiers = (modifiers: string[], notes: string) => {
    if (!modifyingItem) return;
    if (modifyingItem.cartIndex !== undefined) {
      setPosCart((prev) =>
        prev.map((p, idx) => (idx === modifyingItem.cartIndex ? { ...p, modifiers, notes } : p))
      );
    } else {
      setPosCart((prev) => [...prev, { item: modifyingItem.item, qty: 1, modifiers, notes }]);
    }
    setModifyingItem(null);
  };

  // Submit Order
  const handleSubmit = (
    targetType: 'kitchen' | 'direct' | 'direct_and_print',
    customPaymentMethod?: string,
    pCategory?: 'cash' | 'pos_terminal' | 'iban_transfer' | 'online_qr',
    txnRef?: string,
    posDetails?: any
  ) => {
    if (posCart.length === 0) return;

    if (custPhone && custPhone.trim()) {
      saveOrUpdateCustomerCRM({
        name: custName || 'عميل كريم',
        phone: custPhone,
        address: custAddress,
      });
    }

    const chosenMethod = customPaymentMethod || paymentMethod;
    const resolvedCategory =
      pCategory ||
      (chosenMethod.includes('نقداً') || chosenMethod.includes('كاش')
        ? 'cash'
        : chosenMethod.includes('ماكينة') || chosenMethod.includes('بطاقة') || chosenMethod.includes('POS')
        ? 'pos_terminal'
        : chosenMethod.includes('آيبان') || chosenMethod.includes('تحويل')
        ? 'iban_transfer'
        : 'cash');
    const resolvedRef =
      txnRef || (resolvedCategory === 'pos_terminal' ? `TXN-POS-${Date.now().toString().slice(-8)}` : undefined);

    const snapshotData = {
      cart: [...posCart],
      table: selectedTable,
      subtotal,
      discount,
      tax,
      grandTotal,
      paymentMethod: chosenMethod,
      date: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
    };

    onSubmitPOSOrder(
      targetType,
      selectedTable,
      posCart,
      discount,
      chosenMethod,
      selectedTable.includes('توصيل') ? { name: custName, phone: custPhone, address: custAddress } : undefined,
      resolvedCategory,
      resolvedRef,
      posDetails
    );

    if (targetType === 'kitchen') {
      setLoadedNotice(`🍳 تم إرسال الطلب (${selectedTable}) إلى شاشة المطبخ (KDS) بنجاح!`);
      if (!isSoundMuted) soundEngine.playNewOrderSound();
      setTimeout(() => setLoadedNotice(null), 4000);
    } else if (targetType === 'direct_and_print' || siteSettings.autoPrintReceiptOnPay) {
      setPrintReceiptData(snapshotData);
      setIsPrintModalOpen(true);
      setLoadedNotice(`🖨️ تم تجهيز وإرسال الفاتورة الحرارية (${selectedTable}) للطباعة بنجاح!`);
      if (!isSoundMuted) soundEngine.playCashRegisterSound();
      setTimeout(() => {
        triggerThermalPrint('thermal-receipt-printable');
      }, 200);
      setTimeout(() => setLoadedNotice(null), 4000);
    } else if (targetType === 'direct') {
      setLoadedNotice(`⚡ تم إكمال وتسوية الدفع بنجاح (${chosenMethod}) - ${grandTotal.toFixed(2)} ${siteSettings.currency || '₺'}`);
      if (!isSoundMuted) soundEngine.playCashRegisterSound();
      setTimeout(() => setLoadedNotice(null), 4000);
    }

    setPosCart([]);
    setDiscount(0);
    setCustName('');
    setCustPhone('');
    setCustAddress('');
  };

  // Cashier Payment Confirmation
  const handleCashierPaymentModalConfirm = (details: PaymentCompletionDetails) => {
    handleSubmit(
      siteSettings.autoPrintReceiptOnPay ? 'direct_and_print' : 'direct',
      details.paymentMethod,
      details.paymentCategory,
      details.transactionReferenceId,
      details.posTerminalDetails
    );
    setIsCheckoutPaymentModalOpen(false);
  };

  return (
    <div className="w-full h-screen max-h-screen overflow-hidden flex flex-col font-cairo bg-white text-slate-800 select-none dir-rtl pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full h-full flex flex-col min-h-0 flex-1 overflow-hidden">
        {/* ⚠️ NOTICES & BANNERS */}
        {/* 📞 AI VOICE PHONE AGENT ORDER ALERT (إشعار طلب هاتفي آلي وارد باللون الأخضر البارز) */}
        {aiPhoneOrderAlert && (
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-4 py-3.5 text-xs sm:text-sm font-black flex items-center justify-between shadow-2xl border-b-4 border-amber-300 animate-pulse shrink-0 z-50 font-cairo">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white text-emerald-700 flex items-center justify-center text-xl shrink-0 shadow-lg">
                📞
              </div>
              <div>
                <div className="text-[11px] text-amber-200 font-extrabold flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-300 animate-ping"></span>
                  <span>طلب مكالمة هاتفية آلية وارد من المساعد الصوتي (AI Voice Phone Order)!</span>
                </div>
                <p className="text-white font-extrabold text-xs sm:text-base mt-0.5">
                  👉 📞 طلب هاتفي آلي جديد وارد من المساعد الصوتي! [{aiPhoneOrderAlert.customerName} {aiPhoneOrderAlert.customerPhone ? `/ ${aiPhoneOrderAlert.customerPhone}` : ''}] بقيمة <span className="text-amber-300 font-mono bg-emerald-800/90 px-2 py-0.5 rounded-lg border border-emerald-400">{aiPhoneOrderAlert.amount.toFixed(2)} ₺</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const ord = orders.find(o => o.id === aiPhoneOrderAlert.orderId);
                  if (ord) onLoadActiveTableToPOS(ord);
                  setAiPhoneOrderAlert(null);
                }}
                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black shadow-md cursor-pointer transition active:scale-95"
              >
                معاينة الطلب في الكاشير 📋
              </button>
              <button
                type="button"
                onClick={() => setAiPhoneOrderAlert(null)}
                className="p-1.5 bg-emerald-800/80 hover:bg-emerald-900 rounded-xl text-white text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {driverHandoverAlert && (
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-4 py-3 text-xs sm:text-sm font-black flex items-center justify-between shadow-xl border-b-2 border-amber-300 animate-pulse shrink-0 z-50 font-cairo">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-white text-emerald-700 flex items-center justify-center text-xl shrink-0 shadow-md">
                🛵
              </div>
              <div>
                <div className="text-[11px] text-amber-200 font-extrabold flex items-center gap-1">
                  <span>تنبيه تسليم طلبيّة وتسلّم مبلغ مباشر COD!</span>
                  <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping"></span>
                </div>
                <p className="text-white font-extrabold text-xs sm:text-sm">
                  🛵 الكابتن <span className="text-amber-300 underline font-black">{driverHandoverAlert.driverName}</span> سلّم الطلب <span className="font-mono bg-emerald-800 px-1.5 py-0.5 rounded text-amber-200">#{driverHandoverAlert.orderId}</span> وتسلّم المبلغ <span className="font-mono text-amber-300">{driverHandoverAlert.amount.toFixed(2)} {siteSettings.currency || '₺'}</span> بنجاح!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDriverHandoverAlert(null)}
              className="p-1.5 bg-emerald-800/80 hover:bg-emerald-900 rounded-xl text-white text-xs font-bold transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
        {loadedNotice && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-xs animate-in slide-in-from-top-1 shrink-0 z-40">
            <span>{loadedNotice}</span>
            <button type="button" onClick={() => setLoadedNotice(null)} className="text-white/80 hover:text-white cursor-pointer">✕</button>
          </div>
        )}
        {outOfStockWarning && (
          <div className="bg-rose-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-xs animate-in slide-in-from-top-1 shrink-0 z-40">
            <span>{outOfStockWarning}</span>
            <button type="button" onClick={() => setOutOfStockWarning(null)} className="text-white/80 hover:text-white cursor-pointer">✕</button>
          </div>
        )}

        {/* 🖥️ TOP POS TERMINAL NAVBAR */}
        <header className="w-full bg-[#0d111a] border-b border-slate-800 px-2 sm:px-4 py-1.5 sm:py-2 text-white flex items-center justify-between gap-1.5 sm:gap-2 shadow-md z-30 shrink-0 overflow-x-auto no-scrollbar">
          {/* Start Section: Clock, Title, and Operational Badges */}
          <div className="flex items-center gap-1.5 text-xs font-bold shrink-0 overflow-x-auto no-scrollbar">
            {/* Live Clock Pill */}
            <div className="bg-white border border-slate-800 text-amber-400 font-mono px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1 shadow-inner shrink-0">
              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
              <span>{posLiveClock}</span>
            </div>

            {/* Restaurant Terminal Title */}
            <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white/80 border border-slate-800 text-slate-900 font-black text-xs shrink-0">
              <span className="truncate max-w-[90px] sm:max-w-[140px]">{siteSettings.brandName || 'Menu Pro'}</span>
              <span className="text-slate-500 hidden sm:inline">•</span>
              <span className="text-amber-400 hidden md:inline">POS Terminal</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            {/* Fresh Invoice / Reset Cart Button */}
            <button
              type="button"
              onClick={() => {
                setPosCart([]);
                setDiscount(0);
                setCustName('');
                setCustPhone('');
                setCustAddress('');
                localStorage.removeItem('menupro_pos_draft_cart_v1');
                setLoadedNotice('✨ تم بدء فاتورة كاشير جديدة وتنظيف السلة بنجاح!');
                setTimeout(() => setLoadedNotice(null), 3000);
              }}
              className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1 cursor-pointer transition active:scale-95 shrink-0"
              title="بدء فاتورة كاشير جديدة وتنظيف المسودة السابقة"
            >
              <RotateCcw className="w-3 h-3 text-rose-300" />
              <span>جديد 🔄</span>
            </button>

            {/* Connection Status Badge */}
            <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{isOnline ? 'متصل' : 'غير متصل'}</span>
            </div>

            {/* 🔄 POS Auto-Refresh with visual countdown timer */}
            <div className={`flex items-center gap-1 px-1.5 py-1 rounded-xl border text-[10px] sm:text-[11px] font-bold transition-all shrink-0 ${
              autoRefresh 
                ? 'bg-amber-950/20 border-amber-500/30 text-amber-300'
                : 'bg-white border-slate-800 text-slate-500'
            }`}>
              <button
                type="button"
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg transition-all active:scale-95 cursor-pointer ${
                  autoRefresh
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'bg-white hover:bg-slate-750 text-slate-600 font-bold'
                }`}
                title={autoRefresh ? "إيقاف التحديث تلقائي" : "تفعيل التحديث تلقائي"}
              >
                <RefreshCw className={`w-3 h-3 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: autoRefresh ? '2s' : undefined }} />
                <span>تلقائي</span>
              </button>

              {autoRefresh ? (
                <div className="flex items-center gap-0.5 font-mono text-[10px] sm:text-[11px] font-black shrink-0 px-1">
                  <Clock className="w-3 h-3 text-amber-400 animate-pulse" />
                  <span>{secondsLeft}ث</span>
                </div>
              ) : (
                <span className="text-[10px] opacity-75 font-normal px-1">متوقف</span>
              )}

              <button
                type="button"
                onClick={handlePollRefresh}
                disabled={isPolling}
                className={`p-0.5 rounded-md transition-all hover:bg-white/10 ${
                  isPolling ? 'animate-spin text-amber-400' : 'text-slate-600'
                }`}
                title="تحديث يدوي فوري الآن"
              >
                <RotateCw className="w-3 h-3" />
              </button>
            </div>

            {/* Kitchen Orders Counter Badge */}
            <button
              type="button"
              onClick={() => setIsKitchenOrdersModalOpen(true)}
              className="bg-white hover:bg-white border border-slate-800 text-slate-800 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shrink-0"
            >
              <ChefHat className="w-3 h-3 text-orange-400" />
              <span className="hidden sm:inline">المطبخ:</span>
              <span className="font-mono font-black text-amber-400">{activeKitchenOrders.length}</span>
            </button>

            {/* 📞 AI Voice Phone Agent Simulator Trigger Button */}
            <button
              type="button"
              onClick={() => setShowAiPhoneSimulator(true)}
              className="bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1 cursor-pointer transition shrink-0 active:scale-95"
              title="وكيل الرد الهاتفي الآلي (AI Voice Phone Agent) - تجربة واستقبال الطلبات"
            >
              <PhoneCall className="w-3 h-3 text-emerald-400 animate-pulse" />
              <span className="hidden sm:inline">هاتف AI</span>
            </button>

            {/* Hall Occupancy Ratio Badge */}
            <button
              type="button"
              onClick={() => setIsFloorMapModalOpen(true)}
              className="bg-white hover:bg-white border border-slate-800 text-slate-800 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shrink-0"
            >
              <Armchair className="w-3 h-3 text-amber-400" />
              <span className="hidden sm:inline">الصالة:</span>
              <span className="font-mono font-black text-amber-400">{occupiedTablesCount}/{totalTableCount}</span>
            </button>

            {/* Delivery Orders Drawer Button - إدارة الدلفري */}
            <button
              type="button"
              onClick={() => {
                if (unassignedReadyDeliveryOrders.length > 0) {
                  setReadyDeliveryAlertOrder(unassignedReadyDeliveryOrders[0]);
                  setIsDriverAssignModalOpen(true);
                } else {
                  setIsDeliveryDrawerOpen(true);
                }
              }}
              className={`border px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                unassignedReadyDeliveryOrders.length > 0
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 border-amber-300 text-slate-950 font-black shadow-md ring-2 ring-amber-300/50 animate-pulse'
                  : 'bg-cyan-950/80 hover:bg-cyan-900 border-cyan-800 text-cyan-200'
              }`}
              title="إدارة الدلفري ومتابعة طلبات وسائقي التوصيل"
            >
              <Bike className={`w-3.5 h-3.5 ${unassignedReadyDeliveryOrders.length > 0 ? 'text-slate-950' : 'text-cyan-400'}`} />
              <span className="hidden sm:inline">إدارة الدلفري:</span>
              <span className={`font-mono font-black ${unassignedReadyDeliveryOrders.length > 0 ? 'text-slate-950' : 'text-cyan-300'}`}>
                {activeDeliveryOrdersCount}
              </span>
              {unassignedReadyDeliveryOrders.length > 0 && (
                <span className="bg-red-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
                  <span className="animate-ping w-1.5 h-1.5 rounded-full bg-white inline-block"></span>
                  <span>{unassignedReadyDeliveryOrders.length} جاهز للسائق!</span>
                </span>
              )}
            </button>

            {/* 📋 Unified All Orders Counter Button */}
            <button
              type="button"
              onClick={() => setIsAllOrdersModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50 px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition active:scale-95 shadow-md shrink-0"
              title="عرض كل الطلبات الموحدة (POS + التابلت + التوصيل)"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-indigo-200" />
              <span>كل الطلبات:</span>
              <span className="font-mono bg-white/25 px-1.5 py-0.2 rounded-md font-black">{totalActiveOrdersCount}</span>
            </button>
          </div>

          {/* Left Section: Invoices, Scale & Sound Quick Buttons */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {siteSettings?.enableWhatsAppWebPOS !== false && (
              <button
                type="button"
                onClick={() => setIsWhatsAppWebDrawerOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500/40 px-2.5 py-1 rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer shrink-0 active:scale-95 shadow-md"
                title="فتح لوحة واتساب ويب ومحلل الرسائل الذكي"
              >
                <span>📱</span>
                <span className="hidden xs:inline">واتساب ويب الكاشير</span>
              </button>
            )}

            {/* 📲 Install POS as Standalone PWA App */}
            <PWAInstallButton variant="compact" label="تثبيت الكاشير" />

            {/* Sound Mute/Unmute */}
            <button
              type="button"
              onClick={toggleSoundMute}
              className={`p-1.5 rounded-xl border text-xs font-bold transition cursor-pointer shrink-0 ${
                isSoundMuted
                  ? 'bg-rose-950/40 text-rose-400 border-rose-800'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
              }`}
              title={isSoundMuted ? 'الصوت مكتوم - انقر لتفعيل التنبيهات' : 'الصوت مفعل - انقر للكتم'}
            >
              {isSoundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              id="btn-pos-top-header-invoices"
              type="button"
              onClick={() => setShowPaymentArchiveModal(true)}
              className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-2.5 py-1 rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Receipt className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">الفواتير</span>
            </button>

            {siteSettings?.enableWeightScale === true && (
              <button
                id="btn-pos-top-header-scale"
                type="button"
                onClick={() => setIsBluetoothScaleSidebarOpen(true)}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-2.5 py-1 rounded-xl text-xs transition flex items-center gap-1 cursor-pointer shadow-xs active:scale-95 shrink-0"
              >
                <Scale className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ميزان</span>
              </button>
            )}

            {/* 🚪 زر الخروج دائماً آخر عنصر في الطرف النهائي للشريط */}
            <button
              id="btn-pos-exit"
              type="button"
              onClick={handleExitPOS}
              className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs p-1.5 sm:p-2 rounded-xl shadow-md flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-400/40 shrink-0"
              title="الخروج من شاشة الكاشير والرجوع إلى لوحة التحكم"
              aria-label="الخروج من شاشة الكاشير وتسجيل الخروج"
            >
              <LogOut className="w-4 h-4 stroke-[2.5] shrink-0" />
            </button>
          </div>
        </header>

        {/* 🔔 URGENT BANNER: KITCHEN FINISHED DELIVERY ORDERS AWAITING DRIVER */}
        {unassignedReadyDeliveryOrders.length > 0 && (
          <div className="shrink-0 bg-gradient-to-r from-amber-500 via-orange-500 to-cyan-600 text-slate-950 px-3 py-2 flex items-center justify-between text-xs font-black shadow-lg border-b-2 border-amber-300 animate-in slide-in-from-top duration-200">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-600 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
              </span>
              <Bike className="w-4 h-4 text-slate-950 animate-bounce" />
              <span className="text-slate-950 font-black">
                🍳 إشعار من المطبخ: يوجد ({unassignedReadyDeliveryOrders.length}) طلب توصيل جاهز للتسليم الآن!
              </span>
              <span className="hidden md:inline bg-black/10 px-2 py-0.5 rounded-md font-mono text-[11px]">
                أحدث طلب: #{unassignedReadyDeliveryOrders[0].id.slice(-4)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setReadyDeliveryAlertOrder(unassignedReadyDeliveryOrders[0]);
                  setIsDriverAssignModalOpen(true);
                }}
                className="px-3.5 py-1 rounded-xl bg-white hover:bg-amber-50 text-amber-700 font-black text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <span>🚀 تحديد السائق الآن</span>
              </button>
            </div>
          </div>
        )}

        {/* 📱 Mobile Segment Tab Control (الأصناف والوجبات 🍽️ vs الفاتورة الحالية 🧾) */}
        <div className="md:hidden shrink-0 bg-[#0a0f1d] border-b border-slate-800 px-2.5 py-1.5 flex items-center gap-2 z-20">
          <button
            type="button"
            onClick={() => setMobileActiveTab('catalog')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer ${
              mobileActiveTab === 'catalog'
                ? 'bg-amber-500 text-slate-950 shadow-md ring-1 ring-amber-400'
                : 'bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <span>🍽️ الأصناف</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
              mobileActiveTab === 'catalog' ? 'bg-white text-slate-900 border border-slate-200' : 'bg-slate-700 text-slate-800'
            }`}>
              {menuItems.length}
            </span>
          </button>
          
          <button
            type="button"
            onClick={() => setMobileActiveTab('cart')}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer relative ${
              mobileActiveTab === 'cart'
                ? 'bg-amber-500 text-slate-950 shadow-md ring-1 ring-amber-400'
                : 'bg-white/90 text-slate-800 hover:bg-white'
            }`}
          >
            <span>🧾 الفاتورة</span>
            {posCart.length > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                mobileActiveTab === 'cart' ? 'bg-white text-slate-900 border border-slate-200' : 'bg-rose-500 text-white animate-pulse'
              }`}>
                {posCart.reduce((s, c) => s + c.qty, 0)}
              </span>
            )}
            <span className="text-[11px] font-mono font-bold">
              ({grandTotal.toFixed(2)} {siteSettings.currency || '₺'})
            </span>
          </button>
        </div>

        {/* 🍱 MAIN FIXED-HEIGHT WORKSPACE */}
        <div id="pos-main-workspace" className="flex-1 min-h-0 flex flex-row gap-2 sm:gap-2.5 p-1.5 sm:p-2.5 overflow-hidden w-full max-w-full">
          {/* RIGHT SIDE IN RTL: PRODUCT CATALOG & CATEGORIES & TABLES (70%) */}
          <POSCatalog
            categories={categories}
            menuItems={menuItems}
            filteredItems={filteredItems}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedTable={selectedTable}
            setSelectedTable={setSelectedTable}
            posCart={posCart}
            handleAddToCart={handleAddToCart}
            setModifyingItem={setModifyingItem}
            isCategoriesDrawerOpen={isCategoriesDrawerOpen}
            setIsCategoriesDrawerOpen={setIsCategoriesDrawerOpen}
            activeKitchenOrders={activeKitchenOrders}
            setIsKitchenOrdersModalOpen={setIsKitchenOrdersModalOpen}
            setShowPaymentArchiveModal={setShowPaymentArchiveModal}
            toggleSoundMute={toggleSoundMute}
            isSoundMuted={isSoundMuted}
            currency={siteSettings.currency || '₺'}
            mobileActiveTab={mobileActiveTab}
            handleSelectOrderType={handleSelectOrderType}
            setIsFloorMapModalOpen={setIsFloorMapModalOpen}
            allTables={allTables}
            activeTableOrders={activeTableOrders}
            handleLoadTable={handleLoadTable}
            orderType={orderType}
            setOrderType={setOrderType}
          />

          {/* LEFT SIDE IN RTL: ORDER BILL (30%) */}
          <POSBill
            posCart={posCart}
            selectedTable={selectedTable}
            orderType={orderType}
            subtotal={subtotal}
            discount={discount}
            setDiscount={setDiscount}
            tax={tax}
            grandTotal={grandTotal}
            enableTax={isTaxActive}
            taxPercentage={effectiveTaxPercentage}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            handleClearCart={handleClearCart}
            handleUpdateQty={handleChangeQty}
            handleRemoveFromCart={handleRemoveItem}
            setModifyingItem={setModifyingItem}
            setIsCheckoutPaymentModalOpen={setIsCheckoutPaymentModalOpen}
            handleSubmit={handleSubmit}
            setIsScaleModalOpen={setIsScaleModalOpen}
            setPrintReceiptData={setPrintReceiptData}
            setIsPrintModalOpen={setIsPrintModalOpen}
            custName={custName}
            setCustName={setCustName}
            custPhone={custPhone}
            setCustPhone={setCustPhone}
            custAddress={custAddress}
            setCustAddress={setCustAddress}
            currency={siteSettings.currency || '₺'}
            siteSettings={siteSettings}
            mobileActiveTab={mobileActiveTab}
            setMobileActiveTab={setMobileActiveTab}
            isLoyalCustomer={isLoyalCustomer}
          />
        </div>

        {/* 📱 Mobile Bottom Checkout Bar when on Catalog with Items */}
        {mobileActiveTab === 'catalog' && posCart.length > 0 && (
          <div className="md:hidden shrink-0 bg-white/95 backdrop-blur-md border-t border-slate-200 p-2 px-3.5 flex items-center justify-between text-slate-900 z-30 shadow-2xl animate-in slide-in-from-bottom-2 duration-200">
            <div className="flex items-center gap-2">
              <div className="relative">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-xs">
                  <Receipt className="w-4 h-4" />
                </div>
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 text-white text-[9px] font-black rounded-full flex items-center justify-center border border-white">
                  {posCart.reduce((s, c) => s + c.qty, 0)}
                </span>
              </div>
              <div>
                <div className="text-[10px] text-slate-600 font-bold">المجموع:</div>
                <div className="text-xs font-black text-amber-600 font-mono">
                  {grandTotal.toFixed(2)} {siteSettings.currency || '₺'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileActiveTab('cart')}
              className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
            >
              <span>إتمام ومحاسبة الفاتورة 💳</span>
            </button>
          </div>
        )}
      </div>

      {/* ================= MODAL: INTERACTIVE TABLES FLOOR MAP ================= */}
      {isFloorMapModalOpen && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden text-slate-800 font-cairo">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Armchair className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="font-black text-base text-slate-900">خريطة صالة المطعم والطاولات</h3>
                  <p className="text-xs text-slate-500">اختر طاولة لفتح طلب جديد أو جلب فاتورة مفتوحة للكاشير</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFloorMapModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary Counters */}
            <div className="grid grid-cols-3 gap-2 my-3">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-center">
                <div className="text-xs text-slate-500 font-bold">إجمالي الطاولات</div>
                <div className="text-base font-black text-slate-900">{totalTableCount}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-center">
                <div className="text-xs text-rose-700 font-bold">طاولات مشغولة</div>
                <div className="text-base font-black text-rose-700">{activeTableOrders.length}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <div className="text-xs text-emerald-700 font-bold">طاولات متاحة</div>
                <div className="text-base font-black text-emerald-700">{totalTableCount - activeTableOrders.length}</div>
              </div>
            </div>

            {/* Tables Grid */}
            <div className="flex-1 overflow-y-auto p-1 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {allTables.map((tableName) => {
                const activeOrder = activeTableOrders.find((o) => o.table === tableName);
                const isOccupied = Boolean(activeOrder);

                return (
                  <button
                    key={tableName}
                    type="button"
                    onClick={() => {
                      if (activeOrder) {
                        handleLoadTable(activeOrder);
                      } else {
                        setSelectedTable(tableName);
                        setOrderType('dinein');
                        setIsFloorMapModalOpen(false);
                      }
                    }}
                    className={`p-3 rounded-2xl border text-center transition flex flex-col justify-between items-center cursor-pointer min-h-[90px] ${
                      isOccupied
                        ? 'bg-rose-50 border-rose-300 hover:bg-rose-100 text-rose-950 shadow-xs'
                        : selectedTable === tableName
                        ? 'bg-amber-500 text-slate-950 border-amber-600 font-black ring-2 ring-amber-400'
                        : 'bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100/70 text-emerald-950'
                    }`}
                  >
                    <div className="font-black text-xs flex items-center gap-1">
                      <span>🪑</span>
                      <span>{tableName}</span>
                    </div>

                    {isOccupied ? (
                      <div className="mt-1 text-center">
                        <span className="text-[10px] font-bold bg-rose-200 text-rose-900 px-1.5 py-0.2 rounded block">
                          مشغولة
                        </span>
                        <span className="text-[11px] font-black text-rose-700 mt-1 block">
                          {(activeOrder?.total || 0).toFixed(2)} {siteSettings.currency}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1">
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          متاحة
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end mt-2">
              <button
                type="button"
                onClick={() => setIsFloorMapModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: KITCHEN ORDERS TRACKER (KDS) ================= */}
      {isKitchenOrdersModalOpen && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] overflow-hidden text-slate-800 font-cairo">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-orange-500" />
                <div>
                  <h3 className="font-black text-base text-slate-900">طلبات المطبخ الجارية (KDS)</h3>
                  <p className="text-xs text-slate-500">متابعة الأطباق قيد التحضير والجاهزة للتسليم</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsKitchenOrdersModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-1 space-y-2 my-3">
              {activeKitchenOrders.length === 0 ? (
                <div className="text-center py-12 text-slate-600">
                  <ChefHat className="w-12 h-12 text-slate-800 stroke-1 mx-auto mb-2" />
                  <p className="font-bold text-sm text-slate-500">لا توجد طلبات جارية بالمطبخ حالياً</p>
                </div>
              ) : (
                activeKitchenOrders.map((ord) => (
                  <div key={ord.id} className="p-3 bg-white rounded-2xl border border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs text-slate-900">{ord.table}</span>
                        <span className="text-[10px] text-slate-600">#{ord.id}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                            ord.status === 'ready'
                              ? 'bg-emerald-100 text-emerald-800 font-black'
                              : 'bg-orange-100 text-orange-800 font-bold'
                          }`}
                        >
                          {ord.status === 'ready' ? 'جاهز للتسليم 🟢' : 'قيد التحضير 🍳'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {ord.items.map((i) => `${i.name} (×${i.qty})`).join(' ، ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTicketOrder(ord);
                          setIsKitchenTicketModalOpen(true);
                        }}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-white text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1"
                        title="تذكرة حرارية للمطبخ"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>تذكرة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadTable(ord)}
                        className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-xs transition"
                      >
                        فتح بالكاشير
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setIsKitchenOrdersModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: MODIFIERS & CHEF NOTES ================= */}
      {modifyingItem && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 border border-slate-200 animate-in zoom-in-95 duration-150 text-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center text-xl shrink-0">
                  {modifyingItem.item.icon || '🍽️'}
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">
                    تخصيص: <span className="text-amber-600">{modifyingItem.item.name}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">اختر إضافات وملاحظات الشيف</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModifyingItem(null)}
                className="p-1 hover:bg-white rounded-full text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Presets Grid */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <span>⚡ اختصارات سريعة:</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  'بدون بصل 🧅',
                  'زيادة جبنة 🧀',
                  'صوص حار 🌶️',
                  'بدون مخلل 🥒',
                  'صوص جانبي 🥣',
                  'استواء كامل 🥩',
                  'بدون ثوم 🧄',
                  'مع ثلج زيادة 🥤',
                  'بدون ثلج 🧊',
                  'سخونة عالية 🔥',
                  'تغليف سفري 📦',
                ].map((mod) => {
                  const isSelected = modifyingItem.modifiers.includes(mod);
                  return (
                    <button
                      type="button"
                      key={mod}
                      onClick={() => {
                        setModifyingItem((prev) => {
                          if (!prev) return null;
                          const nextMods = isSelected
                            ? prev.modifiers.filter((m) => m !== mod)
                            : [...prev.modifiers, mod];
                          return { ...prev, modifiers: nextMods };
                        });
                      }}
                      className={`text-[11px] font-bold py-1.5 px-2 rounded-xl border transition flex items-center justify-between gap-1 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs font-black'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <span className="truncate">{mod}</span>
                      {isSelected && <Check className="w-3 h-3 text-slate-950 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">📝 ملاحظات خاصة للشيف:</label>
              <textarea
                value={modifyingItem.notes}
                onChange={(e) => setModifyingItem((prev) => (prev ? { ...prev, notes: e.target.value } : null))}
                placeholder="مثال: قليل الملح، الصوص في علبة خارجية..."
                rows={2}
                className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModifyingItem(null)}
                className="flex-1 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleSaveModifiers(modifyingItem.modifiers, modifyingItem.notes)}
                className="flex-2 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-xl text-xs shadow-md transition flex items-center justify-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{modifyingItem.cartIndex !== undefined ? 'تحديث الطبق' : 'إضافة للفاتورة'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: THERMAL PRINT RECEIPT ================= */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 border border-slate-200 text-slate-900 font-cairo">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="font-black text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-indigo-600" /> معاينة الفاتورة الحرارية
              </h3>
              <button type="button" onClick={() => setIsPrintModalOpen(false)} className="p-1 text-slate-600 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thermal Receipt Paper Box */}
            {(() => {
              const activeData =
                printReceiptData && posCart.length === 0
                  ? printReceiptData
                  : {
                      cart: posCart,
                      table: selectedTable,
                      subtotal,
                      discount,
                      tax,
                      grandTotal,
                      paymentMethod,
                      date: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
                    };

              return (
                <div id="thermal-receipt-printable" className="bg-amber-50/40 p-4 rounded-2xl border border-dashed border-slate-300 font-mono text-xs space-y-3">
                  <div className="text-center space-y-1 pb-2 border-b border-dashed border-slate-300">
                    <div className="text-2xl">{siteSettings.logoEmoji}</div>
                    <h2 className="font-black text-sm">{siteSettings.brandName}</h2>
                    <p className="text-[10px] text-slate-500">{siteSettings.address} | هاتف: {siteSettings.phone}</p>
                    <div className="text-[10px] bg-slate-200 px-2 py-0.5 rounded inline-block font-bold">
                      {activeData.table} | {activeData.date}
                    </div>
                  </div>

                  <div className="space-y-1.5 py-1">
                    <div className="flex justify-between font-bold border-b pb-1 text-[11px] text-slate-700">
                      <span>الصنف</span>
                      <span>الكمية × السعر</span>
                    </div>
                    {activeData.cart.map(({ item, qty }: any) => (
                      <div key={item.id} className="flex justify-between text-[11px]">
                        <span>{item.name}</span>
                        <span>
                          {qty} × {item.price.toFixed(2)} = {(qty * item.price).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span>المجموع الفرعي:</span>
                      <span>
                        {activeData.subtotal.toFixed(2)} {siteSettings.currency}
                      </span>
                    </div>
                    {activeData.discount > 0 && (
                      <div className="flex justify-between text-rose-600 font-bold">
                        <span>الخصم:</span>
                        <span>
                          -{activeData.discount.toFixed(2)} {siteSettings.currency}
                        </span>
                      </div>
                    )}
                    {isTaxActive && effectiveTaxPercentage > 0 && activeData.tax > 0 && (
                      <div className="flex justify-between">
                        <span>الضريبة ({effectiveTaxPercentage}%):</span>
                        <span>
                          {activeData.tax.toFixed(2)} {siteSettings.currency}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-black border-t pt-1 border-slate-400 text-slate-950">
                      <span>الإجمالي النهائي:</span>
                      <span>
                        {activeData.grandTotal.toFixed(2)} {siteSettings.currency}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 text-center pt-1 font-bold">
                      طريقة الدفع: {activeData.paymentMethod}
                    </div>
                  </div>

                  <div className="text-center pt-2 border-t border-dashed border-slate-300 text-[10px] text-slate-500 font-bold">
                    شكراً لزيارتكم! نتمنى لكم أوقاتاً ممتعة ✨
                  </div>
                </div>
              );
            })()}

            <div className="space-y-2.5 pt-2">
              {/* Default Printer Selection Selector */}
              <div className="bg-white p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1 shrink-0">
                  <Printer className="w-3.5 h-3.5 text-indigo-600" /> الطابعة الافتراضية:
                </span>
                <select
                  value={selectedPrinter}
                  onChange={(e) => {
                    setSelectedPrinter(e.target.value);
                    try {
                      localStorage.setItem('pos_default_printer', e.target.value);
                    } catch {}
                  }}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 shrink-0"
                >
                  <option value="cashier_main">🖨️ طابعة الكاشير الرئيسية (Network EPSON 80mm)</option>
                  <option value="kitchen_star">🍳 طابعة المطبخ والبار (Network Star Micronics)</option>
                  <option value="delivery_usb">🛵 طابعة التوصيل والسفري (USB Thermal)</option>
                  <option value="system_default">💻 طابعة النظام / الويندوز الافتراضية</option>
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => triggerThermalPrint('thermal-receipt-printable')}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95 transition"
                >
                  <Printer className="w-4 h-4" /> طباعة إيصال حراري فوري ⚡
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const activeData =
                      printReceiptData && posCart.length === 0
                        ? printReceiptData
                        : {
                            cart: posCart,
                            table: selectedTable,
                            subtotal,
                            discount,
                            tax,
                            grandTotal,
                            paymentMethod,
                            date: new Date().toLocaleTimeString('ar-EG-u-nu-latn'),
                          };
                    const generatedOrder: Order = {
                      id: `POS-${Math.floor(1000 + Math.random() * 9000)}`,
                      table: activeData.table,
                      items: activeData.cart.map((c: any) => ({
                        name: c.item.name,
                        qty: c.qty,
                        price: c.item.price,
                        category: c.item.category,
                      })),
                      total: activeData.grandTotal,
                      status: 'delivered',
                      type: 'صالة',
                      time: activeData.date,
                      paymentMethod: activeData.paymentMethod,
                      customerName: custName || undefined,
                      customerPhone: custPhone || undefined,
                    };
                    setInvoiceModalOrder(generatedOrder);
                    setIsInvoiceModalOpen(true);
                    setIsPrintModalOpen(false);
                  }}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <FileText className="w-4 h-4" /> فاتورة ZATCA ضريبية
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="w-full bg-white hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-xl text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: PAYMENT ARCHIVE ================= */}
      {showPaymentArchiveModal && (
        <div className="fixed inset-0 z-50 bg-white/70 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] overflow-hidden text-slate-800 font-cairo">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-500" />
                <h3 className="font-black text-base">سجل الفواتير والمبيعات المكتملة</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentArchiveModal(false)}
                className="p-1 hover:bg-white rounded-full text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-1 space-y-2 my-3">
              {deliveredOrders.length === 0 ? (
                <div className="text-center py-12 text-slate-600">
                  <Receipt className="w-12 h-12 text-slate-800 stroke-1 mx-auto mb-2" />
                  <p className="font-bold text-sm text-slate-500">لا توجد فواتير مكتملة مسجلة اليوم</p>
                </div>
              ) : (
                deliveredOrders.map((ord) => (
                  <div key={ord.id} className="p-3 bg-white rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs text-slate-900">{ord.table}</span>
                        <span className="text-[10px] text-slate-600">#{ord.id}</span>
                        <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.2 rounded font-bold">
                          {ord.paymentMethod || 'نقداً'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {ord.items.map((i) => `${i.name} (${i.qty})`).join(' ، ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-emerald-600 font-mono">
                        {(ord.total || 0).toFixed(2)} {siteSettings.currency}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setInvoiceModalOrder(ord);
                          setIsInvoiceModalOpen(true);
                        }}
                        className="p-1.5 bg-white border border-slate-200 hover:bg-white rounded-lg text-slate-600 text-xs font-bold"
                        title="فاتورة ضريبية"
                      >
                        <FileText className="w-4 h-4 text-amber-500" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPaymentArchiveModal(false)}
                className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODALS: CORE CASHIER HARDWARE & INTEGRATIONS ================= */}
      <CashierPaymentModal
        isOpen={isCheckoutPaymentModalOpen}
        amount={grandTotal}
        tableName={selectedTable}
        siteSettings={siteSettings}
        onClose={() => setIsCheckoutPaymentModalOpen(false)}
        onConfirmPayment={handleCashierPaymentModalConfirm}
      />

      <POSTerminalModal
        isOpen={isTerminalModalOpen}
        amount={grandTotal}
        tableName={selectedTable}
        siteSettings={siteSettings}
        onClose={() => setIsTerminalModalOpen(false)}
        onPaymentSuccess={(details) => {
          setIsTerminalModalOpen(false);
          setPaymentMethod(`ماكينة POS (${details.cardType} - ${details.authCode})`);
          handleSubmit('direct_and_print');
        }}
      />

      {isKitchenTicketModalOpen && ticketOrder && (
        <KitchenTicketModal
          order={ticketOrder}
          siteSettings={siteSettings}
          onClose={() => {
            setIsKitchenTicketModalOpen(false);
            setTicketOrder(null);
          }}
        />
      )}

      <DigitalScaleModal
        isOpen={isScaleModalOpen}
        onClose={() => setIsScaleModalOpen(false)}
        menuItems={menuItems}
        currency={siteSettings.currency || 'ر.س'}
        onApplyWeightedItem={handleApplyWeightedItem}
      />

      <ElectronicInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        order={invoiceModalOrder}
        siteSettings={siteSettings}
        customerInfo={{
          name: custName,
          phone: custPhone,
          address: custAddress,
        }}
      />

      {/* ⚖️ SMART BLUETOOTH SCALE SIDEBAR / DRAWER */}
      {isBluetoothScaleSidebarOpen && (
        <div className="fixed inset-0 z-50 bg-white/75 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-[#0d111a] border-l border-slate-800 text-white h-full shadow-2xl p-4 sm:p-6 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200 font-cairo">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-white">الميزان الذكي (Web Bluetooth Scale)</h3>
                    <p className="text-xs text-slate-600">ربط قراءة الوزن مباشرة بسلة الكاشير</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBluetoothScaleSidebarOpen(false)}
                  className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 cursor-pointer transition font-bold"
                >
                  ✕
                </button>
              </div>

              <BluetoothScaleManager
                onLockWeight={(weightKg, weightGrams) => {
                  handleLockScaleWeightToCart(weightKg, weightGrams);
                  setIsBluetoothScaleSidebarOpen(false);
                }}
              />
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsBluetoothScaleSidebarOpen(false);
                  setIsScaleModalOpen(true);
                }}
                className="text-xs text-amber-400 hover:underline font-bold"
              >
                التبديل للميزان اليدوي ⚖️
              </button>
              <button
                type="button"
                onClick={() => setIsBluetoothScaleSidebarOpen(false)}
                className="px-4 py-2 bg-white hover:bg-slate-700 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🛵 DELIVERY ORDERS & DRIVER COD MANAGEMENT DRAWER */}
      <POSDeliveryDrawer
        isOpen={isDeliveryDrawerOpen}
        onClose={() => setIsDeliveryDrawerOpen(false)}
        orders={orders}
        drivers={drivers}
        currency={siteSettings.currency || '₺'}
        slug={currentSlug}
        onAssignDriverToOrder={onAssignDriverToOrder}
        onConfirmPaymentAndHandover={onConfirmDeliveryPaymentAndHandover}
        onSettleDriverCash={onSettleDriverCash}
        onStartNewDeliveryOrder={() => {
          handleSelectOrderType('delivery');
        }}
        onOpenDeliveryHub={() => {
          if (onNavigateView) {
            onNavigateView('delivery');
          }
        }}
      />

      {/* 🔔 KITCHEN READY ALERT: CASHIER DELIVERY DRIVER ASSIGNMENT MODAL */}
      <CashierDeliveryDriverAssignModal
        isOpen={isDriverAssignModalOpen}
        onClose={() => {
          setIsDriverAssignModalOpen(false);
          setReadyDeliveryAlertOrder(null);
        }}
        order={readyDeliveryAlertOrder}
        drivers={drivers}
        currency={siteSettings.currency || '₺'}
        onAssignDriver={(orderId, driverName) => {
          if (onAssignDriverToOrder) {
            onAssignDriverToOrder(orderId, driverName);
          }
        }}
        onPrintDeliverySlip={() => {
          try {
            triggerThermalPrint('thermal-receipt-printable');
          } catch (e) {
            console.warn('Print delivery slip failed', e);
          }
        }}
        onOpenFullDeliveryDrawer={() => {
          setIsDeliveryDrawerOpen(true);
        }}
      />

      {/* 📋 UNIFIED ALL ORDERS (POS + TABLET + DELIVERY) MODAL */}
      {isAllOrdersModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-[#0d111a] text-white rounded-3xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl border border-slate-800 flex flex-col max-h-[90vh] overflow-hidden font-cairo text-right">
            
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 sm:pb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-indigo-500/20 border border-indigo-500/40 rounded-2xl text-indigo-400">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-white flex items-center gap-2">
                    <span>جميع الطلبات الموحدة (All Unified Orders)</span>
                    <span className="text-xs bg-indigo-500/30 text-indigo-300 border border-indigo-500/40 px-2 py-0.5 rounded-full font-mono font-bold">
                      {allOrdersStatusFilter === 'active' ? totalActiveOrdersCount : totalAllOrdersCount} طلب
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    مزامنة مركزية موحدة لطلبات الكاشير (POS) + تابلت الصالة + إدارة الدلفري والمطبخ
                  </p>
                </div>
              </div>

              {/* Status Filter: Active vs All Archive */}
              <div className="flex items-center gap-2">
                <div className="flex bg-slate-900 p-1 rounded-2xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setAllOrdersStatusFilter('active')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                      allOrdersStatusFilter === 'active'
                        ? 'bg-amber-400 text-slate-950 shadow-md'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>الطلبات الجارية فقط</span>
                    <span className="font-mono text-[10px] opacity-90">({totalActiveOrdersCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllOrdersStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                      allOrdersStatusFilter === 'all'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>كل الأرشيف</span>
                    <span className="font-mono text-[10px] opacity-90">({totalAllOrdersCount})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAllOrdersModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* KPI Source Breakdown Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-3 shrink-0">
              <div className="bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] text-slate-400 block font-bold">
                  {allOrdersStatusFilter === 'active' ? 'إجمالي الطلبات الجارية' : 'إجمالي كل المصادر'}
                </span>
                <span className="text-lg font-black font-mono text-indigo-400">
                  {allOrdersStatusFilter === 'active' ? totalActiveOrdersCount : totalAllOrdersCount}
                </span>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] text-slate-400 block font-bold">💻 طلبات الكاشير POS</span>
                <span className="text-lg font-black font-mono text-emerald-400">{posOrdersList.length}</span>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] text-slate-400 block font-bold">📱 طلبات تابلت الصالة</span>
                <span className="text-lg font-black font-mono text-amber-400">{waiterOrdersList.length}</span>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] text-slate-400 block font-bold">🛵 طلبات إدارة الدلفري</span>
                <span className="text-lg font-black font-mono text-cyan-400">{deliveryOrdersList.length}</span>
              </div>
            </div>

            {/* Tabs & Search Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-800 shrink-0">
              {/* Tab Switcher */}
              <div className="flex bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setAllOrdersTab('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    allOrdersTab === 'all'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>الكل</span>
                  <span className="text-[10px] opacity-80 font-mono">
                    ({allOrdersStatusFilter === 'active' ? totalActiveOrdersCount : totalAllOrdersCount})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setAllOrdersTab('pos')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    allOrdersTab === 'pos'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>كاشير POS</span>
                  <span className="text-[10px] opacity-80 font-mono">({posOrdersList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAllOrdersTab('waiter')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    allOrdersTab === 'waiter'
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>تابلت الصالة</span>
                  <span className="text-[10px] opacity-80 font-mono">({waiterOrdersList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAllOrdersTab('delivery')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    allOrdersTab === 'delivery'
                      ? 'bg-cyan-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>إدارة الدلفري</span>
                  <span className="text-[10px] opacity-80 font-mono">({deliveryOrdersList.length})</span>
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={allOrdersSearch}
                  onChange={(e) => setAllOrdersSearch(e.target.value)}
                  placeholder="بحث برقم الطلب، الطاولة، العميل..."
                  className="w-full bg-slate-950 text-white pr-9 pl-3 py-1.5 rounded-xl border border-slate-800 text-xs focus:outline-none focus:border-indigo-400 font-bold"
                />
              </div>
            </div>

            {/* Orders List Body */}
            <div className="flex-1 overflow-y-auto space-y-2.5 my-3 pr-1">
              {filteredUnifiedOrders.length === 0 ? (
                <div className="text-center py-16 text-slate-500 space-y-2">
                  <Receipt className="w-12 h-12 stroke-1 mx-auto text-slate-700" />
                  <p className="font-bold text-sm text-slate-400">لا توجد طلبات مسجلة في هذا التبويب حالياً</p>
                  {allOrdersStatusFilter === 'active' && (
                    <button
                      type="button"
                      onClick={() => setAllOrdersStatusFilter('all')}
                      className="text-xs text-indigo-400 hover:underline font-bold"
                    >
                      عرض جميع الطلبات السابقة في الأرشيف
                    </button>
                  )}
                </div>
              ) : (
                filteredUnifiedOrders.map((ord) => {
                  const isDeliv = ord.type === 'توصيل' || ord.table?.includes('توصيل') || (ord.type as any) === 'delivery';
                  const isDinein = ord.type === 'صالة' || ord.table?.startsWith('طاولة') || (ord.type as any) === 'dinein';
                  const sourceTag = isDeliv ? 'دلفري 🛵' : isDinein ? 'تابلت الصالة 📱' : 'كاشير POS 💻';
                  const sourceColor = isDeliv ? 'text-cyan-400 bg-cyan-950/60 border-cyan-800/60' : isDinein ? 'text-amber-400 bg-amber-950/60 border-amber-800/60' : 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60';

                  const statusConfig = (() => {
                    switch (ord.status) {
                      case 'ready':
                        return { label: 'جاهز للاستلام 🛎️', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' };
                      case 'preparing':
                        return { label: 'قيد التحضير 🍳', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/40' };
                      case 'pending':
                        return { label: 'جديد بالانتظار ⏳', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/40' };
                      case 'served':
                        return { label: 'تم التقديم في الصالة 🍽️', cls: 'bg-purple-500/20 text-purple-400 border-purple-500/40' };
                      case 'delivered':
                        return { label: 'مكتمل ومسلّم ✓', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' };
                      case 'cancelled':
                        return { label: 'ملغي ❌', cls: 'bg-red-500/20 text-red-400 border-red-500/40' };
                      default:
                        return { label: ord.status || 'نشط', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/40' };
                    }
                  })();

                  return (
                    <div
                      key={ord.id}
                      className="p-3.5 bg-slate-900/80 rounded-2xl border border-slate-800 hover:border-slate-700 transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm text-white font-mono">#{ord.id}</span>
                          <span className="font-extrabold text-xs text-amber-300 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800">
                            {ord.table}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${sourceColor}`}>
                            {sourceTag}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${statusConfig.cls}`}>
                            {statusConfig.label}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">{ord.time}</span>
                        </div>

                        {/* Customer & Address if Delivery */}
                        {(ord.customerName || ord.customer?.name || ord.customerPhone || ord.customer?.phone) && (
                          <div className="text-[11px] text-slate-300 font-bold flex items-center gap-2">
                            <span>👤 {ord.customerName || ord.customer?.name}</span>
                            {(ord.customerPhone || ord.customer?.phone) && (
                              <span className="text-cyan-400 font-mono">📞 {ord.customerPhone || ord.customer?.phone}</span>
                            )}
                            {ord.assignedDriver && (
                              <span className="text-amber-300">🛵 الكابتن: {ord.assignedDriver}</span>
                            )}
                          </div>
                        )}

                        {/* Items list */}
                        <div className="text-xs text-slate-400 truncate max-w-xl">
                          {ord.items.map((i) => `${i.name} (${i.qty})`).join(' ، ')}
                        </div>
                      </div>

                      {/* Total & Action Buttons */}
                      <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                        <span className="text-base font-black text-emerald-400 font-mono">
                          {(ord.total || 0).toFixed(2)} {siteSettings.currency || '₺'}
                        </span>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Load into POS bill */}
                          <button
                            type="button"
                            onClick={() => {
                              handleLoadTable(ord);
                              setIsAllOrdersModalOpen(false);
                            }}
                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 flex items-center gap-1 shadow-sm"
                            title="استدعاء الطلب إلى سلة الكاشير"
                          >
                            <span>استدعاء 📥</span>
                          </button>

                          {/* Print ticket */}
                          <button
                            type="button"
                            onClick={() => {
                              setTicketOrder(ord);
                              setIsKitchenTicketModalOpen(true);
                            }}
                            className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer border border-slate-750"
                            title="طباعة تذكرة المطبخ / الفاتورة"
                          >
                            <Printer className="w-4 h-4 text-amber-400" />
                          </button>

                          {/* Quick Deliver / Complete Action */}
                          {onUpdateOrderStatus && ord.status !== 'delivered' && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateOrderStatus(ord.id, 'delivered');
                                setLoadedNotice(`✅ تم بنجاح تسليم وإنهاء الطلب #${ord.id}`);
                                setTimeout(() => setLoadedNotice(null), 3000);
                              }}
                              className="px-2 py-1.5 bg-emerald-600/80 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 flex items-center gap-1 border border-emerald-500/40"
                              title="تسليم وإنهاء الطلب وتحرير الطاولة"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>تسليم ✓</span>
                            </button>
                          )}

                          {/* Delete Action for dummy / test orders */}
                          {onDeleteOrder && (
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await requestConfirmDialog({
                                  message: `هل أنت متأكد من حذف الطلب #${ord.id} نهائياً؟`,
                                  danger: true,
                                });
                                if (ok) {
                                  onDeleteOrder(ord.id);
                                }
                              }}
                              className="p-1.5 bg-red-950/40 hover:bg-red-900/60 text-red-400 hover:text-red-300 rounded-xl text-xs font-bold transition cursor-pointer border border-red-800/40"
                              title="حذف هذا الطلب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
              <span className="font-bold">
                إجمالي المعروض: <strong className="text-white font-mono">{filteredUnifiedOrders.length}</strong> من أصل <strong className="text-indigo-400 font-mono">{totalAllOrdersCount}</strong> طلب
              </span>
              <button
                type="button"
                onClick={() => setIsAllOrdersModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📱 WHATSAPP WEB POS & IN-PAGE MESSAGING WORKSPACE DRAWER */}
      {isWhatsAppWebDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-[#0d111a] border-l border-slate-800 text-white h-full shadow-2xl p-4 sm:p-6 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200 font-cairo text-right">
            <div className="space-y-4">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-2xl text-emerald-400 shrink-0">
                    <span className="text-xl">📱</span>
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-white">واتساب ويب الكاشير (WhatsApp POS Workspace)</h3>
                    <p className="text-[11px] text-slate-400">إرسال ومتابعة الرسائل وتحليل الطلبات من نفس شاشة العمل</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWhatsAppWebDrawerOpen(false)}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Workspace Navigation Tabs */}
              <div className="flex bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setWhatsAppActiveTab('chat')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    whatsAppActiveTab === 'chat'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>💬 مراسلة سريعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWhatsAppActiveTab('parser')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    whatsAppActiveTab === 'parser'
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>⚡ تحويل الرسائل لطلب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWhatsAppActiveTab('embed')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    whatsAppActiveTab === 'embed'
                      ? 'bg-cyan-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>🌐 نافذة واتساب ويب</span>
                </button>
              </div>

              {/* TAB 1: QUICK DIRECT CHAT & MESSAGE TEMPLATES */}
              {whatsAppActiveTab === 'chat' && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      رقم هاتف الزبون (مع رمز الدولة، مثلاً: 905xxxxxxxxx):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={whatsAppPhoneInput || custPhone}
                        onChange={(e) => setWhatsAppPhoneInput(e.target.value)}
                        placeholder="أدخل رقم الهاتف..."
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400 font-mono font-bold"
                      />
                      {custPhone && (
                        <button
                          type="button"
                          onClick={() => setWhatsAppPhoneInput(custPhone)}
                          className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold rounded-xl border border-slate-700 shrink-0"
                        >
                          استيراد من السلة
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Ready Message Templates */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-amber-400">
                      قوالب رسائل جاهزة وسريعة:
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWhatsAppCustomText(`مرحباً بكم في ${siteSettings.brandName || 'مطعمنا'}! طلبكم قيد التحضير في المطبخ وسيصلكم في أسرع وقت. 🍳`)}
                        className="text-right p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition cursor-pointer"
                      >
                        🍳 1. الطلب قيد التحضير في المطبخ
                      </button>
                      <button
                        type="button"
                        onClick={() => setWhatsAppCustomText(`مرحباً بكم! تم تسليم طلبكم لكابتن الدلفري وهو في طريقه إلى موقعكم الآن. 🛵💨`)}
                        className="text-right p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition cursor-pointer"
                      >
                        🛵 2. الطلب خرج مع السائق
                      </button>
                      <button
                        type="button"
                        onClick={() => setWhatsAppCustomText(`شكراً لاختياركم ${siteSettings.brandName || 'مطعمنا'}! تم تسليم الطلب بنجاح، نتمنى لكم وجبة شهية! ✨`)}
                        className="text-right p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition cursor-pointer"
                      >
                        ✨ 3. تم تسليم الطلب (شكر وتقييم)
                      </button>
                    </div>
                  </div>

                  {/* Custom Message Box */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-300">
                      نص الرسالة:
                    </label>
                    <textarea
                      rows={4}
                      value={whatsAppCustomText}
                      onChange={(e) => setWhatsAppCustomText(e.target.value)}
                      placeholder="اكتب نص الرسالة هنا..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400 font-bold leading-relaxed"
                    />
                  </div>

                  {/* Direct Send Buttons */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const targetPhone = (whatsAppPhoneInput || custPhone || '').replace(/[^\d]/g, '');
                        if (!targetPhone) {
                          showAppToast('الرجاء إدخال رقم هاتف الزبون أولاً', 'warning');
                          return;
                        }
                        const url = `https://web.whatsapp.com/send?phone=${targetPhone}&text=${encodeURIComponent(whatsAppCustomText || 'مرحباً بكم')}`;
                        openSafeExternalUrl(url);
                      }}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <span>🌐 إرسال بـ WhatsApp Web</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetPhone = (whatsAppPhoneInput || custPhone || '').replace(/[^\d]/g, '');
                        if (!targetPhone) {
                          showAppToast('الرجاء إدخال رقم هاتف الزبون أولاً', 'warning');
                          return;
                        }
                        const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(whatsAppCustomText || 'مرحباً بكم')}`;
                        openSafeExternalUrl(url);
                      }}
                      className="w-full py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <span>📱 رابط واتساب مباشر</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: PARSER */}
              {whatsAppActiveTab === 'parser' && (
                <div className="space-y-3.5">
                  <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
                    <div className="font-bold text-amber-300 flex items-center gap-1.5">
                      <span>⚡ تحويل الرسائل المنسوخة إلى فاتورة فورية</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      انسخ رسالة طلب الزبون الواردة من واتساب، والصقها بالأسفل، وسيقوم النظام بالتعرف على الأصناف والكميات تلقائياً وإضافتها لسلة الكاشير!
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-amber-400">
                      صندوق لصق رسالة طلب الواتساب:
                    </label>
                    <textarea
                      rows={6}
                      value={whatsAppMessageInput}
                      onChange={(e) => setWhatsAppMessageInput(e.target.value)}
                      placeholder={`الصق نص الرسالة هنا، مثال:\n2 شاورما دجاج سوبر\nكوكا كولا عدد 3\n1 بيتزا مارغريتا وسط`}
                      className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400 font-bold leading-relaxed"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      parseWhatsAppMessage(whatsAppMessageInput);
                      setIsWhatsAppWebDrawerOpen(false);
                    }}
                    className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs sm:text-sm rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 border border-amber-300"
                  >
                    <span>⚡</span>
                    <span>[تحويل رسالة الواتساب إلى فاتورة ⚡]</span>
                  </button>
                </div>
              )}

              {/* TAB 3: DIRECT WHATSAPP WEB EMBEDDED TAB */}
              {whatsAppActiveTab === 'embed' && (
                <div className="space-y-3">
                  <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-2xl mx-auto">
                      🌐
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-black text-white">نافذة واتساب ويب المباشرة (WhatsApp Web)</h4>
                      <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                        يمكنك فتح واتساب ويب في نافذة عمل مجاورة لمتابعة المحادثات مباشرة مع شاشة الكاشير.
                      </p>
                    </div>

                    <a
                      href="https://web.whatsapp.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-lg transition active:scale-95 border border-emerald-500/40"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>فتح WhatsApp Web المباشر في تبويب جانبي</span>
                    </a>
                  </div>
                </div>
              )}

            </div>

            {/* Footer / Close */}
            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setIsWhatsAppWebDrawerOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📞 LIVE AI VOICE PHONE AGENT SIMULATOR (محاكي الرد الهاتفي الذكي) */}
      <AiPhoneCallAgentModal
        isOpen={showAiPhoneSimulator}
        onClose={() => setShowAiPhoneSimulator(false)}
        siteSettings={siteSettings}
        menuItems={menuItems}
        onOrderPlaced={(newOrd) => {
          setAiPhoneOrderAlert({
            orderId: newOrd.id,
            customerName: newOrd.customerName || 'عميل اتصال هاتفي',
            customerPhone: newOrd.customerPhone || '',
            amount: newOrd.total || 0
          });
        }}
      />
    </div>
  );
};
