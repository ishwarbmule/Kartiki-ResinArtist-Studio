import { useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/commerce';

export function WhatsAppOrderModal() {
  const { whatsappModal, closeWhatsAppModal, siteContent, showToast } = useStore();
  const [copied, setCopied] = useState(false);

  if (!whatsappModal.open) return null;

  const total = whatsappModal.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(whatsappModal.message);
      setCopied(true);
      showToast('Order message copied to clipboard');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('Select the message text to copy manually');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/55 p-4 backdrop-blur-[2px]"
      onClick={closeWhatsAppModal}
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Order Checkout"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E8D8E3] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#4A154B] px-6 py-4 text-white">
          <div>
            <p className="text-xs font-medium text-[#E5CE8E]">
              {whatsappModal.orderNumber
                ? `Order Reference ${whatsappModal.orderNumber} Logged`
                : 'Ready to Send on WhatsApp'}
            </p>
            <h2 className="font-display text-2xl font-bold">
              Confirm Order via WhatsApp
            </h2>
          </div>
          <button
            type="button"
            onClick={closeWhatsAppModal}
            aria-label="Close WhatsApp checkout modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#7A647C]">
              <span>Pre-Filled WhatsApp Message</span>
              <span className="tabular-nums text-[#6A1B6D]">{formatINR(total)}</span>
            </div>
            <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#241426]">
              {whatsappModal.message}
            </pre>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#5E4B60]">
            Clicking below opens WhatsApp with Kartiki ({siteContent.displayPhone}). Review your
            message and tap Send—we’ll reply with UPI / bank details and shipping confirmation.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <a
              href={whatsappModal.waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1D9E4E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#178440]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Continue to WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-4 text-sm font-semibold text-[#241426] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
            >
              {copied ? <Check className="h-4 w-4 text-[#1D9E4E]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied' : 'Copy Message'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
