import { Bell, Eye, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { formatINR } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToBag, setNotifyTargetProduct } = useStore();
  const isSoldOut = !product.inStock || product.status === 'Out of Stock';
  const primaryImage = product.images[0] || '';
  const secondaryImage = product.images[1] || primaryImage;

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
          <div className="absolute right-3 top-3 rounded-md bg-[#241426]/85 px-2.5 py-1 text-[11px] font-semibold text-white">
            Sold Out
          </div>
        )}
      </a>

      <div className="flex flex-1 flex-col p-5">
        <p className="truncate text-xs font-medium text-[#7A647C]">
          <span>{product.group}</span>
          <span aria-hidden="true" className="mx-1.5">{' · '}</span>
          <span>{product.categoryName}</span>
        </p>

        <h3 className="mt-1.5 min-h-[3.25rem] line-clamp-2 font-display text-xl font-semibold leading-snug text-[#241426]">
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

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2.5 tabular-nums">
            <span className="text-lg font-bold text-[#6A1B6D]">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-sm text-[#8F7C91] line-through">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/product/${product.slug}`)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm font-semibold text-[#241426] transition-colors hover:border-[#6A1B6D] hover:text-[#6A1B6D] whitespace-nowrap"
            >
              <Eye className="h-4 w-4 shrink-0" />
              <span>View Details</span>
            </button>

            {isSoldOut ? (
              <button
                type="button"
                onClick={() => setNotifyTargetProduct(product)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#C59B38] bg-[#FCF8FA] px-3.5 text-sm font-semibold text-[#6A1B6D] transition-colors hover:bg-[#F7E4EF] whitespace-nowrap"
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span>Notify Me</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => addToBag(product, 1)}
                aria-label={`Add ${product.name} to Order Bag`}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#6A1B6D] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#561359] whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
