import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, CheckCircle2, Clock, ShieldCheck, Sparkles, AlertTriangle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, SectionHeader, Badge } from './partner.ui';
import partnerService, { hasActivePartnerSubscription, type PartnerProfile } from '../services/partner.service';
import { loadRazorpay } from '@/features/supplier/utils/loadRazorpay';

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name?: string; email?: string; contact?: string };
  theme: { color: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
}

type WindowWithRazorpay = Window & {
  Razorpay?: new (options: RazorpayOptions) => { open: () => void };
};

const PartnerSubscription: React.FC<{
  partner?: PartnerProfile;
  onActivated?: () => void;
}> = ({ partner: propPartner, onActivated }) => {
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState(false);

  const { data: profileData } = useQuery({
    queryKey: ['partner', 'profile-subscription'],
    queryFn: () => partnerService.getProfileWithSubscriptionPrice(),
  });

  const partner = profileData?.partner || propPartner;
  const configuredPrice = profileData?.subscriptionPrice ?? 4999;
  const sub = partner?.subscription;

  const isActive = hasActivePartnerSubscription(partner);
  const isPendingSub =
    partner?.status === 'pending_subscription' || (partner?.status === 'active' && !isActive);
  const isAwaitingApproval =
    partner?.status === 'pending_approval' || partner?.status === 'pending';

  /** Days remaining from API (backend computed), or computed client-side as fallback */
  const daysRemaining: number | null = (() => {
    if (!isActive) return null;
    if (typeof partner?.daysRemaining === 'number') return partner.daysRemaining;
    if (!sub?.expiryDate) return null;
    const ms = new Date(sub.expiryDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
  })();

  /** True if the renewal window is open (within 5 days of expiry, or already expired) */
  const inRenewalWindow = isActive && daysRemaining !== null && daysRemaining <= 5;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['partner', 'dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['partner', 'profile'] }),
      queryClient.invalidateQueries({ queryKey: ['partner', 'profile-subscription'] }),
    ]);
    onActivated?.();
  };

  const handleActivateOrPay = async () => {
    setPaying(true);
    try {
      const orderRes = await partnerService.createSubscriptionOrder();
      if (orderRes.activated) {
        toast.success('Your partner subscription is now active!');
        await invalidateAll();
        return;
      }

      const loaded = await loadRazorpay();
      const Rzp = (window as WindowWithRazorpay).Razorpay;
      if (!loaded || !Rzp) {
        toast.error('Could not load Razorpay checkout. Please try again.');
        setPaying(false);
        return;
      }

      const rzp = new Rzp({
        key: orderRes.keyId || '',
        amount: orderRes.amount || configuredPrice * 100,
        currency: orderRes.currency || 'INR',
        name: 'AMJ Star',
        description: 'Wholesale Partner Annual Subscription (1 Year)',
        order_id: orderRes.razorpayOrderId || '',
        prefill: {
          name: partner?.fullName || '',
          email: partner?.email || '',
          contact: partner?.phone || '',
        },
        theme: { color: '#e65c00' },
        handler: async (response: RazorpayResponse) => {
          try {
            await partnerService.verifySubscription({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success('Subscription payment verified — your Partner Hub is now live!');
            await invalidateAll();
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Payment verification failed';
            toast.error(msg);
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });
      rzp.open();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not initiate subscription payment';
      toast.error(msg);
      setPaying(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Partner Subscription"
        subtitle="Annual Wholesale Service Partner membership. An active subscription is required to earn commissions and request payouts."
        icon={CreditCard}
        actions={
          isActive ? (
            <Badge tone="success">Active</Badge>
          ) : isPendingSub ? (
            <Badge tone="warning">Payment Pending</Badge>
          ) : (
            <Badge tone="neutral">{partner?.status || 'Pending'}</Badge>
          )
        }
      />

      {isActive && (
        <Card className="p-6 border-emerald-200 bg-emerald-50/40">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[10px] bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 size={20} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-[#0f172a] m-0">
                  Your Wholesale Partner subscription is active
                </h3>
                {/* Remaining days badge */}
                {daysRemaining !== null && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      inRenewalWindow
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-emerald-100 border-emerald-300 text-emerald-800'
                    }`}
                  >
                    <Clock size={11} />
                    {daysRemaining === 0
                      ? 'Expires today'
                      : `${daysRemaining} day${daysRemaining > 1 ? 's' : ''} remaining`}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#475569] m-0 mt-1">
                All referral links, commission tracking, and wallet payouts are enabled for your account.
              </p>

              {/* Renewal warning banner inside active card */}
              {inRenewalWindow && (
                <div className="mt-3 p-3 rounded-[8px] bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <p className="text-xs font-semibold m-0">
                      {daysRemaining === 0
                        ? 'Your subscription expires today! Renew now to keep access.'
                        : `Subscription expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Renew now — your expiry will be extended by 1 year from the current date.`}
                    </p>
                  </div>
                  <button
                    onClick={handleActivateOrPay}
                    disabled={paying}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-[8px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase tracking-wide border-none cursor-pointer disabled:opacity-60 transition-colors shrink-0"
                  >
                    <RefreshCw size={13} />
                    {paying ? 'Processing…' : 'Renew Now'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-emerald-200/70">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Amount Paid
                  </div>
                  <div className="text-sm font-extrabold text-[#0f172a] mt-0.5">
                    {sub?.amountPaid === 0 ? '₹0 (Waived)' : `₹${(sub?.amountPaid ?? configuredPrice).toLocaleString('en-IN')}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Started On
                  </div>
                  <div className="text-sm font-bold text-[#0f172a] mt-0.5">
                    {sub?.startDate ? new Date(sub.startDate).toLocaleDateString('en-IN') : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    Valid Until
                  </div>
                  <div className="text-sm font-bold text-[#0f172a] mt-0.5">
                    {sub?.expiryDate ? new Date(sub.expiryDate).toLocaleDateString('en-IN') : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {isAwaitingApproval && (
        <Card className="p-6 border-amber-200 bg-amber-50/40">
          <div className="flex items-start gap-3">
            <Clock size={20} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-extrabold text-[#0f172a] m-0">
                Awaiting Admin Approval First
              </h3>
              <p className="text-xs text-[#64748b] m-0 mt-1 leading-relaxed">
                Once the AMJ Star team reviews and approves your partner application, you can complete your
                annual subscription here to activate your account.
              </p>
            </div>
          </div>
        </Card>
      )}

      {isPendingSub && (
        <Card className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#e65c00] bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-1 rounded-full">
                <Sparkles size={12} />
                Annual Membership
              </div>
              <h3 className="text-lg font-extrabold text-[#0f172a] m-0 mt-2.5">
                Wholesale Service Partner — 1 Year Plan
              </h3>
              <p className="text-xs text-[#64748b] m-0 mt-1.5 leading-relaxed">
                Your application has been approved! Complete your subscription to unlock commission payouts
                and activate your partner dashboard.
              </p>

              {configuredPrice === 0 ? (
                <div className="mt-4 p-3.5 rounded-[10px] bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                  Subscription fee has been set to ₹0 by admin — click below to activate immediately with no charge.
                </div>
              ) : (
                <div className="mt-4 p-4 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] text-xs">
                  <div className="flex justify-between items-center text-sm font-extrabold text-[#0f172a]">
                    <span>Annual Subscription (incl. GST)</span>
                    <span>₹{configuredPrice.toLocaleString('en-IN')} / year</span>
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-2">
              <button
                onClick={handleActivateOrPay}
                disabled={paying}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[10px] bg-[#e65c00] hover:bg-[#cc5200] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer border-none disabled:opacity-60 transition-colors"
              >
                <ShieldCheck size={16} />
                {paying
                  ? 'Processing…'
                  : configuredPrice === 0
                  ? 'Activate Account Free'
                  : `Pay ₹${configuredPrice.toLocaleString('en-IN')} & Activate`}
              </button>
              <span className="text-[11px] text-[#64748b]">
                {configuredPrice === 0 ? 'Instant activation' : 'Secured by Razorpay · 1 year validity'}
              </span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};

export default PartnerSubscription;
