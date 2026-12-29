import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  MessageCircle,
  Mic,
  Phone,
  RefreshCw,
  Search,
  Tag,
  WifiOff,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import heroFlagshipImg from './assets/images/mm_hero_flagship_1796283502509.webp';
import editFashionImg from './assets/images/mm_edit_fashion_1796283503813.webp';
import editLivingImg from './assets/images/mm_edit_living_1796283504545.webp';
import type {
  CartLine,
  Category,
  Coupon,
  FeatureToggles,
  Product,
  SortMode,
  StoreSettings,
  ToastMessage,
  UserProfile,
} from './types/store';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TOGGLES,
  fetchActiveCoupons,
  fetchChatUnread,
  fetchStoreData,
  fetchCategoryPreview,
  fetchProductsPage,
  fetchProductById,
  fetchUserProfile,
  getStoredAuthUser,
  searchProductIds,
  fetchProductsByIds,
  signOutSession,
  subscribeStoreRealtime,
} from './services/supabase';
import {
  formatCountdown,
  formatMoney,
  getAvailableStock,
  getDiscountPercent,
  localizeCategoryName,
  matchesProductSearch,
} from './utils/format';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
const ProductDetailModal = lazy(() => import('./components/ProductDetailModal').then((m) => ({ default: m.ProductDetailModal })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })));
const OrdersModal = lazy(() => import('./components/OrdersModal').then((m) => ({ default: m.OrdersModal })));
const AccountModal = lazy(() => import('./components/AccountModal').then((m) => ({ default: m.AccountModal })));
const WishlistDrawer = lazy(() => import('./components/WishlistDrawer').then((m) => ({ default: m.WishlistDrawer })));
const SupportChatDrawer = lazy(() => import('./components/SupportChatDrawer').then((m) => ({ default: m.SupportChatDrawer })));
const CategoryExplorerModal = lazy(() => import('./components/CategoryExplorerModal').then((m) => ({ default: m.CategoryExplorerModal })));
import { MobileBottomNav } from './components/MobileBottomNav';
const Footer = lazy(() => import('./components/Footer').then((m) => ({ default: m.Footer })));
const ToastContainer = lazy(() => import('./components/Toast').then((m) => ({ default: m.ToastContainer })));
import { SafeImage } from './components/SafeImage';
import { DebouncedSearchInput } from './components/DebouncedSearchInput';
import type { ReceiptData } from './components/PrintableReceiptModal';
const PrintableReceiptModal = lazy(() => import('./components/PrintableReceiptModal').then((m) => ({ default: m.PrintableReceiptModal })));
import { useVoiceSearch } from './hooks/useVoiceSearch';
import { pushBackEntry, closeBackEntry, setRouteBackHandler, goBack } from './utils/backNavigation';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const STORAGE_CART = 'mmb_web_cart_v1';
const STORAGE_WISHLIST = 'mmb_web_wishlist_v1';
const STORAGE_GUEST_ORDERS = 'mmb_web_guest_orders_v1';
const STORAGE_GUEST_TOKENS = 'mmb_web_guest_tokens_v1';
const STORAGE_RECENT_SEARCH = 'mmb_web_recent_searches_v1';
const STORAGE_RECENT_PRODUCTS = 'mmb_web_recent_products_v1';

const PAGE_SIZE = 12;

type MainPage = 'home' | 'catalog' | 'cart' | 'wishlist' | 'profile';

function pageFromPath(pathname: string): MainPage {
  if (/^\/catalog\/?$/.test(pathname)) return 'catalog';
  if (/^\/bag\/?$/.test(pathname)) return 'cart';
  if (/^\/wishlist\/?$/.test(pathname)) return 'wishlist';
  if (/^\/profile\/?$/.test(pathname)) return 'profile';
  return 'home';
}

const PAGE_PATHS: Record<MainPage, string> = {
  home: '/',
  catalog: '/catalog/',
  cart: '/bag/',
  wishlist: '/wishlist/',
  profile: '/profile/',
};

function categorySlug(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function productSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

function fitSeoTitle(value: string, max = 60): string {
  const title = value.trim();
  return title.length <= max ? title : `${title.slice(0, max - 1).trimEnd()}…`;
}

function productPath(product: Product): string {
  return `/product/${encodeURIComponent(product.id)}/${productSlug(product.title)}/`;
}

type AnalyticsWindow = Window & {
  gtag?: (command: string, eventName: string, params?: Record<string, unknown>) => void;
};

function trackStoreEvent(eventName: string, params: Record<string, unknown>) {
  const analyticsWindow = window as AnalyticsWindow;
  analyticsWindow.gtag?.('event', eventName, params);
}

export default function App() {
  const [activePage, setActivePage] = useState<MainPage>(() => pageFromPath(window.location.pathname));
  const darkMode = false;

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const lastTrackedPageRef = useRef('');
  const storeLoadSequenceRef = useRef(0);
  const [toggles, setToggles] = useState<FeatureToggles>(DEFAULT_TOGGLES);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [homeCategoryProducts, setHomeCategoryProducts] = useState<Product[]>([]);
  const [activeCoupons, setActiveCoupons] = useState<Coupon[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [initialProductsLoaded, setInitialProductsLoaded] = useState(false);
  const [initialProductsError, setInitialProductsError] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const isOnline = useOnlineStatus();

  // Catalog Filters & Search
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Defer expensive catalog filtering so typing stays responsive on slower phones.
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [rankedSearchIds, setRankedSearchIds] = useState<string[] | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_RECENT_SEARCH) || '[]');
    } catch {
      return [];
    }
  });
  const [recentProductIds, setRecentProductIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_RECENT_PRODUCTS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [filterBarOpen, setFilterBarOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Local Persistent State
  const [cart, setCart] = useState<Record<string, CartLine>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_CART) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_WISHLIST) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [guestOrderIds, setGuestOrderIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_GUEST_ORDERS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [guestOrderTokens, setGuestOrderTokens] = useState<Record<string, string>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_GUEST_TOKENS) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  // Auth & Profile State
  const [authUser, setAuthUser] = useState(() => getStoredAuthUser());
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);

  // Overlays & Modals
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [sharedProductLoading, setSharedProductLoading] = useState(false);
  const [sharedProductError, setSharedProductError] = useState<string | null>(null);
  const [routeLocation, setRouteLocation] = useState(() => window.location.pathname + window.location.search);
  const sharedProductLookupRef = useRef('');
  const [cartOpen, setCartOpen] = useState(() => pageFromPath(window.location.pathname) === 'cart');
  const [cartInitialStep, setCartInitialStep] = useState<'cart' | 'checkout'>('cart');
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersTab, setOrdersTab] = useState<'orders' | 'track'>('orders');
  const [accountOpen, setAccountOpen] = useState(() => pageFromPath(window.location.pathname) === 'profile');
  const [wishlistOpen, setWishlistOpen] = useState(() => pageFromPath(window.location.pathname) === 'wishlist');
  const [supportOpen, setSupportOpen] = useState(false);
  const [catalogModalOpen, setCatalogModalOpen] = useState(() => pageFromPath(window.location.pathname) === 'catalog');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [chatRefreshSignal, setChatRefreshSignal] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showScrollTop, setShowScrollTop] = useState(false);

  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const homeProductsSentinelRef = useRef<HTMLDivElement | null>(null);
  const footerSentinelRef = useRef<HTMLDivElement | null>(null);
  const [footerVisible, setFooterVisible] = useState(false);
  const catalogOffsetRef = useRef(0);
  const catalogCategoryKeyRef = useRef<string | null>(null);
  const catalogHasMoreRef = useRef(true);
  const catalogPageLoadingRef = useRef(false);
  const categoryRouteSyncReady = useRef(false);
  const productReturnPathRef = useRef('/');
  const productReturnUiRef = useRef({
    activePage,
    catalogModalOpen,
    cartOpen,
    wishlistOpen,
    accountOpen,
  });
  productReturnUiRef.current = {
    activePage,
    catalogModalOpen,
    cartOpen,
    wishlistOpen,
    accountOpen,
  };
  const activeBackLayerRef = useRef<string | null>(null);

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // MM BAZAAR uses a consistent light theme across every page and overlay.
  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  // Persist local collections
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WISHLIST, JSON.stringify(wishlistIds));
    } catch {
      // Ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GUEST_ORDERS, JSON.stringify(guestOrderIds));
      localStorage.setItem(STORAGE_GUEST_TOKENS, JSON.stringify(guestOrderTokens));
    } catch {
      // Ignore
    }
  }, [guestOrderIds, guestOrderTokens]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_PRODUCTS, JSON.stringify(recentProductIds));
    } catch {
      // Ignore
    }
  }, [recentProductIds]);

  // Keep the global app from re-rendering every second when no timed flash sale exists.
  const hasTimedFlashSale = toggles.f_s_flash_sale && products.some(
    (product) => product.is_flash_sale && product.flash_ends_at && Date.parse(product.flash_ends_at) > Date.now()
  );

  useEffect(() => {
    if (!hasTimedFlashSale) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasTimedFlashSale]);

  // Load the long-page footer only when the visitor approaches it.
  // This keeps footer navigation and policy markup out of the initial JS payload.
  useEffect(() => {
    if (activePage !== 'home' || footerVisible) return;
    const sentinel = footerSentinelRef.current;
    if (!sentinel) return;

    if (typeof IntersectionObserver === 'undefined') {
      setFooterVisible(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setFooterVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '600px 0px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activePage, footerVisible]);

  // Scroll-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadStore = useCallback(async (silent = false) => {
    const loadSequence = ++storeLoadSequenceRef.current;
    if (!silent) setLoadingStore(true);
    catalogOffsetRef.current = 0;
    catalogHasMoreRef.current = true;
    catalogPageLoadingRef.current = false;
    setInitialProductsLoaded(false);
    setInitialProductsError(null);
    setLoadingMoreProducts(false);
    try {
      // Render the first product shelf as soon as its own request finishes.
      // Do not make customers wait for the slower settings/categories/banner
      // requests before showing real products above the fold.
      let hideOutOfStock = DEFAULT_TOGGLES.f_s_hide_out_stock;
      const couponsRequest = fetchActiveCoupons().then((coupons) => {
        if (loadSequence === storeLoadSequenceRef.current) setActiveCoupons(coupons);
      });

      const storeRequest = fetchStoreData().then((data) => {
        if (loadSequence !== storeLoadSequenceRef.current) return [];
        hideOutOfStock = data.toggles.f_s_hide_out_stock;
        setSettings(data.settings);
        setToggles(data.toggles);
        setCategories(data.categories);
        setProducts([]);
        return data.categories;
      });

      const homeShelvesRequest = storeRequest.then(async (loadedCategories) => {
        if (loadSequence !== storeLoadSequenceRef.current) return;
        const activeCategories = loadedCategories.filter((category) => category.is_active !== false);
        // Show the category layout immediately; each shelf fills independently
        // as its small, category-scoped request completes.
        setHomeCategoryProducts([]);
        setProducts([]);
        setInitialProductsLoaded(true);
        await Promise.all(activeCategories.map(async (category) => {
          try {
            const preview = await fetchCategoryPreview(category.id, 4);
            if (loadSequence !== storeLoadSequenceRef.current) return;
            const shelfProducts = preview.filter((product) =>
              !hideOutOfStock || getAvailableStock(product) > 0
            );
            setHomeCategoryProducts((current) => [
              ...current.filter((product) => product.category_id !== category.id),
              ...shelfProducts,
            ]);
          } catch (error) {
            console.warn('MM BAZAAR category preview failed:', category.id, error);
          }
        }));
      }).catch((error: unknown) => {
        if (loadSequence === storeLoadSequenceRef.current) {
          setInitialProductsError(error instanceof Error
            ? error.message
            : 'ক্যাটাগরির পণ্য লোড করা যায়নি। আবার চেষ্টা করুন।');
        }
        throw error;
      });

      await Promise.allSettled([storeRequest, homeShelvesRequest, couponsRequest]);
      if (loadSequence !== storeLoadSequenceRef.current) return;
    } finally {
      if (loadSequence === storeLoadSequenceRef.current && !silent) setLoadingStore(false);
    }
  }, []);

  const loadNextCatalogPage = useCallback(async () => {
    if (!initialProductsLoaded || !catalogHasMoreRef.current || catalogPageLoadingRef.current) return;
    const loadSequence = storeLoadSequenceRef.current;
    const offset = catalogOffsetRef.current;
    catalogPageLoadingRef.current = true;
    setLoadingMoreProducts(true);
    try {
      // Fetch one bounded page at a time. The next page is requested only
      // when the visitor approaches the end of the current content.
      const page = await fetchProductsPage(offset, 60, categoryFilter);
      if (loadSequence !== storeLoadSequenceRef.current) return;
      catalogOffsetRef.current = offset + page.length;
      catalogHasMoreRef.current = page.length === 60;
      const activePageProducts = toggles.f_s_hide_out_stock
        ? page.filter((product) => getAvailableStock(product) > 0)
        : page;
      setProducts((current) => {
        const knownIds = new Set(current.map((product) => product.id));
        return [...current, ...activePageProducts.filter((product) => !knownIds.has(product.id))];
      });
    } catch (error) {
      console.warn('MM BAZAAR next product page failed:', error);
    } finally {
      // An older request must not unlock or alter a newer refresh's page request.
      if (loadSequence === storeLoadSequenceRef.current) {
        catalogPageLoadingRef.current = false;
        setLoadingMoreProducts(false);
      }
    }
  }, [initialProductsLoaded, toggles.f_s_hide_out_stock, categoryFilter]);

  // No catalogue pagination runs on the homepage. Category previews are bounded to four products each.

  // Reset pagination whenever the selected catalogue category changes.
  useEffect(() => {
    if (activePage !== 'catalog') {
      catalogCategoryKeyRef.current = null;
      return;
    }
    if (catalogCategoryKeyRef.current === categoryFilter) return;
    catalogCategoryKeyRef.current = categoryFilter;
    catalogOffsetRef.current = 0;
    catalogHasMoreRef.current = true;
    catalogPageLoadingRef.current = false;
    setProducts([]);
    setLoadingMoreProducts(false);
  }, [activePage, categoryFilter]);

  // Only the selected category is fetched in the dedicated catalogue view.
  useEffect(() => {
    if (activePage !== 'catalog' || searchQuery.trim() || !initialProductsLoaded ||
        !catalogHasMoreRef.current || loadingMoreProducts) return;
    void loadNextCatalogPage();
  }, [activePage, categoryFilter, searchQuery, initialProductsLoaded, products.length, loadingMoreProducts, loadNextCatalogPage]);

  const refreshUnreadChat = useCallback(async (uid: string | null) => {
    if (!uid) {
      setHasUnreadChat(false);
      return;
    }
    try {
      const unread = await fetchChatUnread(uid);
      setHasUnreadChat(unread);
    } catch {
      // Ignore transient chat badge fetch error
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const stored = getStoredAuthUser();
    setAuthUser(stored);
    if (!stored.userId) {
      setUserProfile(null);
      setHasUnreadChat(false);
      return;
    }
    try {
      const profile = await fetchUserProfile(stored.userId);
      if (profile?.is_blocked) {
        signOutSession();
        setAuthUser({ userId: null, email: null, token: null });
        setUserProfile(null);
        setHasUnreadChat(false);
        notify('আপনার অ্যাকাউন্টটি ব্লক করা হয়েছে', 'error');
        return;
      }
      setUserProfile(profile);
      refreshUnreadChat(stored.userId);
    } catch {
      // Retain existing profile state on transient error
    }
  }, [notify, refreshUnreadChat]);

  useEffect(() => {
    loadStore();
    refreshProfile();
  }, [loadStore, refreshProfile]);

  // Keep the first home render lightweight. The complete catalogue is fetched
  // only when the visitor enters catalogue/search flows, not during homepage load.

  // Track each distinct SPA page location once, including product and category navigation.
  useEffect(() => {
    const pageLocation = window.location.pathname + window.location.search;
    if (lastTrackedPageRef.current === pageLocation) return;
    lastTrackedPageRef.current = pageLocation;
    trackStoreEvent('page_view', {
      page_location: window.location.href,
      page_path: pageLocation,
      page_title: document.title,
    });
  }, [activeProduct?.id, categoryFilter]);

  const navigatePage = useCallback((page: MainPage, replace = false) => {
    const nextPath = PAGE_PATHS[page];
    if (window.location.pathname !== nextPath) {
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method]({ ...(window.history.state || {}), mmbPage: page }, '', nextPath);
    }
    setActivePage(page);
    setCatalogModalOpen(page === 'catalog');
    setCartOpen(page === 'cart');
    setWishlistOpen(page === 'wishlist');
    setAccountOpen(page === 'profile');
    setActiveProduct(null);
    if (page === 'cart') setCartInitialStep('cart');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAccount = useCallback(() => navigatePage('profile'), [navigatePage]);
  const closeAccount = useCallback(() => navigatePage('home', true), [navigatePage]);

  const dismissBackLayer = useCallback((fallback: () => void) => {
    const layer = activeBackLayerRef.current;
    if (layer) closeBackEntry(layer, fallback);
    else fallback();
  }, []);

  // One central Back stack owns transient overlays. Nested overlays each keep
  // their own entry, so closing a receipt returns to orders rather than exiting.
  const activeBackLayer =
    activeReceipt ? 'receipt' :
    supportOpen ? 'support' :
    ordersOpen ? 'orders' :
    catalogModalOpen && activePage !== 'catalog' ? 'category' :
    cartOpen && activePage !== 'cart' ? 'cart' :
    wishlistOpen && activePage !== 'wishlist' ? 'wishlist' :
    accountOpen && activePage !== 'profile' ? 'account' : null;
  activeBackLayerRef.current = activeBackLayer;

  useEffect(() => {
    if (!activeBackLayer) return;
    const layer = activeBackLayer;
    const closeLayer = () => {
      switch (layer) {
        case 'receipt': setActiveReceipt(null); break;
        case 'support':
          setSupportOpen(false);
          refreshUnreadChat(authUser.userId);
          break;
        case 'orders': setOrdersOpen(false); break;
        case 'category': setCatalogModalOpen(false); break;
        case 'cart': setCartOpen(false); break;
        case 'wishlist': setWishlistOpen(false); break;
        case 'account': setAccountOpen(false); break;
      }
    };
    pushBackEntry(layer, closeLayer);
    return () => {
      // A consumed entry is already gone; this only clears stale registrations.
    };
  }, [activeBackLayer, authUser.userId, refreshUnreadChat]);

  // Route Back is handled here only when no transient layer owns the top entry.
  useEffect(() => {
    const handlePagePopState = () => {
      const currentPath = window.location.pathname;
      const isProductRoute = currentPath.startsWith('/product/');
      if (activeProduct && !isProductRoute) {
        setActiveProduct(null);
        setRouteLocation(currentPath + window.location.search);
        return;
      }
      const page = pageFromPath(currentPath);
      if (!isProductRoute) setActiveProduct(null);
      setActivePage(page);
      setCatalogModalOpen(page === 'catalog');
      setCartOpen(page === 'cart');
      setWishlistOpen(page === 'wishlist');
      setAccountOpen(page === 'profile');
      setRouteLocation(currentPath + window.location.search);
    };
    setRouteBackHandler(handlePagePopState);
    return () => setRouteBackHandler(null);
  }, [activeProduct]);

  // Open product with a shareable, crawlable product URL.
  const openProduct = useCallback((product: Product) => {
    const currentPath = window.location.pathname;
    const isProductPath = currentPath.startsWith('/product/');
    if (!isProductPath) productReturnPathRef.current = currentPath + window.location.search;
    const nextPath = productPath(product);
    if (currentPath !== nextPath) {
      if (isProductPath) window.history.replaceState(null, '', nextPath);
      else window.history.pushState({ ...(window.history.state || {}), mmbProduct: true }, '', nextPath);
    }
    setActiveProduct(product);
    trackStoreEvent('view_item', {
      currency: 'BDT',
      value: Number(product.price) || 0,
      items: [{
        item_id: product.id,
        item_name: product.title,
        item_brand: product.brand || undefined,
        price: Number(product.price) || 0,
        quantity: 1,
      }],
    });
    setRecentProductIds((prev) =>
      [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6)
    );
  }, []);

  // Resolve shared product URLs immediately by ID, without waiting for the
  // homepage catalogue or its background pagination to finish loading.
  useEffect(() => {
    const [routePath, routeSearch = ''] = routeLocation.split('?');
    const match = routePath.match(/^\/product\/([^/]+)(?:\/[^/]+)?\/?$/);
    const params = new URLSearchParams(routeSearch);
    let productId: string | null = null;
    if (match) {
      try { productId = decodeURIComponent(match[1]); } catch { productId = match[1]; }
    } else {
      productId = params.get('p');
    }

    if (!productId) {
      sharedProductLookupRef.current = '';
      setSharedProductLoading(false);
      setSharedProductError(null);
      setActiveProduct(null);
      return;
    }

    if (sharedProductLookupRef.current === productId) return;
    sharedProductLookupRef.current = productId;
    let cancelled = false;
    setActiveProduct(null);
    setSharedProductLoading(true);
    setSharedProductError(null);

    void fetchProductById(productId)
      .then((product) => {
        if (cancelled) return;
        if (product) {
          setActiveProduct(product);
          setRecentProductIds((prev) =>
            [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 6)
          );
        } else {
          setSharedProductError('এই পণ্যটি পাওয়া যায়নি অথবা বর্তমানে বিক্রির জন্য উপলভ্য নয়।');
        }
      })
      .catch(() => {
        if (!cancelled) setSharedProductError('পণ্যের তথ্য লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
      })
      .finally(() => {
        if (!cancelled) setSharedProductLoading(false);
      });

    return () => { cancelled = true; };
  }, [routeLocation]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const homeCategorySections = useMemo(() => {
    const productsByCategory = new Map<string, Product[]>();
    for (const product of homeCategoryProducts) {
      if (!product.category_id) continue;
      const bucket = productsByCategory.get(product.category_id) || [];
      if (bucket.length < 4) {
        bucket.push(product);
        productsByCategory.set(product.category_id, bucket);
      }
    }
    return categories.map((category) => ({
      category,
      products: productsByCategory.get(category.id) || [],
    }));
  }, [categories, homeCategoryProducts]);

  // Keep category landing pages distinct in search metadata and canonical URLs.
  useEffect(() => {
    const category = categoryFilter === 'all' ? null : categoryMap.get(categoryFilter) ?? null;
    const storeTitle = settings.store_name?.trim() || 'MM BAZAAR';
    const title = fitSeoTitle(category
      ? `MM BAZAAR | ${localizeCategoryName(category.name)} | বাংলাদেশের অনলাইন শপ`
      : `${storeTitle} | বাংলাদেশের অনলাইন শপিং`);
    const description = category
      ? `${localizeCategoryName(category.name)} ক্যাটাগরির পণ্য MM BAZAAR-এ দেখুন। বাংলাদেশে অনলাইন শপিং, পণ্যের বিস্তারিত, দাম ও অর্ডারের সুবিধা এক জায়গায়।`
      : settings.seo_desc?.trim() || 'MM BAZAAR বাংলাদেশের অনলাইন শপ ও অনলাইন মার্কেটপ্লেস।';

    document.title = title;
    let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.name = 'description';
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.content = description;

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = category
      ? `https://mm-bazaar-online.web.app/category/${categorySlug(category.name)}/`
      : 'https://mm-bazaar-online.web.app/';

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = canonical.href;
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = title;
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = description;
  }, [categoryFilter, categoryMap, activeProduct, settings.seo_title, settings.seo_desc, settings.store_name, settings.tagline, settings.store_tagline]);

  // Product-specific SEO metadata and Product structured data.
  useEffect(() => {
    const product = activeProduct;
    const schemaId = 'mmb-product-jsonld';
    let schema = document.getElementById(schemaId) as HTMLScriptElement | null;

    if (!product) {
      schema?.remove();
      return;
    }

    const categoryName = product.category_id ? categoryMap.get(product.category_id)?.name : '';
    const sameTitleProducts = products.filter((item) =>
      item.id !== product.id && item.title.trim().toLowerCase() === product.title.trim().toLowerCase()
    );
    const titleSuffix = sameTitleProducts.length > 0
      ? ` | ৳${Number(product.price).toLocaleString('en-BD')}${sameTitleProducts.some((item) => Number(item.price) === Number(product.price)) ? ` | ${product.id.slice(0, 4)}` : ''} | MM BAZAAR`
      : ' | MM BAZAAR';
    const title = `${fitSeoTitle(product.title, Math.max(20, 60 - titleSuffix.length))}${titleSuffix}`;
    const cleanDescription = (product.description || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const description = (cleanDescription
      ? `${product.title}। ${cleanDescription}`
      : `${product.title} MM BAZAAR-এ দেখুন। দাম, স্টক ও অর্ডারের তথ্যসহ বাংলাদেশে অনলাইন শপিং।`).slice(0, 160);
    const canonicalUrl = `https://mm-bazaar-online.web.app${productPath(product)}`;

    document.title = title;
    let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.name = 'description';
      document.head.appendChild(descriptionTag);
    }
    descriptionTag.content = description;

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const setMeta = (selector: string, attribute: string, value: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, selector.includes('property=') ? selector.match(/property="([^"]+)"/)?.[1] || '' : selector.match(/name="([^"]+)"/)?.[1] || '');
        document.head.appendChild(tag);
      }
      tag.content = value;
    };
    setMeta('meta[property="og:title"]', 'property', title);
    setMeta('meta[property="og:description"]', 'property', description);
    setMeta('meta[property="og:url"]', 'property', canonicalUrl);
    if (product.image_url?.trim()) setMeta('meta[property="og:image"]', 'property', product.image_url.trim());

    const structuredData: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description,
      sku: product.id,
      url: canonicalUrl,
      category: categoryName || undefined,
      image: product.image_url?.trim() || undefined,
      brand: product.brand?.trim() ? { '@type': 'Brand', name: product.brand.trim() } : undefined,
      offers: {
        '@type': 'Offer',
        url: canonicalUrl,
        priceCurrency: 'BDT',
        price: Number(product.price).toFixed(2),
        availability: Number(product.stock || 0) > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition'
      }
    };
    if (Number(product.avg_rating) > 0 && Number(product.review_count) > 0) {
      structuredData.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(product.avg_rating).toFixed(1),
        reviewCount: Number(product.review_count)
      };
    }
    if (!schema) {
      schema = document.createElement('script');
      schema.id = schemaId;
      schema.type = 'application/ld+json';
      document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify(structuredData);
  }, [activeProduct, categoryMap, products]);

  // Coalesce bursts of catalog Realtime events into one refresh.
  // Admin edits can update several rows quickly; fetching the entire catalog
  // for every event wastes mobile bandwidth and can cause overlapping loads.
  useEffect(() => {
    let catalogRefreshTimer: number | null = null;
    const unsubscribe = subscribeStoreRealtime(authUser.userId, authUser.token, (table) => {
      if (['products', 'categories', 'banners', 'coupons', 'settings'].includes(table)) {
        if (catalogRefreshTimer !== null) window.clearTimeout(catalogRefreshTimer);
        catalogRefreshTimer = window.setTimeout(() => {
          catalogRefreshTimer = null;
          loadStore(true);
        }, 500);
      } else if (table === 'users') {
        refreshProfile();
      } else if (table === 'chats' || table === 'chat_messages') {
        setChatRefreshSignal((n) => n + 1);
        refreshUnreadChat(authUser.userId);
      }
    });
    return () => {
      if (catalogRefreshTimer !== null) window.clearTimeout(catalogRefreshTimer);
      unsubscribe();
    };
  }, [authUser.userId, authUser.token, loadStore, refreshProfile, refreshUnreadChat]);

  // Save search term debounced
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setRecentSearches((prev) => {
        const next = [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6);
        try {
          localStorage.setItem(STORAGE_RECENT_SEARCH, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Resolve crawlable category URLs to the existing catalog filter.
  useEffect(() => {
    if (categories.length === 0) return;
    // Product detail is a temporary route over the current page. Never let
    // category synchronization overwrite its URL and destroy the Back target.
    if (window.location.pathname.startsWith('/product/')) return;

    if (!categoryRouteSyncReady.current) {
      const match = window.location.pathname.match(/^\/category\/([^/]+)\/?$/);
      if (match) {
        const requestedSlug = decodeURIComponent(match[1]);
        const category = categories.find((item) => categorySlug(item.name) === requestedSlug);
        if (category) {
          setCategoryFilter(category.id);
          navigatePage('catalog', true);
        }
      }
      categoryRouteSyncReady.current = true;
      return;
    }

    if (categoryFilter === 'all') {
      if (window.location.pathname.startsWith('/category/')) {
        window.history.replaceState(null, '', '/');
      }
      return;
    }

    const selected = categoryMap.get(categoryFilter);
    if (selected) {
      const nextPath = `/category/${categorySlug(selected.name)}/`;
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(null, '', nextPath);
      }
    }
  }, [categories, categoryFilter, categoryMap, activePage]);


  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of [...homeCategoryProducts, ...products]) {
      if (p.category_id) map.set(p.category_id, (map.get(p.category_id) ?? 0) + 1);
    }
    return map;
  }, [homeCategoryProducts, products]);

  const categoryThumbMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of [...homeCategoryProducts, ...products]) {
      if (p.category_id && p.image_url?.trim() && !map.has(p.category_id)) {
        map.set(p.category_id, p.image_url.trim());
      }
    }
    return map;
  }, [homeCategoryProducts, products]);

  const allLoadedProducts = useMemo(() => {
    const byId = new Map<string, Product>();
    for (const p of homeCategoryProducts) byId.set(p.id, p);
    for (const p of products) byId.set(p.id, p);
    return [...byId.values()];
  }, [homeCategoryProducts, products]);

  const dealsCount = useMemo(
    () => allLoadedProducts.filter((p) => getDiscountPercent(p) > 0).length,
    [allLoadedProducts]
  );

  const recentProducts = useMemo(
    () =>
      recentProductIds
        .map((id) => allLoadedProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentProductIds, allLoadedProducts]
  );

  const flashProducts = useMemo(() => {
    if (!toggles.f_s_flash_sale) return [];
    return allLoadedProducts.filter((p) => {
      if (!p.is_flash_sale) return false;
      if (!p.flash_ends_at) return true;
      return Date.parse(p.flash_ends_at) > nowMs;
    });
  }, [allLoadedProducts, toggles.f_s_flash_sale, nowMs]);

  const flashCountdownText = useMemo(
    () =>
      formatCountdown(
        flashProducts.map((p) => p.flash_ends_at),
        nowMs
      ),
    [flashProducts, nowMs]
  );

  const filteredProducts = useMemo(() => {
    const query = deferredSearchQuery.trim();

    // Never run a second client-side search across the whole catalog while the
    // server's indexed, relevance-ranked search request is pending.
    if (query && rankedSearchIds === null) return [];

    const minVal = minPrice ? Number(minPrice) : 0;
    const maxVal = maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER;

    // Apply structured filters only after server-ranked IDs are available.
    const candidates = products.filter((product) => {
      if (categoryFilter !== 'all' && product.category_id !== categoryFilter) return false;
      const price = Number(product.price ?? 0);
      if (price < minVal || price > maxVal) return false;
      if (onlyInStock && getAvailableStock(product) <= 0) return false;
      if (onlyDeals && getDiscountPercent(product) <= 0) return false;
      return true;
    });

    // Keep the database's relevance order. Do not rescore or resort the
    // catalog on the browser's main thread for every search term.
    if (query) {
      const rank = new Map((rankedSearchIds ?? []).map((id, index) => [String(id).toLowerCase(), index]));
      const rankedMatches = candidates
        .filter((product) => rank.has(String(product.id).toLowerCase()))
        .sort((a, b) => rank.get(String(a.id).toLowerCase())! - rank.get(String(b.id).toLowerCase())!);

      // Resilient client-side fallback: the search RPC can return IDs before
      // the corresponding product page is present in the local catalogue (or
      // a transient RPC/RLS issue can return no IDs). Never show a false
      // "zero results" when the loaded products contain a textual match.
      if (rankedMatches.length > 0) return rankedMatches;

      return candidates.filter((product) => matchesProductSearch(query, [
        product.title,
        product.brand,
        product.description,
        product.category_id ? categoryMap.get(product.category_id)?.name : undefined,
      ].filter((value): value is string => typeof value === 'string')));
    }

    if (sortMode === 'price_asc') {
      candidates.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortMode === 'price_desc') {
      candidates.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortMode === 'rating') {
      candidates.sort((a, b) => Number(b.avg_rating ?? 0) - Number(a.avg_rating ?? 0));
    } else {
      candidates.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    }

    return candidates;
  }, [products, categoryFilter, deferredSearchQuery, minPrice, maxPrice, onlyInStock, onlyDeals, sortMode, categoryMap, rankedSearchIds]);

  useEffect(() => {
    // Reveal already-fetched search/category matches in small render batches.
    setVisibleLimit(searchQuery.trim() || categoryFilter !== 'all' ? 24 : PAGE_SIZE);
  }, [categoryFilter, searchQuery, minPrice, maxPrice, onlyInStock, onlyDeals, sortMode]);

  useEffect(() => {
    const hasHomeFilter = Boolean(searchQuery.trim()) || categoryFilter !== 'all';
    if (activePage !== 'home' || !hasHomeFilter || visibleLimit >= filteredProducts.length) return;
    const sentinel = homeProductsSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleLimit((current) => Math.min(current + 24, filteredProducts.length));
      }
    }, { rootMargin: '700px 0px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activePage, categoryFilter, searchQuery, visibleLimit, filteredProducts.length]);

  useEffect(() => {
    const query = searchQuery.trim();
    // Clear the previous query's ordering immediately so stale results are
    // never shown while the next debounced request is waiting.
    setRankedSearchIds(null);
    if (query.length < 2) return;

    // A text search is global. Do not let a previously selected category
    // silently hide valid matches from the full catalogue.
    if (categoryFilter !== 'all') setCategoryFilter('all');

    // Fetch exact matching product records directly; do not download the
    // entire catalogue just because a visitor starts a search.
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchProductIds(query, 'all', minPrice ? Number(minPrice) : 0, maxPrice ? Number(maxPrice) : Number.MAX_SAFE_INTEGER)
        .then(async (ids) => {
          if (cancelled) return;
          // The indexed RPC returns ranked IDs. Fetch those exact product rows
          // directly so search never depends on the background catalogue pager
          // having reached the matching records yet.
          const matchingProducts = await fetchProductsByIds(ids);
          if (cancelled) return;
          setProducts((current) => {
            const byId = new Map(current.map((product) => [product.id, product]));
            matchingProducts.forEach((product) => byId.set(product.id, product));
            return [...byId.values()];
          });
          setRankedSearchIds(ids);
        })
        .catch(() => { if (!cancelled) setRankedSearchIds([]); });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, minPrice, maxPrice]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  const wishlistProducts = useMemo(
    () => allLoadedProducts.filter((p) => wishlistIds.includes(p.id)),
    [allLoadedProducts, wishlistIds]
  );

  const cartLines = useMemo(() => Object.values(cart), [cart]);
  const totalCartItems = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.qty, 0),
    [cartLines]
  );

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    const sameCategory = allLoadedProducts.filter(
      (p) => p.id !== activeProduct.id && activeProduct.category_id && p.category_id === activeProduct.category_id
    );
    if (sameCategory.length >= 4) return sameCategory.slice(0, 4);
    const seen = new Set([activeProduct.id, ...sameCategory.map((p) => p.id)]);
    const fallback = allLoadedProducts.filter((p) => !seen.has(p.id)).slice(0, 4 - sameCategory.length);
    return [...sameCategory, ...fallback];
  }, [activeProduct, allLoadedProducts]);

  const addToCart = (product: Product, size = '', color = '', qty = 1) => {
    if (settings.maintenance) {
      notify('দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে', 'error');
      return false;
    }
    const resolvedSize = size || (toggles.f_p_size && product.sizes?.[0]) || '';
    const resolvedColor = color || (toggles.f_p_color && product.colors?.[0]) || '';
    const available = getAvailableStock(product, resolvedSize, resolvedColor);
    if (available <= 0) {
      notify('দুঃখিত, এই পণ্যটি বর্তমানে স্টকে নেই', 'error');
      return false;
    }
    const key = `${product.id}|${resolvedSize}|${resolvedColor}`;
    setCart((prev) => {
      const existing = prev[key];
      const nextQty = Math.min(available, (existing?.qty || 0) + qty);
      return {
        ...prev,
        [key]: { product, qty: nextQty, size: resolvedSize, color: resolvedColor },
      };
    });
    trackStoreEvent('add_to_cart', {
      currency: 'BDT',
      value: (Number(product.price) || 0) * qty,
      items: [{
        item_id: product.id,
        item_name: product.title,
        item_brand: product.brand || undefined,
        price: Number(product.price) || 0,
        quantity: qty,
      }],
    });
    notify(`${product.title} ব্যাগে যোগ হয়েছে`, 'success');
    return true;
  };

  const handleBuyNow = (product: Product, size = '', color = '', qty = 1) => {
    if (addToCart(product, size, color, qty)) {
      trackStoreEvent('begin_checkout', {
        currency: 'BDT',
        value: (Number(product.price) || 0) * qty,
        items: [{
          item_id: product.id,
          item_name: product.title,
          item_brand: product.brand || undefined,
          price: Number(product.price) || 0,
          quantity: qty,
        }],
      });
      setActiveProduct(null);
      setCartInitialStep('checkout');
      setCartOpen(true);
    }
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) => {
      const line = prev[key];
      if (!line) return prev;
      const nextQty = line.qty + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      const stock = getAvailableStock(line.product, line.size, line.color);
      const maxAllowed = Math.max(1, stock);
      if (nextQty > maxAllowed) {
        notify(`সর্বোচ্চ ${maxAllowed}টি পণ্য স্টকে রয়েছে`, 'info');
      }
      return {
        ...prev,
        [key]: { ...line, qty: Math.min(maxAllowed, nextQty) },
      };
    });
  };

  const removeCartLine = (key: string) => {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const toggleWishlist = (product: Product) => {
    if (!toggles.f_s_wishlist) {
      notify('পছন্দের তালিকা Admin থেকে বন্ধ রাখা হয়েছে', 'info');
      return;
    }
    setWishlistIds((prev) => {
      const exists = prev.includes(product.id);
      const next = exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev];
      notify(
        exists ? 'পছন্দের তালিকা থেকে সরানো হয়েছে' : 'পছন্দের তালিকায় সংরক্ষিত হয়েছে',
        'info'
      );
      return next;
    });
  };

  const handleOrderSuccess = (orderId: string, accessToken?: string) => {
    const purchasedLines = Object.values(cart);
    trackStoreEvent('purchase', {
      transaction_id: orderId,
      currency: 'BDT',
      value: purchasedLines.reduce((sum, line) => sum + (Number(line.product.price) || 0) * line.qty, 0),
      items: purchasedLines.map((line) => ({
        item_id: line.product.id,
        item_name: line.product.title,
        item_brand: line.product.brand || undefined,
        price: Number(line.product.price) || 0,
        quantity: line.qty,
      })),
    });
    if (!authUser.userId && orderId) {
      setGuestOrderIds((prev) => [orderId, ...prev.filter((id) => id !== orderId)].slice(0, 15));
      if (accessToken) {
        setGuestOrderTokens((prev) => ({ ...prev, [orderId]: accessToken }));
      }
    }
    setCart({});
    if (authUser.userId) refreshProfile();
  };

  const scrollToCatalog = () => {
    const searchTerm = searchQuery.trim();
    if (searchTerm) {
      const resultsReady = rankedSearchIds !== null;
      trackStoreEvent('view_search_results', {
        search_term: searchTerm,
        results_ready: resultsReady,
        ...(resultsReady ? {
          results_count: rankedSearchIds.length,
          zero_results: rankedSearchIds.length === 0,
        } : {}),
      });
      if (resultsReady && rankedSearchIds.length === 0) {
        trackStoreEvent('search_no_results', { search_term: searchTerm });
      }
    }
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const {
    isListening: isVoiceListening,
    interimText: voiceInterimText,
    startVoiceSearch,
    stopListening: stopVoiceSearch,
  } = useVoiceSearch(notify);

  const handleVoiceSearch = () => {
    startVoiceSearch({
      onTranscript: (spoken, isFinal) => {
        setSearchQuery(spoken);
        if (isFinal) scrollToCatalog();
      },
    });
  };

  const resetAllFilters = () => {
    setCategoryFilter('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setOnlyInStock(false);
    setOnlyDeals(false);
    setSortMode('newest');
  };

  const noticeText = settings.maintenance
    ? 'দোকানটি সাময়িক রক্ষণাবেক্ষণে আছে — নতুন অর্ডার সাময়িকভাবে স্থগিত'
    : toggles.f_s_marquee_notice
      ? settings.marquee?.trim() || ''
      : '';

  const mobileActiveTab: MainPage = activePage;

  const phoneNum = (settings.phone || '01617659717').replace(/\D/g, '');
  const waNum = (settings.whatsapp || phoneNum).replace(/\D/g, '');
  const waHref = `https://wa.me/${waNum.startsWith('88') ? waNum : `88${waNum}`}`;

  // Maintenance Blocking View when enabled in Admin
  if (settings.maintenance) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F5EF] dark:bg-[#44372F] text-[#44372F] dark:text-[#FFFEFC]">
        <div className="max-w-md w-full rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-8 text-center space-y-5 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D] flex items-center justify-center mx-auto">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
            দোকান সাময়িক বন্ধ
          </h1>
          <p className="text-sm text-[#817970] dark:text-[#E6DCCB] leading-relaxed">
            {settings.store_name || 'MM BAZAAR'} বর্তমানে রক্ষণাবেক্ষণে আছে। কাজ শেষ হওয়ার পরপরই আবার কেনাকাটা চালু হবে।
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <a
              href={`tel:${phoneNum}`}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E6DCCB] dark:border-[#817970] text-xs font-semibold"
            >
              <Phone className="w-4 h-4" />
              <span>হটলাইন</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#2B221D] text-[#FAF8F4] text-xs font-semibold hover:bg-[#3D3129] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen mm-app-shell flex flex-col bg-[#FAF8F4] text-[#1F1915] pb-16 md:pb-0">
      {sharedProductLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#F8F5EF] dark:bg-[#44372F] px-6" role="status" aria-live="polite">
          <div className="w-full max-w-xs rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#E6DCCB] border-t-[#725746] dark:border-[#725746] dark:border-t-[#E6DCCB]" />
            <p className="text-sm font-semibold text-[#44372F] dark:text-[#F8F5EF]">পণ্যের তথ্য লোড হচ্ছে</p>
            <p className="mt-1 text-xs text-[#817970] dark:text-[#D8C6A7]">আপনার শেয়ার করা পণ্যটি খোলা হচ্ছে…</p>
          </div>
        </div>
      )}
      {sharedProductError && !sharedProductLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#F8F5EF] dark:bg-[#44372F] px-6" role="alert">
          <div className="w-full max-w-sm rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-6 text-center shadow-xl">
            <h1 className="text-lg font-semibold text-[#44372F] dark:text-[#F8F5EF]">পণ্যটি খুঁজে পাওয়া যায়নি</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#817970] dark:text-[#D8C6A7]">{sharedProductError}</p>
            <button type="button" onClick={() => { sharedProductLookupRef.current = ''; setRouteLocation('/'); window.history.replaceState(null, '', '/'); setSharedProductError(null); }} className="mt-5 rounded-xl bg-[#725746] px-5 py-2.5 text-sm font-semibold text-white">হোমপেজে যান</button>
          </div>
        </div>
      )}
      {activePage === 'home' && (
        <a href="#main-content" className="fixed left-3 top-3 z-[100] -translate-y-[160%] rounded-lg bg-[#725746] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[#C6A66B]">
          মূল কনটেন্টে যান
        </a>
      )}
      {/* Offline Indicator Banner */}
      {!isOnline && (
        <div className="bg-[#F3EBDD] dark:bg-[#44372F] text-[#725746] dark:text-[#C5A46D] text-xs py-2 px-4 flex items-center justify-center gap-2 border-b border-[#F2D58A] dark:border-[#725746]">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium">অফলাইন মোড — সংরক্ষিত পণ্য দেখানো হচ্ছে</span>
        </div>
      )}

      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {!bannerDismissed && noticeText && (
        <div className="bg-[#44372F] text-white text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="truncate max-w-3xl text-center font-medium pr-8">{noticeText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="absolute right-3 p-1 text-white/75 hover:text-white"
            aria-label="নোটিশ বন্ধ করুন"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <Header
        storeName={settings.store_name || 'MM BAZAAR'}
        tagline={settings.tagline?.trim() || settings.store_tagline?.trim() || 'আপনার বিশ্বস্ত অনলাইন শপ'}
        cartCount={totalCartItems}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        hasUnreadChat={hasUnreadChat}
        userName={userProfile?.name}
        userEmail={authUser.email}
        darkMode={darkMode}
        phone={settings.phone || '01617659717'}
        whatsapp={settings.whatsapp || settings.phone || '01617659717'}
        categories={categories}
        onToggleDarkMode={() => {}}
        onSelectCategory={(catId) => {
          setCategoryFilter(catId);
          navigatePage('catalog');
        }}
        onGoHome={() => { setCategoryFilter('all'); navigatePage('home'); }}
        onGoCatalog={() => navigatePage('catalog')}
        onGoCategories={() => navigatePage('catalog')}
        onOpenWishlist={() => navigatePage('wishlist')}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onOpenTrackOrders={() => {
          setOrdersTab('track');
          setOrdersOpen(true);
        }}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenAccount={openAccount}
        onOpenCart={() => navigatePage('cart')}
      />

      {activePage === 'home' && <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Section 1: Flagship Editorial Hero with Live Search */}
        <section className="relative overflow-hidden bg-[#2B221D]">
          <img
            src={heroFlagshipImg}
            alt="MM BAZAAR কিউরেটেড সংগ্রহ"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F1915]/90 via-[#2B221D]/60 to-[#2B221D]/45" />

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 flex flex-col items-start justify-end gap-5">
            <div className="max-w-2xl space-y-3">
              <p className="text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase text-[#C5A46D]">
                {settings.store_name || 'MM BAZAAR'} · অনলাইন শপিং বাংলাদেশ
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold leading-[1.15] tracking-tight text-[#FAF8F4]">
                প্রতিদিনের ফ্যাশন ও পছন্দের পণ্য, এক বিশ্বস্ত ঠিকানায়
              </h1>
              <p className="text-sm sm:text-base text-[#E8E0D4] leading-relaxed max-w-xl">
                {settings.tagline?.trim() || 'পণ্যের সঠিক বিবরণ দেখে সহজেই অর্ডার করুন — ক্যাশ অন ডেলিভারি ও বিকাশ/নগদ সুবিধাসহ সারাদেশে হোম ডেলিভারি।'}
              </p>
            </div>

            {/* Integrated Live Search + Voice Search */}
            <div className="w-full max-w-xl relative">
              <div className="flex items-center gap-1.5 rounded-xl bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.45)] border border-white/60">
                <Search className="w-4 h-4 text-[#6F6358] ml-2.5 shrink-0 pointer-events-none" />
                <DebouncedSearchInput
                  value={searchQuery}
                  onChange={(val) => {
                    setSearchQuery(val);
                  }}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => {
                    window.setTimeout(() => setSearchFocused(false), 180);
                  }}
                  placeholder={isVoiceListening ? (voiceInterimText || 'শুনছি... পণ্যের নাম বলুন') : 'পণ্য, ব্র্যান্ড বা ক্যাটাগরি খুঁজুন...'}
                  ariaLabel="পণ্য খুঁজুন"
                  className="flex-1 min-w-0 bg-transparent px-2 py-2 text-sm text-[#1F1915] placeholder:text-[#6F6358] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="সার্চ মুছুন"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6F6358] hover:bg-[#F3EFE8] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  aria-label={isVoiceListening ? 'ভয়েস সার্চ বন্ধ করুন' : 'ভয়েস সার্চ'}
                  className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                    isVoiceListening
                      ? 'bg-[#9B2C2C] text-white'
                      : 'text-[#8A6934] hover:bg-[#F3EFE8]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery.trim()) scrollToCatalog();
                    else navigatePage('catalog');
                  }}
                  className="h-10 px-4 rounded-lg bg-[#2B221D] text-[#FAF8F4] text-xs sm:text-sm font-semibold hover:bg-[#3D3129] transition-colors whitespace-nowrap shrink-0"
                >
                  {searchQuery.trim() ? 'খুঁজুন' : 'সব দেখুন'}
                </button>
              </div>

              {searchFocused && recentSearches.length > 0 && !searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-20 rounded-xl border border-[#E8E0D4] bg-white p-2 shadow-xl">
                  <div className="flex items-center justify-between px-2 pb-1">
                    <span className="text-[11px] font-semibold text-[#6F6358]">সাম্প্রতিক খোঁজ</span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setRecentSearches([]);
                        try { localStorage.removeItem(STORAGE_RECENT_SEARCH); } catch { /* ignore */ }
                      }}
                      className="text-[11px] text-[#8A6934] hover:underline"
                    >
                      মুছুন
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-1 pb-1">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchQuery(term);
                          scrollToCatalog();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#E8E0D4] text-xs font-medium text-[#1F1915] hover:border-[#8A6934]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Editorial 2-Card Showcase (shown on clean home landing) */}
        {categoryFilter === 'all' && !searchQuery.trim() && !onlyDeals && (
          <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => navigatePage('catalog')}
                className="group relative overflow-hidden rounded-2xl aspect-[16/9] sm:aspect-[2/1] bg-[#2B221D] text-left"
              >
                <img
                  src={editFashionImg}
                  alt="ফ্যাশন ও লাইফস্টাইল সংগ্রহ"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1F1915]/85 via-[#1F1915]/25 to-transparent" />
                <div className="relative h-full p-5 sm:p-7 flex flex-col justify-end gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C5A46D]">
                    ফ্যাশন ও স্টাইল
                  </span>
                  <span className="text-xl sm:text-2xl font-bold text-[#FAF8F4]">
                    নতুন সিজনের পোশাক ও এক্সেসরিজ
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#FAF8F4] pt-1 group-hover:text-[#C5A46D] transition-colors">
                    সংগ্রহ দেখুন <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigatePage('catalog')}
                className="group relative overflow-hidden rounded-2xl aspect-[16/9] sm:aspect-[2/1] bg-[#2B221D] text-left"
              >
                <img
                  src={editLivingImg}
                  alt="ঘর ও দৈনন্দিন প্রয়োজনের পণ্য"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1F1915]/85 via-[#1F1915]/25 to-transparent" />
                <div className="relative h-full p-5 sm:p-7 flex flex-col justify-end gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C5A46D]">
                    হোম ও লাইফস্টাইল
                  </span>
                  <span className="text-xl sm:text-2xl font-bold text-[#FAF8F4]">
                    ঘর ও দৈনন্দিন প্রয়োজনের সেরা পণ্য
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#FAF8F4] pt-1 group-hover:text-[#C5A46D] transition-colors">
                    ক্যাটালগ ঘুরুন <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            </div>
          </section>
        )}

        {/* Section 2: Conditional Flash Sale */}
        {categoryFilter === 'all' && flashProducts.length > 0 && (
          <section className="mmb-discovery-section max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-5">
            {/* Conditional Flash Sale Strip */}
            {flashProducts.length > 0 && (
              <div
                id="flash-sale"
                className="mmb-flash-sale rounded-xl sm:rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-2.5 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D] flex items-center justify-center shrink-0">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                        ফ্ল্যাশ সেল অফার
                      </h2>
                      <p className="text-xs text-[#817970] dark:text-[#A99B88]">
                        সীমিত সময়ের বিশেষ মূল্যছাড়
                      </p>
                    </div>
                  </div>
                  {flashCountdownText && (
                    <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums px-3 py-1.5 rounded-lg bg-[#F3EBDD] dark:bg-[#44372F] text-[#927342] dark:text-[#C5A46D]">
                      সময় বাকি: {flashCountdownText}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 lg:gap-4">
                  {flashProducts.slice(0, 4).map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
                      categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
                      isWishlisted={wishlistIds.includes(product.id)}
                      showWishlist={toggles.f_s_wishlist}
                      showBrand={toggles.f_p_brand}
                      showOldPrice={toggles.f_p_oldprice}
                      onOpen={openProduct}
                      onQuickAdd={(p) => addToCart(p)}
                      onBuyNow={(p) => handleBuyNow(p)}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Live Active Coupon Banner Strip (if active coupons exist in Supabase) */}
        {categoryFilter === 'all' && activeCoupons.length > 0 && (
          <section className="mmb-coupon-strip max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-2 pb-1">
            <div className="mmb-coupon-strip-inner rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-[#F3EBDD] dark:bg-[#44372F] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#44372F] dark:text-[#E6DCCB]">
                <Tag className="w-4 h-4 shrink-0" />
                <span>সক্রিয় কুপন কোড (ট্যাপ করে কপি করুন):</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeCoupons.slice(0, 4).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={async () => {
                      try {
                        if (!navigator.clipboard) throw new Error('clipboard unavailable');
                        await navigator.clipboard.writeText(c.code);
                        notify(`কুপন "${c.code}" কপি হয়েছে — চেকআউটে ব্যবহার করুন`, 'success');
                      } catch {
                        notify(`কুপন কোড: "${c.code}" — অনুগ্রহ করে হাতে কপি করুন`, 'info');
                      }
                    }}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg border border-dashed border-[#8A6934] bg-white text-xs font-bold text-[#1F1915] hover:bg-[#FAF8F4] transition-colors"
                  >
                    {c.code} · {c.type === 'percent' ? `${c.value}% ছাড়` : `৳${c.value} ছাড়`}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Section 3: Curated Home Product Discovery */}
        <section
          ref={catalogSectionRef}
          id="catalog"
          className="mmb-daraz-grid max-w-[1440px] mx-auto px-1.5 sm:px-4 lg:px-6 py-4 sm:py-7 space-y-4"
        >
          <div className="block w-full px-0.5">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#A9874F] dark:text-[#C5A46D] mb-1">
                MM BAZAAR PICKS
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                {searchQuery.trim()
                  ? `“${searchQuery.trim()}” সার্চের ফলাফল`
                  : categoryFilter !== 'all'
                    ? `${localizeCategoryName(categoryMap.get(categoryFilter)?.name || 'নির্বাচিত পণ্য')} ক্যাটাগরির পণ্য`
                    : onlyDeals
                      ? 'বিশেষ ছাড়ের পণ্য'
                      : 'আপনার পছন্দের পণ্য'}
              </h2>
              <p className="text-xs sm:text-sm text-[#817970] dark:text-[#A99B88] mt-1">
                {searchQuery.trim() || categoryFilter !== 'all'
                  ? `মোট ${filteredProducts.length.toLocaleString('bn-BD')} টি মিল পাওয়া পণ্য`
                  : onlyDeals ? 'দারুণ দামে বেছে নিন আপনার পছন্দের পণ্য' : 'জনপ্রিয় ও নির্বাচিত পণ্য এক জায়গায়'}
              </p>
            </div>
          </div>

          {!initialProductsLoaded && !initialProductsError ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] overflow-hidden animate-pulse">
                  <div className="aspect-square bg-[#F8F5EF] dark:bg-[#725746]" />
                  <div className="p-3 sm:p-4 space-y-2">
                    <div className="h-3 w-20 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                    <div className="h-4 w-3/4 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                    <div className="h-5 w-24 rounded bg-[#F8F5EF] dark:bg-[#725746]" />
                  </div>
                </div>
              ))}
            </div>
          ) : initialProductsError ? (
            <div className="rounded-2xl border border-[#E8E0D4] bg-white px-6 py-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#F5EEE2] text-[#8A6934] flex items-center justify-center mx-auto">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="text-lg font-bold text-[#1F1915]">পণ্য তালিকা এই মুহূর্তে লোড করা যায়নি</h3>
                <p className="text-sm text-[#6F6358] leading-relaxed">{initialProductsError}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => loadStore()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2B221D] text-[#FAF8F4] text-sm font-semibold hover:bg-[#3D3129] transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>পুনরায় চেষ্টা করুন</span>
                </button>
                <a
                  href={`tel:${phoneNum}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#D4C8B8] bg-[#FAF8F4] text-[#1F1915] text-sm font-semibold hover:bg-[#F3EFE8] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#8A6934]" />
                  <span>হটলাইন</span>
                </a>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#D4C8B8] bg-[#FAF8F4] text-[#216E4E] text-sm font-semibold hover:bg-[#F3EFE8] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          ) : filteredProducts.length === 0 && (searchQuery.trim() || categoryFilter !== 'all' || onlyDeals) ? (
            <div className="rounded-2xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#44372F] dark:text-[#FFFEFC]">এই মুহূর্তে দেখানোর মতো পণ্য পাওয়া যায়নি</p>
              <button type="button" onClick={() => navigatePage('catalog')} className="text-sm font-semibold text-[#A9874F] dark:text-[#C5A46D] underline underline-offset-4">
                ক্যাটালগে সব পণ্য দেখুন
              </button>
            </div>
          ) : (
            <>
              {(searchQuery.trim() || categoryFilter !== 'all' || onlyDeals) ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                  {visibleProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
                      categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
                      isWishlisted={wishlistIds.includes(product.id)}
                      showWishlist={toggles.f_s_wishlist}
                      showBrand={toggles.f_p_brand}
                      showOldPrice={toggles.f_p_oldprice}
                      onOpen={openProduct}
                      onQuickAdd={(p) => addToCart(p)}
                      onBuyNow={(p) => handleBuyNow(p)}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              ) : categories.length > 0 ? (
                <div className="mmb-home-category-showcase space-y-5 sm:space-y-7">
                  {homeCategorySections.filter(({ category, products: categoryProducts }) => category.is_active !== false && categoryProducts.length > 0).map(({ category, products: categoryProducts }, categoryIndex) => { 
                    return (
                      <section key={category.id} className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#E8E4D9] bg-[#FBFAF6]">
                        <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4">
                          <div className="min-w-0">
                            <p className="text-[10px] sm:text-xs uppercase tracking-[0.16em] font-semibold text-[#8A795B]">EXPLORE CATEGORY</p>
                            <h3 className="mt-0.5 text-base sm:text-lg font-semibold text-[#725746] truncate">{localizeCategoryName(category.name)}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => { setCategoryFilter(category.id); setVisibleLimit(PAGE_SIZE); navigatePage('catalog'); }}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#D8C9A8] bg-white px-3 py-2 text-[11px] sm:text-xs font-semibold text-[#725746] hover:bg-[#F3EFE5] transition-colors"
                          >
                            সব পণ্য দেখুন <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="mmb-category-products grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 px-2 pb-2 sm:px-4 sm:pb-4">
                          {categoryProducts.map((product, index) => (
                            <ProductCard
                              key={product.id}
                              product={product}
                              imageLoading={categoryIndex === 0 && index < 2 ? 'eager' : 'lazy'}
                              imageFetchPriority="auto"
                              categoryName={category.name}
                              isWishlisted={wishlistIds.includes(product.id)}
                              showWishlist={toggles.f_s_wishlist}
                              showBrand={toggles.f_p_brand}
                              showOldPrice={toggles.f_p_oldprice}
                              onOpen={openProduct}
                              onQuickAdd={(p) => addToCart(p)}
                              onBuyNow={(p) => handleBuyNow(p)}
                              onToggleWishlist={toggleWishlist}
                            />
                          ))}
                        </div>
                        {categoryProducts.length === 0 && (
                          <p className="px-3 pb-4 text-xs sm:text-sm text-[#7B8491]" aria-live="polite">
                            {loadingMoreProducts || loadingStore
                              ? 'এই ক্যাটাগরির পণ্য লোড হচ্ছে…'
                              : 'এই ক্যাটাগরিতে এখনো কোনো পণ্য পাওয়া যাচ্ছে না।'}
                          </p>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-3 lg:gap-4">
                  {visibleProducts.map((product, index) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      imageLoading={index < 2 ? 'eager' : 'lazy'}
                      imageFetchPriority="auto"
                      categoryName={product.category_id ? categoryMap.get(product.category_id)?.name : undefined}
                      isWishlisted={wishlistIds.includes(product.id)}
                      showWishlist={toggles.f_s_wishlist}
                      showBrand={toggles.f_p_brand}
                      showOldPrice={toggles.f_p_oldprice}
                      onOpen={openProduct}
                      onQuickAdd={(p) => addToCart(p)}
                      onBuyNow={(p) => handleBuyNow(p)}
                      onToggleWishlist={toggleWishlist}
                    />
                  ))}
                </div>
              )}
              {(searchQuery.trim() || categoryFilter !== 'all') ? (
                <>
                  {visibleLimit < filteredProducts.length && (
                    <div className="pt-4 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((current) => Math.min(current + 24, filteredProducts.length))}
                        className="mmb-home-all-products-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                      >
                        আরও {Math.min(24, filteredProducts.length - visibleLimit).toLocaleString('bn-BD')} টি পণ্য দেখুন
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {visibleLimit < filteredProducts.length && <div ref={homeProductsSentinelRef} className="h-1" aria-hidden="true" />}
                </>
              ) : filteredProducts.length > 8 && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => navigatePage('catalog')}
                    className="mmb-home-all-products-cta inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all"
                  >
                    আরও {Math.min(filteredProducts.length - 8, filteredProducts.length)} টি পণ্যসহ সব দেখুন
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Section 4: Recently Viewed Shelf + Store Service Promises */}
        <section className="max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-2 pb-4 space-y-6">
          {recentProducts.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#44372F] dark:text-[#FFFEFC]">
                  সম্প্রতি দেখা পণ্য
                </h2>
                <button
                  type="button"
                  onClick={() => setRecentProductIds([])}
                  className="text-xs text-[#817970] dark:text-[#A99B88] hover:text-[#713D45]"
                >
                  ইতিহাস মুছুন
                </button>
              </div>
              <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1">
                {recentProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => openProduct(product)}
                    className="w-36 sm:w-44 shrink-0 rounded-xl border border-[#E6DCCB] dark:border-[#725746] bg-white dark:bg-[#44372F] overflow-hidden text-left hover:border-[#817970] transition-colors"
                  >
                    <div className="relative w-full aspect-[4/5] bg-[#FFFEFC] dark:bg-[#44372F] overflow-hidden">
                      <span className="absolute inset-1 flex items-center justify-center">
                        <SafeImage
                          src={product.image_url}
                          alt={product.title}
                          className="w-full h-full object-contain object-center"
                        />
                      </span>
                    </div>
                    <div className="p-2.5 space-y-0.5 border-t border-[#F8F5EF] dark:border-[#725746]">
                      <p className="text-xs font-semibold text-[#44372F] dark:text-[#FFFEFC] line-clamp-1">
                        {product.title}
                      </p>
                      <p className="text-xs font-bold text-[#44372F] dark:text-[#E6DCCB] tabular-nums">
                        ৳ {formatMoney(product.price)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

        </section>
      </main>}

      {activePage === 'home' && (
        <>
          <div ref={footerSentinelRef} aria-hidden="true" />
          {footerVisible && (
            <Suspense fallback={null}>
              <Footer
                settings={settings}
                onOpenTrack={() => {
                  setOrdersTab('track');
                  setOrdersOpen(true);
                }}
                onOpenAccount={openAccount}
              />
            </Suspense>
          )}
        </>
      )}

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 md:bottom-6 left-5 z-30 w-11 h-11 rounded-full bg-[#44372F] dark:bg-[#817970] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
          aria-label="উপরে যান"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Mobile 5-Tab Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={mobileActiveTab}
        cartCount={totalCartItems}
        wishlistCount={wishlistIds.length}
        onHome={() => { setCategoryFilter('all'); navigatePage('home'); }}
        onCatalog={() => navigatePage('catalog')}
        onCart={() => navigatePage('cart')}
        onWishlist={() => navigatePage('wishlist')}
        onProfile={openAccount}
      />

      {/* Drawers & Modals: load non-critical UI only when opened */}
      <Suspense fallback={null}>
      {activeProduct && <ProductDetailModal
        product={activeProduct}
        categoryName={
          activeProduct?.category_id ? categoryMap.get(activeProduct.category_id)?.name : undefined
        }
        relatedProducts={relatedProducts}
        whatsappNumber={settings.whatsapp || settings.phone || '01617659717'}
        toggles={toggles}
        isWishlisted={activeProduct ? wishlistIds.includes(activeProduct.id) : false}
        userName={userProfile?.name}
        deliveryIn={settings.del_in}
        deliveryOut={settings.del_out}
        onClose={() => {
          const returnPath = productReturnPathRef.current || '/';
          const currentIsProductRoute = window.location.pathname.startsWith('/product/');
          // If this is an in-app product route, let the browser/device Back
          // consume its real history entry. The popstate callback below then
          // restores the still-mounted source page without rewriting its state.
          if (currentIsProductRoute && window.history.state?.mmbProduct) {
            goBack();
            return;
          }
          // A directly opened product URL has no in-app return entry.
          if (currentIsProductRoute) {
            window.history.replaceState({}, '', returnPath);
          }
          const returnUi = productReturnUiRef.current;
          setActivePage(returnUi.activePage);
          setCatalogModalOpen(returnUi.catalogModalOpen);
          setCartOpen(returnUi.cartOpen);
          setWishlistOpen(returnUi.wishlistOpen);
          setAccountOpen(returnUi.accountOpen);
          setRouteLocation(returnPath);
          setActiveProduct(null);
        }}
        onSelectProduct={openProduct}
        onAddToCart={(p, s, c, q) => {
          addToCart(p, s, c, q);
        }}
        onBuyNow={handleBuyNow}
        onToggleWishlist={toggleWishlist}
        onNotify={notify}
      />}

      {catalogModalOpen && <CategoryExplorerModal
        open={catalogModalOpen}
        pageMode={activePage === 'catalog'}
        categories={categories}
        products={products}
        toggles={toggles}
        selectedCategory={categoryFilter}
        wishlistIds={wishlistIds}
        onClose={() => activePage === 'catalog' ? navigatePage('home', true) : dismissBackLayer(() => setCatalogModalOpen(false))}
        onOpenProduct={openProduct}
        onQuickAdd={(p) => addToCart(p)}
        onBuyNow={(p) => handleBuyNow(p)}
        onToggleWishlist={toggleWishlist}
        onApplyToStore={({ categoryId, minPrice: min, maxPrice: max, onlyInStock: stock, sortMode: sort }) => {
          setCategoryFilter(categoryId);
          setMinPrice(min);
          setMaxPrice(max);
          setOnlyInStock(stock);
          setSortMode(sort);
          if (activePage !== 'catalog') navigatePage('catalog');
          else scrollToCatalog();
        }}
      />}

      {cartOpen && <CartDrawer
        open={cartOpen}
        pageMode={activePage === 'cart'}
        initialStep={cartInitialStep}
        lines={cartLines}
        activeCoupons={activeCoupons}
        settings={settings}
        toggles={toggles}
        userId={authUser.userId}
        userProfile={userProfile}
        onClose={() => activePage === 'cart' ? navigatePage('home', true) : dismissBackLayer(() => setCartOpen(false))}
        onUpdateQty={updateCartQty}
        onRemoveLine={removeCartLine}
        onClearCart={() => {
          setCart({});
          notify('শপিং ব্যাগ খালি করা হয়েছে', 'info');
        }}
        onBrowseCatalog={() => navigatePage('catalog')}
        onOrderSuccess={handleOrderSuccess}
        onCheckoutStarted={(lines) => trackStoreEvent('begin_checkout', {
          currency: 'BDT',
          value: lines.reduce((sum, line) => sum + (Number(line.product.price) || 0) * line.qty, 0),
          items: lines.map((line) => ({
            item_id: line.product.id,
            item_name: line.product.title,
            item_brand: line.product.brand || undefined,
            price: Number(line.product.price) || 0,
            quantity: line.qty,
          })),
        })}
        onRequireAuth={() => navigatePage('profile')}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onPrintReceipt={(receipt) => setActiveReceipt(receipt)}
        onNotify={notify}
      />}

      {ordersOpen && <OrdersModal
        open={ordersOpen}
        initialTab={ordersTab}
        userId={authUser.userId}
        guestOrderIds={guestOrderIds}
        guestOrderTokens={guestOrderTokens}
        onClose={() => dismissBackLayer(() => setOrdersOpen(false))}
        onPrintReceipt={(receipt) => setActiveReceipt(receipt)}
        onNotify={notify}
      />}

      {accountOpen && <AccountModal
        open={accountOpen}
        pageMode={activePage === 'profile'}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        hasUnreadChat={hasUnreadChat}
        wishlistCount={wishlistIds.length}
        showWishlist={toggles.f_s_wishlist}
        darkMode={darkMode}
        onToggleDarkMode={() => {}}
        onClose={() => dismissBackLayer(closeAccount)}
        onAuthChanged={refreshProfile}
        onOpenOrders={() => {
          setOrdersTab('orders');
          setOrdersOpen(true);
        }}
        onOpenTrack={() => {
          setOrdersTab('track');
          setOrdersOpen(true);
        }}
        onOpenSupport={() => setSupportOpen(true)}
        onOpenWishlist={() => navigatePage('wishlist')}
        onNotify={notify}
      />}

      {wishlistOpen && <WishlistDrawer
        open={wishlistOpen}
        pageMode={activePage === 'wishlist'}
        products={wishlistProducts}
        onClose={() => activePage === 'wishlist' ? navigatePage('home', true) : dismissBackLayer(() => setWishlistOpen(false))}
        onOpenProduct={openProduct}
        onAddToCart={(p) => addToCart(p)}
        onBuyNow={(p) => handleBuyNow(p)}
        onRemove={toggleWishlist}
        onClearWishlist={() => {
          setWishlistIds([]);
          notify('পছন্দের তালিকা খালি করা হয়েছে', 'info');
        }}
        onBrowseCatalog={() => navigatePage('catalog')}
      />}

      {supportOpen && <SupportChatDrawer
        open={supportOpen}
        userId={authUser.userId}
        email={authUser.email}
        profile={userProfile}
        settings={settings}
        refreshSignal={chatRefreshSignal}
        onClose={() => dismissBackLayer(() => {
          setSupportOpen(false);
          refreshUnreadChat(authUser.userId);
        })}
        onRequireAuth={openAccount}
        onNotify={notify}
      />}
      </Suspense>

      {isVoiceListening && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] w-[92vw] max-w-md rounded-2xl border border-[#817970] bg-[#44372F] text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#713D45] text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#C5A46D]">শুনছি... পণ্যের নাম বলুন</p>
              <p className="text-sm font-medium truncate text-white">
                {voiceInterimText || 'যেমন: ঘড়ি, জুতা, পাঞ্জাবি, ব্যাগ...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={stopVoiceSearch}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold shrink-0"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {toasts.length > 0 && (
        <Suspense fallback={null}>
          <ToastContainer
            toasts={toasts}
            onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
      {activeReceipt && <PrintableReceiptModal
        receipt={activeReceipt}
        settings={settings}
        onClose={() => dismissBackLayer(() => setActiveReceipt(null))}
      />}
      </Suspense>
    </div>
  );
}
