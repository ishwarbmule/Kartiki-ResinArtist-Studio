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
  generateOrderNumber,
  resolveCloudinaryFolder,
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
const ADMIN_DEFAULT_PASSWORD = process.env.ADMIN_PASSWORD || 'ResinArt@2026';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (IS_VERCEL
    ? crypto.createHash('sha256').update(`${__dirname}:${ADMIN_DEFAULT_PASSWORD}`).digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const cleanEnv = (v?: string) => (v || '').trim().replace(/^["']|["']$/g, '');
const DATABASE_URL = cleanEnv(process.env.DATABASE_URL);
const CLOUDINARY_CLOUD_NAME = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME);
const CLOUDINARY_API_KEY = cleanEnv(process.env.CLOUDINARY_API_KEY);
const CLOUDINARY_API_SECRET = cleanEnv(process.env.CLOUDINARY_API_SECRET);
const RESEND_API_KEY = cleanEnv(process.env.RESEND_API_KEY);
const RESEND_FROM_EMAIL =
  cleanEnv(process.env.RESEND_FROM_EMAIL) || 'Kartiki ResinArt Studio <onboarding@resend.dev>';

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

  if (RESEND_API_KEY && cleanTo) {
    try {
      const payload: Record<string, unknown> = {
        from: RESEND_FROM_EMAIL,
        to: [cleanTo],
        reply_to: db.siteContent.email || 'kartikiresinartist31@gmail.com',
        subject: params.subject,
        html: params.html,
        text: params.text,
      };
      if (Array.isArray(params.attachments) && params.attachments.length > 0) {
        payload.attachments = params.attachments;
      }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        logEntry.status = 'sent';
      } else {
        const errText = await response.text();
        logEntry.status = 'failed';
        logEntry.errorMessage = errText.slice(0, 220);
      }
    } catch (err) {
      logEntry.status = 'failed';
      logEntry.errorMessage = err instanceof Error ? err.message : 'Network error sending email';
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
  app.post(
    '/api/auth/login',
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
      } else {
        valid = passwordInput === ADMIN_DEFAULT_PASSWORD;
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
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const emailInput = String(req.body?.email || '').trim().toLowerCase();
      if (ADMIN_EMAILS.has(emailInput)) {
        const code = String(Math.floor(100000 + Math.random() * 900000));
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
  // CUSTOMER ACCOUNT & PASSWORD RESET ROUTES
  // ==========================================
  app.post(
    '/api/customer/register',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const { name, email, phone, password, address, city, pincode } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const errs = validateCustomerRegistration({
        name: String(name || ''),
        email: cleanEmail,
        phone: String(phone || ''),
        password: String(password || ''),
      });
      if (errs.length > 0) {
        res.status(400).json({ error: errs.join(' ') });
        return;
      }

      if (db.customers.some((c) => c.email.toLowerCase() === cleanEmail)) {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const newCustomer: StoredCustomer = {
        id: `cust-${Date.now()}`,
        name: String(name).trim(),
        email: cleanEmail,
        phone: String(phone).trim(),
        address: String(address || '').trim(),
        city: String(city || '').trim(),
        pincode: String(pincode || '').trim(),
        status: 'Active',
        notes: '',
        createdAt: new Date().toISOString(),
        salt,
        passwordHash: hashSecret(String(password), salt),
      };

      db.customers.unshift(newCustomer);

      const welcomeMail = buildWelcomeEmail(newCustomer.name, newCustomer.email);
      await sendStudioEmail(db, {
        to: newCustomer.email,
        subject: welcomeMail.subject,
        html: welcomeMail.html,
        text: welcomeMail.text,
        type: 'welcome',
      });

      appendActivity(db, `New customer registered: ${newCustomer.name} (${newCustomer.email})`);
      await writeDb(db, ['customers', 'emailLogs', 'activityLog']);

      const token = issueCustomerToken(newCustomer.id, newCustomer.email);
      res.status(201).json({ token, customer: sanitizeCustomer(newCustomer) });
    })
  );

  app.post(
    '/api/customer/login',
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      const customer = db.customers.find((c) => c.email.toLowerCase() === cleanEmail);
      if (!customer || !customer.passwordHash || !customer.salt) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (customer.status === 'Blocked') {
        res.status(403).json({
          error: 'This account is currently restricted. Please contact +919226615459 on WhatsApp.',
        });
        return;
      }
      if (!verifySecret(password, customer.salt, customer.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = issueCustomerToken(customer.id, customer.email);
      res.json({ token, customer: sanitizeCustomer(customer) });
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
      const merged: Product = {
        ...db.products[idx],
        ...payload,
        specs: {
          ...db.products[idx].specs,
          ...(payload.specs || {}),
        },
        images: (payload.images ?? db.products[idx].images).filter((u) => u.trim().length > 0).slice(0, 5),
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
    asyncHandler(async (req, res) => {
      const db = await readDb();
      const custSession = verifyCustomerToken(req);
      const {
        items,
        customerName,
        customerPhone,
        customerEmail,
        shippingAddress,
        whatsappMessage,
        deviceType,
      } = req.body as Partial<Order>;

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'At least one item is required to place an order.' });
        return;
      }

      const signedInCust = custSession
        ? db.customers.find((c) => c.id === custSession.customerId)
        : undefined;

      const productImages: Record<string, string> = {};
      for (const prod of db.products) {
        if (prod.images?.[0]) {
          productImages[prod.id] = prod.images[0];
        }
      }

      const safeItems = items.map((item) => {
        const rawImg = typeof item.image === 'string' ? item.image.trim() : '';
        const isSafeImg =
          rawImg.startsWith('https://') ||
          rawImg.startsWith('http://') ||
          rawImg.startsWith('/');
        return {
          productId: String(item.productId || ''),
          name: String(item.name || 'Item'),
          price: Math.max(0, Number(item.price || 0)),
          quantity: Math.max(1, Math.floor(Number(item.quantity || 1))),
          image: isSafeImg ? rawImg : productImages[item.productId] || undefined,
          customNote: typeof item.customNote === 'string' ? item.customNote.trim() || undefined : undefined,
        };
      });

      const authoritativeTotal = safeItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber: generateOrderNumber(db.orders.length),
        createdAt: new Date().toISOString(),
        customerId: signedInCust?.id,
        customerName: customerName?.trim() || signedInCust?.name || 'WhatsApp Customer',
        customerPhone: customerPhone?.trim() || signedInCust?.phone || '',
        customerEmail: customerEmail?.trim() || signedInCust?.email || '',
        shippingAddress:
          shippingAddress?.trim() ||
          (signedInCust?.address
            ? `${signedInCust.address}, ${signedInCust.city} ${signedInCust.pincode}`.trim()
            : ''),
        items: safeItems,
        totalAmount: authoritativeTotal,
        status: 'New',
        deviceType: deviceType === 'Mobile' ? 'Mobile' : 'Desktop',
        whatsappMessage: whatsappMessage || '',
        internalNotes: '',
      };

      if (signedInCust) {
        signedInCust.lastOrderAt = newOrder.createdAt;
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

      const confMail = buildOrderConfirmationEmail(newOrder, {
        siteContent: db.siteContent,
        storeUrl,
        productImages,
        upiId: db.siteContent.upiId,
        upiPayeeName: db.siteContent.upiPayeeName,
      });
      if (newOrder.customerEmail) {
        await sendStudioEmail(db, {
          to: newOrder.customerEmail,
          subject: confMail.subject,
          html: confMail.html,
          text: confMail.text,
          type: 'order-confirmation',
        });
      }
      await sendStudioEmail(db, {
        to: db.siteContent.email || 'kartikiresinartist31@gmail.com',
        subject: `[Studio Alert] ${confMail.subject}`,
        html: confMail.html,
        text: confMail.text,
        type: 'order-confirmation',
      });

      const orderSlices: DbSlice[] = signedInCust
        ? ['orders', 'customers', 'emailLogs', 'activityLog']
        : ['orders', 'emailLogs', 'activityLog'];
      await writeDb(db, orderSlices);
      res.status(201).json(newOrder);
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
      db.orders[idx] = { ...db.orders[idx], ...req.body };
      const updatedOrder = db.orders[idx];

      appendActivity(db, `Updated order ${updatedOrder.orderNumber} → ${updatedOrder.status}`);

      if (
        updatedOrder.customerEmail &&
        ((req.body.status !== undefined && req.body.status !== previousStatus) || req.body.sendEmail)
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

      let logoDataUrl = '';
      try {
        const logoPath = path.resolve(__dirname, 'public', 'images', 'kartiki-logo.jpg');
        if (fs.existsSync(logoPath)) {
          logoDataUrl = `data:image/jpeg;base64,${fs.readFileSync(logoPath).toString('base64')}`;
        }
      } catch {
        logoDataUrl = '';
      }

      const pdf = await generateOrderPdfBytes(order, {
        siteContent: db.siteContent,
        upiId: db.siteContent.upiId,
        upiPayeeName: db.siteContent.upiPayeeName,
        logoDataUrl,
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
          resendConfigured: Boolean(RESEND_API_KEY),
          databaseConfigured: Boolean(DATABASE_URL),
          databaseProvider: DATABASE_URL ? 'neon-postgres' : IS_VERCEL ? 'vercel-tmp' : 'local-json',
        },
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
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: /sitemap.xml\n`);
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
