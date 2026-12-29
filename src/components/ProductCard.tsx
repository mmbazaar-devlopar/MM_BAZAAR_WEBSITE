import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import type { Product } from '../types/store';
import {
  formatMoney,
  getAvailableStock,
  getDiscountPercent,
  getOldPrice,
  localizeCategoryName,
} from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  categoryName?: string;
  isWishlisted: boolean;
  showWishlist: boolean;
  showBrand: boolean;
  showOldPrice: boolean;
  imageLoading?: 'eager' | 'lazy';
  imageFetchPriority?: 'high' | 'low' | 'auto';
  onOpen: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onBuyNow: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
}

export function ProductCard({
  product,
  categoryName,
  isWishlisted,
  showWishlist,
  showBrand,
  showOldPrice,
  imageLoading = 'lazy',
  imageFetchPriority = 'auto',
  onOpen,
  onQuickAdd,
  onBuyNow,
  onToggleWishlist,
}: ProductCardProps) {
  const stock = getAvailableStock(product);
  const inStock = stock > 0;
  const oldPrice = getOldPrice(product);
  const discount = showOldPrice ? getDiscountPercent(product) : 0;
  const rating = Number(product.avg_rating ?? 0);

  const metaParts: string[] = [];
  if (showBrand && product.brand?.trim()) metaParts.push(product.brand.trim());
  if (categoryName?.trim()) metaParts.push(localizeCategoryName(categoryName));

  return (
    <article className="mm-product-card mmb-marketplace-card mmb-product-tile group flex flex-col overflow-hidden">
      {/* Uniform 4:5 Studio Image Frame */}
      <div className="mmb-product-media relative w-full aspect-[4/5] overflow-hidden shrink-0">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="absolute inset-0 w-full h-full p-2 sm:p-3 flex items-center justify-center"
          aria-label={`${product.title} বিস্তারিত দেখুন`}
        >
          <SafeImage
            src={product.image_url}
            alt={product.title}
            loading={imageLoading}
            fetchPriority={imageFetchPriority}
            imageWidth={320}
            className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {showWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product);
            }}
            aria-label={
              isWishlisted
                ? `${product.title}, পছন্দের তালিকা থেকে সরান`
                : `${product.title}, পছন্দের তালিকায় যোগ করুন`
            }
            aria-pressed={isWishlisted}
            className={`absolute top-1.5 right-1.5 w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
              isWishlisted
                ? 'bg-[#9B2C2C] text-white shadow-sm'
                : 'bg-white/90 text-[#4A3F36] hover:bg-white hover:text-[#1F1915] shadow-xs'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        )}

        {discount > 0 && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#2B221D] text-[#FAF8F4] text-[11px] font-semibold tabular-nums tracking-tight">
            -{discount}%
          </span>
        )}

        {!inStock && (
          <div className="absolute inset-x-0 bottom-0 bg-[#1F1915]/75 py-1.5 px-2 text-center text-xs font-medium text-[#FAF8F4]">
            স্টক নেই
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="mmb-product-details flex-1 px-2.5 py-2.5 sm:px-3.5 sm:py-3 flex flex-col gap-1.5 border-t border-[#E8E0D4]/70">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#6F6358]">
          <span className="truncate">
            {metaParts.length > 0 ? metaParts.join(' · ') : 'MM BAZAAR'}
          </span>
          {rating > 0 ? (
            <span className="inline-flex items-center gap-0.5 shrink-0 tabular-nums font-semibold text-[#1F1915]">
              <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" />
              {rating.toFixed(1)}
            </span>
          ) : inStock && stock <= 5 ? (
            <span className="shrink-0 tabular-nums font-medium text-[#8A6934]">
              মাত্র {stock}টি
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onOpen(product)}
          className="text-left w-full min-h-[2.6em] flex items-start"
        >
          <h3 className="mmb-product-title text-[13px] sm:text-sm font-semibold leading-snug text-[#1F1915] line-clamp-2 group-hover:text-[#8A6934] transition-colors">
            {product.title}
          </h3>
        </button>

        <div className="mmb-product-price flex items-baseline gap-2 tabular-nums pt-0.5">
          <span className="text-[15px] sm:text-base font-bold text-[#1F1915]">
            ৳ {formatMoney(product.price)}
          </span>
          {discount > 0 && (
            <span className="text-xs text-[#6F6358] line-through">
              ৳ {formatMoney(oldPrice)}
            </span>
          )}
        </div>

        <div className="mmb-product-actions grid grid-cols-2 gap-1.5 pt-1 mt-auto">
          <button
            type="button"
            disabled={!inStock}
            onClick={() => onQuickAdd(product)}
            aria-label={inStock ? `${product.title}, কার্টে রাখুন` : `${product.title}, স্টক নেই`}
            className="inline-flex items-center justify-center gap-1 px-2 min-h-[40px] rounded-lg border border-[#D4C8B8] bg-[#FAF8F4] text-[#1F1915] text-xs font-medium hover:bg-[#F3EFE8] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">{inStock ? 'কার্ট' : 'নেই'}</span>
            <span className="hidden sm:inline">{inStock ? 'কার্ট' : 'নেই'}</span>
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={() => onBuyNow(product)}
            aria-label={inStock ? `${product.title}, এখনই কিনুন` : `${product.title}, স্টক নেই`}
            className="inline-flex items-center justify-center gap-1 px-2 min-h-[40px] rounded-lg bg-[#2B221D] text-[#FAF8F4] text-xs font-medium hover:bg-[#3D3129] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>কিনুন</span>
          </button>
        </div>
      </div>
    </article>
  );
}
