import { useEffect, useState } from 'react';
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateOrderTotals, formatINR } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

export function BagDrawer() {
  const {
    bag,
    bagOpen,
    setBagOpen,
    updateBagQty,
    removeFromBag,
    clearBag,
    startWhatsAppCheckout,
    customer,
    navigate,
  } = useStore();

  const [customerNote, setCustomerNote] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (customer) {
      setCustomerName((prev) => prev || customer.name);
      setCustomerPhone((prev) => prev || customer.phone);
      setCustomerEmail((prev) => prev || customer.email);
    }
  }, [customer]);

  if (!bagOpen) return null;

  const { itemCount, subtotal } = calculateOrderTotals(bag);

  const handleCheckout = async () => {
    if (bag.length === 0) return;
    setSubmitting(true);
    try {
      await startWhatsAppCheckout(
        bag.map((b) => ({
          productId: b.productId,
          name: b.name,
          price: b.price,
          quantity: b.quantity,
          customNote: b.customNote,
        })),
        customerNote,
        {
          name: customerName,
          phone: customerPhone,
          email: customerEmail,
        }
      );
      setBagOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#241426]/45 backdrop-blur-[2px]"
      onClick={() => setBagOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Order Bag"
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EBDCE6] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#6A1B6D]" />
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              Order Bag <span className="text-base font-sans font-normal text-[#5E4B60]">({itemCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setBagOpen(false)}
            aria-label="Close Order Bag"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8D8E3] text-[#4B394D] hover:bg-[#FCF8FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {bag.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-10 w-10 text-[#C59B38]" />
              <h3 className="mt-4 font-display text-2xl font-semibold text-[#241426]">
                Your Order Bag is Empty
              </h3>
              <p className="mt-2 max-w-xs text-sm text-[#5E4B60]">
                Explore handmade resin keepsakes, jewellery, and epoxy raw materials to build your WhatsApp order.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBagOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 rounded-lg bg-[#6A1B6D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {bag.map((item) => (
                <div
                  key={item.productId}
                  className="flex gap-4 rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-3.5"
                >
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-white">
                    <ResilientImage
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setBagOpen(false);
                          navigate(`/product/${item.slug}`);
                        }}
                        className="text-sm font-semibold text-[#241426] hover:text-[#6A1B6D]"
                      >
                        {item.name}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFromBag(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded p-1 text-[#7A647C] hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {item.customNote && (
                      <p className="mt-1 text-xs text-[#6A1B6D]">Note: {item.customNote}</p>
                    )}
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#D8C6D6] bg-white">
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.productId, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center text-[#4B394D] hover:text-[#6A1B6D]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums text-[#241426]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateBagQty(item.productId, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center text-[#4B394D] hover:text-[#6A1B6D]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-[#6A1B6D]">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <div className="space-y-3 border-t border-[#EBDCE6] pt-4">
                <div>
                  <label htmlFor="bag-name" className="block text-xs font-semibold text-[#5E4B60]">
                    Your Name (optional)
                  </label>
                  <input
                    id="bag-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Meera Joshi"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bag-phone" className="block text-xs font-semibold text-[#5E4B60]">
                      WhatsApp Number
                    </label>
                    <input
                      id="bag-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="e.g. 9823012345"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="bag-email" className="block text-xs font-semibold text-[#5E4B60]">
                      Email (for Order Updates)
                    </label>
                    <input
                      id="bag-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="bag-note" className="block text-xs font-semibold text-[#5E4B60]">
                    Customization / Gift Wrapping Note (optional)
                  </label>
                  <textarea
                    id="bag-note"
                    rows={2}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Colors, initials, or delivery city..."
                    className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-2.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {bag.length > 0 && (
          <div className="border-t border-[#EBDCE6] bg-[#FCF8FA] px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5E4B60]">Estimated Subtotal</span>
              <span className="text-xl font-bold tabular-nums text-[#6A1B6D]">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#7A647C]">
              Shipping ₹50–₹150 approx. Final quote &amp; UPI payment confirmed on WhatsApp.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleCheckout}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#1D9E4E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#178440] disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{submitting ? 'Preparing Order...' : 'Order All via WhatsApp'}</span>
              </button>
              <button
                type="button"
                onClick={clearBag}
                className="py-1 text-xs font-medium text-[#7A647C] hover:text-[#241426]"
              >
                Clear Order Bag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
