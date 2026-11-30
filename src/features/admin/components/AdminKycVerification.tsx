import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileCheck2, RefreshCw, Search, Phone, Mail, Building2, Clock } from 'lucide-react';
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

const ROLE_BADGE_CLS: Record<string, string> = {
  buyer: 'bg-sky-50 text-sky-700 border-sky-200',
  partner: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  supplier: 'bg-amber-50 text-amber-800 border-amber-200',
  reseller: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const AdminKycVerification: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: items = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'kyc-queue', statusFilter, roleFilter],
    queryFn: () => adminService.getKycQueue({ status: statusFilter, role: roleFilter }),
  });

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [
        item.name,
        item.businessName,
        item.phone,
        item.email,
        item.pan?.number,
        item.gst?.number,
        item.role,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [items, search]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="bg-white rounded-[14px] border border-[#e2e8f0] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-[12px] bg-[#fff7ed] border border-[#fed7aa] text-[#e65c00] flex items-center justify-center shrink-0">
            <FileCheck2 size={21} />
          </span>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-extrabold text-[#0f172a] m-0">
                KYC &amp; GST Verification Queue
              </h2>
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {filteredItems.length} {filteredItems.length === 1 ? 'record' : 'records'}
              </span>
            </div>
            <p className="text-xs text-[#64748b] m-0 mt-1 leading-relaxed">
              Review GST &amp; PAN documents submitted by Buyers and post-onboarding updates from
              Partners, Suppliers, and Resellers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] border border-[#e2e8f0] bg-white text-xs font-bold text-[#334155] cursor-pointer hover:bg-[#f8fafc] transition-colors shadow-2xs"
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-[12px] border border-[#e2e8f0] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3.5 py-1.5 rounded-[8px] text-xs font-bold border cursor-pointer transition-all ${
                statusFilter === opt.id
                  ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-2xs'
                  : 'bg-[#f8fafc] text-[#475569] border-[#e2e8f0] hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, PAN, GSTIN…"
              className="w-full pl-8 pr-3 py-1.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] focus:bg-white text-xs text-[#0f172a] outline-none focus:border-[#0f172a] transition-colors"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-[8px] border border-[#e2e8f0] bg-white text-xs font-bold text-[#334155] outline-none cursor-pointer"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Queue Content */}
      {isLoading ? (
        <div className="bg-white rounded-[14px] border border-[#e2e8f0] p-12 text-center text-sm text-[#64748b]">
          Loading KYC verification queue…
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-[14px] border border-[#e2e8f0] p-12 text-center">
          <FileCheck2 size={28} className="mx-auto text-[#cbd5e1] mb-2" />
          <p className="text-sm font-bold text-[#334155] m-0">No documents to review</p>
          <p className="text-xs text-[#64748b] m-0 mt-1">
            No {statusFilter.toLowerCase()} KYC or GST records match your current filters.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-[14px] border border-[#e2e8f0] overflow-hidden shadow-xs">
          {/* Desktop Column Header */}
          <div className="hidden xl:grid xl:grid-cols-12 gap-4 px-5 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-extrabold uppercase tracking-wider text-[#64748b]">
            <div className="col-span-4">Account &amp; Contact</div>
            <div className="col-span-4">PAN Document</div>
            <div className="col-span-4">GST Document</div>
          </div>

          <div className="divide-y divide-[#f1f5f9]">
            {filteredItems.map((item) => {
              const initial = (item.name || item.role || 'U')[0]?.toUpperCase();
              const roleBadge = ROLE_BADGE_CLS[item.role] || 'bg-slate-100 text-slate-700 border-slate-200';
              const hasPan = Boolean(item.pan && (item.pan.number || item.pan.documentUrl));
              const hasGst = Boolean(item.gst && (item.gst.number || item.gst.documentUrl));

              return (
                <div
                  key={`${item.entityType}-${item.entityId}`}
                  className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-4 items-start hover:bg-[#f8fafc]/60 transition-colors"
                >
                  {/* Account Info */}
                  <div className="xl:col-span-4 flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-slate-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {initial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${roleBadge}`}
                        >
                          {item.role}
                        </span>
                        <h3 className="text-sm font-extrabold text-[#0f172a] m-0 truncate">
                          {item.name}
                        </h3>
                      </div>

                      {item.businessName && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] mt-1">
                          <Building2 size={12} className="text-[#94a3b8] shrink-0" />
                          <span className="truncate">{item.businessName}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748b] mt-1.5">
                        {item.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone size={11} className="text-[#94a3b8]" />
                            {item.phone}
                          </span>
                        )}
                        {item.email && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                            <Mail size={11} className="text-[#94a3b8] shrink-0" />
                            <span className="truncate">{item.email}</span>
                          </span>
                        )}
                      </div>

                      {item.updatedAt && (
                        <div className="inline-flex items-center gap-1 text-[10px] text-[#94a3b8] mt-1.5">
                          <Clock size={10} />
                          Updated {new Date(item.updatedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PAN Slot */}
                  <div className="xl:col-span-4">
                    <div className="xl:hidden text-[10px] font-extrabold uppercase tracking-wider text-[#64748b] mb-1">
                      PAN Document
                    </div>
                    {hasPan && item.pan ? (
                      <div className="p-3 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0]">
                        <KycDocReview
                          entityType={item.entityType}
                          entityId={item.entityId}
                          docType="pan"
                          kycDoc={item.pan}
                          onReviewed={() => refetch()}
                        />
                      </div>
                    ) : (
                      <div className="p-3 rounded-[10px] border border-dashed border-[#e2e8f0] text-[11px] text-[#94a3b8] italic">
                        {item.role === 'buyer' ? 'Not required for Buyers' : 'No PAN submitted'}
                      </div>
                    )}
                  </div>

                  {/* GST Slot */}
                  <div className="xl:col-span-4">
                    <div className="xl:hidden text-[10px] font-extrabold uppercase tracking-wider text-[#64748b] mb-1">
                      GST Document
                    </div>
                    {hasGst && item.gst ? (
                      <div className="p-3 rounded-[10px] bg-[#f8fafc] border border-[#e2e8f0]">
                        <KycDocReview
                          entityType={item.entityType}
                          entityId={item.entityId}
                          docType="gst"
                          kycDoc={item.gst}
                          onReviewed={() => refetch()}
                        />
                      </div>
                    ) : (
                      <div className="p-3 rounded-[10px] border border-dashed border-[#e2e8f0] text-[11px] text-[#94a3b8] italic">
                        No GST submitted
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminKycVerification;
