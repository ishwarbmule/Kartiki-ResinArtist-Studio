import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Instagram,
  MessageCircle,
  PackageCheck,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LiveEditableImage, LiveEditableText } from '../components/LiveEditable';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import type { InstagramPost } from '../types/store';
import { filterAndSortProducts, sanitizeWhatsAppPhone, slugify } from '../utils/commerce';

export function HomePage() {
  const { navigate, products, categoryGroups, siteContent } = useStore();
  const [openFaqId, setOpenFaqId] = useState<string>(siteContent.faqs[0]?.id || '');
  const [activeOfferIdx, setActiveOfferIdx] = useState(0);
  const [activeReel, setActiveReel] = useState<InstagramPost | null>(null);

  const featuredProducts = filterAndSortProducts(products, { sortBy: 'featured' }).slice(0, 6);
  const waDirect = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}`;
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

  return (
    <main>
      {/* 0. Above-Hero Full-Width Stretched Promotional Offer Banner (Admin-Controlled) */}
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

      {/* 1. Editorial Motion Hero (Soft Blush-to-Peach Gradient) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F7E4EF] via-[#FBF1EE] to-[#FDECD9]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-center lg:col-span-6 animate-reveal-up">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6A1B6D]">
                <LiveEditableText
                  field="heroEyebrow"
                  value={siteContent.heroEyebrow}
                  label="Hero Eyebrow"
                />
              </p>

              <h1 className="mt-4 max-w-xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#241426] [text-wrap:balance] sm:text-5xl lg:text-[3.4rem]">
                <LiveEditableText
                  field="heroHeadline"
                  value={siteContent.heroHeadline}
                  label="Hero Headline"
                />
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-[#4D3B4F]">
                <LiveEditableText
                  field="heroSubheadline"
                  value={siteContent.heroSubheadline}
                  multiline
                  label="Hero Subheadline"
                />
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-7 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#561359] whitespace-nowrap"
                >
                  <span>{siteContent.heroCtaText || 'Explore Collection'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href={waDirect}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#6A1B6D]/25 bg-white/85 px-6 text-sm font-semibold text-[#6A1B6D] transition-colors hover:border-[#6A1B6D] hover:bg-white whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4 text-[#1D9E4E]" />
                  <span>Custom Order on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="resin-sheen-layer relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_24px_50px_-20px_rgba(106,27,109,0.28)] lg:h-full lg:min-h-[400px]">
                <LiveEditableImage
                  field="heroImage"
                  src={siteContent.heroImage}
                  alt="Handcrafted resin coasters, floral tray, and botanical jewelry by Kartiki ResinArt Studio"
                  label="Hero Showcase Image"
                  className="animate-ken-burns h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Trust & Craftsmanship Strip */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-[#6A1B6D]/12 pt-7 lg:grid-cols-4">
            <div className="flex items-center gap-3">
              <Sparkles className="h-5 w-5 shrink-0 text-[#6A1B6D]" />
              <div>
                <p className="text-sm font-semibold text-[#241426]">100% Handmade</p>
                <p className="text-xs text-[#5E4B60]">Small-batch Pune studio</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <PackageCheck className="h-5 w-5 shrink-0 text-[#6A1B6D]" />
              <div>
                <p className="text-sm font-semibold text-[#241426]">Break-Proof Packaging</p>
                <p className="text-xs text-[#5E4B60]">Multi-layer rigid boxes</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MessageCircle className="h-5 w-5 shrink-0 text-[#1D9E4E]" />
              <div>
                <p className="text-sm font-semibold text-[#241426]">Direct WhatsApp Support</p>
                <p className="text-xs text-[#5E4B60]">Talk directly with Kartiki</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#C59B38]" />
              <div>
                <p className="text-sm font-semibold text-[#241426]">48-Hour Transit Cover</p>
                <p className="text-xs text-[#5E4B60]">Free damage replacement</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Two Core Category Pillars (Finished Products vs Raw Materials) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
              Two Worlds of Resin Craft
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#241426] sm:text-4xl">
              Shop by Collection
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6A1B6D] hover:underline whitespace-nowrap"
          >
            <span>View Full Catalog</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`mt-8 grid gap-6 ${
            categoryGroups.length >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          {categoryGroups.map((grp) => {
            const grpSlug = grp.slug || slugify(grp.name);
            const isFinished = grp.id === 'grp-finished' || grpSlug === 'finished-products';
            const isRaw = grp.id === 'grp-raw' || grpSlug === 'raw-materials';

            return (
              <a
                key={grp.id}
                href={`/category/${grpSlug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/category/${grpSlug}`);
                }}
                className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#ECE0E9] bg-[#241426]"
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
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241426]/85 via-[#241426]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#E5CE8E]">
                    {grp.subtitle || 'Handcrafted Studio Collection'}
                  </p>
                  <h3 className="mt-1 font-display text-3xl font-bold">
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
                  </h3>
                  <p className="mt-1.5 max-w-md text-sm text-white/85">
                    {isFinished
                      ? siteContent.finishedCategoryDesc || grp.description
                      : isRaw
                        ? siteContent.rawCategoryDesc || grp.description
                        : grp.description}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* 3. Featured Creations Grid (Uniform Equal-Sized Cards) */}
      <section className="border-y border-[#EBDCE6] bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
                Studio Signatures
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold text-[#241426] sm:text-4xl">
                Best-Selling Resin Creations
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6A1B6D] hover:underline whitespace-nowrap"
            >
              <span>Explore All {products.filter((p) => p.status !== 'Hidden').length} Items</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-9 grid items-stretch gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Studio Story, Workshops & Instagram Photos/Reels + FAQ */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid items-stretch gap-10 overflow-hidden rounded-2xl border border-[#E8D8E3] bg-gradient-to-br from-[#4A154B] to-[#6A1B6D] text-white lg:grid-cols-12">
          <div className="flex flex-col justify-center p-8 sm:p-12 lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#E5CE8E]">
              <LiveEditableText
                field="workshopSubtitle"
                value={siteContent.workshopSubtitle}
                label="Workshop Subtitle"
              />
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold [text-wrap:balance] sm:text-4xl">
              <LiveEditableText
                field="workshopTitle"
                value={siteContent.workshopTitle}
                label="Workshop Title"
              />
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/85 sm:text-base">
              <LiveEditableText
                field="workshopDescription"
                value={siteContent.workshopDescription}
                multiline
                label="Workshop Description"
              />
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={waDirect}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1D9E4E] px-5 text-sm font-semibold text-white hover:bg-[#178440]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Inquire for Next Workshop</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 px-5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <span>Read Our Studio Story</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[280px] lg:col-span-6">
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
        <div className="mt-16">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
                Instagram Photos &amp; Studio Reels
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#241426]">
                Follow {siteContent.instagramHandle}
              </h2>
            </div>
            <a
              href={siteContent.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#6A1B6D] hover:underline"
            >
              <Instagram className="h-4 w-4" />
              <span>Open Instagram Profile</span>
            </a>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {siteContent.instagramPosts.map((post) => {
              const isVideo = post.mediaType === 'video' || Boolean(post.videoUrl);
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    if (isVideo && post.videoUrl) {
                      setActiveReel(post);
                    } else {
                      setActiveReel(post);
                    }
                  }}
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
                    <div className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-[#241426]/80 px-2 py-1 text-[11px] font-semibold text-white">
                      <Play className="h-3 w-3 fill-white" />
                      <span>Reel</span>
                    </div>
                  )}

                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#241426]/85 via-[#241426]/20 to-transparent p-3.5 opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <p className="line-clamp-2 text-xs text-white">{post.caption}</p>
                    <p className="mt-1 text-[11px] font-semibold text-[#E5CE8E]">
                      {post.likes} likes
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="mt-16 rounded-2xl border border-[#E8D8E3] bg-white p-6 sm:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
              Frequently Asked Questions
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-[#241426]">
              Care, Custom Orders &amp; WhatsApp Ordering
            </h2>
          </div>

          <div className="mt-7 divide-y divide-[#EFE3EB]">
            {siteContent.faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-base font-semibold text-[#241426]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#6A1B6D] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#5E4B60]">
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
