import React, { useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Eye,
  Mail,
  Search,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { Customer, Order } from '../../types/store';
import { formatINR } from '../../utils/commerce';

export interface EnrichedCustomer extends Customer {
  orderCount: number;
  totalSpent: number;
  orders: Order[];
}

interface AdminCustomersTabProps {
  customers: EnrichedCustomer[];
  adminToken: string;
  onRefresh: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function AdminCustomersTab({
  customers,
  adminToken,
  onRefresh,
  onShowToast,
}: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<EnrichedCustomer | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Customer>>({});
  const [saving, setSaving] = useState(false);

  // Send Email Modal State
  const [emailTarget, setEmailTarget] = useState<EnrichedCustomer | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q)
    );
  });

  const handleOpenDetail = (c: EnrichedCustomer) => {
    setSelected(c);
    setEditDraft({
      name: c.name,
      phone: c.phone,
      address: c.address,
      city: c.city,
      pincode: c.pincode,
      notes: c.notes,
      status: c.status,
    });
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${selected.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(editDraft),
      });
      if (res.ok) {
        await onRefresh();
        onShowToast(`Saved profile for ${editDraft.name || selected.name}`);
        setSelected(null);
      } else {
        onShowToast('Could not update customer profile');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (c: EnrichedCustomer) => {
    const nextStatus = c.status === 'Active' ? 'Blocked' : 'Active';
    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await onRefresh();
      onShowToast(`${c.name} marked ${nextStatus}`);
    }
  };

  const handleDeleteCustomer = async (c: EnrichedCustomer) => {
    if (!window.confirm(`Remove customer account "${c.name}" (${c.email})?`)) return;
    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      if (selected?.id === c.id) setSelected(null);
      await onRefresh();
      onShowToast(`Removed customer ${c.name}`);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget || !emailSubject.trim() || !emailBody.trim()) return;
    setSendingEmail(true);
    try {
      const res = await fetch(`/api/admin/customers/${emailTarget.id}/email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          subject: emailSubject.trim(),
          message: emailBody.trim(),
        }),
      });
      if (res.ok) {
        await onRefresh();
        onShowToast(`Email processed for ${emailTarget.email}`);
        setEmailTarget(null);
        setEmailSubject('');
        setEmailBody('');
      } else {
        const err = (await res.json()) as { error?: string };
        onShowToast(err.error || 'Failed to send email');
      }
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#ECE0E9] bg-white p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#241426]">
              Customer Accounts ({customers.length})
            </h2>
            <p className="text-xs text-[#6B576D]">
              View registered shoppers, check order history, update addresses, or send emails via Resend.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A647C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone, city..."
              aria-label="Search customers"
              className="h-10 w-full rounded-lg border border-[#D8C6D6] pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        {/* Desktop Table */}
        <div className="mt-5 hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EFE3EB] text-xs uppercase text-[#6B576D]">
                <th className="py-3 pr-3">Customer</th>
                <th className="py-3 pr-3">Phone &amp; City</th>
                <th className="py-3 pr-3 text-right">Orders</th>
                <th className="py-3 pr-3 text-right">Total Spend</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4ECF1]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FCF8FA]">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-[#241426]">{c.name}</p>
                    <p className="text-xs text-[#6B576D] break-all">{c.email}</p>
                  </td>
                  <td className="py-3 pr-3 text-xs text-[#4D3B4F]">
                    <p className="font-mono">{c.phone || '—'}</p>
                    <p className="text-[#7A647C]">{c.city || 'India'}</p>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                    {c.orderCount}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums text-[#6A1B6D]">
                    {formatINR(c.totalSpent)}
                  </td>
                  <td className="py-3 pr-3 text-xs font-semibold">
                    <span className={c.status === 'Active' ? 'text-[#1D9E4E]' : 'text-red-700'}>
                      {c.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(c)}
                        className="inline-flex items-center gap-1 rounded border border-[#D8C6D6] px-2.5 py-1.5 text-xs font-medium text-[#241426] hover:border-[#6A1B6D]"
                      >
                        <Eye className="h-3.5 w-3.5" /> Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailTarget(c);
                          setEmailSubject('Update from Kartiki ResinArt Studio');
                          setEmailBody('');
                        }}
                        aria-label={`Email ${c.name}`}
                        className="inline-flex items-center gap-1 rounded border border-[#6A1B6D]/40 bg-[#FCF8FA] px-2.5 py-1.5 text-xs font-semibold text-[#6A1B6D]"
                      >
                        <Mail className="h-3.5 w-3.5" /> Email
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(c)}
                        aria-label={c.status === 'Active' ? `Block ${c.name}` : `Activate ${c.name}`}
                        className="rounded border border-[#D8C6D6] p-1.5 text-[#5E4B60] hover:text-[#6A1B6D]"
                      >
                        {c.status === 'Active' ? (
                          <Ban className="h-3.5 w-3.5" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5 text-[#1D9E4E]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomer(c)}
                        aria-label={`Delete ${c.name}`}
                        className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="mt-4 space-y-3 md:hidden">
          {filtered.map((c) => (
            <div key={c.id} className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#241426]">{c.name}</p>
                  <p className="text-xs text-[#6B576D] break-all">{c.email}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#4D3B4F]">{c.phone}</p>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold ${
                    c.status === 'Active' ? 'text-[#1D9E4E]' : 'text-red-700'
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#ECE0E9] pt-2.5 text-xs">
                <span>Orders: {c.orderCount}</span>
                <span className="font-mono font-bold text-[#6A1B6D]">
                  {formatINR(c.totalSpent)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenDetail(c)}
                  className="min-h-[40px] flex-1 rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-semibold text-[#241426]"
                >
                  Manage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailTarget(c);
                    setEmailSubject('Update from Kartiki ResinArt Studio');
                    setEmailBody('');
                  }}
                  className="min-h-[40px] flex-1 rounded-lg bg-[#6A1B6D] px-3 text-xs font-semibold text-white"
                >
                  Send Email
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(c)}
                  className="min-h-[40px] rounded-lg border border-[#D8C6D6] bg-white px-3 text-xs font-medium"
                >
                  {c.status === 'Active' ? 'Block' : 'Unblock'}
                </button>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-[#6B576D]">
            No customer accounts match your search.
          </p>
        )}
      </div>

      {/* Customer Detail / Edit Panel */}
      {selected && (
        <div className="rounded-2xl border border-[#6A1B6D]/30 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[#EFE3EB] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6A1B6D]">
                Customer Record · Joined {selected.createdAt.slice(0, 10)}
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#241426]">
                {selected.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close customer details"
              className="rounded-lg p-2 text-[#5E4B60] hover:bg-[#FCF8FA]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <h4 className="text-sm font-semibold text-[#241426]">Edit Profile &amp; Studio Notes</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#241426]">Name</label>
                  <input
                    type="text"
                    value={editDraft.name || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#241426]">Phone</label>
                  <input
                    type="text"
                    value={editDraft.phone || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Shipping Address</label>
                <input
                  type="text"
                  value={editDraft.address || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, address: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={editDraft.city || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, city: e.target.value })}
                  placeholder="City"
                  className="h-10 rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
                <input
                  type="text"
                  value={editDraft.pincode || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, pincode: e.target.value })}
                  placeholder="Pincode"
                  className="h-10 rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
                <select
                  value={editDraft.status || 'Active'}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, status: e.target.value as 'Active' | 'Blocked' })
                  }
                  className="h-10 rounded-lg border border-[#D8C6D6] bg-white px-3 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Blocked">Blocked</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Internal CRM Notes</label>
                <textarea
                  rows={2}
                  value={editDraft.notes || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                  placeholder="VIP gift client, prefers lavender packaging..."
                  className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{saving ? 'Saving...' : 'Save Customer Profile'}</span>
              </button>
            </form>

            <div>
              <h4 className="text-sm font-semibold text-[#241426]">
                Order History ({selected.orders.length})
              </h4>
              {selected.orders.length === 0 ? (
                <p className="mt-3 rounded-xl bg-[#FCF8FA] p-4 text-xs text-[#6B576D]">
                  No WhatsApp orders linked to this customer account yet.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {selected.orders.map((o) => (
                    <div key={o.id} className="rounded-xl border border-[#EFE3EB] bg-[#FCF8FA] p-3 text-xs">
                      <div className="flex items-center justify-between font-mono font-semibold text-[#6A1B6D]">
                        <span>{o.orderNumber}</span>
                        <span>{o.status} · {formatINR(o.totalAmount)}</span>
                      </div>
                      <p className="mt-1 text-[#241426]">
                        {o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compose Email Modal */}
      {emailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241426]/60 p-4"
          onClick={() => setEmailTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Send email to ${emailTarget.name}`}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#ECE0E9] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE3EB] pb-3">
              <div>
                <p className="text-xs font-semibold uppercase text-[#6A1B6D]">Resend Mail Center</p>
                <h3 className="font-display text-2xl font-bold text-[#241426]">
                  Email {emailTarget.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEmailTarget(null)}
                aria-label="Close email composer"
                className="rounded-lg p-2 text-[#5E4B60]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="mt-4 space-y-4">
              <p className="text-xs text-[#6B576D]">
                Recipient: <span className="font-mono font-semibold text-[#241426]">{emailTarget.email}</span>
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Subject *</label>
                <input
                  type="text"
                  required
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#D8C6D6] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#241426]">Message *</label>
                <textarea
                  rows={5}
                  required
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write order confirmation, custom resin design proof update, or festive greeting..."
                  className="mt-1 w-full rounded-lg border border-[#D8C6D6] p-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEmailTarget(null)}
                  className="min-h-[44px] rounded-lg border border-[#D8C6D6] px-4 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#6A1B6D] px-5 text-sm font-semibold text-white hover:bg-[#561359]"
                >
                  <Send className="h-4 w-4" />
                  <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
