import type { KycDocValue } from '@/shared/components/ui/KycField';

export type UserRole = 'buyer' | 'supplier' | 'reseller' | 'admin' | 'partner' | 'superadmin';

export interface SendOtpPayload {
  phone: string;
  email?: string;
  companyName?: string;
  mode?: string;
}

export interface VerifyOtpPayload {
  phone: string;
  otp: string;
  email?: string;
  companyName?: string;
}

export interface SelectRolePayload {
  role: UserRole;
  token: string;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email?: string;
  phone?: string;
  password?: string;
  role: 'buyer' | 'reseller' | 'supplier' | 'partner';
  emailOtp?: string;
  phoneOtp?: string;
  referralCode?: string;
  partnerCode?: string;
  /** Partner applications only — context the approving admin reads. */
  applicationNote?: string;
  city?: string;
  state?: string;
}

export type BuyerOtpIntent = 'login' | 'checkout';

export interface BuyerSendOtpResponse {
  message: string;
  type: 'email' | 'phone';
  exists: boolean;
}

export interface BuyerVerifyOtpPayload {
  identifier: string;
  otp: string;
  name?: string;
  referralCode?: string;
  partnerCode?: string;
  intent?: BuyerOtpIntent;
}

export interface PartnerContactInfo {
  partnerId: string;
  partnerCode: string;
  name: string;
  businessName?: string;
  phone?: string;
  email?: string;
  city?: string;
  state?: string;
}

export interface AuthResponse {
  token: string;
  isNewUser?: boolean;
  user: AuthUser;
}

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: UserRole;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  avatar?: string;
  gstin?: string;
  kyc?: {
    pan?: KycDocValue;
    gst?: KycDocValue;
  };
  buyerRating?: number;
  buyerRatingsCount?: number;
  referredBySupplier?: string;
  referredSupplierStoreUrl?: string;
  referredSupplierBusinessName?: string;
  referredSupplierReferralCode?: string;
  referralCodeUsed?: string;
  referredByPartner?: string;
  partnerCodeUsed?: string;
  partnerContact?: PartnerContactInfo;
  partnerProfile?: any;
}

