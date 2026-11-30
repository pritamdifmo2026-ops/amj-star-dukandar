import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileCheck2, RefreshCw } from 'lucide-react';
import adminService from '../services/admin.service';
import KycDocReview from './KycDocReview';

const ROLE_OPTIONS = [
  { id: 'ALL', label: 'All Roles' },
  { id: 'buyer', label: 'Buyers (GST)' },
  { id: 'partner', label: 'Partners (Post-Onboarding)' },
  { id: 'supplier', label: 'Suppliers (Post-Onboarding)' },
  { id: 'reseller', label: 'Resellers (Post-Onboarding)' },
];

const STATUS_OPTIONS = [
  { id: 'PENDING', label: 'Pending Review' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'VERIFIED', label: 'Verified' },
  { id: 'ALL', label: 'All' },
];

export const AdminKycVerification: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const { data: items = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'kyc-queue', statusFilter, roleFilter],
    queryFn: () => adminService.getKycQueue({ status: statusFilter, role: roleFilter }),
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-white rounded-[12px] border border-[#eef2f6] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-[10px] bg-[#fff7ed] border border-[#fed7aa] text-[#e65c00] flex items-center justify-center shrink-0">
            <FileCheck2 size={20} />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0f172a] m-0">
              KYC &amp; GST Verification Queue
            </h2>
            <p className="text-xs text-[#64748b] m-0 mt-1">
              Review GST &amp; PAN documents submitted by Buyers and post-onboarding updates from
              Partners, Suppliers, and Resellers. (Onboarding applications are reviewed in their own
              approval queues.)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#e2e8f0] bg-white text-xs font-bold text-[#334155] cursor-pointer hover:bg-[#f8fafc]"
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border cursor-pointer transition-colors ${
                statusFilter === opt.id
                  ? 'bg-[#0f172a] text-white border-[#0f172a]'
                  : 'bg-white text-[#475569] border-[#e2e8f0] hover:bg-[#f8fafc]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-1.5 rounded-[8px] border border-[#e2e8f0] bg-white text-xs font-bold text-[#334155] outline-none"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Queue List */}
      {isLoading ? (
        <div className="bg-white rounded-[12px] border border-[#eef2f6] p-10 text-center text-sm text-[#64748b]">
          Loading KYC verification queue…
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-[12px] border border-[#eef2f6] p-10 text-center text-sm text-[#64748b]">
          No {statusFilter.toLowerCase()} KYC / GST documents found for this filter.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <div
              key={`${item.entityType}-${item.entityId}`}
              className="bg-white rounded-[12px] border border-[#eef2f6] p-5 shadow-xs flex flex-col lg:flex-row lg:items-start justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {item.role}
                  </span>
                  <h3 className="text-sm font-extrabold text-[#0f172a] m-0">{item.name}</h3>
                  {item.businessName && (
                    <span className="text-xs text-[#64748b]">· {item.businessName}</span>
                  )}
                </div>
                <p className="text-xs text-[#64748b] m-0 mt-1">
                  {[item.phone, item.email].filter(Boolean).join(' · ') || 'No contact info'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 lg:items-start">
                {item.pan && (item.pan.number || item.pan.documentUrl) && (
                  <div className="p-3 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] min-w-[260px]">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748b] mb-1">
                      PAN Document
                    </div>
                    <KycDocReview
                      entityType={item.entityType}
                      entityId={item.entityId}
                      docType="pan"
                      kycDoc={item.pan}
                      onReviewed={() => refetch()}
                    />
                  </div>
                )}

                {item.gst && (item.gst.number || item.gst.documentUrl) && (
                  <div className="p-3 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0] min-w-[260px]">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748b] mb-1">
                      GST Document
                    </div>
                    <KycDocReview
                      entityType={item.entityType}
                      entityId={item.entityId}
                      docType="gst"
                      kycDoc={item.gst}
                      onReviewed={() => refetch()}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminKycVerification;
