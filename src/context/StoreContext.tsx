import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  initialCategories,
  initialCategoryGroups,
  initialProducts,
  initialSiteContent,
} from '../data/seedData';
import type {
  BagItem,
  Category,
  CategoryGroupItem,
  Customer,
  Order,
  OrderItem,
  PlacedOrderResponse,
  Product,
  ProductVariant,
  SiteContent,
} from '../types/store';
import { buildWhatsAppOrderMessage, buildWhatsAppUrl } from '../utils/commerce';

export interface WhatsAppCheckoutState {
  open: boolean;
  items: OrderItem[];
  message: string;
  waUrl: string;
  orderNumber?: string;
  customerNote?: string;
}

interface StoreContextValue {
  currentPath: string;
  navigate: (to: string) => void;
  products: Product[];
  categories: Category[];
  categoryGroups: CategoryGroupItem[];
  siteContent: SiteContent;
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  bag: BagItem[];
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  addToBag: (product: Product, quantity?: number, customNote?: string, variant?: ProductVariant) => void;
  updateBagQty: (bagKey: string, quantity: number) => void;
  removeFromBag: (bagKey: string) => void;
  clearBag: () => void;
  whatsappModal: WhatsAppCheckoutState;
  closeWhatsAppModal: () => void;
  startWhatsAppCheckout: (
    items: OrderItem[],
    customerNote?: string,
    customerDetails?: { name?: string; phone?: string; email?: string; shippingAddress?: string }
  ) => Promise<void>;
  placeWebsiteOrder: (
    items: OrderItem[],
    customerDetails: { name: string; phone: string; email?: string; shippingAddress: string },
    customerNote?: string
  ) => Promise<PlacedOrderResponse>;
  notifyTargetProduct: Product | null;
  setNotifyTargetProduct: (p: Product | null) => void;
  adminToken: string | null;
  adminEmail: string | null;
  setAdminSession: (token: string | null, email?: string | null) => void;
  customerToken: string | null;
  customer: Customer | null;
  customerOrders: Order[];
  setCustomerSession: (token: string | null, profile?: Customer | null) => void;
  refreshCustomerProfile: () => Promise<void>;
  customerLogout: () => Promise<void>;
  liveEditMode: boolean;
  setLiveEditMode: (enabled: boolean) => void;
  updateSiteContent: (patch: Partial<SiteContent>) => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  cloudinaryConfigured: boolean;
  databaseConfigured: boolean;
  databaseProvider: 'neon-postgres' | 'vercel-tmp' | 'local-json';
  ephemeralServerless: boolean;
  toast: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const BAG_STORAGE_KEY = 'kra_order_bag_v1';
const BOOTSTRAP_CACHE_KEY = 'kra_bootstrap_cache_v1';

function readBootstrapCache(): {
  products?: Product[];
  categories?: Category[];
  categoryGroups?: CategoryGroupItem[];
  siteContent?: SiteContent;
} | null {
  try {
    const raw = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initialCache = readBootstrapCache();
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname + window.location.search;
  });
  const [products, setProducts] = useState<Product[]>(
    initialCache?.products?.length ? initialCache.products : initialProducts
  );
  const [categories, setCategories] = useState<Category[]>(
    initialCache?.categories?.length ? initialCache.categories : initialCategories
  );
  const [categoryGroups, setCategoryGroups] = useState<CategoryGroupItem[]>(
    initialCache?.categoryGroups?.length ? initialCache.categoryGroups : initialCategoryGroups
  );
  const [siteContent, setSiteContent] = useState<SiteContent>(
    initialCache?.siteContent ? initialCache.siteContent : initialSiteContent
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [notifyTargetProduct, setNotifyTargetProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [liveEditMode, setLiveEditMode] = useState<boolean>(false);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState<boolean>(false);
  const [databaseConfigured, setDatabaseConfigured] = useState<boolean>(false);
  const [databaseProvider, setDatabaseProvider] = useState<
    'neon-postgres' | 'vercel-tmp' | 'local-json'
  >('local-json');
  const [ephemeralServerless, setEphemeralServerless] = useState<boolean>(false);

  // Security: Auth Bearer tokens kept strictly in JS/React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);

  const [bag, setBag] = useState<BagItem[]>(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as BagItem[]) : [];
    } catch {
      return [];
    }
  });

  const [whatsappModal, setWhatsappModal] = useState<WhatsAppCheckoutState>({
    open: false,
    items: [],
    message: '',
    waUrl: '',
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch(`/api/bootstrap?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          products: Product[];
          categories: Category[];
          categoryGroups?: CategoryGroupItem[];
          siteContent: SiteContent;
          integrations?: {
            cloudinaryConfigured?: boolean;
            databaseConfigured?: boolean;
            databaseProvider?: 'neon-postgres' | 'vercel-tmp' | 'local-json';
            ephemeralServerless?: boolean;
          };
        };
        setProducts(data.products);
        setCategories(data.categories);
        if (Array.isArray(data.categoryGroups)) {
          setCategoryGroups(data.categoryGroups);
        }
        setSiteContent(data.siteContent);
        if (data.integrations) {
          setCloudinaryConfigured(Boolean(data.integrations.cloudinaryConfigured));
          setDatabaseConfigured(Boolean(data.integrations.databaseConfigured));
          if (data.integrations.databaseProvider) {
            setDatabaseProvider(data.integrations.databaseProvider);
          }
          setEphemeralServerless(Boolean(data.integrations.ephemeralServerless));
        }
        try {
          localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore storage quota errors
        }
      }
    } catch {
      // Keep cached/seed data if network momentarily unavailable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
    const onFocus = () => {
      refreshBootstrap();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshBootstrap]);

  const refreshCustomerProfile = useCallback(async () => {
    if (!customerToken) {
      setCustomerOrders([]);
      return;
    }
    try {
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { customer: Customer; orders: Order[] };
        setCustomer(data.customer);
        setCustomerOrders(data.orders || []);
      } else if (res.status === 401) {
        setCustomerToken(null);
        setCustomer(null);
        setCustomerOrders([]);
      }
    } catch {
      // ignore transient network check
    }
  }, [customerToken]);

  useEffect(() => {
    refreshCustomerProfile();
  }, [refreshCustomerProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // ignore quota errors
    }
  }, [bag]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const target = to.startsWith('/') ? to : `/${to}`;
    if (window.location.pathname + window.location.search !== target) {
      window.history.pushState({}, '', target);
      setCurrentPath(target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setAdminSession = useCallback((token: string | null, email?: string | null) => {
    if (token) {
      setAdminToken(token);
      setAdminEmail(email || 'kartikiresinartist31@gmail.com');
    } else {
      setAdminToken(null);
      setAdminEmail(null);
      setLiveEditMode(false);
    }
  }, []);

  const setCustomerSession = useCallback((token: string | null, profile?: Customer | null) => {
    if (token) {
      setCustomerToken(token);
      setCustomer(profile || null);
    } else {
      setCustomerToken(null);
      setCustomer(null);
      setCustomerOrders([]);
    }
  }, []);

  const customerLogout = useCallback(async () => {
    if (customerToken) {
      await fetch('/api/customer/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
      }).catch(() => {});
    }
    setCustomerSession(null);
    showToast('Signed out of your account');
  }, [customerToken, setCustomerSession, showToast]);

  const addToBag = useCallback(
    (product: Product, quantity = 1, customNote?: string, variant?: ProductVariant) => {
      const selectedVariant =
        variant || (product.variants && product.variants.length > 0 ? product.variants[0] : undefined);
      const variantId = selectedVariant?.id;
      const bagKey = `${product.id}::${variantId || 'default'}`;
      const unitPrice = selectedVariant ? selectedVariant.price : product.price;
      setBag((prev) => {
        const existing = prev.find((i) => `${i.productId}::${i.variantId || 'default'}` === bagKey);
        if (existing) {
          return prev.map((i) =>
            `${i.productId}::${i.variantId || 'default'}` === bagKey
              ? {
                  ...i,
                  quantity: Math.min(20, i.quantity + quantity),
                  customNote: customNote?.trim() || i.customNote,
                }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            slug: product.slug,
            variantId: selectedVariant?.id,
            variantLabel: selectedVariant?.label,
            price: unitPrice,
            quantity: Math.min(20, Math.max(1, quantity)),
            image: product.images[0] || '',
            customNote: customNote?.trim(),
          },
        ];
      });
      const labelSuffix = selectedVariant?.label ? ` (${selectedVariant.label})` : '';
      showToast(`Added "${product.name}${labelSuffix}" to your Order Bag`);
    },
    [showToast]
  );

  const updateBagQty = useCallback((bagKey: string, quantity: number) => {
    const matchKey = (i: BagItem) =>
      `${i.productId}::${i.variantId || 'default'}` === bagKey || i.productId === bagKey;
    if (quantity <= 0) {
      setBag((prev) => prev.filter((i) => !matchKey(i)));
      return;
    }
    setBag((prev) =>
      prev.map((i) => (matchKey(i) ? { ...i, quantity: Math.min(20, quantity) } : i))
    );
  }, []);

  const removeFromBag = useCallback((bagKey: string) => {
    setBag((prev) =>
      prev.filter(
        (i) => !(`${i.productId}::${i.variantId || 'default'}` === bagKey || i.productId === bagKey)
      )
    );
  }, []);

  const clearBag = useCallback(() => setBag([]), []);

  const startWhatsAppCheckout = useCallback(
    async (
      items: OrderItem[],
      customerNote?: string,
      customerDetails?: { name?: string; phone?: string; email?: string; shippingAddress?: string }
    ) => {
      const message = buildWhatsAppOrderMessage(
        items,
        customerNote,
        siteContent.brandName
      );
      const waUrl = buildWhatsAppUrl(siteContent.whatsappNumber, message);
      const deviceType = window.innerWidth < 768 ? 'Mobile' : 'Desktop';

      let createdOrderNumber: string | undefined;
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (customerToken) {
          headers.Authorization = `Bearer ${customerToken}`;
        }
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            items,
            customerName: customerDetails?.name || customer?.name,
            customerPhone: customerDetails?.phone || customer?.phone,
            customerEmail: customerDetails?.email || customer?.email,
            shippingAddress:
              customerDetails?.shippingAddress ||
              (customer?.address ? `${customer.address}, ${customer.city} ${customer.pincode}` : ''),
            whatsappMessage: message,
            deviceType,
          }),
        });
        if (res.ok) {
          const order = (await res.json()) as Order;
          createdOrderNumber = order.orderNumber;
          if (customerToken) {
            refreshCustomerProfile();
          }
        }
      } catch {
        // Still allow WhatsApp handoff even if offline
      }

      setWhatsappModal({
        open: true,
        items,
        message,
        waUrl,
        orderNumber: createdOrderNumber,
        customerNote,
      });
    },
    [customer, customerToken, refreshCustomerProfile, siteContent.brandName, siteContent.whatsappNumber]
  );

  const placeWebsiteOrder = useCallback(
    async (
      items: OrderItem[],
      customerDetails: { name: string; phone: string; email?: string; shippingAddress: string },
      customerNote?: string
    ): Promise<PlacedOrderResponse> => {
      const mergedItems = customerNote?.trim()
        ? items.map((item, idx) =>
            idx === 0 && !item.customNote
              ? { ...item, customNote: customerNote.trim() }
              : item
          )
        : items;

      const message = buildWhatsAppOrderMessage(
        mergedItems,
        customerNote,
        siteContent.brandName
      );
      const deviceType = window.innerWidth < 768 ? 'Mobile' : 'Desktop';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customerToken) {
        headers.Authorization = `Bearer ${customerToken}`;
      }
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: mergedItems,
          customerName: customerDetails.name,
          customerPhone: customerDetails.phone,
          customerEmail: customerDetails.email,
          shippingAddress: customerDetails.shippingAddress,
          whatsappMessage: message,
          deviceType,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not place your order. Please try again.');
      }
      const order = (await res.json()) as PlacedOrderResponse;
      if (customerToken) {
        refreshCustomerProfile();
      }
      return order;
    },
    [customerToken, refreshCustomerProfile, siteContent.brandName]
  );

  const closeWhatsAppModal = useCallback(() => {
    setWhatsappModal((prev) => ({ ...prev, open: false }));
  }, []);

  const updateSiteContent = useCallback(
    async (patch: Partial<SiteContent>) => {
      if (!adminToken) {
        showToast('Please sign in as Admin to save changes');
        throw new Error('Admin authentication required');
      }
      const next = { ...siteContent, ...patch };
      setSiteContent(next);
      const res = await fetch('/api/site-content', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        await refreshBootstrap();
        const msg = errData.error || 'Could not save changes. Please sign in again.';
        showToast(msg);
        throw new Error(msg);
      }
      const saved = (await res.json()) as SiteContent;
      setSiteContent(saved);
      try {
        const existing = readBootstrapCache() || {};
        localStorage.setItem(
          BOOTSTRAP_CACHE_KEY,
          JSON.stringify({ ...existing, siteContent: saved })
        );
      } catch {
        // ignore storage quota errors
      }
      showToast('Changes saved live');
    },
    [adminToken, refreshBootstrap, showToast, siteContent]
  );

  return (
    <StoreContext.Provider
      value={{
        currentPath,
        navigate,
        products,
        categories,
        categoryGroups,
        siteContent,
        loading,
        searchQuery,
        setSearchQuery,
        bag,
        bagOpen,
        setBagOpen,
        addToBag,
        updateBagQty,
        removeFromBag,
        clearBag,
        whatsappModal,
        closeWhatsAppModal,
        startWhatsAppCheckout,
        placeWebsiteOrder,
        notifyTargetProduct,
        setNotifyTargetProduct,
        adminToken,
        adminEmail,
        setAdminSession,
        customerToken,
        customer,
        customerOrders,
        setCustomerSession,
        refreshCustomerProfile,
        customerLogout,
        liveEditMode,
        setLiveEditMode,
        updateSiteContent,
        refreshBootstrap,
        cloudinaryConfigured,
        databaseConfigured,
        databaseProvider,
        ephemeralServerless,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
