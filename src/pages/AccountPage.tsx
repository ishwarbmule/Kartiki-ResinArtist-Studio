import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  ShoppingBag,
  Smartphone,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, sanitizeWhatsAppPhone } from '../utils/commerce';

type OtpChannel = 'email' | 'phone';

export function AccountPage() {
  const {
    customer,
    customerToken,
    customerOrders,
    setCustomerSession,
    refreshCustomerProfile,
    customerLogout,
    siteContent,
    navigate,
    showToast,
  } = useStore();

  const [channel, setChannel] = useState<OtpChannel>('email');
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otpStep, setOtpStep] = useState<'request' | 'verify'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Signed-in Profile editing
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profilePincode, setProfilePincode] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    fetch('/api/customer/otp/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg?.smsOtpEnabled) setSmsEnabled(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (customer) {
      setProfileName(customer.name || '');
      setProfilePhone(customer.phone || '');
      setProfileAddress(customer.address || '');
      setProfileCity(customer.city || '');
      setProfilePincode(customer.pincode || '');
    }
  }, [customer]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          email: channel === 'email' ? email.trim() : undefined,
          phone: channel === 'phone' ? phone.trim() : undefined,
          name: name.trim() || undefined,
          purpose: 'login',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not send OTP right now.');
        return;
      }
      setInfoMessage(data.message || '6-digit verification code sent! Valid for 10 minutes.');
      setOtpStep('verify');
    } catch {
      setError('Network error sending OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    const digits = otpCode.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          email: channel === 'email' ? email.trim() : undefined,
          phone: channel === 'phone' ? phone.trim() : undefined,
          name: name.trim() || undefined,
          code: digits,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        customer?: any;
        isNewAccount?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setError(data.error || 'Invalid or expired OTP code.');
        return;
      }
      setCustomerSession(data.token, data.customer);
      setOtpStep('request');
      setOtpCode('');
      showToast(
        data.isNewAccount
          ? `Welcome to ${siteContent.brandName}, ${data.customer.name}!`
          : `Welcome back, ${data.customer.name}!`
      );
    } catch {
      setError('Network error verifying OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/customer/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          address: profileAddress,
          city: profileCity,
          pincode: profilePincode,
        }),
      });
      if (res.ok) {
        await refreshCustomerProfile();
        showToast('Delivery profile updated');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  if (!customerToken || !customer) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-lg items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-[#ECE0E9] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2 text-[#6A1B6D]">
            <User className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Passwordless Customer Account
            </span>
          </div>

          <h1 className="mt-2 font-display text-3xl font-bold text-[#241426]">
            Sign In with OTP
          </h1>
          <p className="mt-1 text-sm text-[#5E4B60]">
            No passwords to remember! Enter your email to sign in or automatically create your
            account with a 6-digit one-time code.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-[#FCF8FA] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setChannel('email');
                setOtpStep('request');
                setError('');
                setInfoMessage('');
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg transition-colors ${
                channel === 'email'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'text-[#4B394D] hover:text-[#6A1B6D]'
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email OTP</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChannel('phone');
                setOtpStep('request');
                setError('');
                setInfoMessage('');
              }}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg transition-colors ${
                channel === 'phone'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'text-[#4B394D] hover:text-[#6A1B6D]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Phone OTP {smsEnabled ? '' : '(Soon)'}</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="mt-4 rounded-lg border border-[#1D9E4E]/30 bg-[#1D9E4E]/10 px-3.5 py-2.5 text-xs text-[#146B35]">
              {infoMessage}
            </div>
          )}

          {channel === 'phone' && !smsEnabled ? (
            <div className="mt-5 rounded-xl border border-[#E8D8E3] bg-[#FCF8FA] p-5 text-center space-y-2">
              <Smartphone className="mx-auto h-7 w-7 text-[#6A1B6D]" />
              <p className="text-sm font-bold text-[#241426]">SMS OTP Coming Soon</p>
              <p className="text-xs leading-relaxed text-[#5E4B60]">
                Mobile SMS verification via TextBee.dev is being activated. Please continue with{' '}
                <strong>Email OTP</strong> right now for instant sign-in &amp; order tracking.
              </p>
              <button
                type="button"
                onClick={() => setChannel('email')}
                className="mt-2 inline-flex min-h-[40px] items-center rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white hover:bg-[#561359]"
              >
                Switch to Email OTP
              </button>
            </div>
          ) : otpStep === 'request' ? (
            <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="otp-name" className="block text-xs font-semibold text-[#241426]">
                  Full Name (Optional for existing users)
                </label>
                <input
                  id="otp-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Deshmukh"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>

              {channel === 'email' ? (
                <div>
                  <label htmlFor="otp-email" className="block text-xs font-semibold text-[#241426]">
                    Email Address *
                  </label>
                  <input
                    id="otp-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="otp-phone" className="block text-xs font-semibold text-[#241426]">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    id="otp-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9823012345"
                    className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                <span>{submitting ? 'Sending OTP...' : 'Send 6-Digit OTP'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="otp-code" className="block text-xs font-semibold text-[#241426]">
                  Enter 6-Digit Verification Code *
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={12}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="mt-1 h-12 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-center font-mono text-lg font-bold tracking-[0.4em] focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('request');
                    setOtpCode('');
                    setError('');
                  }}
                  className="min-h-[46px] rounded-lg border border-[#D8C6D6] px-4 text-xs font-semibold text-[#4B394D]"
                >
                  Change
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] flex-1 rounded-lg bg-[#1FA855] px-5 text-sm font-bold text-white hover:bg-[#198E47] disabled:opacity-60"
                >
                  {submitting ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={submitting}
                className="w-full text-center text-xs font-semibold text-[#6A1B6D] hover:underline"
              >
                Resend OTP code
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EBDCE6] bg-gradient-to-r from-[#F7E4EF] to-[#FDECD9] p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#6A1B6D]">
            Customer Portal
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#241426]">
            Namaste, {customer.name}
          </h1>
          <p className="mt-1 text-sm text-[#5E4B60]">{customer.email} · {customer.phone}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-4 text-xs font-semibold text-white hover:bg-[#561359]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Continue Shopping</span>
          </button>
          <button
            type="button"
            onClick={customerLogout}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#D8C6D6] bg-white px-4 text-xs font-semibold text-[#4B394D] hover:text-red-700"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Saved Shipping & Contact Profile */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-[#ECE0E9] bg-white p-6">
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              Saved Profile &amp; Address
            </h2>
            <p className="mt-1 text-xs text-[#6B576D]">
              Used automatically to speed up your WhatsApp orders.
            </p>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#241426]">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#241426]">
                  WhatsApp / Mobile Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-addr" className="block text-xs font-semibold text-[#241426]">
                  Delivery Address
                </label>
                <textarea
                  id="prof-addr"
                  rows={2}
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-city" className="block text-xs font-semibold text-[#241426]">
                    City
                  </label>
                  <input
                    id="prof-city"
                    type="text"
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-pin" className="block text-xs font-semibold text-[#241426]">
                    Pincode
                  </label>
                  <input
                    id="prof-pin"
                    type="text"
                    value={profilePincode}
                    onChange={(e) => setProfilePincode(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </form>
          </div>
        </section>

        {/* Customer Orders & Tracking */}
        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-[#ECE0E9] bg-white p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#241426]">
                  My Orders ({customerOrders.length})
                </h2>
                <p className="mt-1 text-xs text-[#6B576D]">
                  Live status updates from our Pune studio (New → Confirmed → Paid → Shipped → Delivered).
                </p>
              </div>
            </div>

            {customerOrders.length === 0 ? (
              <div className="mt-8 rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-8 text-center">
                <Package className="mx-auto h-8 w-8 text-[#C59B38]" />
                <p className="mt-3 font-semibold text-[#241426]">No orders placed yet</p>
                <p className="mt-1 text-xs text-[#6B576D]">
                  When you click “Order via WhatsApp” while signed in, your order history &amp; tracking appears here.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="mt-4 rounded-lg bg-[#6A1B6D] px-4 py-2 text-xs font-semibold text-white"
                >
                  Explore Products
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {customerOrders.map((ord) => {
                  const waFollowUp = `https://wa.me/${sanitizeWhatsAppPhone(siteContent.whatsappNumber)}?text=${encodeURIComponent(
                    `Hi Kartiki ResinArt Studio! Checking on my order ${ord.orderNumber}.`
                  )}`;
                  return (
                    <div
                      key={ord.id}
                      className="rounded-xl border border-[#ECE0E9] bg-[#FCF8FA] p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold text-[#6A1B6D]">
                            {ord.orderNumber}
                          </span>
                          <span className="ml-2 text-xs text-[#6B576D]">
                            {ord.createdAt.slice(0, 10)}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[#241426]">
                          Status: <strong className="text-[#6A1B6D]">{ord.status}</strong>
                        </span>
                      </div>

                      <ul className="mt-3 space-y-1 text-sm text-[#241426]">
                        {ord.items.map((item, i) => (
                          <li key={i} className="flex justify-between gap-4">
                            <span>
                              {item.quantity}x {item.name}
                              {item.variantLabel ? (
                                <span className="ml-1 text-xs font-medium text-[#6A1B6D]">
                                  ({item.variantLabel})
                                </span>
                              ) : null}
                            </span>
                            <span className="font-mono tabular-nums font-semibold">
                              {formatINR(item.price * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {ord.internalNotes && (
                        <p className="mt-2.5 text-xs text-[#5E4B60]">
                          <strong>Studio Note:</strong> {ord.internalNotes}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8D8E3] pt-3">
                        <span className="font-mono text-base font-bold tabular-nums text-[#6A1B6D]">
                          Total: {formatINR(ord.totalAmount)}
                        </span>
                        <a
                          href={waFollowUp}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1D9E4E] px-3.5 text-xs font-semibold text-white hover:bg-[#178440]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Track on WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
