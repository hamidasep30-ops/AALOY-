import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  Settings,
  Shield,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminOverview,
  AuthSession,
  CategoryRecord,
  Language,
  OrderRecord,
  PermissionKey,
  Product,
  PublicUser,
  ReviewRecord,
  RolePermissionsMap,
  StoreSettings,
} from '../../types';
import { formatPrice } from '../../data/storeData';
import { apiRequest, setAuthToken } from '../../lib/api';
import { AuthScreen } from './AuthScreen';
import { AdminOverviewView } from './AdminOverviewView';
import { ProductsView } from './ProductsView';
import { CategoriesView } from './CategoriesView';
import { OrdersView } from './OrdersView';
import { ReviewsView } from './ReviewsView';
import { SettingsView } from './SettingsView';
import { AccessControlView, UsersView } from './UsersAndAccessView';
import { ADMIN_TEXT, getRoleLabel, getStatusLabel, getStatusStyle } from './adminI18n';

interface AdminShellProps {
  lang: Language;
  storeSettings: StoreSettings;
  onLanguageChange: (lang: Language) => void;
  onStoreUpdated: () => Promise<void>;
  onBackToStore: () => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'reviews'
  | 'settings'
  | 'users'
  | 'access';

const TAB_PERMISSION: Record<AdminTab, PermissionKey> = {
  overview: 'dashboard',
  products: 'products',
  categories: 'categories',
  orders: 'orders',
  reviews: 'reviews',
  settings: 'settings',
  users: 'users',
  access: 'access',
};

export function AdminShell({
  lang,
  storeSettings,
  onLanguageChange,
  onStoreUpdated,
  onBackToStore,
}: AdminShellProps) {
  const t = ADMIN_TEXT[lang];
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Admin data states
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(storeSettings);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [permissionsMap, setPermissionsMap] = useState<RolePermissionsMap | null>(null);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Check if first admin setup is complete + restore active session if token is present in memory
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await apiRequest<{ initialized: boolean }>('/api/auth/status');
        if (!active) return;
        setInitialized(status.initialized);
        try {
          const me = await apiRequest<AuthSession>('/api/auth/me');
          if (active) setSession(me);
        } catch {
          if (active) setSession(null);
        }
      } catch {
        // leave default
      } finally {
        if (active) setCheckingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const hasPerm = useCallback(
    (perm: PermissionKey) => {
      if (!session) return false;
      if (session.user.role === 'super_admin') return true;
      return session.permissions.includes(perm);
    },
    [session]
  );

  const loadAuthorizedData = useCallback(
    async (currentSession: AuthSession) => {
      setLoadingData(true);
      const perms = new Set(currentSession.permissions);
      const can = (p: PermissionKey) => currentSession.user.role === 'super_admin' || perms.has(p);

      try {
        const tasks: Promise<void>[] = [];

        if (can('dashboard')) {
          tasks.push(
            apiRequest<AdminOverview>('/api/admin/overview').then(setOverview).catch(() => {})
          );
        }
        if (can('products')) {
          tasks.push(
            apiRequest<Product[]>('/api/admin/products').then(setProducts).catch(() => {})
          );
        }
        if (can('categories') || can('products')) {
          tasks.push(
            apiRequest<CategoryRecord[]>(
              can('categories') ? '/api/admin/categories' : '/api/store'
            )
              .then((res) => {
                if (Array.isArray(res)) setCategories(res);
                else if (res && 'categories' in res) {
                  setCategories((res as { categories: CategoryRecord[] }).categories);
                }
              })
              .catch(() => {})
          );
        }
        if (can('orders')) {
          tasks.push(
            apiRequest<OrderRecord[]>('/api/admin/orders').then(setOrders).catch(() => {})
          );
        }
        if (can('reviews')) {
          tasks.push(
            apiRequest<ReviewRecord[]>('/api/admin/reviews').then(setReviews).catch(() => {})
          );
          if (!can('products')) {
            tasks.push(
              apiRequest<{ products?: Product[] }>('/api/store')
                .then((res) => {
                  if (res && Array.isArray(res.products)) setProducts(res.products);
                })
                .catch(() => {})
            );
          }
        }
        if (can('settings')) {
          tasks.push(
            apiRequest<StoreSettings>('/api/admin/settings').then(setSettings).catch(() => {})
          );
        }
        if (can('users')) {
          tasks.push(apiRequest<PublicUser[]>('/api/admin/users').then(setUsers).catch(() => {}));
        }
        if (currentSession.user.role === 'super_admin') {
          tasks.push(
            apiRequest<RolePermissionsMap>('/api/admin/permissions')
              .then(setPermissionsMap)
              .catch(() => {})
          );
        }
        if (perms.size === 0 && currentSession.user.role !== 'super_admin') {
          tasks.push(apiRequest<OrderRecord[]>('/api/my-orders').then(setMyOrders).catch(() => {}));
        }

        await Promise.all(tasks);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!session) return;
    const allTabs: AdminTab[] = [
      'overview',
      'products',
      'categories',
      'orders',
      'reviews',
      'settings',
      'users',
      'access',
    ];
    const allowed = allTabs.filter((tab) => hasPerm(TAB_PERMISSION[tab]));
    if (allowed.length > 0 && !allowed.includes(activeTab)) {
      setActiveTab(allowed[0]);
    }
    loadAuthorizedData(session);
  }, [session, hasPerm, activeTab, loadAuthorizedData]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setSession(null);
    setOverview(null);
    setOrders([]);
    setReviews([]);
    setUsers([]);
    setPermissionsMap(null);
    setMyOrders([]);
  };

  const handleRefreshAll = async () => {
    if (!session) return;
    await Promise.all([loadAuthorizedData(session), onStoreUpdated()]);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center">
        <span className="font-body text-body-md text-light-on-surface-variant">
          {t.processing}
        </span>
      </div>
    );
  }

  if (!session) {
    return (
      <AuthScreen
        lang={lang}
        initialized={initialized}
        brandName={storeSettings.brandName}
        brandNameBn={storeSettings.brandNameBn}
        onLanguageChange={onLanguageChange}
        onAuthSuccess={(nextSession) => {
          setInitialized(true);
          setSession(nextSession);
        }}
        onBackToStore={onBackToStore}
      />
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    { id: 'products', label: t.navProducts, icon: Package },
    { id: 'categories', label: t.navCategories, icon: FolderTree },
    { id: 'orders', label: t.navOrders, icon: ShoppingCart },
    { id: 'reviews', label: t.navReviews, icon: MessageSquareText },
    { id: 'settings', label: t.navSettings, icon: Settings },
    { id: 'users', label: t.navUsers, icon: Users },
    { id: 'access', label: t.navAccess, icon: Shield },
  ].filter((item) => hasPerm(TAB_PERMISSION[item.id as AdminTab])) as Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
  }>;

  // Customer portal fallback when user has no admin module permissions
  if (navItems.length === 0) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
        <header className="h-16 border-b border-light-outline-variant bg-light-surface-container-lowest px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{t.backToStore}</span>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline font-body text-label-sm text-light-on-surface-variant">
              {session.user.name} · {getRoleLabel(session.user.role, lang)}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-light-outline-variant hover:bg-light-surface-container text-label-sm cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.logout}</span>
            </button>
          </div>
        </header>

        <main className="max-w-3xl w-full mx-auto px-4 md:px-8 py-10 flex flex-col gap-6">
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-2">
            <h1 className="font-headline text-headline-md">{t.customerPortal}</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {session.user.name} ({session.user.email})
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2 pt-3 border-t border-light-outline-variant">
              {t.customerNote}
            </p>
          </div>

          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col gap-4">
            <h2 className="font-headline text-title-lg">{t.myOrders}</h2>
            {myOrders.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                {t.noMyOrders}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {myOrders.map((o) => (
                  <div
                    key={o.orderNumber}
                    className="rounded-md border border-light-outline-variant p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono text-mono-sm text-light-primary">{o.orderNumber}</p>
                      <p className="font-body text-label-sm text-light-on-surface-variant">
                        {new Date(o.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-label-sm ${getStatusStyle(
                          o.status
                        )}`}
                      >
                        {getStatusLabel(o.status, lang)}
                      </span>
                      <span className="font-mono tabular-nums font-medium">
                        {formatPrice(o.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  const currentTabItem = navItems.find((n) => n.id === activeTab) ?? navItems[0];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-6 border-b border-light-outline-variant flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <span className="font-headline text-title-md tracking-wider text-light-primary">
            {storeSettings.brandName}
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant">Admin</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden w-8 h-8 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 p-4 flex flex-col gap-1 overflow-y-auto">
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg font-body text-label-lg text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-light-outline-variant flex flex-col gap-3">
        <div className="px-2 flex flex-col">
          <span className="font-body text-label-lg text-light-on-surface truncate">
            {session.user.name}
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant truncate">
            {getRoleLabel(session.user.role, lang)} · {session.user.email}
          </span>
        </div>
        <button
          type="button"
          onClick={onBackToStore}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-light-outline-variant hover:bg-light-surface-container text-light-on-surface font-body text-label-sm cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.backToStore}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-light-surface-container hover:bg-light-surface-container-high text-light-error font-body text-label-sm cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-light-on-surface/50 lg:hidden animate-fade-in"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-72 h-full bg-light-surface-container-lowest border-r border-light-outline-variant animate-drawer-left"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-4 md:px-8 border-b border-light-outline-variant bg-light-surface-container-lowest/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 rounded-full hover:bg-light-surface-container inline-flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-title-lg text-light-on-surface truncate">
              {currentTabItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface p-0.5"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-2.5 py-1 rounded-full font-body text-label-sm transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('bn')}
                className={`px-2.5 py-1 rounded-full font-body text-label-sm transition-colors cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverviewView
              lang={lang}
              overview={overview}
              loading={loadingData}
              onNavigateOrders={hasPerm('orders') ? () => setActiveTab('orders') : undefined}
            />
          )}
          {activeTab === 'products' && (
            <ProductsView
              lang={lang}
              products={products}
              categories={categories}
              onRefresh={handleRefreshAll}
            />
          )}
          {activeTab === 'categories' && (
            <CategoriesView
              lang={lang}
              categories={categories}
              products={products}
              onRefresh={handleRefreshAll}
            />
          )}
          {activeTab === 'orders' && (
            <OrdersView lang={lang} orders={orders} onRefresh={handleRefreshAll} />
          )}
          {activeTab === 'reviews' && (
            <ReviewsView
              lang={lang}
              reviews={reviews}
              products={products}
              onRefresh={handleRefreshAll}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsView
              lang={lang}
              settings={settings}
              onSaved={(next) => {
                setSettings(next);
                onStoreUpdated();
              }}
            />
          )}
          {activeTab === 'users' && (
            <UsersView
              lang={lang}
              currentUser={session.user}
              users={users}
              onRefresh={handleRefreshAll}
            />
          )}
          {activeTab === 'access' && permissionsMap && (
            <AccessControlView
              lang={lang}
              permissions={permissionsMap}
              onSaved={async (next) => {
                setPermissionsMap(next);
                await handleRefreshAll();
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
