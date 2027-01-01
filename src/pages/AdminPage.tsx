import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  Instagram,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AdminProductModal } from '../components/admin/AdminProductModal';
import { AdminCustomersTab, type EnrichedCustomer } from '../components/admin/AdminCustomersTab';
import { AdminInstagramTab, AdminOffersTab } from '../components/admin/AdminMediaAndOffersTabs';
import { OrderInvoiceModal } from '../components/admin/OrderInvoiceModal';
import type {
  ActivityLog,
  Category,
  CategoryGroup,
  CategoryGroupItem,
  ContactMessage,
  EmailLog,
  Order,
  OrderStatus,
  Product,
  SiteContent,
  StockNotification,
} from '../types/store';
import {
  buildOrderStatusWhatsAppMessage,
  buildWhatsAppUrl,
  exportOrdersToCsv,
  formatINR,
} from '../utils/commerce';

type AdminTab =
  | 'overview'
  | 'offers'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'instagram'
  | 'website'
  | 'inquiries';

interface IntegrationStatus {
  cloudinaryConfigured: boolean;
  cloudinaryCloudName: string;
  resendConfigured: boolean;
  resendFromEmail?: string;
  resendFromSource?: string;
  resendFromWarning?: string;
  databaseConfigured?: boolean;
  databaseProvider?: 'neon-postgres' | 'vercel-tmp' | 'local-json';
}

const ORDER_STATUSES: OrderStatus[] = [
  'New',
  'Confirmed',
  'Paid',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export function AdminPage() {
  const {
    adminToken,
    adminEmail,
    setAdminSession,
    products,
    categories,
    categoryGroups,
    siteContent,
    refreshBootstrap,
    updateSiteContent,
    cloudinaryConfigured,
    databaseConfigured,
    ephemeralServerless,
    setLiveEditMode,
    navigate,
    showToast,
  } = useStore();

  // Auth & Password Reset State
  const [authView, setAuthView] = useState<'login' | 'forgot' | 'reset'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authInfo, setAuthInfo] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Mobile Drawer + Navigation
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  // Admin Overview & CRM Data
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<EnrichedCustomer[]>([]);
  const [customersCount, setCustomersCount] = useState(0);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [stockNotifications, setStockNotifications] = useState<StockNotification[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLog[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus>({
    cloudinaryConfigured: false,
    cloudinaryCloudName: 'kartikiresinartist',
    resendConfigured: false,
    databaseConfigured: false,
    databaseProvider: 'local-json',
  });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [testEmailSending, setTestEmailSending] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Products State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategoryId, setBulkCategoryId] = useState<string>('');

  // Category Group Management & Open Categories State
  const [newGrpName, setNewGrpName] = useState('');
  const [newGrpSubtitle, setNewGrpSubtitle] = useState('');
  const [newGrpDesc, setNewGrpDesc] = useState('');
  const [newGrpImage, setNewGrpImage] = useState('');
  const [grpSaving, setGrpSaving] = useState(false);
  const [editingGrp, setEditingGrp] = useState<CategoryGroupItem | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatGroup, setNewCatGroup] = useState<CategoryGroup>('Finished Products');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatImage, setNewCatImage] = useState('');
  const [catUploading, setCatUploading] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  // Orders State
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderDateFrom, setOrderDateFrom] = useState<string>('');
  const [orderDateTo, setOrderDateTo] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderNotesDraft, setOrderNotesDraft] = useState<string>('');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [setupConfirmPassword, setSetupConfirmPassword] = useState<string>('');

  const productImagesMap: Record<string, string> = {};
  for (const p of products) {
    if (p.images?.[0]) productImagesMap[p.id] = p.images[0];
  }

  // Website CMS State
  const [cmsDraft, setCmsDraft] = useState<SiteContent>(siteContent);
  const [cmsSection, setCmsSection] = useState<'home' | 'about' | 'contact' | 'legal' | 'faq'>(
    'home'
  );
  const [savingCms, setSavingCms] = useState(false);

  useEffect(() => {
    setCmsDraft(siteContent);
  }, [siteContent]);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    const [overviewRes, custRes] = await Promise.all([
      fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      fetch('/api/admin/customers', {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
    ]);

    if (overviewRes.ok) {
      const data = (await overviewRes.json()) as {
        orders: Order[];
        customersCount?: number;
        messages: ContactMessage[];
        stockNotifications: StockNotification[];
        activityLog: ActivityLog[];
        emailLogs?: EmailLog[];
        integrations?: IntegrationStatus;
      };
      setOrders(data.orders || []);
      setCustomersCount(data.customersCount ?? 0);
      setMessages(data.messages || []);
      setStockNotifications(data.stockNotifications || []);
      setActivityLog(data.activityLog || []);
      setEmailLogs(data.emailLogs || []);
      if (data.integrations) setIntegrations(data.integrations);
    }

    if (custRes.ok) {
      const custData = (await custRes.json()) as EnrichedCustomer[];
      setCustomers(custData);
      setCustomersCount(custData.length);
    }
  }, [adminToken]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (adminToken) return;
    fetch('/api/auth/setup-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.needsSetup) setNeedsAdminSetup(true);
      })
      .catch(() => {});
  }, [adminToken]);

  const handleInitialSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (loginPassword.length < 8) {
      setLoginError('Choose a strong password of at least 8 characters.');
      return;
    }
    if (loginPassword !== setupConfirmPassword) {
      setLoginError('Passwords do not match.');
      return;
    }
    setLoggingIn(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await res.json()) as { token?: string; email?: string; error?: string };
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Setup failed.');
        return;
      }
      setNeedsAdminSetup(false);
      setAdminSession(data.token, data.email);
      showToast('Admin account initialized securely!');
    } catch {
      setLoginError('Unable to reach server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    setAuthInfo('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await res.json()) as { token?: string; email?: string; error?: string };
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Invalid credentials.');
        return;
      }
      setAdminSession(data.token, data.email);
      showToast('Welcome back, Kartiki!');
    } catch {
      setLoginError('Unable to reach server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    setAuthInfo('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setLoginError(data.error || 'Could not initiate reset.');
        return;
      }
      setAuthInfo(data.message || 'Verification code dispatched to your studio email.');
      setAuthView('reset');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleAdminReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    setAuthInfo('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail,
          code: resetCode,
          newPassword: resetNewPass,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setLoginError(data.error || 'Could not reset password.');
        return;
      }
      setAuthInfo(data.message || 'Admin password updated.');
      setAuthView('login');
      setLoginEmail(resetEmail);
      setLoginPassword('');
      setResetCode('');
      setResetNewPass('');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminSession(null);
  };

  // ==========================================
  // STANDALONE ADMIN LOGIN VIEW
  // ==========================================
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#FCF8FA] flex flex-col justify-center px-4 py-10">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-[#ECE0E9] bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#6A1B6D]">
              <Lock className="h-4 w-4" />
              <span className="text-[11px] font-semibold uppercase tracking-widest">
                Private Studio Console
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B576D] hover:text-[#6A1B6D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Storefront
            </button>
          </div>

          <div className="mt-5 mb-2 flex justify-center">
            <img
              src={siteContent.logoUrl || '/images/kartiki-logo.png'}
              alt={siteContent.brandName}
              referrerPolicy="no-referrer"
              className="h-14 w-auto object-contain"
            />
          </div>

          <h1 className="mt-2 text-center font-display text-2xl font-bold text-[#241426]">
            {authView === 'login'
              ? 'Studio Admin Sign In'
              : authView === 'forgot'
                ? 'Reset Admin Password'
                : 'Enter 6-Digit Code'}
          </h1>
          <p className="mt-1.5 text-sm text-[#5E4B60]">
            {authView === 'login'
              ? 'Private studio workspace for catalog, customers, offers, Instagram media & emails.'
              : 'Receive a 6-digit verification code via Resend at your studio email.'}
          </p>

          {loginError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {loginError}
            </div>
          )}
          {authInfo && (
            <div className="mt-4 rounded-lg border border-[#1D9E4E]/30 bg-emerald-50 px-3.5 py-2.5 text-xs text-[#178440]">
              {authInfo}
            </div>
          )}

          {authView === 'login' && needsAdminSetup && (
            <form onSubmit={handleInitialSetup} className="mt-6 space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                First-time setup: create a strong admin password (8+ characters) for your studio
                owner email. This form locks permanently after setup.
              </div>
              <div>
                <label htmlFor="admin-setup-email" className="block text-xs font-semibold text-[#241426]">
                  Owner Admin Email
                </label>
                <input
                  id="admin-setup-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  placeholder="kartikiresinartist31@gmail.com"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-setup-pass" className="block text-xs font-semibold text-[#241426]">
                  Create Strong Password
                </label>
                <input
                  id="admin-setup-pass"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-setup-confirm" className="block text-xs font-semibold text-[#241426]">
                  Confirm Password
                </label>
                <input
                  id="admin-setup-confirm"
                  type="password"
                  value={setupConfirmPassword}
                  onChange={(e) => setSetupConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Re-enter password"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
              >
                {loggingIn ? 'Initializing...' : 'Initialize Secure Admin'}
              </button>
            </form>
          )}

          {authView === 'login' && !needsAdminSetup && (
            <>
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-[#241426]">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    placeholder="Enter studio admin email"
                    className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-semibold text-[#241426]">
                    Password
                  </label>
                  <input
                    id="admin-pass"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter studio password"
                    required
                    className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
                >
                  {loggingIn ? 'Signing In...' : 'Sign In to Studio Admin'}
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLoginError('');
                    setAuthInfo('');
                    setAuthView('forgot');
                  }}
                  className="text-[#6B576D] hover:text-[#6A1B6D] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
            </>
          )}

          {authView === 'forgot' && (
            <form onSubmit={handleAdminForgot} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#241426]">
                  Registered Studio Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                {loggingIn ? 'Dispatching...' : 'Send 6-Digit Reset Code'}
              </button>
              <button
                type="button"
                onClick={() => setAuthView('login')}
                className="w-full text-center text-xs font-medium text-[#6B576D] hover:underline"
              >
                Back to Admin Sign In
              </button>
            </form>
          )}

          {authView === 'reset' && (
            <form onSubmit={handleAdminReset} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Admin Email</label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 font-mono text-sm tracking-widest"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                {loggingIn ? 'Updating...' : 'Update Admin Password'}
              </button>
              <button
                type="button"
                onClick={() => setAuthView('login')}
                className="w-full text-center text-xs font-medium text-[#6B576D] hover:underline"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Computed Admin KPIs
  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'New' || o.status === 'Confirmed'
  ).length;
  const estimatedRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
    if (orderDateFrom && o.createdAt.slice(0, 10) < orderDateFrom) return false;
    if (orderDateTo && o.createdAt.slice(0, 10) > orderDateTo) return false;
    return true;
  });

  const existingGroups = Array.from(
    new Set([
      ...categoryGroups.map((g) => g.name),
      ...categories.map((c) => c.group),
    ])
  );

  // Handlers
  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Are you sure you want to delete "${product.name}"?`)) return;
    const res = await fetch(`/api/products/${product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await refreshBootstrap();
      await loadAdminData();
      showToast(`Deleted "${product.name}"`);
    }
  };

  const handleBulkAction = async (
    action: 'delete' | 'hide' | 'activate' | 'move-category'
  ) => {
    if (selectedIds.length === 0) return;
    if (
      action === 'delete' &&
      !window.confirm(`Delete ${selectedIds.length} selected product(s)?`)
    ) {
      return;
    }
    const res = await fetch('/api/products/bulk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ids: selectedIds,
        action,
        categoryId: bulkCategoryId || undefined,
      }),
    });
    if (res.ok) {
      setSelectedIds([]);
      await refreshBootstrap();
      await loadAdminData();
      showToast('Bulk update applied');
    }
  };

  const handleCategoryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onUrl: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCatUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ filename: file.name, dataUrl, folder: 'categories' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { url: string };
        onUrl(data.url);
        showToast('Category image uploaded to kartiki-resinart/categories');
      }
    } finally {
      setCatUploading(false);
      e.target.value = '';
    }
  };

  const handleAddCategoryGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGrpName.trim()) return;
    setGrpSaving(true);
    try {
      const res = await fetch('/api/category-groups', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: newGrpName.trim(),
          subtitle: newGrpSubtitle.trim(),
          description: newGrpDesc.trim(),
          image: newGrpImage.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || 'Could not add category group');
        return;
      }
      setNewGrpName('');
      setNewGrpSubtitle('');
      setNewGrpDesc('');
      setNewGrpImage('');
      await refreshBootstrap();
      await loadAdminData();
      showToast('Category group created');
    } finally {
      setGrpSaving(false);
    }
  };

  const handleSaveCategoryGroupEdit = async () => {
    if (!editingGrp) return;
    setGrpSaving(true);
    try {
      const res = await fetch(`/api/category-groups/${editingGrp.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(editingGrp),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || 'Could not update category group');
        return;
      }
      setEditingGrp(null);
      await refreshBootstrap();
      await loadAdminData();
      showToast('Category group updated');
    } finally {
      setGrpSaving(false);
    }
  };

  const handleDeleteCategoryGroup = async (grp: CategoryGroupItem) => {
    if (!window.confirm(`Delete category group "${grp.name}"?`)) return;
    const res = await fetch(`/api/category-groups/${grp.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Cannot delete category group');
      return;
    }
    await refreshBootstrap();
    await loadAdminData();
    showToast(`Deleted group "${grp.name}"`);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: newCatName.trim(),
        group: newCatGroup.trim() || 'Finished Products',
        description: newCatDesc.trim(),
        image: newCatImage.trim() || undefined,
      }),
    });
    if (res.ok) {
      setNewCatName('');
      setNewCatDesc('');
      setNewCatImage('');
      await refreshBootstrap();
      await loadAdminData();
      showToast('Category added');
    }
  };

  const handleSaveCategoryEdit = async () => {
    if (!editingCat) return;
    const res = await fetch(`/api/categories/${editingCat.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(editingCat),
    });
    if (res.ok) {
      setEditingCat(null);
      await refreshBootstrap();
      await loadAdminData();
      showToast('Category updated');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"? Products inside will become Uncategorized.`))
      return;
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await refreshBootstrap();
      await loadAdminData();
      showToast(`Deleted "${cat.name}"`);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: Partial<Order> & { sendEmail?: boolean }
  ) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated = (await res.json()) as Order;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder?.id === orderId) setSelectedOrder(updated);
      await loadAdminData();
      showToast(`Order ${updated.orderNumber} updated`);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    if (!window.confirm(`Delete order ${order.orderNumber}?`)) return;
    const res = await fetch(`/api/orders/${order.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      showToast(`Removed order ${order.orderNumber}`);
    }
  };

  const handleExportCsv = () => {
    const csv = exportOrdersToCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kartiki-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveCms = async () => {
    setSavingCms(true);
    try {
      const { offerBanners: _ob, instagramPosts: _ip, ...websiteFields } = cmsDraft;
      await updateSiteContent(websiteFields);
    } finally {
      setSavingCms(false);
    }
  };

  const handleCmsImageUpload = async (
    field: keyof SiteContent,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          dataUrl: reader.result,
          folder: 'branding',
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { url: string; storage?: string };
        setCmsDraft((prev) => ({ ...prev, [field]: data.url }));
        showToast(
          data.storage === 'cloudinary'
            ? 'Uploaded to Cloudinary (kartiki-resinart/branding) — Save Website Changes to publish'
            : 'Image uploaded — click Save Website Changes to publish'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendRestockEmail = async (stockId: string) => {
    const res = await fetch(`/api/admin/notify-restock/${stockId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = (await res.json()) as { error?: string; status?: string };
    if (!res.ok) {
      showToast(data.error || 'Could not send restock email');
      return;
    }
    await loadAdminData();
    showToast('Restock alert email logged/dispatched');
  };

  const launchLiveEditor = (targetPath: string) => {
    setLiveEditMode(true);
    navigate(targetPath);
    showToast('Live Edit Mode activated! Click any highlighted text or image to edit.');
  };

  const sidebarNav: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'offers', label: 'Offers & Banners', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="h-4 w-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree className="h-4 w-4" /> },
    { id: 'orders', label: 'Orders', icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
    { id: 'instagram', label: 'Instagram Media', icon: <Instagram className="h-4 w-4" /> },
    { id: 'website', label: 'Website & Live Edit', icon: <Globe className="h-4 w-4" /> },
    { id: 'inquiries', label: 'Inquiries & Emails', icon: <MessageSquare className="h-4 w-4" /> },
  ];

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FCF8FA] text-[#241426]">
      {/* Standalone Admin Top Bar (Mobile-friendly) */}
      <header className="sticky top-0 z-30 border-b border-[#EBDCE6] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E8D8E3] text-[#4B394D] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={siteContent.logoUrl || '/images/kartiki-logo.png'}
                alt={siteContent.brandName}
                referrerPolicy="no-referrer"
                className="h-10 w-auto shrink-0 object-contain"
              />
              <span className="hidden sm:inline-block border-l border-[#E8D8E3] pl-3 text-[11px] font-semibold uppercase tracking-widest text-[#C59B38]">
                Studio Admin
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => launchLiveEditor('/')}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#C59B38] bg-[#FCF8FA] px-3 text-xs font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Live Edit</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426] hover:border-[#6A1B6D]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Storefront</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out of admin"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E8D8E3] px-3 text-xs font-medium text-[#5E4B60] hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer (< lg) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#241426]/55 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="h-full w-72 max-w-[85vw] bg-white p-5 shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE3EB] pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#C59B38]">
                  Studio Console
                </p>
                <p className="font-display text-xl font-bold text-[#241426]">Hello Kartiki</p>
                <p className="text-[11px] text-[#6B576D] truncate">{adminEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close admin menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#5E4B60]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Mobile admin sections" className="mt-4 space-y-1">
              {sidebarNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3.5 text-sm font-medium ${
                    activeTab === item.id
                      ? 'bg-[#6A1B6D] text-white'
                      : 'text-[#4B394D] hover:bg-[#FCF8FA]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-5 border-t border-[#EFE3EB] pt-4 space-y-2">
              <button
                type="button"
                onClick={() => launchLiveEditor('/')}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#C59B38] bg-[#FCF8FA] px-3 text-xs font-semibold text-[#6A1B6D]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Open Live Storefront Editor</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Desktop Sidebar (>= lg) */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-22 rounded-2xl border border-[#ECE0E9] bg-white p-5">
              <div className="border-b border-[#EFE3EB] pb-4">
                <img
                  src={siteContent.logoUrl || '/images/kartiki-logo.png'}
                  alt={siteContent.brandName}
                  referrerPolicy="no-referrer"
                  className="mb-2 h-11 w-auto object-contain"
                />
                <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
                  Studio Control Center
                </p>
                <p className="text-xs text-[#6B576D] truncate">{adminEmail}</p>
              </div>

              <nav aria-label="Admin sections" className="mt-4 space-y-1">
                {sidebarNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                      activeTab === item.id
                        ? 'bg-[#6A1B6D] text-white'
                        : 'text-[#4B394D] hover:bg-[#FCF8FA] hover:text-[#6A1B6D]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
          </aside>

          {/* Main Workspace */}
          <div className="min-w-0 lg:col-span-9 space-y-6">
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="rounded-xl border border-[#ECE0E9] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B576D]">Products</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#241426]">
                      {products.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE0E9] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B576D]">Orders</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#6A1B6D]">
                      {orders.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE0E9] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B576D]">Customers</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#241426]">
                      {customersCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE0E9] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B576D]">Pending</p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
                      {pendingOrdersCount}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#ECE0E9] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B576D]">Est. Value</p>
                    <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1D9E4E]">
                      {formatINR(estimatedRevenue)}
                    </p>
                  </div>
                </div>

                {/* Cloud Integrations Status Strip */}
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-5">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-[#6A1B6D]">
                    Studio Cloud Services
                  </h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5 text-xs">
                      <p className="font-semibold text-[#241426]">
                        Neon PostgreSQL Database
                      </p>
                      <p className="mt-1 text-[#6B576D]">
                        Stores products, offer banners, categories, customers &amp; orders
                      </p>
                      <p
                        className={`mt-1 font-semibold ${
                          integrations.databaseConfigured || databaseConfigured
                            ? 'text-[#1D9E4E]'
                            : 'text-amber-700'
                        }`}
                      >
                        {integrations.databaseConfigured || databaseConfigured
                          ? 'Connected to live Neon PostgreSQL'
                          : ephemeralServerless
                            ? 'Set DATABASE_URL in Vercel Env Vars'
                            : 'Using local JSON (data/store.json)'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5 text-xs">
                      <p className="font-semibold text-[#241426]">
                        Cloudinary Media Folders ({integrations.cloudinaryCloudName})
                      </p>
                      <p className="mt-1 text-[#6B576D]">
                        Folders:{' '}
                        <code className="font-mono text-[#6A1B6D]">
                          kartiki-resinart/{'{products,categories,offers,instagram,branding}'}
                        </code>
                      </p>
                      <p
                        className={`mt-1 font-semibold ${
                          integrations.cloudinaryConfigured ? 'text-[#1D9E4E]' : 'text-amber-700'
                        }`}
                      >
                        {integrations.cloudinaryConfigured
                          ? 'Connected to live Cloudinary cloud'
                          : 'Using structured local fallback until Secrets are configured'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5 text-xs">
                      <p className="font-semibold text-[#241426]">Resend Transactional Mailer</p>
                      <p className="mt-1 text-[#6B576D]">
                        Handles Welcome, Password Reset, Order Status &amp; Studio Replies (
                        {emailLogs.length} logged)
                      </p>
                      <p
                        className={`mt-1 font-semibold ${
                          integrations.resendConfigured && !integrations.resendFromWarning
                            ? 'text-[#1D9E4E]'
                            : 'text-amber-700'
                        }`}
                      >
                        {!integrations.resendConfigured
                          ? 'Logging formatted emails until RESEND_API_KEY Secret is added'
                          : integrations.resendFromWarning
                            ? `Connected, but sender needs setup (${integrations.resendFromEmail || 'sandbox'})`
                            : `Live email dispatch active (${integrations.resendFromEmail || 'Resend'})`}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductModalOpen(true);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-sm font-semibold text-white hover:bg-[#561359]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Product</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('offers')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-4 text-sm font-semibold text-[#241426]"
                  >
                    <ImageIcon className="h-4 w-4 text-[#6A1B6D]" />
                    <span>Above-Hero Offers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('customers')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-4 text-sm font-semibold text-[#241426]"
                  >
                    <Users className="h-4 w-4 text-[#6A1B6D]" />
                    <span>Customers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchLiveEditor('/')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#C59B38] bg-[#FCF8FA] px-4 text-sm font-semibold text-[#6A1B6D]"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Live Edit Storefront</span>
                  </button>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#ECE0E9] bg-white p-5">
                    <h2 className="font-display text-2xl font-bold text-[#241426]">
                      Recent WhatsApp Orders
                    </h2>
                    <div className="mt-4 divide-y divide-[#F2E9EF]">
                      {orders.slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between gap-2 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-semibold text-[#6A1B6D]">
                              {order.orderNumber} · {order.status}
                            </p>
                            <p className="truncate font-medium text-[#241426]">
                              {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono font-bold tabular-nums text-[#241426]">
                            {formatINR(order.totalAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#ECE0E9] bg-white p-5">
                    <h2 className="font-display text-2xl font-bold text-[#241426]">
                      Recent Studio Activity
                    </h2>
                    <ul className="mt-4 space-y-3">
                      {activityLog.slice(0, 6).map((act) => (
                        <li
                          key={act.id}
                          className="flex items-start justify-between gap-3 border-b border-[#F2E9EF] pb-2.5 text-xs"
                        >
                          <span className="text-[#241426]">{act.action}</span>
                          <span className="shrink-0 font-mono text-[#7A647C]">
                            {act.timestamp.slice(0, 10)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}

            {/* ABOVE-HERO OFFERS TAB */}
            {activeTab === 'offers' && (
              <AdminOffersTab
                siteContent={siteContent}
                adminToken={adminToken}
                onSaveSiteContent={updateSiteContent}
                onShowToast={showToast}
                cloudinaryConfigured={integrations.cloudinaryConfigured || cloudinaryConfigured}
                databaseConfigured={Boolean(integrations.databaseConfigured || databaseConfigured)}
                ephemeralServerless={ephemeralServerless}
              />
            )}

            {/* PRODUCTS TAB */}
            {activeTab === 'products' && (
              <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#241426]">
                      Product Catalog ({products.length})
                    </h2>
                    <p className="text-xs text-[#6B576D]">
                      Manage creations and raw materials with up to 5 gallery photos in{' '}
                      <code className="font-mono">kartiki-resinart/products</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductModalOpen(true);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-sm font-semibold text-white hover:bg-[#561359] whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Product</span>
                  </button>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A647C]" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search name, category, SKU..."
                      className="h-10 w-full rounded-lg border border-[#D8C6D6] pl-9 pr-3 text-sm"
                    />
                  </div>

                  {selectedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#6A1B6D]">
                        {selectedIds.length} selected:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('activate')}
                        className="rounded border border-[#D8C6D6] px-2.5 py-1 text-xs font-medium"
                      >
                        Set Active
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('hide')}
                        className="rounded border border-[#D8C6D6] px-2.5 py-1 text-xs font-medium"
                      >
                        Hide
                      </button>
                      <select
                        value={bulkCategoryId}
                        onChange={(e) => setBulkCategoryId(e.target.value)}
                        aria-label="Move selected products to category"
                        className="h-8 rounded border border-[#D8C6D6] px-2 text-xs"
                      >
                        <option value="">Move Category...</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {bulkCategoryId && (
                        <button
                          type="button"
                          onClick={() => handleBulkAction('move-category')}
                          className="rounded bg-[#6A1B6D] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Move
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleBulkAction('delete')}
                        className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {/* Desktop Products Table */}
                <div className="mt-5 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#EFE3EB] text-xs uppercase text-[#6B576D]">
                        <th className="py-3 pr-2">
                          <input
                            type="checkbox"
                            aria-label="Select all visible products"
                            checked={
                              filteredProducts.length > 0 &&
                              selectedIds.length === filteredProducts.length
                            }
                            onChange={(e) =>
                              setSelectedIds(
                                e.target.checked ? filteredProducts.map((p) => p.id) : []
                              )
                            }
                            className="h-4 w-4 accent-[#6A1B6D]"
                          />
                        </th>
                        <th className="py-3 pr-3">Product</th>
                        <th className="py-3 pr-3">Category</th>
                        <th className="py-3 pr-3 text-right">Price</th>
                        <th className="py-3 pr-3">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4ECF1]">
                      {filteredProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FCF8FA]">
                          <td className="py-3 pr-2">
                            <input
                              type="checkbox"
                              aria-label={`Select ${p.name}`}
                              checked={selectedIds.includes(p.id)}
                              onChange={(e) =>
                                setSelectedIds((prev) =>
                                  e.target.checked
                                    ? [...prev, p.id]
                                    : prev.filter((id) => id !== p.id)
                                )
                              }
                              className="h-4 w-4 accent-[#6A1B6D]"
                            />
                          </td>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={p.images[0]}
                                alt={p.name}
                                className="h-11 w-14 shrink-0 rounded-md object-cover border border-[#ECE0E9]"
                              />
                              <div>
                                <p className="font-semibold text-[#241426]">{p.name}</p>
                                <p className="font-mono text-[11px] text-[#7A647C]">
                                  {p.sku} · {p.images.length} images
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-xs text-[#4D3B4F]">
                            {p.group} / {p.categoryName}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums text-[#6A1B6D]">
                            {formatINR(p.price)}
                          </td>
                          <td className="py-3 pr-3 text-xs font-semibold">
                            <span
                              className={
                                p.status === 'Active'
                                  ? 'text-[#1D9E4E]'
                                  : p.status === 'Out of Stock'
                                    ? 'text-amber-700'
                                    : 'text-[#7A647C]'
                              }
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setProductModalOpen(true);
                                }}
                                aria-label={`Edit ${p.name}`}
                                className="rounded-md border border-[#D8C6D6] px-2.5 py-1.5 text-xs font-medium text-[#241426] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                aria-label={`Delete ${p.name}`}
                                className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Product Cards (< md) */}
                <div className="mt-4 space-y-3 md:hidden">
                  {filteredProducts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          className="h-14 w-16 shrink-0 rounded-lg object-cover border border-[#ECE0E9]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-sm text-[#241426] truncate">{p.name}</p>
                          <p className="text-xs text-[#6B576D]">
                            {p.categoryName} · {p.status}
                          </p>
                          <p className="mt-1 font-mono text-sm font-bold text-[#6A1B6D]">
                            {formatINR(p.price)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="min-h-[40px] flex-1 rounded-lg border border-[#D8C6D6] bg-white text-xs font-semibold text-[#241426]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="min-h-[40px] rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* CATEGORY GROUPS & OPEN CATEGORIES TAB */}
            {activeTab === 'categories' && (
              <div className="space-y-6">
                {/* Category Group Management */}
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <h2 className="font-display text-2xl font-bold text-[#241426]">
                    Category Group Management ({categoryGroups.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#6B576D]">
                    Add, rename, or remove top-level collection groups (e.g., Finished Products, Raw
                    Materials, Wedding Keepsakes). Groups appear on your Homepage collections & Shop
                    filters.
                  </p>

                  <form
                    onSubmit={handleAddCategoryGroup}
                    className="mt-4 grid gap-3 rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4 sm:grid-cols-2"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Group Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newGrpName}
                        onChange={(e) => setNewGrpName(e.target.value)}
                        placeholder="e.g. Wedding Keepsakes, Gift Hampers"
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Eyebrow Subtitle
                      </label>
                      <input
                        type="text"
                        value={newGrpSubtitle}
                        onChange={(e) => setNewGrpSubtitle(e.target.value)}
                        placeholder="e.g. Varmala · Anniversary · Bridal Frames"
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Group Description
                      </label>
                      <input
                        type="text"
                        value={newGrpDesc}
                        onChange={(e) => setNewGrpDesc(e.target.value)}
                        placeholder="Curated resin keepsakes crafted for special occasions..."
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Group Cover Image (Optional)
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={newGrpImage}
                          onChange={(e) => setNewGrpImage(e.target.value)}
                          placeholder="Image URL or upload"
                          className="h-10 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs"
                        />
                        <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#6A1B6D] bg-white px-3 text-xs font-semibold text-[#6A1B6D]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{catUploading ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={catUploading}
                            onChange={(e) => handleCategoryImageUpload(e, setNewGrpImage)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={grpSaving}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
                      >
                        <Plus className="h-4 w-4" />
                        <span>{grpSaving ? 'Adding...' : 'Add Category Group'}</span>
                      </button>
                    </div>
                  </form>

                  <div className="mt-4 divide-y divide-[#F2E9EF]">
                    {categoryGroups.map((grp) => {
                      const catCount = categories.filter((c) => c.group === grp.name).length;
                      const prodCount = products.filter((p) => p.group === grp.name).length;

                      return (
                        <div
                          key={grp.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          {editingGrp?.id === grp.id ? (
                            <div className="flex flex-1 flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={editingGrp.name}
                                onChange={(e) =>
                                  setEditingGrp({ ...editingGrp, name: e.target.value })
                                }
                                placeholder="Group name"
                                className="h-9 rounded border border-[#D8C6D6] px-2.5 text-sm font-medium"
                              />
                              <input
                                type="text"
                                value={editingGrp.subtitle || ''}
                                onChange={(e) =>
                                  setEditingGrp({ ...editingGrp, subtitle: e.target.value })
                                }
                                placeholder="Subtitle"
                                className="h-9 rounded border border-[#D8C6D6] px-2.5 text-xs"
                              />
                              <input
                                type="text"
                                value={editingGrp.description}
                                onChange={(e) =>
                                  setEditingGrp({ ...editingGrp, description: e.target.value })
                                }
                                placeholder="Description"
                                className="h-9 min-w-[180px] flex-1 rounded border border-[#D8C6D6] px-2.5 text-xs"
                              />
                              <button
                                type="button"
                                disabled={grpSaving}
                                onClick={handleSaveCategoryGroupEdit}
                                className="rounded bg-[#6A1B6D] px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingGrp(null)}
                                className="rounded border border-[#D8C6D6] px-3 py-1.5 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-3">
                                {grp.image && (
                                  <img
                                    src={grp.image}
                                    alt={grp.name}
                                    className="h-11 w-14 shrink-0 rounded-lg border border-[#ECE0E9] object-cover"
                                  />
                                )}
                                <div>
                                  <p className="font-semibold text-[#241426]">
                                    {grp.name}{' '}
                                    <span className="ml-2 text-xs font-normal text-[#6B576D]">
                                      · {catCount} categories · {prodCount} products
                                    </span>
                                  </p>
                                  <p className="text-xs text-[#6B576D]">{grp.description}</p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingGrp(grp)}
                                  className="min-h-[38px] rounded border border-[#D8C6D6] px-3 text-xs font-medium hover:border-[#6A1B6D]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCategoryGroup(grp)}
                                  className="min-h-[38px] rounded border border-red-200 px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                                >
                                  Delete
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Open Categories Creation */}
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <h2 className="font-display text-2xl font-bold text-[#241426]">
                    Add Open Category
                  </h2>
                  <p className="mt-1 text-xs text-[#6B576D]">
                    Create any product category under any managed Category Group above. Thumbnails
                    are saved in <code className="font-mono">kartiki-resinart/categories</code>.
                  </p>
                  <form onSubmit={handleAddCategory} className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Category Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="e.g. Resin Wall Clocks, Bookmarks"
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Category Group *
                      </label>
                      <input
                        type="text"
                        list="admin-cat-groups"
                        value={newCatGroup}
                        onChange={(e) => setNewCatGroup(e.target.value)}
                        placeholder="Pick a managed group or type new"
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                      />
                      <datalist id="admin-cat-groups">
                        {existingGroups.map((grp) => (
                          <option key={grp} value={grp} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Short Description
                      </label>
                      <input
                        type="text"
                        value={newCatDesc}
                        onChange={(e) => setNewCatDesc(e.target.value)}
                        placeholder="Handmade resin clocks with gold accents..."
                        className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#241426]">
                        Category Thumbnail (Optional)
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={newCatImage}
                          onChange={(e) => setNewCatImage(e.target.value)}
                          placeholder="Image URL or upload"
                          className="h-10 flex-1 rounded-lg border border-[#D8C6D6] px-3 text-xs"
                        />
                        <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[#6A1B6D] px-3 text-xs font-semibold text-[#6A1B6D]">
                          <Upload className="h-3.5 w-3.5" />
                          <span>{catUploading ? '...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={catUploading}
                            onChange={(e) => handleCategoryImageUpload(e, setNewCatImage)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Category</span>
                      </button>
                    </div>
                  </form>
                </div>

                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <h3 className="font-display text-2xl font-bold text-[#241426]">
                    Existing Categories ({categories.length})
                  </h3>
                  <div className="mt-4 divide-y divide-[#F2E9EF]">
                    {categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                      >
                        {editingCat?.id === cat.id ? (
                          <div className="flex flex-1 flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editingCat.name}
                              onChange={(e) =>
                                setEditingCat({ ...editingCat, name: e.target.value })
                              }
                              className="h-9 rounded border border-[#D8C6D6] px-2.5 text-sm"
                            />
                            <input
                              type="text"
                              list="admin-cat-groups"
                              value={editingCat.group}
                              onChange={(e) =>
                                setEditingCat({ ...editingCat, group: e.target.value })
                              }
                              className="h-9 rounded border border-[#D8C6D6] px-2.5 text-sm"
                            />
                            <input
                              type="text"
                              value={editingCat.description}
                              onChange={(e) =>
                                setEditingCat({ ...editingCat, description: e.target.value })
                              }
                              className="h-9 flex-1 min-w-[160px] rounded border border-[#D8C6D6] px-2.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={handleSaveCategoryEdit}
                              className="rounded bg-[#6A1B6D] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCat(null)}
                              className="rounded border border-[#D8C6D6] px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              {cat.image && (
                                <img
                                  src={cat.image}
                                  alt={cat.name}
                                  className="h-11 w-11 shrink-0 rounded-lg object-cover border border-[#ECE0E9]"
                                />
                              )}
                              <div>
                                <p className="font-semibold text-[#241426]">
                                  {cat.name}{' '}
                                  <span className="ml-2 text-xs font-normal text-[#6B576D]">
                                    · {cat.group}
                                  </span>
                                </p>
                                <p className="text-xs text-[#6B576D]">{cat.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingCat(cat)}
                                className="min-h-[38px] rounded border border-[#D8C6D6] px-3 text-xs font-medium hover:border-[#6A1B6D]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat)}
                                className="min-h-[38px] rounded border border-red-200 px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ORDERS TAB */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#241426]">
                        WhatsApp Order Tracking ({filteredOrders.length})
                      </h2>
                      <p className="text-xs text-[#6B576D]">
                        Changing an order status automatically sends a formatted Resend email update
                        when the customer has an email on file.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#6A1B6D] px-4 text-xs font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]"
                    >
                      <Download className="h-4 w-4" />
                      <span>Export CSV</span>
                    </button>
                  </div>

                  {/* Filters */}
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <select
                      value={orderStatusFilter}
                      onChange={(e) => setOrderStatusFilter(e.target.value)}
                      aria-label="Filter orders by status"
                      className="h-9 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-medium"
                    >
                      <option value="All">All Statuses</option>
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => setOrderDateFrom(e.target.value)}
                      aria-label="Filter from date"
                      className="h-9 rounded-lg border border-[#D8C6D6] px-2.5 text-xs"
                    />
                    <span className="text-xs text-[#7A647C]">to</span>
                    <input
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => setOrderDateTo(e.target.value)}
                      aria-label="Filter to date"
                      className="h-9 rounded-lg border border-[#D8C6D6] px-2.5 text-xs"
                    />
                  </div>

                  {/* Desktop Orders Table */}
                  <div className="mt-5 hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#EFE3EB] text-xs uppercase text-[#6B576D]">
                          <th className="py-3 pr-3">Order ID</th>
                          <th className="py-3 pr-3">Customer</th>
                          <th className="py-3 pr-3">Items</th>
                          <th className="py-3 pr-3 text-right">Total</th>
                          <th className="py-3 pr-3">Status</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECF1]">
                        {filteredOrders.map((o) => (
                          <tr key={o.id} className="hover:bg-[#FCF8FA]">
                            <td className="py-3 pr-3">
                              <p className="font-mono text-xs font-semibold text-[#6A1B6D]">
                                {o.orderNumber}
                              </p>
                              <p className="text-[11px] tabular-nums text-[#7A647C]">
                                {o.createdAt.slice(0, 10)}
                              </p>
                            </td>
                            <td className="py-3 pr-3 text-xs">
                              <p className="font-semibold text-[#241426]">
                                {o.customerName || 'WhatsApp Visitor'}
                              </p>
                              <p className="text-[#6B576D]">{o.customerEmail || o.customerPhone}</p>
                            </td>
                            <td className="py-3 pr-3 text-xs text-[#241426]">
                              {o.items
                                .map(
                                  (i) =>
                                    `${i.quantity}x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}`
                                )
                                .join(', ')}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums text-[#241426]">
                              {formatINR(o.totalAmount)}
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                value={o.status}
                                onChange={(e) =>
                                  handleUpdateOrder(o.id, {
                                    status: e.target.value as OrderStatus,
                                  })
                                }
                                aria-label={`Change status for ${o.orderNumber}`}
                                className="h-8 rounded border border-[#D8C6D6] bg-white px-2 text-xs font-semibold"
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                {(o.customerPhone || '').replace(/\D/g, '').length >= 10 && (
                                  <a
                                    href={buildWhatsAppUrl(
                                      o.customerPhone || '',
                                      buildOrderStatusWhatsAppMessage(o, siteContent.brandName)
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                    title={`Send ${o.status} WhatsApp update`}
                                    className="inline-flex items-center gap-1 rounded bg-[#1FA855] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#198E47]"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" /> WA Update
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setInvoiceOrder(o)}
                                  className="inline-flex items-center gap-1 rounded border border-[#6A1B6D] bg-[#F7E4EF]/60 px-2.5 py-1 text-xs font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]"
                                >
                                  <FileText className="h-3.5 w-3.5" /> PDF / Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrder(o);
                                    setOrderNotesDraft(o.internalNotes || '');
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-[#D8C6D6] px-2.5 py-1 text-xs font-medium"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(o)}
                                  aria-label={`Delete order ${o.orderNumber}`}
                                  className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Orders Cards (< md) */}
                  <div className="mt-4 space-y-3 md:hidden">
                    {filteredOrders.map((o) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#6A1B6D]">
                            {o.orderNumber}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#241426]">
                            {formatINR(o.totalAmount)}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-[#241426]">
                          {o.customerName || 'WhatsApp Visitor'} · {o.createdAt.slice(0, 10)}
                        </p>
                        <p className="text-xs text-[#5E4B60]">
                          {o.items
                            .map(
                              (i) =>
                                `${i.quantity}x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}`
                            )
                            .join(', ')}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <select
                            value={o.status}
                            onChange={(e) =>
                              handleUpdateOrder(o.id, {
                                status: e.target.value as OrderStatus,
                              })
                            }
                            aria-label={`Mobile status for ${o.orderNumber}`}
                            className="h-10 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-2.5 text-xs font-semibold"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(o)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#6A1B6D] bg-[#F7E4EF]/60 px-3 text-xs font-semibold text-[#6A1B6D]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>PDF / Pay</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder(o);
                              setOrderNotesDraft(o.internalNotes || '');
                            }}
                            className="min-h-[40px] rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedOrder && (
                  <div className="rounded-2xl border border-[#6A1B6D]/30 bg-white p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#6A1B6D]">
                          {selectedOrder.orderNumber} · {selectedOrder.deviceType}
                        </p>
                        <h3 className="font-display text-2xl font-bold text-[#241426]">
                          Order Details — {selectedOrder.customerName || 'WhatsApp Visitor'}
                        </h3>
                        {(selectedOrder.customerEmail || selectedOrder.shippingAddress) && (
                          <p className="mt-1 text-xs text-[#6B576D]">
                            {selectedOrder.customerEmail}{' '}
                            {selectedOrder.shippingAddress ? `· ${selectedOrder.shippingAddress}` : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(null)}
                        className="text-xs font-semibold text-[#6B576D] hover:underline"
                      >
                        Close
                      </button>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl bg-[#F2FBF5] border border-[#1FA855]/25 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase text-[#177A3E]">
                            Status WhatsApp Update ({selectedOrder.status})
                          </p>
                          {(selectedOrder.customerPhone || '').replace(/\D/g, '').length >= 10 && (
                            <a
                              href={buildWhatsAppUrl(
                                selectedOrder.customerPhone || '',
                                buildOrderStatusWhatsAppMessage(
                                  selectedOrder,
                                  siteContent.brandName,
                                  orderNotesDraft
                                )
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-[#1FA855] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#198E47]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Send WhatsApp Update
                            </a>
                          )}
                        </div>
                        <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#241426]">
                          {buildOrderStatusWhatsAppMessage(
                            selectedOrder,
                            siteContent.brandName,
                            orderNotesDraft
                          )}
                        </pre>
                      </div>
                      <div>
                        <label
                          htmlFor="order-notes"
                          className="block text-xs font-semibold uppercase text-[#6B576D]"
                        >
                          Internal Studio Notes (Also Included in WhatsApp Update)
                        </label>
                        <textarea
                          id="order-notes"
                          rows={4}
                          value={orderNotesDraft}
                          onChange={(e) => setOrderNotesDraft(e.target.value)}
                          placeholder="Add gift wrapping, courier tracking, or UPI confirmation notes..."
                          className="mt-2 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                        />
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateOrder(selectedOrder.id, {
                                internalNotes: orderNotesDraft,
                              })
                            }
                            className="min-h-[40px] rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white"
                          >
                            Save Studio Notes
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(selectedOrder)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1FA855] px-4 text-xs font-semibold text-white hover:bg-[#198E47]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Order PDF &amp; Send Payment</span>
                          </button>
                          {selectedOrder.customerEmail && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateOrder(selectedOrder.id, {
                                  internalNotes: orderNotesDraft,
                                  sendEmail: true,
                                })
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#6A1B6D] px-4 text-xs font-semibold text-[#6A1B6D]"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Resend Status Email</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CUSTOMERS CRM TAB */}
            {activeTab === 'customers' && (
              <AdminCustomersTab
                customers={customers}
                adminToken={adminToken}
                onRefresh={loadAdminData}
                onShowToast={showToast}
              />
            )}

            {/* INSTAGRAM PHOTOS & VIDEOS TAB */}
            {activeTab === 'instagram' && (
              <AdminInstagramTab
                siteContent={siteContent}
                adminToken={adminToken}
                onSaveSiteContent={updateSiteContent}
                onShowToast={showToast}
              />
            )}

            {/* WEBSITE & LIVE EDIT TAB */}
            {activeTab === 'website' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-[#C59B38]/50 bg-gradient-to-r from-[#F7E4EF] to-[#FDECD9] p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-[#6A1B6D]">
                        Visual Page Editor (Live Edit)
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold text-[#241426]">
                        Click-to-Edit Directly on Any Website Page
                      </h2>
                      <p className="mt-1 max-w-xl text-xs text-[#4D3B4F]">
                        Launch Live Edit Mode on Homepage, Shop, About Us, or Contact Us to edit
                        headlines, stories, and swap photos inline on the real storefront.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => launchLiveEditor('/')}
                        className="min-h-[40px] rounded-lg bg-[#6A1B6D] px-3.5 text-xs font-semibold text-white"
                      >
                        Live Edit Home
                      </button>
                      <button
                        type="button"
                        onClick={() => launchLiveEditor('/about')}
                        className="min-h-[40px] rounded-lg bg-white px-3.5 text-xs font-semibold text-[#6A1B6D]"
                      >
                        Live Edit About
                      </button>
                      <button
                        type="button"
                        onClick={() => launchLiveEditor('/contact')}
                        className="min-h-[40px] rounded-lg bg-white px-3.5 text-xs font-semibold text-[#6A1B6D]"
                      >
                        Live Edit Contact
                      </button>
                    </div>
                  </div>
                </div>

                {/* Structured CMS Editor */}
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <div className="flex flex-wrap gap-2 border-b border-[#EFE3EB] pb-4">
                    {(
                      [
                        ['home', 'Homepage & Brand'],
                        ['about', 'About Us Page'],
                        ['contact', 'Contact, WhatsApp & UPI'],
                        ['legal', 'Legal Policies'],
                        ['faq', 'FAQ Items'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCmsSection(key)}
                        className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold ${
                          cmsSection === key
                            ? 'bg-[#6A1B6D] text-white'
                            : 'bg-[#FCF8FA] text-[#4B394D]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-5 space-y-4">
                    {cmsSection === 'home' && (
                      <>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#241426]">
                              Brand Name
                            </label>
                            <input
                              type="text"
                              value={cmsDraft.brandName}
                              onChange={(e) =>
                                setCmsDraft({ ...cmsDraft, brandName: e.target.value })
                              }
                              className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#241426]">
                              Announcement Strip Text
                            </label>
                            <input
                              type="text"
                              value={cmsDraft.announcementText}
                              onChange={(e) =>
                                setCmsDraft({ ...cmsDraft, announcementText: e.target.value })
                              }
                              className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Hero Headline
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.heroHeadline}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, heroHeadline: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Hero Subheadline
                          </label>
                          <textarea
                            rows={2}
                            value={cmsDraft.heroSubheadline}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, heroSubheadline: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                          />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#241426]">
                              Hero Banner Image URL or Upload
                            </label>
                            <input
                              type="text"
                              value={cmsDraft.heroImage}
                              onChange={(e) =>
                                setCmsDraft({ ...cmsDraft, heroImage: e.target.value })
                              }
                              className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
                            />
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleCmsImageUpload('heroImage', e)}
                              className="mt-2 block text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#241426]">
                              Custom Logo Upload (Optional)
                            </label>
                            <input
                              type="text"
                              value={cmsDraft.logoUrl}
                              onChange={(e) =>
                                setCmsDraft({ ...cmsDraft, logoUrl: e.target.value })
                              }
                              placeholder="Leave blank to use default studio monogram"
                              className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-xs"
                            />
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleCmsImageUpload('logoUrl', e)}
                              className="mt-2 block text-xs"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {cmsSection === 'about' && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            About Page Headline
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.aboutTitle}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, aboutTitle: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Studio Story
                          </label>
                          <textarea
                            rows={4}
                            value={cmsDraft.aboutStory}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, aboutStory: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Mission Statement
                          </label>
                          <textarea
                            rows={3}
                            value={cmsDraft.aboutMission}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, aboutMission: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                          />
                        </div>
                      </>
                    )}

                    {cmsSection === 'contact' && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            WhatsApp Business Number (with country code)
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.whatsappNumber}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, whatsappNumber: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 font-mono text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Display Phone Number
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.displayPhone}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, displayPhone: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Studio Email
                          </label>
                          <input
                            type="email"
                            value={cmsDraft.email}
                            onChange={(e) => setCmsDraft({ ...cmsDraft, email: e.target.value })}
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Business Hours
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.businessHours}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, businessHours: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#241426]">
                            Studio Address
                          </label>
                          <input
                            type="text"
                            value={cmsDraft.address}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, address: e.target.value })
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                          />
                        </div>

                        {/* UPI Payment Settings for Exact-Amount Order PDF QR Codes */}
                        <div className="sm:col-span-2 mt-2 rounded-xl border border-[#C59B38]/60 bg-[#FCF8FA] p-4 space-y-3">
                          <div>
                            <h3 className="font-display text-lg font-bold text-[#4A154B]">
                              UPI Payment Settings (Order PDF QR Code)
                            </h3>
                            <p className="text-xs text-[#6B576D]">
                              Enter your UPI ID below. Every order’s downloadable PDF and payment
                              email will automatically generate a scannable QR code locked to that
                              order’s exact total amount.
                            </p>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <label className="block text-xs font-semibold text-[#241426]">
                                Studio UPI ID
                              </label>
                              <input
                                type="text"
                                value={cmsDraft.upiId || ''}
                                onChange={(e) =>
                                  setCmsDraft({ ...cmsDraft, upiId: e.target.value })
                                }
                                placeholder="e.g. kartikiresin@okicici"
                                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 font-mono text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[#241426]">
                                UPI Payee Name
                              </label>
                              <input
                                type="text"
                                value={cmsDraft.upiPayeeName || ''}
                                onChange={(e) =>
                                  setCmsDraft({ ...cmsDraft, upiPayeeName: e.target.value })
                                }
                                placeholder="Kartiki ResinArt Studio"
                                className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {cmsSection === 'legal' && (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Privacy Policy
                          </label>
                          <textarea
                            rows={5}
                            value={cmsDraft.privacyPolicy}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, privacyPolicy: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Refund &amp; Return Policy
                          </label>
                          <textarea
                            rows={5}
                            value={cmsDraft.refundPolicy}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, refundPolicy: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#241426]">
                            Terms &amp; Conditions
                          </label>
                          <textarea
                            rows={5}
                            value={cmsDraft.termsConditions}
                            onChange={(e) =>
                              setCmsDraft({ ...cmsDraft, termsConditions: e.target.value })
                            }
                            className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {cmsSection === 'faq' && (
                      <div className="space-y-4">
                        {cmsDraft.faqs.map((faq, idx) => (
                          <div
                            key={faq.id}
                            className="rounded-xl border border-[#EFE3EB] p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#6A1B6D]">
                                FAQ #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCmsDraft({
                                    ...cmsDraft,
                                    faqs: cmsDraft.faqs.filter((f) => f.id !== faq.id),
                                  })
                                }
                                className="text-xs text-red-700 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={faq.question}
                              onChange={(e) =>
                                setCmsDraft({
                                  ...cmsDraft,
                                  faqs: cmsDraft.faqs.map((f) =>
                                    f.id === faq.id ? { ...f, question: e.target.value } : f
                                  ),
                                })
                              }
                              className="h-9 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm font-semibold"
                            />
                            <textarea
                              rows={2}
                              value={faq.answer}
                              onChange={(e) =>
                                setCmsDraft({
                                  ...cmsDraft,
                                  faqs: cmsDraft.faqs.map((f) =>
                                    f.id === faq.id ? { ...f, answer: e.target.value } : f
                                  ),
                                })
                              }
                              className="w-full rounded-lg border border-[#D8C6D6] p-2.5 text-xs"
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCmsDraft({
                              ...cmsDraft,
                              faqs: [
                                ...cmsDraft.faqs,
                                {
                                  id: `faq-${Date.now()}`,
                                  question: 'New studio question?',
                                  answer: 'Write your helpful studio reply here.',
                                },
                              ],
                            })
                          }
                          className="rounded-lg border border-[#6A1B6D] px-4 py-2 text-xs font-semibold text-[#6A1B6D]"
                        >
                          + Add FAQ Question
                        </button>
                      </div>
                    )}

                    <div className="flex justify-end border-t border-[#EFE3EB] pt-4">
                      <button
                        type="button"
                        disabled={savingCms}
                        onClick={handleSaveCms}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-6 text-sm font-semibold text-white hover:bg-[#561359]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{savingCms ? 'Publishing...' : 'Save Website Changes'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* INQUIRIES, RESTOCK LEADS & RESEND EMAIL LOG TAB */}
            {activeTab === 'inquiries' && (
              <div className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                    <h2 className="font-display text-2xl font-bold text-[#241426]">
                      Contact Form Messages ({messages.length})
                    </h2>
                    <div className="mt-4 space-y-3">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#6A1B6D]">{m.name}</span>
                            <span className="font-mono text-[#7A647C]">{m.phone}</span>
                          </div>
                          {m.email && <p className="text-[11px] text-[#6B576D]">{m.email}</p>}
                          <p className="mt-2 text-sm text-[#241426]">{m.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                    <h2 className="font-display text-2xl font-bold text-[#241426]">
                      Back-in-Stock Requests ({stockNotifications.length})
                    </h2>
                    {stockNotifications.length === 0 ? (
                      <p className="mt-4 text-sm text-[#6B576D]">
                        No restock notification leads yet. Customers can request alerts on sold-out
                        products.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {stockNotifications.map((s) => (
                          <div
                            key={s.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-[#241426]">{s.productName}</p>
                              <p className="mt-1 font-mono text-xs text-[#6A1B6D]">{s.contact}</p>
                            </div>
                            {s.contact.includes('@') && (
                              <button
                                type="button"
                                onClick={() => handleSendRestockEmail(s.id)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3 text-xs font-semibold text-white"
                              >
                                <Bell className="h-3.5 w-3.5" />
                                <span>Send Restock Email</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Resend Email Delivery Log */}
                <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-[#241426]">
                        <Mail className="h-5 w-5 text-[#6A1B6D]" />
                        <span>Resend Email Activity Log ({emailLogs.length})</span>
                      </h3>
                      <p className="text-xs text-[#6B576D]">
                        Tracks automated Welcome, Password Reset, Order Confirmation PDF, Payment PDF,
                        and Status emails.
                      </p>
                      {integrations.resendFromEmail && (
                        <p className="mt-1 text-[11px] text-[#5E4B60]">
                          Sender:{' '}
                          <code className="rounded bg-[#F7E4EF] px-1.5 py-0.5 font-mono text-[#4A154B]">
                            {integrations.resendFromEmail}
                          </code>{' '}
                          <span className="text-[#7A647C]">
                            (from {integrations.resendFromSource || 'env'})
                          </span>
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        integrations.resendConfigured && !integrations.resendFromWarning
                          ? 'text-[#1D9E4E]'
                          : 'text-amber-700'
                      }`}
                    >
                      {!integrations.resendConfigured
                        ? 'Preview Log Mode (Add RESEND_API_KEY)'
                        : integrations.resendFromWarning
                          ? 'Resend Connected — Sender Setup Required'
                          : 'Resend API Live'}
                    </span>
                  </div>

                  {integrations.resendFromWarning && (
                    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
                      <strong className="font-semibold">Why customer emails fail:</strong>{' '}
                      {integrations.resendFromWarning}
                    </div>
                  )}

                  {/* Quick Test Email Sender */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3">
                    <input
                      type="email"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      placeholder="Enter any customer email to test delivery..."
                      className="h-9 min-w-[220px] flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs focus:border-[#6A1B6D] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={testEmailSending || !adminToken}
                      onClick={async () => {
                        const recipient = (testEmailTo || siteContent.email || '').trim();
                        if (!recipient) {
                          setTestEmailResult({
                            ok: false,
                            message: 'Please enter a valid recipient email address.',
                          });
                          return;
                        }
                        setTestEmailSending(true);
                        setTestEmailResult(null);
                        try {
                          const res = await fetch('/api/admin/email/test', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${adminToken}`,
                            },
                            body: JSON.stringify({ to: recipient }),
                          });
                          const data = (await res.json().catch(() => ({}))) as {
                            ok?: boolean;
                            error?: string;
                            emailLog?: EmailLog;
                          };
                          if (!res.ok) {
                            setTestEmailResult({
                              ok: false,
                              message: data.error || 'Could not send test email.',
                            });
                          } else if (data.ok) {
                            setTestEmailResult({
                              ok: true,
                              message: `Test email sent to ${recipient}. Check inbox / spam.`,
                            });
                          } else {
                            setTestEmailResult({
                              ok: false,
                              message:
                                data.emailLog?.errorMessage ||
                                `Status: ${data.emailLog?.status || 'failed'}`,
                            });
                          }
                          await loadAdminData();
                        } catch {
                          setTestEmailResult({
                            ok: false,
                            message: 'Network error while testing email delivery.',
                          });
                        } finally {
                          setTestEmailSending(false);
                        }
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3.5 text-xs font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{testEmailSending ? 'Sending...' : 'Send Test Email'}</span>
                    </button>
                    {testEmailResult && (
                      <p
                        className={`w-full text-[11px] font-medium ${
                          testEmailResult.ok ? 'text-[#1D9E4E]' : 'text-red-700'
                        }`}
                      >
                        {testEmailResult.message}
                      </p>
                    )}
                  </div>

                  {emailLogs.length === 0 ? (
                    <p className="mt-4 text-sm text-[#6B576D]">
                      No emails dispatched yet. Register a customer, place an order, or send a test
                      email above to see live delivery logs.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {emailLogs.slice(0, 20).map((mail) => (
                        <div
                          key={mail.id}
                          className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#241426]">{mail.subject}</span>
                            <span
                              className={`font-semibold uppercase ${
                                mail.status === 'sent'
                                  ? 'text-[#1D9E4E]'
                                  : mail.status === 'failed'
                                    ? 'text-red-700'
                                    : 'text-[#6A1B6D]'
                              }`}
                            >
                              {mail.status} · {mail.type}
                            </span>
                          </div>
                          <p className="mt-1 text-[#6B576D] break-all">
                            To: <span className="font-mono text-[#241426]">{mail.to}</span> ·{' '}
                            {mail.createdAt.slice(0, 16).replace('T', ' ')}
                          </p>
                          <p className="mt-1 text-[#5E4B60]">{mail.previewText}</p>
                          {mail.errorMessage && (
                            <p className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-mono text-[11px] text-red-800 break-words">
                              {mail.errorMessage}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <AdminProductModal
        open={productModalOpen}
        product={editingProduct}
        categories={categories}
        categoryGroups={categoryGroups}
        adminToken={adminToken}
        onClose={() => setProductModalOpen(false)}
        onSaved={async () => {
          await refreshBootstrap();
          await loadAdminData();
        }}
        onShowToast={showToast}
      />

      <OrderInvoiceModal
        order={invoiceOrder}
        siteContent={siteContent}
        adminToken={adminToken}
        productImages={productImagesMap}
        onClose={() => setInvoiceOrder(null)}
        onSent={loadAdminData}
        onOpenSettings={() => {
          setActiveTab('website');
          setCmsSection('contact');
        }}
        showToast={showToast}
      />
    </div>
  );
}
