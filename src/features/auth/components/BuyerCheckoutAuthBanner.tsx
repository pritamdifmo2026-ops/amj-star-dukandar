import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Phone, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../services/auth.api';
import { setCredentials } from '../store/auth.slice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { validateMobilePhone } from '@/shared/utils/validators';

interface BuyerCheckoutAuthBannerProps {
  phoneValue?: string;
  nameValue?: string;
  onPhoneChange?: (phone: string) => void;
  onVerified?: (user: any, isNewUser?: boolean) => void;
  compact?: boolean;
}

/**
 * Inline Mobile + OTP verification widget for Checkout & Storefront Purchase pages.
 * Allows unauthenticated Buyers to sign in (or auto-create a Buyer account using their
 * checkout name + phone) directly without leaving the purchase flow.
 */
const BuyerCheckoutAuthBanner: React.FC<BuyerCheckoutAuthBannerProps> = ({
  phoneValue = '',
  nameValue = '',
  onPhoneChange,
  onVerified,
  compact = false,
}) => {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector((s) => s.auth);

  const [phone, setPhone] = useState(phoneValue.replace(/\D/g, '').slice(-10));
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [existsHint, setExistsHint] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const cleaned = phoneValue.replace(/\D/g, '').slice(-10);
    if (!otpSent && cleaned && cleaned !== phone) {
      setPhone(cleaned);
    }
  }, [phoneValue, otpSent]);

  if (isAuthenticated && user) {
    return null;
  }

  const phoneCheck = validateMobilePhone(phone);

  const handlePhoneInput = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 10);
    setPhone(clean);
    if (clean.length === 10) {
      const res = validateMobilePhone(clean);
      setError(res.valid ? '' : (res.error || ''));
    } else {
      setError('');
    }
    onPhoneChange?.(clean);
  };

  const handleSendOtp = async () => {
    setError('');
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'Enter a valid 10-digit Indian mobile number');
      return;
    }
    setBusy(true);
    try {
      const res = await authApi.sendBuyerOtp(phoneCheck.normalized, 'checkout');
      setOtpSent(true);
      setExistsHint(res.exists);
      toast.success('OTP sent to your mobile number!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not send OTP';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    setBusy(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const ref =
        params.get('ref') ||
        params.get('referral') ||
        params.get('partner') ||
        localStorage.getItem('amj_referral_code') ||
        '';

      const res = await authApi.verifyBuyerOtp({
        identifier: phoneCheck.normalized,
        otp: cleanOtp,
        intent: 'checkout',
        ...(nameValue?.trim() ? { name: nameValue.trim() } : {}),
        ...(ref.trim() ? { referralCode: ref.trim().toUpperCase() } : {}),
      });
      dispatch(setCredentials({ user: res.user }));
      toast.success(
        res.isNewUser
          ? 'Mobile verified! New Buyer account created.'
          : `Welcome back${res.user?.name && res.user.name !== 'Buyer' ? `, ${res.user.name}` : ''}!`
      );
      onVerified?.(res.user, res.isNewUser);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Invalid or expired OTP';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[#fed7aa] bg-[#fff7ed] ${
        compact ? 'p-3.5' : 'p-5'
      } flex flex-col gap-3`}
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-[#e65c00] text-white flex items-center justify-center shrink-0 mt-0.5">
          <ShieldCheck size={17} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-[#0f172a] m-0">
            Verify Your Mobile Number to Order
          </h3>
          <p className="text-xs text-[#7c2d12] m-0 mt-0.5 leading-relaxed">
            Existing Buyer? Your saved details load automatically. New here? Your account is created instantly — no password needed.
          </p>
        </div>
      </div>

      {error && (
        <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Phone
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
          />
          <input
            type="tel"
            maxLength={10}
            value={phone}
            disabled={otpSent || busy}
            onChange={(e) => handlePhoneInput(e.target.value)}
            placeholder="10-digit mobile number *"
            className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-[#cbd5e1] rounded-xl focus:outline-none focus:border-primary disabled:bg-slate-100"
          />
        </div>
        {!otpSent ? (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={busy || !phoneCheck.valid}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold border-none cursor-pointer hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Sending...' : 'Send OTP'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOtpSent(false);
              setOtp('');
              setExistsHint(null);
              setError('');
            }}
            disabled={busy}
            className="px-3 py-2 rounded-xl bg-white text-[#475569] text-xs font-bold border border-[#cbd5e1] cursor-pointer hover:bg-slate-50"
          >
            Change No.
          </button>
        )}
      </div>

      {otpSent && (
        <div className="flex flex-col gap-2">
          {existsHint !== null && (
            <p className="text-[11px] font-semibold text-[#065f46] m-0 flex items-center gap-1">
              <CheckCircle2 size={12} />
              {existsHint
                ? 'Existing Buyer account found — verify OTP to load your saved details.'
                : 'New mobile number — verify OTP to continue instantly as a Buyer.'}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <KeyRound
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                disabled={busy}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                placeholder="Enter 6-digit OTP"
                className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-[#cbd5e1] rounded-xl focus:outline-none focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={busy || otp.length !== 6}
              className="px-4 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold border-none cursor-pointer hover:bg-[#047857] disabled:opacity-50"
            >
              {busy ? 'Verifying...' : 'Verify OTP & Continue'}
            </button>
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={busy}
              className="text-xs font-bold text-primary bg-transparent border-none cursor-pointer hover:underline px-1"
            >
              Resend
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerCheckoutAuthBanner;
