import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Mail,
  MessageCircle,
  QrCode,
  Send,
  X,
} from 'lucide-react';
import type { Order, SiteContent } from '../../types/store';
import {
  buildCustomerPaymentWhatsAppMessage,
  buildUpiPayUri,
  buildWhatsAppUrl,
  formatINR,
  isValidUpiId,
} from '../../utils/commerce';
import { downloadOrderPdf, generateUpiQrDataUrl } from '../../utils/orderPdf';

interface OrderInvoiceModalProps {
  order: Order | null;
  siteContent: SiteContent;
  adminToken: string | null;
  productImages?: Record<string, string>;
  onClose: () => void;
  onSent: () => Promise<void> | void;
  onOpenSettings: () => void;
  showToast: (msg: string) => void;
}

export function OrderInvoiceModal({
  order,
  siteContent,
  adminToken,
  productImages = {},
  onClose,
  onSent,
  onOpenSettings,
  showToast,
}: OrderInvoiceModalProps) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const effectiveUpiId = (siteContent.upiId || '').trim();
  const effectivePayee = (siteContent.upiPayeeName || siteContent.brandName || 'Kartiki ResinArt Studio').trim();
  const upiValid = isValidUpiId(effectiveUpiId);

  const upiUri = useMemo(() => {
    if (!order || !upiValid) return '';
    return buildUpiPayUri({
      upiId: effectiveUpiId,
      payeeName: effectivePayee,
      amount: order.totalAmount,
      orderNumber: order.orderNumber,
    });
  }, [order, upiValid, effectiveUpiId, effectivePayee]);

  useEffect(() => {
    if (!order) return;
    setRecipientEmail(order.customerEmail || '');
    setCustomNote('');
    setEmailStatus(null);
  }, [order]);

  useEffect(() => {
    let active = true;
    if (!upiUri) {
      setQrDataUrl('');
      return;
    }
    generateUpiQrDataUrl(upiUri)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  if (!order) return null;

  const waMessage = buildCustomerPaymentWhatsAppMessage(
    order,
    upiValid ? effectiveUpiId : undefined,
    siteContent.brandName,
    customNote
  );
  const hasCustomerPhone = (order.customerPhone || '').replace(/\D/g, '').length >= 10;
  const waCustomerUrl = hasCustomerPhone
    ? buildWhatsAppUrl(order.customerPhone || '', waMessage)
    : '';

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const pdf = await downloadOrderPdf(order, {
        siteContent,
        upiId: effectiveUpiId,
        upiPayeeName: effectivePayee,
        productImages,
      });
      showToast(`Downloaded ${pdf.filename}`);
    } catch {
      showToast('Could not generate PDF');
    } finally {
      setDownloading(false);
    }
  };

  const handleSendWhatsAppWithPdf = async () => {
    setDownloading(true);
    try {
      await downloadOrderPdf(order, {
        siteContent,
        upiId: effectiveUpiId,
        upiPayeeName: effectivePayee,
        productImages,
      });
      showToast('PDF downloaded! Attach it inside the WhatsApp chat.');
    } catch {
      showToast('Could not download PDF');
    } finally {
      setDownloading(false);
    }
    if (waCustomerUrl) {
      window.open(waCustomerUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailStatus(null);
    const cleanEmail = recipientEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailStatus({ kind: 'err', text: 'Please enter a valid customer email address.' });
      return;
    }

    setSendingEmail(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/send-payment-pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          email: cleanEmail,
          customNote: customNote.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        emailLog?: { status?: string; errorMessage?: string };
        pdfFilename?: string;
      };
      if (!res.ok) {
        setEmailStatus({ kind: 'err', text: data.error || 'Could not send payment PDF email.' });
        return;
      }
      if (data.emailLog?.status === 'sent') {
        setEmailStatus({
          kind: 'ok',
          text: `Sent ${data.pdfFilename || 'Order PDF'} to ${cleanEmail} via Resend!`,
        });
        showToast('Payment PDF emailed to customer');
      } else if (data.emailLog?.status === 'failed') {
        setEmailStatus({
          kind: 'err',
          text: `Email failed: ${data.emailLog.errorMessage || 'Check Resend configuration.'}`,
        });
      } else {
        setEmailStatus({
          kind: 'ok',
          text: `Payment PDF prepared & logged for ${cleanEmail}. (Add RESEND_API_KEY to dispatch live emails.)`,
        });
      }
      await onSent();
    } catch {
      setEmailStatus({ kind: 'err', text: 'Network error sending email.' });
    } finally {
      setSendingEmail(false);
    }
  };

  const subtotal = order.items.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Order PDF & Payment for ${order.orderNumber}`}
    >
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#EBDCE6] max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#4A154B] to-[#6A1B6D] px-5 py-4 text-white shrink-0">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#E5CE8E]">
              Order Placed PDF &amp; UPI Payment
            </p>
            <h2 className="font-display text-xl font-bold">
              Order #{order.orderNumber} — {formatINR(order.totalAmount)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto p-4 sm:p-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Branded Invoice Preview + Exact-Amount UPI QR */}
          <div className="lg:col-span-7 space-y-4">
            <div className="overflow-hidden rounded-xl border border-[#EBDCE6] bg-white">
              <div className="h-1 bg-gradient-to-r from-[#4A154B] via-[#6A1B6D] to-[#D4AF37]" />
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-[#EFE3EB] pb-3">
                  <div>
                    <img
                      src={siteContent.logoUrl || '/images/kartiki-logo.png'}
                      alt={siteContent.brandName}
                      referrerPolicy="no-referrer"
                      className="h-11 w-auto object-contain"
                    />
                    <p className="mt-1 text-[11px] text-[#6B576D]">
                      {siteContent.displayPhone} · {siteContent.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-bold text-[#4A154B]">
                      ORDER #{order.orderNumber}
                    </p>
                    <p className="text-[11px] text-[#6B576D]">{order.createdAt.slice(0, 10)}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6B576D]">
                    Order Summary
                  </p>
                  <ul className="mt-2 divide-y divide-[#F4ECF1] text-xs">
                    {order.items.map((item, idx) => {
                      const thumbUrl = item.image || productImages[item.productId] || '';
                      return (
                        <li
                          key={`${item.productId}-${idx}`}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="h-11 w-11 shrink-0 rounded-lg border border-[#EBDCE6] object-cover"
                              />
                            ) : (
                              <div className="h-11 w-11 shrink-0 rounded-lg border border-[#EBDCE6] bg-[#FCF8FA] flex items-center justify-center text-[9px] font-semibold text-[#8E7A90]">
                                ART
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#241426] truncate">
                                {item.name} &times; {item.quantity}
                              </p>
                              {item.variantLabel && (
                                <p className="text-[11px] font-medium text-[#6A1B6D]">
                                  {item.variantLabel}
                                </p>
                              )}
                              {item.customNote && (
                                <p className="text-[11px] text-[#6B576D]">Note: {item.customNote}</p>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono font-semibold text-[#241426]">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-2 flex items-center justify-between border-t border-[#EBDCE6] pt-2 text-sm">
                    <span className="font-semibold text-[#5E4B60]">
                      Total Payable (Subtotal {formatINR(subtotal)})
                    </span>
                    <span className="font-mono text-lg font-bold text-[#4A154B]">
                      {formatINR(order.totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Exact-Amount UPI QR Code Block */}
                <div className="rounded-xl border border-[#C59B38]/60 bg-[#FCF8FA] p-4">
                  {upiValid && qrDataUrl ? (
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                      <img
                        src={qrDataUrl}
                        alt={`UPI QR Code for ${formatINR(order.totalAmount)}`}
                        className="h-32 w-32 shrink-0 rounded-lg border-2 border-white bg-white p-1 shadow-sm"
                      />
                      <div className="text-center sm:text-left">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6A1B6D]">
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Scan &amp; Pay via UPI</span>
                        </p>
                        <p className="mt-1 font-mono text-lg font-bold text-[#241426]">
                          {formatINR(order.totalAmount)}
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-[#4A154B]">
                          {effectiveUpiId}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B576D]">
                          Payee: {effectivePayee}
                        </p>
                        <p className="mt-1 text-[10px] text-[#6B576D]">
                          Auto-fills exact amount in GPay, PhonePe, Paytm &amp; BHIM.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-2">
                      <p className="text-xs font-bold text-[#4A154B]">
                        No UPI ID configured yet
                      </p>
                      <p className="mt-1 text-[11px] text-[#6B576D]">
                        Add your studio UPI ID (e.g. yourname@okicici) in Website Settings to
                        generate exact-amount QR codes on every order PDF.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSettings();
                        }}
                        className="mt-2.5 rounded-lg border border-[#6A1B6D] px-3 py-1.5 text-xs font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF]"
                      >
                        Configure UPI ID
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#4A154B] px-5 text-sm font-semibold text-white hover:bg-[#3A0F3B] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{downloading ? 'Generating PDF...' : `Download Order-${order.orderNumber}.pdf`}</span>
            </button>
          </div>

          {/* Right: Send PDF to Customer for Payment */}
          <div className="lg:col-span-5 space-y-4">
            {/* Optional shared note */}
            <div>
              <label className="block text-xs font-semibold text-[#241426]">
                Optional Message Note (Email &amp; WhatsApp)
              </label>
              <textarea
                rows={2}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. Courier charge ₹80 extra, or ready to dispatch tomorrow!"
                className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-2.5 text-xs focus:border-[#6A1B6D] focus:outline-none"
              />
            </div>

            {/* Option 1: Send PDF via Email (with attachment) */}
            <form
              onSubmit={handleSendEmail}
              className="rounded-xl border border-[#EBDCE6] bg-[#FCF8FA] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[#4A154B]">
                <Mail className="h-4 w-4" />
                <span>Send Payment PDF via Email</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#6B576D]">
                Attaches <span className="font-mono">Order-{order.orderNumber}.pdf</span> with the
                exact-amount UPI QR code directly to the customer’s inbox.
              </p>
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="customer@example.com"
                className="h-10 w-full rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs focus:border-[#6A1B6D] focus:outline-none"
              />
              {emailStatus && (
                <div
                  className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[11px] font-medium ${
                    emailStatus.kind === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {emailStatus.kind === 'ok' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
                  <span>{emailStatus.text}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={sendingEmail}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-xs font-bold text-white hover:bg-[#561359] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingEmail ? 'Sending PDF Email...' : 'Email PDF for Payment'}</span>
              </button>
            </form>

            {/* Option 2: Send PDF via WhatsApp */}
            <div className="rounded-xl border border-[#1FA855]/30 bg-[#F2FBF5] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#177A3E]">
                <MessageCircle className="h-4 w-4" />
                <span>Send PDF via WhatsApp</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#4D6355]">
                Downloads the PDF invoice and opens{' '}
                {hasCustomerPhone ? (
                  <strong>{order.customerPhone}</strong>
                ) : (
                  'WhatsApp'
                )}{' '}
                with the pre-made payment message so you can attach &amp; send it in one tap.
              </p>
              <button
                type="button"
                onClick={handleSendWhatsAppWithPdf}
                disabled={downloading || !hasCustomerPhone}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#1FA855] px-4 text-xs font-bold text-white hover:bg-[#198E47] disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" />
                <span>
                  {hasCustomerPhone
                    ? 'Download PDF & Open Customer WhatsApp'
                    : 'No Customer Phone Number on Order'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
