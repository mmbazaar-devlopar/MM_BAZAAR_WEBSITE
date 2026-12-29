import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Grid2X2,
  Heart,
  Home,
  Menu,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { Category } from '../types/store';
import { localizeCategoryName } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';
import { pushBackEntry, closeBackEntry } from '../utils/backNavigation';

interface HeaderProps {
  storeName: string;
  tagline: string;
  cartCount: number;
  wishlistCount: number;
  showWishlist: boolean;
  hasUnreadChat: boolean;
  userName?: string | null;
  userEmail?: string | null;
  darkMode: boolean;
  phone: string;
  whatsapp: string;
  categories: Category[];
  onToggleDarkMode: () => void;
  onSelectCategory: (categoryId: string) => void;
  onGoHome: () => void;
  onGoCatalog: () => void;
  onGoCategories: () => void;
  onOpenWishlist: () => void;
  onOpenOrders: () => void;
  onOpenTrackOrders: () => void;
  onOpenSupport: () => void;
  onOpenAccount: () => void;
  onOpenCart: () => void;
}

export function Header({
  storeName,
  tagline,
  cartCount,
  wishlistCount,
  showWishlist,
  hasUnreadChat,
  userName,
  userEmail,
  phone,
  whatsapp,
  categories,
  onSelectCategory,
  onGoHome,
  onGoCatalog,
  onGoCategories,
  onOpenWishlist,
  onOpenOrders,
  onOpenTrackOrders,
  onOpenSupport,
  onOpenAccount,
  onOpenCart,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => {
    closeBackEntry('mobile-menu', () => setMobileMenuOpen(false));
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pushBackEntry('mobile-menu', () => setMobileMenuOpen(false));

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobileMenu();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const navItems = [
    { label: 'সংগ্রহ', action: onGoCatalog },
    { label: 'ক্যাটাগরি', action: onGoCategories },
    { label: 'অর্ডার ট্র্যাক', action: onOpenTrackOrders },
    { label: 'সাপোর্ট', action: onOpenSupport },
    { label: 'অ্যাকাউন্ট', action: onOpenAccount },
  ];

  const handleNavClick = (action: () => void) => {
    closeMobileMenu();
    action();
  };

  const cleanPhone = (phone || '01617659717').replace(/\D/g, '');
  const cleanWa = (whatsapp || cleanPhone).replace(/\D/g, '');
  const waHref = `https://wa.me/${cleanWa.startsWith('88') ? cleanWa : `88${cleanWa}`}`;

  const drawerItems = [
    { label: 'হোম পেজ', icon: Home, action: onGoHome, badge: '' },
    { label: 'সম্পূর্ণ সংগ্রহ', icon: Sparkles, action: onGoCatalog, badge: '' },
    {
      label: 'ক্যাটাগরি সমূহ',
      icon: Grid2X2,
      action: onGoCategories,
      badge: categories.length > 0 ? String(categories.length) : '',
    },
    ...(showWishlist
      ? [
          {
            label: 'পছন্দের তালিকা',
            icon: Heart,
            action: onOpenWishlist,
            badge: wishlistCount > 0 ? String(wishlistCount) : '',
          },
        ]
      : []),
    { label: 'আমার অর্ডারসমূহ', icon: Package, action: onOpenOrders, badge: '' },
    { label: 'অর্ডার ট্র্যাক করুন', icon: Truck, action: onOpenTrackOrders, badge: '' },
    {
      label: 'লাইভ সাপোর্ট চ্যাট',
      icon: MessageSquare,
      action: onOpenSupport,
      badge: hasUnreadChat ? 'নতুন' : '',
    },
  ];

  return (
    <>
      <header className="mmb-marketplace-header sticky top-0 z-40">
        <div className="mmb-header-inner max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left Zone: Brand Wordmark (+ Mobile Menu trigger) */}
          <div className="mmb-header-left flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-haspopup="dialog"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-1.5 rounded-lg text-[#1F1915] hover:bg-[#F3EFE8] transition-colors shrink-0"
              aria-label="মেনু খুলুন"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onGoHome}
              aria-label="MM BAZAAR হোম"
              className="mmb-header-brand inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
            >
              <img
                src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                alt=""
                className="h-8 w-8 object-contain shrink-0"
              />
              <span className="mmb-premium-wordmark text-[1.125rem] sm:text-[1.25rem] font-extrabold tracking-[0.06em] text-[#1F1915] group-hover:text-[#8A6934] transition-colors">
                {storeName || 'MM BAZAAR'}
              </span>
            </button>
          </div>

          {/* Center Zone: Clean Typography Navigation Links */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="mmb-header-nav hidden lg:flex items-center gap-6 xl:gap-8 text-[14px] font-medium text-[#4A3F36]"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="relative py-2 whitespace-nowrap shrink-0 hover:text-[#1F1915] transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:bg-[#8A6934] after:scale-x-0 after:origin-left after:transition-transform after:duration-200 hover:after:scale-x-100"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Zone: Quiet secondary icons + Single Primary Bag Button */}
          <div className="mmb-header-actions flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSupport}
              aria-label={hasUnreadChat ? 'লাইভ চ্যাট খুলুন, নতুন মেসেজ আছে' : 'লাইভ চ্যাট খুলুন'}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#4A3F36] hover:text-[#1F1915] hover:bg-[#F3EFE8] transition-colors shrink-0"
              title="লাইভ চ্যাট"
            >
              <MessageSquare className="w-[19px] h-[19px]" />
              {hasUnreadChat && (
                <span
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#9B2C2C] ring-2 ring-[#FAF8F4]"
                  aria-label="নতুন মেসেজ"
                />
              )}
            </button>

            {showWishlist && (
              <button
                type="button"
                onClick={onOpenWishlist}
                aria-label={`পছন্দের তালিকা${wishlistCount > 0 ? `, ${wishlistCount}টি পণ্য` : ''}`}
                className="hidden sm:inline-flex relative items-center justify-center w-10 h-10 rounded-lg text-[#4A3F36] hover:text-[#1F1915] hover:bg-[#F3EFE8] transition-colors shrink-0"
                title="পছন্দের তালিকা"
              >
                <Heart className="w-[19px] h-[19px]" />
                {wishlistCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#8A6934] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {wishlistCount > 99 ? '99+' : wishlistCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`শপিং ব্যাগ${cartCount > 0 ? `, ${cartCount}টি পণ্য` : ''}`}
              className="inline-flex items-center justify-center gap-2 h-10 px-3.5 sm:px-4 rounded-lg bg-[#2B221D] text-[#FAF8F4] text-sm font-semibold hover:bg-[#3D3129] transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">ব্যাগ</span>
              {cartCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#C5A46D] text-[#1F1915] text-[11px] font-bold inline-flex items-center justify-center leading-none">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="fixed inset-0 w-full h-full bg-[#1F1915]/50 backdrop-blur-xs cursor-default"
            onClick={closeMobileMenu}
            aria-label="মেনু বন্ধ করুন"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="মোবাইল নেভিগেশন মেনু"
            className="mmb-mobile-drawer fixed inset-y-0 left-0 w-[86vw] max-w-sm bg-[#FAF8F4] border-r border-[#E8E0D4] flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E8E0D4] bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/aistudio/ic_mm_logo_b78c54ca.webp"
                  alt={storeName || 'MM BAZAAR'}
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="flex flex-col min-w-0">
                  <span className="text-lg font-extrabold leading-none text-[#1F1915] truncate">
                    {storeName || 'MM BAZAAR'}
                  </span>
                  <span className="text-[11px] font-medium text-[#6F6358] mt-1 truncate">
                    {tagline || 'আপনার বিশ্বস্ত অনলাইন শপ'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={closeMobileMenu}
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[#4A3F36] hover:bg-[#F3EFE8] shrink-0"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              <button
                type="button"
                onClick={() => handleNavClick(onOpenAccount)}
                className="w-full flex items-center justify-between gap-3 rounded-xl border border-[#E8E0D4] bg-white p-3.5 text-left hover:border-[#D4C8B8] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#2B221D] text-[#FAF8F4] flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F1915] truncate">
                      {userName || userEmail || 'অ্যাকাউন্টে প্রবেশ করুন'}
                    </p>
                    <p className="text-xs text-[#6F6358] truncate">
                      {userEmail || 'লগইন ও প্রোফাইলের তথ্য দেখুন'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#6F6358] shrink-0" />
              </button>

              <div className="space-y-1">
                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#6F6358]">
                  দ্রুত মেনু
                </p>
                {drawerItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleNavClick(item.action)}
                      className="w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#1F1915] hover:bg-white transition-colors"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#8A6934] shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="text-xs font-semibold text-[#8A6934] tabular-nums">
                          {item.badge}
                        </span>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[#6F6358]/60" />
                      )}
                    </button>
                  );
                })}
              </div>

              {categories.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6F6358]">
                      জনপ্রিয় ক্যাটাগরি
                    </p>
                    <button
                      type="button"
                      onClick={() => handleNavClick(onGoCategories)}
                      className="text-xs font-medium text-[#8A6934] hover:underline"
                    >
                      সব দেখুন
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.slice(0, 8).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleNavClick(() => onSelectCategory(cat.id))}
                        className="px-3 py-2 min-h-[36px] rounded-lg border border-[#E8E0D4] bg-white text-xs font-medium text-[#1F1915] hover:border-[#8A6934] transition-colors"
                      >
                        {localizeCategoryName(cat.name)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#E8E0D4] space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${cleanPhone}`}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-xl border border-[#E8E0D4] bg-white text-xs font-semibold text-[#1F1915] hover:border-[#8A6934] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#8A6934]" />
                    <span>হটলাইন</span>
                  </a>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-xl border border-[#E8E0D4] bg-white text-xs font-semibold text-[#216E4E] hover:border-[#216E4E] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
                <PWAInstallButton variant="card" />
              </div>
            </div>

            <div className="p-4 border-t border-[#E8E0D4] bg-white">
              <button
                type="button"
                onClick={() => handleNavClick(onOpenCart)}
                className="w-full py-3 px-4 min-h-[46px] rounded-xl bg-[#2B221D] text-[#FAF8F4] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#3D3129] transition-colors tabular-nums"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>আমার ব্যাগ দেখুন ({cartCount})</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
