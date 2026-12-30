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
import type { Order, OrderItem } from '../types/store';

export function CartPage() {
  const {
    bag,
    updateBagQty,
    removeFromBag,
    clearBag,
    placeWebsiteOrder,
    siteContent,
    customer,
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
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (customer) {
      setName((prev) => prev || customer.name || '');
      setPhone((prev) => prev || customer.phone || '');
      setEmail((prev) => prev || customer.email || '');
      setAddress((prev) => prev || customer.address || '');
      setCity((prev) => prev || customer.city || '');
      setPincode((prev) => prev || customer.pincode || '');
    }
  }, [customer]);

  const { itemCount, subtotal } = useMemo(() => calculateOrderTotals(bag), [bag]);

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
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (address.trim().length < 5) {
      setFormError('Please enter your delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const items: OrderItem[] = bag.map((item) => ({
        productId: item.productId,
        name: item.name,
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
                      {item.name} &times; {item.quantity}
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
              {bag.map((item) => (
                <div key={item.productId} className="flex gap-3.5 p-4 sm:gap-4 sm:p-5">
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
                        <p className="mt-0.5 font-mono text-xs text-[#6B576D]">
                          {formatINR(item.price)} each
                        </p>
                        {item.customNote && (
                          <p className="mt-1 text-xs text-[#6A1B6D]">Note: {item.customNote}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromBag(item.productId)}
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
                          onClick={() => updateBagQty(item.productId, item.quantity - 1)}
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
                          onClick={() => updateBagQty(item.productId, item.quantity + 1)}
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
              ))}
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
                      Email (for receipt)
                    </label>
                    <input
                      id="cart-email"
                      type="email"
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

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-bold text-white transition-colors hover:bg-[#561359] disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{submitting ? 'Placing Order...' : `Place Order · ${formatINR(subtotal)}`}</span>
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
