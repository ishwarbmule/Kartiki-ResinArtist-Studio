import { Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeWhatsAppPhone } from '../utils/commerce';

export function Footer() {
  const { navigate, siteContent } = useStore();
  const waHref = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}`;

  return (
    <footer className="bg-gradient-to-br from-[#4A154B] via-[#5B175E] to-[#6A1B6D] text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              aria-label={siteContent.brandName}
              className="inline-block rounded-xl bg-white px-3.5 py-2 shadow-sm"
            >
              <img
                src={siteContent.logoUrl || '/images/kartiki-logo.png'}
                alt={siteContent.brandName}
                referrerPolicy="no-referrer"
                className="h-12 w-auto object-contain"
              />
            </a>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              {siteContent.tagline}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href={siteContent.instagramUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Kartiki ResinArt Studio Instagram"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white transition-colors hover:bg-white/10"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                aria-label="Chat on WhatsApp"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white transition-colors hover:bg-[#1D9E4E]"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
              <a
                href={`mailto:${siteContent.email}`}
                aria-label="Email Kartiki ResinArt Studio"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white transition-colors hover:bg-white/10"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#E5CE8E]">
              Explore Studio
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/85">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Shop All Products
                </a>
              </li>
              <li>
                <a
                  href="/category/finished-products"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/category/finished-products');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Finished Resin Art
                </a>
              </li>
              <li>
                <a
                  href="/category/raw-materials"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/category/raw-materials');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Resin Raw Materials
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/about');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  About Us &amp; Workshops
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#E5CE8E]">
              Account &amp; Policies
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/85">
              <li>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/account');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  My Account &amp; Orders
                </a>
              </li>
              <li>
                <a
                  href="/privacy-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/privacy-policy');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/refund-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/refund-policy');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Refund &amp; Return Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/terms');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Terms &amp; Conditions
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/contact');
                  }}
                  className="hover:text-[#E5CE8E]"
                >
                  Contact Studio
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#E5CE8E]">
              Pune Atelier Contact
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5CE8E]" />
                <span>{siteContent.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#E5CE8E]" />
                <a href={`tel:${siteContent.displayPhone}`} className="hover:text-[#E5CE8E]">
                  {siteContent.displayPhone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#E5CE8E]" />
                <a href={`mailto:${siteContent.email}`} className="break-all hover:text-[#E5CE8E]">
                  {siteContent.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-white/75 sm:flex-row">
          <p>© 2026 {siteContent.brandName}. All Rights Reserved.</p>
          <p>Handcrafted in Pune · Direct WhatsApp Ordering · Pan-India Shipping</p>
        </div>
      </div>
    </footer>
  );
}
