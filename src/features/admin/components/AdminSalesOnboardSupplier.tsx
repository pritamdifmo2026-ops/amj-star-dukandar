import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UserPlus, Phone, Mail, CheckCircle2, ShieldCheck, HandCoins, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppSelector } from '@/store/hooks';
import Button from '@/shared/components/ui/Button';
import KycField, { type KycDocValue } from '@/shared/components/ui/KycField';
import adminService from '../services/admin.service';
import type { AdminSupplier } from '../types/admin.types';

const inputCls =
  'w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors bg-white';
const labelCls = 'block text-xs font-bold uppercase text-[#64748b] tracking-wider mb-1.5';

const CONCESSION_TYPES = [
  { id: 'subscription_trial', label: 'Free Trial Days' },
  { id: 'subscription_price', label: 'Discounted Verified Plan Price' },
  { id: 'listing_fee_waiver', label: 'Listing Fee Waiver' },
  { id: 'listing_fee_custom', label: 'Custom Listing Fee' },
  { id: 'subscription_tier_upgrade', label: 'Free Higher-Tier Trial Upgrade' },
];

export const AdminSalesOnboardSupplier: React.FC = () => {
  const user = useAppSelector((state) => state.auth.user);
  const canConcession =
    user?.role === 'superadmin' ||
    (Array.isArray(user?.permissions) && user.permissions.includes('concessions'));

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);

  const [email, setEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [tier, setTier] = useState('VERIFIED');
  const [salesPhone, setSalesPhone] = useState(user?.phone || '');

  const [panDoc, setPanDoc] = useState<KycDocValue>({ number: '', documentUrl: '' });
  const [gstDoc, setGstDoc] = useState<KycDocValue>({ number: '', documentUrl: '' });

  const [includeConcession, setIncludeConcession] = useState(false);
  const [concessionType, setConcessionType] = useState('subscription_trial');
  const [concessionValue, setConcessionValue] = useState('30');
  const [concessionReason, setConcessionReason] = useState('');

  const [createdResult, setCreatedResult] = useState<{
    supplier: AdminSupplier;
    concessionRequest?: { _id: string; status: string; type: string } | null;
  } | null>(null);

  const sendOtpMutation = useMutation({
    mutationFn: ({ type, identifier }: { type: 'phone' | 'email'; identifier: string }) =>
      adminService.sendSupplierOnboardOtp(type, identifier),
    onSuccess: (_data, vars) => {
      if (vars.type === 'phone') setPhoneOtpSent(true);
      else setEmailOtpSent(true);
      toast.success(`OTP sent to supplier ${vars.type}`);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to send OTP';
      toast.error(msg);
    },
  });

  const onboardMutation = useMutation({
    mutationFn: () => {
      const proposal: Record<string, unknown> =
        concessionType === 'subscription_trial'
          ? { trialDays: Number(concessionValue) || 30 }
          : concessionType === 'subscription_price'
          ? { tier: 'VERIFIED', price: Number(concessionValue) || 1050 }
          : concessionType === 'listing_fee_custom'
          ? { feePercent: Number(concessionValue) || 1 }
          : concessionType === 'subscription_tier_upgrade'
          ? { tier: 'GAMMA', trialDays: Number(concessionValue) || 30 }
          : { waived: true };

      return adminService.onboardSupplierBySales({
        name: name.trim(),
        businessName: businessName.trim(),
        phone: phone.trim(),
        phoneOtp: phoneOtp.trim(),
        email: email.trim(),
        emailOtp: emailOtp.trim(),
        panNumber: panDoc.number || '',
        panDocumentUrl: panDoc.documentUrl || '',
        ...(gstDoc.number || gstDoc.documentUrl
          ? { gstin: gstDoc.number || '', gstDocumentUrl: gstDoc.documentUrl || '' }
          : {}),
        ...(city.trim() ? { city: city.trim() } : {}),
        ...(stateName.trim() ? { state: stateName.trim() } : {}),
        tier,
        ...(salesPhone.trim() ? { salesPhone: salesPhone.trim() } : {}),
        ...(includeConcession && canConcession
          ? {
              concession: {
                type: concessionType,
                proposal,
                reason: concessionReason.trim(),
              },
            }
          : {}),
      });
    },
    onSuccess: (res) => {
      toast.success('Supplier account created & onboarded!');
      setCreatedResult({ supplier: res.supplier, concessionRequest: res.concessionRequest });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to onboard supplier';
      toast.error(msg);
    },
  });

  const resetForm = () => {
    setName('');
    setBusinessName('');
    setPhone('');
    setPhoneOtp('');
    setPhoneOtpSent(false);
    setEmail('');
    setEmailOtp('');
    setEmailOtpSent(false);
    setCity('');
    setStateName('');
    setPanDoc({ number: '', documentUrl: '' });
    setGstDoc({ number: '', documentUrl: '' });
    setIncludeConcession(false);
    setConcessionReason('');
    setCreatedResult(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !businessName.trim() || !phone.trim() || !email.trim()) {
      toast.error('Please fill owner name, business name, phone, and email.');
      return;
    }
    if (!phoneOtp.trim() || !emailOtp.trim()) {
      toast.error('Please verify both Phone OTP and Email OTP.');
      return;
    }
    if (!panDoc.number || !panDoc.documentUrl) {
      toast.error('PAN number and PAN document upload are compulsory.');
      return;
    }
    if (!salesPhone.trim()) {
      toast.error('Your sales support phone number is required.');
      return;
    }
    if (includeConcession && !concessionReason.trim()) {
      toast.error('Please enter a reason for the concession request.');
      return;
    }
    onboardMutation.mutate();
  };

  if (createdResult) {
    const s = createdResult.supplier;
    return (
      <div className="max-w-2xl bg-white rounded-[14px] border border-emerald-200 p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 size={22} />
          </span>
          <div className="flex-1">
            <h2 className="text-lg font-extrabold text-[#0f172a] m-0">
              Supplier Onboarded Successfully
            </h2>
            <p className="text-xs text-[#64748b] m-0 mt-1">
              Both phone and email are verified, minimum KYC is submitted, and your contact number has
              been assigned as the supplier&apos;s support helpline.
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] text-xs">
              <div>
                <span className="text-[#94a3b8] font-bold uppercase text-[10px]">Business</span>
                <p className="font-bold text-[#0f172a] m-0 mt-0.5">{s.businessName}</p>
              </div>
              <div>
                <span className="text-[#94a3b8] font-bold uppercase text-[10px]">Onboarded By</span>
                <p className="font-bold text-[#0f172a] m-0 mt-0.5">
                  {s.onboardedBy?.name || user?.name} ({s.onboardedBy?.phone || salesPhone})
                </p>
              </div>
              <div>
                <span className="text-[#94a3b8] font-bold uppercase text-[10px]">Support Contact</span>
                <p className="font-bold text-[#0f172a] m-0 mt-0.5">{s.assignedAdminContact}</p>
              </div>
              {createdResult.concessionRequest && (
                <div>
                  <span className="text-[#94a3b8] font-bold uppercase text-[10px]">Concession Request</span>
                  <p className="font-bold text-amber-700 m-0 mt-0.5">
                    Submitted ({createdResult.concessionRequest.status})
                  </p>
                </div>
              )}
            </div>
            <div className="mt-5">
              <Button onClick={resetForm}>Onboard Another Supplier</Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl flex flex-col gap-6">
      <div className="bg-white rounded-[12px] border border-[#eef2f6] p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-5">
          <span className="w-9 h-9 rounded-[9px] bg-[#fff7ed] border border-[#fed7aa] text-[#e65c00] flex items-center justify-center">
            <UserPlus size={18} />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0f172a] m-0">
              Onboard New Supplier (Sales Team)
            </h2>
            <p className="text-xs text-[#64748b] m-0">
              Verify supplier phone &amp; email via OTP, upload minimum documents (PAN required), and
              auto-assign your number as their support contact.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Owner / Contact Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Suresh Bansal"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Business / Factory Name *</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Bansal Textiles Pvt Ltd"
              className={inputCls}
            />
          </div>

          {/* Phone + OTP */}
          <div className="md:col-span-2 p-4 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className={labelCls}>
                  <Phone size={12} className="inline mr-1" />
                  Supplier Phone Number *
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={!phone.trim() || sendOtpMutation.isPending}
                    onClick={() => sendOtpMutation.mutate({ type: 'phone', identifier: phone.trim() })}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-[#0f172a] text-white text-xs font-bold cursor-pointer border-none disabled:opacity-50"
                  >
                    <Send size={13} />
                    {phoneOtpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelCls}>Phone OTP *</label>
                <input
                  type="text"
                  value={phoneOtp}
                  onChange={(e) => setPhoneOtp(e.target.value)}
                  placeholder="Enter 6-digit phone OTP"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Email + OTP */}
          <div className="md:col-span-2 p-4 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className={labelCls}>
                  <Mail size={12} className="inline mr-1" />
                  Supplier Email Address *
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="supplier@company.com"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    disabled={!email.trim() || sendOtpMutation.isPending}
                    onClick={() => sendOtpMutation.mutate({ type: 'email', identifier: email.trim() })}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-[#0f172a] text-white text-xs font-bold cursor-pointer border-none disabled:opacity-50"
                  >
                    <Send size={13} />
                    {emailOtpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelCls}>Email OTP *</label>
                <input
                  type="text"
                  value={emailOtp}
                  onChange={(e) => setEmailOtp(e.target.value)}
                  placeholder="Enter 6-digit email OTP"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div>
            <label className={labelCls}>City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Surat"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>State</label>
            <input
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="e.g. Gujarat"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Plan Tier</label>
            <select value={tier} onChange={(e) => setTier(e.target.value)} className={inputCls}>
              <option value="VERIFIED">Verified Supplier</option>
              <option value="GAMMA">SME TrustSEAL Gamma</option>
              <option value="BETA">SME TrustSEAL Beta</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>
              <ShieldCheck size={12} className="inline mr-1" />
              Sales Support Phone (Auto-assigned) *
            </label>
            <input
              type="tel"
              value={salesPhone}
              onChange={(e) => setSalesPhone(e.target.value)}
              placeholder="Your support phone for this supplier"
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Minimum Documents (PAN Compulsory, GST Optional) */}
      <div className="bg-white rounded-[12px] border border-[#eef2f6] p-6 shadow-xs flex flex-col gap-4">
        <h3 className="text-sm font-extrabold text-[#0f172a] m-0">
          Minimum KYC Documents (PAN Compulsory, GST Optional)
        </h3>
        <KycField
          type="pan"
          label="PAN Card"
          required
          value={panDoc}
          onChange={setPanDoc}
        />
        <KycField
          type="gst"
          label="GSTIN Certificate (Optional)"
          value={gstDoc}
          onChange={setGstDoc}
        />
      </div>

      {/* Optional Concession Request at Onboarding (M4-06) */}
      {canConcession && (
        <div className="bg-white rounded-[12px] border border-[#eef2f6] p-6 shadow-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeConcession}
              onChange={(e) => setIncludeConcession(e.target.checked)}
              className="w-4 h-4 accent-[#e65c00]"
            />
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0f172a]">
              <HandCoins size={16} className="text-[#e65c00]" />
              Raise a Discount / Concession Request to Admin at Onboarding
            </span>
          </label>

          {includeConcession && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#f1f5f9]">
              <div>
                <label className={labelCls}>Concession Type</label>
                <select
                  value={concessionType}
                  onChange={(e) => setConcessionType(e.target.value)}
                  className={inputCls}
                >
                  {CONCESSION_TYPES.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.label}
                    </option>
                  ))}
                </select>
              </div>
              {concessionType !== 'listing_fee_waiver' && (
                <div>
                  <label className={labelCls}>
                    {concessionType === 'subscription_price'
                      ? 'Proposed Price (₹)'
                      : concessionType === 'listing_fee_custom'
                      ? 'Proposed Listing Fee (%)'
                      : 'Trial Duration (Days)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={concessionValue}
                    onChange={(e) => setConcessionValue(e.target.value)}
                    className={inputCls}
                  />
                </div>
              )}
              <div className="md:col-span-2">
                <label className={labelCls}>Justification / Reason for SuperAdmin *</label>
                <textarea
                  rows={2}
                  value={concessionReason}
                  onChange={(e) => setConcessionReason(e.target.value)}
                  placeholder="Explain why this supplier qualifies for the concession…"
                  className={inputCls}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={onboardMutation.isPending}>
          {onboardMutation.isPending ? 'Creating Supplier…' : 'Create & Onboard Supplier'}
        </Button>
      </div>
    </form>
  );
};

export default AdminSalesOnboardSupplier;
