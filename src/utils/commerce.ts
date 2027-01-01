import type { Order, OrderItem, Product } from '../types/store';

export interface ProductFilterOptions {
  query?: string;
  group?: string;
  categorySlug?: string;
  subCategory?: string;
  sortBy?: 'newest' | 'price-asc' | 'price-desc' | 'featured';
  includeHidden?: boolean;
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function calculateOrderTotals(items: Pick<OrderItem, 'price' | 'quantity'>[]): {
  itemCount: number;
  subtotal: number;
} {
  return items.reduce(
    (acc, item) => {
      const qty = Math.max(0, Math.floor(item.quantity || 0));
      const price = Math.max(0, Number(item.price) || 0);
      return {
        itemCount: acc.itemCount + qty,
        subtotal: acc.subtotal + qty * price,
      };
    },
    { itemCount: 0, subtotal: 0 }
  );
}

export function buildWhatsAppOrderMessage(
  items: OrderItem[],
  customerNote?: string,
  businessName = 'Kartiki ResinArt Studio'
): string {
  const { subtotal } = calculateOrderTotals(items);
  const lines = items.map((item) => {
    const lineTotal = item.price * item.quantity;
    const noteSuffix = item.customNote?.trim() ? ` (Note: ${item.customNote.trim()})` : '';
    return `• ${item.quantity}x ${item.name} – ${formatINR(lineTotal)}${noteSuffix}`;
  });

  const sections = [
    `Hi ${businessName}!`,
    '',
    `I'd like to place an order from your website:`,
    '',
    `Order Details:`,
    `━━━━━━━━━━━━━━━━━━━━`,
    ...lines,
    `━━━━━━━━━━━━━━━━━━━━`,
    '',
    `Total: ${formatINR(subtotal)}`,
    `Shipping: To be confirmed (₹50–₹150 approx.)`,
  ];

  if (customerNote && customerNote.trim()) {
    sections.push('', `Customer Note: ${customerNote.trim()}`);
  }

  sections.push('', `Please share UPI / bank payment details and delivery timeline.`, '', `Thank you!`);

  return sections.join('\n');
}

export function sanitizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizeWhatsAppPhone(phone);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function isValidUpiId(upiId?: string): boolean {
  if (!upiId) return false;
  const trimmed = upiId.trim();
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(trimmed);
}

export function buildUpiPayUri(params: {
  upiId?: string;
  payeeName?: string;
  amount: number;
  orderNumber: string;
}): string {
  const cleanUpi = (params.upiId || '').trim();
  if (!isValidUpiId(cleanUpi)) return '';
  const safeAmount = Math.max(0, Number.isFinite(params.amount) ? params.amount : 0);
  if (safeAmount <= 0) return '';
  const pn = (params.payeeName || 'Kartiki ResinArt Studio').trim().slice(0, 50);
  const tn = `Order ${params.orderNumber}`.trim().slice(0, 50);
  const query = new URLSearchParams({
    pa: cleanUpi,
    pn,
    am: safeAmount.toFixed(2),
    cu: 'INR',
    tn,
  });
  return `upi://pay?${query.toString()}`;
}

export function buildConfirmedOrderWhatsAppMessage(
  order: Pick<
    Order,
    'orderNumber' | 'items' | 'totalAmount' | 'customerName' | 'customerPhone' | 'customerEmail' | 'shippingAddress'
  >,
  businessName = 'Kartiki ResinArt Studio'
): string {
  const lines = order.items.map((item) => {
    const lineTotal = item.price * item.quantity;
    const noteSuffix = item.customNote?.trim() ? ` (Note: ${item.customNote.trim()})` : '';
    return `• ${item.quantity}x ${item.name} – ${formatINR(lineTotal)}${noteSuffix}`;
  });

  const sections = [
    `Hi ${businessName}!`,
    '',
    `I would like to confirm my order *${order.orderNumber}* placed on your website.`,
    '',
    `Order Summary:`,
    `━━━━━━━━━━━━━━━━━━━━`,
    ...lines,
    `━━━━━━━━━━━━━━━━━━━━`,
    `Total: ${formatINR(order.totalAmount)}`,
    `Shipping: To be confirmed`,
  ];

  if (order.customerName?.trim()) {
    sections.push('', `Name: ${order.customerName.trim()}`);
  }
  if (order.customerPhone?.trim()) {
    sections.push(`Phone: ${order.customerPhone.trim()}`);
  }
  if (order.customerEmail?.trim()) {
    sections.push(`Email: ${order.customerEmail.trim()}`);
  }
  if (order.shippingAddress?.trim()) {
    sections.push(`Shipping Address: ${order.shippingAddress.trim()}`);
  }

  sections.push(
    '',
    `Please share the payment confirmation details (UPI / QR) so we can confirm and process my order. Thank you!`
  );

  return sections.join('\n');
}

export function buildCustomerPaymentWhatsAppMessage(
  order: Pick<Order, 'orderNumber' | 'items' | 'totalAmount' | 'customerName'>,
  upiId?: string,
  businessName = 'Kartiki ResinArt Studio',
  customNote?: string
): string {
  const name = order.customerName?.trim() || 'there';
  const itemsList = order.items
    .map((item) => `• ${item.quantity}x ${item.name} – ${formatINR(item.price * item.quantity)}`)
    .join('\n');
  const sections = [
    `Namaste ${name}!`,
    '',
    `Thank you for your order with *${businessName}*!`,
    `Order Number: *${order.orderNumber}*`,
    '',
    `Order Summary:`,
    itemsList,
    '',
    `Amount Payable: *${formatINR(order.totalAmount)}*`,
  ];
  if (isValidUpiId(upiId)) {
    sections.push(`UPI ID: *${upiId!.trim()}*`);
  }
  if (customNote?.trim()) {
    sections.push('', customNote.trim());
  }
  sections.push(
    '',
    `I am sharing your Order Placed PDF invoice with the exact-amount UPI QR code attached.`,
    `Please scan & pay ${formatINR(order.totalAmount)} and send a payment screenshot here to confirm your order.`,
    `Note: Cash on Delivery (COD) is not available. You may also request a quick video call before making payment.`,
    '',
    `Thank you!`,
    `— ${businessName}`
  );
  return sections.join('\n');
}

export function buildCustomOrderInquiryMessage(
  businessName = 'Kartiki ResinArt Studio'
): string {
  return [
    `Hi ${businessName}!`,
    '',
    `I would like to order a customized resin product.`,
    `I am interested in: (flower preservation / wedding gift / photo frame / nameplate / other)`,
    '',
    `Please share options, customization timeline, and pricing.`,
    `Thank you!`,
  ].join('\n');
}

export function filterAndSortProducts(
  products: Product[],
  options: ProductFilterOptions = {}
): Product[] {
  const {
    query = '',
    group = 'All',
    categorySlug = 'all',
    subCategory = 'All',
    sortBy = 'featured',
    includeHidden = false,
  } = options;

  const q = query.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (!includeHidden && product.status === 'Hidden') return false;

    if (group && group !== 'All' && product.group !== group) {
      return false;
    }

    if (categorySlug && categorySlug !== 'all') {
      const normalizedGroupSlug = product.group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const matchesGroupSlug = normalizedGroupSlug === categorySlug;
      const matchesCatSlug =
        product.categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === categorySlug ||
        product.categoryId === categorySlug ||
        product.subCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === categorySlug;
      if (!matchesGroupSlug && !matchesCatSlug) return false;
    }

    if (subCategory && subCategory !== 'All' && product.subCategory !== subCategory) {
      return false;
    }

    if (q) {
      const haystack = [
        product.name,
        product.categoryName,
        product.subCategory,
        product.group,
        product.description,
        product.specs.material,
        product.specs.color,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  if (sortBy === 'price-asc') {
    sorted.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price-desc') {
    sorted.sort((a, b) => b.price - a.price);
  } else if (sortBy === 'newest') {
    sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } else {
    sorted.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  return sorted;
}

export function generateOrderNumber(existingCount: number): string {
  const next = Math.max(1, existingCount + 1);
  return `KRA-${String(next).padStart(4, '0')}`;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateProductPayload(input: Partial<Product>): string[] {
  const errors: string[] = [];
  if (!input.name || !input.name.trim()) {
    errors.push('Product name is required.');
  }
  if (!input.categoryName || !input.categoryName.trim()) {
    errors.push('Category is required.');
  }
  if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price <= 0) {
    errors.push('Price must be greater than ₹0.');
  }
  if (
    typeof input.compareAtPrice === 'number' &&
    input.compareAtPrice > 0 &&
    typeof input.price === 'number' &&
    input.compareAtPrice < input.price
  ) {
    errors.push('Compare-at price must be greater than or equal to selling price.');
  }
  if (!input.description || input.description.trim().length < 10) {
    errors.push('Description must be at least 10 characters.');
  }
  if (!input.images || input.images.filter((url) => url.trim().length > 0).length < 1) {
    errors.push('At least 1 product image is required.');
  }
  return errors;
}

export function validateContactSubmission(
  input: { name: string; phone: string; message: string },
  captchaAnswer: string,
  expectedAnswer: number
): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Please enter your name.');
  const digits = input.phone.replace(/\D/g, '');
  if (digits.length < 10) errors.push('Please enter a valid 10-digit phone or WhatsApp number.');
  if (input.message.trim().length < 5) errors.push('Please include a short message (at least 5 characters).');
  if (Number(captchaAnswer.trim()) !== expectedAnswer) {
    errors.push('Verification check answer is incorrect.');
  }
  return errors;
}

export function exportOrdersToCsv(orders: Order[]): string {
  const escape = (val: unknown) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const header = [
    'Order ID',
    'Date',
    'Customer Name',
    'Customer Phone',
    'Items',
    'Total Amount (INR)',
    'Status',
    'Device',
    'Internal Notes',
  ];
  const rows = orders.map((o) => [
    o.orderNumber,
    o.createdAt,
    o.customerName || 'WhatsApp Visitor',
    o.customerPhone || '',
    o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
    o.totalAmount,
    o.status,
    o.deviceType,
    o.internalNotes,
  ]);
  return [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
}

const VALID_CLOUDINARY_FOLDERS = new Set([
  'products',
  'categories',
  'offers',
  'instagram',
  'branding',
]);

export function resolveCloudinaryFolder(folder?: string): string {
  const normalized = (folder || 'products').trim().toLowerCase();
  const safeSubfolder = VALID_CLOUDINARY_FOLDERS.has(normalized) ? normalized : 'products';
  return `kartiki-resinart/${safeSubfolder}`;
}

export function validateCustomerRegistration(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): string[] {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 2) {
    errors.push('Full name must be at least 2 characters.');
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!input.email || !emailRegex.test(input.email.trim())) {
    errors.push('Please enter a valid email address.');
  }
  const digits = (input.phone || '').replace(/\D/g, '');
  if (digits.length < 10) {
    errors.push('Please enter a valid 10-digit WhatsApp / mobile number.');
  }
  if (!input.password || input.password.length < 6) {
    errors.push('Password must be at least 6 characters.');
  }
  return errors;
}

export function validatePasswordReset(input: {
  email: string;
  code: string;
  newPassword: string;
}): string[] {
  const errors: string[] = [];
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.push('Valid email address is required.');
  }
  if (!input.code || input.code.trim().length < 6) {
    errors.push('Please enter the 6-digit verification code sent to your email.');
  }
  if (!input.newPassword || input.newPassword.length < 6) {
    errors.push('New password must be at least 6 characters.');
  }
  return errors;
}

const CONSUMER_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'me.com',
  'protonmail.com',
  'proton.me',
  'rediffmail.com',
  'aol.com',
]);

export interface ResendSenderConfig {
  from: string;
  address: string;
  domain: string;
  source: string;
  isSandbox: boolean;
  isConsumerDomain: boolean;
  warning: string;
}

function cleanEnvValue(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '');
}

export function extractEmailAddress(value: string): string {
  const angleMatch = value.match(/<([^>]+)>/);
  return (angleMatch ? angleMatch[1] : value).trim().toLowerCase();
}

export function resolveResendSenderConfig(
  env: Record<string, string | undefined>,
  brandName = 'Kartiki ResinArt Studio'
): ResendSenderConfig {
  const candidates: Array<{ key: string; value: string }> = [
    { key: 'RESEND_FROM_EMAIL', value: cleanEnvValue(env.RESEND_FROM_EMAIL) },
    { key: 'EMAIL_FROM', value: cleanEnvValue(env.EMAIL_FROM) },
    { key: 'FROM_EMAIL', value: cleanEnvValue(env.FROM_EMAIL) },
    { key: 'RESEND_FROM', value: cleanEnvValue(env.RESEND_FROM) },
  ];

  const matched = candidates.find((c) => Boolean(c.value));
  const rawFrom = matched?.value || `${brandName} <onboarding@resend.dev>`;
  const source = matched?.key || 'default-sandbox';
  const address = extractEmailAddress(rawFrom);
  const domain = address.includes('@') ? address.split('@')[1].trim().toLowerCase() : '';
  const hasDisplayName = /<[^>]+>/.test(rawFrom);
  const from =
    !hasDisplayName && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
      ? `${brandName} <${address}>`
      : rawFrom;

  const isSandbox = domain === 'resend.dev';
  const isConsumerDomain = CONSUMER_EMAIL_DOMAINS.has(domain);

  let warning = '';
  if (!domain || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    warning = `Invalid sender address "${rawFrom}" in ${source}. Set RESEND_FROM_EMAIL to an address on a verified Resend domain (e.g. "Kartiki ResinArt Studio <orders@yourdomain.com>").`;
  } else if (isSandbox) {
    warning =
      'Using Resend sandbox sender (onboarding@resend.dev). Resend blocks customer emails from this address — verify your own domain at resend.com/domains and set RESEND_FROM_EMAIL to send receipts to customers.';
  } else if (isConsumerDomain) {
    warning = `Cannot send customer emails from @${domain}. Resend requires a verified custom domain (not Gmail/Yahoo/Outlook). Verify your domain at resend.com/domains and update RESEND_FROM_EMAIL.`;
  }

  return {
    from,
    address,
    domain,
    source,
    isSandbox,
    isConsumerDomain,
    warning,
  };
}

export function formatResendError(
  status: number,
  rawBody: string,
  sender: ResendSenderConfig
): string {
  let detail = rawBody.trim();
  try {
    const parsed = JSON.parse(rawBody) as { message?: string; error?: string | { message?: string } };
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      detail = parsed.message.trim();
    } else if (typeof parsed.error === 'string' && parsed.error.trim()) {
      detail = parsed.error.trim();
    } else if (
      parsed.error &&
      typeof parsed.error === 'object' &&
      typeof parsed.error.message === 'string'
    ) {
      detail = parsed.error.message.trim();
    }
  } catch {
    // keep rawBody
  }

  let hint = '';
  if (status === 403 && sender.isSandbox) {
    hint = ' (Fix: verify a custom domain in Resend and set RESEND_FROM_EMAIL to that domain.)';
  } else if (status === 403 && /not verified|domain/i.test(detail)) {
    hint = ` (Fix: verify "${sender.domain || 'your sender domain'}" in resend.com/domains.)`;
  } else if (status === 401) {
    hint = ' (Fix: check RESEND_API_KEY in your environment variables.)';
  }

  return `HTTP ${status}: ${detail}${hint}`.slice(0, 320);
}

export function getProductPriceRange(product: Pick<Product, 'price' | 'variants'>): {
  min: number;
  max: number;
  hasVariants: boolean;
  label: string;
} {
  const validVariants = (product.variants || []).filter(
    (v) => v && typeof v.label === 'string' && v.label.trim().length > 0 && Number(v.price) > 0
  );
  if (validVariants.length === 0) {
    return {
      min: product.price,
      max: product.price,
      hasVariants: false,
      label: formatINR(product.price),
    };
  }
  const prices = validVariants.map((v) => Number(v.price));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return {
    min,
    max,
    hasVariants: true,
    label: min === max ? formatINR(min) : `${formatINR(min)} – ${formatINR(max)}`,
  };
}

export function sanitizeProductVariants(rawVariants: unknown): Array<{
  id: string;
  label: string;
  optionType: string;
  price: number;
  compareAtPrice?: number;
  sku?: string;
  weight?: string;
  dimensions?: string;
  inStock: boolean;
}> {
  if (!Array.isArray(rawVariants)) return [];
  return rawVariants
    .slice(0, 20)
    .map((item, idx) => {
      const v = item as Record<string, unknown>;
      const label = typeof v?.label === 'string' ? v.label.trim().slice(0, 60) : '';
      const price = Number(v?.price);
      if (!label || !Number.isFinite(price) || price <= 0) return null;
      const compareAtRaw = v?.compareAtPrice !== undefined && v?.compareAtPrice !== '' ? Number(v.compareAtPrice) : undefined;
      const compareAtPrice =
        compareAtRaw !== undefined && Number.isFinite(compareAtRaw) && compareAtRaw >= price
          ? compareAtRaw
          : undefined;
      const rawId = typeof v?.id === 'string' && v.id.trim() ? v.id.trim() : `var-${slugify(label) || idx + 1}-${idx + 1}`;
      return {
        id: rawId.slice(0, 64),
        label,
        optionType:
          typeof v?.optionType === 'string' && v.optionType.trim()
            ? v.optionType.trim().slice(0, 30)
            : 'Weight / Size',
        price: Math.round(price * 100) / 100,
        compareAtPrice,
        sku: typeof v?.sku === 'string' && v.sku.trim() ? v.sku.trim().slice(0, 40) : undefined,
        weight: typeof v?.weight === 'string' && v.weight.trim() ? v.weight.trim().slice(0, 40) : undefined,
        dimensions:
          typeof v?.dimensions === 'string' && v.dimensions.trim()
            ? v.dimensions.trim().slice(0, 60)
            : undefined,
        inStock: v?.inStock !== false,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

export function buildOrderStatusWhatsAppMessage(
  order: Pick<Order, 'orderNumber' | 'status' | 'customerName' | 'items' | 'totalAmount' | 'internalNotes'>,
  businessName = 'Kartiki ResinArt Studio',
  overrideNote?: string
): string {
  const name = order.customerName?.trim() || 'there';
  const note = (overrideNote ?? order.internalNotes ?? '').trim();
  const itemSummary = order.items
    .map((i) => `• ${i.quantity}x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} – ${formatINR(i.price * i.quantity)}`)
    .join('\n');

  const statusHeadline: Record<Order['status'], string> = {
    New: `We have received your order request *${order.orderNumber}*! Please share confirmation here so we can finalize courier charges and UPI payment.`,
    Confirmed: `Great news! Your order *${order.orderNumber}* is *Confirmed*! Please complete payment via UPI (${formatINR(order.totalAmount)}) and share the screenshot so we can begin processing.`,
    Paid: `Thank you! We have received your payment of *${formatINR(order.totalAmount)}* for order *${order.orderNumber}*. Our Pune studio has started crafting & packing your order.`,
    Shipped: `Exciting update! Your order *${order.orderNumber}* has been *Packed & Shipped*!`,
    Delivered: `Your order *${order.orderNumber}* has been marked *Delivered*! We hope you love your handmade resin creation. Please share a photo review whenever you can!`,
    Cancelled: `Your order *${order.orderNumber}* has been *Cancelled*. Reply here anytime if you would like to reorder or customize a new piece.`,
  };

  const sections = [
    `Namaste ${name}!`,
    '',
    statusHeadline[order.status] || `Your order *${order.orderNumber}* status is now *${order.status}*.`,
    '',
    `Order Summary (${order.orderNumber}):`,
    itemSummary,
    `Total: *${formatINR(order.totalAmount)}*`,
  ];

  if (note) {
    sections.push('', `Studio Update / Tracking: ${note}`);
  }

  if (order.status === 'Delivered') {
    sections.push('', `Care Tip: Dust gently with a dry soft cloth and keep away from direct heat or harsh chemicals.`);
  }

  sections.push('', `Warmly,`, `— ${businessName}`);
  return sections.join('\n');
}

