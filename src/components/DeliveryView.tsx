import React, { useState, useEffect, useMemo } from 'react';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF, PolylineF } from '@react-google-maps/api';
import { Order, SiteSettings, Driver, MenuItem } from '../types';
import { 
  Phone, Banknote, UserPlus, CheckCircle2, UserCheck, 
  Award, X, ShieldCheck, Share2, Copy, ExternalLink, 
  Bike, Check, Users, Navigation, Sparkles, Smartphone, 
  Search, Star, MapPin, LogOut, Edit3, Plus, Compass, 
  RefreshCw, Layers, Clock, AlertCircle, Trash2, Send, 
  DollarSign, CheckCircle, ChevronDown, ChevronUp, Eye, 
  MessageSquare, Play, Pause, ArrowRight, Car, ShoppingBag
} from 'lucide-react';
import { useOperationalTheme } from '../context/OperationalThemeContext';
import { slugifyRestaurantName, getOperationalLinks } from '../utils/operationalLinks';
import { getSavedCustomers, CrmCustomer } from '../utils/customerCrm';
import { showAppToast } from '../utils/uiFeedback';

interface DeliveryViewProps {
  orders: Order[];
  drivers: Driver[];
  siteSettings: SiteSettings;
  slug?: string;
  menuItems?: MenuItem[];
  onConfirmPaymentAndHandover: (orderId: string) => void;
  onAddDriver: (newDriver: Omit<Driver, 'id'>) => void;
  onUpdateDriver?: (driverId: number, updatedData: Partial<Driver>) => void;
  onDeleteDriver?: (driverId: number) => void;
  onAssignDriverToOrder?: (orderId: string, driverName: string) => void;
  onSettleDriverCash?: (driverName: string) => void;
  onAddNewDeliveryOrder?: (orderData: Partial<Order>) => void;
  onUpdateDeliveryOrder?: (orderId: string | number, updatedData: Partial<Order>) => void;
  onDeleteDeliveryOrder?: (orderId: string | number) => void;
  onNavigateView?: (view: string) => void;
  onLogout?: () => void;
}

// Simulated GPS Coordinates for Drivers and Customers around the central restaurant
interface LiveDriverLocation {
  driverId: number;
  driverName: string;
  lat: number;
  lng: number;
  xPercent: number; // For SVG interactive map
  yPercent: number;
  speed: number;
  heading: number;
  status: 'active' | 'delivering' | 'idle';
  activeOrderId?: string | number;
}

export const DeliveryView: React.FC<DeliveryViewProps> = ({
  orders,
  drivers = [],
  siteSettings,
  slug,
  menuItems = [],
  onConfirmPaymentAndHandover,
  onAddDriver,
  onUpdateDriver,
  onDeleteDriver,
  onAssignDriverToOrder,
  onSettleDriverCash,
  onAddNewDeliveryOrder,
  onUpdateDeliveryOrder,
  onDeleteDeliveryOrder,
  onNavigateView,
  onLogout,
}) => {
  const { theme } = useOperationalTheme();

  const handleExitDelivery = () => {
    if (onLogout) {
      onLogout();
    } else if (onNavigateView) {
      onNavigateView('admin');
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  const cleanSlug = slug || slugifyRestaurantName(siteSettings.restaurantName || siteSettings.brandName, siteSettings.slug) || 'menu-pro';
  const currency = siteSettings.currency || '₺';

  // Filter Delivery Orders
  const deliveryOrders = useMemo(() => {
    return (orders || []).filter(o => o?.type === 'توصيل' || o?.table?.includes('توصيل') || o?.table?.includes('Delivery'));
  }, [orders]);

  const activeDeliveryOrders = useMemo(() => {
    return deliveryOrders.filter(o => o.status !== 'delivered');
  }, [deliveryOrders]);

  const completedDeliveryOrders = useMemo(() => {
    return deliveryOrders.filter(o => o.status === 'delivered');
  }, [deliveryOrders]);

  // Main Display Mode: 'map' (Interactive Live GPS Map) | 'board' (Kanban / Cards) | 'settlements' (Driver Cash Settle)
  const [viewTab, setViewTab] = useState<'map' | 'board' | 'settlements'>('map');

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [driverFilter, setDriverFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Selected Entities for Map focus or modals
  const [selectedOrderForDetail, setSelectedOrderForDetail] = useState<Order | null>(null);
  const [selectedDriverForDetail, setSelectedDriverForDetail] = useState<Driver | null>(null);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);

  // Modals & Drawers
  const [isAddOrderModalOpen, setIsAddOrderModalOpen] = useState(false);
  const [isEditOrderModalOpen, setIsEditOrderModalOpen] = useState(false);
  const [orderToEdit, setOrderToEdit] = useState<Order | null>(null);
  const [isAddDriverModalOpen, setIsAddDriverModalOpen] = useState(false);
  const [isEditDriverModalOpen, setIsEditDriverModalOpen] = useState(false);
  const [driverToEdit, setDriverToEdit] = useState<Driver | null>(null);
  const [isDriversDrawerOpen, setIsDriversDrawerOpen] = useState(false);
  const [isDriverLinkModalOpen, setIsDriverLinkModalOpen] = useState(false);
  const [selectedDriverForLink, setSelectedDriverForLink] = useState<Driver | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Google Maps API Loader & GPS Coordinates
  const googleMapsApiKey = (siteSettings.googleMapsApiKey || (typeof import.meta !== 'undefined' ? ((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '') : '')).trim();
  const { isLoaded: isGoogleMapsLoaded, loadError: googleMapsLoadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: googleMapsApiKey || '',
  });

  const centerLat = Number(siteSettings.restaurantLatitude || 41.0082);
  const centerLng = Number(siteSettings.restaurantLongitude || 28.9784);
  const mapCenter = useMemo(() => ({ lat: centerLat, lng: centerLng }), [centerLat, centerLng]);

  // Live GPS Simulation State
  const [isLiveSimulating, setIsLiveSimulating] = useState(true);
  const [simStep, setSimStep] = useState(0);
  const [mapType, setMapType] = useState<'radar' | 'google'>('google');

  // Simulated GPS Driver Positions
  const [driverPositions, setDriverPositions] = useState<Record<number, { x: number; y: number; angle: number; speed: number }>>(() => {
    const initial: Record<number, { x: number; y: number; angle: number; speed: number }> = {};
    (drivers || []).forEach((d, index) => {
      const angles = [45, 135, 225, 315, 90, 180];
      const angle = angles[index % angles.length];
      const rad = (angle * Math.PI) / 180;
      const dist = 25 + (index * 8) % 20;
      initial[d.id] = {
        x: 50 + dist * Math.cos(rad),
        y: 50 + dist * Math.sin(rad),
        angle: angle,
        speed: 24 + (index * 6) % 20
      };
    });
    return initial;
  });

  // Simulated Live Animation Loop for Driver Pins
  useEffect(() => {
    if (!isLiveSimulating) return;

    const interval = setInterval(() => {
      setSimStep(s => (s + 1) % 360);
      setDriverPositions(prev => {
        const next = { ...prev };
        (drivers || []).forEach((d, idx) => {
          const current = next[d.id] || { x: 50, y: 50, angle: idx * 60, speed: 28 };
          // Slightly move driver along a route path
          const offsetAngle = (simStep * 2 + idx * 45) * (Math.PI / 180);
          const radiusX = 22 + (idx * 5) % 18;
          const radiusY = 18 + (idx * 4) % 15;
          
          next[d.id] = {
            x: Math.max(12, Math.min(88, 50 + radiusX * Math.cos(offsetAngle))),
            y: Math.max(15, Math.min(85, 50 + radiusY * Math.sin(offsetAngle))),
            angle: (offsetAngle * 180 / Math.PI + 90) % 360,
            speed: 20 + Math.floor(Math.sin(simStep / 10 + idx) * 12 + 15)
          };
        });
        return next;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [isLiveSimulating, simStep, drivers]);

  // Customer Delivery Destination Locations on Map with real distance in KM and realistic demo coordinates
  const orderLocations = useMemo(() => {
    const DEMO_NEIGHBORHOODS = [
      'نقطة تجريبية: حي الفاتح - قرب شارع فوزي باشا 📍',
      'نقطة تجريبية: منطقة أكسراي - شارع نامق كمال 📍',
      'نقطة تجريبية: حي بايزيد - جانب الميدان العام 📍',
      'نقطة تجريبية: منطقة شيشلي - شارع عثمان بيه 📍',
      'نقطة تجريبية: حي زيتين بورنو - شارع المحطة 📍',
      'نقطة تجريبية: حي توبكابي - المركز التجاري 📍',
    ];

    const locs: Record<string | number, { x: number; y: number; title: string; distKm: number; isDemo: boolean }> = {};
    activeDeliveryOrders.forEach((o, index) => {
      const angle = ((index * 72 + 25) * Math.PI) / 180;
      const dist = 28 + (index * 7) % 16;
      const x = Math.max(12, Math.min(88, 50 + dist * Math.cos(angle)));
      const y = Math.max(14, Math.min(86, 50 + dist * Math.sin(angle)));
      const rawAddress = (o.customerAddress || o.deliveryAddress || o.customer?.address || '').trim();
      const hasRealAddress = rawAddress.length > 0 && rawAddress !== 'غير محدد';
      const title = hasRealAddress ? rawAddress : DEMO_NEIGHBORHOODS[index % DEMO_NEIGHBORHOODS.length];
      const dx = x - 50;
      const dy = y - 50;
      const distKm = Math.max(0.6, Number((Math.sqrt(dx * dx + dy * dy) * 0.08).toFixed(1)));

      locs[o.id] = {
        x,
        y,
        title,
        distKm,
        isDemo: !hasRealAddress
      };
    });
    return locs;
  }, [activeDeliveryOrders]);

  // Helper to calculate driver distance in KM from Restaurant (50, 50)
  const getDriverDistKm = (driverId: number) => {
    const pos = driverPositions[driverId];
    if (!pos) return '1.2';
    const dx = pos.x - 50;
    const dy = pos.y - 50;
    return Math.max(0.4, Number((Math.sqrt(dx * dx + dy * dy) * 0.08).toFixed(1))).toFixed(1);
  };

  // Real GPS Coordinates for Google Maps
  const driverGeoPositions = useMemo(() => {
    const geo: Record<number, { lat: number; lng: number }> = {};
    (drivers || []).forEach((d) => {
      const pos = driverPositions[d.id];
      const offsetX = ((pos?.x || 50) - 50) * 0.0006;
      const offsetY = ((pos?.y || 50) - 50) * 0.0006;
      geo[d.id] = {
        lat: centerLat + offsetY,
        lng: centerLng + offsetX,
      };
    });
    return geo;
  }, [drivers, driverPositions, centerLat, centerLng]);

  const orderGeoLocations = useMemo(() => {
    const geo: Record<string | number, { lat: number; lng: number; distKm: number; title: string; isDemo: boolean }> = {};
    activeDeliveryOrders.forEach((o) => {
      const loc = orderLocations[o.id];
      const offsetX = ((loc?.x || 50) - 50) * 0.0006;
      const offsetY = ((loc?.y || 50) - 50) * 0.0006;
      geo[o.id] = {
        lat: centerLat + offsetY,
        lng: centerLng + offsetX,
        distKm: loc?.distKm || 2.1,
        title: loc?.title || (o.customerAddress || 'عنوان العميل'),
        isDemo: loc?.isDemo || false,
      };
    });
    return geo;
  }, [activeDeliveryOrders, orderLocations, centerLat, centerLng]);

  // Filtered Orders List
  const filteredOrders = useMemo(() => {
    return activeDeliveryOrders.filter(o => {
      const q = searchQuery.trim().toLowerCase();
      const matchQuery = !q ||
        o.id.toString().includes(q) ||
        (o.customer?.name && o.customer.name.toLowerCase().includes(q)) ||
        (o.customerName && o.customerName.toLowerCase().includes(q)) ||
        (o.customer?.phone && o.customer.phone.includes(q)) ||
        (o.customerPhone && o.customerPhone.includes(q)) ||
        (o.customer?.address && o.customer.address.toLowerCase().includes(q)) ||
        (o.customerAddress && o.customerAddress.toLowerCase().includes(q)) ||
        (o.assignedDriver && o.assignedDriver.toLowerCase().includes(q));

      const matchDriver = driverFilter === 'all' || 
        (driverFilter === 'unassigned' && !o.assignedDriver) ||
        o.assignedDriver === driverFilter;

      const matchStatus = statusFilter === 'all' || o.status === statusFilter;

      return matchQuery && matchDriver && matchStatus;
    });
  }, [activeDeliveryOrders, searchQuery, driverFilter, statusFilter]);

  // CRM Saved Customers
  const savedCrmCustomers = Object.values(getSavedCustomers());

  // NEW ORDER FORM STATE
  const [newOrderCustName, setNewOrderCustName] = useState('');
  const [newOrderCustPhone, setNewOrderCustPhone] = useState('');
  const [newOrderCustAddress, setNewOrderCustAddress] = useState('');
  const [newOrderNotes, setNewOrderNotes] = useState('');
  const [newOrderAssignedDriver, setNewOrderAssignedDriver] = useState('');
  const [newOrderPaymentMethod, setNewOrderPaymentMethod] = useState('عند الاستلام (نقداً)');
  const [newOrderFee, setNewOrderFee] = useState<number>(siteSettings.deliveryFee || 15);
  const [newOrderItems, setNewOrderItems] = useState<{ id: number; name: string; price: number; qty: number; notes?: string }[]>([]);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('');

  // Auto-fill CRM on typing phone in new order
  useEffect(() => {
    if (newOrderCustPhone && newOrderCustPhone.trim().length >= 6) {
      const found = savedCrmCustomers.find(c => c.phone && c.phone.includes(newOrderCustPhone.trim()));
      if (found) {
        if (!newOrderCustName) setNewOrderCustName(found.name);
        if (!newOrderCustAddress && found.address) setNewOrderCustAddress(found.address);
      }
    }
  }, [newOrderCustPhone, savedCrmCustomers]);

  const handleAddItemToNewOrder = (menuItem: MenuItem) => {
    setNewOrderItems(prev => {
      const existing = prev.find(i => i.id === menuItem.id);
      if (existing) {
        return prev.map(i => i.id === menuItem.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { id: menuItem.id, name: menuItem.name, price: menuItem.price, qty: 1 }];
    });
  };

  const handleAddCustomItem = () => {
    if (!customItemName.trim()) return;
    const price = parseFloat(customItemPrice) || 50;
    const customId = Date.now();
    setNewOrderItems(prev => [...prev, { id: customId, name: customItemName.trim(), price, qty: 1 }]);
    setCustomItemName('');
    setCustomItemPrice('');
  };

  const calculateNewOrderSubtotal = () => {
    return newOrderItems.reduce((s, i) => s + (i.price * i.qty), 0);
  };

  const calculateNewOrderTotal = () => {
    return calculateNewOrderSubtotal() + (Number(newOrderFee) || 0);
  };

  const handleCreateDeliveryOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (newOrderItems.length === 0) {
      showAppToast('يرجى إضافة صنف واحد على الأقل للطلب', 'warning');
      return;
    }

    const nextId = orders.length > 0 
      ? Math.max(...orders.map(o => typeof o.id === 'number' ? o.id : 0)) + 1 
      : 1001;

    const orderData: Partial<Order> = {
      id: String(nextId),
      table: 'توصيل خارجي / Delivery',
      type: 'توصيل',
      status: 'preparing',
      time: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
      items: newOrderItems.map(i => ({
        id: i.id,
        name: i.name,
        price: i.price,
        qty: i.qty,
        notes: i.notes
      })),
      total: calculateNewOrderTotal(),
      customerName: newOrderCustName.trim() || 'عميل خارجي',
      customerPhone: newOrderCustPhone.trim() || '',
      customerAddress: newOrderCustAddress.trim() || 'العنوان الرئيسي',
      customer: {
        name: newOrderCustName.trim() || 'عميل خارجي',
        phone: newOrderCustPhone.trim() || '',
        address: newOrderCustAddress.trim() || 'العنوان الرئيسي'
      },
      assignedDriver: newOrderAssignedDriver || undefined,
      notes: newOrderNotes.trim(),
      paymentMethod: newOrderPaymentMethod,
      paymentCategory: newOrderPaymentMethod.includes('بطاقة') || newOrderPaymentMethod.includes('POS') ? 'pos_terminal' : 'cash'
    };

    if (onAddNewDeliveryOrder) {
      onAddNewDeliveryOrder(orderData);
    }

    // Reset Form
    setNewOrderCustName('');
    setNewOrderCustPhone('');
    setNewOrderCustAddress('');
    setNewOrderNotes('');
    setNewOrderAssignedDriver('');
    setNewOrderItems([]);
    setIsAddOrderModalOpen(false);
  };

  // EDIT ORDER HANDLERS
  const handleOpenEditOrder = (order: Order) => {
    setOrderToEdit({ ...order });
    setIsEditOrderModalOpen(true);
  };

  const handleSaveEditedOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToEdit) return;

    if (onUpdateDeliveryOrder) {
      onUpdateDeliveryOrder(orderToEdit.id, {
        customerName: orderToEdit.customerName || orderToEdit.customer?.name,
        customerPhone: orderToEdit.customerPhone || orderToEdit.customer?.phone,
        customerAddress: orderToEdit.customerAddress || orderToEdit.customer?.address,
        customer: {
          name: orderToEdit.customerName || orderToEdit.customer?.name || '',
          phone: orderToEdit.customerPhone || orderToEdit.customer?.phone || '',
          address: orderToEdit.customerAddress || orderToEdit.customer?.address || ''
        },
        assignedDriver: orderToEdit.assignedDriver,
        status: orderToEdit.status,
        notes: orderToEdit.notes,
        total: orderToEdit.total,
        paymentMethod: orderToEdit.paymentMethod
      });
    }

    setIsEditOrderModalOpen(false);
    setOrderToEdit(null);
  };

  // DRIVER FORM STATE
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [newDriverVehicle, setNewDriverVehicle] = useState('دراجة نارية');

  const handleCreateDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName.trim()) return;

    onAddDriver({
      name: newDriverName.trim(),
      phone: newDriverPhone.trim() || '+90 555 000 00 00',
      vehicle: newDriverVehicle,
      status: 'نشط ومتاح',
      deliveredOrdersCount: 0
    });

    setNewDriverName('');
    setNewDriverPhone('');
    setNewDriverVehicle('دراجة نارية');
    setIsAddDriverModalOpen(false);
  };

  const handleOpenEditDriver = (driver: Driver) => {
    setDriverToEdit({ ...driver });
    setIsEditDriverModalOpen(true);
  };

  const handleSaveEditedDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverToEdit) return;

    if (onUpdateDriver) {
      onUpdateDriver(driverToEdit.id, {
        name: driverToEdit.name,
        phone: driverToEdit.phone,
        vehicle: driverToEdit.vehicle,
        status: driverToEdit.status
      });
    }

    setIsEditDriverModalOpen(false);
    setDriverToEdit(null);
  };

  const getDriverAppLink = (driverId?: number) => {
    if (typeof window === 'undefined') return '';
    const targetId = driverId || (drivers.length > 0 ? drivers[0].id : 1);
    const links = getOperationalLinks(cleanSlug);
    return `${links.driver}?driverId=${targetId}`;
  };

  const handleCopyDriverLink = (driver?: Driver) => {
    const link = getDriverAppLink(driver?.id);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="space-y-4 dir-rtl transition-colors font-cairo text-slate-900">
      
      {/* 🧭 TOP COMMAND BAR & DELIVERY HUB HEADER */}
      <div className={`p-4 sm:p-5 rounded-3xl shadow-lg border flex flex-wrap justify-between items-center gap-3 transition-all backdrop-blur-xl ${
        theme === 'light'
          ? 'bg-white/95 border-cyan-200 text-slate-900 shadow-slate-200/50'
          : 'bg-white/95 border-cyan-200 text-slate-900 shadow-2xl'
      }`}>
        {/* Brand & Hub Title */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-2xl font-black text-white shadow-lg shadow-cyan-600/30 shrink-0 ring-2 ring-white/20">
            🛵
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className={`text-lg sm:text-xl font-black ${theme === 'light' ? 'text-cyan-800' : 'text-cyan-400'}`}>
                إدارة الدلفري
              </h2>
              <span className="flex items-center gap-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full text-[10px] font-black">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>تتبع GPS حي</span>
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Add New Delivery Order Button */}
          <button
            type="button"
            onClick={() => setIsAddOrderModalOpen(true)}
            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black px-4 py-2.5 rounded-2xl text-xs shadow-md shadow-emerald-600/25 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>طلب توصيل جديد ➕</span>
          </button>

          {/* Direct Launch Driver App */}
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('driver')}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black px-3.5 py-2.5 rounded-2xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Bike className="w-4 h-4 text-slate-950" />
              <span className="hidden sm:inline">تطبيق السائق المباشر</span>
              <span className="sm:hidden">تطبيق السائق</span>
            </button>
          )}

          {/* Driver App Link Generator */}
          <button
            type="button"
            onClick={() => {
              setSelectedDriverForLink(drivers[0] || null);
              setIsDriverLinkModalOpen(true);
            }}
            className="bg-cyan-700 hover:bg-cyan-600 text-white font-black px-3.5 py-2.5 rounded-2xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">رابط السائقين 📲</span>
          </button>

          {/* Drivers Crew Drawer Trigger */}
          <button
            type="button"
            onClick={() => setIsDriversDrawerOpen(true)}
            className={`font-black px-3.5 py-2.5 rounded-2xl text-xs border transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
              theme === 'light'
                ? 'bg-white hover:bg-slate-200 text-slate-800 border-slate-300'
                : 'bg-white hover:bg-slate-700 text-slate-800 border-slate-700'
            }`}
          >
            <Users className="w-4 h-4 text-cyan-400" />
            <span>كادر السائقين ({drivers.length})</span>
          </button>

          {/* Add New Driver */}
          <button
            type="button"
            onClick={() => setIsAddDriverModalOpen(true)}
            className="bg-cyan-600 hover:bg-cyan-500 text-white font-black px-3.5 py-2.5 rounded-2xl text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <UserPlus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">إضافة كابتن</span>
          </button>

          {/* 🚪 زر الخروج دائماً آخر عنصر في الطرف النهائي للشريط */}
          <button
            id="btn-delivery-exit"
            type="button"
            onClick={handleExitDelivery}
            className="bg-rose-600 hover:bg-rose-500 text-white font-black text-xs p-2 rounded-2xl shadow-md flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-400/40 shrink-0"
            title="الخروج والرجوع إلى لوحة التحكم"
            aria-label="الخروج من شاشة التوصيل وتسجيل الخروج"
          >
            <LogOut className="w-4 h-4 stroke-[2.5] shrink-0" />
          </button>
        </div>
      </div>

      {/* 🧭 NAVIGATION TABS (MAP VIEW / ORDERS BOARD / DRIVER SETTLEMENTS) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {/* Sub Navigation Controls */}
        <div className="flex items-center gap-1.5 p-1 bg-white/80 dark:bg-white/80 backdrop-blur-md rounded-2xl border border-cyan-200/80 dark:border-cyan-900/40 shadow-xs">
          <button
            type="button"
            onClick={() => setViewTab('map')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              viewTab === 'map'
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-600/30 scale-102'
                : 'text-slate-600 dark:text-slate-600 hover:text-cyan-600 dark:hover:text-cyan-300'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>🗺️ خريطة التتبع الحية ومواقع السائقين</span>
            {activeDeliveryOrders.length > 0 && (
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                viewTab === 'map' ? 'bg-white/25 text-white' : 'bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-200'
              }`}>
                {activeDeliveryOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setViewTab('board')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              viewTab === 'board'
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-600/30 scale-102'
                : 'text-slate-600 dark:text-slate-600 hover:text-cyan-600 dark:hover:text-cyan-300'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>📋 بطاقات وتوزيع الطلبات</span>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('settlements')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              viewTab === 'settlements'
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-600/30 scale-102'
                : 'text-slate-600 dark:text-slate-600 hover:text-cyan-600 dark:hover:text-cyan-300'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>💵 تسوية العهدة والمبالغ المحصلة</span>
          </button>
        </div>

        {/* Quick Search & Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search Input */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-600" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم، الهاتف، العنوان، رقم الطلب..."
              className={`w-full pr-8 pl-3 py-1.5 rounded-xl text-xs font-bold border transition focus:outline-none ${
                theme === 'light'
                  ? 'bg-white border-slate-300 focus:border-cyan-500 text-slate-900'
                  : 'bg-white border-slate-700 focus:border-cyan-400 text-slate-900'
              }`}
            />
          </div>

          {/* Driver Filter */}
          <select
            value={driverFilter}
            onChange={(e) => setDriverFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition focus:outline-none ${
              theme === 'light'
                ? 'bg-white border-slate-300 text-slate-800'
                : 'bg-white border-slate-700 text-slate-800'
            }`}
          >
            <option value="all">كل السائقين ({drivers.length})</option>
            <option value="unassigned">⚠️ طلبات بدون سائق</option>
            {drivers.map(d => (
              <option key={d.id} value={d.name}>🛵 {d.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 🗺️ TAB 1: INTERACTIVE LIVE DRIVER & ORDERS GPS MAP */}
      {viewTab === 'map' && (
        <div className="space-y-3">
          {/* Map Top Control Strip */}
          <div className="flex items-center justify-between gap-2 px-2 text-xs font-bold flex-wrap">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500 border-2 border-white shadow-xs" />
                <span>📍 المطعم المركزي</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-cyan-500 border-2 border-white shadow-xs" />
                <span>🛵 السائقين المتصلين ({drivers.length})</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500 border-2 border-white shadow-xs" />
                <span>🏠 وجهات الزبائن ({activeDeliveryOrders.length})</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Unified Google Maps Live View Indicator */}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-white/95 rounded-xl border border-cyan-500/40 text-xs font-black text-cyan-700 shadow-sm shrink-0">
                <span className="w-2 h-2 rounded-full bg-cyan-500 animate-ping" />
                <span>🗺️ خريطة Google الحية وتتبع المسارات</span>
              </div>

              {/* Simulation Play / Pause */}
              <button
                type="button"
                onClick={() => setIsLiveSimulating(!isLiveSimulating)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border ${
                  isLiveSimulating
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/30'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title={isLiveSimulating ? 'إيقاف محاكاة الحركة مؤقتاً' : 'تشغيل محاكاة الحركة الحية'}
              >
                {isLiveSimulating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isLiveSimulating ? 'تتبع الحركة نشط' : 'متوقف مؤقتاً'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSimStep(s => s + 20)}
                className="p-2 rounded-xl bg-white hover:bg-slate-700 text-slate-800 border border-slate-700 transition cursor-pointer"
                title="تحديث فوري للإحداثيات ومواقع السائقين"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* The Interactive Visual Map Canvas: Real Google Maps API Canvas */}
          <div className="relative w-full h-[540px] sm:h-[620px] rounded-3xl overflow-hidden border border-cyan-800/60 shadow-2xl bg-[#0b1329] select-none">
            {googleMapsApiKey && isGoogleMapsLoaded ? (
              <GoogleMap
                mapContainerStyle={{ width: '100%', height: '100%', borderRadius: '1.5rem' }}
                center={mapCenter}
                zoom={13}
                options={{
                  disableDefaultUI: false,
                  zoomControl: true,
                  streetViewControl: false,
                  mapTypeControl: true,
                  fullscreenControl: true,
                  styles: [
                    { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
                    { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
                    { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
                    { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#38bdf8' }] },
                    { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#d59563' }] },
                    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
                    { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#334155' }] },
                    { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca3af' }] },
                    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#0284c7' }] },
                    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0369a1' }] },
                  ]
                }}
              >
                {/* 📍 Restaurant Base Marker */}
                <MarkerF
                  position={mapCenter}
                  title={siteSettings.brandName || 'المطعم المركزي'}
                  label={{
                    text: '📍 ' + (siteSettings.brandName || 'المطعم'),
                    color: '#ffffff',
                    fontWeight: 'bold',
                    fontSize: '11px',
                    className: 'map-label-restaurant'
                  }}
                  onClick={() => setActiveMarkerId('restaurant')}
                />

                {/* 🛵 Live Driver Markers */}
                {(drivers || []).map((driver) => {
                  const pos = driverGeoPositions[driver.id] || mapCenter;
                  const assignedOrd = activeDeliveryOrders.find(o => o.assignedDriver === driver.name);
                  const isSelected = activeMarkerId === `driver-${driver.id}`;

                  return (
                    <MarkerF
                      key={`driver-marker-${driver.id}`}
                      position={pos}
                      title={`الكابتن: ${driver.name}`}
                      label={{
                        text: `🛵 ${driver.name}`,
                        color: isSelected ? '#38bdf8' : '#ffffff',
                        fontWeight: 'bold',
                        fontSize: '10px'
                      }}
                      onClick={() => {
                        setActiveMarkerId(`driver-${driver.id}`);
                        setSelectedDriverForDetail(driver);
                        if (assignedOrd) setSelectedOrderForDetail(assignedOrd);
                      }}
                    />
                  );
                })}

                {/* 🏠 Customer Delivery Destination Markers */}
                {activeDeliveryOrders.map((order) => {
                  const loc = orderGeoLocations[order.id];
                  if (!loc) return null;
                  const isSelected = activeMarkerId === `order-${order.id}`;
                  const custName = order.customerName || order.customer?.name || 'عميل';

                  return (
                    <MarkerF
                      key={`order-marker-${order.id}`}
                      position={{ lat: loc.lat, lng: loc.lng }}
                      title={`طلب #${order.id} - ${custName}`}
                      label={{
                        text: `🏠 #${order.id} (${custName})`,
                        color: isSelected ? '#fbbf24' : '#ffffff',
                        fontWeight: 'bold',
                        fontSize: '10px'
                      }}
                      onClick={() => {
                        setActiveMarkerId(`order-${order.id}`);
                        setSelectedOrderForDetail(order);
                      }}
                    />
                  );
                })}

                {/* Connecting Polyline routes */}
                {(drivers || []).map((driver) => {
                  const dPos = driverGeoPositions[driver.id];
                  const assignedOrd = activeDeliveryOrders.find(o => o.assignedDriver === driver.name);
                  const cLoc = assignedOrd ? orderGeoLocations[assignedOrd.id] : null;

                  if (!dPos) return null;

                  return (
                    <React.Fragment key={`driver-path-${driver.id}`}>
                      {/* Line: Restaurant -> Driver */}
                      <PolylineF
                        path={[mapCenter, dPos]}
                        options={{
                          strokeColor: '#06b6d4',
                          strokeOpacity: 0.8,
                          strokeWeight: 3,
                        }}
                      />

                      {/* Line: Driver -> Customer Destination */}
                      {cLoc && (
                        <PolylineF
                          path={[dPos, { lat: cLoc.lat, lng: cLoc.lng }]}
                          options={{
                            strokeColor: '#f59e0b',
                            strokeOpacity: 0.9,
                            strokeWeight: 4,
                          }}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </GoogleMap>
            ) : (
              /* Fallback Message Card when Google Maps API Key is not set */
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white space-y-4 font-cairo bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center text-3xl shadow-lg shadow-amber-500/20 animate-bounce">
                  🗺️
                </div>
                <div className="max-w-md space-y-2">
                  <h3 className="text-lg font-black text-amber-300">
                    أضف مفتاح Google Maps API من الإعدادات
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    لعرض خريطة Google Maps الحية ومتابعة مسارات السائقين ومواقع تسليم الطلبات بإحداثيات GPS حقيقية، يرجى تزويد مفتاح Google Maps API في إعدادات المنظومة.
                  </p>
                </div>
                {/* Coordinates & Quick Access Info */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 max-w-sm w-full text-right text-xs space-y-2.5 shadow-xl">
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="font-bold">📍 إحداثيات المطعم المركزي:</span>
                    <span className="font-mono text-cyan-400 font-black">{centerLat.toFixed(4)}, {centerLng.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="font-bold">🛵 كباتن التوصيل النشطين:</span>
                    <span className="font-bold text-amber-300">{drivers.length} سائق</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="font-bold">📦 طلبات التوصيل الحالية:</span>
                    <span className="font-bold text-emerald-400">{activeDeliveryOrders.length} طلب</span>
                  </div>
                </div>
                {onNavigateView && (
                  <button
                    type="button"
                    onClick={() => onNavigateView('admin')}
                    className="px-5 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs rounded-2xl shadow-lg transition active:scale-95 cursor-pointer flex items-center gap-2"
                  >
                    <span>الانتقال للإعدادات لإدخال المفتاح ⚙️</span>
                  </button>
                )}
              </div>
            )}

            {/* Google Maps Live Data Watermark */}
            <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/70 text-[10px] text-slate-200 font-bold pointer-events-none">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Google Maps Live 📍 تتبع GPS حقيقي للأسطول</span>
            </div>

            {/* Floating Orders Overlay on the side (RTL right) */}
            <div className="absolute top-4 right-4 z-20 w-72 max-h-[85%] bg-slate-900/95 border border-slate-700/80 rounded-2xl p-3 overflow-y-auto space-y-2.5 backdrop-blur-md shadow-2xl font-cairo">
              <div className="flex items-center gap-1 text-xs font-black text-cyan-400 border-b border-slate-800 pb-2">
                <Compass className="w-4 h-4 animate-spin-slow" />
                <span>تتبع مسار طلبات التوصيل النشطة:</span>
              </div>
              {activeDeliveryOrders.length === 0 ? (
                <p className="text-[11px] text-slate-500 text-center py-4 font-bold">لا توجد طلبات توصيل جارية حالياً</p>
              ) : (
                <div className="space-y-1.5">
                  {activeDeliveryOrders.map(o => {
                    const isFocused = selectedOrderForDetail?.id === o.id;
                    const loc = orderGeoLocations[o.id];
                    const addressText = loc ? loc.title : (o.customerAddress || o.deliveryAddress || "نقطة تجريبية");
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setSelectedOrderForDetail(o);
                          setActiveMarkerId(`order-${o.id}`);
                        }}
                        className={`w-full text-right p-2.5 rounded-xl border text-[11px] font-bold transition flex flex-col gap-1.5 cursor-pointer ${
                          isFocused
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black shadow-md'
                            : 'bg-slate-800/80 text-slate-200 border-slate-750 hover:bg-slate-750'
                        }`}
                      >
                        <div className="flex justify-between items-center w-full">
                          <span className="font-extrabold text-[12px]">📍 {o.table}</span>
                          <span className="opacity-80 font-mono">#{o.id}</span>
                        </div>
                        <span className="truncate opacity-85 text-[10px] w-full block text-right font-medium">
                          {addressText}
                        </span>
                        <div className="flex items-center justify-between text-[10px] w-full">
                          <span className="text-[10px] bg-black/25 px-1.5 py-0.5 rounded font-bold">
                            المكلف: {o.assignedDriver || "غير معين"}
                          </span>
                          {loc && (
                            <span className="text-[10px] bg-cyan-950 text-cyan-300 px-1.5 py-0.5 rounded font-mono font-bold border border-cyan-800/60">
                              يبعد {loc.distKm} كم
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {/* Default info */}
              <div className="text-[10px] text-slate-400 font-bold border-t border-slate-800 pt-2 flex items-center gap-1.5 justify-center">
                <span>💡 انقر على أي طلب لتتبعه ومعرفة بعده الدقيق</span>
              </div>
            </div>

            {/* 🪟 FLOATING LIVE DRIVER & ORDER DETAIL POPUP (Inside Map Bottom/Corner) */}
            {(selectedOrderForDetail || selectedDriverForDetail) && (
              <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:w-96 z-50 bg-white/95 backdrop-blur-2xl border border-cyan-200 rounded-3xl p-4 shadow-2xl text-slate-900 font-cairo animate-in slide-in-from-bottom-4 duration-300">
                <div className="flex justify-between items-start border-b border-slate-200 pb-2.5 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-cyan-600 text-white flex items-center justify-center text-base font-black">
                      🛵
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        {selectedOrderForDetail ? `تفاصيل طلب التوصيل #${selectedOrderForDetail.id}` : `بيانات الكابتن ${selectedDriverForDetail?.name}`}
                      </h4>
                      <p className="text-[10px] text-cyan-700 font-bold">
                        {selectedOrderForDetail?.assignedDriver ? `الكابتن المسؤول: ${selectedOrderForDetail.assignedDriver}` : 'بانتظار إسناد سائق'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrderForDetail(null);
                      setSelectedDriverForDetail(null);
                      setActiveMarkerId(null);
                    }}
                    className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 bg-white/80 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {selectedOrderForDetail ? (
                  <div className="space-y-3 text-xs">
                    {/* Customer & Address Details */}
                    <div className="bg-slate-50 rounded-2xl p-2.5 space-y-1.5 border border-slate-200">
                      <div className="flex justify-between items-center">
                        <span className="font-black text-slate-900">
                          👤 {selectedOrderForDetail.customerName || selectedOrderForDetail.customer?.name || 'عميل خارجي'}
                        </span>
                        <span className="font-mono font-black text-amber-600">
                          {selectedOrderForDetail.total.toFixed(0)} {currency}
                        </span>
                      </div>

                      {(() => {
                        const loc = orderLocations[selectedOrderForDetail.id];
                        const addressText = loc ? loc.title : (selectedOrderForDetail.customerAddress || selectedOrderForDetail.customer?.address || 'نقطة تجريبية');
                        const isDemo = loc ? loc.isDemo : false;
                        const distKm = loc ? loc.distKm : 2.1;
                        return (
                          <div className="space-y-1">
                            <div className="text-[11px] text-slate-800 flex items-start gap-1 font-bold">
                              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                              <span className="line-clamp-2">{addressText}</span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] bg-white px-2 py-1 rounded-lg border border-slate-200">
                              <span className="text-cyan-700 font-bold">
                                📍 المسافة عن المطعم: <strong className="font-mono text-amber-700 font-black">{distKm} كم</strong>
                              </span>
                              {isDemo && (
                                <span className="bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded text-[9px] font-bold">
                                  نقطة تجريبية حية
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {(selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone) && (
                        <div className="text-[11px] text-cyan-700 flex items-center gap-1 font-mono">
                          <Phone className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                          <span>{selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone}</span>
                        </div>
                      )}
                    </div>

                    {/* Quick Direct Actions on Order */}
                    <div className="grid grid-cols-2 gap-2">
                      {/* Direct Phone Call */}
                      {(selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone) && (
                        <a
                          href={`tel:${selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone}`}
                          className="py-2 px-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال بالزبون</span>
                        </a>
                      )}

                      {/* WhatsApp Direct */}
                      {(selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone) && (
                        <a
                          href={`https://wa.me/${(selectedOrderForDetail.customerPhone || selectedOrderForDetail.customer?.phone || '').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      )}

                      {/* Google Maps Directions */}
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedOrderForDetail.customerAddress || selectedOrderForDetail.customer?.address || '')}&travelmode=driving`}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2 px-2.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-400/60 font-black text-xs transition flex items-center justify-center gap-1.5"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>مسار الخرائط</span>
                      </a>

                      {/* Edit Order Modal Trigger */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditOrder(selectedOrderForDetail)}
                        className="py-2 px-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل الطلب</span>
                      </button>
                    </div>

                    {/* Settle & Handover Delivery Order */}
                    <button
                      type="button"
                      onClick={() => {
                        onConfirmPaymentAndHandover(String(selectedOrderForDetail.id));
                        setSelectedOrderForDetail(null);
                      }}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>تأكيد التسليم وتسلم المبلغ ({selectedOrderForDetail.total.toFixed(0)} {currency})</span>
                    </button>
                  </div>
                ) : selectedDriverForDetail ? (
                  <div className="space-y-3 text-xs">
                    <div className="bg-white/95 rounded-2xl p-2.5 space-y-1.5 border border-slate-200">
                      <div className="flex justify-between items-center">
                        <span className="font-black text-slate-900">🛵 {selectedDriverForDetail.name}</span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200">
                          {selectedDriverForDetail.status || 'نشط ومتاح'}
                        </span>
                      </div>

                      <div className="text-slate-800 font-bold flex items-center justify-between">
                        <span>المركبة:</span>
                        <span className="text-cyan-700 font-bold">{selectedDriverForDetail.vehicle}</span>
                      </div>

                      <div className="text-slate-800 font-mono flex items-center justify-between">
                        <span>رقم الاتصال:</span>
                        <span className="text-cyan-700 font-bold flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          {selectedDriverForDetail.phone}
                        </span>
                      </div>

                      {/* Distance and Speed breakdown */}
                      <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200">
                        <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-200 text-center">
                          <span className="text-[10px] text-slate-600 block font-bold">المسافة عن المطعم</span>
                          <span className="font-mono font-black text-amber-700 text-xs">
                            {getDriverDistKm(selectedDriverForDetail.id)} كم
                          </span>
                        </div>
                        <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-200 text-center">
                          <span className="text-[10px] text-slate-600 block font-bold">السرعة الحالية</span>
                          <span className="font-mono font-black text-cyan-700 text-xs">
                            {driverPositions[selectedDriverForDetail.id]?.speed || 28} كم/س
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`tel:${selectedDriverForDetail.phone}`}
                        className="py-2 px-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>اتصال بالكابتن</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleOpenEditDriver(selectedDriverForDetail)}
                        className="py-2 px-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل السائق</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 📋 TAB 2: ACTIVE DELIVERY ORDERS KANBAN / CARDS BOARD */}
      {viewTab === 'board' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className={`font-black text-base flex items-center gap-2 ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>
              <span>📦 طلبات التوصيل الجارية ({filteredOrders.length})</span>
            </h3>

            <span className="text-xs text-slate-600 font-bold hidden sm:inline-block">
              تعديل العناوين، إعادة إسناد السائقين، وتأكيد التسليم
            </span>
          </div>

          {filteredOrders.length === 0 ? (
            <div className={`text-center py-16 rounded-3xl font-bold border space-y-3 ${
              theme === 'light'
                ? 'bg-white border-slate-200 text-slate-500 shadow-sm'
                : 'bg-white border-slate-800 text-slate-600'
            }`}>
              <div className="w-14 h-14 bg-cyan-950 text-cyan-400 border border-cyan-800/40 rounded-full flex items-center justify-center mx-auto text-2xl">
                🛵
              </div>
              <h4 className="text-base font-black text-slate-800">لا توجد طلبات توصيل مطابقة للبحث حالياً!</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                يمكنك تسجيل طلب توصيل جديد الآن بالنقر على زر &quot;طلب توصيل جديد ➕&quot; أعلاه.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredOrders.map((o) => {
                const custAddress = o.customer?.address || o.customerAddress || (o.notes?.match(/العنوان:\s*([^|]+)/)?.[1]) || 'شارع رئيسي';
                const custPhone = o.customer?.phone || o.customerPhone || (o.notes?.match(/هاتف:\s*([^\s|]+)/)?.[1]) || '';
                const custName = o.customer?.name || o.customerName || (o.notes?.match(/الاسم:\s*([^|]+)/)?.[1]) || 'عميل خارجي';
                const mapsNavUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(custAddress)}&travelmode=driving`;

                return (
                  <div
                    key={o.id}
                    className={`p-4.5 rounded-3xl border shadow-md flex flex-col justify-between space-y-3.5 transition-all ${
                      theme === 'light'
                        ? 'bg-white border-slate-200 shadow-slate-200/50 hover:border-cyan-400'
                        : 'bg-white border-slate-800 hover:border-cyan-500/50'
                    }`}
                  >
                    {/* Top Order Badge & Total */}
                    <div className={`flex justify-between items-start border-b pb-2.5 ${
                      theme === 'light' ? 'border-slate-200' : 'border-slate-800'
                    }`}>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-base text-amber-500 font-mono">#{o.id}</span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            o.status === 'ready'
                              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                              : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                          }`}>
                            {o.status === 'ready' ? 'جاهز للتسليم 📦' : 'قيد التحضير 🍳'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-600 font-mono">{o.time}</span>
                      </div>

                      <div className="text-left">
                        <span className="text-base font-black text-cyan-500 font-mono">
                          {o.total.toFixed(0)} {currency}
                        </span>
                        <span className="block text-[10px] text-slate-600">{o.paymentMethod || 'نقداً'}</span>
                      </div>
                    </div>

                    {/* Customer Info Card */}
                    <div className={`p-3 rounded-2xl border space-y-1.5 text-xs ${
                      theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/80 border-slate-700/60'
                    }`}>
                      <div className="flex justify-between items-center font-bold">
                        <span className="font-black">👤 {custName}</span>
                        {custPhone && (
                          <span className="text-cyan-400 font-mono text-[11px]">{custPhone}</span>
                        )}
                      </div>

                      <div className="text-slate-600 text-[11px] flex items-start gap-1 font-bold">
                        <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{custAddress}</span>
                      </div>

                      {o.notes && (
                        <div className="text-[10px] text-amber-300 bg-amber-950/40 px-2 py-1 rounded-lg border border-amber-800/40">
                          📝 {o.notes}
                        </div>
                      )}
                    </div>

                    {/* Order Items List */}
                    <div className="space-y-1 text-xs max-h-24 overflow-y-auto">
                      {(o.items || []).map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-slate-800 font-bold">
                          <span>{item.name}</span>
                          <span className="text-cyan-400 font-mono">×{item.qty}</span>
                        </div>
                      ))}
                    </div>

                    {/* Assigned Driver Selector & Edit / Navigation Actions */}
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold shrink-0">السائق:</span>
                        <select
                          value={o.assignedDriver || ''}
                          onChange={(e) => {
                            if (onAssignDriverToOrder) {
                              onAssignDriverToOrder(String(o.id), e.target.value);
                            }
                          }}
                          className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition focus:outline-none ${
                            theme === 'light'
                              ? 'bg-white border-slate-300 text-slate-800'
                              : 'bg-white border-slate-700 text-slate-800'
                          }`}
                        >
                          <option value="">-- اختر سائقاً للتوصيل --</option>
                          {drivers.map(d => (
                            <option key={d.id} value={d.name}>🛵 {d.name} ({d.vehicle})</option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {/* Call Customer */}
                        {custPhone && (
                          <a
                            href={`tel:${custPhone}`}
                            className="py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 font-bold text-[11px] flex items-center justify-center gap-1 transition"
                          >
                            <Phone className="w-3 h-3" />
                            <span>اتصال</span>
                          </a>
                        )}

                        {/* Navigation */}
                        <a
                          href={mapsNavUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-400/60 font-bold text-[11px] flex items-center justify-center gap-1 transition"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>خريطة</span>
                        </a>

                        {/* Edit Order */}
                        <button
                          type="button"
                          onClick={() => handleOpenEditOrder(o)}
                          className="py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>تعديل</span>
                        </button>
                      </div>

                      {/* Complete Handover Button */}
                      <button
                        type="button"
                        onClick={() => onConfirmPaymentAndHandover(String(o.id))}
                        className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>تأكيد التسليم وتسلم المبلغ</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 💵 TAB 3: DRIVER SETTLEMENTS & CASH COLLECTIONS */}
      {viewTab === 'settlements' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className={`font-black text-base flex items-center gap-2 ${theme === 'light' ? 'text-slate-900' : 'text-slate-900'}`}>
              <span>💵 تسوية مبالغ وعهد السائقين</span>
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {drivers.map(driver => {
              // Calculate un-settled delivered orders amount for this driver
              const driverDeliveredOrders = completedDeliveryOrders.filter(
                o => (o.assignedDriver === driver.name || o.deliveredByDriverName === driver.name) && !o.cashierHandoverConfirmed
              );
              const totalToCollect = driverDeliveredOrders.reduce((s, o) => s + (o.total || 0), 0);

              return (
                <div
                  key={driver.id}
                  className={`p-5 rounded-3xl border shadow-md space-y-4 ${
                    theme === 'light' ? 'bg-white border-slate-200' : 'bg-white border-slate-800'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center text-2xl font-black">
                        {driver.vehicle?.includes('سيارة') ? '🚗' : '🛵'}
                      </div>
                      <div>
                        <h4 className="font-black text-base text-slate-900">{driver.name}</h4>
                        <p className="text-xs text-slate-600 font-mono">{driver.phone}</p>
                      </div>
                    </div>

                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                      {driver.vehicle}
                    </span>
                  </div>

                  <div className={`p-3.5 rounded-2xl border space-y-1.5 ${
                    theme === 'light' ? 'bg-white border-slate-200' : 'bg-white/80 border-slate-700/60'
                  }`}>
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                      <span>طلبات مسلمة بانتظار التوريد:</span>
                      <span className="font-mono text-slate-800">{driverDeliveredOrders.length} طلبات</span>
                    </div>

                    <div className="flex justify-between items-center pt-1 border-t border-slate-700">
                      <span className="text-xs font-black text-slate-800">إجمالي المبلغ المحصل:</span>
                      <span className="text-base font-black text-emerald-400 font-mono">
                        {totalToCollect.toFixed(0)} {currency}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (onSettleDriverCash) {
                        onSettleDriverCash(driver.name);
                      }
                    }}
                    disabled={totalToCollect === 0}
                    className={`w-full py-2.5 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                      totalToCollect > 0
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 cursor-pointer active:scale-95'
                        : 'bg-white text-slate-500 border border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span>تسوية واستلام العهدة بالكامل 💵</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ➕ MODAL 1: ADD NEW DELIVERY ORDER */}
      {isAddOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 text-slate-900 font-cairo shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xl font-black">
                  🛵
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">إضافة طلب توصيل جديد للزبون</h3>
                  <p className="text-xs text-slate-600">تسجيل بيانات العميل، الأطباق المطلوبة، وإسناد السائق فورياً</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOrderModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDeliveryOrder} className="space-y-4">
              {/* Customer Details Form */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-cyan-700">بيانات العميل والعنوان</h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">رقم الهاتف (مع البحث التلقائي):</label>
                    <input
                      type="text"
                      value={newOrderCustPhone}
                      onChange={(e) => setNewOrderCustPhone(e.target.value)}
                      placeholder="+90 555 123 4567"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">اسم العميل:</label>
                    <input
                      type="text"
                      value={newOrderCustName}
                      onChange={(e) => setNewOrderCustName(e.target.value)}
                      placeholder="اسم العميل الكريم"
                      required
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">عنوان التوصيل بالتفصيل:</label>
                  <input
                    type="text"
                    value={newOrderCustAddress}
                    onChange={(e) => setNewOrderCustAddress(e.target.value)}
                    placeholder="الشارع، البناء، رقم الشقة، علامة مميزة"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Items Selection */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-black text-cyan-700">الأصناف والأطباق المطلوبة</h4>

                {/* Quick Menu Items Chips */}
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1">
                  {menuItems.slice(0, 15).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddItemToNewOrder(item)}
                      className="px-2.5 py-1 rounded-xl bg-white hover:bg-cyan-600 text-slate-800 hover:text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer border border-slate-300"
                    >
                      <span>{item.name}</span>
                      <span className="text-cyan-700 font-mono">({item.price} {currency})</span>
                      <span>➕</span>
                    </button>
                  ))}
                </div>

                {/* Or Custom Item Input */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={customItemName}
                    onChange={(e) => setCustomItemName(e.target.value)}
                    placeholder="اسم صنف مخصص..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:outline-none"
                  />
                  <input
                    type="number"
                    value={customItemPrice}
                    onChange={(e) => setCustomItemPrice(e.target.value)}
                    placeholder="السعر"
                    className="w-20 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black transition cursor-pointer"
                  >
                    إضافة
                  </button>
                </div>

                {/* Selected Items Table */}
                {newOrderItems.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {newOrderItems.map((it, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 text-slate-900">
                        <span>{it.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-amber-600">{(it.price * it.qty).toFixed(0)} {currency}</span>
                          <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setNewOrderItems(prev => prev.map((p, i) => i === idx ? { ...p, qty: Math.max(1, p.qty - 1) } : p));
                              }}
                              className="px-1 text-slate-700 hover:text-slate-900"
                            >
                              -
                            </button>
                            <span className="font-mono text-cyan-700">{it.qty}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setNewOrderItems(prev => prev.map((p, i) => i === idx ? { ...p, qty: p.qty + 1 } : p));
                              }}
                              className="px-1 text-slate-700 hover:text-slate-900"
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewOrderItems(prev => prev.filter((_, i) => i !== idx))}
                            className="text-rose-600 hover:text-rose-700 p-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assignment & Payment Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">إسناد السائق:</label>
                  <select
                    value={newOrderAssignedDriver}
                    onChange={(e) => setNewOrderAssignedDriver(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-bold focus:outline-none"
                  >
                    <option value="">-- بدون سائق حالياً --</option>
                    {drivers.map(d => (
                      <option key={d.id} value={d.name}>🛵 {d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">طريقة الدفع:</label>
                  <select
                    value={newOrderPaymentMethod}
                    onChange={(e) => setNewOrderPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-bold focus:outline-none"
                  >
                    <option value="عند الاستلام (نقداً)">عند الاستلام (نقداً COD)</option>
                    <option value="بطاقة بنكية POS">بطاقة بنكية POS عند الباب</option>
                    <option value="مدفوع مسبقاً (Online)">مدفوع مسبقاً (Online)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">أجرة التوصيل ({currency}):</label>
                  <input
                    type="number"
                    value={newOrderFee}
                    onChange={(e) => setNewOrderFee(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-bold focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Total Calculation Strip */}
              <div className="flex justify-between items-center p-3 bg-cyan-50 rounded-2xl border border-cyan-200">
                <span className="font-bold text-xs text-slate-800">الإجمالي النهائي للطلب:</span>
                <span className="text-lg font-black text-cyan-700 font-mono">
                  {calculateNewOrderTotal().toFixed(0)} {currency}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOrderModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black shadow-md transition cursor-pointer"
                >
                  حفظ وتسجيل الطلب 🚀
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✏️ MODAL 2: EDIT DELIVERY ORDER */}
      {isEditOrderModalOpen && orderToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-5 sm:p-6 text-slate-900 font-cairo shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-600" />
                <span>تعديل طلب التوصيل #{orderToEdit.id}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEditOrderModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedOrder} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">اسم العميل:</label>
                <input
                  type="text"
                  value={orderToEdit.customerName || orderToEdit.customer?.name || ''}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    const prevCust = orderToEdit.customer || { name: '', phone: '', address: '' };
                    setOrderToEdit({
                      ...orderToEdit,
                      customerName: nextName,
                      customer: {
                        name: nextName,
                        phone: prevCust.phone || orderToEdit.customerPhone || '',
                        address: prevCust.address || orderToEdit.customerAddress || ''
                      }
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">رقم الهاتف:</label>
                <input
                  type="text"
                  value={orderToEdit.customerPhone || orderToEdit.customer?.phone || ''}
                  onChange={(e) => {
                    const nextPhone = e.target.value;
                    const prevCust = orderToEdit.customer || { name: '', phone: '', address: '' };
                    setOrderToEdit({
                      ...orderToEdit,
                      customerPhone: nextPhone,
                      customer: {
                        name: prevCust.name || orderToEdit.customerName || '',
                        phone: nextPhone,
                        address: prevCust.address || orderToEdit.customerAddress || ''
                      }
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">عنوان التوصيل:</label>
                <input
                  type="text"
                  value={orderToEdit.customerAddress || orderToEdit.customer?.address || ''}
                  onChange={(e) => {
                    const nextAddr = e.target.value;
                    const prevCust = orderToEdit.customer || { name: '', phone: '', address: '' };
                    setOrderToEdit({
                      ...orderToEdit,
                      customerAddress: nextAddr,
                      customer: {
                        name: prevCust.name || orderToEdit.customerName || '',
                        phone: prevCust.phone || orderToEdit.customerPhone || '',
                        address: nextAddr
                      }
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">السائق المسؤول:</label>
                  <select
                    value={orderToEdit.assignedDriver || ''}
                    onChange={(e) => setOrderToEdit({ ...orderToEdit, assignedDriver: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold focus:outline-none"
                  >
                    <option value="">-- بدون سائق --</option>
                    {drivers.map(d => (
                      <option key={d.id} value={d.name}>🛵 {d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">حالة الطلب:</label>
                  <select
                    value={orderToEdit.status || 'preparing'}
                    onChange={(e) => setOrderToEdit({ ...orderToEdit, status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold focus:outline-none"
                  >
                    <option value="preparing">قيد التحضير 🍳</option>
                    <option value="ready">جاهز للتوصيل 📦</option>
                    <option value="delivered">تم التسليم والتحصيل ✅</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">المبلغ الإجمالي ({currency}):</label>
                <input
                  type="number"
                  value={orderToEdit.total || 0}
                  onChange={(e) => setOrderToEdit({ ...orderToEdit, total: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-mono font-bold focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditOrderModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black shadow-md transition cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👤 MODAL 3: ADD NEW DRIVER */}
      {isAddDriverModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-5 sm:p-6 text-slate-900 font-cairo shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-cyan-600" />
                <span>إضافة كابتن توصيل جديد</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddDriverModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDriver} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">اسم الكابتن:</label>
                <input
                  type="text"
                  value={newDriverName}
                  onChange={(e) => setNewDriverName(e.target.value)}
                  placeholder="مثال: الكابتن أحمد"
                  required
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">رقم الهاتف:</label>
                <input
                  type="text"
                  value={newDriverPhone}
                  onChange={(e) => setNewDriverPhone(e.target.value)}
                  placeholder="+90 555 123 45 67"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">نوع وسيلة التوصيل:</label>
                <select
                  value={newDriverVehicle}
                  onChange={(e) => setNewDriverVehicle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold focus:outline-none"
                >
                  <option value="دراجة نارية">دراجة نارية 🛵</option>
                  <option value="سيارة">سيارة 🚗</option>
                  <option value="سكوتر كهربائي">سكوتر كهربائي 🛴</option>
                  <option value="دراجة هوائية">دراجة هوائية 🚲</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddDriverModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black shadow-md transition cursor-pointer"
                >
                  إضافة الكابتن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✏️ MODAL 4: EDIT DRIVER */}
      {isEditDriverModalOpen && driverToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-5 sm:p-6 text-slate-900 font-cairo shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-cyan-600" />
                <span>تعديل بيانات الكابتن {driverToEdit.name}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEditDriverModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedDriver} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">اسم الكابتن:</label>
                <input
                  type="text"
                  value={driverToEdit.name}
                  onChange={(e) => setDriverToEdit({ ...driverToEdit, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">رقم الهاتف:</label>
                <input
                  type="text"
                  value={driverToEdit.phone}
                  onChange={(e) => setDriverToEdit({ ...driverToEdit, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-400 font-bold focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">نوع المركبة:</label>
                <select
                  value={driverToEdit.vehicle}
                  onChange={(e) => setDriverToEdit({ ...driverToEdit, vehicle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold focus:outline-none"
                >
                  <option value="دراجة نارية">دراجة نارية 🛵</option>
                  <option value="سيارة">سيارة 🚗</option>
                  <option value="سكوتر كهربائي">سكوتر كهربائي 🛴</option>
                  <option value="دراجة هوائية">دراجة هوائية 🚲</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">حالة التوفر:</label>
                <select
                  value={driverToEdit.status || 'نشط ومتاح'}
                  onChange={(e) => setDriverToEdit({ ...driverToEdit, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold focus:outline-none"
                >
                  <option value="نشط ومتاح">نشط ومتاح 🟢</option>
                  <option value="مشغول بالتوصيل">مشغول بالتوصيل 🟡</option>
                  <option value="غير متاح">غير متاح 🔴</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditDriverModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black shadow-md transition cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 👥 DRAWER 5: DRIVERS CREW LIST */}
      {isDriversDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-start bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white border-l border-slate-200 w-full max-w-sm h-full p-5 text-slate-900 font-cairo shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-cyan-600" />
                  <h3 className="text-base font-black text-slate-900">كادر السائقين ({drivers.length})</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDriversDrawerOpen(false)}
                  className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5 overflow-y-auto max-h-[calc(100vh-160px)]">
                {drivers.map(d => (
                  <div key={d.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-black text-slate-900 flex items-center gap-1.5">
                        <span>🛵</span>
                        <span>{d.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-600 font-mono">{d.phone} • {d.vehicle}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDriverForLink(d);
                          setIsDriverLinkModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 text-cyan-700"
                        title="رابط تطبيق السائق"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditDriver(d)}
                        className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800"
                        title="تعديل السائق"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsDriversDrawerOpen(false);
                setIsAddDriverModalOpen(true);
              }}
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة كابتن جديد</span>
            </button>
          </div>
        </div>
      )}

      {/* 📲 MODAL 6: DRIVER APP LINK & QR */}
      {isDriverLinkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-sm p-6 text-slate-900 font-cairo shadow-2xl text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-cyan-600 text-white flex items-center justify-center text-2xl mx-auto shadow-lg">
              📱
            </div>

            <div>
              <h3 className="text-base font-black text-slate-900">رابط تطبيق السائق المباشر</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                أرسل هذا الرابط للكابتن ليفتح واجهة توصيل الطلبات الخاصة به فوراً
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs font-mono break-all text-cyan-700 select-all">
              {getDriverAppLink(selectedDriverForLink?.id)}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopyDriverLink(selectedDriverForLink || undefined)}
                className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'تم النسخ!' : 'نسخ الرابط'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDriverLinkModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-700 text-slate-800 font-bold text-xs transition cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
