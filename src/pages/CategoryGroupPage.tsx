import { ArrowLeft, ArrowRight, Grid2x2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import { filterAndSortProducts, slugify } from '../utils/commerce';

interface CategoryGroupPageProps {
  groupSlug: string;
}

export function CategoryGroupPage({ groupSlug }: CategoryGroupPageProps) {
  const { navigate, categoryGroups, categories, products, siteContent } = useStore();

  const normalizedSlug = (groupSlug || '').trim().toLowerCase();
  const group = categoryGroups.find(
    (g) =>
      g.slug.trim().toLowerCase() === normalizedSlug ||
      slugify(g.name) === normalizedSlug ||
      g.id.trim().toLowerCase() === normalizedSlug
  );

  if (!group) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold text-[#241426]">
          Category Group Not Found
        </h1>
        <p className="mt-2 text-sm text-[#5E4B60]">
          This collection may have been renamed or removed. Explore all studio categories below.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-5 text-sm font-semibold text-[#4B394D] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
          >
            <span>Browse All Products</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </main>
    );
  }

  const resolvedGroupSlug = group.slug || slugify(group.name);
  const isFinished = group.id === 'grp-finished' || resolvedGroupSlug === 'finished-products';
  const isRaw = group.id === 'grp-raw' || resolvedGroupSlug === 'raw-materials';

  const groupTitle = isFinished
    ? siteContent.finishedCategoryTitle || group.name
    : isRaw
      ? siteContent.rawCategoryTitle || group.name
      : group.name;

  const groupCover = isFinished
    ? siteContent.finishedCategoryImage || group.image
    : isRaw
      ? siteContent.rawCategoryImage || group.image
      : group.image || siteContent.heroImage;

  const subCategories = categories.filter(
    (c) => c.group.trim().toLowerCase() === group.name.trim().toLowerCase()
  );

  const totalGroupProducts = filterAndSortProducts(products, { group: group.name }).length;
  const shopAllInGroupUrl = `/shop?group=${encodeURIComponent(resolvedGroupSlug)}`;

  const otherGroups = categoryGroups.filter((g) => g.id !== group.id);

  return (
    <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-9 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#6B576D]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="font-medium hover:text-[#6A1B6D] hover:underline"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[#241426]">{groupTitle}</span>
      </nav>

      {/* Group Banner Header */}
      <section className="relative mt-4 overflow-hidden rounded-2xl border border-[#E8D8E3] bg-[#241426]">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center bg-gradient-to-br from-[#4A154B] via-[#5A185D] to-[#6A1B6D] p-6 text-white sm:p-10 lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5CE8E]">
              Collection Categories
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {groupTitle}
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/85">
              {group.description?.trim() ||
                `Explore all sub-categories under ${groupTitle}. Tap any category below to open the shop pre-filtered for that collection.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(shopAllInGroupUrl)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#C59B38] px-5 text-xs font-bold text-[#241426] transition-colors hover:bg-[#d8af4b] sm:text-sm"
              >
                <span>View All {totalGroupProducts} {totalGroupProducts === 1 ? 'Product' : 'Products'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/25 px-4 text-xs font-semibold text-white hover:bg-white/10 sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Home</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[190px] sm:min-h-[240px] lg:col-span-5">
            <ResilientImage
              src={groupCover}
              alt={groupTitle}
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241426]/40 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#4A154B]/40" />
          </div>
        </div>
      </section>

      {/* Sub / General Categories Grid */}
      <section className="mt-8 sm:mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-[#241426] sm:text-3xl">
            Browse Sub-Categories
          </h2>
          <span className="text-xs font-medium text-[#6B576D]">
            {subCategories.length} {subCategories.length === 1 ? 'category' : 'categories'}
          </span>
        </div>

        {subCategories.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-[#ECE0E9] bg-white px-6 py-14 text-center">
            <Grid2x2 className="mx-auto h-9 w-9 text-[#9C829E]" />
            <h3 className="mt-3 font-display text-xl font-bold text-[#241426]">
              No sub-categories added yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5E4B60]">
              You can still explore all available items in {groupTitle} or browse our full shop catalog.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate(shopAllInGroupUrl)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                <span>Open {groupTitle} in Shop</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-5 text-sm font-semibold text-[#4B394D] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
              >
                <span>All Shop Products</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {/* Sub-category Cards */}
            {subCategories.map((cat) => {
              const catImage =
                cat.image ||
                products.find(
                  (p) =>
                    (p.categoryId === cat.id || slugify(p.categoryName) === cat.slug) &&
                    p.images?.[0]
                )?.images[0] ||
                groupCover;
              const catCount = filterAndSortProducts(products, {
                group: group.name,
                categorySlug: cat.slug,
              }).length;
              const targetUrl = `/shop?group=${encodeURIComponent(resolvedGroupSlug)}&category=${encodeURIComponent(cat.slug)}`;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(targetUrl)}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#ECE0E9] bg-white text-left shadow-xs transition-all hover:border-[#6A1B6D] hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F9F3F7]">
                    <ResilientImage
                      src={catImage}
                      alt={cat.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#241426] group-hover:text-[#6A1B6D] sm:text-base">
                        {cat.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6B576D]">
                        {catCount} {catCount === 1 ? 'product' : 'products'}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#6A1B6D]">
                      <span>Shop Category</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}

            {/* View All in Group Card */}
            <button
              type="button"
              onClick={() => navigate(shopAllInGroupUrl)}
              className="group flex h-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8C6D6] bg-[#FCF8FA] p-5 text-center transition-all hover:border-[#6A1B6D] hover:bg-[#F7E4EF]/60"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#6A1B6D] text-white transition-transform group-hover:scale-105">
                <ArrowRight className="h-5 w-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-[#241426] sm:text-base">
                All {groupTitle}
              </span>
              <span className="mt-1 text-xs text-[#6B576D]">
                {totalGroupProducts} {totalGroupProducts === 1 ? 'product' : 'products'}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Explore Other Collections */}
      {otherGroups.length > 0 && (
        <section className="mt-12 border-t border-[#EFE3EB] pt-8">
          <h2 className="font-display text-xl font-bold text-[#241426] sm:text-2xl">
            Explore Other Collections
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {otherGroups.map((og) => {
              const ogSlug = og.slug || slugify(og.name);
              const ogCount = categories.filter(
                (c) => c.group.trim().toLowerCase() === og.name.trim().toLowerCase()
              ).length;
              return (
                <button
                  key={og.id}
                  type="button"
                  onClick={() => navigate(`/group/${encodeURIComponent(ogSlug)}`)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#ECE0E9] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#6A1B6D] hover:bg-[#FCF8FA]"
                >
                  <div>
                    <p className="text-sm font-bold text-[#241426]">{og.name}</p>
                    <p className="text-xs text-[#6B576D]">
                      {ogCount} {ogCount === 1 ? 'sub-category' : 'sub-categories'}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6A1B6D]" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
