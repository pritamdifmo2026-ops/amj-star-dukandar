import { Navigate, type RouteObject } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import env from '@/config/env';
import ProtectedRoute from '@/shared/components/ProtectedRoute';
import Profile from '@/features/buyer/pages/Profile';
import Onboarding from '@/features/supplier/pages/Onboarding';
import SupplierGuard from '@/features/supplier/components/SupplierGuard';
import SupplierInbox from '@/features/supplier/pages/SupplierInbox';
import AdminDashboard from '@/features/admin/pages/AdminDashboard';
import SupplierDashboard from '@/features/supplier/pages/SupplierDashboard';
import ResellerDashboard from '@/features/reseller/pages/ResellerDashboard';
import ResellerOnboarding from '@/features/reseller/pages/ResellerOnboarding';
import ResellerGuard from '@/features/reseller/components/ResellerGuard';
import ForceChangePassword from '@/features/admin/pages/ForceChangePassword';
import NotificationsPage from '@/features/notifications/pages/NotificationsPage';
import OrderDetailPage from '@/features/buyer/pages/OrderDetailPage';
import PartnerDashboard from '@/features/partner/pages/PartnerDashboard';
import PartnerGuard from '@/features/partner/components/PartnerGuard';

export const protectedRoutes: RouteObject[] = [
  {
    path: ROUTES.PARTNER_DASHBOARD,
    element: (
      <ProtectedRoute allowedRoles={['partner']}>
        <PartnerGuard>
          <PartnerDashboard />
        </PartnerGuard>
      </ProtectedRoute>
    ),
  },
  {
    path: '/profile',
    element: (
      <ProtectedRoute allowedRoles={['buyer']}>
        <Profile />
      </ProtectedRoute>
    ),
  },
  {
    path: '/orders/:id',
    element: (
      <ProtectedRoute allowedRoles={['buyer', 'supplier']}>
        <OrderDetailPage />
      </ProtectedRoute>
    ),
  },
  // Reseller moved to the Dukaandar site — see M7-01.
  ...(env.ENABLE_RESELLER ? [{
    path: ROUTES.RESELLER_DASHBOARD,
    element: (
      <ProtectedRoute allowedRoles={['reseller']}>
        <ResellerGuard>
          <ResellerDashboard />
        </ResellerGuard>
      </ProtectedRoute>
    ),
  }] : []),
  {
    path: '/supplier/onboarding',
    element: (
      <ProtectedRoute allowedRoles={['supplier']}>
        <Onboarding />
      </ProtectedRoute>
    ),
  },
  ...(env.ENABLE_RESELLER ? [{
    path: ROUTES.RESELLER_ONBOARDING,
    element: (
      <ProtectedRoute allowedRoles={['reseller']}>
        <ResellerOnboarding />
      </ProtectedRoute>
    ),
  }] : []),
  {
    path: ROUTES.SUPPLIER_DASHBOARD,
    element: (
      <ProtectedRoute allowedRoles={['supplier']}>
        <SupplierGuard>
          <SupplierDashboard />
        </SupplierGuard>
      </ProtectedRoute>
    ),
  },
  {
    path: ROUTES.SUPPLIER_INBOX,
    element: (
      <ProtectedRoute allowedRoles={['supplier']}>
        <SupplierGuard>
          <SupplierInbox />
        </SupplierGuard>
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/change-password',
    element: (
      <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
        <ForceChangePassword />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/dashboard',
    element: (
      <ProtectedRoute allowedRoles={['admin', 'superadmin']}>
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/notifications',
    element: (
      <ProtectedRoute>
        <NotificationsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin',
    element: <Navigate to="/admin/login" replace />,
  }
];
