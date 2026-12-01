import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, CheckCircle2, Clock, ShieldCheck, Sparkles, AlertTriangle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import resellerService from '../services/reseller.service';
import { useAppDispatch } from '@/store/hooks';
import { setResellerProfile } from '@/features/reseller/store/reseller.slice';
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

const ResellerSubscription: React.FC<{
  onActivated?: () => void;
}> = ({ onActivated }) => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState(false);

  const { data } = useQuery({
    queryKey: ['reseller', 'subscription'],
    queryFn: () => resellerService.getSubscriptionStatus(),
  });

  const configuredPrice = data?.subscriptionPrice ?? 999;
  const sub = data?.subscription;
  const isActive = Boolean(data?.isActive);
  const daysRemaining = typeof data?.daysRemaining === 'number' ? data.daysRemaining : null;
  const inRenewalWindow = isActive && daysRemaining !== null && daysRemaining <= 5;
  const isPendingSub = data?.status === 'PENDING_SUBSCRIPTION' || (data?.status === 'APPROVED' && !isActive);

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['reseller', 'subscription'] });
    const fresh = await resellerService.getProfile().catch(() => null);
    if (fresh) dispatch(setResellerProfile(fresh));
    onActivated?.();
  };

  const handleActivateOrPay = async () => {
    setPaying(true);
    try {
      const orderRes = await resellerService.createSubscriptionOrder();
      if (orderRes.activated) {
        toast.success('Your Dukaandar Reseller subscription is now active!');
        await refreshAll();
        setPaying(false);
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
        name: 'Dukaandar by AMJ Star',
        description: 'Reseller Annual Subscription (1 Year)',
        order_id: orderRes.razorpayOrderId || '',
        prefill: {},
        theme: { color: '#e65c00' },
        handler: async (response: RazorpayResponse) => {
          try {
            await resellerService.verifySubscription({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success('Subscription verified — your Dukaandar store is now live!');
            await refreshAll();
          } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Payment verification failed');
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.open();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not initiate subscription payment');
      setPaying(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-[10px] bg-[#0f172a] text-white flex items-center justify-center">
            <CreditCard size={18} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-[#0f172a] m-0">Dukaandar Subscription</h2>
            <p className="text-xs text-[#64748b] m-0">
              Annual Reseller membership. An active subscription is required to publish your store and manage orders.
            </p>
          </div>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
            isActive
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          {isActive ? 'Active' : 'Payment Pending'}
        </span>
      </div>

      {isActive && (
        <div className="bg-emerald-50/40 border border-emerald-200 rounded-[12px] p-6">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[10px] bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 size={20} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-extrabold text-[#0f172a] m-0">
                  Your Dukaandar Reseller subscription is active
                </h3>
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
                Your storefront, supplier partnerships, product catalog, and payouts are enabled.
              </p>

              {inRenewalWindow && (
                <div className="mt-3 p-3 rounded-[8px] bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2 text-amber-800">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <p className="text-xs font-semibold m-0">
                      {daysRemaining === 0
                        ? 'Your subscription expires today! Renew now to keep access.'
                        : `Expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Renew now — your validity extends by 1 year from the current expiry.`}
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
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Amount Paid</div>
                  <div className="text-sm font-extrabold text-[#0f172a] mt-0.5">
                    {sub?.amountPaid === 0 ? '₹0 (Waived)' : `₹${(sub?.amountPaid ?? configuredPrice).toLocaleString('en-IN')}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Started On</div>
                  <div className="text-sm font-bold text-[#0f172a] mt-0.5">
                    {sub?.startDate ? new Date(sub.startDate).toLocaleDateString('en-IN') : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">Valid Until</div>
                  <div className="text-sm font-bold text-[#0f172a] mt-0.5">
                    {sub?.expiryDate ? new Date(sub.expiryDate).toLocaleDateString('en-IN') : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isPendingSub && (
        <div className="bg-white border border-[#e2e8f0] rounded-[12px] p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#e65c00] bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-1 rounded-full">
                <Sparkles size={12} />
                Annual Membership
              </div>
              <h3 className="text-lg font-extrabold text-[#0f172a] m-0 mt-2.5">
                Dukaandar Reseller — 1 Year Plan
              </h3>
              <p className="text-xs text-[#64748b] m-0 mt-1.5 leading-relaxed">
                Your reseller account is approved! Complete your annual subscription to unlock your storefront,
                supplier catalog, leads, and payouts.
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
        </div>
      )}
    </div>
  );
};

export default ResellerSubscription;
