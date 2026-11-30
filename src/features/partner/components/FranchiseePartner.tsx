import React from 'react';
import { Building2, Lock, Sparkles } from 'lucide-react';
import { Card, SectionHeader, Badge, FieldLabel } from './partner.ui';

/**
 * M3-13: Franchisee Partner form — rendered normally in the background,
 * locked behind a "Coming Soon" overlay. UI-only, no submission endpoint.
 */
const FranchiseePartner: React.FC = () => {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Franchisee Partner"
        subtitle="Apply to operate an official AMJ Star regional Franchisee Partner center."
        icon={Building2}
        actions={<Badge tone="warning">Coming Soon</Badge>}
      />

      <div className="relative rounded-[14px] overflow-hidden">
        {/* Background form — visible, non-interactive */}
        <Card className="p-6 select-none pointer-events-none opacity-65">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Applicant Full Name</FieldLabel>
              <input
                type="text"
                disabled
                placeholder="e.g. Rajesh Kumar Sharma"
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
            <div>
              <FieldLabel>Business / Firm Name</FieldLabel>
              <input
                type="text"
                disabled
                placeholder="e.g. Sharma Wholesale Enterprises"
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
            <div>
              <FieldLabel>City &amp; District</FieldLabel>
              <input
                type="text"
                disabled
                placeholder="e.g. Jaipur, Rajasthan"
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
            <div>
              <FieldLabel>Phone Number</FieldLabel>
              <input
                type="text"
                disabled
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
            <div>
              <FieldLabel>Available Space (sq. ft.)</FieldLabel>
              <input
                type="text"
                disabled
                placeholder="e.g. 1,500 sq. ft."
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
            <div>
              <FieldLabel>Planned Investment Range</FieldLabel>
              <select
                disabled
                defaultValue=""
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              >
                <option value="">Select investment slab</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <FieldLabel>Additional Business Details</FieldLabel>
              <textarea
                rows={3}
                disabled
                placeholder="Describe your existing distribution network or warehouse facilities…"
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#64748b]"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled
              className="px-6 py-2.5 rounded-[8px] bg-[#0f172a] text-white text-xs font-extrabold uppercase tracking-wider border-none opacity-60"
            >
              Submit Franchise Application
            </button>
          </div>
        </Card>

        {/* Locked "Coming Soon" overlay */}
        <div
          aria-label="Franchisee Partner Coming Soon"
          className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white rounded-[16px] p-6 sm:p-7 shadow-xl border border-slate-200 text-center">
            <span className="mx-auto w-12 h-12 rounded-full bg-[#fff7ed] border border-[#fed7aa] text-[#e65c00] flex items-center justify-center">
              <Lock size={22} />
            </span>
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0f172a] text-white text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles size={12} />
              Coming Soon
            </div>
            <h3 className="text-lg font-extrabold text-[#0f172a] m-0 mt-3">
              Franchisee Partner Program
            </h3>
            <p className="text-xs text-[#64748b] m-0 mt-2 leading-relaxed">
              Regional Franchisee Partner onboarding is launching soon on AMJ Star. Applications are
              currently locked while we finalize city-wise rollouts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FranchiseePartner;
