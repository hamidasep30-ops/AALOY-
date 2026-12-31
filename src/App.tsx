import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartItem,
  CategoryRecord,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
  Language,
  OrderRecord,
  PaymentMethod,
  Product,
  ReviewStats,
  SortOption,
  StorePayload,
  StoreSettings,
} from './data/storeData';
import { apiRequest } from './lib/api';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ValueStrip } from './components/ValueStrip';
import { CategoryGrid } from './components/CategoryGrid';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { MobileNavDrawer } from './components/MobileNavDrawer';
import { Footer } from './components/Footer';
import { AdminShell } from './components/admin/AdminShell';

const STORAGE_LANG_KEY = 'aaloy_lang';
const STORAGE_CART_KEY = 'aaloy_cart';
const STORAGE_LAST_ORDER_KEY = 'aaloy_last_order';

const INITIAL_CART: CartItem[] = [
  { id: 'p1', qty: 1 },
  { id: 'p2', qty: 1 },
];

function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'en' || saved === 'bn') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_CART_KEY);
    if (!raw) return INITIAL_CART;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CartItem =>
          typeof item?.id === 'string' && typeof item?.qty === 'number' && item.qty > 0
      );
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_CART;
}

function loadLastOrder(): OrderRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_LAST_ORDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OrderRecord;
  } catch {
    return null;
  }
}

export default function App() {
  const [route, setRoute] = useState<'store' | 'admin'>(() =>
    window.location.hash === '#/admin' ? 'admin' : 'store'
  );
  const [lang, setLang] = useState<Language>(loadLanguage);

  // Live store data loaded from /api/store
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [reviewStats, setReviewStats] = useState<Record<string, ReviewStats>>({});

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('featured');
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(loadLastOrder);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [focusReviews, setFocusReviews] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchStore = useCallback(async () => {
    try {
      const data = await apiRequest<StorePayload>('/api/store');
      if (data && data.settings && Array.isArray(data.products) && Array.isArray(data.categories)) {
        setSettings(data.settings);
        setCategories(data.categories);
        setProducts(data.products);
        setReviewStats(data.reviewStats ?? {});
        setCart((prev) => prev.filter((item) => data.products.some((p) => p.id === item.id)));
      }
    } catch {
      // keep existing fallback data
    }
  }, []);

  useEffect(() => {
    fetchStore();
  }, [fetchStore]);

  // Listen to browser hash navigation for #/admin
  useEffect(() => {
    const onHashChange = () => {
      setRoute(window.location.hash === '#/admin' ? 'admin' : 'store');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Sync html lang attribute and persist language preference
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  // Persist cart
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Persist last order
  useEffect(() => {
    if (!lastOrder) return;
    try {
      localStorage.setItem(STORAGE_LAST_ORDER_KEY, JSON.stringify(lastOrder));
    } catch {
      // ignore storage errors
    }
  }, [lastOrder]);

  // Lock background scroll when any overlay is open
  useEffect(() => {
    const hasOverlay = Boolean(selectedProduct) || cartOpen || mobileMenuOpen;
    if (!hasOverlay) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedProduct, cartOpen, mobileMenuOpen]);

  const navigateToAdmin = () => {
    window.location.hash = '#/admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigateToStore = () => {
    window.location.hash = '#top';
    setRoute('store');
    fetchStore();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      if (sortOption === 'under2000' && p.price >= 2000) return false;
      if (q) {
        const haystack =
          `${p.en.name} ${p.bn.name} ${p.en.short} ${p.bn.short} ${p.en.catLabel} ${p.bn.catLabel} ${p.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortOption === 'low') return [...list].sort((a, b) => a.price - b.price);
    if (sortOption === 'high') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, activeCategory, searchQuery, sortOption]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const handleSelectCategory = (cat: string) => {
    setActiveCategory(cat);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSortOption('featured');
    setActiveCategory('all');
  };

  const handleAddToCart = (productId: string, qty = 1) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod || !prod.inStock) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.id === productId);
      if (existing) {
        return prev.map((c) => (c.id === productId ? { ...c, qty: c.qty + qty } : c));
      }
      return [...prev, { id: productId, qty }];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === productId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.id !== productId));
  };

  const handlePlaceOrder = async (details: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
  }): Promise<OrderRecord> => {
    const record = await apiRequest<OrderRecord>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: details.customerName,
        phone: details.phone,
        address: details.address,
        paymentMethod: details.paymentMethod,
        items: cart,
      }),
    });

    setLastOrder(record);
    setCart([]);
    return record;
  };

  if (route === 'admin') {
    return (
      <AdminShell
        lang={lang}
        storeSettings={settings}
        onLanguageChange={setLang}
        onStoreUpdated={fetchStore}
        onBackToStore={navigateToStore}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      {settings.announcementEnabled && (
        <div className="bg-light-primary text-light-on-primary text-center px-4 py-2 font-body text-label-sm">
          {lang === 'en' ? settings.announcementEn : settings.announcementBn}
        </div>
      )}

      <Header
        lang={lang}
        settings={settings}
        cartCount={cartCount}
        onLanguageChange={setLang}
        onOpenCart={() => setCartOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <main id="top" className="flex-1">
        <Hero lang={lang} settings={settings} />
        <ValueStrip lang={lang} />
        <CategoryGrid
          lang={lang}
          categories={categories}
          products={products}
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
        />
        <ProductCatalog
          lang={lang}
          categories={categories}
          products={filteredProducts}
          reviewStats={reviewStats}
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          sortOption={sortOption}
          onSelectCategory={handleSelectCategory}
          onSearchChange={setSearchQuery}
          onSortChange={setSortOption}
          onResetFilters={handleResetFilters}
          onOpenProduct={(product, shouldFocusReviews) => {
            setSelectedProduct(product);
            setFocusReviews(Boolean(shouldFocusReviews));
          }}
          onAddToCart={(id) => handleAddToCart(id, 1)}
        />
      </main>

      <Footer
        lang={lang}
        settings={settings}
        categories={categories}
        onSelectCategory={handleSelectCategory}
        onOpenAdmin={navigateToAdmin}
      />

      <MobileNavDrawer
        open={mobileMenuOpen}
        lang={lang}
        settings={settings}
        onClose={() => setMobileMenuOpen(false)}
        onOpenAdmin={navigateToAdmin}
      />

      <ProductModal
        product={selectedProduct}
        lang={lang}
        focusReviews={focusReviews}
        onClose={() => {
          setSelectedProduct(null);
          setFocusReviews(false);
        }}
        onAddToCart={handleAddToCart}
        onReviewSubmitted={(productId, stats) =>
          setReviewStats((prev) => ({ ...prev, [productId]: stats }))
        }
      />

      <CartDrawer
        open={cartOpen}
        lang={lang}
        products={products}
        deliveryCharge={settings.deliveryCharge}
        cart={cart}
        lastOrder={lastOrder}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );
}
