import { ArrowRight, CheckCircle2, Instagram, MessageCircle, Youtube } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LiveEditableImage, LiveEditableText } from '../components/LiveEditable';
import { ResilientImage } from '../components/ResilientImage';
import { sanitizeWhatsAppPhone } from '../utils/commerce';

export function AboutPage() {
  const { siteContent, navigate } = useStore();
  const waHref = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}`;

  const processSteps = [
    {
      step: '01. Floral Pressing & Prep',
      detail: 'Wedding roses and wildflowers are gently dehydrated in studio silica for 7 days to lock in vibrant color.',
    },
    {
      step: '02. Precision 2:1 Mixing',
      detail: 'Optical-grade UV-stabilized epoxy resin is measured to the gram and slowly stirred to avoid micro-bubbles.',
    },
    {
      step: '03. Layered Pouring & Gilding',
      detail: 'Royal plum mica, 24K gold leaf, and botanical embeds are hand-placed across multiple slow-cured pours.',
    },
    {
      step: '04. Sanding & Mirror Polish',
      detail: 'After 48–96 hours of studio curing, every edge is hand-sanded, buffed, and inspected before gift boxing.',
    },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <h1 className="font-display text-3xl font-bold leading-tight text-[#241426] [text-wrap:balance] sm:text-4xl">
            <LiveEditableText field="aboutTitle" value={siteContent.aboutTitle} label="About Title" />
          </h1>
          <p className="mt-3 text-base font-medium leading-relaxed text-[#6A1B6D]">
            <LiveEditableText
              field="aboutLead"
              value={siteContent.aboutLead}
              multiline
              label="About Lead"
            />
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#4D3B4F] sm:text-base">
            <LiveEditableText
              field="aboutStory"
              value={siteContent.aboutStory}
              multiline
              label="About Story"
            />
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
            >
              <span>Shop Products</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-5 text-sm font-semibold text-[#241426] hover:border-[#6A1B6D] hover:text-[#6A1B6D]"
            >
              <MessageCircle className="h-4 w-4 text-[#1D9E4E]" />
              <span>WhatsApp Us</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#ECE0E9] bg-white shadow-sm lg:h-full">
            <LiveEditableImage
              field="aboutArtistImage"
              src={siteContent.aboutArtistImage}
              alt="Kartiki crafting resin art inside her Pune studio"
              label="Artist Portrait"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Studio Craft Process */}
      <section className="mt-10 rounded-2xl border border-[#ECE0E9] bg-white p-6 sm:mt-12 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-[#241426]">
          How We Craft
        </h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {processSteps.map((item) => (
            <div key={item.step} className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4">
              <CheckCircle2 className="h-5 w-5 text-[#6A1B6D]" />
              <h3 className="mt-2.5 font-display text-lg font-bold text-[#241426]">{item.step}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5E4B60] sm:text-sm">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Studio Workspace Gallery */}
      <section className="mt-10 sm:mt-12">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-[#241426]">
            Studio Gallery
          </h2>
          <div className="flex items-center gap-3">
            <a
              href={siteContent.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6A1B6D] hover:underline"
            >
              <Instagram className="h-4 w-4" />
              <span>Instagram</span>
            </a>
            <a
              href={siteContent.youtubeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6A1B6D] hover:underline"
            >
              <Youtube className="h-4 w-4" />
              <span>YouTube</span>
            </a>
          </div>
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-3">
          {siteContent.aboutStudioImages.map((imgUrl, idx) => (
            <div
              key={`${imgUrl}-${idx}`}
              className="aspect-[4/3] overflow-hidden rounded-xl border border-[#ECE0E9] bg-white"
            >
              <ResilientImage
                src={imgUrl}
                alt={`Kartiki ResinArt Studio view ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
