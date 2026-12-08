import api from '@/api/client';
import type {
  AdminStats, AdminSupplier, AdminReseller,
  AdminProduct, AdminUser, Banner, Enquiry, SubAdmin, AssignedSellerDetail, AdminDispute
} from '../types/admin.types';

const adminService = {
  getStats: async (): Promise<AdminStats> => {
    const response = await api.get('/admin/stats');
    return response.data.stats;
  },

  getMyAssignedSellers: async (): Promise<AssignedSellerDetail[]> => {
    const response = await api.get('/admin/assigned-sellers/overview');
    return response.data.sellers;
  },

  getPendingSuppliers: async (): Promise<AdminSupplier[]> => {
    const response = await api.get('/admin/suppliers/pending');
    return response.data.suppliers;
  },

  getAllSuppliers: async (): Promise<AdminSupplier[]> => {
    const response = await api.get('/admin/suppliers/all');
    return response.data.suppliers;
  },

  verifySupplier: async (
    id: string,
    status: 'VERIFIED' | 'REJECTED',
    reason?: string,
    assignedSalesAdminId?: string
  ): Promise<AdminSupplier> => {
    const response = await api.patch(`/admin/suppliers/${id}/verify`, {
      status,
      reason,
      ...(assignedSalesAdminId ? { assignedSalesAdminId } : {}),
    });
    return response.data.supplier;
  },

  getSalesTeam: async (): Promise<Array<{ _id: string; name?: string; email?: string; phone?: string; role?: string; adminRoleLabel?: string }>> => {
    const response = await api.get('/admin/sales-team');
    return response.data.salesTeam || [];
  },

  completeSupplierUpgrade: async (id: string): Promise<AdminSupplier> => {
    const response = await api.patch(`/admin/suppliers/${id}/complete-upgrade`);
    return response.data.supplier;
  },

  getSupplierPlans: async () => {
    const response = await api.get('/admin/supplier-plans');
    return response.data.suppliers as Array<{
      _id: string;
      businessName: string;
      phone?: string;
      tier: string;
      subscription?: { status?: string; tier?: string; startDate?: string; expiryDate?: string };
      pendingUpgrade?: { status?: string; targetTier?: string };
    }>;
  },

  getPendingUpgrades: async () => {
    const response = await api.get('/admin/pending-upgrades');
    return response.data.suppliers as Array<{
      _id: string;
      businessName: string;
      phone?: string;
      pendingUpgrade?: { targetTier?: string; paidAt?: string };
    }>;
  },

  getSupplierBillingHistory: async (supplierId: string) => {
    const response = await api.get(`/admin/suppliers/${supplierId}/billing-history`);
    return response.data.records as Array<{
      _id: string;
      billingDate: string;
      amountCharged: number;
      totalLiveProducts: number;
      productsKept: number;
      productsBlocked: number;
      blockedProductIds?: { _id: string; name: string }[];
    }>;
  },

  getAllUsers: async (): Promise<AdminUser[]> => {
    const response = await api.get('/admin/users');
    return response.data.users;
  },

  toggleUserStatus: async (id: string, isActive: boolean): Promise<AdminUser> => {
    const response = await api.patch(`/admin/users/${id}/status`, { isActive });
    return response.data.user;
  },

  getPendingProducts: async (): Promise<AdminProduct[]> => {
    const response = await api.get('/admin/products/pending');
    return response.data.products;
  },
  
  getAllProducts: async (): Promise<AdminProduct[]> => {
    const response = await api.get('/admin/products/all');
    return response.data.products;
  },

  verifyProduct: async (id: string, status: 'APPROVED' | 'REJECTED', reason?: string): Promise<AdminProduct> => {
    const response = await api.patch(`/admin/products/${id}/verify`, { status, reason });
    return response.data.product;
  },

  updateProductResale: async (
    id: string,
    data: {
      allowResale?: boolean;
      resellerMoq?: number;
      resellerMaxPrice?: number;
      resellerPriceTiers?: { minQty: number; maxQty?: number; pricePerUnit: number }[];
      resellerPaymentOptions?: ('PREPAID' | 'COD' | 'ON_CREDIT')[];
    }
  ): Promise<AdminProduct> => {
    const response = await api.patch(`/admin/products/${id}/resale`, data);
    return response.data.product;
  },
  
  getPendingResellers: async (): Promise<AdminReseller[]> => {
    const response = await api.get('/admin/resellers/pending');
    return response.data.resellers;
  },

  getAllResellers: async (): Promise<AdminReseller[]> => {
    const response = await api.get('/admin/resellers/all');
    return response.data.resellers;
  },

  verifyReseller: async (
    id: string,
    status: 'APPROVED' | 'REJECTED',
    reason?: string,
    assignedSalesAdminId?: string
  ): Promise<AdminReseller> => {
    const response = await api.patch(`/admin/resellers/${id}/verify`, {
      status,
      reason,
      ...(assignedSalesAdminId ? { assignedSalesAdminId } : {}),
    });
    return response.data.reseller;
  },

  verifyKycDoc: async (params: {
    entityType: 'supplier' | 'partner' | 'reseller' | 'buyer' | 'user';
    id: string;
    docType: 'pan' | 'gst';
    status: 'VERIFIED' | 'REJECTED';
    rejectionReason?: string;
  }) => {
    const response = await api.patch(
      `/admin/kyc/${params.entityType}/${params.id}/${params.docType}`,
      {
        status: params.status,
        ...(params.rejectionReason ? { rejectionReason: params.rejectionReason } : {}),
      }
    );
    return response.data;
  },
  
  getSupplierProducts: async (id: string): Promise<AdminProduct[]> => {
    const response = await api.get(`/admin/suppliers/${id}/products`);
    return response.data.products;
  },

  getAllBanners: async (): Promise<Banner[]> => {
    const response = await api.get('/banners');
    return response.data.data;
  },

  getActiveBanners: async (): Promise<Banner[]> => {
    const response = await api.get('/banners/active');
    return response.data.data;
  },

  createBanner: async (data: Partial<Banner>): Promise<Banner> => {
    const response = await api.post('/banners', data);
    return response.data.data;
  },

  updateBanner: async (id: string, data: Partial<Banner>): Promise<Banner> => {
    const response = await api.put(`/banners/${id}`, data);
    return response.data.data;
  },

  deleteBanner: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/banners/${id}`);
    return response.data;
  },

  getEnquiries: async (): Promise<Enquiry[]> => {
    const response = await api.get('/enquiry');
    return response.data.enquiries;
  },

  getEnquiryNewCount: async (): Promise<number> => {
    const response = await api.get('/enquiry/count/new');
    return response.data.count;
  },

  markEnquiryRead: async (id: string): Promise<Enquiry> => {
    const response = await api.patch(`/enquiry/${id}/read`);
    return response.data.enquiry;
  },

  replyToEnquiry: async (id: string, subject: string, body: string): Promise<Enquiry> => {
    const response = await api.post(`/enquiry/${id}/reply`, { subject, body });
    return response.data.enquiry;
  },

  submitEnquiry: async (data: { name: string; phone: string; email: string; message: string; userRole?: string }) => {
    const response = await api.post('/enquiry', data);
    return response.data;
  },

  // ── Help Requests ──
  submitHelpRequest: async (data: { name: string; phone: string; email: string; subject: string; message: string; userRole: string }) => {
    const response = await api.post('/help-requests', data);
    return response.data;
  },

  getHelpRequests: async () => {
    const response = await api.get('/help-requests');
    return response.data.helpRequests as Array<{
      _id: string;
      name: string;
      phone: string;
      email: string;
      subject: string;
      message: string;
      status: 'new' | 'read' | 'resolved';
      userRole: 'buyer' | 'supplier' | 'reseller';
      adminNotes?: string;
      createdAt: string;
    }>;
  },

  getNewHelpRequestsCount: async (): Promise<number> => {
    const response = await api.get('/help-requests/count/new');
    return response.data.count;
  },

  updateHelpRequestStatus: async (id: string, status: string, adminNotes?: string) => {
    const response = await api.patch(`/help-requests/${id}/status`, { status, adminNotes });
    return response.data.helpRequest;
  },

  replyToHelpRequest: async (id: string, subject: string, body: string) => {
    const response = await api.post(`/help-requests/${id}/reply`, { subject, body });
    return response.data.helpRequest;
  },

  getEarnings: async () => {
    const response = await api.get('/admin/earnings');
    return response.data as {
      rows: any[];
      totals: {
        totalCommissionEarned: number;
        totalCollectedFromSuppliers?: number;
        grossBaseCommission?: number;
        gstLiabilityToGovt?: number;
        grossCommissionEarned?: number;
        totalFrozen: number;
        totalSupplierEarned: number;
        totalListingFeesEarned: number;
        totalAmjEarned: number;
        totalPartnerCommissionCleared?: number;
        totalPartnerCommissionPending?: number;
        netBaseCommission?: number;
        netCommissionEarned?: number;
        grossPlatformRevenue?: number;
        grossAmjRevenue?: number;
      };
    };
  },

  setCommissionRate: async (supplierId: string, commissionRate: number) => {
    const response = await api.patch(`/admin/suppliers/${supplierId}/commission-rate`, { commissionRate });
    return response.data.supplier;
  },

  setAdminContact: async (supplierId: string, contactNumber: string) => {
    const response = await api.patch(`/admin/suppliers/${supplierId}/admin-contact`, { contactNumber });
    return response.data.supplier;
  },

  getFrozenOrders: async (userId: string) => {
    const response = await api.get(`/admin/suppliers/${userId}/frozen-orders`);
    return response.data.orders as Array<{
      orderId: string;
      orderNumber: string;
      status: string;
      totalAmount: number;
      frozenAmount: number;
      buyerName: string;
      itemName: string;
      createdAt: string;
    }>;
  },

  unfreezeCommission: async (orderId: string, reason: string) => {
    const response = await api.post(`/admin/orders/${orderId}/unfreeze`, { reason });
    return response.data;
  },

  // ── Disputes ──
  getDisputes: async (status?: string): Promise<AdminDispute[]> => {
    const response = await api.get('/admin/disputes', { params: status ? { status } : {} });
    return response.data.disputes;
  },

  validateDispute: async (id: string) => {
    const response = await api.patch(`/admin/disputes/${id}/validate`);
    return response.data;
  },

  rejectDispute: async (id: string, reason: string) => {
    const response = await api.patch(`/admin/disputes/${id}/reject`, { reason });
    return response.data;
  },

  verifyRefundAndUnfreeze: async (id: string, reason?: string) => {
    const response = await api.patch(`/admin/disputes/${id}/verify-refund`, { reason });
    return response.data;
  },

  setAutoLiveProducts: async (supplierId: string, autoLiveProducts: boolean) => {
    const response = await api.patch(`/admin/suppliers/${supplierId}/auto-live`, { autoLiveProducts });
    return response.data.supplier;
  },

  getPlatformSettings: async () => {
    const response = await api.get('/admin/platform-settings');
    return response.data.settings;
  },

  updatePlatformSettings: async (data: {
    minimumWalletBalance?: number;
    minimumWithdrawalAmount?: number;
    autoCancelHours?: number;
    contactPhone?: string;
    announcementText?: string;
    defaultPartnerSellerCommissionPercent?: number;
    defaultPartnerBuyerCommissionPercent?: number;
    defaultResellerCommissionPercent?: number;
    resellerFreeActiveListings?: number;
    resellerExtraListingFee?: number;
    allowedResellerSupplierTiers?: ('VERIFIED' | 'GAMMA' | 'BETA')[];
    tds194OEnabled?: boolean;
    tds194ORatePercent?: number;
    tds194ONoPanRatePercent?: number;
    planPrices?: { VERIFIED?: number; GAMMA?: number; BETA?: number; PARTNER?: number; RESELLER?: number };
  }) => {
    const response = await api.put('/admin/platform-settings', data);
    return response.data.settings;
  },

  getTds194OReport: async (params: {
    partyType?: string;
    financialYear?: string;
    quarter?: string;
    status?: string;
    search?: string;
  } = {}) => {
    const response = await api.get('/admin/tds-report', { params });
    return response.data;
  },

  getWithdrawals: async (opts: { status?: string; date?: string; amount?: string; limit?: number; skip?: number } = {}) => {
    const params: Record<string, string | number> = {};
    if (opts.status) params.status = opts.status;
    if (opts.date) params.date = opts.date;
    if (opts.amount) params.amount = opts.amount;
    if (opts.limit != null) params.limit = opts.limit;
    if (opts.skip != null) params.skip = opts.skip;
    const response = await api.get('/admin/withdrawals', { params });
    return response.data as { withdrawals: any[]; total: number };
  },

  processWithdrawal: async (id: string, action: 'approve' | 'reject', adminNote?: string, transactionId?: string) => {
    const response = await api.patch(`/admin/withdrawals/${id}/process`, { action, adminNote, transactionId });
    return response.data.withdrawal;
  },

  uploadImage: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/upload/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return response.data.url;
  },

  // ─── Sub-Admin Management ────────────────────────────────────────────────
  getSubAdmins: async (): Promise<SubAdmin[]> => {
    const response = await api.get('/admin/sub-admins');
    return response.data.subAdmins;
  },

  inviteSubAdmin: async (data: {
    name?: string;
    email: string;
    adminRoleLabel: string;
    permissions: string[];
    assignedSuppliers?: string[];
    phone?: string;
  }): Promise<{ subAdmin: SubAdmin; tempPassword?: string; email?: string }> => {
    const response = await api.post('/admin/sub-admins', data);
    return response.data;
  },

  updateSubAdmin: async (id: string, data: {
    name?: string;
    adminRoleLabel?: string;
    permissions?: string[];
    isActive?: boolean;
    assignedSuppliers?: string[];
    phone?: string;
  }): Promise<SubAdmin> => {
    const response = await api.patch(`/admin/sub-admins/${id}`, data);
    return response.data.subAdmin;
  },

  deleteSubAdmin: async (id: string): Promise<void> => {
    await api.delete(`/admin/sub-admins/${id}`);
  },

  sendSupplierOnboardOtp: async (type: 'phone' | 'email', identifier: string) => {
    const res = await api.post('/admin/suppliers/onboard/send-otp', { type, identifier });
    return res.data as { success: boolean; message: string };
  },

  onboardSupplierBySales: async (payload: {
    name: string;
    businessName: string;
    phone: string;
    phoneOtp: string;
    email: string;
    emailOtp: string;
    panNumber: string;
    panDocumentUrl: string;
    gstin?: string;
    gstDocumentUrl?: string;
    city?: string;
    state?: string;
    tier?: string;
    salesPhone?: string;
    concession?: {
      type: string;
      proposal: Record<string, unknown>;
      reason: string;
    };
  }) => {
    const res = await api.post('/admin/suppliers/onboard', payload);
    return res.data as {
      success: boolean;
      message: string;
      supplier: AdminSupplier;
      concessionRequest?: { _id: string; status: string; type: string } | null;
    };
  },

  changeAdminPassword: async (newPassword: string): Promise<void> => {
    await api.post('/admin/change-password', { newPassword });
  },

  // ─── Dedicated Ticket System ──────────────────────────────────────────────
  submitTicket: async (data: {
    buyerName: string;
    buyerEmail?: string;
    phone: string;
    subject: string;
    issueType: string;
    message: string;
    priority?: string;
    attachmentUrl?: string;
  }) => {
    const response = await api.post('/tickets/create', data);
    return response.data.ticket;
  },

  getTickets: async (): Promise<any[]> => {
    const response = await api.get('/tickets');
    return response.data.tickets;
  },

  replyToTicket: async (id: string, message: string, sendEmail: boolean = false, subject?: string): Promise<any> => {
    const response = await api.post(`/tickets/${id}/reply`, { message, sendEmail, subject });
    return response.data; // returns { success, ticket, emailSent, emailError }
  },

  updateTicketStatus: async (id: string, status: string): Promise<any> => {
    const response = await api.patch(`/tickets/${id}/status`, { status });
    return response.data.ticket;
  },

  // ─── Unmatched Deals ───────────────────────────────────────────────────────
  getUnmatchedDeals: async (params?: {
    dealType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    deals: any[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> => {
    const response = await api.get('/admin/unmatched-deals', { params });
    return response.data;
  },

  getUnmatchedDealsCounts: async (): Promise<{
    supplier_no_response: number;
    buyer_no_response: number;
    supplier_cancelled: number;
    buyer_cancelled: number;
    total: number;
  }> => {
    const response = await api.get('/admin/unmatched-deals/counts');
    return response.data.counts;
  },

  closeUnmatchedDeal: async (id: string): Promise<any> => {
    const response = await api.patch(`/admin/unmatched-deals/${id}/close`);
    return response.data.deal;
  },

  addUnmatchedDealNote: async (id: string, note: string): Promise<any> => {
    const response = await api.patch(`/admin/unmatched-deals/${id}/note`, { note });
    return response.data.deal;
  },

  getKycQueue: async (params?: { status?: string; role?: string }) => {
    const response = await api.get('/admin/kyc/queue', { params });
    return response.data.items as Array<{
      entityType: 'buyer' | 'partner' | 'supplier' | 'reseller';
      entityId: string;
      role: 'buyer' | 'partner' | 'supplier' | 'reseller';
      name: string;
      businessName?: string;
      email?: string;
      phone?: string;
      pan?: import('@/shared/components/ui/KycField').KycDocValue;
      gst?: import('@/shared/components/ui/KycField').KycDocValue;
      updatedAt: string;
    }>;
  },
};

export default adminService;
