import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateOrderTotals, slugify } from '../utils/commerce';

export function Navbar() {
  const {
    currentPath,
    navigate,
    siteContent,
    categoryGroups,
    bag,
    setBagOpen,
    searchQuery,
    setSearchQuery,
    adminToken,
    customer,
    liveEditMode,
    setLiveEditMode,
  } = useStore();

  const [announcementIdx, setAnnouncementIdx] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const { itemCount } = calculateOrderTotals(bag);
  const pathOnly = currentPath.split('?')[0];

  const announcements = [
    siteContent.announcementText || 'Handmade Resin Art & Supplies · Pan-India Delivery',
    `Custom Orders on WhatsApp · ${siteContent.displayPhone || '+91 92266 15459'}`,
    'Safe Multi-Layer Packaging · Handcrafted in Pune',
  ].filter(Boolean);

  const currentAnnouncement = announcements[announcementIdx % announcements.length];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/shop');
  };

  // Public storefront navigation strictly excludes Admin links
  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    { label: 'About Us', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ];

  const customerFirstName = customer?.name?.split(' ')[0];
  const customerInitial = customer?.name?.trim()?.charAt(0)?.toUpperCase();

  return (
    <div className="sticky top-0 z-40">
      {/* Top Announcement Strip with Left / Right Arrows */}
      <div className="flex h-8 items-center justify-between bg-[#4A154B] px-2 text-[11px] text-white/95 sm:px-6 sm:text-xs">
        <button
          type="button"
          onClick={() =>
            setAnnouncementIdx((prev) => (prev - 1 + announcements.length) % announcements.length)
          }
          aria-label="Previous announcement"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-white/80 hover:text-white"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <div className="mx-2 truncate text-center font-medium tracking-wide">
          {currentAnnouncement}
        </div>
        <button
          type="button"
          onClick={() => setAnnouncementIdx((prev) => (prev + 1) % announcements.length)}
          aria-label="Next announcement"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-white/80 hover:text-white"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {liveEditMode && adminToken && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#C59B38] px-4 py-1.5 text-xs font-semibold text-[#241426]">
          <span className="truncate">
            Live Website Editor Active — Click any highlighted text or photo to update.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="rounded bg-[#241426] px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Back to Admin
            </button>
            <button
              type="button"
              onClick={() => setLiveEditMode(false)}
              className="rounded border border-[#241426]/30 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#241426]"
            >
              Exit
            </button>
          </div>
        </div>
      )}

      <header className="border-b border-[#EBDCE6] bg-white/95 backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:px-6 md:flex md:justify-between lg:gap-8 lg:px-8">
          {/* Mobile Left Zone: Hamburger Menu + Search */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#241426] transition-colors hover:bg-[#FCF8FA] hover:text-[#6A1B6D]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label="Search resin products"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#241426] transition-colors hover:bg-[#FCF8FA] hover:text-[#6A1B6D]"
            >
              <Search className="h-5 w-5" />
            </button>
          </div>

          {/* Center on Mobile / Left on Desktop: Brand Mark + Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              navigate('/');
            }}
            className="justify-self-center flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#6A1B6D] md:justify-self-auto"
          >
            {siteContent.logoUrl ? (
              <img
                src={siteContent.logoUrl}
                alt={siteContent.brandName}
                className="h-8 w-8 rounded-lg object-cover sm:h-9 sm:w-9"
              />
            ) : (
              <svg
                width="24"
                height="24"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
                className="shrink-0 sm:h-7 sm:w-7"
              >
                <path
                  d="M16 3C16 3 7 13.5 7 20C7 24.97 11.03 29 16 29C20.97 29 25 24.97 25 20C25 13.5 16 3 16 3Z"
                  fill="#6A1B6D"
                />
                <path
                  d="M16 9C16 9 11.5 15 11.5 19.2C11.5 21.7 13.5 23.7 16 23.7C18.5 23.7 20.5 21.7 20.5 19.2C20.5 15 16 9 16 9Z"
                  stroke="#C59B38"
                  strokeWidth="1.6"
                />
              </svg>
            )}
            <span className="flex flex-col leading-none md:flex-row md:items-baseline md:gap-1.5">
              <span className="font-display text-base font-bold tracking-tight text-[#6A1B6D] sm:text-xl lg:text-2xl">
                KARTIKI
              </span>
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#C59B38] md:font-display md:text-xl md:tracking-tight lg:text-2xl">
                RESINART
              </span>
            </span>
          </a>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {navItems.map((item) => {
              const active =
                item.to === '/'
                  ? pathOnly === '/'
                  : pathOnly.startsWith(item.to);
              return (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.to);
                  }}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
                    active
                      ? 'border-[#6A1B6D] text-[#6A1B6D]'
                      : 'border-transparent text-[#4B394D] hover:border-[#C59B38] hover:text-[#6A1B6D]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right Zone: Mobile (Account Circle + Bag Badge) & Desktop (Search, Account, Bag) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search resin products"
              className="hidden md:inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8D8E3] text-[#4B394D] transition-colors hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Mobile Account Circular Badge */}
            <a
              href="/account"
              onClick={(e) => {
                e.preventDefault();
                navigate('/account');
              }}
              aria-label={customer ? `My Account (${customer.name})` : 'Customer Account Sign In'}
              className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#4A154B] text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#6A1B6D]"
            >
              {customerInitial ? customerInitial : <User className="h-4 w-4" />}
            </a>

            {/* Desktop Account Link */}
            <a
              href="/account"
              onClick={(e) => {
                e.preventDefault();
                navigate('/account');
              }}
              aria-label={customer ? `My Account (${customer.name})` : 'Customer Account Sign In'}
              className={`hidden md:inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                pathOnly.startsWith('/account')
                  ? 'border-[#6A1B6D] bg-[#F7E4EF]/70 text-[#6A1B6D]'
                  : 'border-[#E8D8E3] text-[#4B394D] hover:border-[#6A1B6D] hover:text-[#6A1B6D]'
              }`}
            >
              <User className="h-4 w-4 shrink-0" />
              <span className="max-w-[90px] truncate">
                {customerFirstName || 'Account'}
              </span>
            </a>

            {/* Mobile Bag Icon with Corner Count Badge */}
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Open Order Bag (${itemCount} items)`}
              className="md:hidden relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#241426] transition-colors hover:bg-[#FCF8FA] hover:text-[#6A1B6D]"
            >
              <ShoppingBag className="h-5 w-5" />
              <span className="absolute right-0.5 bottom-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#4A154B] px-1 text-[10px] font-bold tabular-nums text-white">
                {itemCount}
              </span>
            </button>

            {/* Desktop Order Bag Button */}
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Open Order Bag (${itemCount} items)`}
              className="hidden md:inline-flex h-10 items-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#561359] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Order Bag</span>
              <span className="tabular-nums text-xs text-[#E5CE8E]">({itemCount})</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#EBDCE6] bg-[#FCF8FA] px-4 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="mx-auto flex max-w-2xl items-center gap-2"
            >
              <label htmlFor="header-search-input" className="sr-only">
                Search products
              </label>
              <input
                id="header-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                autoFocus
                className="h-11 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-4 text-sm text-[#241426] placeholder:text-[#8E7A90] focus:border-[#6A1B6D] focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] whitespace-nowrap"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#EBDCE6] bg-white px-4 py-4 md:hidden">
            <form onSubmit={handleSearchSubmit} className="mb-3 flex items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="h-11 flex-1 rounded-lg border border-[#D8C6D6] px-3 text-sm text-[#241426]"
              />
              <button
                type="submit"
                className="h-11 rounded-lg bg-[#6A1B6D] px-4 text-sm font-semibold text-white"
              >
                Go
              </button>
            </form>
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <a
                  key={item.to}
                  href={item.to}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    navigate(item.to);
                  }}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium text-[#241426] hover:bg-[#F7E4EF]/60 hover:text-[#6A1B6D]"
                >
                  {item.label}
                </a>
              ))}

              {categoryGroups.length > 0 && (
                <div className="my-1 border-y border-[#EFE3EB] py-1.5">
                  <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#7A647C]">
                    Collections
                  </p>
                  {categoryGroups.map((grp) => {
                    const grpSlug = grp.slug || slugify(grp.name);
                    return (
                      <a
                        key={grp.id}
                        href={`/category/${grpSlug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setMobileMenuOpen(false);
                          navigate(`/category/${grpSlug}`);
                        }}
                        className="flex min-h-[42px] items-center rounded-lg px-3 text-sm font-medium text-[#4B394D] hover:bg-[#F7E4EF]/60 hover:text-[#6A1B6D]"
                      >
                        {grp.name}
                      </a>
                    );
                  })}
                </div>
              )}

              <a
                href="/account"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  navigate('/account');
                }}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium text-[#6A1B6D] hover:bg-[#F7E4EF]/60"
              >
                {customer ? `My Account (${customer.name})` : 'Sign In / Create Account'}
              </a>
            </nav>
          </div>
        )}
      </header>
    </div>
  );
}
