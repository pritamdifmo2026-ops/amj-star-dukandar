import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, Download, Search, Building2, Store, ShieldCheck, AlertCircle } from 'lucide-react';
import adminService from '../services/admin.service';

const fmt = (n: number) => `₹${(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const LEG_LABELS: Record<string, string> = {
  STANDARD: 'Buyer → Seller',
  RESELLER_LEG1: 'Reseller → Supplier (Leg 1)',
  RESELLER_LEG2: 'Buyer → Reseller (Leg 2)',
};

const AdminTdsReport: React.FC = () => {
  const [partyType, setPartyType] = useState<'ALL' | 'SUPPLIER' | 'RESELLER'>('ALL');
  const [financialYear, setFinancialYear] = useState('ALL');
  const [quarter, setQuarter] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'party' | 'entries'>('party');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'tdsReport', partyType, financialYear, quarter, status, search],
    queryFn: () => adminService.getTds194OReport({ partyType, financialYear, quarter, status, search }),
  });

  const summary = data?.summary || {
    totalGrossAmount: 0,
    totalTdsDeducted: 0,
    totalTdsFrozen: 0,
    supplierCount: 0,
    resellerCount: 0,
    totalEntries: 0,
  };
  const partySummary: any[] = data?.partySummary || [];
  const entries: any[] = data?.entries || [];

  const exportCsv = () => {
    const isParty = viewMode === 'party';
    const headers = isParty
      ? ['Party Type', 'Party Name', 'PAN Number', 'PAN Verified', 'Orders', 'Gross Sales (INR)', 'TDS Deducted (INR)', 'TDS Frozen (INR)', 'TDS Reversed (INR)']
      : ['Order Number', 'Transaction Leg', 'Party Type', 'Party Name', 'PAN Number', 'FY', 'Quarter', 'Gross Amount (INR)', 'TDS Rate %', 'TDS Amount (INR)', 'Status', 'Date'];

    const rows = isParty
      ? partySummary.map((p) => [
          p.partyType,
          `"${(p.partyName || '').replace(/"/g, '""')}"`,
          p.panNumber || 'MISSING',
          p.panVerified ? 'YES' : 'NO',
          p.orderCount,
          p.totalGrossAmount,
          p.totalTdsDeducted,
          p.totalTdsFrozen,
          p.totalTdsReversed,
        ])
      : entries.map((e) => [
          e.orderNumber,
          LEG_LABELS[e.orderLeg] || e.orderLeg,
          e.partyType,
          `"${(e.partyName || '').replace(/"/g, '""')}"`,
          e.panNumber || 'MISSING',
          e.financialYear,
          e.quarter,
          e.grossOrderAmount,
          e.tdsRatePercent,
          e.tdsAmount,
          e.status,
          new Date(e.createdAt).toISOString().slice(0, 10),
        ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `amjstar-194o-tds-${viewMode}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0f172a] m-0">Section 393(1) / 194-O TDS Filing Report</h2>
          <p className="text-xs text-[#64748b] m-0 mt-1">
            Individual per-Supplier &amp; per-Reseller TDS deductions (0.1% PAN-verified / 5% unverified) across Buyer→Seller, Leg 1, and Leg 2 orders.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0f172a] text-white text-xs font-bold rounded-[8px] border-none cursor-pointer hover:opacity-90"
        >
          <Download size={14} /> Export CSV for Filing
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
        {[
          { label: 'Total Gross Sales', val: fmt(summary.totalGrossAmount), cls: 'text-[#0f172a]' },
          { label: 'TDS Deducted (Ready to File)', val: fmt(summary.totalTdsDeducted), cls: 'text-[#059669]' },
          { label: 'TDS Frozen (In-Flight Orders)', val: fmt(summary.totalTdsFrozen), cls: 'text-[#d97706]' },
          { label: 'Parties Covered', val: `${summary.supplierCount} Suppliers · ${summary.resellerCount} Resellers`, cls: 'text-[#2563eb]' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#eef2f6] rounded-[10px] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
            <p className="text-[11px] font-bold uppercase text-[#94a3b8] m-0 mb-1">{card.label}</p>
            <p className={`text-lg font-extrabold m-0 ${card.cls}`}>{card.val}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#eef2f6] rounded-[10px] p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            placeholder="Search by business name, PAN, or order #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-[#e2e8f0] rounded-[8px] text-xs outline-none focus:border-primary"
          />
        </div>
        <select value={partyType} onChange={(e) => setPartyType(e.target.value as any)} className="px-3 py-2 border border-[#e2e8f0] rounded-[8px] text-xs bg-white">
          <option value="ALL">All Parties</option>
          <option value="SUPPLIER">Suppliers Only</option>
          <option value="RESELLER">Resellers Only</option>
        </select>
        <select value={quarter} onChange={(e) => setQuarter(e.target.value)} className="px-3 py-2 border border-[#e2e8f0] rounded-[8px] text-xs bg-white">
          <option value="ALL">All Quarters</option>
          <option value="Q1">Q1 (Apr–Jun)</option>
          <option value="Q2">Q2 (Jul–Sep)</option>
          <option value="Q3">Q3 (Oct–Dec)</option>
          <option value="Q4">Q4 (Jan–Mar)</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 border border-[#e2e8f0] rounded-[8px] text-xs bg-white">
          <option value="ALL">All Statuses</option>
          <option value="DEDUCTED">Deducted (Completed)</option>
          <option value="FROZEN">Frozen (In Progress)</option>
          <option value="REVERSED">Reversed (Cancelled)</option>
        </select>
        <input
          type="text"
          placeholder="FY e.g. 2026-27"
          value={financialYear === 'ALL' ? '' : financialYear}
          onChange={(e) => setFinancialYear(e.target.value.trim() || 'ALL')}
          className="w-28 px-3 py-2 border border-[#e2e8f0] rounded-[8px] text-xs outline-none"
        />
      </div>

      {/* View Switch */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setViewMode('party')}
          className={`px-4 py-2 rounded-[8px] text-xs font-bold border-none cursor-pointer ${viewMode === 'party' ? 'bg-primary text-white' : 'bg-white border border-[#e2e8f0] text-[#475569]'}`}
        >
          Individual Party Filing View ({partySummary.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode('entries')}
          className={`px-4 py-2 rounded-[8px] text-xs font-bold border-none cursor-pointer ${viewMode === 'entries' ? 'bg-primary text-white' : 'bg-white border border-[#e2e8f0] text-[#475569]'}`}
        >
          Order-by-Order Ledger ({entries.length})
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#eef2f6] rounded-[10px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-10 text-center text-sm text-[#64748b]">Loading TDS filing report...</div>
          ) : viewMode === 'party' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f8fafc] text-[#64748b] uppercase font-extrabold border-b border-[#eef2f6]">
                <tr>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">PAN</th>
                  <th className="px-4 py-3 text-center">Orders</th>
                  <th className="px-4 py-3 text-right">Gross Sales</th>
                  <th className="px-4 py-3 text-right">TDS Deducted</th>
                  <th className="px-4 py-3 text-right">TDS Frozen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {partySummary.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[#94a3b8]">No TDS records match these filters.</td></tr>
                ) : (
                  partySummary.map((p) => (
                    <tr key={`${p.partyType}-${p.userId}`} className="hover:bg-[#fafbfc]">
                      <td className="px-4 py-3 font-bold text-[#0f172a]">{p.partyName}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${p.partyType === 'SUPPLIER' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'}`}>
                          {p.partyType === 'SUPPLIER' ? <Building2 size={10} /> : <Store size={10} />}
                          {p.partyType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {p.panNumber || <span className="text-red-500">Missing</span>}
                        {p.panVerified ? (
                          <ShieldCheck size={12} className="inline ml-1 text-emerald-600" />
                        ) : (
                          <AlertCircle size={12} className="inline ml-1 text-amber-500" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">{p.orderCount}</td>
                      <td className="px-4 py-3 text-right font-semibold">{fmt(p.totalGrossAmount)}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#059669]">{fmt(p.totalTdsDeducted)}</td>
                      <td className="px-4 py-3 text-right font-bold text-[#d97706]">{fmt(p.totalTdsFrozen)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f8fafc] text-[#64748b] uppercase font-extrabold border-b border-[#eef2f6]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Flow</th>
                  <th className="px-4 py-3">Party</th>
                  <th className="px-4 py-3">PAN</th>
                  <th className="px-4 py-3">FY / Qtr</th>
                  <th className="px-4 py-3 text-right">Gross</th>
                  <th className="px-4 py-3 text-right">TDS</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {entries.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-[#94a3b8]">No TDS ledger entries found.</td></tr>
                ) : (
                  entries.map((e) => (
                    <tr key={e._id} className="hover:bg-[#fafbfc]">
                      <td className="px-4 py-3 font-bold text-[#0f172a]">{e.orderNumber}</td>
                      <td className="px-4 py-3 text-[#475569]">{LEG_LABELS[e.orderLeg] || e.orderLeg}</td>
                      <td className="px-4 py-3 font-semibold">{e.partyName} ({e.partyType})</td>
                      <td className="px-4 py-3 font-mono">{e.panNumber || 'Missing'}</td>
                      <td className="px-4 py-3">{e.financialYear} · {e.quarter}</td>
                      <td className="px-4 py-3 text-right">{fmt(e.grossOrderAmount)}</td>
                      <td className="px-4 py-3 text-right font-bold">{fmt(e.tdsAmount)} ({e.tdsRatePercent}%)</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${e.status === 'DEDUCTED' ? 'bg-emerald-50 text-emerald-700' : e.status === 'FROZEN' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-600'}`}>
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[#64748b]">
        <FileSpreadsheet size={13} />
        <span>Tip: Filter by Quarter (Q1–Q4) and Status = Deducted, then click Export CSV for Form 26Q / 194-O filing.</span>
      </div>
    </div>
  );
};

export default AdminTdsReport;
