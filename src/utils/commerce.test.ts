import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConfirmedOrderWhatsAppMessage,
  buildCustomerPaymentWhatsAppMessage,
  buildCustomOrderInquiryMessage,
  buildUpiPayUri,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateOrderTotals,
  exportOrdersToCsv,
  filterAndSortProducts,
  formatINR,
  generateOrderNumber,
  isValidUpiId,
  resolveCloudinaryFolder,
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
  buildPaymentPdfEmail,
  buildWelcomeEmail,
} from './emailTemplates';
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
