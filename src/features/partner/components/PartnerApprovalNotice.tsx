import React from 'react';
import { Clock, ShieldX, PauseCircle, CreditCard, AlertTriangle } from 'lucide-react';
import type { PartnerProfile } from '../services/partner.service';
import { isPartnerPending, isPartnerPendingSubscription, hasActivePartnerSubscription } from '../services/partner.service';

/** Days remaining before expiry, computed from the partner profile. */
function getDaysRemaining(partner: PartnerProfile): number | null {
  if (typeof partner.daysRemaining === 'number') return partner.daysRemaining;
  const exp = partner.subscription?.expiryDate;
  if (!exp) return null;
  const ms = new Date(exp).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/**
 * Explains, at the top of every view, why a hub is read-only.
 *
 * Self-registered partners can sign in and explore immediately, but they do not earn and
 * cannot withdraw until an admin confirms them — so the hub has to say that plainly
 * rather than letting them share links and wonder why nothing accrues.
 */
const PartnerApprovalNotice: React.FC<{
  partner?: PartnerProfile;
  onGoToSubscription?: () => void;
}> = ({ partner, onGoToSubscription }) => {
  if (!partner) return null;

  const needsSubscription =
    isPartnerPendingSubscription(partner.status) ||
    (partner.status === 'active' && !hasActivePartnerSubscription(partner));

  if (needsSubscription) {
    return (
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-[12px] bg-[#fff7ed] border border-[#fed7aa] text-[#9a3412]">
        <CreditCard size={20} className="shrink-0 mt-0.5 sm:mt-0" />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-sm m-0">Annual subscription required to activate your Partner Hub</p>
          <p className="text-xs m-0 mt-1 leading-relaxed">
            Your Wholesale Service Partner features, referral links, and wallet payouts are locked and
            your share links remain invalid until you purchase your annual subscription.
          </p>
        </div>
        {onGoToSubscription && (
          <button
            onClick={onGoToSubscription}
            className="shrink-0 px-4 py-2 rounded-[8px] bg-[#e65c00] hover:bg-[#cc5200] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer border-none transition-colors"
          >
            Go to Subscription
          </button>
        )}
      </div>
    );
  }

  /* ── Renewal warning: active but expiring within 5 days ── */
  if (hasActivePartnerSubscription(partner)) {
    const daysRemaining = getDaysRemaining(partner);
    if (daysRemaining !== null && daysRemaining <= 5) {
      return (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-[12px] bg-amber-50 border border-amber-300 text-amber-900">
          <AlertTriangle size={20} className="shrink-0 mt-0.5 sm:mt-0 text-amber-600" />
          <div className="flex-1 min-w-0">
            <p className="font-extrabold text-sm m-0">
              {daysRemaining === 0
                ? 'Your Partner subscription expires today!'
                : `Your Partner subscription expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}!`}
            </p>
            <p className="text-xs m-0 mt-1 leading-relaxed">
              Renew now to keep your partner hub, referral links, and commissions active. Renewing early
              extends your current expiry by 1 year — you won't lose any remaining days.
            </p>
          </div>
          {onGoToSubscription && (
            <button
              onClick={onGoToSubscription}
              className="shrink-0 px-4 py-2 rounded-[8px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer border-none transition-colors"
            >
              Renew Now
            </button>
          )}
        </div>
      );
    }
    return null;
  }

  if (isPartnerPending(partner.status)) {
    return (
      <div className="mb-6 flex items-start gap-3 p-4 rounded-[12px] bg-[#fffbeb] border border-[#fde68a] text-[#92400e]">
        <Clock size={20} className="shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-sm m-0">Awaiting admin confirmation</p>
          <p className="text-xs m-0 mt-1 leading-relaxed">
            Your Wholesale Service Partner account is in the AMJ Star approval queue. You can set up
            your profile and bank details now, but referrals will only start earning commission — and
            payouts will only unlock — once an admin confirms your account. Your referral code{' '}
            <span className="font-mono font-bold">{partner.partnerCode}</span> already works, so
            anyone who signs up with it will be credited to you from day one.
          </p>
        </div>
      </div>
    );
  }

  if (partner.status === 'rejected') {
    return (
      <div className="mb-6 flex items-start gap-3 p-4 rounded-[12px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]">
        <ShieldX size={20} className="shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-sm m-0">Application not approved</p>
          <p className="text-xs m-0 mt-1 leading-relaxed">
            {partner.rejectionReason
              ? `Reason given: ${partner.rejectionReason}`
              : 'The AMJ Star team did not approve this partner application.'}{' '}
            Contact the AMJ Star team if you believe this was a mistake.
          </p>
        </div>
      </div>
    );
  }

  if (partner.status === 'suspended') {
    return (
      <div className="mb-6 flex items-start gap-3 p-4 rounded-[12px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]">
        <PauseCircle size={20} className="shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-sm m-0">Account suspended</p>
          <p className="text-xs m-0 mt-1 leading-relaxed">
            New referrals will not earn commission and payout requests are blocked while your account
            is suspended. Any balance you have already earned is safe. Contact the AMJ Star team to
            resolve this.
          </p>
        </div>
      </div>
    );
  }

  return null;
};

export default PartnerApprovalNotice;
