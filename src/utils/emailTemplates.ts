import type { Order, OrderItem, OrderStatus, SiteContent } from '../types/store';
import {
  buildConfirmedOrderWhatsAppMessage,
  buildUpiPayUri,
  buildWhatsAppUrl,
  isValidUpiId,
} from './commerce.js';

export interface OrderEmailOptions {
  siteContent?: Partial<SiteContent>;
  storeUrl?: string;
  productImages?: Record<string, string>;
  upiId?: string;
  upiPayeeName?: string;
  qrDataUrl?: string;
  customNote?: string;
}

function formatINRSimple(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

function formatINRAmountDecimals(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHrefUrl(url?: string, fallback = '#'): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('upi://pay?') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return fallback;
}

function resolveAbsoluteAssetUrl(rawUrl: string | undefined, storeUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && storeUrl) {
    const cleanBase = storeUrl.replace(/\/+$/, '');
    if (cleanBase.startsWith('https://') || cleanBase.startsWith('http://')) {
      return `${cleanBase}${trimmed}`;
    }
  }
  return '';
}

function safeDataImageUrl(dataUrl?: string): string {
  if (!dataUrl) return '';
  const trimmed = dataUrl.trim();
  if (trimmed.startsWith('data:image/png;base64,')) {
    return trimmed;
  }
  return '';
}

function wrapEmailLayout(
  title: string,
  preheader: string,
  bodyHtml: string,
  storeUrl = 'https://kartiki-resinartist-studio.vercel.app'
): string {
  const logoSrc = resolveAbsoluteAssetUrl('/images/kartiki-logo.jpg', storeUrl);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FCF8FA;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#241426;">
  <span style="display:none!important;opacity:0;color:transparent;height:0;width:0;">${escapeHtml(preheader)}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FCF8FA;padding:24px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #EBDCE6;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#4A154B,#6A1B6D);padding:22px 28px;text-align:left;">
              ${
                logoSrc
                  ? `<div style="display:inline-block;background-color:#FFFFFF;border-radius:10px;padding:6px 12px;margin-bottom:12px;">
                      <img src="${escapeHtml(logoSrc)}" alt="Kartiki ResinArt Studio" height="36" style="display:block;height:36px;width:auto;max-width:170px;border:0;" />
                    </div>`
                  : ''
              }
              <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E5CE8E;font-weight:700;">Kartiki ResinArt Studio · Pune</p>
              <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:24px;color:#FFFFFF;line-height:1.25;">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;font-size:14px;line-height:1.65;color:#3E2C40;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FCF8FA;border-top:1px solid #EFE3EB;padding:18px 28px;font-size:12px;color:#6B576D;line-height:1.5;">
              <p style="margin:0 0 6px;"><strong style="color:#6A1B6D;">Kartiki ResinArt Studio</strong> — Handmade Resin Art, Preservation &amp; Raw Materials</p>
              <p style="margin:0;">WhatsApp / Phone: +919226615459 · Email: kartikiresinartist31@gmail.com</p>
              <p style="margin:6px 0 0;">Instagram: @kartiki_resinart_studio · Studio 14, Kothrud Artisans Lane, Pune</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmail(name: string, email: string) {
  const safeName = escapeHtml(name || 'Art Lover');
  const subject = 'Welcome to Kartiki ResinArt Studio';
  const html = wrapEmailLayout(
    'Welcome to Our Studio Family',
    'Your Kartiki ResinArt Studio customer account is ready.',
    `<p style="margin:0 0 14px;">Namaste <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 14px;">Thank you for creating your account with <strong>Kartiki ResinArt Studio</strong> (${escapeHtml(email)}). You can now track your WhatsApp orders live, save your shipping details, and request custom wedding varmala preservation or handmade gifts anytime.</p>
    <div style="margin:20px 0;padding:16px 20px;background-color:#F7E4EF;border-radius:12px;border:1px solid #EBDCE6;">
      <p style="margin:0 0 6px;font-weight:700;color:#6A1B6D;">Need quick customization help?</p>
      <p style="margin:0;font-size:13px;">Message Kartiki directly on WhatsApp at <strong>+919226615459</strong> or reply to <strong>kartikiresinartist31@gmail.com</strong>.</p>
    </div>
    <p style="margin:16px 0 0;">Warmly,<br/><strong>Kartiki</strong><br/>Founder &amp; Resin Artist</p>`
  );
  const text = `Namaste ${name},\n\nWelcome to Kartiki ResinArt Studio! Your customer account (${email}) is active. Track your orders anytime on our website or message us on WhatsApp at +919226615459.\n\nWarmly,\nKartiki ResinArt Studio`;
  return { subject, html, text };
}

export function buildForgotPasswordEmail(name: string, resetCode: string, isAdmin = false) {
  const subject = isAdmin
    ? 'Admin Password Reset Code — Kartiki ResinArt Studio'
    : 'Reset Your Password — Kartiki ResinArt Studio';
  const html = wrapEmailLayout(
    'Password Reset Verification Code',
    `Your 6-digit password reset code is ${resetCode}`,
    `<p style="margin:0 0 14px;">Hi <strong>${escapeHtml(name || 'there')}</strong>,</p>
    <p style="margin:0 0 14px;">We received a request to reset your ${isAdmin ? 'Studio Admin' : 'customer account'} password. Enter the verification code below within <strong>15 minutes</strong> to set a new password:</p>
    <div style="margin:22px 0;padding:18px;text-align:center;background-color:#FCF8FA;border:2px dashed #C59B38;border-radius:12px;">
      <span style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#6A1B6D;">${escapeHtml(resetCode)}</span>
    </div>
    <p style="margin:0 0 10px;font-size:13px;color:#6B576D;">If you did not request a password reset, you can safely ignore this email—your account remains secure.</p>`
  );
  const text = `Hi ${name || 'there'},\n\nYour password reset verification code is: ${resetCode}\nThis code expires in 15 minutes.\n\nKartiki ResinArt Studio (+919226615459)`;
  return { subject, html, text };
}

export function buildPasswordChangedEmail(name: string) {
  const subject = 'Your Password Was Updated — Kartiki ResinArt Studio';
  const html = wrapEmailLayout(
    'Password Updated Successfully',
    'Security confirmation for your Kartiki ResinArt Studio account.',
    `<p style="margin:0 0 14px;">Hi <strong>${escapeHtml(name || 'there')}</strong>,</p>
    <p style="margin:0 0 14px;">This is a confirmation that the password for your Kartiki ResinArt Studio account was recently updated.</p>
    <p style="margin:0;font-size:13px;color:#6B576D;">If you did not make this change, please contact us immediately at <strong>kartikiresinartist31@gmail.com</strong> or <strong>+919226615459</strong>.</p>`
  );
  const text = `Hi ${name || 'there'},\n\nYour Kartiki ResinArt Studio password was updated successfully. If this wasn't you, contact kartikiresinartist31@gmail.com or +919226615459.`;
  return { subject, html, text };
}

function buildItemsTableHtml(items: OrderItem[]): string {
  const rows = items
    .map(
      (item) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #EFE3EB;">
          <strong style="color:#241426;">${escapeHtml(item.name)}</strong>
          ${item.customNote ? `<br/><span style="font-size:12px;color:#6A1B6D;">Note: ${escapeHtml(item.customNote)}</span>` : ''}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #EFE3EB;text-align:center;">${Number(item.quantity) || 1}</td>
        <td style="padding:10px 0;border-bottom:1px solid #EFE3EB;text-align:right;font-weight:700;color:#6A1B6D;">${formatINRSimple(item.price * item.quantity)}</td>
      </tr>`
    )
    .join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;font-size:13px;">
    <thead>
      <tr style="border-bottom:2px solid #EBDCE6;color:#6B576D;text-transform:uppercase;font-size:11px;">
        <th align="left" style="padding:8px 0;">Item</th>
        <th align="center" style="padding:8px;">Qty</th>
        <th align="right" style="padding:8px 0;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function buildOrderSummaryRowsHtml(
  items: OrderItem[],
  productImages: Record<string, string>,
  storeUrl?: string
): string {
  return items
    .map((item) => {
      const rawImg = item.image || productImages[item.productId] || '';
      const imgSrc = resolveAbsoluteAssetUrl(rawImg, storeUrl);
      const lineTotal = (Number(item.price) || 0) * (Number(item.quantity) || 1);
      const thumbHtml = imgSrc
        ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" width="54" height="54" style="display:block;width:54px;height:54px;object-fit:cover;border-radius:8px;border:1px solid #EBDCE6;" />`
        : `<table role="presentation" width="54" height="54" cellspacing="0" cellpadding="0" style="width:54px;height:54px;border-radius:8px;border:1px solid #EBDCE6;background-color:#F7E4EF;"><tr><td align="center" valign="middle" style="font-family:Georgia,serif;font-size:18px;font-weight:700;color:#6A1B6D;">K</td></tr></table>`;

      return `<tr>
        <td style="padding:14px 0;border-bottom:1px solid #EFE3EB;vertical-align:middle;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td width="66" style="width:66px;vertical-align:middle;padding-right:12px;">
                ${thumbHtml}
              </td>
              <td style="vertical-align:middle;padding-right:10px;">
                <p style="margin:0;font-size:14px;font-weight:600;color:#241426;line-height:1.35;">${escapeHtml(item.name)} &times; ${Number(item.quantity) || 1}</p>
                ${
                  item.customNote
                    ? `<p style="margin:4px 0 0;font-size:12px;color:#6A1B6D;line-height:1.3;">Note: ${escapeHtml(item.customNote)}</p>`
                    : ''
                }
              </td>
              <td align="right" style="vertical-align:middle;white-space:nowrap;font-size:14px;font-weight:600;color:#241426;">
                ${escapeHtml(formatINRAmountDecimals(lineTotal))}
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
    })
    .join('');
}

function renderBrandedOrderDocumentEmail(params: {
  order: Order;
  options?: OrderEmailOptions;
  headline: string;
  leadText: string;
  subject: string;
  isPaymentReminder?: boolean;
}) {
  const { order, options = {}, headline, leadText, subject, isPaymentReminder } = params;
  const site = options.siteContent || {};
  const brandName = site.brandName?.trim() || 'Kartiki ResinArt Studio';
  const whatsappNumber = site.whatsappNumber?.trim() || '919226615459';
  const displayPhone = site.displayPhone?.trim() || '+919226615459';
  const studioEmail = site.email?.trim() || 'kartikiresinartist31@gmail.com';
  const storeUrl = (options.storeUrl || 'https://kartiki-resinartist-studio.vercel.app').replace(
    /\/+$/,
    ''
  );
  const logoUrl = resolveAbsoluteAssetUrl(site.logoUrl || '/images/kartiki-logo.jpg', storeUrl);
  const productImages = options.productImages || {};
  const effectiveUpiId = (options.upiId ?? site.upiId ?? '').trim();
  const effectivePayee = (options.upiPayeeName ?? site.upiPayeeName ?? brandName).trim();
  const upiUri = isValidUpiId(effectiveUpiId)
    ? buildUpiPayUri({
        upiId: effectiveUpiId,
        payeeName: effectivePayee,
        amount: order.totalAmount,
        orderNumber: order.orderNumber,
      })
    : '';

  const waMessage = buildConfirmedOrderWhatsAppMessage(order, brandName);
  const waConfirmUrl = buildWhatsAppUrl(whatsappNumber, waMessage);
  const viewOrderUrl = safeHrefUrl(`${storeUrl}/account`, storeUrl);
  const visitStoreUrl = safeHrefUrl(storeUrl, '#');
  const subtotal = order.items.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1),
    0
  );
  const total = Number.isFinite(order.totalAmount) ? order.totalAmount : subtotal;
  const qrSrc = safeDataImageUrl(options.qrDataUrl);
  const isPaid = order.status === 'Paid' || order.status === 'Shipped' || order.status === 'Delivered';

  const brandMarkHtml = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(brandName)}" height="54" style="height:54px;width:auto;max-width:210px;display:block;border:0;" />`
    : `<table role="presentation" cellspacing="0" cellpadding="0">
        <tr>
          <td style="padding-right:10px;vertical-align:middle;">
            <table role="presentation" width="42" height="42" cellspacing="0" cellpadding="0" style="width:42px;height:42px;border-radius:10px;background-color:#4A154B;border:1px solid #C59B38;">
              <tr><td align="center" valign="middle" style="font-family:Georgia,serif;font-size:22px;font-weight:700;color:#E5CE8E;">K</td></tr>
            </table>
          </td>
          <td style="vertical-align:middle;">
            <p style="margin:0;font-family:Georgia,serif;font-size:18px;font-weight:700;color:#4A154B;line-height:1.15;">${escapeHtml(brandName)}</p>
            <p style="margin:2px 0 0;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#B58A28;font-weight:700;">HANDMADE IN PUNE</p>
          </td>
        </tr>
      </table>`;

  const paymentBlockHtml =
    isPaymentReminder && (isValidUpiId(effectiveUpiId) || qrSrc)
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0;background-color:#FCF8FA;border:1px solid #C59B38;border-radius:12px;">
          <tr>
            <td style="padding:18px 20px;text-align:center;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#6A1B6D;font-weight:700;">Scan &amp; Pay via UPI</p>
              <p style="margin:0 0 12px;font-size:18px;font-weight:700;color:#241426;">Exact Amount: ${escapeHtml(formatINRAmountDecimals(total))}</p>
              ${
                qrSrc
                  ? `<img src="${escapeHtml(qrSrc)}" alt="UPI QR Code for Order ${escapeHtml(order.orderNumber)}" width="176" height="176" style="display:block;margin:0 auto 12px;border:4px solid #FFFFFF;border-radius:10px;" />`
                  : ''
              }
              ${
                isValidUpiId(effectiveUpiId)
                  ? `<p style="margin:0 0 6px;font-size:13px;color:#3E2C40;">UPI ID: <strong style="color:#4A154B;font-family:monospace;">${escapeHtml(effectiveUpiId)}</strong></p>
                     <p style="margin:0 0 12px;font-size:12px;color:#6B576D;">Payee: ${escapeHtml(effectivePayee)} &middot; GPay, PhonePe, Paytm or any UPI app</p>`
                  : ''
              }
              ${
                upiUri
                  ? `<a href="${escapeHtml(safeHrefUrl(upiUri, '#'))}" style="display:inline-block;padding:10px 20px;background-color:#6A1B6D;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">Pay ${escapeHtml(formatINRSimple(total))} with UPI App</a>`
                  : ''
              }
              ${
                options.customNote?.trim()
                  ? `<p style="margin:14px 0 0;padding-top:12px;border-top:1px solid #EBDCE6;font-size:13px;color:#3E2C40;text-align:left;white-space:pre-wrap;">${escapeHtml(options.customNote.trim())}</p>`
                  : ''
              }
              <p style="margin:12px 0 0;font-size:11px;color:#6B576D;">Your branded Order Placed PDF invoice with the embedded UPI QR code is attached to this email.</p>
            </td>
          </tr>
        </table>`
      : '';

  const addressLines = [
    order.customerName?.trim() || 'Customer',
    order.shippingAddress?.trim() || '',
    order.customerPhone?.trim() ? `Phone: ${order.customerPhone.trim()}` : '',
    order.customerEmail?.trim() ? `Email: ${order.customerEmail.trim()}` : '',
  ].filter(Boolean);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
  <style>
    @media only screen and (max-width: 520px) {
      .email-container { width: 100% !important; border-radius: 10px !important; }
      .email-pad { padding-left: 18px !important; padding-right: 18px !important; }
      .stack-col { display: block !important; width: 100% !important; text-align: left !important; padding-top: 8px !important; }
      .cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FCF8FA;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#241426;-webkit-text-size-adjust:100%;">
  <span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${escapeHtml(
    `${order.orderNumber} — ${formatINRSimple(total)} · ${headline}`
  )}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FCF8FA;padding:20px 8px;">
    <tr>
      <td align="center">
        <table role="presentation" class="email-container" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #EBDCE6;border-radius:16px;overflow:hidden;">
          <!-- Gold & Plum Top Accent Bar -->
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#4A154B 0%,#6A1B6D 55%,#D4AF37 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Top Banner: Order Received + Green WhatsApp Confirm Button -->
          <tr>
            <td class="email-pad" style="padding:28px 34px 18px;text-align:center;">
              <h1 style="margin:0;font-family:Georgia,serif;font-size:24px;font-weight:700;color:#4A154B;line-height:1.25;">${escapeHtml(headline)}</h1>
              <p style="margin:12px auto 18px;max-width:440px;font-size:14px;line-height:1.55;color:#5E4B60;">
                ${escapeHtml(leadText)}
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(safeHrefUrl(waConfirmUrl, '#'))}" class="cta-btn" style="display:block;width:100%;box-sizing:border-box;background-color:#1FA855;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:14px 20px;border-radius:8px;letter-spacing:0.2px;">
                      Click Here To Confirm Order on WhatsApp
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td class="email-pad" style="padding:0 34px;">
              <div style="border-top:1px solid #EFE3EB;height:1px;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>

          <!-- Brand Logo & ORDER # Header -->
          <tr>
            <td class="email-pad" style="padding:24px 34px 10px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    ${brandMarkHtml}
                  </td>
                  <td class="stack-col" align="right" style="vertical-align:middle;white-space:nowrap;">
                    <p style="margin:0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#6B576D;font-weight:600;">ORDER #${escapeHtml(order.orderNumber)}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Thank You & Important Payment Notice -->
          <tr>
            <td class="email-pad" style="padding:12px 34px 22px;">
              <h2 style="margin:0 0 10px;font-family:Georgia,serif;font-size:21px;font-weight:700;color:#241426;">Thank you for your purchase!</h2>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#5E4B60;">
                <strong style="color:#4A154B;">Please Note:</strong> We do not ship without payment. To confirm an order, please make the payment via WhatsApp at <strong style="color:#241426;">${escapeHtml(displayPhone)}</strong> and confirm your order. You can check the products through a video call before making the payment. Cash on Delivery (COD) is not available.
              </p>

              <!-- Action Links -->
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding-right:16px;vertical-align:middle;">
                    <a href="${escapeHtml(viewOrderUrl)}" style="display:inline-block;background-color:#6A1B6D;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:12px 22px;border-radius:8px;">View your order</a>
                  </td>
                  <td style="vertical-align:middle;font-size:13px;color:#6B576D;">
                    or <a href="${escapeHtml(visitStoreUrl)}" style="color:#6A1B6D;font-weight:600;text-decoration:underline;">Visit our store</a>
                  </td>
                </tr>
              </table>

              ${paymentBlockHtml}
            </td>
          </tr>

          <!-- Order Summary -->
          <tr>
            <td class="email-pad" style="padding:6px 34px 10px;">
              <h3 style="margin:0 0 6px;font-size:17px;font-weight:700;color:#241426;border-bottom:1px solid #EFE3EB;padding-bottom:10px;">Order summary</h3>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                ${buildOrderSummaryRowsHtml(order.items, productImages, storeUrl)}
              </table>
            </td>
          </tr>

          <!-- Totals Block -->
          <tr>
            <td class="email-pad" style="padding:10px 34px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td class="stack-col" width="42%" style="width:42%;">&nbsp;</td>
                  <td class="stack-col" width="58%" style="width:58%;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;color:#5E4B60;">
                      <tr>
                        <td style="padding:5px 0;">Subtotal</td>
                        <td align="right" style="padding:5px 0;font-weight:600;color:#241426;">${escapeHtml(formatINRAmountDecimals(subtotal))}</td>
                      </tr>
                      <tr>
                        <td style="padding:5px 0;">Shipping</td>
                        <td align="right" style="padding:5px 0;color:#5E4B60;">To be confirmed</td>
                      </tr>
                      <tr>
                        <td style="padding:5px 0 12px;">Taxes</td>
                        <td align="right" style="padding:5px 0 12px;font-weight:600;color:#241426;">Rs. 0.00</td>
                      </tr>
                      <tr>
                        <td style="padding:12px 0;border-top:1px solid #EBDCE6;font-size:15px;font-weight:700;color:#241426;">Total</td>
                        <td align="right" style="padding:12px 0;border-top:1px solid #EBDCE6;font-size:20px;font-weight:700;color:#4A154B;">${escapeHtml(formatINRAmountDecimals(total))}</td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0 0;font-size:13px;color:#6B576D;">Total paid today</td>
                        <td align="right" style="padding:6px 0 0;font-size:13px;font-weight:600;color:#241426;">${escapeHtml(formatINRAmountDecimals(isPaid ? total : 0))}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td class="email-pad" style="padding:0 34px;">
              <div style="border-top:1px solid #EFE3EB;height:1px;font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>

          <!-- Customer Information -->
          <tr>
            <td class="email-pad" style="padding:22px 34px 26px;">
              <h3 style="margin:0 0 14px;font-size:16px;font-weight:700;color:#241426;">Customer information</h3>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td class="stack-col" width="52%" style="width:52%;vertical-align:top;padding-right:16px;">
                    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#241426;">Shipping address</p>
                    <p style="margin:0;font-size:13px;line-height:1.55;color:#5E4B60;">
                      ${addressLines.map((line) => escapeHtml(line)).join('<br/>')}
                    </p>
                  </td>
                  <td class="stack-col" width="48%" style="width:48%;vertical-align:top;">
                    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#241426;">Shipping method</p>
                    <p style="margin:0 0 14px;font-size:13px;color:#5E4B60;">Pan-India Courier (Confirmed on WhatsApp)</p>
                    <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#241426;">Payment method</p>
                    <p style="margin:0;font-size:13px;color:#5E4B60;">UPI / Bank Transfer (No COD)</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-pad" style="background-color:#FCF8FA;border-top:1px solid #EFE3EB;padding:18px 34px;font-size:12px;color:#6B576D;line-height:1.55;">
              <p style="margin:0;">If you have any questions, reply to this email or contact us at <a href="mailto:${escapeHtml(studioEmail)}" style="color:#6A1B6D;font-weight:600;text-decoration:none;">${escapeHtml(studioEmail)}</a> or WhatsApp <strong style="color:#241426;">${escapeHtml(displayPhone)}</strong>.</p>
              <p style="margin:6px 0 0;color:#8D758F;">&copy; ${new Date().getFullYear()} ${escapeHtml(brandName)} &middot; Handmade Resin Art &amp; Raw Materials</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${headline}`,
    `Order #${order.orderNumber} — ${brandName}`,
    '',
    leadText,
    `Confirm on WhatsApp: ${waConfirmUrl}`,
    '',
    'Please Note: We do not ship without payment. Cash on Delivery (COD) is not available.',
    '',
    'Order Summary:',
    ...order.items.map(
      (i) => `- ${i.quantity}x ${i.name}: ${formatINRAmountDecimals(i.price * i.quantity)}${i.customNote ? ` (Note: ${i.customNote})` : ''}`
    ),
    '',
    `Subtotal: ${formatINRAmountDecimals(subtotal)}`,
    `Shipping: To be confirmed`,
    `Taxes: Rs. 0.00`,
    `Total: ${formatINRAmountDecimals(total)}`,
    `Total paid today: ${formatINRAmountDecimals(isPaid ? total : 0)}`,
    isPaymentReminder && isValidUpiId(effectiveUpiId)
      ? `\nPay via UPI ID: ${effectiveUpiId} (${effectivePayee}) — Amount: Rs. ${total.toFixed(2)}`
      : '',
    '',
    `Customer: ${addressLines.join(', ')}`,
    '',
    `Questions? Email ${studioEmail} or WhatsApp ${displayPhone}.`,
  ]
    .filter((line) => line !== null && line !== undefined)
    .join('\n');

  return { subject, html, text };
}

export function buildOrderConfirmationEmail(order: Order, options?: OrderEmailOptions) {
  const brandName = options?.siteContent?.brandName?.trim() || 'Kartiki ResinArt Studio';
  return renderBrandedOrderDocumentEmail({
    order,
    options,
    headline: 'We Have Received Your Order!',
    leadText:
      'Share your order number or order name on WhatsApp and make the payment to confirm your order:',
    subject: `Order #${order.orderNumber} Received — ${brandName}`,
  });
}

export function buildPaymentPdfEmail(order: Order, options?: OrderEmailOptions) {
  const brandName = options?.siteContent?.brandName?.trim() || 'Kartiki ResinArt Studio';
  return renderBrandedOrderDocumentEmail({
    order,
    options,
    headline: `Payment Request — Order #${order.orderNumber}`,
    leadText:
      'Your Order Placed PDF with a scannable exact-amount UPI QR code is attached. Pay and share your screenshot on WhatsApp to confirm:',
    subject: `Payment Invoice for Order #${order.orderNumber} (${formatINRSimple(order.totalAmount)}) — ${brandName}`,
    isPaymentReminder: true,
  });
}

const STATUS_GUIDANCE: Record<OrderStatus, string> = {
  New: 'Your order request has been logged and is awaiting confirmation on WhatsApp.',
  Confirmed: 'Your custom design details are confirmed! Please complete UPI payment if pending.',
  Paid: 'Payment received! Our Pune studio has queued your resin piece for pouring & curing.',
  Shipped: 'Exciting news—your parcel has been carefully packed and dispatched via courier!',
  Delivered: 'Your order has been marked delivered. We hope your handmade resin piece brings joy!',
  Cancelled: 'This order request was cancelled. Message us on WhatsApp if you wish to reorder.',
};

export function buildOrderStatusEmail(order: Order) {
  const subject = `Order ${order.orderNumber} Status: ${order.status} — Kartiki ResinArt Studio`;
  const note = STATUS_GUIDANCE[order.status] || 'Your order status has been updated.';
  const html = wrapEmailLayout(
    `Order ${order.orderNumber} is ${order.status}`,
    `${order.orderNumber} status updated to ${order.status}`,
    `<p style="margin:0 0 12px;">Hi <strong>${escapeHtml(order.customerName || 'Customer')}</strong>,</p>
    <p style="margin:0 0 16px;">${escapeHtml(note)}</p>
    <div style="padding:14px 18px;border-radius:10px;background-color:#F7E4EF;margin-bottom:16px;">
      <span style="font-size:12px;color:#6B576D;text-transform:uppercase;">Current Status</span><br/>
      <strong style="font-size:18px;color:#6A1B6D;">${escapeHtml(order.status)}</strong>
      ${order.internalNotes ? `<p style="margin:8px 0 0;font-size:13px;color:#241426;"><strong>Studio Update:</strong> ${escapeHtml(order.internalNotes)}</p>` : ''}
    </div>
    ${buildItemsTableHtml(order.items)}
    <p style="margin:12px 0 0;text-align:right;font-size:15px;font-weight:700;color:#241426;">Order Total: ${formatINRSimple(order.totalAmount)}</p>`
  );
  const text = `Hi ${order.customerName || 'Customer'},\n\nYour order ${order.orderNumber} status is now: ${order.status}.\n${note}\n${order.internalNotes ? `Studio Update: ${order.internalNotes}\n` : ''}\nKartiki ResinArt Studio (+919226615459)`;
  return { subject, html, text };
}

export function buildContactInquiryEmail(inquiry: {
  name: string;
  phone: string;
  email?: string;
  message: string;
}) {
  const subject = `New Studio Inquiry from ${inquiry.name} — Kartiki ResinArt Studio`;
  const html = wrapEmailLayout(
    'New Website Inquiry Received',
    `Inquiry from ${inquiry.name} (${inquiry.phone})`,
    `<p style="margin:0 0 10px;"><strong>Name:</strong> ${escapeHtml(inquiry.name)}</p>
    <p style="margin:0 0 10px;"><strong>Phone / WhatsApp:</strong> ${escapeHtml(inquiry.phone)}</p>
    <p style="margin:0 0 10px;"><strong>Email:</strong> ${escapeHtml(inquiry.email || 'Not provided')}</p>
    <div style="margin-top:16px;padding:16px;background-color:#FCF8FA;border:1px solid #EBDCE6;border-radius:10px;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#6A1B6D;text-transform:uppercase;">Message</p>
      <p style="margin:0;white-space:pre-wrap;">${escapeHtml(inquiry.message)}</p>
    </div>`
  );
  const text = `New Website Inquiry\nName: ${inquiry.name}\nPhone: ${inquiry.phone}\nEmail: ${inquiry.email || 'N/A'}\nMessage:\n${inquiry.message}`;
  return { subject, html, text };
}

export function buildRestockAlertEmail(productName: string, productSlug: string) {
  const subject = `${productName} is Back in Stock! — Kartiki ResinArt Studio`;
  const html = wrapEmailLayout(
    'Back in Stock Alert',
    `${productName} is ready to order again.`,
    `<p style="margin:0 0 14px;">Great news! <strong>${escapeHtml(productName)}</strong> is freshly restocked at Kartiki ResinArt Studio.</p>
    <p style="margin:0 0 14px;">Since our handmade batches and studio raw materials sell quickly, tap below or message us on WhatsApp (<strong>+919226615459</strong>) to reserve yours right away.</p>
    <p style="margin:0;font-size:13px;color:#6B576D;">Product link path: /product/${escapeHtml(productSlug)}</p>`
  );
  const text = `${productName} is back in stock at Kartiki ResinArt Studio! Order on our website or message +919226615459 on WhatsApp.`;
  return { subject, html, text };
}

export function buildOtpLoginEmail(otpCode: string, recipientName?: string, purpose: 'login' | 'order' = 'login') {
  const safeName = escapeHtml(recipientName?.trim() || 'there');
  const subject =
    purpose === 'order'
      ? `Your Order Verification OTP: ${otpCode} — Kartiki ResinArt Studio`
      : `Your Sign-In OTP: ${otpCode} — Kartiki ResinArt Studio`;
  const intro =
    purpose === 'order'
      ? 'Use the 6-digit verification code below to verify your email and place your order with Kartiki ResinArt Studio. Your customer account will be linked automatically—no password needed!'
      : 'Use the 6-digit verification code below to sign in to your Kartiki ResinArt Studio account. No password required!';
  const html = wrapEmailLayout(
    purpose === 'order' ? 'Verify Your Email to Place Order' : 'Your One-Time Sign-In Code',
    `Your 6-digit OTP is ${otpCode} (valid for 10 minutes)`,
    `<p style="margin:0 0 12px;">Namaste <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 16px;">${escapeHtml(intro)}</p>
    <div style="margin:22px 0;padding:18px;text-align:center;background-color:#FCF8FA;border:2px dashed #C59B38;border-radius:12px;">
      <span style="font-family:monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#4A154B;">${escapeHtml(otpCode)}</span>
      <p style="margin:8px 0 0;font-size:12px;color:#6B576D;">Expires in 10 minutes · Do not share this code with anyone</p>
    </div>
    <p style="margin:0;font-size:12px;color:#6B576D;">If you did not request this code, you can safely ignore this email.</p>`
  );
  const text = `Namaste ${recipientName?.trim() || 'there'},\n\nYour Kartiki ResinArt Studio verification OTP is: ${otpCode}\nThis code expires in 10 minutes. Do not share it with anyone.`;
  return { subject, html, text };
}

