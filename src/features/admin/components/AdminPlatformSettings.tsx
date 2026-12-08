import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save, Phone, Tag, Pencil, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Button from '@/shared/components/ui/Button';
import adminService from '../services/admin.service';

const cardCls = "bg-white rounded-[10px] border border-[#eef2f6] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex-1 min-w-[320px] max-w-[480px]";
const labelCls = "block text-xs font-bold uppercase text-[#94a3b8] tracking-wider mb-2";
const inputCls = "w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors";

const PLAN_DEFAULTS = { VERIFIED: 2100, GAMMA: 21000, BETA: 51000, PARTNER: 4999, RESELLER: 999 };
const PLAN_LABELS: Record<string, string> = {
  VERIFIED: 'Verified Supplier',
  GAMMA: 'SME TrustSEAL Gamma',
  BETA: 'SME TrustSEAL Beta',
  PARTNER: 'Wholesale Partner (Annual, incl. GST)',
  RESELLER: 'Dukaandar Reseller (Annual, incl. GST)',
};
const GST_RATE = 18;

const AdminPlatformSettings: React.FC = () => {
  const qc = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin', 'platformSettings'],
    queryFn: adminService.getPlatformSettings,
  });

  const [form, setForm] = useState({
    minimumWalletBalance: '',
    minimumWithdrawalAmount: '',
    autoCancelHours: '',
    contactPhone: '',
    announcementText: '',
    defaultPartnerSellerCommissionPercent: '15',
    defaultPartnerBuyerCommissionPercent: '10',
    defaultResellerCommissionPercent: '2',
    resellerFreeActiveListings: '100',
    resellerExtraListingFee: '10',
    tds194ORatePercent: '0.1',
    tds194ONoPanRatePercent: '5',
  });
  const [tds194OEnabled, setTds194OEnabled] = useState(true);
  const [allowedResellerTiers, setAllowedResellerTiers] = useState<string[]>(['GAMMA', 'BETA']);
  const [socialForm, setSocialForm] = useState({ facebook: '', twitter: '', linkedin: '', instagram: '' });
  const [phoneError, setPhoneError] = useState('');

  const [planForm, setPlanForm] = useState({ VERIFIED: '2100', GAMMA: '21000', BETA: '51000', PARTNER: '4999', RESELLER: '999' });
  const [planEditing, setPlanEditing] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        minimumWalletBalance: String(settings.minimumWalletBalance),
        minimumWithdrawalAmount: String(settings.minimumWithdrawalAmount),
        autoCancelHours: String(settings.autoCancelHours ?? 48),
        contactPhone: settings.contactPhone || '',
        announcementText: settings.announcementText || '',
        defaultPartnerSellerCommissionPercent: String(settings.defaultPartnerSellerCommissionPercent ?? 15),
        defaultPartnerBuyerCommissionPercent: String(settings.defaultPartnerBuyerCommissionPercent ?? 10),
        defaultResellerCommissionPercent: String(settings.defaultResellerCommissionPercent ?? 2),
        resellerFreeActiveListings: String(settings.resellerFreeActiveListings ?? 100),
        resellerExtraListingFee: String(settings.resellerExtraListingFee ?? 10),
        tds194ORatePercent: String(settings.tds194ORatePercent ?? 0.1),
        tds194ONoPanRatePercent: String(settings.tds194ONoPanRatePercent ?? 5),
      });
      setTds194OEnabled(settings.tds194OEnabled !== false);
      setAllowedResellerTiers(
        Array.isArray(settings.allowedResellerSupplierTiers) && settings.allowedResellerSupplierTiers.length > 0
          ? settings.allowedResellerSupplierTiers
          : ['GAMMA', 'BETA']
      );
      setSocialForm({
        facebook: settings.socialMedia?.facebook || '',
        twitter: settings.socialMedia?.twitter || '',
        linkedin: settings.socialMedia?.linkedin || '',
        instagram: settings.socialMedia?.instagram || '',
      });
      setPlanForm({
        VERIFIED: String(settings.planPrices?.VERIFIED ?? PLAN_DEFAULTS.VERIFIED),
        GAMMA: String(settings.planPrices?.GAMMA ?? PLAN_DEFAULTS.GAMMA),
        BETA: String(settings.planPrices?.BETA ?? PLAN_DEFAULTS.BETA),
        PARTNER: String(settings.planPrices?.PARTNER ?? PLAN_DEFAULTS.PARTNER),
        RESELLER: String(settings.planPrices?.RESELLER ?? PLAN_DEFAULTS.RESELLER),
      });
    }
  }, [settings]);

  const validatePhone = (val: string) => {
    if (val === '') return '';
    if (!/^\d{10}$/.test(val)) return '10 digits required';
    if (!/^[6-9]/.test(val)) return 'Must start with 6, 7, 8, or 9';
    return '';
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
    setForm(p => ({ ...p, contactPhone: digits }));
    setPhoneError(validatePhone(digits));
  };

  const handleSave = () => {
    const err = validatePhone(form.contactPhone);
    if (err) { setPhoneError(err); return; }
    const resellerComm = Number(form.defaultResellerCommissionPercent);
    if (!Number.isFinite(resellerComm) || resellerComm < 1 || resellerComm > 100) {
      toast.error('Default Dukaandar retail commission must be between 1% and 100%');
      return;
    }
    const freeLimit = Number(form.resellerFreeActiveListings);
    const extraFee = Number(form.resellerExtraListingFee);
    if (!Number.isFinite(freeLimit) || freeLimit < 0 || !Number.isFinite(extraFee) || extraFee < 0) {
      toast.error('Reseller free active listings and extra listing fee must be 0 or greater');
      return;
    }
    mutation.mutate();
  };

  const mutation = useMutation({
    mutationFn: () => adminService.updatePlatformSettings({
      minimumWalletBalance: Number(form.minimumWalletBalance),
      minimumWithdrawalAmount: Number(form.minimumWithdrawalAmount),
      autoCancelHours: Number(form.autoCancelHours),
      contactPhone: form.contactPhone,
      announcementText: form.announcementText,
      defaultPartnerSellerCommissionPercent: Number(form.defaultPartnerSellerCommissionPercent),
      defaultPartnerBuyerCommissionPercent: Number(form.defaultPartnerBuyerCommissionPercent),
      defaultResellerCommissionPercent: Number(form.defaultResellerCommissionPercent),
      resellerFreeActiveListings: Math.floor(Number(form.resellerFreeActiveListings)),
      resellerExtraListingFee: Number(form.resellerExtraListingFee),
      allowedResellerSupplierTiers: allowedResellerTiers as ('VERIFIED' | 'GAMMA' | 'BETA')[],
      tds194OEnabled,
      tds194ORatePercent: Number(form.tds194ORatePercent),
      tds194ONoPanRatePercent: Number(form.tds194ONoPanRatePercent),
      socialMedia: socialForm,
    } as any),
    onSuccess: () => {
      toast.success('Platform settings saved');
      qc.invalidateQueries({ queryKey: ['admin', 'platformSettings'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save'),
  });

  const planMutation = useMutation({
    mutationFn: () => adminService.updatePlatformSettings({
      planPrices: {
        VERIFIED: Number(planForm.VERIFIED),
        GAMMA: Number(planForm.GAMMA),
        BETA: Number(planForm.BETA),
        PARTNER: Number(planForm.PARTNER),
        RESELLER: Number(planForm.RESELLER),
      },
    }),
    onSuccess: () => {
      toast.success('Plan prices updated');
      setPlanEditing(false);
      qc.invalidateQueries({ queryKey: ['admin', 'platformSettings'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save plan prices'),
  });

  const planKeys = ['VERIFIED', 'GAMMA', 'BETA', 'PARTNER', 'RESELLER'] as const;

  if (isLoading) return <div className="py-16 text-center text-sm text-[#64748b]">Loading settings…</div>;

  return (
    <div className="flex gap-6 items-start flex-wrap">
      <div className={cardCls}>
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-[#f1f5f9]">
          <Settings size={20} className="text-primary" />
          <h2 className="text-base font-extrabold text-[#0f172a] m-0">Wallet & Commission Rules</h2>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <label className={labelCls}>Minimum Wallet Balance (₹)</label>
            <input
              type="number"
              min={0}
              value={form.minimumWalletBalance}
              onChange={e => setForm(p => ({ ...p, minimumWalletBalance: e.target.value }))}
              className={inputCls}
            />
            <p className="text-xs text-[#94a3b8] mt-1.5">Suppliers must maintain at least this balance at all times (buffer above frozen commission)</p>
          </div>

          <div>
            <label className={labelCls}>Minimum Withdrawal Amount (₹)</label>
            <input
              type="number"
              min={0}
              value={form.minimumWithdrawalAmount}
              onChange={e => setForm(p => ({ ...p, minimumWithdrawalAmount: e.target.value }))}
              className={inputCls}
            />
            <p className="text-xs text-[#94a3b8] mt-1.5">Suppliers cannot request withdrawals below this amount</p>
          </div>

          {/* Wholesale Partner Commission Rules */}
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200">
                Partner Commission Rules
              </span>
              <span className="text-[11px] font-semibold text-slate-500">Auto-Applied to New Requests</span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-2">
              <div>
                <label className={labelCls}>Default Seller Referral %</label>
                <input
                  type="number"
                  step={1}
                  min={0}
                  max={100}
                  value={form.defaultPartnerSellerCommissionPercent}
                  onChange={e => setForm(p => ({ ...p, defaultPartnerSellerCommissionPercent: e.target.value.replace(/\D/g, '') }))}
                  className={inputCls}
                />
                <p className="text-[10px] text-[#94a3b8] mt-1">When partner refers the Seller</p>
              </div>

              <div>
                <label className={labelCls}>Default Buyer Referral %</label>
                <input
                  type="number"
                  step={1}
                  min={0}
                  max={100}
                  value={form.defaultPartnerBuyerCommissionPercent}
                  onChange={e => setForm(p => ({ ...p, defaultPartnerBuyerCommissionPercent: e.target.value.replace(/\D/g, '') }))}
                  className={inputCls}
                />
                <p className="text-[10px] text-[#94a3b8] mt-1">When partner refers the Buyer</p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs flex items-center justify-between mb-2">
              <span className="text-slate-600 font-medium">Combined Default Rate (both sides referred):</span>
              <span className="font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                {(parseInt(form.defaultPartnerSellerCommissionPercent, 10) || 0) + (parseInt(form.defaultPartnerBuyerCommissionPercent, 10) || 0)}%
              </span>
            </div>

            <p className="text-[11px] text-[#64748b] m-0 leading-relaxed">
              New wholesale partner registration requests will automatically receive this commission rule upon sign-up. Rates can also be customized per partner during approval.
            </p>
          </div>

          {/* Dukaandar Retail Commission Default */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                Dukaandar Retail Commission
              </span>
              <span className="text-[11px] font-semibold text-amber-700">Minimum 1%</span>
            </div>
            <label className={labelCls}>Default Retail Commission % (Fallback)</label>
            <input
              type="number"
              step="0.1"
              min={1}
              max={100}
              value={form.defaultResellerCommissionPercent}
              onChange={e => setForm(p => ({ ...p, defaultResellerCommissionPercent: e.target.value }))}
              className={inputCls}
            />
            <p className="text-[11px] text-[#64748b] mt-1.5 m-0 leading-relaxed">
              Applied to Reseller → Buyer orders when a product&apos;s category does not have a custom commission rate set in Category Management.
            </p>
            <div className="mt-3 pt-3 border-t border-amber-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Free Active Listings (For Resellers)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.resellerFreeActiveListings}
                  onChange={e => setForm(p => ({ ...p, resellerFreeActiveListings: e.target.value }))}
                  className={inputCls}
                />
                <p className="text-[11px] text-[#64748b] mt-1 m-0">
                  Active storefront listings allowed free under reseller subscription (default 100).
                </p>
              </div>
              <div>
                <label className={labelCls}>Extra Listing Fee (₹ from Reseller Wallet)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={form.resellerExtraListingFee}
                  onChange={e => setForm(p => ({ ...p, resellerExtraListingFee: e.target.value }))}
                  className={inputCls}
                />
                <p className="text-[11px] text-[#64748b] mt-1 m-0">
                  Charged per active listing beyond free limit (fails if wallet balance is low; default ₹10).
                </p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-amber-200/70">
              <label className={labelCls}>Supplier Plans Allowed to Resell (Dukaandar)</label>
              <div className="flex flex-wrap gap-3">
                {(['VERIFIED', 'GAMMA', 'BETA'] as const).map((tier) => {
                  const checked = allowedResellerTiers.includes(tier);
                  return (
                    <label key={tier} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f172a] bg-white border border-amber-200 px-2.5 py-1.5 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setAllowedResellerTiers((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, tier]))
                              : prev.filter((t) => t !== tier)
                          );
                        }}
                      />
                      {tier}
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#64748b] mt-1.5 m-0">
                Only suppliers on checked plans can opt products into Dukaandar resale.
              </p>
            </div>
          </div>

          {/* Section 393(1) / 194-O TDS Rules */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200">
                Section 393(1) / 194-O TDS
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f172a] cursor-pointer">
                <input type="checkbox" checked={tds194OEnabled} onChange={(e) => setTds194OEnabled(e.target.checked)} />
                Enabled
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>PAN-Verified TDS %</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={10}
                  value={form.tds194ORatePercent}
                  onChange={(e) => setForm((p) => ({ ...p, tds194ORatePercent: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>No-PAN TDS % (206AA)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={20}
                  value={form.tds194ONoPanRatePercent}
                  onChange={(e) => setForm((p) => ({ ...p, tds194ONoPanRatePercent: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
            <p className="text-[11px] text-[#64748b] mt-1.5 m-0 leading-relaxed">
              Frozen alongside commission on Buyer→Seller, Reseller→Supplier (Leg 1), and Buyer→Reseller (Leg 2) orders.
            </p>
          </div>

          <div>
            <label className={labelCls}>Deal &amp; Unpaid Order Timeout (Hours)</label>
            <input
              type="number"
              min={1}
              value={form.autoCancelHours}
              onChange={e => setForm(p => ({ ...p, autoCancelHours: e.target.value }))}
              className={inputCls}
            />
            <p className="text-xs text-[#94a3b8] mt-1.5">
              Unpaid orders and unresponsive enquiries/deals will be automatically cancelled or flagged in Unmatured Deals after this many hours (default: 48).
            </p>
          </div>

          <div>
            <label className={labelCls}>Global Announcement Text</label>
            <textarea
              value={form.announcementText}
              onChange={e => setForm(p => ({ ...p, announcementText: e.target.value }))}
              className={`${inputCls} min-h-[80px] resize-y`}
              placeholder="Latest news or updates..."
            />
            <p className="text-xs text-[#94a3b8] mt-1.5">This text will be shown on the home page below the hero section. Leave empty to hide.</p>
          </div>

          <div>
            <label className={labelCls}>AMJSTAR Contact Phone</label>
            <div className={`flex items-center gap-0 border rounded-[8px] overflow-hidden transition-colors ${phoneError ? 'border-[#dc2626]' : 'border-[#e2e8f0] focus-within:border-primary'}`}>
              <span className="flex items-center gap-1.5 px-3 py-2.5 bg-[#f1f5f9] border-r border-[#e2e8f0] text-sm font-bold text-[#475569] shrink-0 select-none">
                <Phone size={13} /> +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.contactPhone}
                onChange={handlePhoneChange}
                placeholder="98765 43210"
                className="flex-1 border-none outline-none text-sm text-[#1e293b] bg-transparent px-3 py-2.5"
              />
              {form.contactPhone.length === 10 && !phoneError && (
                <span className="pr-3 text-[#059669] text-xs font-bold shrink-0">✓</span>
              )}
            </div>
            {phoneError
              ? <p className="text-xs text-[#dc2626] mt-1.5 font-medium">{phoneError}</p>
              : <p className="text-xs text-[#94a3b8] mt-1.5">10-digit Indian mobile number. Shown to suppliers as "Call AMJSTAR".</p>
            }
          </div>

          <div>
            <label className={labelCls}>Facebook Link</label>
            <input type="url" value={socialForm.facebook} onChange={e => setSocialForm(p => ({ ...p, facebook: e.target.value }))} className={inputCls} placeholder="https://facebook.com/..." />
          </div>
          <div>
            <label className={labelCls}>Twitter Link</label>
            <input type="url" value={socialForm.twitter} onChange={e => setSocialForm(p => ({ ...p, twitter: e.target.value }))} className={inputCls} placeholder="https://twitter.com/..." />
          </div>
          <div>
            <label className={labelCls}>LinkedIn Link</label>
            <input type="url" value={socialForm.linkedin} onChange={e => setSocialForm(p => ({ ...p, linkedin: e.target.value }))} className={inputCls} placeholder="https://linkedin.com/in/..." />
          </div>
          <div>
            <label className={labelCls}>Instagram Link</label>
            <input type="url" value={socialForm.instagram} onChange={e => setSocialForm(p => ({ ...p, instagram: e.target.value }))} className={inputCls} placeholder="https://instagram.com/..." />
          </div>

          <Button
            onClick={handleSave}
            disabled={mutation.isPending}
            className="flex items-center gap-2 w-fit"
          >
            <Save size={16} />
            {mutation.isPending ? 'Saving…' : 'Save Settings'}
          </Button>
        </div>
      </div>

      {/* Subscription Plan Prices */}
      <div className={cardCls}>
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#f1f5f9]">
          <div className="flex items-center gap-2">
            <Tag size={20} className="text-primary" />
            <h2 className="text-base font-extrabold text-[#0f172a] m-0">Subscription Plan Prices</h2>
          </div>
          {!planEditing && (
            <button
              onClick={() => setPlanEditing(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-primary border border-primary rounded-[7px] bg-white hover:bg-primary hover:text-white transition-colors cursor-pointer"
            >
              <Pencil size={12} /> Edit Prices
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {planKeys.map(key => {
            const rawVal = planEditing ? Number(planForm[key]) || 0 : (settings?.planPrices?.[key] ?? PLAN_DEFAULTS[key]);
            const isInclusive = key === 'PARTNER' || key === 'RESELLER';
            const base = isInclusive ? Math.round((rawVal / 1.18) * 100) / 100 : rawVal;
            const gst = isInclusive
              ? Math.round((rawVal - base) * 100) / 100
              : Math.round(((rawVal * GST_RATE) / 100) * 100) / 100;
            const total = isInclusive ? rawVal : base + gst;
            return (
              <div key={key} className="border border-[#eef2f6] rounded-[10px] p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-extrabold text-[#0f172a]">{PLAN_LABELS[key]}</span>
                  <span className="text-[10px] font-bold text-[#64748b] bg-[#f1f5f9] px-2 py-0.5 rounded-[4px]">{key}</span>
                </div>
                {planEditing ? (
                  <div className="mb-3">
                    <label className={labelCls}>
                      {isInclusive ? 'Total Price (₹, incl. GST — 0 = free activation)' : 'Base Price (₹, excl. GST)'}
                    </label>
                    <input
                      type="number"
                      min={isInclusive ? 0 : 1}
                      value={planForm[key]}
                      onChange={e => setPlanForm(p => ({ ...p, [key]: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                ) : null}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-[#f8fafc] rounded-[8px] p-2">
                    <p className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wide m-0">Base</p>
                    <p className="text-sm font-extrabold text-[#0f172a] m-0">₹{base.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-[#f8fafc] rounded-[8px] p-2">
                    <p className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wide m-0">GST 18%</p>
                    <p className="text-sm font-bold text-[#64748b] m-0">₹{gst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  </div>
                  <div className="bg-[#eff6ff] rounded-[8px] p-2">
                    <p className="text-[10px] text-[#3b82f6] font-bold uppercase tracking-wide m-0">Total</p>
                    <p className="text-sm font-extrabold text-[#1d4ed8] m-0">₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {planEditing && (
          <div className="mt-5 flex flex-col gap-3">
            <p className="text-xs text-[#f59e0b] bg-[#fffbeb] border border-[#fde68a] rounded-[7px] px-3 py-2 m-0">
              Price changes apply to new subscriptions and renewals only. Active subscriptions are unaffected.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => planMutation.mutate()}
                disabled={planMutation.isPending}
                className="flex items-center gap-2"
              >
                <Save size={15} />
                {planMutation.isPending ? 'Saving…' : 'Save Plan Prices'}
              </Button>
              <button
                onClick={() => {
                  setPlanEditing(false);
                  if (settings) {
                    setPlanForm({
                      VERIFIED: String(settings.planPrices?.VERIFIED ?? PLAN_DEFAULTS.VERIFIED),
                      GAMMA: String(settings.planPrices?.GAMMA ?? PLAN_DEFAULTS.GAMMA),
                      BETA: String(settings.planPrices?.BETA ?? PLAN_DEFAULTS.BETA),
                      PARTNER: String(settings.planPrices?.PARTNER ?? PLAN_DEFAULTS.PARTNER),
                      RESELLER: String(settings.planPrices?.RESELLER ?? PLAN_DEFAULTS.RESELLER),
                    });
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-[#64748b] border border-[#e2e8f0] rounded-[8px] bg-white hover:bg-[#f1f5f9] transition-colors cursor-pointer"
              >
                <X size={14} /> Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPlatformSettings;
