import { Heart, Home, LayoutGrid, ShoppingBag, User } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'home' | 'catalog' | 'cart' | 'wishlist' | 'profile';
  cartCount: number;
  wishlistCount: number;
  onHome: () => void;
  onCatalog: () => void;
  onCart: () => void;
  onWishlist: () => void;
  onProfile: () => void;
}

export function MobileBottomNav({
  activeTab,
  cartCount,
  wishlistCount,
  onHome,
  onCatalog,
  onCart,
  onWishlist,
  onProfile,
}: MobileBottomNavProps) {
  const items = [
    { id: 'home' as const, label: 'হোম', Icon: Home, onClick: onHome, count: 0 },
    { id: 'catalog' as const, label: 'ক্যাটালগ', Icon: LayoutGrid, onClick: onCatalog, count: 0 },
    { id: 'cart' as const, label: 'কার্ট', Icon: ShoppingBag, onClick: onCart, count: cartCount },
    { id: 'wishlist' as const, label: 'পছন্দ', Icon: Heart, onClick: onWishlist, count: wishlistCount },
    { id: 'profile' as const, label: 'অ্যাকাউন্ট', Icon: User, onClick: onProfile, count: 0 },
  ];

  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="mmb-bottom-nav fixed inset-x-0 bottom-0 z-40 md:hidden grid grid-cols-5 items-stretch h-[58px] px-1"
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        const Icon = item.Icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            aria-current={active ? 'page' : undefined}
            aria-label={`${item.label}${item.count > 0 ? `, ${item.count}টি` : ''}`}
            className={`mmb-bottom-nav-item relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
              active ? 'text-[#2B221D]' : 'text-[#6F6358] hover:text-[#2B221D]'
            }`}
          >
            {active && (
              <span className="mmb-bottom-nav-dot absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-b-full bg-[#8A6934]" />
            )}
            <span className="relative flex items-center justify-center">
              <Icon className={`w-[20px] h-[20px] ${active ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} />
              {item.count > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex min-w-[16px] h-[16px] items-center justify-center rounded-full bg-[#2B221D] px-1 text-[10px] font-bold leading-none text-white tabular-nums">
                  {item.count > 99 ? '99+' : item.count}
                </span>
              )}
            </span>
            <span className={`text-[11px] leading-none whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
