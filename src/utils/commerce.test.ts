import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConfirmedOrderWhatsAppMessage,
  buildCustomerPaymentWhatsAppMessage,
  buildCustomOrderInquiryMessage,
  buildOrderStatusWhatsAppMessage,
  buildUpiPayUri,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateOrderTotals,
  exportOrdersToCsv,
  filterAndSortProducts,
  formatINR,
  formatResendError,
  generateOrderNumber,
  getProductPriceRange,
  isValidUpiId,
  resolveCloudinaryFolder,
  resolveResendSenderConfig,
  sanitizeProductVariants,
  sanitizeWhatsAppPhone,
  validateContactSubmission,
  validateCustomerRegistration,
  validatePasswordReset,
  validateProductPayload,
} from './commerce';
import {
  buildForgotPasswordEmail,
  buildOrderConfirmationEmail,
  buildOrderStatusEmail,
  buildOtpLoginEmail,
  buildPaymentPdfEmail,
  buildWelcomeEmail,
} from './emailTemplates';
import { generateOrderPdfBytes } from './orderPdf';
import type { Order, Product } from '../types/store';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    sku: 'KRA-001',
    slug: 'botanical-jhumka',
    name: 'Botanical Wildflower Resin Jhumka Set',
    categoryId: 'cat-jewellery',
    categoryName: 'Jewelry',
    group: 'Finished Products',
    subCategory: 'Jewelry',
    price: 449,
    compareAtPrice: 599,
    description: 'Handcrafted pressed wildflower jhumkas sealed in crystal UV epoxy.',
    highlights: ['Ultra-lightweight'],
    specs: {
      dimensions: '5 cm x 3.2 cm',
      weight: '18 g',
      material: 'UV Epoxy Resin, Brass Filigree',
      color: 'Royal Plum & Wildflower Gold',
      finish: 'Mirror Gloss',
    },
    images: ['/img1.jpg'],
    inStock: true,
    status: 'Active',
    featured: true,
    customizable: true,
    dispatchNote: 'Ships in 4-5 days',
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'p2',
    sku: 'KRA-002',
    slug: 'epoxy-starter-kit',
    name: 'Crystal Epoxy Resin Starter Kit',
    categoryId: 'cat-resin',
    categoryName: 'Epoxy Resin (Liquid)',
    group: 'Raw Materials',
    subCategory: 'Epoxy Resin (Liquid)',
    price: 1299,
    description: 'Zero-bubble 2:1 crystal clear resin & hardener with mica pigments.',
    highlights: ['Bubble-free formula'],
    specs: {
      dimensions: '24 cm x 18 cm x 8 cm',
      weight: '950 g',
      material: '2:1 Art Epoxy Resin',
      color: 'Crystal Clear',
      finish: 'High-Gloss',
    },
    images: ['/img2.jpg'],
    inStock: true,
    status: 'Active',
    featured: false,
    customizable: false,
    dispatchNote: 'Ships in 24 hours',
    createdAt: '2026-12-10T10:00:00Z',
  },
  {
    id: 'p3',
    sku: 'KRA-003',
    slug: 'hidden-prototype',
    name: 'Hidden Draft Tray',
    categoryId: 'cat-trays',
    categoryName: 'Trays & Platters',
    group: 'Finished Products',
    subCategory: 'Trays & Platters',
    price: 999,
    description: 'Draft product hidden from public storefront.',
    highlights: [],
    specs: {
      dimensions: '30 cm',
      weight: '450 g',
      material: 'Epoxy',
      color: 'Plum',
      finish: 'Gloss',
    },
    images: ['/img3.jpg'],
    inStock: false,
    status: 'Hidden',
    featured: false,
    customizable: false,
    dispatchNote: 'Draft',
    createdAt: '2026-12-12T10:00:00Z',
  },
];

test('formatINR formats Indian currency cleanly', () => {
  assert.equal(formatINR(1999), '₹1,999');
  assert.equal(formatINR(100000), '₹1,00,000');
});

test('calculateOrderTotals computes item count and subtotal', () => {
  const totals = calculateOrderTotals([
    { price: 449, quantity: 2 },
    { price: 149, quantity: 1 },
  ]);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 1047);
});

test('buildWhatsAppOrderMessage & URL encode items and phone cleanly', () => {
  const msg = buildWhatsAppOrderMessage(
    [{ productId: 'p1', name: 'Resin Jhumka Set', price: 449, quantity: 2, customNote: 'Gold hooks' }],
    'Gift wrap please'
  );
  assert.match(msg, /2x Resin Jhumka Set – ₹898 \(Note: Gold hooks\)/);
  assert.match(msg, /Total: ₹898/);
  assert.match(msg, /Customer Note: Gift wrap please/);
  assert.equal(sanitizeWhatsAppPhone('9226615459'), '919226615459');
  const url = buildWhatsAppUrl('9226615459', msg);
  assert.ok(url.startsWith('https://wa.me/919226615459?text='));
});

test('filterAndSortProducts hides Hidden items on storefront and supports search/sort', () => {
  const visible = filterAndSortProducts(sampleProducts);
  assert.equal(visible.length, 2);
  const rawOnly = filterAndSortProducts(sampleProducts, { group: 'Raw Materials' });
  assert.equal(rawOnly.length, 1);
  assert.equal(rawOnly[0].id, 'p2');
  const bySearch = filterAndSortProducts(sampleProducts, { query: 'jhumka' });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'p1');
  const byGroupSlug = filterAndSortProducts(
    [
      ...sampleProducts,
      {
        ...sampleProducts[0],
        id: 'p4',
        slug: 'wedding-platter',
        name: 'Custom Wedding Keepsake Platter',
        group: 'Wedding Keepsakes',
      },
    ],
    { categorySlug: 'wedding-keepsakes' }
  );
  assert.equal(byGroupSlug.length, 1);
  assert.equal(byGroupSlug[0].id, 'p4');
  const priceDesc = filterAndSortProducts(sampleProducts, { sortBy: 'price-desc' });
  assert.equal(priceDesc[0].id, 'p2');
});

test('generateOrderNumber pads sequential IDs', () => {
  assert.equal(generateOrderNumber(0), 'KRA-0001');
  assert.equal(generateOrderNumber(41), 'KRA-0042');
});

test('validateProductPayload catches missing fields and price mismatches', () => {
  const errs = validateProductPayload({ name: '', price: 500, compareAtPrice: 300, description: 'short', images: [] });
  assert.equal(errs.length, 5);
  const ok = validateProductPayload({
    name: 'Valid Coaster',
    categoryName: 'Coasters',
    price: 399,
    compareAtPrice: 499,
    description: 'Hand-poured epoxy coaster with gold flakes.',
    images: ['/img1.jpg'],
  });
  assert.equal(ok.length, 0);
});

test('validateContactSubmission enforces CAPTCHA and phone length', () => {
  const bad = validateContactSubmission({ name: 'Asha', phone: '123', message: 'Hi' }, '9', 7);
  assert.equal(bad.length, 3);
  const good = validateContactSubmission(
    { name: 'Asha', phone: '9876543210', message: 'Looking for varmala preservation.' },
    '7',
    7
  );
  assert.equal(good.length, 0);
});

test('exportOrdersToCsv produces valid escaped CSV rows', () => {
  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'KRA-0001',
      createdAt: '2026-12-16T08:00:00Z',
      customerName: 'Meera "K"',
      customerPhone: '9822011223',
      items: [{ productId: 'p1', name: 'Jhumka', price: 449, quantity: 1 }],
      totalAmount: 449,
      status: 'New',
      deviceType: 'Mobile',
      whatsappMessage: 'Hi',
      internalNotes: 'Urgent',
    },
  ];
  const csv = exportOrdersToCsv(orders);
  assert.match(csv, /"KRA-0001"/);
  assert.match(csv, /"Meera ""K"""/);
});

test('resolveCloudinaryFolder maps valid subfolders and sanitizes unknown values', () => {
  assert.equal(resolveCloudinaryFolder('offers'), 'kartiki-resinart/offers');
  assert.equal(resolveCloudinaryFolder('instagram'), 'kartiki-resinart/instagram');
  assert.equal(resolveCloudinaryFolder('../../etc'), 'kartiki-resinart/products');
});

test('validateCustomerRegistration and validatePasswordReset enforce strong inputs', () => {
  const regErrs = validateCustomerRegistration({
    name: 'A',
    email: 'bad-email',
    phone: '123',
    password: '123',
  });
  assert.equal(regErrs.length, 4);

  const regOk = validateCustomerRegistration({
    name: 'Meera Joshi',
    email: 'meera@example.com',
    phone: '9823012345',
    password: 'SecretPassword1',
  });
  assert.equal(regOk.length, 0);

  const resetErrs = validatePasswordReset({
    email: 'meera@example.com',
    code: '12',
    newPassword: 'abc',
  });
  assert.equal(resetErrs.length, 2);
});

test('email templates render formatted branded HTML and plain text', () => {
  const welcome = buildWelcomeEmail('Priya', 'priya@example.com');
  assert.match(welcome.subject, /Welcome/);
  assert.match(welcome.html, /\+919226615459/);
  assert.match(welcome.html, /kartikiresinartist31@gmail\.com/);

  const reset = buildForgotPasswordEmail('Priya', '482910');
  assert.match(reset.html, /482910/);

  const status = buildOrderStatusEmail({
    id: 'o1',
    orderNumber: 'KRA-0009',
    createdAt: '2026-12-16T10:00:00Z',
    customerName: 'Priya',
    items: [{ productId: 'p1', name: 'Floral Jhumka', price: 449, quantity: 1 }],
    totalAmount: 449,
    status: 'Shipped',
    deviceType: 'Mobile',
    whatsappMessage: '',
    internalNotes: 'DTDC Track #12345',
  });
  assert.match(status.subject, /KRA-0009.*Shipped/);
  assert.match(status.html, /DTDC Track #12345/);
});

test('UPI validation and exact-amount payment URI generation', () => {
  assert.equal(isValidUpiId('kartiki@okicici'), true);
  assert.equal(isValidUpiId('studio.art-1@ybl'), true);
  assert.equal(isValidUpiId('invalid-upi'), false);
  assert.equal(isValidUpiId(''), false);

  const uri = buildUpiPayUri({
    upiId: 'kartiki@okicici',
    payeeName: 'Kartiki ResinArt Studio',
    amount: 1499.5,
    orderNumber: 'KRA-0042',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.match(uri, /pa=kartiki%40okicici/);
  assert.match(uri, /am=1499\.50/);
  assert.match(uri, /cu=INR/);
  assert.match(uri, /tn=Order\+KRA-0042/);

  assert.equal(
    buildUpiPayUri({ upiId: 'bad', payeeName: 'Test', amount: 500, orderNumber: 'KRA-1' }),
    ''
  );
  assert.equal(
    buildUpiPayUri({ upiId: 'ok@ybl', payeeName: 'Test', amount: 0, orderNumber: 'KRA-1' }),
    ''
  );
});

test('confirmed order and customer payment WhatsApp messages include order details', () => {
  const order: Order = {
    id: 'o2',
    orderNumber: 'KRA-0012',
    createdAt: '2026-12-30T10:00:00Z',
    customerName: 'Aarti',
    customerPhone: '9822001122',
    customerEmail: 'aarti@example.com',
    shippingAddress: 'FC Road, Pune 411004',
    items: [
      { productId: 'p1', name: 'Floral Jhumka', price: 449, quantity: 2, customNote: 'Gold finish' },
    ],
    totalAmount: 898,
    status: 'New',
    deviceType: 'Mobile',
    whatsappMessage: '',
    internalNotes: '',
  };

  const confirmMsg = buildConfirmedOrderWhatsAppMessage(order, 'Kartiki ResinArt Studio');
  assert.match(confirmMsg, /KRA-0012/);
  assert.match(confirmMsg, /2x Floral Jhumka/);
  assert.match(confirmMsg, /FC Road, Pune 411004/);
  assert.match(confirmMsg, /₹898/);

  const paymentMsg = buildCustomerPaymentWhatsAppMessage(order, 'kartiki@okicici', 'Kartiki ResinArt Studio');
  assert.match(paymentMsg, /kartiki@okicici/);
  assert.match(paymentMsg, /Order Placed PDF invoice/i);
  assert.match(paymentMsg, /₹898/);

  const customMsg = buildCustomOrderInquiryMessage('Kartiki ResinArt Studio');
  assert.match(customMsg, /customized resin product/i);
});

test('order confirmation and payment PDF emails match layout and escape HTML safely', () => {
  const xssOrder: Order = {
    id: 'o3',
    orderNumber: 'KRA-0099',
    createdAt: '2026-12-30T12:00:00Z',
    customerName: '<script>alert(1)</script> Riya',
    customerPhone: '9822112233',
    customerEmail: 'riya@example.com',
    shippingAddress: 'Baner, Pune <img src=x onerror=alert(1)>',
    items: [
      {
        productId: 'p1',
        name: 'Varmala Frame <b>Test</b>',
        price: 2499,
        quantity: 1,
        image: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        customNote: 'Red roses',
      },
    ],
    totalAmount: 2499,
    status: 'New',
    deviceType: 'Desktop',
    whatsappMessage: '',
    internalNotes: '',
  };

  const conf = buildOrderConfirmationEmail(xssOrder, {
    storeUrl: 'https://kartiki-resinartist-studio.vercel.app',
  });
  assert.match(conf.subject, /KRA-0099/);
  assert.match(conf.html, /We Have Received Your Order!/);
  assert.match(conf.html, /Click Here To Confirm Order on WhatsApp/);
  assert.match(conf.html, /#1FA855/);
  assert.match(conf.html, /Total paid today/);
  assert.match(conf.html, /https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/sample\.jpg/);
  assert.match(conf.html, /Cash on Delivery \(COD\) is not available/);
  assert.doesNotMatch(conf.html, /<script>/);
  assert.doesNotMatch(conf.html, /<img src=x/);
  assert.match(conf.html, /&lt;script&gt;/);

  const payMail = buildPaymentPdfEmail(xssOrder, {
    upiId: 'kartiki@okicici',
    upiPayeeName: 'Kartiki ResinArt Studio',
    qrDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    customNote: 'Courier Rs. 100 extra',
  });
  assert.match(payMail.subject, /Payment Invoice for Order #KRA-0099/);
  assert.match(payMail.html, /kartiki@okicici/);
  assert.match(payMail.html, /upi:\/\/pay\?/);
  assert.match(payMail.html, /data:image\/png;base64,iVBORw0KGgo=/);
  assert.match(payMail.html, /Courier Rs\. 100 extra/);
});

test('resolveResendSenderConfig supports env aliases and warns on sandbox/consumer domains', () => {
  const sandbox = resolveResendSenderConfig({});
  assert.equal(sandbox.source, 'default-sandbox');
  assert.equal(sandbox.isSandbox, true);
  assert.match(sandbox.warning, /sandbox/i);

  const alias = resolveResendSenderConfig({ EMAIL_FROM: 'orders@kartikiresinart.in' });
  assert.equal(alias.source, 'EMAIL_FROM');
  assert.equal(alias.from, 'Kartiki ResinArt Studio <orders@kartikiresinart.in>');
  assert.equal(alias.isSandbox, false);
  assert.equal(alias.isConsumerDomain, false);
  assert.equal(alias.warning, '');

  const gmail = resolveResendSenderConfig({
    RESEND_FROM_EMAIL: 'Kartiki <kartikiresinartist31@gmail.com>',
  });
  assert.equal(gmail.source, 'RESEND_FROM_EMAIL');
  assert.equal(gmail.isConsumerDomain, true);
  assert.match(gmail.warning, /@gmail\.com/);

  const errMsg = formatResendError(
    403,
    JSON.stringify({ message: 'You can only send testing emails to your own email address.' }),
    sandbox
  );
  assert.match(errMsg, /HTTP 403:/);
  assert.match(errMsg, /verify a custom domain/i);
});

test('getProductPriceRange returns min-max range for products with variants', () => {
  const noVariants = getProductPriceRange({ price: 999 });
  assert.equal(noVariants.hasVariants, false);
  assert.equal(noVariants.min, 999);
  assert.equal(noVariants.max, 999);
  assert.equal(noVariants.label, '₹999');

  const ranged = getProductPriceRange({
    price: 1299,
    variants: [
      { id: 'v1', label: '500 g Starter', optionType: 'Weight', price: 899, inStock: true },
      { id: 'v2', label: '1 kg Studio', optionType: 'Weight', price: 1299, inStock: true },
      { id: 'v3', label: '3 kg Pro Bulk', optionType: 'Weight', price: 2899, inStock: true },
    ],
  });
  assert.equal(ranged.hasVariants, true);
  assert.equal(ranged.min, 899);
  assert.equal(ranged.max, 2899);
  assert.equal(ranged.label, '₹899 – ₹2,899');

  const equalPrices = getProductPriceRange({
    price: 500,
    variants: [
      { id: 'v1', label: 'Round', optionType: 'Shape', price: 500, inStock: true },
      { id: 'v2', label: 'Square', optionType: 'Shape', price: 500, inStock: true },
    ],
  });
  assert.equal(equalPrices.hasVariants, true);
  assert.equal(equalPrices.label, '₹500');
});

test('sanitizeProductVariants strips invalid prices, trims labels, and caps count at 20', () => {
  const raw = [
    { id: 'ok-1', label: '  8 inch Round  ', optionType: 'Size', price: 1899.456, compareAtPrice: 2499, inStock: true },
    { label: 'Negative Price', price: -50 },
    { label: '', price: 100 },
    { label: 'Lower MRP', price: 500, compareAtPrice: 300 },
    ...Array.from({ length: 22 }, (_, i) => ({ label: `Opt ${i + 1}`, price: 100 + i })),
  ];
  const cleaned = sanitizeProductVariants(raw);
  assert.equal(cleaned.length, 18);
  assert.equal(cleaned[0].label, '8 inch Round');
  assert.equal(cleaned[0].price, 1899.46);
  assert.equal(cleaned[0].compareAtPrice, 2499);
  assert.equal(cleaned[1].label, 'Lower MRP');
  assert.equal(cleaned[1].compareAtPrice, undefined);
  assert.equal(sanitizeProductVariants('not-an-array').length, 0);
});

test('buildOrderStatusWhatsAppMessage tailors copy for every order status and includes variants and notes', () => {
  const baseOrder: Order = {
    id: 'o-status',
    orderNumber: 'KRA-0105',
    createdAt: '2026-12-30T10:00:00Z',
    customerName: 'Sneha',
    customerPhone: '9822112233',
    items: [
      {
        productId: 'p1',
        name: 'Crystal Epoxy Resin',
        variantId: 'v3',
        variantLabel: '3 kg Pro Bulk',
        price: 2899,
        quantity: 1,
      },
    ],
    totalAmount: 2899,
    status: 'Confirmed',
    deviceType: 'Mobile',
    whatsappMessage: '',
    internalNotes: '',
  };

  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'New' }), /order request \*KRA-0105\*/i);
  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'Confirmed' }), /Confirmed/i);
  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'Paid' }), /received your payment/i);
  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'Shipped' }), /Packed & Shipped/i);
  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'Delivered' }), /Care Tip/i);
  assert.match(buildOrderStatusWhatsAppMessage({ ...baseOrder, status: 'Cancelled' }), /Cancelled/i);

  const withNote = buildOrderStatusWhatsAppMessage(
    { ...baseOrder, status: 'Shipped' },
    'Kartiki ResinArt Studio',
    'DTDC #Z98765432'
  );
  assert.match(withNote, /Crystal Epoxy Resin \(3 kg Pro Bulk\)/);
  assert.match(withNote, /DTDC #Z98765432/);
  assert.match(withNote, /₹2,899/);
});

test('buildOtpLoginEmail renders 6-digit OTP safely and distinguishes login vs order verification', () => {
  const loginMail = buildOtpLoginEmail('482910', '<script>Riya</script>', 'login');
  assert.match(loginMail.subject, /Sign-In OTP: 482910/);
  assert.match(loginMail.html, /482910/);
  assert.match(loginMail.html, /Expires in 10 minutes/i);
  assert.doesNotMatch(loginMail.html, /<script>/);
  assert.match(loginMail.html, /&lt;script&gt;/);

  const orderMail = buildOtpLoginEmail('739104', 'Ananya', 'order');
  assert.match(orderMail.subject, /Order Verification OTP: 739104/);
  assert.match(orderMail.html, /Verify Your Email to Place Order/);
  assert.match(orderMail.text, /739104/);
});

test('generateOrderPdfBytes embeds product thumbnail images and variant labels into valid PDF output', async () => {
  // Minimal valid 1x1 PNG base64
  const tinyPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const order: Order = {
    id: 'o-pdf',
    orderNumber: 'KRA-0201',
    createdAt: '2026-12-30T15:00:00Z',
    customerName: 'Kavya Patil',
    customerPhone: '9822998877',
    customerEmail: 'kavya@example.com',
    shippingAddress: 'Kothrud, Pune 411038',
    items: [
      {
        productId: 'prod-raw-starter-kit',
        name: 'Crystal Epoxy Resin Starter Kit',
        variantId: 'var-3kg',
        variantLabel: '3 kg Pro Bulk',
        price: 2899,
        quantity: 2,
        customNote: 'Include gloves',
      },
    ],
    totalAmount: 5798,
    status: 'Confirmed',
    deviceType: 'Desktop',
    whatsappMessage: '',
    internalNotes: '',
  };

  const pdf = await generateOrderPdfBytes(order, {
    upiId: 'kartiki@okicici',
    upiPayeeName: 'Kartiki ResinArt Studio',
    itemImageDataUrls: {
      '0': tinyPngDataUrl,
    },
  });

  assert.equal(pdf.filename, 'Order-KRA-0201.pdf');
  assert.ok(pdf.bytes.length > 2000, 'PDF should contain embedded image and QR code bytes');
  const header = new TextDecoder().decode(pdf.bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
  assert.ok(pdf.qrDataUrl.startsWith('data:image/png;base64,'));
  assert.match(pdf.upiUri, /am=5798\.00/);
});
