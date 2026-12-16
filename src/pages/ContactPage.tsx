import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LiveEditableText } from '../components/LiveEditable';
import { sanitizeWhatsAppPhone, validateContactSubmission } from '../utils/commerce';

export function ContactPage() {
  const { siteContent, showToast } = useStore();
  const waHref = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}`;

  const captchaChallenge = useMemo(() => {
    const a = 4;
    const b = 3;
    return { a, b, answer: a + b };
  }, []);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [captcha, setCaptcha] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateContactSubmission(
      { name, phone, message },
      captcha,
      captchaChallenge.answer
    );
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, message }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setErrors([data.error || 'Could not send message.']);
        return;
      }
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
      setCaptcha('');
      showToast('Inquiry received! Kartiki will reply shortly.');
    } catch {
      setErrors(['Network error while sending inquiry. Please try WhatsApp directly.']);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#C59B38]">
          Direct Studio Assistance
        </p>
        <h1 className="mt-1.5 font-display text-4xl font-bold text-[#241426] sm:text-5xl">
          <LiveEditableText
            field="contactHeading"
            value={siteContent.contactHeading}
            label="Contact Heading"
          />
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#5E4B60]">
          <LiveEditableText
            field="contactIntro"
            value={siteContent.contactIntro}
            multiline
            label="Contact Intro"
          />
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        {/* Left: Direct Studio Channels + Google Map */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#ECE0E9] bg-white p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <Phone className="mt-1 h-5 w-5 shrink-0 text-[#6A1B6D]" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7A647C]">
                  Phone &amp; WhatsApp
                </p>
                <a
                  href={`tel:${siteContent.displayPhone}`}
                  className="mt-0.5 block text-base font-semibold text-[#241426] hover:text-[#6A1B6D]"
                >
                  <LiveEditableText
                    field="displayPhone"
                    value={siteContent.displayPhone}
                    label="Display Phone"
                  />
                </a>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2.5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#1D9E4E] px-4 text-xs font-semibold text-white hover:bg-[#178440]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Chat With Us on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-[#EFE3EB] pt-5">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-[#6A1B6D]" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7A647C]">
                  Email
                </p>
                <a
                  href={`mailto:${siteContent.email}`}
                  className="mt-0.5 block text-sm font-semibold text-[#241426] hover:text-[#6A1B6D]"
                >
                  <LiveEditableText field="email" value={siteContent.email} label="Studio Email" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-[#EFE3EB] pt-5">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#6A1B6D]" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7A647C]">
                  Studio &amp; Pickup Address
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-[#241426]">
                  <LiveEditableText
                    field="address"
                    value={siteContent.address}
                    multiline
                    label="Studio Address"
                  />
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 border-t border-[#EFE3EB] pt-5">
              <Clock className="mt-1 h-5 w-5 shrink-0 text-[#C59B38]" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#7A647C]">
                  Business Hours
                </p>
                <p className="mt-0.5 text-sm text-[#241426]">
                  <LiveEditableText
                    field="businessHours"
                    value={siteContent.businessHours}
                    label="Business Hours"
                  />
                </p>
              </div>
            </div>

            <div className="border-t border-[#EFE3EB] pt-4">
              <a
                href={siteContent.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#6A1B6D] hover:underline"
              >
                <Instagram className="h-4 w-4" />
                <span>{siteContent.instagramHandle}</span>
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#ECE0E9] bg-white">
            <iframe
              title="Kartiki ResinArt Studio Pune Location Map"
              src={siteContent.mapEmbedUrl}
              className="h-60 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>

        {/* Right: Anti-Spam Contact Form */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[#ECE0E9] bg-white p-6 sm:p-10">
            <h2 className="font-display text-3xl font-bold text-[#241426]">
              Send a Studio Inquiry
            </h2>
            <p className="mt-1.5 text-sm text-[#5E4B60]">
              Share custom gift requirements, varmala preservation dates, or workshop questions.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-xl border border-[#1D9E4E]/30 bg-[#1D9E4E]/8 p-6 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#1D9E4E]" />
                <h3 className="mt-3 font-display text-2xl font-bold text-[#241426]">
                  Inquiry Sent to Kartiki
                </h3>
                <p className="mt-1.5 text-sm text-[#5E4B60]">
                  Thank you for reaching out! We have logged your message and will respond on your
                  phone or WhatsApp within business hours.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-5 rounded-lg bg-[#6A1B6D] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {errors.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
                  >
                    <ul className="list-disc pl-4 space-y-0.5">
                      {errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-semibold text-[#241426]"
                    >
                      Your Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-phone"
                      className="block text-xs font-semibold text-[#241426]"
                    >
                      Phone / WhatsApp Number *
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-[#241426]"
                  >
                    Email Address (Optional)
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold text-[#241426]"
                  >
                    Your Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your custom resin order, wedding varmala preservation, or raw material inquiry..."
                    className="mt-1.5 w-full rounded-lg border border-[#D8C6D6] p-3.5 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4">
                  <label
                    htmlFor="contact-captcha"
                    className="block text-xs font-semibold text-[#241426]"
                  >
                    Spam Protection Check: What is {captchaChallenge.a} + {captchaChallenge.b}? *
                  </label>
                  <input
                    id="contact-captcha"
                    type="text"
                    inputMode="numeric"
                    value={captcha}
                    onChange={(e) => setCaptcha(e.target.value)}
                    placeholder="Enter sum"
                    className="mt-2 h-10 w-36 rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm text-[#241426] focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#561359] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'Sending Message...' : 'Submit Inquiry'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
