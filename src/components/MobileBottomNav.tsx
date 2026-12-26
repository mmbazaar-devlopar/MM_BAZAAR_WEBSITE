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

function Nav3DIcon({ type }: { type: 'box' | 'clipboard' | 'home' | 'grid' | 'settings' }) {
  const common = { width: 30, height: 30, viewBox: '0 0 64 64', fill: 'none', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': true as const };
  if (type === 'box') return <svg {...common}>
    <path d="M8 20 31 7q2-1 4 0l21 12-23 13L8 20Z" fill="#FFE08A" stroke="#9A570E" strokeWidth="2"/>
    <path d="M8 20 33 32v26L8 45V20Z" fill="#F7B733" stroke="#9A570E" strokeWidth="2"/>
    <path d="m33 32 23-13v26L33 58V32Z" fill="#D8891C" stroke="#8A4B0C" strokeWidth="2"/>
    <path d="m31 8 4-1 21 12-4 3L31 8Z" fill="#FFF0B8"/><path d="M31 8v22" stroke="#FFF0B8" strokeWidth="3"/>
  </svg>;
  if (type === 'clipboard') return <svg {...common}>
    <path d="M20 5h24q5 0 5 5v45q0 5-5 5H20q-5 0-5-5V10q0-5 5-5Z" fill="#073D7A" stroke="#052B58" strokeWidth="3"/>
    <path d="M20 12h25v42H20z" fill="#1686D9"/><path d="M25 4h14q4 0 4 4v6H21V8q0-4 4-4Z" fill="#F5B52E" stroke="#9A570E" strokeWidth="2"/>
    <path d="m23 30 6 6 13-14" stroke="#FFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="M24 46h17" stroke="#D9F0FF" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
  if (type === 'home') return <svg {...common}>
    <path d="m5 29 25-22q2-2 4 0l25 22-5 7-22-19L10 36 5 29Z" fill="#073B78" stroke="#052B58" strokeWidth="2"/>
    <path d="m12 30 20-16 20 16v25q0 4-4 4H16q-4 0-4-4V30Z" fill="#1685D5" stroke="#073B78" strokeWidth="2"/>
    <path d="M27 37h10v22H27z" fill="#F5FBFF"/><path d="M19 33h7v7h-7zM38 33h7v7h-7z" fill="#D9F0FF"/><path d="m7 29 23-21q2-2 4 0l4 3-8-1L9 33Z" fill="#F3B52B"/>
  </svg>;
  if (type === 'grid') return <svg {...common}>
    <rect x="8" y="5" width="23" height="23" rx="5" fill="#FFD65C" stroke="#B66B12" strokeWidth="3"/>
    <rect x="35" y="5" width="22" height="23" rx="5" fill="#55B9FF" stroke="#073D7A" strokeWidth="3"/>
    <rect x="8" y="35" width="23" height="23" rx="5" fill="#2D8ED4" stroke="#073D7A" strokeWidth="3"/>
    <rect x="35" y="35" width="22" height="23" rx="5" fill="#F8BD38" stroke="#9A570E" strokeWidth="3"/>
    <path d="M12 9h14M39 9h14" stroke="#FFF" strokeWidth="3" opacity=".8"/>
  </svg>;
  return <svg {...common}>
    <path d="M27 3h10l3 7q4 1 7 4l8-2 5 9-6 6q1 5 0 9l6 7-5 9-9-2q-3 3-7 4l-2 8H27l-3-8q-4-1-7-4l-8 2-5-9 6-7q-1-4 0-9l-6-6 5-9 9 2q3-3 7-4l2-7Z" fill="#1685D5" stroke="#073C79" strokeWidth="3"/>
    <circle cx="32" cy="32" r="13" fill="#F5B52E"/><circle cx="32" cy="32" r="8" fill="#073C79"/><path d="m17 19 4-2 2 3-4 3" fill="#FFE18A"/>
  </svg>;
}

export function MobileBottomNav({
  activeTab, cartCount, wishlistCount, onHome, onCatalog, onCart, onWishlist, onProfile,
}: MobileBottomNavProps) {
  const items = [
    { id: 'home' as const, label: 'হোম', icon: 'home' as const, onClick: onHome, count: 0 },
    { id: 'catalog' as const, label: 'ক্যাটালগ', icon: 'grid' as const, onClick: onCatalog, count: 0 },
    { id: 'cart' as const, label: 'কার্ট', icon: 'box' as const, onClick: onCart, count: cartCount },
    { id: 'wishlist' as const, label: 'উইশলিস্ট', icon: 'clipboard' as const, onClick: onWishlist, count: wishlistCount },
    { id: 'profile' as const, label: 'অ্যাকাউন্ট', icon: 'settings' as const, onClick: onProfile, count: 0 },
  ];

  return (
    <nav aria-label="মোবাইল নেভিগেশন"
      className="mmb-bottom-nav fixed left-1/2 bottom-[calc(3px+env(safe-area-inset-bottom))] z-50 grid h-[46px] w-[min(310px,calc(100vw-52px))] -translate-x-1/2 grid-cols-5 items-center rounded-[18px] px-1"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => {
        const active = activeTab === item.id;
        return (
          <button key={item.id} type="button" onClick={item.onClick}
            aria-current={active ? "page" : undefined}
            aria-label={`${item.label}${item.count > 0 ? `, ${item.count}টি` : ""}`}
            title={item.label}
            className={`mmb-bottom-nav-item group relative mx-auto flex h-[38px] w-[38px] items-center justify-center rounded-[19px] transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A66B] ${active ? 'is-active' : 'hover:-translate-y-0.5'}`}>
            <span className={`mmb-bottom-nav-icon relative flex h-[34px] w-[34px] items-center justify-center rounded-[13px] transition-all duration-300 ${active ? 'is-active' : ''}`}>
              <Nav3DIcon type={item.icon} />
              {item.count > 0 && <span className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full border-2 border-[#FFFEFC] bg-[#C5A46D] px-1 text-[9px] font-bold leading-none text-white shadow-md dark:border-[#E6DCCB]">{item.count > 99 ? '99+' : item.count}</span>}
            </span>
            {active && <span className="mmb-bottom-nav-dot absolute -bottom-[2px] h-[3px] w-[3px] rounded-full" />}
          </button>
        );
      })}
    </nav>
  );
}
