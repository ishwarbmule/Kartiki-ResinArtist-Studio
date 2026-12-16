import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  MessageCircle,
  Package,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatINR,
  sanitizeWhatsAppPhone,
  validateCustomerRegistration,
  validatePasswordReset,
} from '../utils/commerce';

type AuthView = 'login' | 'register' | 'forgot';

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

  const [authView, setAuthView] = useState<AuthView>('login');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPincode, setRegPincode] = useState('');

  // Forgot / Reset password fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');

  // Signed-in Profile editing
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profilePincode, setProfilePincode] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (customer) {
      setProfileName(customer.name || '');
      setProfilePhone(customer.phone || '');
      setProfileAddress(customer.address || '');
      setProfileCity(customer.city || '');
      setProfilePincode(customer.pincode || '');
    }
  }, [customer]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setError(data.error || 'Could not sign in.');
        return;
      }
      setCustomerSession(data.token, data.customer);
      showToast(`Welcome back, ${data.customer.name}!`);
    } catch {
      setError('Network error while signing in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateCustomerRegistration({
      name: regName,
      email: regEmail,
      phone: regPhone,
      password: regPassword,
    });
    if (errs.length > 0) {
      setError(errs.join(' '));
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          address: regAddress,
          city: regCity,
          pincode: regPincode,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setError(data.error || 'Registration failed.');
        return;
      }
      setCustomerSession(data.token, data.customer);
      showToast('Account created! A welcome email has been sent.');
    } catch {
      setError('Network error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    if (!resetEmail.trim()) {
      setError('Please enter your account email.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = await res.json();
      setInfoMessage(
        data.message || 'Verification code sent to your email address (valid for 15 minutes).'
      );
      setResetStep('confirm');
    } catch {
      setError('Unable to send verification email right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validatePasswordReset({
      email: resetEmail,
      code: resetCode,
      newPassword: resetNewPass,
    });
    if (errs.length > 0) {
      setError(errs.join(' '));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail,
          code: resetCode,
          newPassword: resetNewPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reset password.');
        return;
      }
      setAuthView('login');
      setLoginEmail(resetEmail);
      setResetStep('request');
      setResetCode('');
      setResetNewPass('');
      setInfoMessage('Password updated! Sign in with your new password.');
      showToast('Password updated successfully');
    } catch {
      setError('Network error resetting password.');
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
              Customer Account
            </span>
          </div>

          <h1 className="mt-2 font-display text-3xl font-bold text-[#241426]">
            {authView === 'login'
              ? 'Sign In to Your Account'
              : authView === 'register'
                ? 'Create Customer Account'
                : 'Reset Your Password'}
          </h1>
          <p className="mt-1 text-sm text-[#5E4B60]">
            Track WhatsApp orders, save shipping details, and get studio dispatch updates by email.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[#FCF8FA] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthView('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg transition-colors ${
                authView === 'login'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'text-[#4B394D] hover:text-[#6A1B6D]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthView('register');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg transition-colors ${
                authView === 'register'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'text-[#4B394D] hover:text-[#6A1B6D]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthView('forgot');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg transition-colors ${
                authView === 'forgot'
                  ? 'bg-[#6A1B6D] text-white'
                  : 'text-[#4B394D] hover:text-[#6A1B6D]'
              }`}
            >
              Forgot Password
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

          {authView === 'login' && (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="cust-login-email" className="block text-xs font-semibold text-[#241426]">
                  Email Address *
                </label>
                <input
                  id="cust-login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cust-login-pass" className="block text-xs font-semibold text-[#241426]">
                  Password *
                </label>
                <input
                  id="cust-login-pass"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                  className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm focus:border-[#6A1B6D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {authView === 'register' && (
            <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-[#241426]">
                    Full Name *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                    placeholder="Meera Joshi"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#241426]">
                    WhatsApp Number *
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    required
                    placeholder="9823012345"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#241426]">
                  Email Address *
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  required
                  placeholder="meera@example.com"
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="reg-pass" className="block text-xs font-semibold text-[#241426]">
                  Create Password (min 6 chars) *
                </label>
                <input
                  id="reg-pass"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  required
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="reg-addr" className="block text-xs font-semibold text-[#241426]">
                  Delivery Address (Optional)
                </label>
                <input
                  id="reg-addr"
                  type="text"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="House/Flat, Street, Landmark"
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-semibold text-[#241426]">
                    City
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="Pune"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="reg-pin" className="block text-xs font-semibold text-[#241426]">
                    Pincode
                  </label>
                  <input
                    id="reg-pin"
                    type="text"
                    value={regPincode}
                    onChange={(e) => setRegPincode(e.target.value)}
                    placeholder="411038"
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] w-full rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359] disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Create My Account'}
              </button>
            </form>
          )}

          {authView === 'forgot' && (
            <div className="mt-5 space-y-4">
              {resetStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#241426]">
                      Registered Email Address *
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      placeholder="you@example.com"
                      className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>{submitting ? 'Sending Code...' : 'Send 6-Digit Reset Code'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-[#241426]">
                      6-Digit Email Verification Code *
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      required
                      placeholder="123456"
                      className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 font-mono text-sm tracking-widest"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pass" className="block text-xs font-semibold text-[#241426]">
                      New Password *
                    </label>
                    <input
                      id="reset-new-pass"
                      type="password"
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      required
                      placeholder="Minimum 6 characters"
                      className="mt-1 h-11 w-full rounded-lg border border-[#D8C6D6] px-3.5 text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setResetStep('request')}
                      className="min-h-[46px] rounded-lg border border-[#D8C6D6] px-4 text-xs font-semibold text-[#4B394D]"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[46px] flex-1 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
                    >
                      {submitting ? 'Updating...' : 'Set New Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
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
