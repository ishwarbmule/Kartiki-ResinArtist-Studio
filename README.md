# Kartiki ResinArt Studio

Official e-commerce storefront, order bag, WhatsApp checkout workflow, automated PDF invoicing with exact-amount UPI QR codes, and private studio admin portal for **Kartiki ResinArt Studio** (Pune, India).

---

## Key Features

- **Curated Storefront & Group Drill-Down** — Full-width studio offer banners, main category group cards (`Finished Products`, `Raw Materials`) that expand their respective sub-categories inline, and instant product filtering.
- **Product Variants (Weight / Size / Dimension)** — Sell multiple sizes, weights, or dimensions under a single product listing with independent prices, MRPs, and stock flags.
- **Dedicated Order Bag Page (`/cart`)** — Separate bag and checkout page (no slide-out drawer) with live totals, delivery details, and mandatory passwordless Email OTP verification.
- **Passwordless Customer Accounts (`/account`)** — Customers sign in or automatically create an account using a 6-digit Email OTP (no passwords). Ready for optional Phone SMS OTP via **TextBee.dev**.
- **Branded Emails & PDF Receipts with Product Images** — On order placement and payment follow-up, customers and the studio receive mobile-friendly HTML emails plus downloadable/attached Order Placed PDFs featuring product thumbnails, brand logo, and an exact-amount UPI QR code.
- **Order Status Automation (Email + WhatsApp)** — Changing an order status automatically sends a customer status email and generates a pre-made WhatsApp update message for one-click follow-up in the admin portal.
- **Private Studio Admin Portal (`/k-admin`)** — Protected admin console (moved off `/admin`) for products, variants, categories, orders, UPI payment settings, customer CRM, offer banners, Instagram showcase, email delivery diagnostics, and live website editing.
- **Cloudinary & Neon PostgreSQL** — Persistent media storage under `kartiki-resinart/*` and PostgreSQL storage via Neon serverless driver, with clean local JSON fallback for development.

---

## Security Highlights

- Admin portal relocated to **`/k-admin`** (excluded from `robots.txt` and `sitemap.xml`).
- No hardcoded passwords or demo credentials in source code; first-run setup locks permanently once initialized (or when `ADMIN_PASSWORD` is configured).
- Scrypt salted password hashing for admin auth, SHA-256 hashed 6-digit OTPs with cryptographic randomness, timing-safe comparisons, and attempt limits.
- Sliding-window IP rate limiting on auth, OTP, order placement, contact, and restock endpoints.
- Server-authoritative order pricing looked up directly from product/variant records (never trusting client-sent prices).
- Bearer session tokens kept strictly in memory (never written to `localStorage`).
- Security response headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS on HTTPS) and disabled `X-Powered-By`.
- Strict local path confinement and remote HTTPS validation when embedding product images into server-generated PDFs.

---

## Environment Variables

Copy `.env.example` to `.env` for local development, or configure these keys inside **Vercel → Project Settings → Environment Variables**:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Recommended | Neon PostgreSQL connection string (`?sslmode=require`). |
| `SESSION_SECRET` | Recommended | Strong random secret used to sign session tokens. |
| `ADMIN_EMAIL` | Yes | Studio owner admin email address. |
| `ADMIN_PASSWORD` | Recommended | Studio admin password (if omitted on first boot, `/k-admin` presents a one-time locked setup form). |
| `CLOUDINARY_CLOUD_NAME` | Recommended | Cloudinary cloud name for uploaded images/reels. |
| `CLOUDINARY_API_KEY` | Recommended | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Recommended | Cloudinary API secret. |
| `RESEND_API_KEY` | Recommended | Resend API key for OTPs, order confirmations, PDFs, and status emails. |
| `RESEND_FROM_EMAIL` | Recommended | Verified sender domain, e.g. `Kartiki ResinArt Studio <orders@yourdomain.com>`. Also accepts `EMAIL_FROM`, `FROM_EMAIL`, or `RESEND_FROM`. |
| `TEXTBEE_API_KEY` | Optional | Enables Phone SMS OTP via TextBee.dev when ready. |
| `TEXTBEE_DEVICE_ID` | Optional | Your Android gateway device ID from TextBee.dev. |

> **Important Resend Note:** `onboarding@resend.dev` can only deliver emails to the email address that owns your Resend account, and free providers like `@gmail.com` cannot be used as the `From` address. Verify your own domain in Resend (e.g. `orders@yourdomain.com`) so customers receive OTP codes and Order Receipt PDFs.

---

## Local Development

```bash
npm install
npm run dev
```

Build & verify:

```bash
npm run build
npx tsx --test src/utils/commerce.test.ts
```

---

## Deploying to Vercel

1. Push this repository to GitHub (private repository recommended).
2. Import the repository in **Vercel** (`Build Command: npm run build`, `Output Directory: dist`).
3. Add the environment variables listed above in Vercel Project Settings.
4. Set your studio UPI ID inside **`/k-admin → Website Settings → Contact & UPI`** to generate exact-amount UPI QR codes on order PDFs.
5. Redeploy after saving environment variables.

---

## Ownership & License

Copyright © 2026–2027 **Kartiki ResinArt Studio**. All rights reserved.  
See [`LICENSE`](./LICENSE) for full terms. No source code, brand assets, logo, product photography, or owner/customer data may be copied or reused without written permission.
