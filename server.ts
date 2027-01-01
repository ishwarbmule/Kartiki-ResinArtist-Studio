import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  initialActivityLog,
  initialCategories,
  initialCategoryGroups,
  initialCustomers,
  initialMessages,
  initialOrders,
  initialProducts,
  initialSiteContent,
} from './src/data/seedData.js';
import type {
  ActivityLog,
  Category,
  CategoryGroupItem,
  ContactMessage,
  Customer,
  EmailLog,
  Order,
  Product,
  SiteContent,
  StockNotification,
} from './src/types/store.js';
import type {
  DbSlice,
  PasswordResetRecord,
  StoreDatabase,
  StoredCustomer,
} from './src/types/db.js';
import { readNeonDb, writeNeonDb } from './src/db/neonStore.js';
import {
  formatResendError,
  generateOrderNumber,
  resolveCloudinaryFolder,
  resolveResendSenderConfig,
  sanitizeProductVariants,
  slugify,
  validateCustomerRegistration,
  validatePasswordReset,
  validateProductPayload,
} from './src/utils/commerce.js';
import {
  buildContactInquiryEmail,
  buildForgotPasswordEmail,
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildOtpLoginEmail,
  buildPasswordChangedEmail,
  buildPaymentPdfEmail,
  buildRestockAlertEmail,
  buildWelcomeEmail,
} from './src/utils/emailTemplates.js';
import { generateOrderPdfBytes } from './src/utils/orderPdf.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_DATA_FILE = path.resolve(__dirname, 'data', 'store.json');
const DATA_DIR = IS_VERCEL ? path.resolve('/tmp', 'kartiki-data') : path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'store.json');
const UPLOAD_DIR = IS_VERCEL
  ? path.resolve('/tmp', 'kartiki-uploads')
  : path.resolve(__dirname, 'public', 'uploads');

const ADMIN_EMAILS = new Set([
  (process.env.ADMIN_EMAIL || 'kartikiresinartist31@gmail.com').toLowerCase(),
  'kartiki@kartikiresinart.in',
  'kartikiresinartist31@gmail.com',
]);
const cleanEnv = (v?: string) => (v || '').trim().replace(/^["']|["']$/g, '');
const ENV_ADMIN_PASSWORD = cleanEnv(process.env.ADMIN_PASSWORD);
const SESSION_SECRET =
  cleanEnv(process.env.SESSION_SECRET) ||
  (IS_VERCEL
    ? crypto
        .createHash('sha256')
        .update(`${__dirname}:${ENV_ADMIN_PASSWORD || process.env.DATABASE_URL || 'ephemeral'}`)
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const DATABASE_URL = cleanEnv(process.env.DATABASE_URL);
const CLOUDINARY_CLOUD_NAME = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME);
const CLOUDINARY_API_KEY = cleanEnv(process.env.CLOUDINARY_API_KEY);
const CLOUDINARY_API_SECRET = cleanEnv(process.env.CLOUDINARY_API_SECRET);
const TEXTBEE_API_KEY = cleanEnv(process.env.TEXTBEE_API_KEY);
const TEXTBEE_DEVICE_ID = cleanEnv(process.env.TEXTBEE_DEVICE_ID);

const VALID_ORDER_STATUSES = new Set<Order['status']>([
  'New',
  'Confirmed',
  'Paid',
  'Shipped',
  'Delivered',
  'Cancelled',
]);

// Sliding-window in-memory rate limiter per IP + bucket
const rateBuckets = new Map<string, number[]>();
function createRateLimiter(maxRequests: number, windowMs: number): express.RequestHandler {
  return (req, res, next) => {
    const ip =
      ((req.headers['x-forwarded-for'] as string)?.split(',')[0] || '').trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const hits = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.every((ts) => now - ts >= windowMs)) rateBuckets.delete(k);
      }
    }
    next();
  };
}

// Track OTP verification attempts per identifier
const otpAttempts = new Map<string, { count: number; resetAt: number }>();

function safeTimingEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getResendConfig(brandName = 'Kartiki ResinArt Studio') {
  const apiKey = cleanEnv(process.env.RESEND_API_KEY);
  const sender = resolveResendSenderConfig(process.env, brandName);
  return { apiKey, sender };
}

function loadBrandLogoDataUrl(): string {
  try {
    const logoPath = path.resolve(__dirname, 'public', 'images', 'kartiki-logo.jpg');
    if (fs.existsSync(logoPath)) {
      return `data:image/jpeg;base64,${fs.readFileSync(logoPath).toString('base64')}`;
    }
  } catch {
    // ignore missing logo
  }
  return '';
}

function detectImageMime(buf: Buffer): 'image/jpeg' | 'image/png' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  return null;
}

function isDisallowedRemoteHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  // Block bracketed IPv6 private/link-local
  if (h.startsWith('[')) return true;
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function optimizeCloudinaryThumbnailUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname !== 'res.cloudinary.com') return rawUrl;
    if (!parsed.pathname.includes('/image/upload/')) return rawUrl;
    // Inject crisp 240x240 JPEG crop so jsPDF always embeds cleanly
    if (parsed.pathname.includes('/f_jpg,w_240,h_240,c_fill/')) return rawUrl;
    parsed.pathname = parsed.pathname.replace('/image/upload/', '/image/upload/f_jpg,w_240,h_240,c_fill/');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

async function loadOrderItemImageDataUrls(
  order: Order,
  productImages: Record<string, string>
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const publicRoot = path.resolve(__dirname, 'public');
  const seenKeys = new Set<string>();

  for (const item of order.items || []) {
    const key = item.productId || item.name;
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);

    const rawUrl = (item.image || productImages[item.productId] || '').trim();
    if (!rawUrl) continue;

    try {
      // Strictly confined local asset paths (/images/* or /uploads/*)
      if (rawUrl.startsWith('/images/') || rawUrl.startsWith('/uploads/')) {
        const cleanRel = rawUrl.split('?')[0].replace(/^\/+/, '');
        const baseDir = rawUrl.startsWith('/uploads/') ? UPLOAD_DIR : publicRoot;
        const candidate = rawUrl.startsWith('/uploads/')
          ? path.resolve(UPLOAD_DIR, cleanRel.replace(/^uploads\//, ''))
          : path.resolve(publicRoot, cleanRel);
        if (!candidate.startsWith(baseDir + path.sep)) continue;
        if (!fs.existsSync(candidate)) continue;
        const stat = fs.statSync(candidate);
        if (stat.size > 2 * 1024 * 1024) continue;
        const buf = fs.readFileSync(candidate);
        const mime = detectImageMime(buf);
        if (!mime) continue;
        result[key] = `data:${mime};base64,${buf.toString('base64')}`;
        continue;
      }

      // Remote HTTPS only, SSRF-guarded, 5s timeout, 2MB cap, JPEG/PNG verified
      if (!rawUrl.startsWith('https://')) continue;
      const targetUrl = optimizeCloudinaryThumbnailUrl(rawUrl);
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:') continue;
      if (parsed.port && parsed.port !== '443') continue;
      if (isDisallowedRemoteHost(parsed.hostname)) continue;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(parsed.toString(), {
          signal: controller.signal,
          redirect: 'manual',
        });
        if (!resp.ok) continue;
        const contentLen = Number(resp.headers.get('content-length') || 0);
        if (contentLen > 2 * 1024 * 1024) continue;
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length > 2 * 1024 * 1024) continue;
        const mime = detectImageMime(buf);
        if (!mime) continue;
        result[key] = `data:${mime};base64,${buf.toString('base64')}`;
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Gracefully skip unreadable thumbnail without breaking PDF generation
    }
  }

  return result;
}

const revokedTokens = new Set<string>();

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecret(secret: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashSecret(secret, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function sanitizeCustomer(c: StoredCustomer): Customer {
  const { passwordHash: _ph, salt: _s, ...publicCustomer } = c;
  return publicCustomer;
}

function buildSeedDatabase(): StoreDatabase {
  if (fs.existsSync(BUNDLED_DATA_FILE)) {
    try {
      const raw = fs.readFileSync(BUNDLED_DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoreDatabase;
      return normalizeDbShape(parsed).db;
    } catch {
      // fall through to code defaults
    }
  }
  return {
    products: initialProducts,
    categories: initialCategories,
    categoryGroups: initialCategoryGroups,
    orders: initialOrders,
    customers: initialCustomers,
    siteContent: initialSiteContent,
    messages: initialMessages,
    stockNotifications: [],
    activityLog: initialActivityLog,
    emailLogs: [],
    passwordResets: [],
  };
}

function ensureStorage(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  if (!fs.existsSync(DATA_FILE)) {
    if (IS_VERCEL && fs.existsSync(BUNDLED_DATA_FILE)) {
      fs.copyFileSync(BUNDLED_DATA_FILE, DATA_FILE);
      return;
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(buildSeedDatabase(), null, 2), 'utf-8');
  }
}

function normalizeDbShape(db: StoreDatabase): { db: StoreDatabase; dirty: boolean } {
  let dirty = false;
  if (!Array.isArray(db.categoryGroups) || db.categoryGroups.length === 0) {
    db.categoryGroups = initialCategoryGroups.map((g) => ({ ...g }));
    dirty = true;
  }
  for (const cat of db.categories || []) {
    const grpName = cat.group?.trim();
    if (grpName && !db.categoryGroups.some((g) => g.name.toLowerCase() === grpName.toLowerCase())) {
      db.categoryGroups.push({
        id: `grp-${slugify(grpName) || Date.now()}`,
        name: grpName,
        slug: slugify(grpName),
        subtitle: 'Curated Studio Collection',
        description: `Explore handcrafted creations and essentials under ${grpName}.`,
        image: cat.image || db.siteContent.heroImage,
      });
      dirty = true;
    }
  }
  if (!Array.isArray(db.customers)) {
    db.customers = initialCustomers;
    dirty = true;
  }
  if (!Array.isArray(db.emailLogs)) {
    db.emailLogs = [];
    dirty = true;
  }
  if (!Array.isArray(db.passwordResets)) {
    db.passwordResets = [];
    dirty = true;
  }
  if (!db.siteContent.logoUrl || !db.siteContent.logoUrl.trim()) {
    db.siteContent.logoUrl = '/images/kartiki-logo.png';
    dirty = true;
  }
  if (!db.siteContent.offerBanners) {
    db.siteContent.offerBanners = initialSiteContent.offerBanners;
    dirty = true;
  }
  if (
    db.siteContent.email === 'hello@kartikiresinart.in' ||
    db.siteContent.instagramUrl === 'https://instagram.com' ||
    db.siteContent.displayPhone === '+91 92266 15459'
  ) {
    db.siteContent.whatsappNumber = '919226615459';
    db.siteContent.displayPhone = '+919226615459';
    db.siteContent.email = 'kartikiresinartist31@gmail.com';
    db.siteContent.instagramHandle = '@kartiki_resinart_studio';
    db.siteContent.instagramUrl = 'https://www.instagram.com/kartiki_resinart_studio/';
    db.siteContent.privacyPolicy = initialSiteContent.privacyPolicy;
    db.siteContent.refundPolicy = initialSiteContent.refundPolicy;
    db.siteContent.termsConditions = initialSiteContent.termsConditions;
    dirty = true;
  }
  if (Array.isArray(db.siteContent.instagramPosts)) {
    const normalized = db.siteContent.instagramPosts.map((p) => ({
      ...p,
      mediaType: p.mediaType || ('image' as const),
      url:
        !p.url || p.url === 'https://instagram.com'
          ? 'https://www.instagram.com/kartiki_resinart_studio/'
          : p.url,
    }));
    if (normalized.length < 6 && initialSiteContent.instagramPosts.length >= 6) {
      db.siteContent.instagramPosts = initialSiteContent.instagramPosts;
      dirty = true;
    } else if (JSON.stringify(normalized) !== JSON.stringify(db.siteContent.instagramPosts)) {
      db.siteContent.instagramPosts = normalized;
      dirty = true;
    }
  }
  return { db, dirty };
}

function readJsonDb(): StoreDatabase {
  ensureStorage();
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  const parsed = JSON.parse(raw) as StoreDatabase;
  const { db, dirty } = normalizeDbShape(parsed);
  if (dirty) {
    writeJsonDb(db);
  }
  return db;
}

function writeJsonDb(db: StoreDatabase): void {
  ensureStorage();
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

async function readDb(): Promise<StoreDatabase> {
  if (DATABASE_URL) {
    const neonDb = await readNeonDb(DATABASE_URL, buildSeedDatabase);
    const { db, dirty } = normalizeDbShape(neonDb);
    if (dirty) {
      await writeNeonDb(DATABASE_URL, db, buildSeedDatabase, [
        'categoryGroups',
        'customers',
        'emailLogs',
        'passwordResets',
        'siteContent',
      ]);
    }
    return db;
  }
  return readJsonDb();
}

async function writeDb(db: StoreDatabase, slices?: DbSlice[]): Promise<void> {
  if (DATABASE_URL) {
    await writeNeonDb(DATABASE_URL, db, buildSeedDatabase, slices);
    return;
  }
  writeJsonDb(db);
}

function asyncHandler(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<void>
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function appendActivity(db: StoreDatabase, action: string): void {
  db.activityLog.unshift({
    id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action,
    timestamp: new Date().toISOString(),
  });
  db.activityLog = db.activityLog.slice(0, 40);
}

interface TokenPayload {
  role: 'admin' | 'customer';
  email: string;
  customerId?: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySignedToken(token: string): TokenPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function issueAdminToken(email: string): string {
  return signToken({
    role: 'admin',
    email,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });
}

function verifyAdminToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifySignedToken(token);
  if (!payload || payload.role !== 'admin') return null;
  return payload.email;
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (!verifyAdminToken(req)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function issueCustomerToken(customerId: string, email: string): string {
  return signToken({
    role: 'customer',
    customerId,
    email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
}

function verifyCustomerToken(req: express.Request): { customerId: string; email: string } | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifySignedToken(token);
  if (!payload || payload.role !== 'customer' || !payload.customerId) return null;
  return { customerId: payload.customerId, email: payload.email };
}

function requireCustomer(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (!verifyCustomerToken(req)) {
    res.status(401).json({ error: 'Customer sign-in required.' });
    return;
  }
  next();
}

async function sendStudioEmail(
  db: StoreDatabase,
  params: {
    to: string;
    subject: string;
    html: string;
    text: string;
    type: EmailLog['type'];
    attachments?: Array<{ filename: string; content: string }>;
  }
): Promise<EmailLog> {
  const cleanTo = params.to.trim();
  const logEntry: EmailLog = {
    id: `mail-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    to: cleanTo,
    subject: params.subject,
    type: params.type,
    status: 'logged',
    previewText: params.text.slice(0, 180),
    createdAt: new Date().toISOString(),
  };

  const { apiKey, sender } = getResendConfig(db.siteContent.brandName || 'Kartiki ResinArt Studio');

  if (!apiKey) {
    logEntry.status = 'logged';
    logEntry.errorMessage = 'RESEND_API_KEY is not configured in environment variables.';
  } else if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    logEntry.status = 'failed';
    logEntry.errorMessage = `Invalid recipient email address: "${cleanTo || '(empty)'}".`;
  } else {
    try {
      const replyToCandidate = (db.siteContent.email || 'kartikiresinartist31@gmail.com').trim();
      const payload: Record<string, unknown> = {
        from: sender.from,
        to: [cleanTo],
        subject: params.subject,
        html: params.html,
        text: params.text,
      };
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyToCandidate)) {
        payload.reply_to = replyToCandidate;
      }
      if (Array.isArray(params.attachments) && params.attachments.length > 0) {
        payload.attachments = params.attachments;
      }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        logEntry.status = 'sent';
      } else {
        const errText = await response.text();
        logEntry.status = 'failed';
        logEntry.errorMessage = formatResendError(response.status, errText, sender);
        console.error(
          `[Resend] Failed to send ${params.type} email to ${cleanTo} from ${sender.from}: ${logEntry.errorMessage}`
        );
      }
    } catch (err) {
      logEntry.status = 'failed';
      logEntry.errorMessage = err instanceof Error ? err.message : 'Network error sending email';
      console.error(`[Resend] Network error sending ${params.type} email to ${cleanTo}:`, logEntry.errorMessage);
    }
  }

  db.emailLogs.unshift(logEntry);
  db.emailLogs = db.emailLogs.slice(0, 100);
  return logEntry;
}

export function createApiApp(): express.Express {
  if (!DATABASE_URL) {
    ensureStorage();
  }

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
  app.use(express.json({ limit: '30mb' }));
  app.use('/uploads', express.static(UPLOAD_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Kartiki ResinArt Studio API',
      databaseConfigured: Boolean(DATABASE_URL),
    });
  });

  app.get(
    '/api/bootstrap',
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
      const db = await readDb();
      res.json({
        products: db.products,
        categories: db.categories,
        categoryGroups: db.categoryGroups,
        siteContent: db.siteContent,
        integrations: {
          cloudinaryConfigured: Boolean(
            CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET
          ),
          cloudinaryCloudName: CLOUDINARY_CLOUD_NAME || '',
          databaseConfigured: Boolean(DATABASE_URL),
          databaseProvider: DATABASE_URL ? 'neon-postgres' : IS_VERCEL ? 'vercel-tmp' : 'local-json',
          ephemeralServerless: IS_VERCEL && !DATABASE_URL,
        },
      });
    })
  );

  // ==========================================
  // ADMIN AUTH ROUTES
  // ==========================================
  const authRateLimit = createRateLimiter(15, 10 * 60 * 1000);
  const otpSendRateLimit = createRateLimiter(6, 10 * 60 * 1000);
  const otpVerifyRateLimit = createRateLimiter(15, 10 * 60 * 1000);
  const publicWriteRateLimit = createRateLimiter(20, 10 * 60 * 1000);

  app.get(
    '/api/auth/setup-status',
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      const hasStoredHash = Boolean(db.adminPasswordHash && db.adminPasswordSalt);
      const needsSetup = !ENV_ADMIN_PASSWORD && !hasStoredHash;
      res.json({ needsSetup });
    })
  );

  app.post(
    '/api/auth/setup',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const hasStoredHash = Boolean(db.adminPasswordHash && db.adminPasswordSalt);
      if (ENV_ADMIN_PASSWORD || hasStoredHash) {
        res.status(403).json({ error: 'Admin account is already initialized. Please sign in.' });
        return;
      }
      const emailInput = String(req.body?.email || '').trim().toLowerCase();
      const newPassword = String(req.body?.password || '');
      if (!ADMIN_EMAILS.has(emailInput)) {
        res.status(400).json({ error: 'Please use the authorized studio owner email.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      const salt = crypto.randomBytes(16).toString('hex');
      db.adminPasswordSalt = salt;
      db.adminPasswordHash = hashSecret(newPassword, salt);
      appendActivity(db, 'Initial admin credentials configured');
      await writeDb(db, ['adminAuth', 'activityLog']);
      const token = issueAdminToken(emailInput);
      res.status(201).json({ token, email: emailInput, name: 'Kartiki' });
    })
  );

  app.post(
    '/api/auth/login',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const emailInput = String(req.body?.email || '').trim().toLowerCase();
      const passwordInput = String(req.body?.password || '');

      if (!ADMIN_EMAILS.has(emailInput)) {
        res.status(401).json({ error: 'Invalid admin email or password.' });
        return;
      }

      let valid = false;
      if (db.adminPasswordHash && db.adminPasswordSalt) {
        valid = verifySecret(passwordInput, db.adminPasswordSalt, db.adminPasswordHash);
      } else if (ENV_ADMIN_PASSWORD) {
        valid = safeTimingEqualString(passwordInput, ENV_ADMIN_PASSWORD);
      } else {
        res.status(403).json({
          error: 'Admin password is not configured yet. Please complete first-time setup or set ADMIN_PASSWORD.',
        });
        return;
      }

      if (!valid) {
        res.status(401).json({ error: 'Invalid admin email or password.' });
        return;
      }

      const token = issueAdminToken(emailInput);
      res.json({ token, email: emailInput, name: 'Kartiki' });
    })
  );

  app.get('/api/auth/session', (req, res) => {
    const email = verifyAdminToken(req);
    if (!email) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, email, name: 'Kartiki' });
  });

  app.post('/api/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });

  app.post(
    '/api/auth/forgot-password',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const emailInput = String(req.body?.email || '').trim().toLowerCase();
      if (ADMIN_EMAILS.has(emailInput)) {
        const code = String(crypto.randomInt(100000, 1000000));
        const codeHash = crypto.createHash('sha256').update(code).digest('hex');
        db.passwordResets = db.passwordResets.filter(
          (r) => !(r.email === emailInput && r.role === 'admin')
        );
        db.passwordResets.push({
          email: emailInput,
          codeHash,
          expiresAt: Date.now() + 15 * 60 * 1000,
          role: 'admin',
        });
        const mail = buildForgotPasswordEmail('Kartiki', code, true);
        await sendStudioEmail(db, {
          to: emailInput,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          type: 'password-reset',
        });
        appendActivity(db, `Admin password reset verification requested for ${emailInput}`);
        await writeDb(db, ['passwordResets', 'emailLogs', 'activityLog']);
      }
      res.json({
        ok: true,
        message:
          'If that admin email matches studio records, a 6-digit reset code has been dispatched.',
      });
    })
  );

  app.post(
    '/api/auth/reset-password',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const emailInput = String(req.body?.email || '').trim().toLowerCase();
      const code = String(req.body?.code || '').trim();
      const newPassword = String(req.body?.newPassword || '');

      const errs = validatePasswordReset({ email: emailInput, code, newPassword });
      if (errs.length > 0) {
        res.status(400).json({ error: errs.join(' ') });
        return;
      }

      const codeHash = crypto.createHash('sha256').update(code).digest('hex');
      const record = db.passwordResets.find(
        (r) =>
          r.email === emailInput &&
          r.role === 'admin' &&
          r.codeHash === codeHash &&
          r.expiresAt > Date.now()
      );
      if (!record) {
        res.status(400).json({ error: 'Invalid or expired verification code.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      db.adminPasswordSalt = salt;
      db.adminPasswordHash = hashSecret(newPassword, salt);
      db.passwordResets = db.passwordResets.filter(
        (r) => !(r.email === emailInput && r.role === 'admin')
      );

      const mail = buildPasswordChangedEmail('Kartiki');
      await sendStudioEmail(db, {
        to: emailInput,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        type: 'password-changed',
      });
      appendActivity(db, 'Admin password was updated via verification code');
      await writeDb(db, ['adminAuth', 'passwordResets', 'emailLogs', 'activityLog']);
      res.json({ ok: true, message: 'Admin password updated. You may sign in now.' });
    })
  );

  // ==========================================
  // PASSWORDLESS CUSTOMER OTP AUTH (+ TEXTBEE SMS HOOK)
  // ==========================================
  app.post(
    '/api/customer/otp/send',
    otpSendRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
      const purpose = req.body?.purpose === 'order' ? 'order' : 'login';
      const cleanName = String(req.body?.name || '').trim().slice(0, 80);

      if (channel === 'phone') {
        const digits = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
        if (digits.length < 10) {
          res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
          return;
        }
        if (!TEXTBEE_API_KEY || !TEXTBEE_DEVICE_ID) {
          res.status(503).json({
            error:
              'SMS OTP via TextBee is coming soon. Please use Email OTP to verify your account right now.',
            smsConfigured: false,
          });
          return;
        }
        const identifier = `phone:${digits}`;
        const code = String(crypto.randomInt(100000, 1000000));
        const codeHash = crypto.createHash('sha256').update(code).digest('hex');
        db.passwordResets = db.passwordResets.filter(
          (r) => !(r.email === identifier && r.role === 'customer-otp')
        );
        db.passwordResets.push({
          email: identifier,
          codeHash,
          expiresAt: Date.now() + 10 * 60 * 1000,
          role: 'customer-otp',
        });
        otpAttempts.delete(identifier);

        const smsRes = await fetch(
          `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(TEXTBEE_DEVICE_ID)}/send-sms`,
          {
            method: 'POST',
            headers: {
              'x-api-key': TEXTBEE_API_KEY,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              recipients: [`+91${digits}`],
              message: `Your ${db.siteContent.brandName || 'Kartiki ResinArt Studio'} verification code is ${code}. Valid for 10 minutes. Do not share this code.`,
            }),
          }
        );
        if (!smsRes.ok) {
          res.status(502).json({
            error: 'Unable to send SMS OTP right now. Please try Email OTP instead.',
          });
          return;
        }
        await writeDb(db, ['passwordResets']);
        res.json({
          ok: true,
          channel: 'phone',
          message: `A 6-digit verification code has been sent via SMS to +91${digits}.`,
        });
        return;
      }

      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const existing = db.customers.find((c) => c.email.toLowerCase() === cleanEmail);
      if (existing?.status === 'Blocked') {
        res.status(403).json({
          error: 'This account is currently restricted. Please contact +919226615459 on WhatsApp.',
        });
        return;
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const codeHash = crypto.createHash('sha256').update(code).digest('hex');
      db.passwordResets = db.passwordResets.filter(
        (r) => !(r.email === cleanEmail && r.role === 'customer-otp')
      );
      db.passwordResets.push({
        email: cleanEmail,
        codeHash,
        expiresAt: Date.now() + 10 * 60 * 1000,
        role: 'customer-otp',
      });
      otpAttempts.delete(cleanEmail);

      const otpMail = buildOtpLoginEmail(code, cleanName || existing?.name, purpose);
      const log = await sendStudioEmail(db, {
        to: cleanEmail,
        subject: otpMail.subject,
        html: otpMail.html,
        text: otpMail.text,
        type: 'otp-login',
      });
      appendActivity(db, `Email OTP requested for ${cleanEmail}`);
      await writeDb(db, ['passwordResets', 'emailLogs', 'activityLog']);

      if (log.status !== 'sent') {
        res.status(502).json({
          error: log.errorMessage || 'Could not send OTP email. Please check email settings and try again.',
          emailStatus: log.status,
        });
        return;
      }

      res.json({
        ok: true,
        channel: 'email',
        message: `A 6-digit OTP code has been sent to ${cleanEmail}. Check your inbox or spam folder.`,
      });
    })
  );

  app.post(
    '/api/customer/otp/verify',
    otpVerifyRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const channel = req.body?.channel === 'phone' ? 'phone' : 'email';
      const rawCode = String(req.body?.code || '').replace(/\D/g, '').trim();
      const cleanName = String(req.body?.name || '').trim().slice(0, 80);
      const cleanPhone = String(req.body?.phone || '').trim().slice(0, 20);
      const cleanEmailInput = String(req.body?.email || '').trim().toLowerCase();
      const cleanAddress = String(req.body?.address || '').trim().slice(0, 300);
      const cleanCity = String(req.body?.city || '').trim().slice(0, 80);
      const cleanPincode = String(req.body?.pincode || '').trim().slice(0, 12);

      if (rawCode.length !== 6) {
        res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
        return;
      }

      const identifier =
        channel === 'phone'
          ? `phone:${cleanPhone.replace(/\D/g, '').slice(-10)}`
          : cleanEmailInput;

      if (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }

      const now = Date.now();
      const attempt = otpAttempts.get(identifier);
      if (attempt && now < attempt.resetAt && attempt.count >= 5) {
        res.status(429).json({
          error: 'Too many invalid attempts. Please request a new OTP code.',
        });
        return;
      }

      const record = db.passwordResets.find(
        (r) => r.email === identifier && r.role === 'customer-otp' && r.expiresAt > now
      );
      if (!record) {
        res.status(400).json({ error: 'OTP has expired or was not found. Please request a new code.' });
        return;
      }

      const codeHash = crypto.createHash('sha256').update(rawCode).digest('hex');
      if (!safeTimingEqualString(codeHash, record.codeHash)) {
        const nextCount = attempt && now < attempt.resetAt ? attempt.count + 1 : 1;
        otpAttempts.set(identifier, { count: nextCount, resetAt: record.expiresAt });
        res.status(400).json({
          error: `Incorrect OTP code. ${Math.max(0, 5 - nextCount)} attempt(s) remaining.`,
        });
        return;
      }

      otpAttempts.delete(identifier);
      db.passwordResets = db.passwordResets.filter(
        (r) => !(r.email === identifier && r.role === 'customer-otp')
      );

      let customer =
        channel === 'phone'
          ? db.customers.find(
              (c) => c.phone.replace(/\D/g, '').slice(-10) === cleanPhone.replace(/\D/g, '').slice(-10)
            )
          : db.customers.find((c) => c.email.toLowerCase() === cleanEmailInput);

      let isNewAccount = false;
      if (customer) {
        if (customer.status === 'Blocked') {
          res.status(403).json({
            error: 'This account is currently restricted. Please contact +919226615459 on WhatsApp.',
          });
          return;
        }
        // Keep customer profile up to date if fields were blank
        if (cleanName && (!customer.name || customer.name === 'Valued Customer')) {
          customer.name = cleanName;
        }
        if (cleanPhone && !customer.phone) customer.phone = cleanPhone;
        if (cleanAddress && !customer.address) customer.address = cleanAddress;
        if (cleanCity && !customer.city) customer.city = cleanCity;
        if (cleanPincode && !customer.pincode) customer.pincode = cleanPincode;
      } else {
        isNewAccount = true;
        const emailValue =
          channel === 'email' ? cleanEmailInput : cleanEmailInput || `${cleanPhone.replace(/\D/g, '').slice(-10)}@phone.local`;
        customer = {
          id: `cust-${Date.now()}`,
          name: cleanName || (channel === 'email' ? cleanEmailInput.split('@')[0] : 'Valued Customer'),
          email: emailValue,
          phone: cleanPhone,
          address: cleanAddress,
          city: cleanCity,
          pincode: cleanPincode,
          status: 'Active',
          notes: 'Created via passwordless OTP',
          createdAt: new Date().toISOString(),
          salt: '',
          passwordHash: '',
        };
        db.customers.unshift(customer);
        appendActivity(db, `New passwordless customer account created: ${customer.name} (${customer.email})`);

        if (channel === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
          const welcomeMail = buildWelcomeEmail(customer.name, customer.email);
          await sendStudioEmail(db, {
            to: customer.email,
            subject: welcomeMail.subject,
            html: welcomeMail.html,
            text: welcomeMail.text,
            type: 'welcome',
          });
        }
      }

      await writeDb(db, ['customers', 'passwordResets', 'emailLogs', 'activityLog']);
      const token = issueCustomerToken(customer.id, customer.email);
      res.json({
        token,
        customer: sanitizeCustomer(customer),
        isNewAccount,
      });
    })
  );

  app.get('/api/customer/otp/config', (_req, res) => {
    res.json({
      emailOtpEnabled: true,
      smsOtpEnabled: Boolean(TEXTBEE_API_KEY && TEXTBEE_DEVICE_ID),
      smsProvider: 'textbee.dev',
    });
  });

  // Legacy customer password routes disabled in favor of passwordless OTP
  app.post(
    '/api/customer/register',
    asyncHandler(async (_req, res) => {
      res.status(410).json({
        error: 'Password registration has been replaced with passwordless Email OTP sign-in.',
      });
    })
  );

  app.post(
    '/api/customer/login',
    asyncHandler(async (_req, res) => {
      res.status(410).json({
        error: 'Password login has been replaced with passwordless Email OTP sign-in.',
      });
    })
  );

  app.post('/api/customer/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });

  app.get(
    '/api/customer/me',
    requireCustomer,
    asyncHandler(async (req, res) => {
      const session = verifyCustomerToken(req)!;
      const db = await readDb();
      const customer = db.customers.find((c) => c.id === session.customerId);
      if (!customer) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const myOrders = db.orders.filter(
        (o) =>
          o.customerId === customer.id ||
          (o.customerEmail && o.customerEmail.toLowerCase() === customer.email.toLowerCase()) ||
          (o.customerPhone && customer.phone && o.customerPhone.replace(/\D/g, '') === customer.phone.replace(/\D/g, ''))
      );
      res.json({ customer: sanitizeCustomer(customer), orders: myOrders });
    })
  );

  app.put(
    '/api/customer/me',
    requireCustomer,
    asyncHandler(async (req, res) => {
      const session = verifyCustomerToken(req)!;
      const db = await readDb();
      const idx = db.customers.findIndex((c) => c.id === session.customerId);
      if (idx === -1) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      const { name, phone, address, city, pincode } = req.body || {};
      db.customers[idx] = {
        ...db.customers[idx],
        name: typeof name === 'string' && name.trim() ? name.trim() : db.customers[idx].name,
        phone: typeof phone === 'string' ? phone.trim() : db.customers[idx].phone,
        address: typeof address === 'string' ? address.trim() : db.customers[idx].address,
        city: typeof city === 'string' ? city.trim() : db.customers[idx].city,
        pincode: typeof pincode === 'string' ? pincode.trim() : db.customers[idx].pincode,
      };
      await writeDb(db, ['customers']);
      res.json({ customer: sanitizeCustomer(db.customers[idx]) });
    })
  );

  app.post(
    '/api/customer/forgot-password',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const customer = db.customers.find((c) => c.email.toLowerCase() === cleanEmail);

      if (customer) {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        const codeHash = crypto.createHash('sha256').update(code).digest('hex');
        db.passwordResets = db.passwordResets.filter(
          (r) => !(r.email === cleanEmail && r.role === 'customer')
        );
        db.passwordResets.push({
          email: cleanEmail,
          codeHash,
          expiresAt: Date.now() + 15 * 60 * 1000,
          role: 'customer',
        });

        const resetMail = buildForgotPasswordEmail(customer.name, code, false);
        await sendStudioEmail(db, {
          to: cleanEmail,
          subject: resetMail.subject,
          html: resetMail.html,
          text: resetMail.text,
          type: 'password-reset',
        });
        appendActivity(db, `Customer password reset requested by ${cleanEmail}`);
        await writeDb(db, ['passwordResets', 'emailLogs', 'activityLog']);
      }

      res.json({
        ok: true,
        message:
          'If an account exists for that email, a 6-digit verification code has been sent.',
      });
    })
  );

  app.post(
    '/api/customer/reset-password',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const code = String(req.body?.code || '').trim();
      const newPassword = String(req.body?.newPassword || '');

      const errs = validatePasswordReset({ email: cleanEmail, code, newPassword });
      if (errs.length > 0) {
        res.status(400).json({ error: errs.join(' ') });
        return;
      }

      const codeHash = crypto.createHash('sha256').update(code).digest('hex');
      const record = db.passwordResets.find(
        (r) =>
          r.email === cleanEmail &&
          r.role === 'customer' &&
          r.codeHash === codeHash &&
          r.expiresAt > Date.now()
      );
      if (!record) {
        res.status(400).json({ error: 'Invalid or expired reset verification code.' });
        return;
      }

      const idx = db.customers.findIndex((c) => c.email.toLowerCase() === cleanEmail);
      if (idx === -1) {
        res.status(404).json({ error: 'Customer account not found.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      db.customers[idx].salt = salt;
      db.customers[idx].passwordHash = hashSecret(newPassword, salt);
      db.passwordResets = db.passwordResets.filter(
        (r) => !(r.email === cleanEmail && r.role === 'customer')
      );

      const changedMail = buildPasswordChangedEmail(db.customers[idx].name);
      await sendStudioEmail(db, {
        to: cleanEmail,
        subject: changedMail.subject,
        html: changedMail.html,
        text: changedMail.text,
        type: 'password-changed',
      });
      appendActivity(db, `Customer password reset completed for ${cleanEmail}`);
      await writeDb(db, ['customers', 'passwordResets', 'emailLogs', 'activityLog']);
      res.json({ ok: true, message: 'Password updated successfully! You can sign in now.' });
    })
  );

  // ==========================================
  // PRODUCTS API
  // ==========================================
  app.get(
    '/api/products',
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      res.json(db.products);
    })
  );

  app.post(
    '/api/products',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
    const payload = req.body as Partial<Product>;
    const errors = validateProductPayload(payload);
    if (errors.length > 0) {
      res.status(400).json({ error: errors.join(' ') });
      return;
    }

    const baseSlug = slugify(payload.name || 'resin-product');
    const uniqueSlug = db.products.some((p) => p.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const category = db.categories.find(
      (c) => c.id === payload.categoryId || c.name === payload.categoryName
    );

    const safeVariants = sanitizeProductVariants(payload.variants);

    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      sku: payload.sku?.trim() || `KRA-${String(db.products.length + 101)}`,
      slug: uniqueSlug,
      name: payload.name!.trim(),
      categoryId: category?.id || payload.categoryId || 'cat-custom',
      categoryName: category?.name || payload.categoryName || 'Custom / Made-to-Order',
      group: category?.group || payload.group || 'Finished Products',
      subCategory: category?.name || payload.subCategory || payload.categoryName || 'Coasters',
      price: Number(payload.price),
      compareAtPrice: payload.compareAtPrice ? Number(payload.compareAtPrice) : undefined,
      description: payload.description!.trim(),
      highlights: (payload.highlights || []).filter((h) => h.trim().length > 0),
      specs: {
        dimensions: payload.specs?.dimensions || 'Custom handcrafted sizing',
        weight: payload.specs?.weight || 'Approx. 150 grams',
        material: payload.specs?.material || 'UV-Stabilized Epoxy Resin',
        color: payload.specs?.color || 'Signature Studio Blend',
        finish: payload.specs?.finish || 'Mirror Gloss',
        cureTime: payload.specs?.cureTime || '48 Hours Studio Cured',
      },
      images: (payload.images || []).filter((u) => u.trim().length > 0).slice(0, 5),
      variants: safeVariants,
      inStock: payload.inStock ?? true,
      status: payload.inStock === false ? 'Out of Stock' : payload.status || 'Active',
      featured: Boolean(payload.featured),
      customizable: payload.customizable ?? true,
      dispatchNote: payload.dispatchNote?.trim() || 'Handcrafted in Pune · Ships in 3–5 days',
      createdAt: new Date().toISOString(),
    };

    db.products.unshift(newProduct);
    appendActivity(db, `Added new product: ${newProduct.name}`);
    await writeDb(db, ['products', 'activityLog']);
    res.status(201).json(newProduct);
  })
  );

  app.put(
    '/api/products/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      const payload = req.body as Partial<Product>;
      const existing = db.products[idx];
      const nextVariants =
        payload.variants !== undefined
          ? sanitizeProductVariants(payload.variants)
          : existing.variants || [];
      const merged: Product = {
        ...existing,
        sku: typeof payload.sku === 'string' ? payload.sku.trim() : existing.sku,
        name: typeof payload.name === 'string' ? payload.name.trim() : existing.name,
        categoryId: typeof payload.categoryId === 'string' ? payload.categoryId : existing.categoryId,
        categoryName: typeof payload.categoryName === 'string' ? payload.categoryName : existing.categoryName,
        group: typeof payload.group === 'string' ? payload.group : existing.group,
        subCategory: typeof payload.subCategory === 'string' ? payload.subCategory : existing.subCategory,
        price: payload.price !== undefined ? Number(payload.price) : existing.price,
        compareAtPrice:
          payload.compareAtPrice !== undefined
            ? payload.compareAtPrice
              ? Number(payload.compareAtPrice)
              : undefined
            : existing.compareAtPrice,
        description:
          typeof payload.description === 'string' ? payload.description.trim() : existing.description,
        highlights: Array.isArray(payload.highlights)
          ? payload.highlights.filter((h) => typeof h === 'string' && h.trim().length > 0)
          : existing.highlights,
        specs: {
          ...existing.specs,
          ...(payload.specs || {}),
        },
        images: (Array.isArray(payload.images) ? payload.images : existing.images)
          .filter((u) => typeof u === 'string' && u.trim().length > 0)
          .slice(0, 5),
        variants: nextVariants,
        inStock: typeof payload.inStock === 'boolean' ? payload.inStock : existing.inStock,
        status:
          payload.status === 'Active' || payload.status === 'Out of Stock' || payload.status === 'Hidden'
            ? payload.status
            : existing.status,
        featured: typeof payload.featured === 'boolean' ? payload.featured : existing.featured,
        customizable:
          typeof payload.customizable === 'boolean' ? payload.customizable : existing.customizable,
        dispatchNote:
          typeof payload.dispatchNote === 'string' ? payload.dispatchNote.trim() : existing.dispatchNote,
      };

      const errors = validateProductPayload(merged);
      if (errors.length > 0) {
        res.status(400).json({ error: errors.join(' ') });
        return;
      }

      if (merged.inStock === false && merged.status === 'Active') {
        merged.status = 'Out of Stock';
      } else if (merged.inStock === true && merged.status === 'Out of Stock') {
        merged.status = 'Active';
      }

      db.products[idx] = merged;
      appendActivity(db, `Updated product: ${merged.name}`);
      await writeDb(db, ['products', 'activityLog']);
      res.json(merged);
    })
  );

  app.delete(
    '/api/products/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const target = db.products.find((p) => p.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      db.products = db.products.filter((p) => p.id !== req.params.id);
      appendActivity(db, `Deleted product: ${target.name}`);
      await writeDb(db, ['products', 'activityLog']);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/products/bulk',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { ids, action, categoryId } = req.body as {
        ids: string[];
        action: 'delete' | 'hide' | 'activate' | 'move-category';
        categoryId?: string;
      };
      if (!Array.isArray(ids) || ids.length === 0) {
        res.status(400).json({ error: 'No products selected.' });
        return;
      }
      const idSet = new Set(ids);

      if (action === 'delete') {
        db.products = db.products.filter((p) => !idSet.has(p.id));
        appendActivity(db, `Bulk deleted ${ids.length} product(s)`);
      } else if (action === 'hide') {
        db.products = db.products.map((p) => (idSet.has(p.id) ? { ...p, status: 'Hidden' } : p));
        appendActivity(db, `Hid ${ids.length} product(s) from storefront`);
      } else if (action === 'activate') {
        db.products = db.products.map((p) =>
          idSet.has(p.id) ? { ...p, status: 'Active', inStock: true } : p
        );
        appendActivity(db, `Activated ${ids.length} product(s)`);
      } else if (action === 'move-category' && categoryId) {
        const cat = db.categories.find((c) => c.id === categoryId);
        if (cat) {
          db.products = db.products.map((p) =>
            idSet.has(p.id)
              ? {
                  ...p,
                  categoryId: cat.id,
                  categoryName: cat.name,
                  subCategory: cat.name,
                  group: cat.group,
                }
              : p
          );
          appendActivity(db, `Moved ${ids.length} product(s) to ${cat.name}`);
        }
      }

      await writeDb(db, ['products', 'activityLog']);
      res.json(db.products);
    })
  );

  // ==========================================
  // CATEGORY GROUPS & OPEN CATEGORIES API
  // ==========================================
  app.get(
    '/api/category-groups',
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      res.json(db.categoryGroups);
    })
  );

  app.post(
    '/api/category-groups',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { name, subtitle, description, image } = req.body as Partial<CategoryGroupItem>;
      const cleanName = name?.trim();
      if (!cleanName) {
        res.status(400).json({ error: 'Category group name is required.' });
        return;
      }
      if (db.categoryGroups.some((g) => g.name.toLowerCase() === cleanName.toLowerCase())) {
        res.status(409).json({ error: `Category group "${cleanName}" already exists.` });
        return;
      }
      const baseSlug = slugify(cleanName) || `group-${Date.now()}`;
      const uniqueSlug = db.categoryGroups.some((g) => g.slug === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-3)}`
        : baseSlug;

      const created: CategoryGroupItem = {
        id: `grp-${Date.now()}`,
        name: cleanName,
        slug: uniqueSlug,
        subtitle: subtitle?.trim() || 'Handcrafted Studio Collection',
        description:
          description?.trim() || `Explore handmade creations & supplies under ${cleanName}.`,
        image: image?.trim() || db.siteContent.heroImage,
      };
      db.categoryGroups.push(created);
      appendActivity(db, `Created category group: ${created.name}`);
      await writeDb(db, ['categoryGroups', 'activityLog']);
      res.status(201).json(created);
    })
  );

  app.put(
    '/api/category-groups/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const idx = db.categoryGroups.findIndex((g) => g.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Category group not found.' });
        return;
      }
      const current = db.categoryGroups[idx];
      const nextName = req.body.name ? String(req.body.name).trim() : current.name;
      if (!nextName) {
        res.status(400).json({ error: 'Category group name cannot be empty.' });
        return;
      }
      if (
        db.categoryGroups.some(
          (g) => g.id !== current.id && g.name.toLowerCase() === nextName.toLowerCase()
        )
      ) {
        res.status(409).json({ error: `Category group "${nextName}" already exists.` });
        return;
      }
      const nextSlug = req.body.name ? slugify(nextName) || current.slug : current.slug;
      const updated: CategoryGroupItem = {
        ...current,
        name: nextName,
        slug: nextSlug,
        subtitle:
          req.body.subtitle !== undefined ? String(req.body.subtitle).trim() : current.subtitle,
        description:
          req.body.description !== undefined
            ? String(req.body.description).trim()
            : current.description,
        image: req.body.image ? String(req.body.image).trim() : current.image,
      };
      db.categoryGroups[idx] = updated;

      if (current.name !== updated.name) {
        db.categories = db.categories.map((c) =>
          c.group === current.name ? { ...c, group: updated.name } : c
        );
        db.products = db.products.map((p) =>
          p.group === current.name ? { ...p, group: updated.name } : p
        );
      }
      if (updated.id === 'grp-finished') {
        db.siteContent.finishedCategoryTitle = updated.name;
        db.siteContent.finishedCategoryDesc = updated.description;
        if (updated.image) db.siteContent.finishedCategoryImage = updated.image;
      } else if (updated.id === 'grp-raw') {
        db.siteContent.rawCategoryTitle = updated.name;
        db.siteContent.rawCategoryDesc = updated.description;
        if (updated.image) db.siteContent.rawCategoryImage = updated.image;
      }

      appendActivity(db, `Updated category group "${current.name}" → "${updated.name}"`);
      await writeDb(db, ['categoryGroups', 'categories', 'products', 'siteContent', 'activityLog']);
      res.json(updated);
    })
  );

  app.delete(
    '/api/category-groups/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const target = db.categoryGroups.find((g) => g.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Category group not found.' });
        return;
      }
      const assignedCategories = db.categories.filter((c) => c.group === target.name);
      if (assignedCategories.length > 0) {
        res.status(400).json({
          error: `Cannot delete "${target.name}" while ${assignedCategories.length} category(s) belong to it. Reassign or delete those categories first.`,
        });
        return;
      }
      db.categoryGroups = db.categoryGroups.filter((g) => g.id !== req.params.id);
      appendActivity(db, `Deleted category group: ${target.name}`);
      await writeDb(db, ['categoryGroups', 'activityLog']);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/categories',
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      res.json(db.categories);
    })
  );

  app.post(
    '/api/categories',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { name, group, description, image } = req.body as Partial<Category>;
      if (!name || !name.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const cleanName = name.trim();
      const cleanGroup = group && group.trim() ? group.trim() : db.categoryGroups[0]?.name || 'Finished Products';
      const baseSlug = slugify(cleanName) || `cat-${Date.now()}`;
      const uniqueSlug = db.categories.some((c) => c.slug === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-3)}`
        : baseSlug;

      const newCat: Category = {
        id: `cat-${Date.now()}`,
        name: cleanName,
        slug: uniqueSlug,
        group: cleanGroup,
        description: description?.trim() || `Explore handmade ${cleanName.toLowerCase()} creations.`,
        image: image?.trim() || db.siteContent.heroImage,
      };
      db.categories.push(newCat);
      if (!db.categoryGroups.some((g) => g.name.toLowerCase() === cleanGroup.toLowerCase())) {
        db.categoryGroups.push({
          id: `grp-${Date.now()}`,
          name: cleanGroup,
          slug: slugify(cleanGroup) || `group-${Date.now()}`,
          subtitle: 'Curated Studio Collection',
          description: `Explore creations and supplies under ${cleanGroup}.`,
          image: newCat.image,
        });
      }
      appendActivity(db, `Created category: ${newCat.name} (${newCat.group})`);
      await writeDb(db, ['categories', 'categoryGroups', 'activityLog']);
      res.status(201).json(newCat);
    })
  );

  app.put(
    '/api/categories/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const idx = db.categories.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      const oldName = db.categories[idx].name;
      const cleanGroup = req.body.group ? String(req.body.group).trim() : db.categories[idx].group;
      const updated: Category = {
        ...db.categories[idx],
        ...req.body,
        name: req.body.name ? String(req.body.name).trim() : db.categories[idx].name,
        group: cleanGroup,
        slug: req.body.name ? slugify(req.body.name) : db.categories[idx].slug,
      };
      db.categories[idx] = updated;
      if (!db.categoryGroups.some((g) => g.name.toLowerCase() === cleanGroup.toLowerCase())) {
        db.categoryGroups.push({
          id: `grp-${Date.now()}`,
          name: cleanGroup,
          slug: slugify(cleanGroup) || `group-${Date.now()}`,
          subtitle: 'Curated Studio Collection',
          description: `Explore creations and supplies under ${cleanGroup}.`,
          image: updated.image || db.siteContent.heroImage,
        });
      }
      db.products = db.products.map((p) =>
        p.categoryId === updated.id
          ? { ...p, categoryName: updated.name, subCategory: updated.name, group: updated.group }
          : p
      );
      appendActivity(db, `Updated category "${oldName}" → "${updated.name}"`);
      await writeDb(db, ['categories', 'categoryGroups', 'products', 'activityLog']);
      res.json(updated);
    })
  );

  app.delete(
    '/api/categories/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const target = db.categories.find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      db.categories = db.categories.filter((c) => c.id !== req.params.id);
      db.products = db.products.map((p) =>
        p.categoryId === req.params.id
          ? { ...p, categoryId: 'uncategorized', categoryName: 'Uncategorized', subCategory: 'Uncategorized' }
          : p
      );
      appendActivity(db, `Deleted category: ${target.name}`);
      await writeDb(db, ['categories', 'products', 'activityLog']);
      res.json({ ok: true });
    })
  );

  // ==========================================
  // ORDERS API (with automated Resend Emails)
  // ==========================================
  app.post(
    '/api/orders',
    publicWriteRateLimit,
    requireCustomer,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const custSession = verifyCustomerToken(req)!;
      const {
        items,
        customerName,
        customerPhone,
        customerEmail,
        shippingAddress,
        whatsappMessage,
        deviceType,
      } = req.body as Partial<Order>;

      if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
        res.status(400).json({ error: 'Please include between 1 and 50 items to place an order.' });
        return;
      }

      const signedInCust = db.customers.find((c) => c.id === custSession.customerId);
      if (!signedInCust) {
        res.status(401).json({ error: 'Customer account not found. Please verify via OTP again.' });
        return;
      }
      if (signedInCust.status === 'Blocked') {
        res.status(403).json({ error: 'This account is restricted from placing orders.' });
        return;
      }

      const productImages: Record<string, string> = {};
      for (const prod of db.products) {
        if (prod.images?.[0]) {
          productImages[prod.id] = prod.images[0];
        }
      }

      // Server-authoritative item lookup & pricing (never trust client price)
      const safeItems: Order['items'] = [];
      for (const item of items) {
        const productId = String(item.productId || '').trim();
        const product = db.products.find((p) => p.id === productId);
        if (!product) {
          res.status(400).json({ error: 'One or more products in your bag are no longer available.' });
          return;
        }
        const qty = Math.min(50, Math.max(1, Math.floor(Number(item.quantity || 1))));
        const requestedVariantId = typeof item.variantId === 'string' ? item.variantId.trim() : '';
        const matchedVariant = requestedVariantId
          ? (product.variants || []).find((v) => v.id === requestedVariantId)
          : undefined;
        const unitPrice = matchedVariant ? matchedVariant.price : product.price;
        safeItems.push({
          productId: product.id,
          name: product.name,
          variantId: matchedVariant?.id || undefined,
          variantLabel: matchedVariant?.label || undefined,
          price: Math.max(0, Number(unitPrice)),
          quantity: qty,
          image: product.images?.[0] || productImages[product.id] || undefined,
          customNote:
            typeof item.customNote === 'string' ? item.customNote.trim().slice(0, 400) || undefined : undefined,
        });
      }

      const authoritativeTotal = safeItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber: generateOrderNumber(db.orders.length),
        createdAt: new Date().toISOString(),
        customerId: signedInCust.id,
        customerName: customerName?.trim().slice(0, 80) || signedInCust.name || 'Customer',
        customerPhone: customerPhone?.trim().slice(0, 20) || signedInCust.phone || '',
        customerEmail:
          (customerEmail?.trim() || signedInCust.email || '').toLowerCase().slice(0, 120),
        shippingAddress:
          shippingAddress?.trim().slice(0, 400) ||
          (signedInCust.address
            ? `${signedInCust.address}, ${signedInCust.city} ${signedInCust.pincode}`.trim()
            : ''),
        items: safeItems,
        totalAmount: authoritativeTotal,
        status: 'New',
        deviceType: deviceType === 'Mobile' ? 'Mobile' : 'Desktop',
        whatsappMessage: typeof whatsappMessage === 'string' ? whatsappMessage.slice(0, 2000) : '',
        internalNotes: '',
      };

      signedInCust.lastOrderAt = newOrder.createdAt;
      if (newOrder.customerPhone && !signedInCust.phone) {
        signedInCust.phone = newOrder.customerPhone;
      }

      db.orders.unshift(newOrder);
      appendActivity(
        db,
        `New order placed ${newOrder.orderNumber} (₹${newOrder.totalAmount})`
      );

      const reqHost = req.get('host') || 'kartiki-resinartist-studio.vercel.app';
      const reqProto =
        (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
      const storeUrl = `${reqProto}://${reqHost}`;

      let receiptAttachments: Array<{ filename: string; content: string }> | undefined;
      try {
        const itemImageDataUrls = await loadOrderItemImageDataUrls(newOrder, productImages);
        const pdf = await generateOrderPdfBytes(newOrder, {
          siteContent: db.siteContent,
          upiId: db.siteContent.upiId,
          upiPayeeName: db.siteContent.upiPayeeName,
          logoDataUrl: loadBrandLogoDataUrl(),
          productImages,
          itemImageDataUrls,
        });
        receiptAttachments = [{ filename: pdf.filename, content: pdf.base64 }];
      } catch (err) {
        console.error('[Order PDF] Failed to generate receipt PDF for initial order email:', err);
      }

      const confMail = buildOrderConfirmationEmail(newOrder, {
        siteContent: db.siteContent,
        storeUrl,
        productImages,
        upiId: db.siteContent.upiId,
        upiPayeeName: db.siteContent.upiPayeeName,
      });

      const studioEmail = (db.siteContent.email || 'kartikiresinartist31@gmail.com').trim();
      let customerEmailLog: EmailLog | null = null;
      if (newOrder.customerEmail) {
        customerEmailLog = await sendStudioEmail(db, {
          to: newOrder.customerEmail,
          subject: confMail.subject,
          html: confMail.html,
          text: confMail.text,
          type: 'order-confirmation',
          attachments: receiptAttachments,
        });
      }

      // Send studio alert copy (avoid duplicate if customer used the studio's own email)
      const isSameEmail =
        Boolean(newOrder.customerEmail) &&
        (newOrder.customerEmail || '').trim().toLowerCase() === studioEmail.toLowerCase();
      if (!isSameEmail) {
        await sendStudioEmail(db, {
          to: studioEmail,
          subject: `[Studio Alert] ${confMail.subject}`,
          html: confMail.html,
          text: confMail.text,
          type: 'order-confirmation',
          attachments: receiptAttachments,
        });
      }

      const orderSlices: DbSlice[] = signedInCust
        ? ['orders', 'customers', 'emailLogs', 'activityLog']
        : ['orders', 'emailLogs', 'activityLog'];
      await writeDb(db, orderSlices);
      res.status(201).json({
        ...newOrder,
        receiptEmailStatus: customerEmailLog ? customerEmailLog.status : 'missing',
        receiptEmailError:
          customerEmailLog && customerEmailLog.status !== 'sent'
            ? customerEmailLog.errorMessage
            : undefined,
      });
    })
  );

  app.get(
    '/api/orders',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      res.json(db.orders);
    })
  );

  app.put(
    '/api/orders/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const idx = db.orders.findIndex((o) => o.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const previousStatus = db.orders[idx].status;
      const nextPatch: Partial<Order> = {};
      if (req.body?.status !== undefined) {
        const candidateStatus = String(req.body.status) as Order['status'];
        if (!VALID_ORDER_STATUSES.has(candidateStatus)) {
          res.status(400).json({ error: 'Invalid order status.' });
          return;
        }
        nextPatch.status = candidateStatus;
      }
      if (typeof req.body?.internalNotes === 'string') {
        nextPatch.internalNotes = req.body.internalNotes.trim().slice(0, 1000);
      }
      db.orders[idx] = { ...db.orders[idx], ...nextPatch };
      const updatedOrder = db.orders[idx];

      appendActivity(db, `Updated order ${updatedOrder.orderNumber} → ${updatedOrder.status}`);

      if (
        updatedOrder.customerEmail &&
        ((nextPatch.status !== undefined && nextPatch.status !== previousStatus) || Boolean(req.body?.sendEmail))
      ) {
        const statusMail = buildOrderStatusEmail(updatedOrder);
        await sendStudioEmail(db, {
          to: updatedOrder.customerEmail,
          subject: statusMail.subject,
          html: statusMail.html,
          text: statusMail.text,
          type: 'order-status',
        });
      }

      await writeDb(db, ['orders', 'emailLogs', 'activityLog']);
      res.json(updatedOrder);
    })
  );

  app.delete(
    '/api/orders/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const target = db.orders.find((o) => o.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      db.orders = db.orders.filter((o) => o.id !== req.params.id);
      appendActivity(db, `Deleted order ${target.orderNumber}`);
      await writeDb(db, ['orders', 'activityLog']);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/admin/orders/:id/send-payment-pdf',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const order = db.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const targetEmail = String(req.body?.email || order.customerEmail || '').trim();
      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        res.status(400).json({ error: 'A valid recipient email address is required.' });
        return;
      }
      const customNote =
        typeof req.body?.customNote === 'string' ? req.body.customNote.trim().slice(0, 800) : undefined;

      const productImages: Record<string, string> = {};
      for (const prod of db.products) {
        if (prod.images?.[0]) {
          productImages[prod.id] = prod.images[0];
        }
      }

      const reqHost = req.get('host') || 'kartiki-resinartist-studio.vercel.app';
      const reqProto =
        (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
      const storeUrl = `${reqProto}://${reqHost}`;

      const itemImageDataUrls = await loadOrderItemImageDataUrls(order, productImages);
      const pdf = await generateOrderPdfBytes(order, {
        siteContent: db.siteContent,
        upiId: db.siteContent.upiId,
        upiPayeeName: db.siteContent.upiPayeeName,
        logoDataUrl: loadBrandLogoDataUrl(),
        productImages,
        itemImageDataUrls,
      });

      const paymentMail = buildPaymentPdfEmail(order, {
        siteContent: db.siteContent,
        storeUrl,
        productImages,
        upiId: db.siteContent.upiId,
        upiPayeeName: db.siteContent.upiPayeeName,
        qrDataUrl: pdf.qrDataUrl,
        customNote,
      });

      const emailLog = await sendStudioEmail(db, {
        to: targetEmail,
        subject: paymentMail.subject,
        html: paymentMail.html,
        text: paymentMail.text,
        type: 'payment-pdf',
        attachments: [
          {
            filename: pdf.filename,
            content: pdf.base64,
          },
        ],
      });

      appendActivity(
        db,
        `Sent payment PDF (${pdf.filename}) for ${order.orderNumber} to ${targetEmail}`
      );
      await writeDb(db, ['emailLogs', 'activityLog']);

      res.json({
        ok: true,
        emailLog,
        pdfFilename: pdf.filename,
        upiConfigured: Boolean(pdf.upiUri),
      });
    })
  );

  // ==========================================
  // ADMIN CUSTOMER MANAGEMENT API
  // ==========================================
  app.get(
    '/api/admin/customers',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      const enriched = db.customers.map((c) => {
        const custOrders = db.orders.filter(
          (o) =>
            o.customerId === c.id ||
            (o.customerEmail && o.customerEmail.toLowerCase() === c.email.toLowerCase()) ||
            (o.customerPhone && c.phone && o.customerPhone.replace(/\D/g, '') === c.phone.replace(/\D/g, ''))
        );
        const totalSpent = custOrders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + o.totalAmount, 0);
        return {
          ...sanitizeCustomer(c),
          orderCount: custOrders.length,
          totalSpent,
          orders: custOrders,
        };
      });
      res.json(enriched);
    })
  );

  app.put(
    '/api/admin/customers/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const idx = db.customers.findIndex((c) => c.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const allowedPatch: Partial<StoredCustomer> = {};
      if (typeof req.body.name === 'string') allowedPatch.name = req.body.name.trim();
      if (typeof req.body.phone === 'string') allowedPatch.phone = req.body.phone.trim();
      if (typeof req.body.address === 'string') allowedPatch.address = req.body.address.trim();
      if (typeof req.body.city === 'string') allowedPatch.city = req.body.city.trim();
      if (typeof req.body.pincode === 'string') allowedPatch.pincode = req.body.pincode.trim();
      if (typeof req.body.notes === 'string') allowedPatch.notes = req.body.notes.trim();
      if (req.body.status === 'Active' || req.body.status === 'Blocked') {
        allowedPatch.status = req.body.status;
      }

      db.customers[idx] = { ...db.customers[idx], ...allowedPatch };
      appendActivity(db, `Updated customer profile: ${db.customers[idx].name}`);
      await writeDb(db, ['customers', 'activityLog']);
      res.json(sanitizeCustomer(db.customers[idx]));
    })
  );

  app.delete(
    '/api/admin/customers/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const target = db.customers.find((c) => c.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      db.customers = db.customers.filter((c) => c.id !== req.params.id);
      appendActivity(db, `Deleted customer account: ${target.name}`);
      await writeDb(db, ['customers', 'activityLog']);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/admin/customers/:id/email',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const customer = db.customers.find((c) => c.id === req.params.id);
      if (!customer) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      const subject = String(req.body?.subject || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!subject || !message) {
        res.status(400).json({ error: 'Subject and message body are required.' });
        return;
      }

      const safeBody = message
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>');

      const html = `<div style="font-family:Arial,sans-serif;padding:24px;background:#FCF8FA;">
        <div style="max-width:580px;margin:0 auto;background:#fff;border:1px solid #EBDCE6;border-radius:14px;overflow:hidden;">
          <div style="background:#4A154B;color:#fff;padding:22px 26px;">
            <p style="margin:0;color:#E5CE8E;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Kartiki ResinArt Studio</p>
            <h2 style="margin:6px 0 0;font-family:Georgia,serif;">${subject.replace(/</g, '&lt;')}</h2>
          </div>
          <div style="padding:24px 26px;font-size:14px;line-height:1.6;color:#241426;">
            <p>Hi <strong>${customer.name.replace(/</g, '&lt;')}</strong>,</p>
            <p>${safeBody}</p>
            <p style="margin-top:20px;color:#6B576D;font-size:12px;">Warm regards,<br/>Kartiki ResinArt Studio · +919226615459</p>
          </div>
        </div>
      </div>`;

      const log = await sendStudioEmail(db, {
        to: customer.email,
        subject,
        html,
        text: `Hi ${customer.name},\n\n${message}\n\nKartiki ResinArt Studio (+919226615459)`,
        type: 'custom-admin',
      });
      appendActivity(db, `Sent studio email "${subject}" to ${customer.email}`);
      await writeDb(db, ['emailLogs', 'activityLog']);
      res.json(log);
    })
  );

  // ==========================================
  // SITE CONTENT / OFFERS / LIVE EDIT CMS API
  // ==========================================
  app.get(
    '/api/site-content',
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
      const db = await readDb();
      res.json(db.siteContent);
    })
  );

  app.put(
    '/api/site-content',
    requireAdmin,
    asyncHandler(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
      const db = await readDb();
      db.siteContent = { ...db.siteContent, ...req.body };
      appendActivity(db, 'Updated website content, offers & branding');
      await writeDb(db, ['siteContent', 'activityLog']);
      res.json(db.siteContent);
    })
  );

  // ==========================================
  // CLOUDINARY MEDIA UPLOAD API (Images + Videos into kartiki-resinart/*)
  // ==========================================
  app.post('/api/upload', requireAdmin, async (req, res) => {
    try {
      const { filename, dataUrl, folder } = req.body as {
        filename?: string;
        dataUrl?: string;
        folder?: string;
      };
      if (!dataUrl || (!dataUrl.startsWith('data:image/') && !dataUrl.startsWith('data:video/'))) {
        res.status(400).json({ error: 'Invalid media payload. Please select an image or video file.' });
        return;
      }

      const isVideo = dataUrl.startsWith('data:video/');
      const resourceType = isVideo ? 'video' : 'image';
      const cloudinaryFolder = resolveCloudinaryFolder(folder);

      const matches = dataUrl.match(/^data:((?:image|video)\/([a-zA-Z0-9+.-]+));base64,(.+)$/);
      if (!matches) {
        res.status(400).json({ error: 'Malformed base64 media payload.' });
        return;
      }

      const mimeType = matches[1];
      const extRaw = matches[2].toLowerCase();
      const buffer = Buffer.from(matches[3], 'base64');
      const maxBytes = isVideo ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
      if (buffer.length > maxBytes) {
        res.status(400).json({
          error: isVideo ? 'Video must be 25 MB or smaller.' : 'Image must be 8 MB or smaller.',
        });
        return;
      }

      // Direct Cloudinary Signed Upload when credentials are set in environment variables
      if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET) {
        const timestamp = Math.floor(Date.now() / 1000);
        const signatureBase = `folder=${cloudinaryFolder}&timestamp=${timestamp}${CLOUDINARY_API_SECRET}`;
        const signature = crypto.createHash('sha1').update(signatureBase).digest('hex');

        const safeExt =
          extRaw === 'jpeg'
            ? 'jpg'
            : extRaw === 'quicktime'
              ? 'mov'
              : extRaw.replace(/[^a-z0-9]/g, '') || 'png';
        const uploadName = filename?.trim() || `upload-${Date.now()}.${safeExt}`;
        const fileBlob = new Blob([buffer], { type: mimeType });

        const form = new FormData();
        form.append('file', fileBlob, uploadName);
        form.append('api_key', CLOUDINARY_API_KEY);
        form.append('timestamp', String(timestamp));
        form.append('folder', cloudinaryFolder);
        form.append('signature', signature);

        const cloudRes = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/${resourceType}/upload`,
          {
            method: 'POST',
            body: form,
          }
        );

        const cloudBody = (await cloudRes.json().catch(() => ({}))) as {
          secure_url?: string;
          public_id?: string;
          error?: { message?: string };
        };

        if (cloudRes.ok && cloudBody.secure_url) {
          res.status(201).json({
            url: cloudBody.secure_url,
            publicId: cloudBody.public_id,
            folder: cloudinaryFolder,
            storage: 'cloudinary',
            mediaType: resourceType,
          });
          return;
        }

        const errMsg = cloudBody?.error?.message || `Cloudinary HTTP ${cloudRes.status}`;
        console.error('Cloudinary upload error:', errMsg);
        res.status(502).json({
          error: `Cloudinary upload failed: ${errMsg}`,
        });
        return;
      }

      // Safe local folder fallback preserving the same structured folder hierarchy
      const subfolder = cloudinaryFolder.split('/')[1] || 'products';
      const targetDir = path.resolve(UPLOAD_DIR, subfolder);
      if (!targetDir.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload folder.' });
        return;
      }
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

      const ext = extRaw === 'jpeg' ? 'jpg' : extRaw === 'quicktime' ? 'mov' : extRaw.replace(/[^a-z0-9]/g, '') || 'png';
      const safeName = `${slugify((filename || 'upload').replace(/\.[^.]+$/, ''))}-${Date.now()}.${ext}`;
      const filePath = path.resolve(targetDir, safeName);
      if (!filePath.startsWith(targetDir + path.sep)) {
        res.status(400).json({ error: 'Invalid filename.' });
        return;
      }
      fs.writeFileSync(filePath, buffer);
      res.status(201).json({
        url: `/uploads/${subfolder}/${safeName}`,
        folder: cloudinaryFolder,
        storage: 'local',
        mediaType: resourceType,
      });
    } catch {
      res.status(500).json({ error: 'Failed to store uploaded media.' });
    }
  });

  // ==========================================
  // CONTACT INQUIRIES, RESTOCK & ADMIN OVERVIEW
  // ==========================================
  app.post(
    '/api/contact',
    publicWriteRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { name, phone, email, message } = req.body as Partial<ContactMessage>;
      if (!name?.trim() || !phone?.trim() || !message?.trim()) {
        res.status(400).json({ error: 'Name, phone, and message are required.' });
        return;
      }
      const newMsg: ContactMessage = {
        id: `msg-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        email: email?.trim() || '',
        message: message.trim(),
        createdAt: new Date().toISOString(),
        read: false,
      };
      db.messages.unshift(newMsg);
      appendActivity(db, `Received contact inquiry from ${newMsg.name}`);

      const inquiryMail = buildContactInquiryEmail({
        name: newMsg.name,
        phone: newMsg.phone,
        email: newMsg.email,
        message: newMsg.message,
      });
      await sendStudioEmail(db, {
        to: db.siteContent.email || 'kartikiresinartist31@gmail.com',
        subject: inquiryMail.subject,
        html: inquiryMail.html,
        text: inquiryMail.text,
        type: 'contact-inquiry',
      });

      await writeDb(db, ['messages', 'emailLogs', 'activityLog']);
      res.status(201).json(newMsg);
    })
  );

  app.post(
    '/api/notify-stock',
    publicWriteRateLimit,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { productId, productName, contact } = req.body as Partial<StockNotification>;
      if (!productId || !contact?.trim()) {
        res.status(400).json({ error: 'Phone or email is required for restock alerts.' });
        return;
      }
      const entry: StockNotification = {
        id: `stk-${Date.now()}`,
        productId,
        productName: productName || 'Product',
        contact: contact.trim(),
        createdAt: new Date().toISOString(),
      };
      db.stockNotifications.unshift(entry);
      appendActivity(db, `Restock alert requested for ${entry.productName}`);
      await writeDb(db, ['stockNotifications', 'activityLog']);
      res.status(201).json(entry);
    })
  );

  app.post(
    '/api/admin/notify-restock/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const entry = db.stockNotifications.find((s) => s.id === req.params.id);
      if (!entry) {
        res.status(404).json({ error: 'Notification request not found.' });
        return;
      }
      if (!entry.contact.includes('@')) {
        res.status(400).json({ error: 'Subscriber provided a phone number — message them via WhatsApp.' });
        return;
      }
      const product = db.products.find((p) => p.id === entry.productId);
      const mail = buildRestockAlertEmail(entry.productName, product?.slug || '');
      const log = await sendStudioEmail(db, {
        to: entry.contact,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        type: 'restock-alert',
      });
      appendActivity(db, `Sent restock alert email to ${entry.contact} for ${entry.productName}`);
      await writeDb(db, ['emailLogs', 'activityLog']);
      res.json(log);
    })
  );

  app.get(
    '/api/admin/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const db = await readDb();
      const { apiKey, sender } = getResendConfig(db.siteContent.brandName || 'Kartiki ResinArt Studio');
      res.json({
        orders: db.orders,
        customersCount: db.customers.length,
        messages: db.messages,
        stockNotifications: db.stockNotifications,
        activityLog: db.activityLog,
        emailLogs: db.emailLogs,
        integrations: {
          cloudinaryConfigured: Boolean(
            CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET
          ),
          cloudinaryCloudName: CLOUDINARY_CLOUD_NAME || 'kartikiresinartist (awaiting Secrets)',
          resendConfigured: Boolean(apiKey),
          resendFromEmail: sender.from,
          resendFromSource: sender.source,
          resendFromWarning: sender.warning,
          databaseConfigured: Boolean(DATABASE_URL),
          databaseProvider: DATABASE_URL ? 'neon-postgres' : IS_VERCEL ? 'vercel-tmp' : 'local-json',
        },
      });
    })
  );

  app.post(
    '/api/admin/email/test',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const targetEmail = String(req.body?.to || db.siteContent.email || '').trim();
      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        res.status(400).json({ error: 'Please enter a valid recipient email address.' });
        return;
      }
      const { sender } = getResendConfig(db.siteContent.brandName || 'Kartiki ResinArt Studio');
      const mail = buildWelcomeEmail('Test Recipient', targetEmail);
      const emailLog = await sendStudioEmail(db, {
        to: targetEmail,
        subject: `[Test Email] ${db.siteContent.brandName || 'Kartiki ResinArt Studio'} Mail Check`,
        html: mail.html,
        text: `This is a test email from ${db.siteContent.brandName || 'Kartiki ResinArt Studio'} sent via ${sender.from}.`,
        type: 'custom-admin',
      });
      await writeDb(db, ['emailLogs']);
      res.json({
        ok: emailLog.status === 'sent',
        emailLog,
        fromEmail: sender.from,
        fromSource: sender.source,
        fromWarning: sender.warning,
      });
    })
  );

  app.put(
    '/api/admin/messages/:id/read',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const msg = db.messages.find((m) => m.id === req.params.id);
      if (msg) {
        msg.read = true;
        await writeDb(db, ['messages']);
      }
      res.json({ ok: true });
    })
  );

  // SEO endpoints
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /k-admin\nSitemap: /sitemap.xml\n`);
  });

  app.get(
    '/sitemap.xml',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const host = `${req.protocol}://${req.get('host')}`;
      const staticRoutes = [
        '/',
        '/shop',
        '/about',
        '/contact',
        '/account',
        '/privacy-policy',
        '/refund-policy',
        '/terms',
      ];
      const productRoutes = db.products
        .filter((p) => p.status !== 'Hidden')
        .map((p) => `/product/${p.slug}`);
      const urls = [...staticRoutes, ...productRoutes]
        .map((u) => `<url><loc>${host}${u}</loc><changefreq>weekly</changefreq></url>`)
        .join('');
      res.type('application/xml').send(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
      );
    })
  );

  // Sanitized error handler for async database and API operations
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('API Error:', err instanceof Error ? err.message : err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'A server error occurred while processing your request.' });
      }
    }
  );

  return app;
}

export const app = createApiApp();
export default app;

async function startServer() {
  // Vite dev middleware or static production dist (skipped on Vercel serverless)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kartiki ResinArt Studio running on http://localhost:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startServer();
}
