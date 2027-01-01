import { neon, type NeonQueryFunction, type NeonQueryPromise } from '@neondatabase/serverless';
import type {
  ActivityLog,
  Category,
  CategoryGroupItem,
  ContactMessage,
  EmailLog,
  Order,
  Product,
  SiteContent,
  StockNotification,
} from '../types/store';
import type { DbSlice, PasswordResetRecord, StoreDatabase, StoredCustomer } from '../types/db';

type SqlClient = NeonQueryFunction<false, false>;

const ALL_SLICES: DbSlice[] = [
  'products',
  'categories',
  'categoryGroups',
  'orders',
  'customers',
  'siteContent',
  'messages',
  'stockNotifications',
  'activityLog',
  'emailLogs',
  'passwordResets',
  'adminAuth',
];

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL DEFAULT '',
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    category_id TEXT NOT NULL DEFAULT '',
    category_name TEXT NOT NULL DEFAULT '',
    group_name TEXT NOT NULL DEFAULT '',
    sub_category TEXT NOT NULL DEFAULT '',
    price NUMERIC NOT NULL DEFAULT 0,
    compare_at_price NUMERIC,
    description TEXT NOT NULL DEFAULT '',
    highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
    specs JSONB NOT NULL DEFAULT '{}'::jsonb,
    images JSONB NOT NULL DEFAULT '[]'::jsonb,
    in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'Active',
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    customizable BOOLEAN NOT NULL DEFAULT TRUE,
    dispatch_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    variants JSONB NOT NULL DEFAULT '[]'::jsonb
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    group_name TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS category_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL,
    created_at TEXT NOT NULL,
    customer_id TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    customer_email TEXT,
    shipping_address TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_amount NUMERIC NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'New',
    device_type TEXT NOT NULL DEFAULT 'Desktop',
    whatsapp_message TEXT NOT NULL DEFAULT '',
    internal_notes TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    pincode TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Active',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT '',
    last_order_at TEXT,
    password_hash TEXT,
    salt TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS site_content (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    read BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS stock_notifications (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    contact TEXT NOT NULL,
    created_at TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS email_logs (
    id TEXT PRIMARY KEY,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    preview_text TEXT NOT NULL DEFAULT '',
    error_message TEXT,
    created_at TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    email TEXT NOT NULL,
    role TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    PRIMARY KEY (email, role)
  )`,
  `CREATE TABLE IF NOT EXISTS studio_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

let cachedUrl = '';
let cachedSql: SqlClient | null = null;
let schemaReadyForUrl = '';
let schemaInitPromise: Promise<void> | null = null;

function getSql(databaseUrl: string): SqlClient {
  if (!cachedSql || cachedUrl !== databaseUrl) {
    cachedUrl = databaseUrl;
    cachedSql = neon(databaseUrl);
  }
  return cachedSql;
}

async function ensureSchemaAndSeed(
  databaseUrl: string,
  createSeed: () => StoreDatabase
): Promise<SqlClient> {
  const sql = getSql(databaseUrl);
  if (schemaReadyForUrl === databaseUrl) {
    return sql;
  }

  if (!schemaInitPromise || cachedUrl !== databaseUrl) {
    schemaInitPromise = (async () => {
      await sql.transaction(SCHEMA_STATEMENTS.map((stmt) => sql.query(stmt)));
      await sql.query(
        `ALTER TABLE products ADD COLUMN IF NOT EXISTS variants JSONB NOT NULL DEFAULT '[]'::jsonb`
      );

      const seededRows = (await sql.query(
        `SELECT value FROM studio_settings WHERE key = $1`,
        ['seeded']
      )) as Array<{ value: string }>;

      if (seededRows.length === 0) {
        const lockRows = (await sql.query(
          `INSERT INTO studio_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key`,
          ['seed_lock', new Date().toISOString()]
        )) as Array<{ key: string }>;
        if (lockRows.length > 0) {
          const seed = createSeed();
          await writeNeonSlicesInternal(sql, seed, ALL_SLICES, true);
          await sql.query(
            `INSERT INTO studio_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING`,
            ['seeded', new Date().toISOString()]
          );
        } else {
          // Another instance won the seed lock; ensure schema settles briefly before reading
          for (let attempt = 0; attempt < 6; attempt += 1) {
            const done = (await sql.query(
              `SELECT value FROM studio_settings WHERE key = $1`,
              ['seeded']
            )) as Array<{ value: string }>;
            if (done.length > 0) break;
            await new Promise((r) => setTimeout(r, 250));
          }
        }
      }

      schemaReadyForUrl = databaseUrl;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }

  await schemaInitPromise;
  return sql;
}

function buildSliceQueries(
  sql: SqlClient,
  db: StoreDatabase,
  slices: DbSlice[]
): NeonQueryPromise<false, false>[] {
  const queries: NeonQueryPromise<false, false>[] = [];
  const sliceSet = new Set(slices);

  if (sliceSet.has('products')) {
    queries.push(sql.query(`DELETE FROM products`));
    db.products.forEach((p, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO products (
            id, sku, slug, name, category_id, category_name, group_name, sub_category,
            price, compare_at_price, description, highlights, specs, images,
            in_stock, status, featured, customizable, dispatch_note, created_at, sort_order, variants
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12::jsonb, $13::jsonb, $14::jsonb,
            $15, $16, $17, $18, $19, $20, $21, $22::jsonb
          )`,
          [
            p.id,
            p.sku || '',
            p.slug,
            p.name,
            p.categoryId || '',
            p.categoryName || '',
            p.group || '',
            p.subCategory || '',
            Number(p.price || 0),
            p.compareAtPrice !== undefined ? Number(p.compareAtPrice) : null,
            p.description || '',
            JSON.stringify(p.highlights || []),
            JSON.stringify(p.specs || {}),
            JSON.stringify(p.images || []),
            Boolean(p.inStock),
            p.status || 'Active',
            Boolean(p.featured),
            Boolean(p.customizable),
            p.dispatchNote || '',
            p.createdAt || new Date().toISOString(),
            idx,
            JSON.stringify(Array.isArray(p.variants) ? p.variants : []),
          ]
        )
      );
    });
  }

  if (sliceSet.has('categories')) {
    queries.push(sql.query(`DELETE FROM categories`));
    db.categories.forEach((c, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO categories (id, name, slug, group_name, description, image, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [c.id, c.name, c.slug, c.group || '', c.description || '', c.image || '', idx]
        )
      );
    });
  }

  if (sliceSet.has('categoryGroups')) {
    queries.push(sql.query(`DELETE FROM category_groups`));
    db.categoryGroups.forEach((g, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO category_groups (id, name, slug, subtitle, description, image, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            g.id,
            g.name,
            g.slug,
            g.subtitle || '',
            g.description || '',
            g.image || '',
            idx,
          ]
        )
      );
    });
  }

  if (sliceSet.has('orders')) {
    queries.push(sql.query(`DELETE FROM orders`));
    db.orders.forEach((o, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO orders (
            id, order_number, created_at, customer_id, customer_name, customer_phone,
            customer_email, shipping_address, items, total_amount, status,
            device_type, whatsapp_message, internal_notes, sort_order
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9::jsonb, $10, $11,
            $12, $13, $14, $15
          )`,
          [
            o.id,
            o.orderNumber,
            o.createdAt,
            o.customerId || null,
            o.customerName || null,
            o.customerPhone || null,
            o.customerEmail || null,
            o.shippingAddress || null,
            JSON.stringify(o.items || []),
            Number(o.totalAmount || 0),
            o.status || 'New',
            o.deviceType || 'Desktop',
            o.whatsappMessage || '',
            o.internalNotes || '',
            idx,
          ]
        )
      );
    });
  }

  if (sliceSet.has('customers')) {
    queries.push(sql.query(`DELETE FROM customers`));
    db.customers.forEach((c, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO customers (
            id, name, email, phone, address, city, pincode, status,
            notes, created_at, last_order_at, password_hash, salt, sort_order
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14
          )`,
          [
            c.id,
            c.name,
            c.email,
            c.phone || '',
            c.address || '',
            c.city || '',
            c.pincode || '',
            c.status || 'Active',
            c.notes || '',
            c.createdAt || new Date().toISOString(),
            c.lastOrderAt || null,
            c.passwordHash || null,
            c.salt || null,
            idx,
          ]
        )
      );
    });
  }

  if (sliceSet.has('siteContent')) {
    queries.push(
      sql.query(
        `INSERT INTO site_content (id, data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        ['main', JSON.stringify(db.siteContent)]
      )
    );
  }

  if (sliceSet.has('messages')) {
    queries.push(sql.query(`DELETE FROM messages`));
    db.messages.forEach((m, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO messages (id, name, phone, email, message, created_at, read, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            m.id,
            m.name,
            m.phone,
            m.email || null,
            m.message,
            m.createdAt,
            Boolean(m.read),
            idx,
          ]
        )
      );
    });
  }

  if (sliceSet.has('stockNotifications')) {
    queries.push(sql.query(`DELETE FROM stock_notifications`));
    db.stockNotifications.forEach((s, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO stock_notifications (id, product_id, product_name, contact, created_at, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [s.id, s.productId, s.productName, s.contact, s.createdAt, idx]
        )
      );
    });
  }

  if (sliceSet.has('activityLog')) {
    queries.push(sql.query(`DELETE FROM activity_log`));
    db.activityLog.forEach((a, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO activity_log (id, action, timestamp, sort_order)
           VALUES ($1, $2, $3, $4)`,
          [a.id, a.action, a.timestamp, idx]
        )
      );
    });
  }

  if (sliceSet.has('emailLogs')) {
    queries.push(sql.query(`DELETE FROM email_logs`));
    db.emailLogs.forEach((e, idx) => {
      queries.push(
        sql.query(
          `INSERT INTO email_logs (
            id, to_email, subject, type, status, preview_text, error_message, created_at, sort_order
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            e.id,
            e.to,
            e.subject,
            e.type,
            e.status,
            e.previewText || '',
            e.errorMessage || null,
            e.createdAt,
            idx,
          ]
        )
      );
    });
  }

  if (sliceSet.has('passwordResets')) {
    queries.push(sql.query(`DELETE FROM password_resets`));
    db.passwordResets.forEach((r) => {
      queries.push(
        sql.query(
          `INSERT INTO password_resets (email, role, code_hash, expires_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (email, role) DO UPDATE
           SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at`,
          [r.email, r.role, r.codeHash, r.expiresAt]
        )
      );
    });
  }

  if (sliceSet.has('adminAuth')) {
    if (db.adminPasswordHash && db.adminPasswordSalt) {
      queries.push(
        sql.query(
          `INSERT INTO studio_settings (key, value) VALUES ($1, $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          ['admin_password_hash', db.adminPasswordHash]
        ),
        sql.query(
          `INSERT INTO studio_settings (key, value) VALUES ($1, $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          ['admin_password_salt', db.adminPasswordSalt]
        )
      );
    } else {
      queries.push(
        sql.query(`DELETE FROM studio_settings WHERE key IN ($1, $2)`, [
          'admin_password_hash',
          'admin_password_salt',
        ])
      );
    }
  }

  return queries;
}

async function writeNeonSlicesInternal(
  sql: SqlClient,
  db: StoreDatabase,
  slices: DbSlice[],
  isInitialSeed = false
): Promise<void> {
  const queries = buildSliceQueries(sql, db, slices);
  if (queries.length === 0) return;

  if (isInitialSeed) {
    // Re-check inside lock-free idempotency flow: execute sequentially only if empty
    const existing = (await sql.query(
      `SELECT value FROM studio_settings WHERE key = $1`,
      ['seeded']
    )) as Array<{ value: string }>;
    if (existing.length > 0) return;
  }

  await sql.transaction(queries);
}

function parseJsonField<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

export async function readNeonDb(
  databaseUrl: string,
  createSeed: () => StoreDatabase
): Promise<StoreDatabase> {
  const sql = await ensureSchemaAndSeed(databaseUrl, createSeed);

  const [
    productRows,
    categoryRows,
    groupRows,
    orderRows,
    customerRows,
    siteRows,
    messageRows,
    stockRows,
    activityRows,
    emailRows,
    resetRows,
    settingRows,
  ] = await Promise.all([
    sql.query(`SELECT * FROM products ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM categories ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM category_groups ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM orders ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM customers ORDER BY sort_order ASC`),
    sql.query(`SELECT data FROM site_content WHERE id = $1`, ['main']),
    sql.query(`SELECT * FROM messages ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM stock_notifications ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM activity_log ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM email_logs ORDER BY sort_order ASC`),
    sql.query(`SELECT * FROM password_resets`),
    sql.query(`SELECT key, value FROM studio_settings WHERE key IN ($1, $2)`, [
      'admin_password_hash',
      'admin_password_salt',
    ]),
  ]);

  const products: Product[] = (productRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    sku: String(r.sku || ''),
    slug: String(r.slug),
    name: String(r.name),
    categoryId: String(r.category_id || ''),
    categoryName: String(r.category_name || ''),
    group: String(r.group_name || ''),
    subCategory: String(r.sub_category || ''),
    price: Number(r.price || 0),
    compareAtPrice:
      r.compare_at_price !== null && r.compare_at_price !== undefined
        ? Number(r.compare_at_price)
        : undefined,
    description: String(r.description || ''),
    highlights: parseJsonField<string[]>(r.highlights, []),
    specs: parseJsonField(r.specs, {
      dimensions: '',
      weight: '',
      material: '',
      color: '',
      finish: '',
    }),
    images: parseJsonField<string[]>(r.images, []),
    inStock: Boolean(r.in_stock),
    status: (r.status || 'Active') as Product['status'],
    featured: Boolean(r.featured),
    customizable: Boolean(r.customizable),
    dispatchNote: String(r.dispatch_note || ''),
    createdAt: String(r.created_at || ''),
    variants: parseJsonField<Product['variants']>(r.variants, []),
  }));

  const categories: Category[] = (categoryRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    group: String(r.group_name || ''),
    description: String(r.description || ''),
    image: String(r.image || ''),
  }));

  const categoryGroups: CategoryGroupItem[] = (groupRows as Array<Record<string, any>>).map(
    (r) => ({
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      subtitle: r.subtitle ? String(r.subtitle) : undefined,
      description: String(r.description || ''),
      image: String(r.image || ''),
    })
  );

  const orders: Order[] = (orderRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    orderNumber: String(r.order_number),
    createdAt: String(r.created_at),
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: r.customer_name ? String(r.customer_name) : undefined,
    customerPhone: r.customer_phone ? String(r.customer_phone) : undefined,
    customerEmail: r.customer_email ? String(r.customer_email) : undefined,
    shippingAddress: r.shipping_address ? String(r.shipping_address) : undefined,
    items: parseJsonField(r.items, []),
    totalAmount: Number(r.total_amount || 0),
    status: (r.status || 'New') as Order['status'],
    deviceType: r.device_type === 'Mobile' ? 'Mobile' : 'Desktop',
    whatsappMessage: String(r.whatsapp_message || ''),
    internalNotes: String(r.internal_notes || ''),
  }));

  const customers: StoredCustomer[] = (customerRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone || ''),
    address: String(r.address || ''),
    city: String(r.city || ''),
    pincode: String(r.pincode || ''),
    status: r.status === 'Blocked' ? 'Blocked' : 'Active',
    notes: String(r.notes || ''),
    createdAt: String(r.created_at || ''),
    lastOrderAt: r.last_order_at ? String(r.last_order_at) : undefined,
    passwordHash: r.password_hash ? String(r.password_hash) : undefined,
    salt: r.salt ? String(r.salt) : undefined,
  }));

  const siteContentRow = (siteRows as Array<Record<string, any>>)[0];
  const siteContent = siteContentRow
    ? parseJsonField<SiteContent>(siteContentRow.data, createSeed().siteContent)
    : createSeed().siteContent;

  const messages: ContactMessage[] = (messageRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    phone: String(r.phone),
    email: r.email ? String(r.email) : undefined,
    message: String(r.message),
    createdAt: String(r.created_at),
    read: Boolean(r.read),
  }));

  const stockNotifications: StockNotification[] = (stockRows as Array<Record<string, any>>).map(
    (r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      productName: String(r.product_name),
      contact: String(r.contact),
      createdAt: String(r.created_at),
    })
  );

  const activityLog: ActivityLog[] = (activityRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    action: String(r.action),
    timestamp: String(r.timestamp),
  }));

  const emailLogs: EmailLog[] = (emailRows as Array<Record<string, any>>).map((r) => ({
    id: String(r.id),
    to: String(r.to_email),
    subject: String(r.subject),
    type: r.type as EmailLog['type'],
    status: r.status as EmailLog['status'],
    previewText: String(r.preview_text || ''),
    errorMessage: r.error_message ? String(r.error_message) : undefined,
    createdAt: String(r.created_at),
  }));

  const passwordResets: PasswordResetRecord[] = (resetRows as Array<Record<string, any>>).map(
    (r) => ({
      email: String(r.email),
      role:
        r.role === 'admin'
          ? 'admin'
          : r.role === 'customer-otp'
            ? 'customer-otp'
            : 'customer',
      codeHash: String(r.code_hash),
      expiresAt: Number(r.expires_at),
    })
  );

  const settingsMap = new Map(
    (settingRows as Array<{ key: string; value: string }>).map((r) => [r.key, r.value])
  );

  return {
    products,
    categories,
    categoryGroups,
    orders,
    customers,
    siteContent,
    messages,
    stockNotifications,
    activityLog,
    emailLogs,
    passwordResets,
    adminPasswordHash: settingsMap.get('admin_password_hash'),
    adminPasswordSalt: settingsMap.get('admin_password_salt'),
  };
}

export async function writeNeonDb(
  databaseUrl: string,
  db: StoreDatabase,
  createSeed: () => StoreDatabase,
  slices: DbSlice[] = ALL_SLICES
): Promise<void> {
  const sql = await ensureSchemaAndSeed(databaseUrl, createSeed);
  await writeNeonSlicesInternal(sql, db, slices, false);
}
