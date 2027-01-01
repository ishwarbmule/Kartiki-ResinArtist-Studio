import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { formatINR, slugify } from '../utils/commerce';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const {
    products,
    navigate,
    addToBag,
    startWhatsAppCheckout,
    setNotifyTargetProduct,
    showToast,
  } = useStore();

  const product = products.find((p) => p.slug === slug && p.status !== 'Hidden') || products[0];
  const variants = product?.variants || [];

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id || '');
  const [quantity, setQuantity] = useState(1);
  const [customNote, setCustomNote] = useState('');
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [careOpen, setCareOpen] = useState(false);
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    setActiveImgIdx(0);
    setQuantity(1);
    setCustomNote('');
    const nextProd = products.find((p) => p.slug === slug && p.status !== 'Hidden') || products[0];
    setSelectedVariantId(nextProd?.variants?.[0]?.id || '');
  }, [slug, products]);

  if (!product) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#241426]">Product Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-5 rounded-lg bg-[#6A1B6D] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Shop
        </button>
      </main>
    );
  }

  const gallery = product.images.length > 0 ? product.images : [''];
  const activeImage = gallery[activeImgIdx] || gallery[0];
  const activeVariant =
    variants.length > 0
      ? variants.find((v) => v.id === selectedVariantId) || variants[0]
      : undefined;
  const effectivePrice = activeVariant ? activeVariant.price : product.price;
  const effectiveCompareAt = activeVariant
    ? activeVariant.compareAtPrice
    : product.compareAtPrice;
  const effectiveDimensions = activeVariant?.dimensions || product.specs.dimensions;
  const effectiveWeight = activeVariant?.weight || product.specs.weight;
  const isSoldOut =
    !product.inStock ||
    product.status === 'Out of Stock' ||
    (activeVariant !== undefined && activeVariant.inStock === false);

  const related = products
    .filter((p) => p.id !== product.id && p.status !== 'Hidden' && p.group === product.group)
    .slice(0, 3);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  const handleDirectWhatsApp = async () => {
    setOrdering(true);
    try {
      await startWhatsAppCheckout(
        [
          {
            productId: product.id,
            name: product.name,
            variantId: activeVariant?.id,
            variantLabel: activeVariant?.label,
            price: effectivePrice,
            quantity,
            image: product.images[0] || undefined,
            customNote: customNote.trim() || undefined,
          },
        ],
        customNote.trim() || undefined
      );
    } finally {
      setOrdering(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Product link copied to share');
    } catch {
      showToast('Copy the page URL from your browser bar');
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#6B576D]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:text-[#6A1B6D]"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <a
          href={`/category/${slugify(product.group)}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/category/${slugify(product.group)}`);
          }}
          className="hover:text-[#6A1B6D]"
        >
          {product.group}
        </a>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-[#241426]">{product.name}</span>
      </nav>

      {/* Main Split Gallery + Purchase Module */}
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left: Multi-Image Gallery (main image reduced by 20% for balanced viewing) */}
        <div className="lg:col-span-6">
          <div className="mx-auto w-[80%] lg:sticky lg:top-24">
            <div
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setZoomOrigin(null)}
              className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#ECE0E9] bg-white cursor-zoom-in shadow-sm"
            >
              <ResilientImage
                src={activeImage}
                alt={`${product.name} view ${activeImgIdx + 1}`}
                className="h-full w-full object-cover transition-transform duration-200"
              />
              {zoomOrigin && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 hidden bg-no-repeat lg:block"
                  style={{
                    backgroundImage: `url(${activeImage})`,
                    backgroundPosition: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    backgroundSize: '180%',
                  }}
                />
              )}
              <div className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-1.5 rounded-md bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#4B394D] shadow-sm lg:inline-flex">
                <ZoomIn className="h-3.5 w-3.5 text-[#6A1B6D]" />
                <span>Hover to inspect finish</span>
              </div>
            </div>

            {/* 3-5 Thumbnails */}
            <div className="mt-3.5 grid grid-cols-5 gap-2.5">
              {gallery.slice(0, 5).map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`aspect-[4/3] overflow-hidden rounded-xl border-2 bg-white transition-all ${
                    activeImgIdx === idx
                      ? 'border-[#6A1B6D] shadow-sm'
                      : 'border-[#ECE0E9] opacity-75 hover:opacity-100'
                  }`}
                >
                  <ResilientImage
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase & Specification Module */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#ECE0E9] bg-white p-5 sm:p-7">
            <p className="text-xs font-medium text-[#7A647C]">
              <span>{product.categoryName}</span>
              <span aria-hidden="true" className="mx-1.5">{' · '}</span>
              <span className={isSoldOut ? 'text-red-700 font-semibold' : 'text-[#1D9E4E] font-semibold'}>
                {isSoldOut ? 'Out of Stock' : 'In Stock'}
              </span>
            </p>

            <h1 className="mt-1.5 font-display text-2xl font-bold leading-tight text-[#241426] sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-bold text-[#6A1B6D] sm:text-3xl">
                {formatINR(effectivePrice)}
              </span>
              {effectiveCompareAt && effectiveCompareAt > effectivePrice && (
                <>
                  <span className="text-base text-[#8F7C91] line-through">
                    {formatINR(effectiveCompareAt)}
                  </span>
                  <span className="text-xs font-semibold text-[#1D9E4E]">
                    Save {formatINR(effectiveCompareAt - effectivePrice)}
                  </span>
                </>
              )}
            </div>

            {variants.length > 0 && (
              <div className="mt-5 rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6A1B6D]">
                    Select {activeVariant?.optionType || 'Size / Weight'}
                  </p>
                  <span className="text-xs font-medium text-[#5E4B60]">
                    {activeVariant?.label}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {variants.map((variant) => {
                    const isSelected = activeVariant?.id === variant.id;
                    const vOut = variant.inStock === false;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-all ${
                          isSelected
                            ? 'border-[#6A1B6D] bg-[#6A1B6D] text-white shadow-xs'
                            : vOut
                              ? 'border-[#E8D8E3] bg-white text-[#9D8B9F]'
                              : 'border-[#D8C6D6] bg-white text-[#241426] hover:border-[#6A1B6D]'
                        }`}
                      >
                        <span className="text-xs font-bold leading-snug">{variant.label}</span>
                        <span
                          className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                            isSelected ? 'text-[#F5E0A3]' : 'text-[#6A1B6D]'
                          }`}
                        >
                          {vOut ? 'Out of stock' : formatINR(variant.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {product.description && (
              <p className="mt-4 text-sm leading-relaxed text-[#4D3B4F]">
                {product.description}
              </p>
            )}

            {product.highlights.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t border-[#EFE3EB] pt-4">
                {product.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-[#241426]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C59B38]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {product.customizable && (
              <div className="mt-4">
                <label
                  htmlFor="pdp-custom-note"
                  className="block text-xs font-semibold text-[#241426]"
                >
                  Custom Note (Names / Colors)
                </label>
                <input
                  id="pdp-custom-note"
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional custom details..."
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
            )}

            {/* Quantity + Primary WhatsApp Order Button */}
            <div className="mt-5 space-y-3 border-t border-[#EFE3EB] pt-5">
              {!isSoldOut ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#241426]">Quantity</span>
                    <div className="inline-flex items-center rounded-lg border border-[#D8C6D6] bg-[#FCF8FA]">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="inline-flex h-10 w-10 items-center justify-center text-[#241426] hover:text-[#6A1B6D]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold tabular-nums text-[#241426]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                        aria-label="Increase quantity"
                        className="inline-flex h-10 w-10 items-center justify-center text-[#241426] hover:text-[#6A1B6D]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={ordering}
                    onClick={handleDirectWhatsApp}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#1D9E4E] px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#178440] disabled:opacity-60"
                  >
                    <MessageCircle className="h-5 w-5" />
                    <span>
                      {ordering
                        ? 'Opening WhatsApp...'
                        : `Order on WhatsApp · ${formatINR(effectivePrice * quantity)}`}
                    </span>
                  </button>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => addToBag(product, quantity, customNote, activeVariant)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#6A1B6D] bg-white px-4 text-sm font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]/60"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>Add to Bag</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShare}
                      aria-label="Share product link"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#D8C6D6] bg-white px-4 text-sm font-medium text-[#4B394D] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Share</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setNotifyTargetProduct(product)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
                  >
                    <Bell className="h-4 w-4" />
                    <span>Notify When Back in Stock</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#D8C6D6] text-sm font-medium text-[#4B394D]"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Share</span>
                  </button>
                </div>
              )}
            </div>

            {/* Specifications Table */}
            <div className="mt-6 border-t border-[#EFE3EB] pt-6">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-[#6A1B6D]">
                Specifications
              </h2>
              <dl className="mt-3 divide-y divide-[#F2E9EF] text-sm">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B576D]">Dimensions</dt>
                  <dd className="text-right font-medium text-[#241426]">{effectiveDimensions}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B576D]">Weight</dt>
                  <dd className="text-right font-medium text-[#241426]">{effectiveWeight}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B576D]">Material</dt>
                  <dd className="text-right font-medium text-[#241426]">{product.specs.material}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B576D]">Color Palette</dt>
                  <dd className="text-right font-medium text-[#241426]">{product.specs.color}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#6B576D]">Finish</dt>
                  <dd className="text-right font-medium text-[#241426]">{product.specs.finish}</dd>
                </div>
              </dl>
            </div>

            {/* Collapsible Care Instructions */}
            <div className="mt-4 border-t border-[#EFE3EB] pt-4">
              <button
                type="button"
                aria-expanded={careOpen}
                onClick={() => setCareOpen((prev) => !prev)}
                className="flex w-full items-center justify-between text-left text-sm font-semibold text-[#241426]"
              >
                <span>How to Care for Your Resin Art</span>
                <ChevronDown
                  className={`h-4 w-4 text-[#6A1B6D] transition-transform ${
                    careOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {careOpen && (
                <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#5E4B60]">
                  <li>• Dust gently using a soft, dry or slightly damp microfiber cloth.</li>
                  <li>• Avoid abrasive scrubbers, acetone, or alcohol-based glass cleaners.</li>
                  <li>• Keep away from open flames, hot oven pans, and harsh direct afternoon sunlight.</li>
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-12 border-t border-[#EBDCE6] pt-10">
          <h2 className="font-display text-2xl font-bold text-[#241426] sm:text-3xl">
            You May Also Like
          </h2>
          <div className="mt-5 grid grid-cols-2 items-stretch gap-3 sm:gap-5 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
