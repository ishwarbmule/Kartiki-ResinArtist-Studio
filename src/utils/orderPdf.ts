import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { Order, SiteContent } from '../types/store';
import { buildUpiPayUri, isValidUpiId } from './commerce.js';

export interface OrderPdfOptions {
  siteContent?: Partial<SiteContent>;
  upiId?: string;
  upiPayeeName?: string;
  logoDataUrl?: string;
}

export interface GeneratedOrderPdf {
  filename: string;
  bytes: Uint8Array;
  base64: string;
  upiUri: string;
  qrDataUrl: string;
}

function pdfCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function safePdfText(input: unknown): string {
  // jsPDF core Helvetica supports WinAnsi/Latin-1 cleanly; replace ₹ and fancy dashes/symbols
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '*')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

function bytesToBase64(bytes: Uint8Array): string {
  const maybeBuffer = (globalThis as unknown as { Buffer?: typeof Buffer }).Buffer;
  if (maybeBuffer) {
    return maybeBuffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function generateUpiQrDataUrl(upiUri: string): Promise<string> {
  if (!upiUri) return '';
  return QRCode.toDataURL(upiUri, {
    width: 320,
    margin: 2,
    color: {
      dark: '#241426',
      light: '#FFFFFF',
    },
  });
}

export async function generateOrderPdfBytes(
  order: Order,
  options: OrderPdfOptions = {}
): Promise<GeneratedOrderPdf> {
  const site = options.siteContent || {};
  const brandName = safePdfText(site.brandName || 'Kartiki ResinArt Studio');
  const displayPhone = safePdfText(site.displayPhone || '+919226615459');
  const studioEmail = safePdfText(site.email || 'kartikiresinartist31@gmail.com');
  const effectiveUpiId = (options.upiId ?? site.upiId ?? '').trim();
  const effectivePayee = (options.upiPayeeName ?? site.upiPayeeName ?? brandName).trim();

  const subtotal = order.items.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1),
    0
  );
  const total = Number.isFinite(order.totalAmount) ? order.totalAmount : subtotal;
  const isPaid = order.status === 'Paid' || order.status === 'Shipped' || order.status === 'Delivered';

  const upiUri = isValidUpiId(effectiveUpiId)
    ? buildUpiPayUri({
        upiId: effectiveUpiId,
        payeeName: effectivePayee,
        amount: total,
        orderNumber: order.orderNumber,
      })
    : '';
  const qrDataUrl = upiUri ? await generateUpiQrDataUrl(upiUri) : '';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  // Top plum header band
  doc.setFillColor(74, 21, 75); // #4A154B
  doc.rect(0, 0, pageWidth, 36, 'F');
  doc.setFillColor(212, 175, 55); // #D4AF37
  doc.rect(0, 36, pageWidth, 2, 'F');

  const safeLogo =
    options.logoDataUrl &&
    (options.logoDataUrl.startsWith('data:image/jpeg;base64,') ||
      options.logoDataUrl.startsWith('data:image/png;base64,'))
      ? options.logoDataUrl
      : '';

  if (safeLogo) {
    const imgFormat = safeLogo.startsWith('data:image/png;base64,') ? 'PNG' : 'JPEG';
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, 6, 56, 24, 2.5, 2.5, 'F');
    doc.addImage(safeLogo, imgFormat, margin + 3, 7.5, 50, 21);
  } else {
    doc.setTextColor(229, 206, 142);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('HANDMADE RESIN ART & RAW MATERIALS  *  PUNE', margin, 13);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(brandName, margin, 23);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(safePdfText(`ORDER #${order.orderNumber}`), pageWidth - margin, 15.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(235, 220, 230);
  doc.text(
    safePdfText(`Date: ${(order.createdAt || new Date().toISOString()).slice(0, 10)}`),
    pageWidth - margin,
    22,
    { align: 'right' }
  );
  doc.text(safePdfText(`Status: ${order.status}`), pageWidth - margin, 28, { align: 'right' });

  y = 48;

  // Banner callout: We Have Received Your Order
  doc.setFillColor(252, 248, 250);
  doc.setDrawColor(235, 220, 230);
  doc.roundedRect(margin, y, contentWidth, 27, 3, 3, 'FD');

  doc.setTextColor(74, 21, 75);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text('We Have Received Your Order!', pageWidth / 2, y + 9, { align: 'center' });

  doc.setTextColor(94, 75, 96);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'Please share your order number on WhatsApp and complete UPI payment to confirm.',
    pageWidth / 2,
    y + 15.5,
    { align: 'center' }
  );

  // WhatsApp green strip
  doc.setFillColor(31, 168, 85); // #1FA855
  doc.roundedRect(margin + 32, y + 18.5, contentWidth - 64, 6.5, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`Confirm on WhatsApp: ${displayPhone}`, pageWidth / 2, y + 23, { align: 'center' });

  y += 35;

  // Payment notice
  doc.setTextColor(36, 20, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Thank you for your purchase!', margin, y);
  y += 5.5;

  doc.setTextColor(94, 75, 96);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const noteLines = doc.splitTextToSize(
    safePdfText(
      `Please Note: We do not ship without payment. To confirm an order, please make the payment via UPI / WhatsApp at ${displayPhone} and confirm your order. You can check products through a video call before making payment. Cash on Delivery (COD) is not available.`
    ),
    contentWidth
  );
  doc.text(noteLines, margin, y);
  y += noteLines.length * 4 + 5;

  // Order Summary Header
  doc.setTextColor(36, 20, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Order summary', margin, y);
  y += 3;

  doc.setDrawColor(106, 27, 109);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Table header
  doc.setTextColor(107, 87, 109);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ITEM', margin, y);
  doc.text('QTY', pageWidth - margin - 42, y, { align: 'center' });
  doc.text('AMOUNT', pageWidth - margin, y, { align: 'right' });
  y += 3;
  doc.setDrawColor(239, 227, 235);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  for (const item of order.items) {
    const lineName = safePdfText(item.name);
    const wrappedName = doc.splitTextToSize(lineName, contentWidth - 60);
    const noteText = item.customNote ? safePdfText(`Note: ${item.customNote}`) : '';
    const wrappedNote = noteText ? doc.splitTextToSize(noteText, contentWidth - 60) : [];
    const rowHeight = Math.max(8, wrappedName.length * 4.5 + wrappedNote.length * 3.8 + 3);
    ensureSpace(rowHeight + 4);

    doc.setTextColor(36, 20, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(wrappedName, margin, y);

    if (wrappedNote.length > 0) {
      doc.setTextColor(106, 27, 109);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(wrappedNote, margin, y + wrappedName.length * 4.5);
    }

    doc.setTextColor(36, 20, 38);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(String(Number(item.quantity) || 1), pageWidth - margin - 42, y, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.text(
      safePdfText(pdfCurrency((Number(item.price) || 0) * (Number(item.quantity) || 1))),
      pageWidth - margin,
      y,
      { align: 'right' }
    );

    y += rowHeight;
    doc.setDrawColor(239, 227, 235);
    doc.line(margin, y - 2, pageWidth - margin, y - 2);
    y += 3;
  }

  // Totals Block (Right-aligned)
  ensureSpace(34);
  const totalsX = pageWidth - margin - 78;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(94, 75, 96);
  doc.text('Subtotal', totalsX, y + 3);
  doc.setTextColor(36, 20, 38);
  doc.text(safePdfText(pdfCurrency(subtotal)), pageWidth - margin, y + 3, { align: 'right' });

  doc.setTextColor(94, 75, 96);
  doc.text('Shipping', totalsX, y + 9);
  doc.text('To be confirmed', pageWidth - margin, y + 9, { align: 'right' });

  doc.text('Taxes', totalsX, y + 15);
  doc.setTextColor(36, 20, 38);
  doc.text('Rs. 0.00', pageWidth - margin, y + 15, { align: 'right' });

  doc.setDrawColor(220, 200, 214);
  doc.line(totalsX, y + 19, pageWidth - margin, y + 19);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(74, 21, 75);
  doc.text('Total', totalsX, y + 26);
  doc.text(safePdfText(pdfCurrency(total)), pageWidth - margin, y + 26, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 87, 109);
  doc.text('Total paid today', totalsX, y + 32);
  doc.setTextColor(36, 20, 38);
  doc.text(safePdfText(pdfCurrency(isPaid ? total : 0)), pageWidth - margin, y + 32, {
    align: 'right',
  });

  y += 40;

  // Customer Information Section
  ensureSpace(34);
  doc.setDrawColor(235, 220, 230);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setTextColor(36, 20, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Customer information', margin, y);
  y += 6;

  const colW = contentWidth / 2 - 4;
  doc.setFontSize(8.5);
  doc.text('Shipping address', margin, y);
  doc.text('Shipping & Payment method', margin + colW + 8, y);
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(94, 75, 96);
  const custInfoLines = [
    order.customerName || 'Customer',
    order.shippingAddress || 'Address to be confirmed on WhatsApp',
    order.customerPhone ? `Phone: ${order.customerPhone}` : '',
    order.customerEmail ? `Email: ${order.customerEmail}` : '',
  ].filter(Boolean);
  const wrappedCust = doc.splitTextToSize(safePdfText(custInfoLines.join('\n')), colW);
  doc.text(wrappedCust, margin, y);

  const methodLines = [
    'Pan-India Courier (Confirmed on WhatsApp)',
    'Payment: UPI / Bank Transfer',
    'Cash on Delivery (COD): Not available',
  ];
  doc.text(methodLines, margin + colW + 8, y);

  y += Math.max(wrappedCust.length, methodLines.length) * 4.2 + 8;

  // UPI Payment QR Code Box (exact order amount)
  ensureSpace(qrDataUrl ? 62 : 26);
  doc.setFillColor(252, 248, 250);
  doc.setDrawColor(197, 155, 56);
  doc.setLineWidth(0.6);
  const boxHeight = qrDataUrl ? 56 : 22;
  doc.roundedRect(margin, y, contentWidth, boxHeight, 3, 3, 'FD');

  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin + 6, y + 6, 44, 44, 2, 2, 'F');
    doc.addImage(qrDataUrl, 'PNG', margin + 8, y + 8, 40, 40);

    const textX = margin + 56;
    doc.setTextColor(106, 27, 109);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('SCAN & PAY VIA UPI', textX, y + 12);

    doc.setTextColor(36, 20, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(safePdfText(`Amount: ${pdfCurrency(total)}`), textX, y + 20);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(74, 21, 75);
    doc.text(safePdfText(`UPI ID: ${effectiveUpiId}`), textX, y + 27);

    doc.setTextColor(94, 75, 96);
    doc.setFontSize(8.5);
    doc.text(safePdfText(`Payee: ${effectivePayee}`), textX, y + 33);
    doc.text(safePdfText(`Order Ref: ${order.orderNumber}`), textX, y + 39);
    doc.setFontSize(8);
    doc.text(
      'Scan with GPay, PhonePe, Paytm, BHIM or any UPI app. Share payment screenshot on WhatsApp.',
      textX,
      y + 46,
      { maxWidth: contentWidth - 62 }
    );
  } else {
    doc.setTextColor(74, 21, 75);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('UPI Payment Instructions', margin + 6, y + 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(94, 75, 96);
    doc.text(
      safePdfText(
        `Please message us on WhatsApp at ${displayPhone} for our active UPI ID / QR code to pay ${pdfCurrency(total)}. (Tip: Add your UPI ID in Admin > Website to auto-generate exact-amount QR codes here.)`
      ),
      margin + 6,
      y + 15,
      { maxWidth: contentWidth - 12 }
    );
  }

  // Footer
  doc.setDrawColor(235, 220, 230);
  doc.setLineWidth(0.3);
  doc.line(margin, pageHeight - 16, pageWidth - margin, pageHeight - 16);
  doc.setTextColor(107, 87, 109);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    safePdfText(
      `Questions? Contact ${studioEmail} or WhatsApp ${displayPhone}  *  ${brandName}`
    ),
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' }
  );

  const safeOrderNum = order.orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `Order-${safeOrderNum || 'Invoice'}.pdf`;
  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  return {
    filename,
    bytes,
    base64: bytesToBase64(bytes),
    upiUri,
    qrDataUrl,
  };
}

async function loadBrowserLogoDataUrl(): Promise<string> {
  if (typeof fetch !== 'function') return '';
  try {
    const res = await fetch('/images/kartiki-logo.jpg');
    if (!res.ok) return '';
    const buf = new Uint8Array(await res.arrayBuffer());
    return `data:image/jpeg;base64,${bytesToBase64(buf)}`;
  } catch {
    return '';
  }
}

export async function downloadOrderPdf(
  order: Order,
  options: OrderPdfOptions = {}
): Promise<GeneratedOrderPdf> {
  const logoDataUrl = options.logoDataUrl ?? (await loadBrowserLogoDataUrl());
  const generated = await generateOrderPdfBytes(order, { ...options, logoDataUrl });
  const copy = new Uint8Array(generated.bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = generated.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return generated;
}
