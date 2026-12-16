import React, { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function NotifyStockModal() {
  const { notifyTargetProduct, setNotifyTargetProduct, showToast } = useStore();
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!notifyTargetProduct) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || contact.trim().length < 5) {
      setError('Please enter a valid WhatsApp number or email address.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/notify-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: notifyTargetProduct.id,
          productName: notifyTargetProduct.name,
          contact: contact.trim(),
        }),
      });
      if (!res.ok) throw new Error('Request failed');
      showToast(`We will notify you when "${notifyTargetProduct.name}" is back in stock.`);
      setContact('');
      setNotifyTargetProduct(null);
    } catch {
      setError('Unable to save alert right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/50 p-4"
      onClick={() => setNotifyTargetProduct(null)}
      role="dialog"
      aria-modal="true"
      aria-label="Back in Stock Alert"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E8D8E3] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2 text-[#6A1B6D]">
            <Bell className="h-5 w-5" />
            <h2 className="font-display text-2xl font-bold text-[#241426]">Back in Stock Alert</h2>
          </div>
          <button
            type="button"
            onClick={() => setNotifyTargetProduct(null)}
            aria-label="Close restock modal"
            className="rounded-lg p-1.5 text-[#7A647C] hover:bg-[#FCF8FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#5E4B60]">
          Enter your WhatsApp number or email to receive a priority message as soon as{' '}
          <strong className="text-[#241426]">{notifyTargetProduct.name}</strong> is poured again.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="restock-contact" className="sr-only">
              WhatsApp Number or Email
            </label>
            <input
              id="restock-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="WhatsApp number or email address"
              className="h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
            />
            {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-lg bg-[#6A1B6D] px-4 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
          >
            {submitting ? 'Saving Alert...' : 'Notify Me When Available'}
          </button>
        </form>
      </div>
    </div>
  );
}
