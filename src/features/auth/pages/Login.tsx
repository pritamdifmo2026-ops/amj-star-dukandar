import React, { useState, useEffect } from 'react';
import { useSearchParams, Navigate, Link } from 'react-router-dom';
import { Mail, Lock, Phone, KeyRound } from 'lucide-react';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import { useLogin } from '../hooks/useLogin';
import { authApi } from '../services/auth.api';
import { setCredentials } from '../store/auth.slice';
import env from '@/config/env';
import { ROUTES } from '@/shared/constants/routes';
import { validatePhoneOrEmail, validateEmailAddress } from '@/shared/utils/validators';
import Input from '@/shared/components/ui/Input';
import Button from '@/shared/components/ui/Button';
import ForgotPasswordForm from '../components/ForgotPasswordForm';
import toast from 'react-hot-toast';

const Login: React.FC = () => {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const mode = (searchParams.get('mode') || 'buyer').toLowerCase();

  // Default to instant OTP login for Buyers (both Main Site & Dukaandar),
  // and Password login for Supplier / Reseller / Partner.
  const [authView, setAuthView] = useState<'buyer_otp' | 'password'>(() =>
    mode === 'buyer' ? 'buyer_otp' : 'password'
  );

  // Buyer OTP states
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpTouched, setOtpTouched] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCodeError, setOtpCodeError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);

  // Password states (for Supplier / Reseller / Partner or fallback)
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [identifier, setIdentifier] = useState('');
  const [identifierError, setIdentifierError] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    setAuthView(mode === 'buyer' ? 'buyer_otp' : 'password');
    setIdentifier('');
    setIdentifierError('');
    setPassword('');
    setPasswordError('');
    setOtpIdentifier('');
    setOtpTouched(false);
    setOtpCode('');
    setOtpCodeError('');
    setOtpSent(false);
    setShowForgotPassword(false);
    setError('');
  }, [mode]);

  useEffect(() => {
    setIdentifier('');
    setIdentifierError('');
    setPassword('');
    setPasswordError('');
    setShowForgotPassword(false);
    setError('');
  }, [loginMethod]);

  const { mutate: login, isPending: loading } = useLogin();

  const { isAuthenticated, user } = useAppSelector(s => s.auth);

  if (isAuthenticated && user) {
    const roleRedirect: Record<string, string> = {
      supplier: '/supplier/dashboard',
      seller: '/supplier/dashboard',
      reseller: '/reseller/dashboard',
      partner: '/partner/dashboard',
      admin: '/admin/dashboard',
      superadmin: '/admin/dashboard',
      subadmin: '/admin/dashboard',
      buyer: '/',
    };
    const redirectParam = searchParams.get('redirect');
    let targetUrl = roleRedirect[user.role] ?? '/';
    if (redirectParam) {
      targetUrl = redirectParam;
    } else if (user.role === 'buyer' && (user.referredSupplierStoreUrl || user.referredBySupplier)) {
      targetUrl = user.referredSupplierStoreUrl || `/store/${user.referredBySupplier}`;
    }
    return <Navigate to={targetUrl} replace />;
  }

  const buyerIdentifierCheck = validatePhoneOrEmail(otpIdentifier);
  const showOtpValidationError =
    otpTouched && otpIdentifier.trim().length > 0 && !buyerIdentifierCheck.valid;
  const otpFieldError =
    showOtpValidationError ? (buyerIdentifierCheck.error || 'Enter a valid mobile number or email') : '';

  const handleSendBuyerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpTouched(true);

    if (!buyerIdentifierCheck.valid || !buyerIdentifierCheck.normalized) {
      setError(buyerIdentifierCheck.error || 'Please enter a valid 10-digit mobile number or email');
      return;
    }

    setOtpBusy(true);
    try {
      const res = await authApi.sendBuyerOtp(buyerIdentifierCheck.normalized, 'login');
      setOtpSent(true);
      setOtpCodeError('');
      toast.success(`OTP sent to your ${res.type}!`);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not send OTP');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyBuyerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOtpCodeError('');

    if (!buyerIdentifierCheck.valid || !buyerIdentifierCheck.normalized) {
      setOtpTouched(true);
      setError(buyerIdentifierCheck.error || 'Please enter a valid 10-digit mobile number or email');
      return;
    }

    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setOtpCodeError('Please enter the 6-digit OTP');
      return;
    }
    setOtpBusy(true);
    try {
      const storedRef =
        searchParams.get('ref') ||
        searchParams.get('referral') ||
        searchParams.get('partner') ||
        localStorage.getItem('amj_referral_code') ||
        '';
      const res = await authApi.verifyBuyerOtp({
        identifier: buyerIdentifierCheck.normalized,
        otp: cleanOtp,
        intent: 'login',
        ...(storedRef.trim() ? { referralCode: storedRef.trim().toUpperCase() } : {}),
      });
      dispatch(setCredentials({ user: res.user }));
      toast.success(`Welcome back${res.user?.name ? `, ${res.user.name}` : ''}!`);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIdentifierError('');
    setPasswordError('');

    const cleanId = identifier.trim();
    if (loginMethod === 'email') {
      const emailCheck = validateEmailAddress(cleanId);
      if (!emailCheck.valid) {
        setIdentifierError(emailCheck.error || 'Please enter a valid email address');
        return;
      }
    } else {
      const digits = cleanId.replace(/[\s()-]/g, '');
      const normalized = digits.match(/^(?:\+?91)(\d{10})$/)?.[1] ?? digits;
      if (!/^\d{10}$/.test(normalized)) {
        setIdentifierError('Please enter a valid 10-digit phone number');
        return;
      }
    }

    if (!password) {
      setPasswordError('Please enter your password');
      return;
    }

    login({ identifier: loginMethod === 'email' ? cleanId.toLowerCase() : cleanId, password }, {
      onError: (err: any) => {
        setError(err.response?.data?.message || 'Login failed. Please try again.');
      }
    });
  };

  if (showForgotPassword) {
    return <ForgotPasswordForm onBack={() => setShowForgotPassword(false)} />;
  }

  const registerMode =
    authView === 'buyer_otp'
      ? 'buyer'
      : env.IS_DUKAANDAR
        ? 'reseller'
        : mode === 'partner'
          ? 'partner'
          : 'supplier';

  const switchTab = (nextView: 'buyer_otp' | 'password') => {
    setAuthView(nextView);
    setError('');
  };

  return (
    <div className="flex flex-col gap-5 w-full animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="mb-0.5">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 m-0">
          {authView === 'buyer_otp' ? 'Welcome Back' : 'Business Login'}
        </h2>
        <p className="text-[15px] text-slate-500 mt-1.5 m-0">
          {authView === 'buyer_otp'
            ? 'Sign in as a Buyer with Mobile Number or Email OTP.'
            : env.IS_DUKAANDAR
              ? 'Sign in to your Reseller account with Email or Phone & Password.'
              : 'Sign in as a Supplier or Partner with Email or Phone & Password.'}
        </p>
      </div>

      {/* Two-Tab Role Switcher (UI only — auth & redirect guards remain automatic by account role) */}
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Login type">
        <button
          type="button"
          role="tab"
          aria-selected={authView === 'buyer_otp'}
          onClick={() => switchTab('buyer_otp')}
          className={[
            'py-2 px-3 border text-center text-[13px] cursor-pointer rounded-[6px] transition-[border-color,color,background-color] duration-150',
            authView === 'buyer_otp'
              ? 'border-primary text-primary font-semibold bg-primary/5'
              : 'border-slate-200 text-slate-600 bg-white hover:border-primary',
          ].join(' ')}
        >
          Login as Buyer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={authView === 'password'}
          onClick={() => switchTab('password')}
          className={[
            'py-2 px-3 border text-center text-[13px] cursor-pointer rounded-[6px] transition-[border-color,color,background-color] duration-150',
            authView === 'password'
              ? 'border-primary text-primary font-semibold bg-primary/5'
              : 'border-slate-200 text-slate-600 bg-white hover:border-primary',
          ].join(' ')}
        >
          {env.IS_DUKAANDAR ? 'Login as Dukaandar' : 'Login as Supplier / Partner'}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-3.5 rounded-[8px] bg-red-50 text-red-600 text-[13.5px] font-medium border border-red-100 flex items-start gap-2 shadow-sm animate-in fade-in slide-in-from-top-2">
          <span className="mt-0.5">⚠️</span>
          <div>
            <span>{error}</span>
          </div>
        </div>
      )}

      {authView === 'buyer_otp' ? (
        <form onSubmit={otpSent ? handleVerifyBuyerOtp : handleSendBuyerOtp} noValidate className="flex flex-col gap-4">
          <div>
            <Input
              label="Phone Number or Email"
              type="text"
              placeholder="10-digit mobile number or registered email"
              value={otpIdentifier}
              onChange={(e) => {
                const next = e.target.value;
                setOtpIdentifier(next);
                setError('');
                // Validate immediately once user finishes 10+ digits or enters an email with '@'
                const trimmed = next.trim();
                if (!trimmed) {
                  setOtpTouched(false);
                } else if (/^\+?[\d\s()-]{10,}$/.test(trimmed)) {
                  setOtpTouched(true);
                }
              }}
              onBlur={() => {
                if (otpIdentifier.trim()) setOtpTouched(true);
              }}
              leftIcon={otpIdentifier.includes('@') || /[a-zA-Z]/.test(otpIdentifier) ? <Mail size={16} /> : <Phone size={16} />}
              error={otpFieldError}
              fullWidth
              required
              disabled={otpSent || otpBusy}
            />
            {!otpSent && buyerIdentifierCheck.valid && (
              <p className="text-[11.5px] font-semibold text-emerald-700 m-0 mt-1.5">
                {buyerIdentifierCheck.kind === 'phone'
                  ? `✓ Valid Mobile Number (+91 ${buyerIdentifierCheck.normalized}) — OTP will be sent via SMS`
                  : `✓ Valid Email (${buyerIdentifierCheck.normalized}) — OTP will be sent to your email`}
              </p>
            )}
          </div>

          {otpSent && (
            <div>
              <Input
                label="Enter 6-Digit OTP"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit OTP"
                value={otpCode}
                onChange={(e) => {
                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setOtpCodeError('');
                  setError('');
                }}
                leftIcon={<KeyRound size={16} />}
                error={otpCodeError}
                fullWidth
                required
                disabled={otpBusy}
              />
              <div className="flex justify-between items-center mt-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpCode('');
                    setOtpCodeError('');
                    setError('');
                  }}
                  className="text-slate-500 hover:text-slate-800 bg-transparent border-none cursor-pointer p-0"
                >
                  Change number/email
                </button>
                <button
                  type="button"
                  onClick={handleSendBuyerOtp}
                  disabled={otpBusy}
                  className="text-primary font-semibold hover:underline bg-transparent border-none cursor-pointer p-0 disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            </div>
          )}

          <div className="mt-1">
            <Button
              type="submit"
              fullWidth
              loading={otpBusy}
              disabled={!otpSent ? !buyerIdentifierCheck.valid : otpCode.replace(/\D/g, '').length !== 6}
            >
              {otpSent ? 'Verify OTP & Login' : 'Send OTP'}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          {loginMethod === 'email' ? (
            <Input
              label="Email"
              type="email"
              placeholder="Email address"
              value={identifier}
              onChange={e => { setIdentifier(e.target.value); setIdentifierError(''); setError(''); }}
              leftIcon={<Mail size={16} />}
              error={identifierError}
              fullWidth
              required
              disabled={loading}
              autoComplete="username"
            />
          ) : (
            <Input
              label="Phone Number"
              type="tel"
              placeholder="10-digit phone number"
              value={identifier}
              onChange={e => { setIdentifier(e.target.value); setIdentifierError(''); setError(''); }}
              leftIcon={<Phone size={16} />}
              error={identifierError}
              fullWidth
              required
              disabled={loading}
              autoComplete="username"
            />
          )}

          <div>
            <Input
              label="Password"
              type="password"
              placeholder="Your password"
              value={password}
              onChange={e => { setPassword(e.target.value); setPasswordError(''); setError(''); }}
              leftIcon={<Lock size={16} />}
              error={passwordError}
              fullWidth
              required
              disabled={loading}
            />
            <div className="flex justify-end mt-1">
              <button
                type="button"
                onClick={() => setShowForgotPassword(true)}
                className="text-xs text-primary font-medium hover:underline bg-transparent border-none cursor-pointer p-0"
              >
                Forgot Password?
              </button>
            </div>
          </div>

          <div className="mt-2">
            <Button type="submit" fullWidth loading={loading}>
              Login
            </Button>
          </div>
        </form>
      )}

      <div className="mt-2 pt-4 border-t border-slate-100 flex flex-col gap-2.5 text-center">
        <p className="text-[14px] text-slate-500 m-0">
          Don't have an account?{' '}
          <Link
            to={`${ROUTES.REGISTER}?mode=${registerMode}${searchParams.get('redirect') ? `&redirect=${encodeURIComponent(searchParams.get('redirect')!)}` : ''}`}
            className="text-primary font-semibold hover:underline"
          >
            Create an account
          </Link>
        </p>

        {authView === 'password' && (
          <p className="text-[13.5px] text-slate-500 m-0">
            {loginMethod === 'email' ? (
              <span>
                Prefer to use your phone?{' '}
                <button type="button" onClick={() => setLoginMethod('phone')} className="text-primary font-medium hover:underline bg-transparent border-none cursor-pointer p-0">
                  Login with Number
                </button>
              </span>
            ) : (
              <span>
                Prefer to use your email?{' '}
                <button type="button" onClick={() => setLoginMethod('email')} className="text-primary font-semibold hover:underline bg-transparent border-none cursor-pointer p-0 transition-colors">
                  Login with Email
                </button>
              </span>
            )}
          </p>
        )}
      </div>

    </div>
  );
};

export default Login;
