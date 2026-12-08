import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronDown,
  ChevronRight,
  History,
  Info,
  MinusCircle,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import resellerService from '../services/reseller.service';
import Button from '@/shared/components/ui/Button';
import Modal from '@/shared/components/ui/Modal';

interface StockBatchItem {
  _id: string;
  leg1OrderId: string;
  leg1OrderNumber?: string;
  totalQty: number;
  remainingQty: number;
  unitCostTaxable: number;
  unitCostInclGst: number;
  receivedAt: string;
}

interface StockProductRow {
  productId: string;
  productName: string;
  sku?: string;
  image?: string;
  unit?: string;
  category?: string;
  fixedWholesaleCost: number;
  resellerMoq: number;
  sellingPrice: number | null;
  inHandQty: number;
  totalPurchasedQty: number;
  totalManualReducedQty?: number;
  avgUnitCostInclGst: number;
  inventoryValueInclGst: number;
  batches: StockBatchItem[];
}

interface StockAdjustmentRow {
  _id: string;
  batchId: string;
  leg1OrderNumber?: string;
  productId: string;
  productName: string;
  unit: string;
  type:
    | 'DELIVERY_IN'
    | 'LEG2_ALLOCATION'
    | 'RETURN_RESTOCK'
    | 'DISPUTE_RETURN_RESTOCK'
    | 'DISPUTE_REPLACEMENT_OUT'
    | 'DISPUTE_LEG1_REDUCTION'
    | 'MANUAL_REDUCE';
  qtyDelta: number;
  reason: string;
  note?: string;
  relatedOrderNumber?: string;
  createdAt: string;
}

interface DisputeSyncRow {
  id: string;
  orderId: string;
  orderNumber: string;
  orderLeg: string;
  productName: string;
  quantity: number;
  status: string;
  resolutionMethod?: string;
  exchangeStage?: string;
  inventoryEffect: string;
  updatedAt: string;
}

const REDUCTION_REASONS = [
  'Damaged / Unsellable',
  'Lost / Shrinkage',
  'Offline / Direct Sale',
  'Expired / Quality Defect',
  'Other',
];

const MOVEMENT_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  DELIVERY_IN: { label: 'Supplier Delivery (+)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LEG2_ALLOCATION: { label: 'Buyer Order FIFO (-)', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  RETURN_RESTOCK: { label: 'Buyer Return (+)', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  DISPUTE_RETURN_RESTOCK: { label: 'Dispute Return (+)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  DISPUTE_REPLACEMENT_OUT: { label: 'Replacement Out (-)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  DISPUTE_LEG1_REDUCTION: { label: 'Supplier Dispute (-)', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  MANUAL_REDUCE: { label: 'Manual Write-Off (-)', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const fmtCurrency = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const ResellerInventory: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'products' | 'ledger' | 'disputes'>('products');
  const [search, setSearch] = useState('');
  const [onlyInHand, setOnlyInHand] = useState(false);

  const [products, setProducts] = useState<StockProductRow[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustmentRow[]>([]);
  const [disputeSync, setDisputeSync] = useState<DisputeSyncRow[]>([]);
  const [totals, setTotals] = useState({
    totalUnits: 0,
    totalInventoryValue: 0,
    totalPurchasedUnits: 0,
    totalManualReducedUnits: 0,
  });

  const [expandedProductIds, setExpandedProductIds] = useState<Record<string, boolean>>({});

  // Reduce Stock Modal state
  const [reduceTarget, setReduceTarget] = useState<{
    product: StockProductRow;
    batch?: StockBatchItem;
  } | null>(null);
  const [reduceQty, setReduceQty] = useState<string>('1');
  const [reduceReasonChoice, setReduceReasonChoice] = useState<string>(REDUCTION_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [reduceNote, setReduceNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const loadInventory = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      const data = await resellerService.getStockSummary();
      setProducts(Array.isArray(data.products) ? data.products : []);
      setAdjustments(Array.isArray(data.adjustments) ? data.adjustments : []);
      setDisputeSync(Array.isArray(data.disputeSync) ? data.disputeSync : []);
      setTotals({
        totalUnits: Number(data.totalUnits || 0),
        totalInventoryValue: Number(data.totalInventoryValue || 0),
        totalPurchasedUnits: Number(data.totalPurchasedUnits || 0),
        totalManualReducedUnits: Number(data.totalManualReducedUnits || 0),
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (onlyInHand && p.inHandQty <= 0) return false;
      if (!q) return true;
      return (
        p.productName.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        p.batches.some((b) => (b.leg1OrderNumber || '').toLowerCase().includes(q))
      );
    });
  }, [products, search, onlyInHand]);

  const filteredAdjustments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return adjustments;
    return adjustments.filter(
      (a) =>
        a.productName.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q) ||
        (a.relatedOrderNumber || '').toLowerCase().includes(q) ||
        (a.leg1OrderNumber || '').toLowerCase().includes(q)
    );
  }, [adjustments, search]);

  const filteredDisputes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return disputeSync;
    return disputeSync.filter(
      (d) =>
        d.orderNumber.toLowerCase().includes(q) ||
        d.productName.toLowerCase().includes(q) ||
        d.inventoryEffect.toLowerCase().includes(q)
    );
  }, [disputeSync, search]);

  const activeSkuCount = useMemo(
    () => products.filter((p) => p.inHandQty > 0).length,
    [products]
  );

  const toggleExpand = (productId: string) => {
    setExpandedProductIds((prev) => ({ ...prev, [productId]: !prev[productId] }));
  };

  const openReduceModal = (product: StockProductRow, batch?: StockBatchItem) => {
    const available = batch ? batch.remainingQty : product.inHandQty;
    if (available <= 0) {
      toast.error('No remaining units available to reduce');
      return;
    }
    setReduceTarget(batch ? { product, batch } : { product });
    setReduceQty('1');
    setReduceReasonChoice(REDUCTION_REASONS[0]);
    setCustomReason('');
    setReduceNote('');
  };

  const handleConfirmReduce = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reduceTarget) return;

    const maxAvail = reduceTarget.batch
      ? reduceTarget.batch.remainingQty
      : reduceTarget.product.inHandQty;
    const qtyNum = Number(reduceQty);

    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      toast.error('Enter a positive whole number quantity to reduce');
      return;
    }
    if (qtyNum > maxAvail) {
      toast.error(`Cannot reduce ${qtyNum} — only ${maxAvail} unit(s) in hand`);
      return;
    }

    const finalReason =
      reduceReasonChoice === 'Other' ? customReason.trim() : reduceReasonChoice;
    if (!finalReason) {
      toast.error('Please enter a reason for reducing stock');
      return;
    }

    try {
      setSubmitting(true);
      await resellerService.reduceStock({
        productId: reduceTarget.product.productId,
        batchId: reduceTarget.batch?._id,
        quantity: qtyNum,
        reason: finalReason,
        note: reduceNote.trim() || undefined,
      });
      toast.success(
        `Reduced ${qtyNum} ${reduceTarget.product.unit || 'pcs'} of ${reduceTarget.product.productName}`
      );
      setReduceTarget(null);
      await loadInventory(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to reduce stock');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#eef2f6] rounded-[12px] p-12 text-center text-sm text-[#64748b] flex items-center justify-center gap-2">
        <RefreshCw size={16} className="animate-spin text-primary" /> Loading your tracked inventory...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <header className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a] m-0 mb-1 flex items-center gap-2.5">
            <Archive size={26} className="text-primary" /> Tracked Inventory
          </h1>
          <p className="text-sm text-[#64748b] m-0">
            Track MOQ surplus stock across Supplier deliveries, FIFO Buyer order deductions, Disputes, and write-offs.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => loadInventory(true)}
          disabled={refreshing}
          className="flex items-center gap-2"
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} /> Refresh Inventory
        </Button>
      </header>

      {/* Auto-Increase / Reduce-Only Rule Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-[12px] p-4 flex items-start gap-3 text-xs text-blue-900">
        <Info size={18} className="shrink-0 text-blue-600 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="block text-[13px] mb-0.5">Strict Inventory Integrity Policy</strong>
          Stock <strong>increases automatically</strong> only when your Supplier Leg 1 orders are delivered (including MOQ surplus) or when approved Buyer returns / dispute refunds are restocked. Manual stock additions are disabled — you may only <strong>reduce</strong> inventory for damages, shrinkage, or offline sales.
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-4 gap-4 max-xl:grid-cols-2 max-sm:grid-cols-1">
        {[
          {
            label: 'In-Hand Stock',
            val: `${totals.totalUnits} units`,
            sub: `${activeSkuCount} active SKU${activeSkuCount === 1 ? '' : 's'}`,
            icon: <Package size={20} />,
            cls: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Inventory Value',
            val: fmtCurrency(totals.totalInventoryValue),
            sub: 'At fixed cost (incl. GST)',
            icon: <ArrowUpCircle size={20} />,
            cls: 'bg-blue-50 text-blue-700',
          },
          {
            label: 'Total Procured',
            val: `${totals.totalPurchasedUnits} units`,
            sub: `${products.length} tracked product${products.length === 1 ? '' : 's'}`,
            icon: <History size={20} />,
            cls: 'bg-indigo-50 text-indigo-700',
          },
          {
            label: 'Manual Write-Offs',
            val: `${totals.totalManualReducedUnits} units`,
            sub: `${disputeSync.length} dispute sync item${disputeSync.length === 1 ? '' : 's'}`,
            icon: <MinusCircle size={20} />,
            cls: 'bg-rose-50 text-rose-700',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-[#eef2f6] rounded-[12px] p-4 flex items-center gap-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
          >
            <div className={`w-11 h-11 rounded-[10px] flex items-center justify-center shrink-0 ${card.cls}`}>
              {card.icon}
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] block">
                {card.label}
              </span>
              <div className="text-xl font-extrabold text-[#0f172a] truncate">{card.val}</div>
              <span className="text-xs text-[#64748b]">{card.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Sub-navigation & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#eef2f6] rounded-[12px] p-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'products', label: `Stock by Product (${products.length})` },
            { id: 'ledger', label: `Movement Audit Log (${adjustments.length})` },
            { id: 'disputes', label: `Dispute Inventory Sync (${disputeSync.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-[8px] text-xs font-bold border cursor-pointer transition-all ${
                activeSubTab === tab.id
                  ? 'bg-primary text-white border-primary'
                  : 'bg-[#f8fafc] text-[#475569] border-[#e2e8f0] hover:bg-[#f1f5f9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {activeSubTab === 'products' && (
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyInHand}
                onChange={(e) => setOnlyInHand(e.target.checked)}
                className="accent-primary"
              />
              In-hand only
            </label>
          )}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              placeholder="Search product, SKU, order #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-[#e2e8f0] rounded-[8px] w-56 focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: PRODUCTS + FIFO BATCHES */}
      {activeSubTab === 'products' && (
        <div className="bg-white border border-[#eef2f6] rounded-[12px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          {filteredProducts.length === 0 ? (
            <div className="py-14 px-6 text-center flex flex-col items-center gap-3 text-[#64748b]">
              <div className="w-16 h-16 rounded-full bg-[#f1f5f9] flex items-center justify-center">
                <Archive size={28} className="text-[#94a3b8]" />
              </div>
              <h3 className="text-base font-bold text-[#0f172a] m-0">No tracked inventory yet</h3>
              <p className="text-xs max-w-md m-0">
                Once your Supplier Leg 1 orders are delivered (including MOQ surplus units) or Buyer returns are restocked, your FIFO inventory batches will appear automatically here.
              </p>
              <Button variant="outline" onClick={() => navigate('/reseller/dashboard?tab=orders')}>
                View Customer &amp; Supplier Orders
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#eef2f6] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Fixed Cost (incl. GST)</th>
                    <th className="py-3.5 px-4">Store Price</th>
                    <th className="py-3.5 px-4">Procured</th>
                    <th className="py-3.5 px-4">Write-Offs</th>
                    <th className="py-3.5 px-4">In-Hand Stock</th>
                    <th className="py-3.5 px-4">Stock Value</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {filteredProducts.map((row) => {
                    const isExpanded = Boolean(expandedProductIds[row.productId]);
                    const unit = row.unit || 'pcs';
                    return (
                      <React.Fragment key={row.productId}>
                        <tr className="hover:bg-[#fafbfc] transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => toggleExpand(row.productId)}
                                className="w-6 h-6 rounded flex items-center justify-center bg-[#f1f5f9] text-[#475569] border-none cursor-pointer hover:bg-[#e2e8f0] shrink-0"
                                title="View FIFO batches"
                              >
                                {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              </button>
                              {row.image ? (
                                <img
                                  src={row.image}
                                  alt={row.productName}
                                  className="w-10 h-10 rounded-[8px] object-cover border border-[#eef2f6] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-[8px] bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] shrink-0">
                                  <Package size={16} />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-[#0f172a] truncate max-w-[220px]">
                                  {row.productName}
                                </div>
                                <div className="text-[11px] text-[#64748b] flex items-center gap-2 flex-wrap">
                                  {row.sku && <span>SKU: {row.sku}</span>}
                                  <span>MOQ: {row.resellerMoq} {unit}</span>
                                  <span>• {row.batches.length} batch{row.batches.length === 1 ? '' : 'es'}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#0f172a]">
                            {fmtCurrency(row.avgUnitCostInclGst || row.fixedWholesaleCost)}
                            <span className="block text-[10px] font-normal text-[#64748b]">per {unit}</span>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#334155]">
                            {row.sellingPrice ? fmtCurrency(row.sellingPrice) : 'Not listed'}
                          </td>
                          <td className="py-3.5 px-4 text-[#475569] font-semibold">
                            {row.totalPurchasedQty} {unit}
                          </td>
                          <td className="py-3.5 px-4 text-rose-600 font-semibold">
                            {Number(row.totalManualReducedQty || 0)} {unit}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold border ${
                                row.inHandQty > 0
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {row.inHandQty} {unit}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-[#0f172a]">
                            {fmtCurrency(row.inventoryValueInclGst)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openReduceModal(row)}
                              disabled={row.inHandQty <= 0}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-colors ${
                                row.inHandQty > 0
                                  ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                              }`}
                            >
                              <MinusCircle size={13} /> Reduce Stock
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#f8fafc]">
                            <td colSpan={8} className="px-6 py-3">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b] mb-2">
                                FIFO Batches (Oldest consumed first)
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {row.batches.map((batch) => (
                                  <div
                                    key={batch._id}
                                    className="bg-white border border-[#e2e8f0] rounded-[10px] p-3 flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-extrabold text-[#0f172a] truncate">
                                        {batch.leg1OrderNumber || 'Supplier Delivery Batch'}
                                      </div>
                                      <div className="text-[11px] text-[#64748b] mt-0.5">
                                        Received {new Date(batch.receivedAt).toLocaleDateString()} · {fmtCurrency(batch.unitCostInclGst)}/{unit}
                                      </div>
                                      <div className="text-[11px] font-bold text-[#334155] mt-1">
                                        Remaining: <span className={batch.remainingQty > 0 ? 'text-emerald-700' : 'text-slate-400'}>{batch.remainingQty}</span> / {batch.totalQty} {unit}
                                      </div>
                                    </div>
                                    {batch.remainingQty > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => openReduceModal(row, batch)}
                                        className="shrink-0 px-2.5 py-1 rounded-[6px] text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer hover:bg-rose-100"
                                      >
                                        Reduce
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIT LEDGER */}
      {activeSubTab === 'ledger' && (
        <div className="bg-white border border-[#eef2f6] rounded-[12px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          {filteredAdjustments.length === 0 ? (
            <div className="py-14 text-center text-xs text-[#64748b]">
              No stock movements recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#eef2f6] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Movement Type</th>
                    <th className="py-3 px-4">Qty Change</th>
                    <th className="py-3 px-4">Order / Batch Ref</th>
                    <th className="py-3 px-4">Reason &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {filteredAdjustments.map((adj) => {
                    const meta = MOVEMENT_BADGE_MAP[adj.type] || {
                      label: adj.type,
                      cls: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    const isPositive = adj.qtyDelta > 0;
                    return (
                      <tr key={adj._id} className="hover:bg-[#fafbfc]">
                        <td className="py-3 px-4 text-xs text-[#64748b] whitespace-nowrap">
                          {new Date(adj.createdAt).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#0f172a] text-xs">
                          {adj.productName}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-extrabold text-xs whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 ${isPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {isPositive ? <ArrowUpCircle size={13} /> : <ArrowDownCircle size={13} />}
                            {isPositive ? `+${adj.qtyDelta}` : adj.qtyDelta} {adj.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#475569]">
                          {adj.relatedOrderNumber || adj.leg1OrderNumber || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#334155]">
                          <div className="font-semibold">{adj.reason}</div>
                          {adj.note && <div className="text-[11px] text-[#64748b]">{adj.note}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DISPUTE SYNC STATUS */}
      {activeSubTab === 'disputes' && (
        <div className="bg-white border border-[#eef2f6] rounded-[12px] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          {filteredDisputes.length === 0 ? (
            <div className="py-14 text-center flex flex-col items-center gap-2 text-[#64748b]">
              <ShieldAlert size={28} className="text-[#94a3b8]" />
              <p className="text-xs m-0">No Reseller disputes or return sync events recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#eef2f6] text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Leg</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Dispute Status</th>
                    <th className="py-3 px-4">Inventory Sync Effect</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {filteredDisputes.map((d) => (
                    <tr key={d.id} className="hover:bg-[#fafbfc]">
                      <td className="py-3 px-4 text-xs font-extrabold text-[#0f172a]">
                        {d.orderNumber}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            d.orderLeg === 'RESELLER_LEG2'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {d.orderLeg === 'RESELLER_LEG2' ? 'Buyer Order' : 'Supplier Procurement'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#334155]">
                        {d.productName} ({d.quantity} pcs)
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-[#475569]">
                        {String(d.status || '').replace(/_/g, ' ')}
                        {d.resolutionMethod && (
                          <span className="block text-[10px] text-[#64748b]">
                            Method: {d.resolutionMethod}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-emerald-800">
                        {d.inventoryEffect}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => navigate('/reseller/dashboard?tab=orders')}
                          className="text-xs font-bold text-primary bg-transparent border-none cursor-pointer hover:underline"
                        >
                          Manage Order
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* REDUCE STOCK MODAL */}
      <Modal
        isOpen={Boolean(reduceTarget)}
        onClose={() => !submitting && setReduceTarget(null)}
        title="Reduce Tracked Inventory"
      >
        {reduceTarget && (() => {
          const avail = reduceTarget.batch
            ? reduceTarget.batch.remainingQty
            : reduceTarget.product.inHandQty;
          const unit = reduceTarget.product.unit || 'pcs';
          const parsedQty = Math.max(0, Math.floor(Number(reduceQty) || 0));
          const afterQty = Math.max(0, avail - parsedQty);

          return (
            <form onSubmit={handleConfirmReduce} className="flex flex-col gap-4">
              <div className="bg-amber-50 border border-amber-200 rounded-[10px] p-3 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle size={16} className="shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <strong>Reduce-Only Adjustment:</strong> Once reduced, stock cannot be added back manually. Additions only occur automatically from deliveries or approved returns.
                </div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-[10px] p-3 text-xs">
                <div className="font-extrabold text-[#0f172a] text-sm">
                  {reduceTarget.product.productName}
                </div>
                {reduceTarget.batch && (
                  <div className="text-[#64748b] mt-0.5">
                    Batch: <strong>{reduceTarget.batch.leg1OrderNumber || reduceTarget.batch._id}</strong>
                  </div>
                )}
                <div className="flex items-center gap-4 mt-2">
                  <span>Current In-Hand: <strong>{avail} {unit}</strong></span>
                  <span>After Reduction: <strong className="text-rose-700">{afterQty} {unit}</strong></span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Quantity to Reduce (Max {avail} {unit}) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={avail}
                  step={1}
                  required
                  value={reduceQty}
                  onChange={(e) => setReduceQty(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#cbd5e1] rounded-[8px] focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Reduction Reason *
                </label>
                <select
                  value={reduceReasonChoice}
                  onChange={(e) => setReduceReasonChoice(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#cbd5e1] rounded-[8px] bg-white focus:outline-none focus:border-primary"
                >
                  {REDUCTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {reduceReasonChoice === 'Other' && (
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Specify Reason *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Damaged in warehouse handling"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#cbd5e1] rounded-[8px] focus:outline-none focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Optional Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional reference, invoice #, or condition note"
                  value={reduceNote}
                  onChange={(e) => setReduceNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#cbd5e1] rounded-[8px] focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#f1f5f9]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReduceTarget(null)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || parsedQty <= 0 || parsedQty > avail}
                  className="!bg-[#dc2626] hover:!bg-[#b91c1c]"
                >
                  {submitting ? 'Reducing...' : `Confirm Reduce (-${parsedQty} ${unit})`}
                </Button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
};

export default ResellerInventory;
