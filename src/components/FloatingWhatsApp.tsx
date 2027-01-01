import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeWhatsAppPhone } from '../utils/commerce';

export function FloatingWhatsApp() {
  const { siteContent, currentPath } = useStore();
  if (currentPath.startsWith('/k-admin') || currentPath.startsWith('/product/')) return null;

  const waHref = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}?text=${encodeURIComponent(
    `Hi ${siteContent.brandName}! I have a question about your resin art products.`
  )}`;

  return (
    <a
      href={waHref}
      target="_blank"
      rel="noreferrer"
      aria-label="WhatsApp Us directly"
      className="fixed bottom-5 right-5 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-[#1D9E4E] px-4 text-sm font-semibold text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#178440]"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
