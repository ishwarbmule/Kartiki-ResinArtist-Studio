import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import {
  buildConfirmedOrderWhatsAppMessage,
  buildWhatsAppUrl,
  calculateOrderTotals,
  formatINR,
} from '../utils/commerce';
import { downloadOrderPdf } from '../utils/orderPdf';
import type { OrderItem, PlacedOrderResponse } from '../types/store';

export function CartPage() {
  const {
    bag,
    products,
    updateBagQty,
    removeFromBag,
    clearBag,
    placeWebsiteOrder,
    siteContent,
    customer,
    customerToken,
    setCustomerSession,
    navigate,
    showToast,
  } = useStore();

  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [city, setCity] = useState(customer?.city || '');
  const [pincode, setPincode] = useState(customer?.pincode || '');
  const [orderNote, setOrderNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Mandatory passwordless Email OTP verification for guests
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [otpError, setOtpError] = useState('');

  const productImages = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of products) {
      if (p.images?.[0]) map[p.id] = p.images[0];
    }
    return map;
  }, [products]);

  useEffect(() => {
    if (customer) {
      setName((prev) => prev || customer.name || '');
      setPhone((prev) => prev || customer.phone || '');
      setEmail((prev) => prev || customer.email || '');
      setAddress((prev) => prev || customer.address || '');
      setCity((prev) => prev || customer.city || '');
      setPincode((prev) => prev || customer.pincode || '');
      setOtpSent(false);
      setOtpMessage('');
    }
  }, [customer]);

  const { itemCount, subtotal } = useMemo(() => calculateOrderTotals(bag), [bag]);

  const handleSendCheckoutOtp = async () => {
    setFormError('');
    setOtpError('');
    setOtpMessage('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setOtpError('Please enter a valid email address above first to receive your 6-digit OTP.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await fetch('/api/customer/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'email',
          email: cleanEmail,
          name: name.trim(),
          purpose: 'order',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setOtpError(data.error || 'Could not send OTP right now. Please try again.');
        return;
      }
      setOtpSent(true);
      setOtpMessage(data.message || `6-digit OTP sent to ${cleanEmail}.`);
      showToast('OTP sent to your email');
    } catch {
      setOtpError('Network error sending OTP. Please check your connection and try again.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyCheckoutOtp = async () => {
    setFormError('');
    setOtpError('');
    setOtpMessage('');
    const cleanEmail = email.trim().toLowerCase();
    const digits = otpCode.replace(/\D/g, '').slice(0, 6);
    if (digits.length !== 6) {
      setOtpError('Please enter the 6-digit OTP code from your email.');
      return;
    }
    setOtpVerifying(true);
    try {
      const res = await fetch('/api/customer/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'email',
          email: cleanEmail,
          code: digits,
          name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        customer?: any;
        isNewAccount?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setOtpError(data.error || 'Invalid or expired OTP code. Please try again.');
        return;
      }
      setCustomerSession(data.token, data.customer);
      setOtpSent(false);
      setOtpCode('');
      setOtpError('');
      showToast(
        data.isNewAccount
          ? 'Account created & verified! You can now place your order.'
          : 'Email verified! You can now place your order.'
      );
    } catch {
      setOtpError('Network error verifying OTP. Please try again.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (bag.length === 0) {
      setFormError('Your order bag is empty.');
      return;
    }
    const cleanName = name.trim();
    const cleanPhoneDigits = phone.replace(/\D/g, '');
    const cleanEmail = email.trim();
    const fullAddress = [address.trim(), city.trim(), pincode.trim()].filter(Boolean).join(', ');

    if (cleanName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (cleanPhoneDigits.length < 10) {
      setFormError('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address so we can send your OTP & order receipt PDF.');
      return;
    }
    if (address.trim().length < 5) {
      setFormError('Please enter your delivery address.');
      return;
    }
    if (!customerToken) {
      setFormError('Please verify your email with the 6-digit OTP below to auto-create your account and place your order.');
      if (!otpSent) {
        await handleSendCheckoutOtp();
      }
      return;
    }

    setSubmitting(true);
    try {
      const items: OrderItem[] = bag.map((item) => ({
        productId: item.productId,
        name: item.name,
        variantId: item.variantId,
        variantLabel: item.variantLabel,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        customNote: item.customNote,
      }));

      const order = await placeWebsiteOrder(
        items,
        {
          name: cleanName,
          phone: phone.trim(),
          email: cleanEmail || undefined,
          shippingAddress: fullAddress,
        },
        orderNote.trim() || undefined
      );

      setPlacedOrder(order);
      clearBag();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`Order ${order.orderNumber} placed successfully!`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not place your order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    const waMessage = buildConfirmedOrderWhatsAppMessage(placedOrder, siteContent.brandName);
    const waUrl = buildWhatsAppUrl(siteContent.whatsappNumber, waMessage);

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(waMessage);
        setCopied(true);
        showToast('Order message copied');
        window.setTimeout(() => setCopied(false), 2400);
      } catch {
        showToast('Please copy the message text manually');
      }
    };

    const handleDownloadPdf = async () => {
      setDownloadingPdf(true);
      try {
        await downloadOrderPdf(placedOrder, {
          siteContent,
          upiId: siteContent.upiId,
          upiPayeeName: siteContent.upiPayeeName,
          productImages,
        });
        showToast('Order PDF downloaded');
      } catch {
        showToast('Could not generate PDF right now');
      } finally {
        setDownloadingPdf(false);
      }
    };

    return (
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="overflow-hidden rounded-2xl border border-[#EBDCE6] bg-white shadow-sm">
          {/* Top Accent */}
          <div className="h-1.5 bg-gradient-to-r from-[#4A154B] via-[#6A1B6D] to-[#D4AF37]" />

          <div className="p-6 sm:p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F7EE] text-[#1FA855]">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <p className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-[#6A1B6D]">
              Order #{placedOrder.orderNumber}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#241426] sm:text-3xl">
              Order Placed!
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#5E4B60]">
              We have received your order request. To finalize shipping and payment, please{' '}
              <strong className="text-[#241426]">confirm your order via WhatsApp</strong> using the
              green button below.
            </p>

            {placedOrder.customerEmail && placedOrder.receiptEmailStatus === 'sent' && (
              <p className="mx-auto mt-3 max-w-md rounded-lg border border-[#1FA855]/25 bg-[#F2FBF5] px-3.5 py-2 text-xs font-medium text-[#177A3E]">
                Order confirmation &amp; receipt PDF sent to{' '}
                <strong className="font-semibold">{placedOrder.customerEmail}</strong> (check
                Spam/Promotions if not visible).
              </p>
            )}
            {placedOrder.customerEmail && placedOrder.receiptEmailStatus === 'failed' && (
              <p className="mx-auto mt-3 max-w-md rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                Your order is saved, but we couldn&apos;t email the receipt right now. Please tap{' '}
                <strong>Confirm Order via WhatsApp</strong> or download your Order PDF below.
              </p>
            )}

            {/* Primary WhatsApp Confirm CTA */}
            <div className="mx-auto mt-6 max-w-md rounded-xl border border-[#1FA855]/25 bg-[#F2FBF5] p-4 sm:p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#177A3E]">
                Final Step — Confirm Order via WhatsApp
              </p>
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#1FA855] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#198E47]"
              >
                <MessageCircle className="h-5 w-5" />
                <span>Confirm Order via WhatsApp</span>
              </a>
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#4D6355]">
                Please note: We do not ship without payment. Cash on Delivery (COD) is not
                available. You can request a video call check before paying via UPI.
              </p>
            </div>
          </div>

          {/* Order Summary */}
          <div className="border-t border-[#EFE3EB] bg-[#FCF8FA] px-6 py-5 sm:px-8">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#4A154B]">
              Order Summary
            </h2>
            <ul className="mt-3 divide-y divide-[#EFE3EB]">
              {placedOrder.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${idx}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#241426]">
                      {item.name}
                      {item.variantLabel ? (
                        <span className="ml-1.5 text-xs font-medium text-[#6A1B6D]">
                          ({item.variantLabel})
                        </span>
                      ) : null}{' '}
                      &times; {item.quantity}
                    </p>
                    {item.customNote && (
                      <p className="text-xs text-[#6A1B6D]">Note: {item.customNote}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-[#241426]">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-[#EBDCE6] pt-3">
              <span className="text-sm font-semibold text-[#5E4B60]">
                Estimated Total (Excl. Courier)
              </span>
              <span className="font-mono text-xl font-bold text-[#4A154B]">
                {formatINR(placedOrder.totalAmount)}
              </span>
            </div>

            {placedOrder.shippingAddress && (
              <p className="mt-3 text-xs text-[#5E4B60]">
                <strong className="text-[#241426]">Delivery Address:</strong>{' '}
                {placedOrder.shippingAddress}
              </p>
            )}
          </div>

          {/* Pre-made WhatsApp Message Box */}
          <div className="border-t border-[#EFE3EB] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B576D]">
                Pre-made WhatsApp Message
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-[#D8C6D6] px-2.5 py-1 text-xs font-semibold text-[#4A154B] hover:bg-[#FCF8FA]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <pre className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3.5 font-sans text-xs leading-relaxed text-[#241426]">
              {waMessage}
            </pre>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#6A1B6D] px-4 text-xs font-semibold text-[#6A1B6D] hover:bg-[#F7E4EF] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{downloadingPdf ? 'Preparing PDF...' : 'Download Order PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D8C6D6] px-4 text-xs font-semibold text-[#241426] hover:bg-[#FCF8FA]"
              >
                <span>View My Orders</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white hover:bg-[#561359]"
              >
                <span>Continue Shopping</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:py-10 sm:pb-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6A1B6D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Continue Shopping</span>
          </button>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#241426] sm:text-3xl">
            Your Order Bag ({itemCount})
          </h1>
        </div>
        {bag.length > 0 && (
          <button
            type="button"
            onClick={clearBag}
            className="text-xs font-semibold text-[#7A647C] hover:text-red-700"
          >
            Clear Bag
          </button>
        )}
      </div>

      {bag.length === 0 ? (
        <div className="rounded-2xl border border-[#EBDCE6] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F7E4EF] text-[#6A1B6D]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-[#241426]">
            Your order bag is empty
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6B576D]">
            Explore our handmade resin gifts, wedding frames, and raw materials to add items here.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-lg bg-[#6A1B6D] px-6 text-sm font-semibold text-white hover:bg-[#561359]"
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Bag Items */}
          <section className="space-y-3 lg:col-span-7">
            <div className="rounded-2xl border border-[#EBDCE6] bg-white divide-y divide-[#EFE3EB]">
              {bag.map((item) => {
                const bagKey = `${item.productId}::${item.variantId || 'default'}`;
                return (
                <div key={bagKey} className="flex gap-3.5 p-4 sm:gap-4 sm:p-5">
                  <button
                    type="button"
                    onClick={() => navigate(`/product/${item.slug}`)}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#EBDCE6] bg-[#FCF8FA] sm:h-24 sm:w-24"
                  >
                    <ResilientImage
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/product/${item.slug}`)}
                          className="text-left text-sm font-semibold text-[#241426] hover:text-[#6A1B6D] sm:text-base"
                        >
                          {item.name}
                        </button>
                        {item.variantLabel && (
                          <p className="mt-0.5 text-xs font-semibold text-[#6A1B6D]">
                            Option: {item.variantLabel}
                          </p>
                        )}
                        <p className="mt-0.5 font-mono text-xs text-[#6B576D]">
                          {formatINR(item.price)} each
                        </p>
                        {item.customNote && (
                          <p className="mt-1 text-xs text-[#6A1B6D]">Note: {item.customNote}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromBag(bagKey)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded-lg p-1.5 text-[#7A647C] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="inline-flex items-center rounded-lg border border-[#E0D2DE] bg-[#FCF8FA]">
                        <button
                          type="button"
                          onClick={() => updateBagQty(bagKey, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#4A154B] hover:bg-[#F7E4EF] rounded-l-lg"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[32px] text-center text-xs font-bold tabular-nums text-[#241426]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateBagQty(bagKey, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#4A154B] hover:bg-[#F7E4EF] rounded-r-lg"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-[#4A154B] sm:text-base">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </section>

          {/* Right: Customer Details + Order Summary + Place Order */}
          <section className="lg:col-span-5">
            <form
              onSubmit={handlePlaceOrder}
              className="rounded-2xl border border-[#EBDCE6] bg-white p-5 sm:p-6 space-y-4 lg:sticky lg:top-24"
            >
              <h2 className="font-display text-xl font-bold text-[#241426]">
                Delivery Details
              </h2>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label htmlFor="cart-name" className="block text-xs font-semibold text-[#241426]">
                    Full Name *
                  </label>
                  <input
                    id="cart-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Priya Deshmukh"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cart-phone" className="block text-xs font-semibold text-[#241426]">
                      WhatsApp / Phone *
                    </label>
                    <input
                      id="cart-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit number"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-email" className="block text-xs font-semibold text-[#241426]">
                      Email (for receipt &amp; PDF) *
                    </label>
                    <input
                      id="cart-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cart-address" className="block text-xs font-semibold text-[#241426]">
                    Shipping Address *
                  </label>
                  <textarea
                    id="cart-address"
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat No., Street, Landmark"
                    className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-2.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cart-city" className="block text-xs font-semibold text-[#241426]">
                      City / State
                    </label>
                    <input
                      id="cart-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Pune, MH"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="cart-pincode" className="block text-xs font-semibold text-[#241426]">
                      Pincode
                    </label>
                    <input
                      id="cart-pincode"
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      placeholder="411038"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="cart-note" className="block text-xs font-semibold text-[#241426]">
                    Customization / Gift Note (Optional)
                  </label>
                  <textarea
                    id="cart-note"
                    rows={2}
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Colors, names, dates, or gift message..."
                    className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-2.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[#EFE3EB] pt-4 text-sm">
                <div className="flex items-center justify-between text-[#5E4B60]">
                  <span>Items ({itemCount})</span>
                  <span className="font-mono font-semibold text-[#241426]">
                    {formatINR(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5E4B60]">
                  <span>Shipping</span>
                  <span className="text-xs font-medium text-[#6B576D]">
                    Confirmed on WhatsApp
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#EFE3EB] pt-2.5">
                  <span className="font-bold text-[#241426]">Total</span>
                  <span className="font-mono text-xl font-bold text-[#4A154B]">
                    {formatINR(subtotal)}
                  </span>
                </div>
              </div>

              {/* Passwordless Email OTP Account Verification */}
              <div className="rounded-xl border border-[#EBDCE6] bg-[#FCF8FA] p-3.5 space-y-2.5">
                {customerToken && customer ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#177A3E]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Account verified as <strong>{customer.email}</strong> (no password needed).
                    </span>
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-bold text-[#4A154B]">
                      Quick Account Verification (No Password Needed)
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#6B576D]">
                      Verify your email with a 6-digit OTP to auto-create your customer account and
                      track all orders.
                    </p>
                    {otpError && (
                      <p
                        role="alert"
                        className="rounded-md bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-medium text-red-700"
                      >
                        {otpError}
                      </p>
                    )}
                    {otpMessage && (
                      <p className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
                        {otpMessage}
                      </p>
                    )}
                    {!otpSent ? (
                      <button
                        type="button"
                        onClick={handleSendCheckoutOtp}
                        disabled={otpSending}
                        className="w-full min-h-[40px] rounded-lg border border-[#6A1B6D] bg-white px-4 text-xs font-bold text-[#6A1B6D] hover:bg-[#F7E4EF] disabled:opacity-60"
                      >
                        {otpSending ? 'Sending OTP...' : 'Send 6-Digit Email OTP'}
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={12}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleVerifyCheckoutOtp();
                              }
                            }}
                            placeholder="Enter 6-digit OTP"
                            className="h-10 flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 font-mono text-sm tracking-widest focus:border-[#6A1B6D] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyCheckoutOtp}
                            disabled={otpVerifying}
                            className="h-10 rounded-lg bg-[#1FA855] px-4 text-xs font-bold text-white hover:bg-[#198E47] disabled:opacity-60"
                          >
                            {otpVerifying ? 'Checking...' : 'Verify'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleSendCheckoutOtp}
                          disabled={otpSending}
                          className="text-[11px] font-semibold text-[#6A1B6D] hover:underline"
                        >
                          {otpSending ? 'Resending...' : 'Resend OTP code'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !customerToken}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-bold text-white transition-colors hover:bg-[#561359] disabled:opacity-55"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'Placing Order...'
                    : customerToken
                      ? `Place Order · ${formatINR(subtotal)}`
                      : 'Verify OTP Above to Place Order'}
                </span>
              </button>

              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#6B576D]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1FA855]" />
                <span>
                  After placing your order, confirm via WhatsApp with your pre-made order message.
                  We do not ship without payment (no COD).
                </span>
              </p>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
