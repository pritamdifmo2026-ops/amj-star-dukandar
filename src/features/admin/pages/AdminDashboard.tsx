import React, { useState, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logout } from '@/features/auth/store/auth.slice';
import { useSearchParams } from 'react-router-dom';
import Button from '@/shared/components/ui/Button';
import Modal from '@/shared/components/ui/Modal';
import MessageModal from '@/shared/components/ui/MessageModal';
import Sidebar, { type MenuItem } from '@/shared/components/layout/Sidebar';
import { ShieldCheck, Users, BarChart3, Package, Tags, Menu, Image as ImageIcon, MessageSquare, Settings, Wallet, TrendingUp, FileText, AlertTriangle, CreditCard, Video, LogOut, Megaphone, Briefcase, Store, HeartCrack, HandCoins, UserPlus, FileCheck2 } from 'lucide-react';
import logo from '@/assets/logoo.png';
import { useQuery } from '@tanstack/react-query';
import NotificationBell from '@/features/notifications/components/NotificationBell';
import PendingUpgradeAlert from '../components/PendingUpgradeAlert';

import DashboardOverview from '../components/DashboardOverview';
import SupplierVerification from '../components/SupplierVerification';
import AssignedSellersHub from '../components/AssignedSellersHub';
import UserManagement from '../components/UserManagement';
import ProductQueue from '../components/ProductQueue';
import CategoryManagement from '../components/CategoryManagement';
import ResellerVerification from '../components/ResellerVerification';
import BannerManagement from '../components/BannerManagement';
import EnquiryManagement from '../components/EnquiryManagement';
import AdminPlatformSettings from '../components/AdminPlatformSettings';
import AdminLatestUpdate from '../components/AdminLatestUpdate';
import AdminWithdrawals from '../components/AdminWithdrawals';
import AdminEarnings from '../components/AdminEarnings';
import AdminTdsReport from '../components/AdminTdsReport';
import AdminHelpRequests from '../components/AdminHelpRequests';
import AdminPerformance from '../components/AdminPerformance';
import AdminSalesOnboardSupplier from '../components/AdminSalesOnboardSupplier';
import AdminKycVerification from '../components/AdminKycVerification';
import AdminDisputes from '../components/AdminDisputes';
import BuyerQueries from '../components/BuyerQueries';
import ControlAuthority from '../components/ControlAuthority';
import RequirementManagement from '../components/RequirementManagement';
import AdminPages from '../components/AdminPages';
import AdminSupplierPlans from '../components/AdminSupplierPlans';
import AdminMeetingRequests from '../components/AdminMeetingRequests';
import AdminJobs from '../components/AdminJobs';
import UnmatchedDeals from '../components/UnmatchedDeals';
import AdminConcessions from '../components/AdminConcessions';
import AdminSalesRecommendConcession from '../components/AdminSalesRecommendConcession';
import AdminPartners from '../components/AdminPartners';

import { useAdminDashboard } from '../hooks/useAdminDashboard';
import adminService from '../services/admin.service';
import concessionApi from '../services/concession.api';
import partnerService from '@/features/partner/services/partner.service';
import { Navigate } from 'react-router-dom';

const tabLabel: Record<string, string> = {
  stats: '',
  'assigned-sellers': 'Assigned Sellers',
  suppliers: 'Supplier Verifications',
  'onboard-supplier': 'Onboard Supplier',
  'supplier-detail': 'Supplier Profile',
  'supplier-products': 'Supplier Products',
  resellers: 'Reseller Verifications',
  'reseller-detail': 'Reseller Profile',
  partners: 'Wholesale Service Partners',
  'kyc-verification': 'KYC & GST Verification',
  users: 'User Management',
  products: 'Product Queue',
  categories: 'Category Management',
  banners: 'Banner Management',
  enquiry: 'Customer Enquiries',
  'help-requests': 'Help Center Requests',
  earnings: 'AMJStar Earnings',
  performance: 'Supplier Performance',
  disputes: 'Disputes',
  'platform-settings': 'Platform Settings',
  withdrawals: 'Withdrawal Requests',
  pages: 'Manage Pages',
  jobs: 'Careers Management',
  'requirement-management': 'Requirement Management',
  'buyer-queries': 'Buyer Queries',
  'latest-update': 'Latest Update',
  'supplier-plans': 'Supplier Memberships',
  'meeting-requests': 'Meeting Requests',
  'unmatched-deals': 'Unmatured Deals',
  concessions: 'Concessions',
  'sales-recommend': 'Recommend Concession',
};

const AdminDashboard: React.FC = () => {
  const { user } = useAppSelector(state => state.auth);
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'stats';
  const setActiveTab = (tab: string) => setSearchParams({ tab });

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 1024);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  const mobileDropdownRef = React.useRef<HTMLDivElement>(null);

  const displayName = user?.name || 'Admin';
  const displayEmail = user?.email || 'admin@amjstar.com';

  const hasPermission = (perm: string) => {
    if (user?.role === 'superadmin') return true;
    return user?.permissions?.includes(perm) || false;
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const clickedOutsideMobile = !mobileDropdownRef.current || !mobileDropdownRef.current.contains(e.target as Node);
      if (clickedOutsideMobile) {
        setAdminMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const { data: newEnquiryCount = 0 } = useQuery<number>({
    queryKey: ['admin', 'enquiry', 'count'],
    queryFn: () => adminService.getEnquiryNewCount(),
    refetchInterval: 60_000,
  });

  const { data: newHelpRequestsCount = 0 } = useQuery<number>({
    queryKey: ['admin', 'helpRequests', 'count'],
    queryFn: () => adminService.getNewHelpRequestsCount(),
    refetchInterval: 60_000,
  });

  const { data: unmatchedCounts } = useQuery<{ total: number }>({
    queryKey: ['admin', 'unmatched-deals', 'counts'],
    queryFn: () => adminService.getUnmatchedDealsCounts(),
    refetchInterval: 60_000,
  });

  const { data: pendingConcessionsCount = 0 } = useQuery<number>({
    queryKey: ['admin', 'concessions', 'pending-count'],
    queryFn: async () => {
      try {
        const res = await concessionApi.list('pending');
        return res.length;
      } catch {
        return 0;
      }
    },
    enabled: user?.role === 'superadmin',
    refetchInterval: 60_000,
  });

  const { data: pendingPartnersCount = 0 } = useQuery<number>({
    queryKey: ['admin', 'partners', 'pending-count'],
    queryFn: async () => {
      try {
        const res = await partnerService.adminGetAllPartners({ status: 'pending', limit: 1 });
        return res.pendingCount ?? res.pagination?.total ?? res.partners?.length ?? 0;
      } catch {
        return 0;
      }
    },
    enabled: user?.role === 'superadmin' || hasPermission('user_management'),
    refetchInterval: 60_000,
  });

  const {
    stats, allSuppliers, allResellers, allUsers,
    pendingProducts, approvedProducts, loading,
    // ui state
    messageModal, setMessageModal,
    confirmVerify, setConfirmVerify,
    salesTeam, assignedSalesAdminId, setAssignedSalesAdminId,
    rejectPrompt, setRejectPrompt,
    rejectionReasonInput, setRejectionReasonInput,
    // handlers
    handleVerifySupplier, handleVerifyReseller,
    executeVerify, executeReject,
    handleVerifyProduct, handleToggleUserStatus
  } = useAdminDashboard(activeTab);

  const adminMenu: MenuItem[] = [
    { id: 'stats', label: 'Overview', icon: BarChart3 },
    { id: 'suppliers', label: 'Manage Suppliers', icon: Users },
    { id: 'onboard-supplier', label: 'Onboard Supplier', icon: UserPlus },
    { id: 'resellers', label: 'Manage Resellers', icon: Users },
    { id: 'partners', label: 'Manage Partners', icon: Users, badge: pendingPartnersCount || undefined },
    { id: 'kyc-verification', label: 'KYC / GST Verification', icon: FileCheck2 },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'products', label: 'Product Queue', icon: Package, badge: stats?.pendingProducts || undefined },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'banners', label: 'Banner Ads', icon: ImageIcon },
    { id: 'latest-update', label: 'Latest Update', icon: Megaphone },
    { id: 'buyer-queries', label: 'Buyer Queries', icon: MessageSquare },
    { id: 'enquiry', label: 'Enquiries', icon: MessageSquare, badge: newEnquiryCount || undefined },
    { id: 'help-requests', label: 'Help Requests', icon: MessageSquare, badge: newHelpRequestsCount || undefined },
    { id: 'requirement-management', label: 'Requirements', icon: FileText },
    { id: 'unmatched-deals', label: 'Unmatured Deals', icon: HeartCrack, badge: unmatchedCounts?.total || undefined },
    { id: 'earnings', label: 'AMJ Earnings', icon: TrendingUp },
    { id: 'tds-report', label: 'TDS Filing (194-O)', icon: FileText },
    { id: 'performance', label: 'Performance', icon: BarChart3 },
    { id: 'disputes', label: 'Disputes', icon: AlertTriangle },
    { id: 'withdrawals', label: 'Withdrawals', icon: Wallet },
    { id: 'pages', label: 'Manage Pages', icon: FileText },
    { id: 'jobs', label: 'Manage Careers', icon: Briefcase },
    { id: 'platform-settings', label: 'Platform Settings', icon: Settings },
    { id: 'supplier-plans', label: 'Supplier Memberships', icon: CreditCard },
    { id: 'concessions', label: 'Concessions', icon: HandCoins, badge: pendingConcessionsCount || undefined },
    { id: 'sales-recommend', label: 'Recommend Concession', icon: Megaphone },
    { id: 'meeting-requests', label: 'Meeting Requests', icon: Video },
  ];

  const isScopedAdmin = user?.role === 'admin' && Array.isArray(user?.assignedSuppliers) && user.assignedSuppliers.length > 0;

  const filteredMenu = adminMenu.filter(item => {
    // Role-specific concession items:
    // - SuperAdmin reviews and approves in "Concessions" queue
    // - Sub-Admins (sales reps) fill and submit proposals in "Recommend Concession"
    if (item.id === 'concessions') return user?.role === 'superadmin';
    if (item.id === 'sales-recommend') return user?.role !== 'superadmin';

    if (user?.role === 'superadmin') return true;
    if (item.id === 'stats') return true;
    if (item.id === 'suppliers') {
      // Scoped sub-admins manage their assigned sellers via the dedicated Assigned Sellers hub
      if (isScopedAdmin) return false;
      return hasPermission('supplier_verify');
    }
    if (item.id === 'onboard-supplier') return hasPermission('supplier_onboard');
    if (item.id === 'resellers') return hasPermission('reseller_verify');
    if (item.id === 'partners') return hasPermission('user_management');
    if (item.id === 'kyc-verification') return hasPermission('user_management');
    if (item.id === 'users') return hasPermission('user_management');
    if (item.id === 'products') return hasPermission('product_queue');
    if (item.id === 'categories') return hasPermission('category_management');
    if (item.id === 'banners') return hasPermission('banner_management');
    if (item.id === 'latest-update') return hasPermission('platform_settings');
    if (item.id === 'buyer-queries') return true;
    if (item.id === 'enquiry') return hasPermission('enquiry_management');
    if (item.id === 'help-requests') return hasPermission('enquiry_management');
    if (item.id === 'requirement-management') return hasPermission('requirement_management');
    if (item.id === 'unmatched-deals') return hasPermission('unmatched_deals') || hasPermission('requirement_management');
    if (item.id === 'earnings' || item.id === 'tds-report') return hasPermission('earnings');
    if (item.id === 'performance') return hasPermission('performance');
    if (item.id === 'disputes') return hasPermission('disputes');
    if (item.id === 'withdrawals') return hasPermission('withdrawals');
    if (item.id === 'pages') return hasPermission('pages_management');
    if (item.id === 'jobs') return hasPermission('pages_management'); // Using pages_management for jobs as well
    if (item.id === 'platform-settings') return hasPermission('platform_settings');
    if (item.id === 'supplier-plans') return hasPermission('supplier_verify') || hasPermission('supplier_plans');
    if (item.id === 'meeting-requests') return hasPermission('meeting_requests');
    return false;
  });

  if (isScopedAdmin) {
    const statsIndex = filteredMenu.findIndex(m => m.id === 'stats');
    const assignedItem: MenuItem = {
      id: 'assigned-sellers',
      label: 'Assigned Sellers',
      icon: Store,
      badge: user?.assignedSuppliers && user.assignedSuppliers.length > 1 ? user.assignedSuppliers.length : undefined,
    };
    if (statsIndex !== -1) {
      filteredMenu.splice(statsIndex + 1, 0, assignedItem);
    } else {
      filteredMenu.unshift(assignedItem);
    }
  }

  if (user?.role === 'superadmin') {
    filteredMenu.push({ id: 'control-authority', label: 'Control Authority', icon: ShieldCheck });
  }

  // Redirect if mustChangePassword is true
  if (user?.mustChangePassword) {
    return <Navigate to="/admin/change-password" replace />;
  }

  useEffect(() => {
    const handleResize = () => setIsSidebarOpen(window.innerWidth > 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (activeTab === 'reseller-detail' && !searchParams.get('id')) setSearchParams({ tab: 'resellers' });
    else if (isScopedAdmin && (activeTab === 'suppliers' || activeTab === 'supplier-detail' || activeTab === 'supplier-products')) {
      setSearchParams({ tab: 'assigned-sellers' });
    } else if ((activeTab === 'supplier-detail' || activeTab === 'supplier-products') && !searchParams.get('id')) {
      setSearchParams({ tab: 'suppliers' });
    }
  }, [isScopedAdmin, activeTab]);

  // useAdminDashboard hook was moved up

  const handleSignOut = () => { dispatch(logout()); window.location.href = '/'; };

  return (
    <div className="flex min-h-screen bg-[#f8fafc] overflow-x-hidden w-full relative max-lg:flex-col">
      <header
        className="hidden max-lg:flex fixed top-0 left-0 right-0 z-30 bg-white px-4 h-14 border-b border-[#eef2f6] items-center justify-between w-full shrink-0"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)'
        }}
      >
        <button
          className="w-9 h-9 flex items-center justify-center rounded-[8px] bg-[#f1f5f9] text-[#475569] border-none cursor-pointer"
          onClick={() => setIsSidebarOpen(true)}
        >
          <Menu size={20} />
        </button>

        {/* Branding Logo & Title */}
        <div
          onClick={() => { setActiveTab('overview'); setSearchParams({ tab: 'overview' }); }}
          className="flex items-center gap-1.5 cursor-pointer select-none active:opacity-75 transition-opacity"
          role="button"
          tabIndex={0}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { setActiveTab('overview'); setSearchParams({ tab: 'overview' }); } }}
          title="AMJ Admin Overview"
        >
          <img src={logo} alt="AMJ Logo" className="h-7 w-7 rounded-full object-contain" />
          <span className="font-extrabold text-[#0f172a] text-xs sm:text-sm tracking-tight">AMJ Admin</span>
        </div>

        <div className="flex items-center gap-3">
          <NotificationBell />
          {/* Mobile Admin Avatar Dropdown */}
          <div className="relative flex items-center" ref={mobileDropdownRef}>
            <button
              onClick={() => setAdminMenuOpen(prev => !prev)}
              className="w-8 h-8 rounded-full bg-[#0284c7]/10 text-[#0284c7] border border-[#0284c7]/20 flex items-center justify-center font-bold text-xs cursor-pointer focus:outline-none transition-all hover:bg-[#0284c7]/20 hover:scale-105 active:scale-95"
            >
              {displayName[0]?.toUpperCase() || 'A'}
            </button>

            {adminMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-[#e2e8f0] rounded-[8px] shadow-[0_10px_25px_rgba(0,0,0,0.08)] py-1.5 z-50 animate-fade-in">
                <div className="px-4 py-2 border-b border-[#f1f5f9]">
                  <p className="font-bold text-[#0f172a] text-xs truncate m-0">{displayName}</p>
                  <p className="text-[10px] text-[#64748b] truncate m-0 mt-0.5">{displayEmail}</p>
                </div>
                <button
                  onClick={() => { setShowLogoutModal(true); setAdminMenuOpen(false); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-left border-none bg-transparent hover:bg-[#fef2f2] hover:text-[#dc2626] text-xs text-[#475569] font-medium cursor-pointer transition-colors"
                >
                  <LogOut size={14} className="text-[#64748b]" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {isSidebarOpen && window.innerWidth <= 1024 && (
        <div
          className="fixed inset-0 bg-transparent z-40 max-lg:block hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <Sidebar
        title="AMJ Admin"
        logoSrc={logo}
        logoHref="/admin/dashboard"
        onLogoClick={() => { setActiveTab('overview'); setSearchParams({ tab: 'overview' }); }}
        menu={filteredMenu}
        activeTab={activeTab}
        onTabChange={id => { setActiveTab(id); if (window.innerWidth <= 1024) setIsSidebarOpen(false); }}
        onLogout={() => setShowLogoutModal(true)}
        isSidebarOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(prev => !prev)}
        brandColor="#0284c7"
        user={user || undefined}
        theme="admin"
        hideFooterOnMobile
      />

      <main className={`flex-1 min-w-0 p-4 sm:p-6 lg:p-8 transition-all duration-[400ms] ease-[cubic-bezier(0.4,0,0.2,1)] max-lg:ml-0 max-lg:pt-[calc(72px+env(safe-area-inset-top,0px))] max-lg:px-4 max-lg:pb-4 ${isSidebarOpen ? 'ml-[280px]' : 'ml-24'}`}>
        <header className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-[#0f172a] m-0">{tabLabel[activeTab] || ''}</h2>
          <div className="hidden lg:flex items-center gap-3">
            <NotificationBell />
          </div>
        </header>

        {/* Admin login alert: suppliers awaiting physical verification for an upgrade */}
        <PendingUpgradeAlert onReview={id => setSearchParams({ tab: 'supplier-detail', id })} />

        {loading ? (
          <div className="py-16 text-center text-sm text-[#64748b]">Loading...</div>
        ) : (
          <div className="w-full min-w-0">
            {activeTab === 'stats' && stats && <DashboardOverview stats={stats} />}
            {activeTab === 'assigned-sellers' && <AssignedSellersHub />}
            {['suppliers', 'supplier-detail', 'supplier-products'].includes(activeTab) && (
              <SupplierVerification suppliers={allSuppliers} onVerify={handleVerifySupplier} onVerifyProduct={handleVerifyProduct} />
            )}
            {['resellers', 'reseller-detail'].includes(activeTab) && (
              <ResellerVerification resellers={allResellers} onVerify={handleVerifyReseller} />
            )}
            {activeTab === 'users' && (
              <UserManagement users={allUsers} onToggleStatus={handleToggleUserStatus} />
            )}
            {activeTab === 'products' && (
              <ProductQueue
                pendingProducts={pendingProducts}
                approvedProducts={approvedProducts}
                onVerify={handleVerifyProduct}
              />
            )}
            {activeTab === 'categories' && <CategoryManagement />}
            {activeTab === 'banners' && <BannerManagement />}
            
            {activeTab === 'earnings' && <AdminEarnings />}
            {activeTab === 'tds-report' && <AdminTdsReport />}
            {activeTab === 'performance' && <AdminPerformance />}
            {activeTab === 'disputes' && <AdminDisputes />}
            {activeTab === 'enquiry' && <EnquiryManagement />}
            {activeTab === 'buyer-queries' && <BuyerQueries />}
            {activeTab === 'latest-update' && <AdminLatestUpdate />}
            {activeTab === 'pages' && <AdminPages />}
            {activeTab === 'jobs' && <AdminJobs />}
            {activeTab === 'help-requests' && <AdminHelpRequests />}
            {activeTab === 'requirement-management' && <RequirementManagement />}
            {activeTab === 'unmatched-deals' && <UnmatchedDeals />}
            {activeTab === 'platform-settings' && <AdminPlatformSettings />}
            {activeTab === 'withdrawals' && <AdminWithdrawals />}
            {activeTab === 'partners' && <AdminPartners />}
            {activeTab === 'kyc-verification' && <AdminKycVerification />}
            {activeTab === 'supplier-plans' && (
              <AdminSupplierPlans onViewSupplier={id => setSearchParams({ tab: 'supplier-detail', id })} />
            )}
            {activeTab === 'concessions' && user?.role === 'superadmin' && <AdminConcessions />}
            {activeTab === 'sales-recommend' && <AdminSalesRecommendConcession />}
            {activeTab === 'onboard-supplier' && <AdminSalesOnboardSupplier />}
            {activeTab === 'meeting-requests' && <AdminMeetingRequests />}
            {activeTab === 'control-authority' && user?.role === 'superadmin' && <ControlAuthority />}
          </div>
        )}
      </main>

      {/* Confirm verify modal */}
      <Modal
        isOpen={confirmVerify.isOpen}
        onClose={() => setConfirmVerify({ isOpen: false, id: '', type: 'supplier' })}
        title={`Verify ${confirmVerify.type === 'supplier' ? 'Supplier' : 'Reseller'}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmVerify({ isOpen: false, id: '', type: 'supplier' })}>Cancel</Button>
            <Button onClick={executeVerify}>Confirm</Button>
          </>
        }
      >
        <div className="text-center py-5">
          <ShieldCheck size={48} color="#e65c00" className="mx-auto mb-4" />
          <p className="text-base font-semibold">
            Are you sure you want to verify this {confirmVerify.type} and onboard them?
          </p>
          {confirmVerify.type === 'reseller' && (
            <p className="text-sm text-[#64748b] mt-2">
              They will be notified and can start using their reseller dashboard.
            </p>
          )}
          <div className="mt-5 text-left">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Assign Sales Person (Optional)
            </label>
            <select
              value={assignedSalesAdminId}
              onChange={(e) => setAssignedSalesAdminId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[8px] border border-[#e2e8f0] text-sm text-slate-800 bg-white outline-none focus:border-primary"
            >
              <option value="">-- Select existing sales person / admin --</option>
              {salesTeam.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name || s.email || 'Admin'}
                  {s.adminRoleLabel ? ` (${s.adminRoleLabel})` : ''}
                  {s.phone ? ` · ${s.phone}` : ''}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#64748b] mt-1">
              Assigns their contact &amp; account manager details to this {confirmVerify.type}.
            </p>
          </div>
        </div>
      </Modal>

      {/* Reject modal */}
      <Modal
        isOpen={rejectPrompt.isOpen}
        onClose={() => setRejectPrompt({ isOpen: false, id: '', type: 'supplier' })}
        title="Reject Application"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectPrompt({ isOpen: false, id: '', type: 'supplier' })}>Cancel</Button>
            <Button variant="danger" onClick={executeReject}>Confirm Rejection</Button>
          </>
        }
      >
        <div className="py-2">
          <p className="font-medium mb-3">Please provide a reason for rejection:</p>
          <textarea
            className="w-full px-3 py-3 rounded-[8px] border border-[#e2e8f0] text-sm min-h-[100px] resize-y outline-none focus:border-primary"
            placeholder="e.g. Invalid GST document, Address mismatch..."
            value={rejectionReasonInput}
            onChange={e => setRejectionReasonInput(e.target.value)}
          />
        </div>
      </Modal>

      {/* Logout modal */}
      <Modal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title="Sign Out"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowLogoutModal(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleSignOut}>Sign Out</Button>
          </>
        }
      >
        Are you sure you want to sign out of the Admin Portal?
      </Modal>

      <MessageModal
        isOpen={messageModal.isOpen}
        onClose={() => setMessageModal({ ...messageModal, isOpen: false })}
        title={messageModal.title}
        message={messageModal.message}
        type={messageModal.type}
      />

    </div>
  );
};

export default AdminDashboard;
