/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { WhatsAppOrderModal } from './components/WhatsAppOrderModal';
import { NotifyStockModal } from './components/NotifyStockModal';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { HomePage } from './pages/HomePage';
import { CategoryGroupPage } from './pages/CategoryGroupPage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';
import { AdminPage } from './pages/AdminPage';

function AppRouter() {
  const { currentPath, toast, products, categoryGroups, siteContent } = useStore();
  const [pathname, search] = currentPath.split('?');
  const params = new URLSearchParams(search || '');
  const isAdminRoute = pathname === '/k-admin' || pathname.startsWith('/k-admin/');

  useEffect(() => {
    const brand = siteContent.brandName || 'Kartiki ResinArt Studio';
    if (pathname === '/' || pathname === '') {
      document.title = `${brand} — Handcrafted Resin Art & Raw Materials`;
    } else if (pathname === '/shop') {
      document.title = `Shop All Resin Creations | ${brand}`;
    } else if (pathname === '/search') {
      document.title = `Search Results | ${brand}`;
    } else if (pathname.startsWith('/group/')) {
      const gSlug = decodeURIComponent(pathname.replace('/group/', '').split('/')[0] || '');
      const grp = categoryGroups.find(
        (g) => g.slug === gSlug || g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === gSlug
      );
      document.title = grp ? `${grp.name} Categories | ${brand}` : `Categories | ${brand}`;
    } else if (pathname.startsWith('/category/')) {
      document.title = `Collection | ${brand}`;
    } else if (pathname.startsWith('/product/')) {
      const slug = pathname.replace('/product/', '').split('/')[0] || '';
      const prod = products.find((p) => p.slug === slug);
      document.title = prod ? `${prod.name} | ${brand}` : `Product | ${brand}`;
    } else if (pathname === '/about') {
      document.title = `About Us & Studio Story | ${brand}`;
    } else if (pathname === '/contact') {
      document.title = `Contact Studio | ${brand}`;
    } else if (pathname === '/account') {
      document.title = `My Account & Orders | ${brand}`;
    } else if (pathname === '/cart' || pathname === '/bag' || pathname === '/order-bag') {
      document.title = `Order Bag & Checkout | ${brand}`;
    } else if (pathname === '/privacy-policy') {
      document.title = `Privacy Policy | ${brand}`;
    } else if (pathname === '/refund-policy') {
      document.title = `Refund & Return Policy | ${brand}`;
    } else if (pathname === '/terms') {
      document.title = `Terms & Conditions | ${brand}`;
    } else if (isAdminRoute) {
      document.title = `Studio Admin Portal | ${brand}`;
    }
  }, [categoryGroups, isAdminRoute, pathname, products, siteContent.brandName]);

  let page: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    page = <HomePage />;
  } else if (pathname === '/shop') {
    page = (
      <ShopPage
        initialGroupSlug={params.get('group') || undefined}
        initialCategorySlug={params.get('category') || 'all'}
        initialQuery={params.get('q') || ''}
      />
    );
  } else if (pathname === '/search') {
    page = <ShopPage initialCategorySlug="all" initialQuery={params.get('q') || ''} />;
  } else if (pathname.startsWith('/group/')) {
    const slug = decodeURIComponent(pathname.replace('/group/', '').split('/')[0] || '');
    page = <CategoryGroupPage groupSlug={slug} />;
  } else if (pathname.startsWith('/category/')) {
    const slug = pathname.replace('/category/', '').split('/')[0] || 'all';
    page = <ShopPage initialCategorySlug={slug} />;
  } else if (pathname.startsWith('/product/')) {
    const slug = pathname.replace('/product/', '').split('/')[0] || '';
    page = <ProductDetailPage slug={slug} />;
  } else if (pathname === '/about') {
    page = <AboutPage />;
  } else if (pathname === '/contact') {
    page = <ContactPage />;
  } else if (pathname === '/account') {
    page = <AccountPage />;
  } else if (pathname === '/cart' || pathname === '/bag' || pathname === '/order-bag') {
    page = <CartPage />;
  } else if (pathname === '/privacy-policy') {
    page = <LegalPage type="privacy" />;
  } else if (pathname === '/refund-policy') {
    page = <LegalPage type="refund" />;
  } else if (pathname === '/terms') {
    page = <LegalPage type="terms" />;
  } else if (isAdminRoute) {
    page = <AdminPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FCF8FA] text-[#241426]">
      {!isAdminRoute && <Navbar />}
      <div className="flex-1">{page}</div>
      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <WhatsAppOrderModal />}
      {!isAdminRoute && <NotifyStockModal />}
      {!isAdminRoute && <FloatingWhatsApp />}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 z-50 rounded-lg bg-[#241426] px-4 py-2.5 text-xs font-semibold text-white shadow-xl ${
            isAdminRoute ? 'bottom-5' : 'top-20'
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
    </StoreProvider>
  );
}
