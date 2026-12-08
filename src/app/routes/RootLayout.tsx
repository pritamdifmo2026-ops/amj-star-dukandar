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
      if (env.IS_INVALID_SUBDOMAIN) return;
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

  if (env.IS_INVALID_SUBDOMAIN) {
    const currentHost = typeof window !== 'undefined' ? window.location.host : '';
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white border border-[#e2e8f0] rounded-2xl shadow-sm p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 font-extrabold text-xl flex items-center justify-center mx-auto mb-4">
            404
          </div>
          <h1 className="text-xl font-extrabold text-[#0f172a] m-0 mb-2">Site Not Available</h1>
          <p className="text-sm text-[#64748b] m-0 mb-6">
            The address <strong className="text-[#334155]">{currentHost}</strong> is not a valid AMJSTAR site.
            Check the spelling or visit one of our official sites below.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={env.MAIN_SITE_URL}
              className="px-4 py-2.5 rounded-lg bg-[#e65c00] text-white text-sm font-bold no-underline hover:opacity-95"
            >
              Go to Main Site
            </a>
            <a
              href={env.DUKAANDAR_URL}
              className="px-4 py-2.5 rounded-lg bg-[#f1f5f9] text-[#0f172a] border border-[#e2e8f0] text-sm font-bold no-underline hover:bg-[#e2e8f0]"
            >
              Go to Dukaandar
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ScrollManager />
      <Outlet />
      {userRole !== 'admin' && !env.IS_DUKAANDAR && <FloatingChat />}
    </>
  );
};

export default RootLayout;
