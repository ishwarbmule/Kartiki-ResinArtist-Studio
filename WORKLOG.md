# Kartiki ResinArt Studio — Engineering & Design Worklog

**Date:** December 16, 2026  
**Project:** Kartiki ResinArt Studio E-Commerce Website & Admin Console  
**Architecture:** React 19 + TypeScript + Tailwind CSS v4 + Node.js / Express + Persistent Store (`data/store.json`)

---

## 1. Business & Competitor Discovery
- Analyzed the PRD & SOW (`KRA-PRD-2026-001`) for **Kartiki ResinArt Studio** (Pune, Maharashtra).
- Researched luxury Indian handmade resin art storefronts (varmala preservation, geode trays, botanical jewelry, and DIY epoxy kits):
  - Key conversion drivers identified: transparent curation & 48–96 hr curing timelines, 4–5 angle macro galleries with hover inspection, break-proof packaging trust markers, interactive customization note fields, and frictionless WhatsApp ordering (eliminating recurring SaaS/Shopify fees).
- Extracted the exact color palette from the provided reference screenshots:
  - **Primary Royal Plum:** `#6A1B6D` (hover `#561359`, deep announcement/footer `#4A154B`)
  - **Antique Gold Accent:** `#C59B38` (monogram accent & luxury hairlines)
  - **Canvas & Surfaces:** `#FCF8FA` (warm ivory-blush paper) & `#FFFFFF` (cards)
  - **Hero Blush-to-Peach Tint:** `#F7E4EF` → `#FDECD9`
  - **WhatsApp Primary Action:** `#1D9E4E` (WCAG AA compliant contrast)

---

## 2. Brand Design System & Studio Assets
- **Typography (`2+1 Font Rule`):** `Cormorant Garamond` (editorial luxury serif headings) + `Plus Jakarta Sans` (clean body copy) + `JetBrains Mono` (tabular INR pricing, SKUs, and order IDs).
- **Custom Studio Visuals:** Generated 6 studio photographs in `/src/assets/images/` (hero tray/coaster showcase, botanical wildflower jhumkas, preserved rose wedding garland frame, royal plum & gold geode tray set, crystal epoxy starter kit, and Kartiki pouring resin in her Pune studio) paired with 4 studio detail/packaging/scale/care SVG plates in `/public/images/`.
- **Motion Craft:** Compositor-only Ken Burns hero motion, subtle resin sheen sweep, hover secondary image swap, and `prefers-reduced-motion` support.

---

## 3. Storefront Pages & Conversion Flows Built
1. **Homepage (`/`):** Motion editorial hero, 4-column studio trust strip, 2 collection highlight cards (`Finished Resin Art` & `Resin Raw Materials`), 6 featured products grid, Studio Workshop showcase, Instagram Journal feed, and collapsible FAQ accordion.
2. **Shop / All Products (`/shop`, `/category/:slug`, `/search`):** Full catalog with group filters, sub-category tabs, sorting (`Featured`, `Newest`, `Price Low–High`, `Price High–Low`), keyword search, Load More pagination, and Sold-Out "Notify Me" alerts.
3. **Product Detail Page (`/product/:slug`):** 4–5 image gallery with thumbnails & desktop hover zoom, customization note input, specifications table, quantity stepper (`1–10`), primary green `"Order via WhatsApp"` CTA, multi-item `"Add to Order Bag"` button, Share button, shipping estimator note, collapsible Care Instructions, and Related Products.
4. **WhatsApp Order System (`BagDrawer` + `WhatsAppOrderModal`):** Multi-item bag + single-item direct checkout logs every intent order to `/api/orders` (`KRA-XXXX`), builds a formatted WhatsApp message, and launches `https://wa.me/919226615459?text=...` with one-click Copy Message fallback.
5. **About Us (`/about`):** Kartiki's Pune studio narrative, artist portrait, 4-step crafting process, and studio gallery.
6. **Contact Us (`/contact`):** Click-to-call phone, WhatsApp direct link, Pune studio address, embedded Google Map, business hours, and anti-spam CAPTCHA inquiry form.
7. **Legal Pages (`/privacy-policy`, `/refund-policy`, `/terms`):** DPDP Act 2023 compliant privacy policy, 48-hour transit damage replacement & handmade notice refund policy, and Pune-jurisdiction terms.
8. **SEO & Discoverability:** Unique route `<title>` tags, OpenGraph metadata, `/robots.txt`, and auto-generated `/sitemap.xml`.

---

## 4. Dedicated Admin Panel & Live Website Editor
- **Authentication (`/k-admin`):** Scrypt-hashed email + password login (no hardcoded defaults; configured via `ADMIN_PASSWORD` or one-time locked setup) with sliding 30-minute session timeout.
- **Dashboard Overview:** Live KPIs (Total Products, WhatsApp Orders, Pending Follow-ups, Estimated Order Value), Recent Orders, and Studio Activity Log.
- **Product Management:** Add/edit/delete products, 4–5 image gallery uploader (`/api/upload` up to 5MB), reorderable gallery thumbnails, local draft auto-save, stock/featured toggles, and bulk actions (Activate, Hide, Move Category, Delete).
- **Category Manager:** Add, rename, switch groups, and delete categories.
- **Order Management:** Filter by status & date range, expand detail view with generated WhatsApp message preview & internal notes, update workflow status (`New → Confirmed → Paid → Shipped → Delivered / Cancelled`), and export CSV.
- **Website Management & Live Edit Mode:** Structured CMS editor for Home, About, Contact, Legal, and FAQs, PLUS inline click-to-edit **Live Edit Mode** directly across Homepage, About Us, and Contact Us pages (click any highlighted text or photo to edit and save live).

---

## 5. Verification & Defects Resolved
- **Unit Tests (`src/utils/commerce.test.ts`):** 8/8 deterministic tests passed (`formatINR`, `calculateOrderTotals`, `buildWhatsAppOrderMessage`, `filterAndSortProducts`, `generateOrderNumber`, `validateProductPayload`, `validateContactSubmission`, `exportOrdersToCsv`).
- **Build & TypeScript Lint:** `vite build` and `tsc --noEmit` passed with zero errors.
- **Browser Audit & Fixes (Round 1 → Round 2):**
  - Fixed 390px mobile header horizontal overflow by tightening mobile header spacing and compacting the Order Bag button label on small screens.
  - Hidden the floating WhatsApp button on `/product/*` routes so it never overlaps the primary green `"Order via WhatsApp"` purchase button.
  - Relocated toast notifications to top-right so footer links stay unobstructed.

---

## 6. Phase 2 Upgrades: Customer Accounts, Separated Mobile Admin, Cloudinary & Resend
- **Separated Private Admin Panel (`/admin`):** Removed all Admin links from public `Navbar` and `Footer`, and rendered `/admin` as an isolated Admin Console with a mobile-friendly top bar, slide-out navigation drawer (`< lg`), and mobile stacked cards for Products, Orders, and Customers.
- **Customer Account System & CRM (`/account` + Admin Customers Tab):** Implemented secure `scrypt` hashed registration, sign-in, Resend 6-digit password reset (`Forgot Password` / `Reset Password`), profile & shipping address management, personal order tracker, and full Admin Customer CRM (edit details, view spend/orders, block/unblock, delete, and send custom emails).
- **Above-Hero Stretched Offer Banners:** Added full-width (`w-full`) admin-managed promotional offer image banners above the homepage Hero section with carousel controls.
- **Open Categories & Equal-Sized Product Cards:** Enabled open category group/name creation both in the Categories tab and inline inside the Product Add/Edit modal, plus equal-height flexbox card layout across Homepage, Shop, and PDP related grids.
- **Instagram Media (`@kartiki_resinart_studio`) & Cloudinary Folders:** Added photo and `.mp4/.mov/.webm` reel video support with lightbox playback and signed Cloudinary uploads organized under `kartiki-resinart/{products,categories,offers,instagram,branding}` (with safe local folder fallback when Secrets are unset).
- **Standard E-Commerce Mailing System (Resend) & Updated Contact Info:** Integrated branded HTML + plain-text emails (`welcome`, `password-reset`, `password-changed`, `order-confirmation`, `order-status`, `contact-inquiry`, `restock-alert`, `custom-admin`) and updated studio contact info to `+919226615459` and `kartikiresinartist31@gmail.com`.

