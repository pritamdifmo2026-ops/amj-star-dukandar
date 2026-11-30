import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserRole } from '@/shared/constants/roles';
import type { KycDocValue } from '@/shared/components/ui/KycField';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  avatar?: string;
  address?: {
    fullAddress?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  permissions?: string[];
  mustChangePassword?: boolean;
  adminRoleLabel?: string;
  assignedSuppliers?: string[];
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
  partnerContact?: {
    partnerId?: string;
    partnerCode?: string;
    name?: string;
    businessName?: string;
    phone?: string;
    email?: string;
    city?: string;
    state?: string;
  };
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
}

const storedUser = localStorage.getItem('user');
let initialUser = null;
try {
  if (storedUser) initialUser = JSON.parse(storedUser);
} catch (e) {
  console.error('Failed to parse stored user', e);
}

const initialState: AuthState = {
  user: initialUser,
  isAuthenticated: !!initialUser,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: AuthUser }>) {
      state.user = action.payload.user;
      state.isAuthenticated = true;
      localStorage.setItem('user', JSON.stringify(action.payload.user));
      localStorage.setItem('has_logged_in_before', 'true');
    },
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
      localStorage.removeItem('user');
    },


  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
