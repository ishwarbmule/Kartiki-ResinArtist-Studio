import type { Order, OrderItem, OrderStatus } from '../types/store';

function formatINRSimple(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapEmailLayout(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FCF8FA;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#241426;">
  <span style="display:none!important;opacity:0;color:transparent;height:0;width:0;">${escapeHtml(preheader)}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FCF8FA;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #EBDCE6;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#4A154B,#6A1B6D);padding:26px 32px;text-align:left;">
              <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E5CE8E;font-weight:700;">Kartiki ResinArt Studio · Pune</p>
              <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:26px;color:#FFFFFF;line-height:1.2;">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:14px;line-height:1.65;color:#3E2C40;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FCF8FA;border-top:1px solid #EFE3EB;padding:20px 32px;font-size:12px;color:#6B576D;line-height:1.5;">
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
        <td style="padding:10px 8px;border-bottom:1px solid #EFE3EB;text-align:center;">${item.quantity}</td>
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

export function buildOrderConfirmationEmail(order: Order) {
  const subject = `Order Request ${order.orderNumber} Received — Kartiki ResinArt Studio`;
  const html = wrapEmailLayout(
    `Order ${order.orderNumber} Logged`,
    `Thank you! Your order request for ${formatINRSimple(order.totalAmount)} has been received.`,
    `<p style="margin:0 0 12px;">Namaste <strong>${escapeHtml(order.customerName || 'Customer')}</strong>,</p>
    <p style="margin:0 0 14px;">We have logged your order request <strong>${escapeHtml(order.orderNumber)}</strong>. Please complete your WhatsApp chat with Kartiki (<strong>+919226615459</strong>) to finalize customization details, courier shipping (₹50–₹150 approx.), and UPI payment.</p>
    ${buildItemsTableHtml(order.items)}
    <p style="margin:12px 0 0;text-align:right;font-size:16px;font-weight:700;color:#6A1B6D;">Estimated Item Total: ${formatINRSimple(order.totalAmount)}</p>`
  );
  const text = `Namaste ${order.customerName || 'Customer'},\n\nOrder ${order.orderNumber} (${formatINRSimple(order.totalAmount)}) has been logged.\nItems: ${order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}\nConfirm on WhatsApp: +919226615459`;
  return { subject, html, text };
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
