import { ArrowLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface LegalPageProps {
  type: 'privacy' | 'refund' | 'terms';
}

export function LegalPage({ type }: LegalPageProps) {
  const { siteContent, navigate } = useStore();

  const meta =
    type === 'privacy'
      ? {
          title: 'Privacy Policy',
          subtitle: 'DPDP Act 2023 Compliant Data Handling & Customer Privacy',
          body: siteContent.privacyPolicy,
        }
      : type === 'refund'
        ? {
            title: 'Refund & Return Policy',
            subtitle: 'Handmade Variations, 48-Hour Transit Damage Guarantee & Raw Materials',
            body: siteContent.refundPolicy,
          }
        : {
            title: 'Terms & Conditions',
            subtitle: 'Order Confirmation, Intellectual Property & Pune Jurisdiction',
            body: siteContent.termsConditions,
          };

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6A1B6D] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Storefront</span>
      </button>

      <article className="mt-5 rounded-2xl border border-[#ECE0E9] bg-white p-7 sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
          Kartiki ResinArt Studio · Legal &amp; Compliance
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-[#241426]">{meta.title}</h1>
        <p className="mt-2 text-sm text-[#5E4B60]">{meta.subtitle}</p>

        <div className="mt-8 border-t border-[#EFE3EB] pt-7">
          <div className="whitespace-pre-line text-sm leading-7 text-[#3A283C] sm:text-base">
            {meta.body}
          </div>
        </div>
      </article>
    </main>
  );
}
