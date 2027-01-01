import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Heart,
  Instagram,
  MessageCircle,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LiveEditableImage, LiveEditableText } from '../components/LiveEditable';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import type { InstagramPost } from '../types/store';
import {
  buildCustomOrderInquiryMessage,
  buildWhatsAppUrl,
  filterAndSortProducts,
  sanitizeWhatsAppPhone,
  slugify,
} from '../utils/commerce';

export function HomePage() {
  const { navigate, products, categories, categoryGroups, siteContent } = useStore();
  const [openFaqId, setOpenFaqId] = useState<string>(siteContent.faqs[0]?.id || '');
  const [activeOfferIdx, setActiveOfferIdx] = useState(0);
  const [activeReel, setActiveReel] = useState<InstagramPost | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>('All');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const [productQuery, setProductQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price-asc' | 'price-desc'>('featured');

  const groupTabs = useMemo(() => {
    const unique = new Set<string>(categoryGroups.map((g) => g.name));
    categories.forEach((c) => {
      if (c.group && c.group.trim()) unique.add(c.group.trim());
    });
    return ['All', ...Array.from(unique)];
  }, [categories, categoryGroups]);

  const subCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          selectedGroup === 'All' ||
          c.group.trim().toLowerCase() === selectedGroup.trim().toLowerCase()
      ),
    [categories, selectedGroup]
  );

  const homeProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        query: productQuery,
        group: selectedGroup,
        categorySlug: selectedCategorySlug,
        sortBy,
      }),
    [productQuery, products, selectedCategorySlug, selectedGroup, sortBy]
  );

  const resetHomeFilters = () => {
    setSelectedGroup('All');
    setSelectedCategorySlug('all');
    setProductQuery('');
    setSortBy('featured');
  };

  const waDirect = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}`;
  const waCustomOrderUrl = buildWhatsAppUrl(
    siteContent.whatsappNumber,
    buildCustomOrderInquiryMessage(siteContent.brandName)
  );
  const activeOffers = (siteContent.offerBanners || []).filter(
    (b) => b.active && b.imageUrl.trim().length > 0
  );

  useEffect(() => {
    if (activeOfferIdx >= activeOffers.length) {
      setActiveOfferIdx(0);
    }
  }, [activeOfferIdx, activeOffers.length]);

  useEffect(() => {
    if (activeOffers.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveOfferIdx((prev) => (prev + 1) % activeOffers.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeOffers.length]);

  const currentOffer = activeOffers[activeOfferIdx];
  const visibleProductCount = products.filter((p) => p.status !== 'Hidden').length;

  return (
    <main>
      {/* 1. Full-Width 16:9 Offer Banner (Hero Removed per Storefront Layout) */}
      {currentOffer && (
        <section
          aria-label="Featured studio offer"
          className="relative w-full overflow-hidden border-b border-[#EBDCE6] bg-[#4A154B]"
        >
          <a
            href={currentOffer.linkUrl || '/shop'}
            onClick={(e) => {
              if (!currentOffer.linkUrl?.startsWith('http')) {
                e.preventDefault();
                navigate(currentOffer.linkUrl || '/shop');
              }
            }}
            className="block aspect-video w-full"
          >
            <img
              key={`${currentOffer.id}-${currentOffer.imageUrl}`}
              src={currentOffer.imageUrl}
              alt={currentOffer.title || 'Special studio offer'}
              referrerPolicy="no-referrer"
              className="block h-full w-full object-cover"
            />
          </a>

          {activeOffers.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous offer banner"
                onClick={() =>
                  setActiveOfferIdx((prev) => (prev - 1 + activeOffers.length) % activeOffers.length)
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-[#241426] shadow hover:bg-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next offer banner"
                onClick={() => setActiveOfferIdx((prev) => (prev + 1) % activeOffers.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-[#241426] shadow hover:bg-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5">
                {activeOffers.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`Show offer ${i + 1}`}
                    onClick={() => setActiveOfferIdx(i)}
                    className={`h-2 rounded-full transition-all ${
                      i === activeOfferIdx ? 'w-6 bg-[#C59B38]' : 'w-2 bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* 2. Shop by Collection (2-up Mobile Grid, Visual-First) */}
      <section className="mx-auto max-w-7xl px-3 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="font-display text-2xl font-bold text-[#241426] sm:text-3xl">
            Shop by Category
          </h1>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6A1B6D] hover:underline whitespace-nowrap sm:text-sm"
          >
            <span>All Products</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Category Groups (Clicking Any Group Opens Its Dedicated Sub-Categories Page) */}
        <div
          className={`mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-5 ${
            categoryGroups.length >= 3 ? 'lg:grid-cols-3' : ''
          }`}
        >
          {categoryGroups.map((grp) => {
            const grpSlug = grp.slug || slugify(grp.name);
            const isFinished = grp.id === 'grp-finished' || grpSlug === 'finished-products';
            const isRaw = grp.id === 'grp-raw' || grpSlug === 'raw-materials';
            const subCount = categories.filter(
              (c) => c.group.trim().toLowerCase() === grp.name.trim().toLowerCase()
            ).length;

            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => navigate(`/group/${encodeURIComponent(grpSlug)}`)}
                className="group relative aspect-[4/3] sm:aspect-[16/9] overflow-hidden rounded-xl border-2 border-[#ECE0E9] text-left bg-[#241426] transition-all hover:border-[#6A1B6D]/60 hover:shadow-lg"
              >
                {isFinished ? (
                  <LiveEditableImage
                    field="finishedCategoryImage"
                    src={siteContent.finishedCategoryImage || grp.image}
                    alt={siteContent.finishedCategoryTitle || grp.name}
                    label="Finished Products Cover"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : isRaw ? (
                  <LiveEditableImage
                    field="rawCategoryImage"
                    src={siteContent.rawCategoryImage || grp.image}
                    alt={siteContent.rawCategoryTitle || grp.name}
                    label="Raw Materials Cover"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <ResilientImage
                    src={grp.image || siteContent.heroImage}
                    alt={grp.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241426]/85 via-[#241426]/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-6">
                  <h2 className="font-display text-base font-bold leading-tight sm:text-2xl">
                    {isFinished ? (
                      <LiveEditableText
                        field="finishedCategoryTitle"
                        value={siteContent.finishedCategoryTitle || grp.name}
                        label="Finished Category Title"
                      />
                    ) : isRaw ? (
                      <LiveEditableText
                        field="rawCategoryTitle"
                        value={siteContent.rawCategoryTitle || grp.name}
                        label="Raw Materials Title"
                      />
                    ) : (
                      grp.name
                    )}
                  </h2>
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#F5E0A3] sm:text-xs">
                    <span>
                      {subCount > 0
                        ? `${subCount} ${subCount === 1 ? 'category' : 'categories'} · Explore`
                        : 'Explore collection'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Our Products (All Products with Full Filter Options) */}
      <section className="border-y border-[#EBDCE6] bg-white py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#241426] sm:text-3xl">
                Our Products
              </h2>
              <p className="mt-0.5 text-xs text-[#6B576D] tabular-nums">
                Showing {homeProducts.length} of {visibleProductCount}{' '}
                {visibleProductCount === 1 ? 'product' : 'products'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6A1B6D] hover:underline whitespace-nowrap sm:text-sm"
            >
              <span>Open Full Shop ({visibleProductCount})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {groupTabs.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => {
                    setSelectedGroup(grp);
                    setSelectedCategorySlug('all');
                  }}
                  className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedGroup === grp && selectedCategorySlug === 'all'
                      ? 'bg-[#6A1B6D] text-white'
                      : 'bg-white text-[#4B394D] border border-[#E8D8E3] hover:bg-[#F7E4EF]'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A647C]" />
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search products..."
                  aria-label="Search homepage products"
                  className="h-10 w-full rounded-lg border border-[#D8C6D6] bg-white pl-9 pr-8 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                />
                {productQuery && (
                  <button
                    type="button"
                    onClick={() => setProductQuery('')}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A647C] hover:text-[#241426]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <SlidersHorizontal className="hidden h-4 w-4 shrink-0 text-[#6A1B6D] sm:block" />
                <label htmlFor="home-category-select" className="sr-only">
                  Sub-category
                </label>
                <select
                  id="home-category-select"
                  value={selectedCategorySlug}
                  onChange={(e) => setSelectedCategorySlug(e.target.value)}
                  className="h-10 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none sm:flex-none"
                >
                  <option value="all">All Sub-Categories</option>
                  {subCategories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="home-sort-select" className="sr-only">
                  Sort products
                </label>
                <select
                  id="home-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="h-10 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none sm:flex-none"
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Quick Sub-Category Filter Tabs */}
          {subCategories.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategorySlug('all')}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategorySlug === 'all'
                    ? 'border-[#6A1B6D] bg-[#F7E4EF] text-[#6A1B6D]'
                    : 'border-[#E8D8E3] bg-white text-[#5E4B60] hover:border-[#6A1B6D]/40'
                }`}
              >
                All ({filterAndSortProducts(products, { group: selectedGroup }).length})
              </button>
              {subCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategorySlug(cat.slug)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedCategorySlug === cat.slug
                      ? 'border-[#6A1B6D] bg-[#F7E4EF] text-[#6A1B6D]'
                      : 'border-[#E8D8E3] bg-white text-[#5E4B60] hover:border-[#6A1B6D]/40'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
              {(selectedGroup !== 'All' || selectedCategorySlug !== 'all' || productQuery) && (
                <button
                  type="button"
                  onClick={resetHomeFilters}
                  className="ml-auto text-xs font-semibold text-[#6A1B6D] hover:underline"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          )}

          {homeProducts.length === 0 ? (
            <div className="mt-6 rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-10 text-center">
              <p className="text-sm font-semibold text-[#241426]">
                No products match your current filter.
              </p>
              <p className="mt-1 text-xs text-[#5E4B60]">
                Try a different keyword or reset filters to browse all studio items.
              </p>
              <button
                type="button"
                onClick={resetHomeFilters}
                className="mt-4 rounded-lg bg-[#6A1B6D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#561359]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 items-stretch gap-3 sm:mt-7 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {homeProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Workshops, Instagram Reels & FAQ */}
      <section className="mx-auto max-w-7xl px-3 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid items-stretch gap-6 overflow-hidden rounded-2xl border border-[#E8D8E3] bg-gradient-to-br from-[#4A154B] to-[#6A1B6D] text-white lg:grid-cols-12">
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6">
            <h2 className="font-display text-2xl font-bold [text-wrap:balance] sm:text-3xl">
              <LiveEditableText
                field="workshopTitle"
                value={siteContent.workshopTitle}
                label="Workshop Title"
              />
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/85">
              <LiveEditableText
                field="workshopDescription"
                value={siteContent.workshopDescription}
                multiline
                label="Workshop Description"
              />
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={waDirect}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1D9E4E] px-4 text-sm font-semibold text-white hover:bg-[#178440]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Join Workshop</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/25 px-4 text-sm font-semibold text-white hover:bg-white/10"
              >
                <span>About Studio</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[220px] lg:col-span-6">
            <LiveEditableImage
              field="workshopImage"
              src={siteContent.workshopImage}
              alt="Artist Kartiki pouring epoxy resin in her Pune studio"
              label="Studio Workshop Photo"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Instagram Photos & Video Reels Gallery */}
        <div className="mt-10 sm:mt-12">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              {siteContent.instagramHandle}
            </h2>
            <a
              href={siteContent.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6A1B6D] hover:underline sm:text-sm"
            >
              <Instagram className="h-4 w-4" />
              <span>Follow</span>
            </a>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
            {siteContent.instagramPosts.map((post) => {
              const isVideo = post.mediaType === 'video' || Boolean(post.videoUrl);
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActiveReel(post)}
                  className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-[#ECE0E9] bg-white text-left"
                >
                  {post.videoUrl ? (
                    <video
                      src={post.videoUrl}
                      poster={post.image || undefined}
                      muted
                      loop
                      playsInline
                      autoPlay
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <ResilientImage
                      src={post.image}
                      alt={post.caption}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}

                  {isVideo && (
                    <div className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-[#241426]/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Play className="h-2.5 w-2.5 fill-white" />
                      <span>Reel</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Customized Gifts CTA Section (just above FAQs) */}
        <div className="mt-10 sm:mt-12 rounded-2xl bg-[#F7EAF3] px-5 py-10 text-center sm:px-10 sm:py-12">
          <h2 className="font-display text-2xl font-bold text-[#6A1B6D] sm:text-3xl leading-snug">
            Customized Gifts Made With{' '}
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle">
              <span>Love</span>
              <Heart
                className="h-6 w-6 shrink-0 fill-[#E11D48] text-[#241426] sm:h-7 sm:w-7"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>
          </h2>
          <div className="mx-auto mt-3.5 max-w-4xl space-y-1 text-sm leading-relaxed text-[#433345] sm:text-[15px]">
            <p>Preserve your beautiful memories forever!</p>
            <p>
              We create customized resin products, flower preservation, wedding gifts, photo frames
              and nameplates.
            </p>
            <p>Every product is handmade specially for you.</p>
          </div>
          <div className="mt-6">
            <a
              href={waCustomOrderUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#1D9E4E] px-7 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#178440]"
            >
              <span>Order Customized Product</span>
            </a>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="mt-10 rounded-2xl border border-[#E8D8E3] bg-white p-5 sm:mt-12 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[#241426]">
            FAQs
          </h2>

          <div className="mt-4 divide-y divide-[#EFE3EB]">
            {siteContent.faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="py-3.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-semibold text-[#241426] sm:text-base">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#6A1B6D] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 max-w-3xl text-xs leading-relaxed text-[#5E4B60] sm:text-sm">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Instagram Photo / Reel Video Lightbox Modal */}
      {activeReel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/70 p-4 backdrop-blur-xs"
          onClick={() => setActiveReel(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Studio Instagram Showcase"
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E8D8E3] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE3EB] px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#6A1B6D]">
                {activeReel.mediaType === 'video' ? (
                  <Film className="h-4 w-4" />
                ) : (
                  <Instagram className="h-4 w-4" />
                )}
                <span>{siteContent.instagramHandle}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveReel(null)}
                aria-label="Close Instagram preview"
                className="rounded-lg p-1.5 text-[#5E4B60] hover:bg-[#FCF8FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-[4/3] w-full bg-[#241426]">
              {activeReel.videoUrl ? (
                <video
                  src={activeReel.videoUrl}
                  poster={activeReel.image || undefined}
                  controls
                  autoPlay
                  className="h-full w-full object-contain"
                />
              ) : (
                <ResilientImage
                  src={activeReel.image}
                  alt={activeReel.caption}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="p-5">
              <p className="text-sm leading-relaxed text-[#241426]">{activeReel.caption}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#6B576D]">
                  {activeReel.likes} studio likes
                </span>
                <a
                  href={activeReel.url || siteContent.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white hover:bg-[#561359]"
                >
                  <Instagram className="h-3.5 w-3.5" />
                  <span>View on Instagram</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
