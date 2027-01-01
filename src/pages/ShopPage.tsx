import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { filterAndSortProducts, slugify } from '../utils/commerce';

interface ShopPageProps {
  initialGroupSlug?: string;
  initialCategorySlug?: string;
  initialQuery?: string;
}

export function ShopPage({
  initialGroupSlug,
  initialCategorySlug = 'all',
  initialQuery = '',
}: ShopPageProps) {
  const { products, categories, categoryGroups, navigate, searchQuery, setSearchQuery } = useStore();

  const [selectedGroup, setSelectedGroup] = useState<string>('All');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>(initialCategorySlug);
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price-asc' | 'price-desc'>('featured');
  const [localQuery, setLocalQuery] = useState<string>(initialQuery || searchQuery);
  const [visibleLimit, setVisibleLimit] = useState<number>(20);

  // Dynamically derive groups from managed categoryGroups + active categories
  const groupTabs = useMemo(() => {
    const unique = new Set<string>(categoryGroups.map((g) => g.name));
    categories.forEach((c) => {
      if (c.group && c.group.trim()) unique.add(c.group.trim());
    });
    return ['All', ...Array.from(unique)];
  }, [categories, categoryGroups]);

  const matchedGroupFromParam = useMemo(() => {
    const target = (initialGroupSlug || '').trim().toLowerCase();
    if (!target || target === 'all') return undefined;
    return categoryGroups.find(
      (g) =>
        g.slug.trim().toLowerCase() === target ||
        slugify(g.name) === target ||
        g.name.trim().toLowerCase() === target
    );
  }, [categoryGroups, initialGroupSlug]);

  const matchedGroupFromSlug = useMemo(() => {
    if (!initialCategorySlug || initialCategorySlug === 'all') return undefined;
    return categoryGroups.find(
      (g) => g.slug === initialCategorySlug || slugify(g.name) === initialCategorySlug
    );
  }, [categoryGroups, initialCategorySlug]);

  const matchedCategoryFromSlug = useMemo(() => {
    if (!initialCategorySlug || initialCategorySlug === 'all') return undefined;
    return categories.find((c) => c.slug === initialCategorySlug);
  }, [categories, initialCategorySlug]);

  useEffect(() => {
    setSelectedCategorySlug(initialCategorySlug);
    if (matchedGroupFromParam) {
      setSelectedGroup(matchedGroupFromParam.name);
    } else if (matchedGroupFromSlug) {
      setSelectedGroup(matchedGroupFromSlug.name);
    } else if (matchedCategoryFromSlug?.group) {
      setSelectedGroup(matchedCategoryFromSlug.group);
    } else if (initialCategorySlug === 'all') {
      setSelectedGroup('All');
    }
  }, [initialCategorySlug, matchedCategoryFromSlug, matchedGroupFromParam, matchedGroupFromSlug]);

  useEffect(() => {
    if (initialQuery) {
      setLocalQuery(initialQuery);
      setSearchQuery(initialQuery);
    }
  }, [initialQuery, setSearchQuery]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategorySlug);
  const subCategories = categories.filter(
    (c) => selectedGroup === 'All' || c.group === selectedGroup
  );

  const filtered = filterAndSortProducts(products, {
    query: localQuery,
    group: selectedGroup,
    categorySlug:
      matchedGroupFromSlug && selectedCategorySlug === initialCategorySlug
        ? 'all'
        : selectedCategorySlug,
    sortBy,
  });

  const shownProducts = filtered.slice(0, visibleLimit);

  const pageTitle = activeCategoryObj
    ? activeCategoryObj.name
    : selectedGroup !== 'All'
      ? selectedGroup
      : localQuery.trim()
        ? `Search: "${localQuery.trim()}"`
        : 'All Products';

  const resetFilters = () => {
    setSelectedGroup('All');
    setSelectedCategorySlug('all');
    setLocalQuery('');
    setSearchQuery('');
    setSortBy('featured');
    navigate('/shop');
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl font-bold text-[#241426] sm:text-3xl">
          {pageTitle}
        </h1>
        <span className="text-xs font-medium text-[#6B576D] tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#ECE0E9] bg-white p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {groupTabs.map((grp) => (
            <button
              key={grp}
              type="button"
              onClick={() => {
                setSelectedGroup(grp);
                setSelectedCategorySlug('all');
              }}
              className={`min-h-[40px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedGroup === grp && selectedCategorySlug === 'all'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'bg-[#FCF8FA] text-[#4B394D] hover:bg-[#F7E4EF]'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A647C]" />
            <input
              type="search"
              value={localQuery}
              onChange={(e) => {
                setLocalQuery(e.target.value);
                setSearchQuery(e.target.value);
              }}
              placeholder="Filter by keyword..."
              aria-label="Filter products by keyword"
              className="h-10 w-full rounded-lg border border-[#D8C6D6] pl-9 pr-8 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => {
                  setLocalQuery('');
                  setSearchQuery('');
                }}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A647C] hover:text-[#241426]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <SlidersHorizontal className="hidden h-4 w-4 shrink-0 text-[#6A1B6D] sm:block" />
            <label htmlFor="category-select" className="sr-only">
              Sub-category
            </label>
            <select
              id="category-select"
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

            <label htmlFor="sort-select" className="sr-only">
              Sort products
            </label>
            <select
              id="sort-select"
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

      {/* Quick Sub-Category Tabs */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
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
      </div>

      {/* Results Count */}
      <div className="mt-6 flex items-center justify-between text-xs text-[#5E4B60]">
        <span className="tabular-nums">
          Showing {shownProducts.length} of {filtered.length} products
        </span>
        {(selectedGroup !== 'All' || selectedCategorySlug !== 'all' || localQuery) && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-[#6A1B6D] hover:underline"
          >
            Reset All Filters
          </button>
        )}
      </div>

      {/* Product Grid (Uniform Equal-Sized Cards) */}
      {shownProducts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#ECE0E9] bg-white px-6 py-16 text-center">
          <h2 className="font-display text-2xl font-bold text-[#241426]">
            No products found
          </h2>
          <p className="mt-2 text-sm text-[#5E4B60]">
            Try a different search keyword or reset your category filters to browse the full studio collection.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-lg bg-[#6A1B6D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#561359]"
          >
            Browse All Products
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 items-stretch gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {shownProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          {filtered.length > shownProducts.length && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 12)}
                className="min-h-[44px] rounded-lg border border-[#6A1B6D] bg-white px-6 text-sm font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]"
              >
                Load More Products
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
