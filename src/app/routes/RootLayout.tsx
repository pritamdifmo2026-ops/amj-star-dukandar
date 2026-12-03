import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import ScrollManager from '@/shared/components/navigation/ScrollManager';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCredentials, logout } from '@/features/auth/store/auth.slice';
import authService from '@/features/auth/services/auth.service';
import { fetchWishlist } from '@/features/buyer/store/wishlist.slice';

import { FloatingChat } from '@/shared/components/chat/FloatingChat';
import env from '@/config/env';

const RootLayout: React.FC = () => {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const userRole = useAppSelector((state) => state.auth.user?.role);

  // Sync latest user data from backend on mount or when token changes
  useEffect(() => {
    const syncProfile = async () => {
      if (isAuthenticated) {
        try {
          const response = await authService.getMe();
          dispatch(setCredentials({ user: response.user }));
          dispatch(fetchWishlist()); // Fetch wishlist after successful profile sync
        } catch (err: any) {
          console.error('Failed to sync profile', err);
          if (err.response?.status === 401) {
            dispatch(logout());
          }
        }
      }
    };
    syncProfile();
  }, [isAuthenticated, dispatch]);

  return (
    <>
      <ScrollManager />
      <Outlet />
      {userRole !== 'admin' && !env.IS_DUKAANDAR && <FloatingChat />}
    </>
  );
};

export default RootLayout;
