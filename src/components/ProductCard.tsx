import { Bell, Eye, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { formatINR, getProductPriceRange } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToBag, setNotifyTargetProduct } = useStore();
  const isSoldOut = !product.inStock || product.status === 'Out of Stock';
  const primaryImage = product.images[0] || '';
  const secondaryImage = product.images[1] || primaryImage;
  const priceRange = getProductPriceRange(product);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#ECE0E9] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(106,27,109,0.22)]">
      <a
        href={`/product/${product.slug}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/product/${product.slug}`);
        }}
        className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-[#F9F3F7]"
      >
        <ResilientImage
          src={primaryImage}
          alt={product.name}
          className="h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-0"
        />
        <ResilientImage
          src={secondaryImage}
          alt={`${product.name} alternate view`}
          className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100"
        />
        {isSoldOut && (
          <div className="absolute right-2 top-2 rounded-md bg-[#241426]/85 px-2 py-0.5 text-[10px] font-semibold text-white">
            Sold Out
          </div>
        )}
      </a>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[11px] font-medium text-[#7A647C]">
          {product.categoryName}
          {priceRange.hasVariants && (
            <span className="ml-1.5 font-semibold text-[#6A1B6D]">
              · {product.variants!.length} Options
            </span>
          )}
        </p>

        <h3 className="mt-1 min-h-[2.5rem] line-clamp-2 font-display text-sm font-semibold leading-snug text-[#241426] sm:min-h-[2.85rem] sm:text-base">
          <a
            href={`/product/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/product/${product.slug}`);
            }}
            className="hover:text-[#6A1B6D]"
          >
            {product.name}
          </a>
        </h3>

        <div className="mt-auto pt-2.5 sm:pt-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
            <span className="text-base font-bold text-[#6A1B6D] sm:text-lg">
              {priceRange.hasVariants ? priceRange.label : formatINR(product.price)}
            </span>
            {!priceRange.hasVariants &&
              product.compareAtPrice &&
              product.compareAtPrice > product.price && (
                <span className="text-xs text-[#8F7C91] line-through">
                  {formatINR(product.compareAtPrice)}
                </span>
              )}
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 sm:mt-3 sm:gap-2">
            <button
              type="button"
              onClick={() => navigate(`/product/${product.slug}`)}
              aria-label={`View ${product.name}`}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#D8C6D6] bg-white px-2 text-xs font-semibold text-[#241426] transition-colors hover:border-[#6A1B6D] hover:text-[#6A1B6D] whitespace-nowrap sm:min-h-[40px] sm:px-3 sm:text-sm"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>View</span>
            </button>

            {isSoldOut ? (
              <button
                type="button"
                onClick={() => setNotifyTargetProduct(product)}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#C59B38] bg-[#FCF8FA] px-2.5 text-xs font-semibold text-[#6A1B6D] transition-colors hover:bg-[#F7E4EF] whitespace-nowrap sm:min-h-[40px] sm:px-3 sm:text-sm"
              >
                <Bell className="h-3.5 w-3.5 shrink-0" />
                <span>Notify</span>
              </button>
            ) : priceRange.hasVariants ? (
              <button
                type="button"
                onClick={() => navigate(`/product/${product.slug}`)}
                aria-label={`Select options for ${product.name}`}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#6A1B6D] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#561359] whitespace-nowrap sm:min-h-[40px] sm:px-3 sm:text-sm"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>Select</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => addToBag(product, 1)}
                aria-label={`Add ${product.name} to Order Bag`}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#6A1B6D] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#561359] whitespace-nowrap sm:min-h-[40px] sm:px-3 sm:text-sm"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
