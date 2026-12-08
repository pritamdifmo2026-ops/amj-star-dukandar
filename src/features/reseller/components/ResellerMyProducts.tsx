import React, { useState, useEffect, useRef } from 'react';
import { Package, Building, Tag, CheckCircle, Clock, XCircle, AlertCircle, Eye, EyeOff, BarChart2, ChevronRight, X, TrendingUp, ShoppingCart, Percent, DollarSign, Info, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/shared/components/ui/Button';
import resellerService from '../services/reseller.service';
import { getProcurementCostSummary, getEstimatedMarginRange, formatInr } from '../utils/resellerPricing';

interface ProductRequest {
  _id: string; status: 'APPROVED' | 'PENDING' | 'REJECTED'; rejectionReason?: string;
  product?: {
    _id: string; name: string; basePrice: number; mrp?: number; images?: string[]; description?: string;
    moq?: number; category?: string; unit?: string;
    stock?: number; status?: string; isDisabled?: boolean; isDisabledBySeller?: boolean; allowResale?: boolean;
    resellerMoq?: number; resellerMaxPrice?: number;
    gstRate?: number; gstIncluded?: boolean;
    resellerPriceTiers?: { minQty: number; maxQty?: number; pricePerUnit: number }[];
    resellerPaymentOptions?: string[];
  };
  supplier?: { businessName: string; };
  sellingPrice?: number; visible?: boolean; views?: number; orders?: number;
}

const tabBtnCls = (active: boolean) => `px-5 py-2.5 text-sm font-bold border-b-2 cursor-pointer transition-all flex items-center gap-2 ${active ? 'border-primary text-primary' : 'border-transparent text-[#64748b] hover:text-[#1e293b]'}`;

const ResellerMyProducts: React.FC = () => {
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [stockByProduct, setStockByProduct] = useState<Record<string, any>>({});
  const [listingQuota, setListingQuota] = useState<{ activeCount: number; freeLimit: number; extraListingFee: number }>({
    activeCount: 0,
    freeLimit: 100,
    extraListingFee: 10,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'approved' | 'pending'>('approved');
  const [drawerProduct, setDrawerProduct] = useState<ProductRequest | null>(null);
  const [drawerTab, setDrawerTab] = useState<'pricing' | 'info' | 'performance'>('pricing');
  const [editSellingPrice, setEditSellingPrice] = useState('');
  const [editMarginPct, setEditMarginPct] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { fetchMyProducts(); }, []);

  useEffect(() => {
    if (drawerProduct) {
      const base = drawerProduct.product?.basePrice || 0;
      const selling = drawerProduct.sellingPrice || base;
      setEditSellingPrice(String(selling));
      const margin = base > 0 ? (Math.round((((selling - base) / base) * 100) * 100) / 100) : 0;
      setEditMarginPct(String(margin));
    }
  }, [drawerProduct]);

  const fetchMyProducts = async () => {
    setLoading(true);
    try {
      const [data, stockData] = await Promise.all([
        resellerService.getRequests(),
        resellerService.getStockSummary().catch(() => ({ byProduct: {} })),
      ]);
      const hydrated = (data.requests || []).map((r: ProductRequest) => ({ ...r, sellingPrice: r.sellingPrice || r.product?.basePrice || 0, visible: r.visible === true, views: r.views || 0, orders: r.orders || 0 }));
      setRequests(hydrated);
      setStockByProduct(stockData?.byProduct || {});
      if (data.quota) {
        setListingQuota({
          activeCount: Number(data.quota.activeCount || 0),
          freeLimit: Number(data.quota.freeLimit ?? 100),
          extraListingFee: Number(data.quota.extraListingFee ?? 10),
        });
      }
    } catch (err) { console.error('Failed to fetch my products', err); }
    finally { setLoading(false); }
  };

  const updateLocal = (id: string, patch: Partial<ProductRequest>) => {
    setRequests(prev => prev.map(r => r._id === id ? { ...r, ...patch } : r));
    if (drawerProduct?._id === id) setDrawerProduct(prev => prev ? { ...prev, ...patch } : prev);
  };

  const toggleVisibility = async (req: ProductRequest) => {
    const newVisible = !req.visible;
    updateLocal(req._id, { visible: newVisible });
    try {
      await resellerService.updateProductCustomization(req._id, { visible: newVisible });
      setListingQuota((prev) => ({
        ...prev,
        activeCount: Math.max(0, prev.activeCount + (newVisible ? 1 : -1)),
      }));
    } catch (err: any) {
      updateLocal(req._id, { visible: !newVisible });
      toast.error(err?.response?.data?.message || 'Failed to update product visibility');
    }
  };

  const handleRemoveProduct = async (partnershipId: string) => {
    setRemovingId(partnershipId);
    try {
      await resellerService.removeProduct(partnershipId);
      setRequests((prev) => prev.filter((r) => r._id !== partnershipId));
      if (drawerProduct?._id === partnershipId) setDrawerProduct(null);
      setConfirmRemoveId(null);
      toast.success('Product removed from your store');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not remove product');
    } finally {
      setRemovingId(null);
    }
  };

  const openDrawer = (req: ProductRequest, tab: typeof drawerTab = 'pricing') => { setDrawerProduct(req); setDrawerTab(tab); };
  const closeDrawer = () => setDrawerProduct(null);

  const getBasePrice = () => drawerProduct?.product?.basePrice || 0;
  const getMaxAllowedPrice = () => {
    const base = getBasePrice();
    const mrp = Number(drawerProduct?.product?.mrp || 0);
    const cap = Number(drawerProduct?.product?.resellerMaxPrice || 0);
    if (mrp > 0 && cap > 0) return Math.min(mrp, cap);
    if (mrp > 0) return mrp;
    return cap > 0 ? cap : Math.round((base * 1.5) * 100) / 100;
  };
  const getSellingPrice = () => parseFloat(editSellingPrice) || getBasePrice();

  const onSellingPriceChange = (v: string) => {
    const base = getBasePrice();
    const maxAllowed = getMaxAllowedPrice();
    let sp = parseFloat(v);
    
    if (!v || isNaN(sp)) {
      setEditSellingPrice(v);
      setEditMarginPct('0');
      return;
    }

    if (sp > maxAllowed) {
      sp = maxAllowed;
      setEditSellingPrice(String(maxAllowed));
      toast.error(`Maximum allowed selling price is ₹${maxAllowed}`);
    } else {
      setEditSellingPrice(v);
    }

    if (base > 0) {
      const marginPct = Math.max(0, Math.round((((sp - base) / base) * 100) * 100) / 100);
      setEditMarginPct(String(marginPct));
    }
  };

  const onMarginPctChange = (v: string) => {
    let pct = parseFloat(v);
    const base = getBasePrice();
    const maxAllowed = getMaxAllowedPrice();

    if (!v || isNaN(pct)) {
      setEditMarginPct(v);
      setEditSellingPrice(String(base));
      return;
    }

    const calculated = Math.round((base * (1 + Math.max(0, pct) / 100)) * 100) / 100;
    if (calculated > maxAllowed) {
      setEditSellingPrice(String(maxAllowed));
      const maxPct = base > 0 ? Math.round((((maxAllowed - base) / base) * 100) * 100) / 100 : 0;
      setEditMarginPct(String(maxPct));
      toast.error(`Maximum allowed selling price is ₹${maxAllowed}`);
      return;
    }
    setEditMarginPct(v);
    setEditSellingPrice(String(calculated));
  };

  const saveDrawer = async () => {
    if (!drawerProduct) return;
    const sp = parseFloat(editSellingPrice);
    const base = getBasePrice();
    const maxAllowed = getMaxAllowedPrice();

    if (isNaN(sp) || sp < base) {
      toast.error(`Selling price cannot be lower than supplier base price (₹${base})`);
      return;
    }
    if (sp > maxAllowed) {
      toast.error(`Selling price cannot exceed maximum allowed price (₹${maxAllowed})`);
      return;
    }

    setSaving(true);
    const patch: Partial<ProductRequest> = { sellingPrice: sp };
    try {
      await resellerService.updateProductCustomization(drawerProduct._id, patch);
      updateLocal(drawerProduct._id, patch);
      toast.success('Product pricing updated successfully!');
      closeDrawer();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const approvedProducts = requests.filter(r => r.status === 'APPROVED');
  const pendingOrRejectedProducts = requests.filter(r => r.status === 'PENDING' || r.status === 'REJECTED');
  const pendingCount = pendingOrRejectedProducts.filter(p => p.status === 'PENDING').length;
  const conversionRate = (req: ProductRequest) => !req.views || req.views === 0 ? '0%' : (((req.orders || 0) / req.views) * 100).toFixed(1) + '%';

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4 text-[#64748b]">
      <div className="w-8 h-8 border-2 border-[#e2e8f0] border-t-primary rounded-full animate-spin" />
      <p className="text-sm">Loading your product control panel...</p>
    </div>
  );

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-[#0f172a] m-0 mb-1">Product Control Panel</h2>
          <p className="text-sm text-[#64748b] m-0">Set pricing, manage visibility, and customize how your products appear to buyers.</p>
        </div>
        <div
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
            listingQuota.activeCount < listingQuota.freeLimit
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div>
            Active Storefront Listings: <strong>{listingQuota.activeCount}</strong> / {listingQuota.freeLimit} Free
          </div>
          <div className="text-[11px] opacity-90">
            {listingQuota.activeCount < listingQuota.freeLimit
              ? `${listingQuota.freeLimit - listingQuota.activeCount} free slots remaining`
              : `Free quota full — ₹${listingQuota.extraListingFee} wallet fee per additional active listing`}
          </div>
        </div>
      </header>

      <div className="flex border-b border-[#eef2f6] mb-6">
        <button className={tabBtnCls(activeTab === 'approved')} onClick={() => setActiveTab('approved')}>
          Active in Storefront
          <span className="bg-primary text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{approvedProducts.length}</span>
        </button>
        <button className={tabBtnCls(activeTab === 'pending')} onClick={() => setActiveTab('pending')}>
          Requests &amp; Status
          {pendingCount > 0 && <span className="bg-[#dc2626] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{pendingCount}</span>}
        </button>
      </div>

      {activeTab === 'approved' && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {approvedProducts.length === 0 ? (
            <div className="col-span-full flex flex-col items-center gap-3 py-20 text-[#64748b]">
              <Package size={48} strokeWidth={1.5} />
              <h3 className="text-lg font-bold text-[#1e293b] m-0">No approved products yet</h3>
              <p className="text-sm text-center m-0">Go to Browse Products, find something to sell, and request it from the supplier.</p>
            </div>
          ) : approvedProducts.map(req => {
            const base = req.product?.basePrice || 0;
            const selling = req.sellingPrice || base;
            const cost = getProcurementCostSummary(req.product);
            const marginRange = getEstimatedMarginRange(selling, cost);
            const inHandQty = Number(stockByProduct[String(req.product?._id || '')]?.inHandQty || 0);
            const sellerAvailable =
              Boolean(req.product) &&
              req.product?.status !== 'REJECTED' &&
              !req.product?.isDisabled &&
              !req.product?.isDisabledBySeller &&
              req.product?.allowResale !== false;
            const sellerStock = sellerAvailable ? Math.max(0, Number(req.product?.stock ?? 0)) : 0;
            const effectiveStock = sellerStock + inHandQty;
            const isOutOfStock = effectiveStock <= 0;
            return (
              <div key={req._id} className={`bg-white rounded-[12px] border overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.04)] flex flex-col transition-all ${!req.visible ? 'opacity-60 border-[#e2e8f0]' : isOutOfStock ? 'border-amber-300' : 'border-[#eef2f6] hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)]'}`}>
                <div className="relative">
                  {req.product?.images?.[0] ? (
                    <img src={req.product.images[0]} alt={req.product.name} className="w-full h-44 object-cover" />
                  ) : (
                    <div className="w-full h-44 bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8]"><Package size={40} /></div>
                  )}
                  {isOutOfStock ? (
                    <span className="absolute top-2 left-2 flex items-center gap-1 bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      <AlertCircle size={10} /> Out of Stock (Hidden from Buyers)
                    </span>
                  ) : (
                    <span className="absolute top-2 left-2 flex items-center gap-1 bg-[#ecfdf5] text-[#059669] text-[10px] font-bold px-2 py-0.5 rounded-full"><CheckCircle size={10} /> Live on Storefront</span>
                  )}
                  {inHandQty > 0 && (
                    <span className="absolute top-2 right-2 flex items-center gap-1 bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Stock: {inHandQty} {req.product?.unit || 'pcs'}
                    </span>
                  )}
                  {!req.visible && <div className="absolute inset-0 bg-[rgba(0,0,0,0.4)] flex items-center justify-center text-white font-bold text-sm gap-2"><EyeOff size={18} /> Hidden</div>}
                </div>
                <div className="p-4 flex flex-col gap-3 flex-1">
                  <h3 className="text-sm font-bold text-[#0f172a] m-0 line-clamp-2">{req.product?.name}</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-[#94a3b8]">Fixed Cost (incl. GST)</span>
                      <span className="text-xs font-bold">
                        {formatInr(cost.fixedInclGst)}
                      </span>
                    </div>
                    <ChevronRight size={12} className="text-[#94a3b8]" />
                    <div className="flex flex-col"><span className="text-[10px] text-[#94a3b8]">Your Price</span><span className="text-xs font-bold text-primary">{formatInr(selling)}</span></div>
                    <span className={`flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-auto ${marginRange.fixedMargin >= 0 ? 'bg-[#ecfdf5] text-[#059669]' : 'bg-[#fffbeb] text-[#d97706]'}`}>
                      <TrendingUp size={10} />
                      {`${marginRange.fixedMargin >= 0 ? '+' : '-'}${formatInr(Math.abs(marginRange.fixedMargin))}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-[#94a3b8]">
                    <span className="flex items-center gap-0.5"><Eye size={10} /> {req.views} views</span>
                    <span className="flex items-center gap-0.5"><ShoppingCart size={10} /> {req.orders} orders</span>
                    <span className="flex items-center gap-0.5"><Percent size={10} /> {conversionRate(req)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mt-auto">
                    <button className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-[6px] text-xs font-semibold border cursor-pointer transition-colors ${req.visible ? 'bg-[#ecfdf5] text-[#059669] border-[#6ee7b7]' : 'bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0]'}`} onClick={() => toggleVisibility(req)}>
                      {req.visible ? <><Eye size={12} /> Visible</> : <><EyeOff size={12} /> Hidden</>}
                    </button>
                    <button className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-[6px] text-xs font-semibold border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] cursor-pointer hover:border-primary hover:text-primary" onClick={() => openDrawer(req, 'pricing')}>
                      <Tag size={12} /> Pricing
                    </button>
                    <button className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-[6px] text-xs font-semibold border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] cursor-pointer hover:border-primary hover:text-primary" onClick={() => openDrawer(req, 'info')}>
                      <Info size={12} /> Details
                    </button>
                    <button className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-[6px] text-xs font-semibold border border-[#e2e8f0] bg-[#f8fafc] text-[#475569] cursor-pointer hover:border-primary hover:text-primary" onClick={() => openDrawer(req, 'performance')}>
                      <BarChart2 size={12} /> Stats
                    </button>
                  </div>
                  {isOutOfStock && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[6px] px-2.5 py-1.5 m-0">
                      Supplier out of stock. Auto-visible to buyers again once restocked, or remove below.
                    </p>
                  )}
                  {confirmRemoveId === req._id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={removingId === req._id}
                        onClick={() => handleRemoveProduct(req._id)}
                        className="flex-1 px-2 py-1.5 rounded-[6px] text-xs font-bold bg-red-600 text-white border-none cursor-pointer disabled:opacity-50"
                      >
                        {removingId === req._id ? 'Removing...' : 'Confirm Remove'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="px-2 py-1.5 rounded-[6px] text-xs font-semibold bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(req._id)}
                      className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-[6px] text-xs font-semibold border border-red-200 bg-red-50/50 text-red-700 cursor-pointer hover:bg-red-100"
                    >
                      <Trash2 size={12} /> Remove from Store
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'pending' && (
        <div className="flex flex-col gap-3">
          {pendingOrRejectedProducts.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-[#64748b]">
              <Clock size={48} strokeWidth={1.5} />
              <h3 className="text-lg font-bold text-[#1e293b] m-0">No pending requests</h3>
              <p className="text-sm m-0">You haven't made any requests recently.</p>
            </div>
          ) : pendingOrRejectedProducts.map(req => (
            <div key={req._id} className="bg-white border border-[#eef2f6] rounded-[10px] p-4 flex items-center gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] max-sm:flex-col max-sm:items-start">
              <div className="flex items-center gap-3 flex-1">
                {req.product?.images?.[0] ? (
                  <img src={req.product.images[0]} alt={req.product.name} className="w-14 h-14 rounded-[8px] object-cover border border-[#f1f5f9] shrink-0" />
                ) : (
                  <div className="w-14 h-14 rounded-[8px] bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] shrink-0">IMG</div>
                )}
                <div>
                  <h4 className="text-sm font-bold text-[#0f172a] m-0 mb-0.5">{req.product?.name}</h4>
                  <span className="flex items-center gap-1 text-xs text-[#64748b]"><Building size={11} /> {req.supplier?.businessName}</span>
                  {req.product?.basePrice && <span className="text-xs font-bold text-primary mt-0.5 block">₹{req.product.basePrice}</span>}
                </div>
              </div>
              <div>
                {req.status === 'PENDING' ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold bg-[#fff7ed] text-[#c2410c] px-3 py-1.5 rounded-full"><Clock size={13} /> Waiting for supplier approval</span>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold bg-[#fef2f2] text-[#dc2626] px-3 py-1.5 rounded-full"><XCircle size={13} /> Rejected by Supplier</span>
                    {req.rejectionReason && (
                      <div className="flex items-start gap-1 text-xs text-[#64748b] bg-[#f8fafc] px-3 py-2 rounded-[6px]">
                        <AlertCircle size={12} className="shrink-0 mt-0.5" /> {req.rejectionReason}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drawer */}
      {drawerProduct && (
        <>
          <div className="fixed inset-0 bg-[rgba(0,0,0,0.4)] z-40" onClick={closeDrawer} />
          <div ref={drawerRef} className="fixed top-0 right-0 h-full w-[400px] max-sm:w-full bg-white shadow-[-8px_0_32px_rgba(0,0,0,0.12)] z-50 flex flex-col overflow-hidden">
            <div className="flex items-start justify-between p-5 border-b border-[#eef2f6]">
              <div>
                <h3 className="text-base font-bold text-[#0f172a] m-0">{drawerProduct.product?.name}</h3>
                <p className="text-xs text-[#64748b] m-0 mt-0.5">{drawerProduct.supplier?.businessName}</p>
              </div>
              <button className="w-8 h-8 flex items-center justify-center rounded-full bg-[#f1f5f9] text-[#475569] border-none cursor-pointer hover:bg-[#e2e8f0]" onClick={closeDrawer}><X size={18} /></button>
            </div>

            <div className="flex border-b border-[#eef2f6]">
              {(['pricing', 'info', 'performance'] as const).map(t => (
                <button key={t} className={`flex-1 flex items-center justify-center gap-1 py-2.5 text-xs font-bold border-b-2 cursor-pointer transition-all ${drawerTab === t ? 'border-primary text-primary' : 'border-transparent text-[#64748b] hover:text-[#1e293b]'}`} onClick={() => setDrawerTab(t)}>
                  {t === 'pricing' && <><DollarSign size={13} /> Pricing</>}
                  {t === 'info' && <><Info size={13} /> Info</>}
                  {t === 'performance' && <><BarChart2 size={13} /> Stats</>}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {drawerTab === 'pricing' && (() => {
                const cost = getProcurementCostSummary(drawerProduct.product);
                const base = getBasePrice();
                const sp = getSellingPrice();
                const marginRange = getEstimatedMarginRange(sp, cost);
                const inHandQty = Number(stockByProduct[String(drawerProduct.product?._id || '')]?.inHandQty || 0);
                const marginPctDisplay = cost.fixedInclGst > 0
                  ? `${((marginRange.fixedMargin / cost.fixedInclGst) * 100).toFixed(1)}% profit`
                  : '0%';
                const marginValDisplay = `${marginRange.fixedMargin >= 0 ? '+' : '-'}${formatInr(Math.abs(marginRange.fixedMargin))}`;
                return (
                <div className="flex flex-col gap-5">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      {
                        label: 'Fixed Cost',
                        val: formatInr(cost.fixedInclGst),
                        sub: `incl. ${cost.gstRate}% GST`,
                        cls: 'bg-[#f8fafc]',
                      },
                      { label: 'Your Price', val: formatInr(sp), sub: `incl. ${cost.gstRate}% GST`, cls: 'bg-[#fff7ed] border border-[#fed7aa]' },
                      {
                        label: 'Net Margin',
                        val: marginValDisplay,
                        sub: marginRange.fixedMargin >= 0 ? marginPctDisplay : 'Below cost incl. GST',
                        cls: marginRange.fixedMargin >= 0 ? 'bg-[#ecfdf5]' : 'bg-[#fffbeb] border border-[#fde68a]',
                      },
                    ].map(({ label, val, sub, cls }) => (
                      <div key={label} className={`${cls} rounded-[10px] p-3 text-center`}>
                        <label className="text-[10px] text-[#94a3b8] font-bold block mb-1">{label}</label>
                        <span className={`text-sm font-extrabold block ${label.includes('Margin') && marginRange.fixedMargin < 0 ? 'text-[#d97706]' : 'text-[#0f172a]'}`}>{val}</span>
                        <small className="text-[10px] text-[#64748b]">{sub}</small>
                      </div>
                    ))}
                  </div>
                  {inHandQty > 0 && (
                    <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-[8px] px-3 py-2 text-xs text-[#1e40af] flex justify-between items-center">
                      <span>FIFO In-Hand Stock Available:</span>
                      <strong>{inHandQty} {drawerProduct.product?.unit || 'pcs'}</strong>
                    </div>
                  )}
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-[#475569]">
                        Set Selling Price (₹) — <span className="text-primary">incl. {cost.gstRate}% GST</span>
                      </label>
                      <div className="flex items-center border border-[#e2e8f0] rounded-[8px] overflow-hidden bg-[#f8fafc] focus-within:border-primary">
                        <span className="px-3 py-2.5 text-sm text-[#94a3b8] border-r border-[#e2e8f0]">₹</span>
                        <input className="flex-1 border-none outline-none px-3 py-2.5 text-sm bg-transparent font-medium" type="number" value={editSellingPrice} onChange={e => onSellingPriceChange(e.target.value)} min={getBasePrice()} max={getMaxAllowedPrice()} placeholder={`e.g. ${Math.min(getMaxAllowedPrice(), Math.round((getBasePrice() * 1.15) * 100) / 100)}`} />
                      </div>
                      <small className="text-xs text-[#94a3b8]">Range: ₹{getBasePrice()} – ₹{getMaxAllowedPrice()}</small>
                    </div>
                    <div className="text-center text-xs font-bold text-[#94a3b8]">— OR —</div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-[#475569]">Set Margin %</label>
                      {(() => {
                        const maxAllowed = getMaxAllowedPrice();
                        const maxPct = base > 0 ? Math.max(0, Math.round((((maxAllowed - base) / base) * 100) * 10) / 10) : 50;
                        return (
                          <>
                            <div className="flex items-center border border-[#e2e8f0] rounded-[8px] overflow-hidden bg-[#f8fafc] focus-within:border-primary">
                              <input className="flex-1 border-none outline-none px-3 py-2.5 text-sm bg-transparent font-medium" type="number" value={editMarginPct} onChange={e => onMarginPctChange(e.target.value)} min={0} max={maxPct} placeholder="e.g. 15" />
                              <span className="px-3 py-2.5 text-sm text-[#94a3b8] border-l border-[#e2e8f0]">%</span>
                            </div>
                            <small className="text-xs text-[#94a3b8]">
                              Max allowed margin: {maxPct}% (capped at ₹{maxAllowed.toLocaleString('en-IN')})
                            </small>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="bg-[#f8fafc] rounded-[10px] p-4 flex flex-col gap-2 text-xs">
                    <div className="flex justify-between text-[#475569]">
                      <span>Fixed Supplier Cost (incl. {cost.gstRate}% GST)</span>
                      <span>{formatInr(cost.fixedInclGst)}</span>
                    </div>
                    <div className="flex justify-between text-[#475569]">
                      <span>Your Selling Price (Buyer sees)</span>
                      <span className="font-bold text-[#0f172a]">{formatInr(sp)} (incl. {cost.gstRate}% GST)</span>
                    </div>
                    <div className="flex justify-between text-[#64748b]">
                      <span>Included GST ({cost.gstRate}%) in Selling Price</span>
                      <span>{formatInr(marginRange.includedGst)} (Taxable: {formatInr(marginRange.taxableSelling)})</span>
                    </div>
                    <div className={`flex justify-between font-bold text-sm pt-2 border-t border-[#e2e8f0] ${marginRange.fixedMargin >= 0 ? 'text-[#059669]' : 'text-[#d97706]'}`}>
                      <span>Net Margin (after GST)</span>
                      <span>{marginValDisplay}</span>
                    </div>
                    {marginRange.fixedMargin < 0 && (
                      <p className="text-[11px] text-[#b45309] bg-[#fffbeb] border border-[#fde68a] rounded px-2.5 py-1.5 m-0 mt-1">
                        Note: Selling price is below your GST-inclusive supplier cost ({formatInr(cost.fixedInclGst)}). Set your price above {formatInr(cost.fixedInclGst)} to earn a positive net margin.
                      </p>
                    )}
                  </div>
                </div>
                );
              })()}

              {drawerTab === 'info' && (
                <div className="flex flex-col gap-3">
                  {[
                    ['Supplier', drawerProduct.supplier?.businessName || '—'],
                    ['Base / Cost Price', `₹${drawerProduct.product?.basePrice || '—'}`],
                    ['Minimum Order Qty (MOQ)', `${drawerProduct.product?.moq || '1'} units`],
                    ['Category', drawerProduct.product?.category || '—'],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between py-2.5 border-b border-[#f1f5f9] text-sm">
                      <label className="text-[#94a3b8] font-semibold">{label}</label>
                      <span className="font-bold text-[#1e293b]">{val}</span>
                    </div>
                  ))}
                  <div className="flex items-start gap-2 bg-[#f8fafc] rounded-[8px] px-3 py-2.5 text-xs text-[#64748b] mt-2">
                    <Info size={13} className="shrink-0 mt-0.5" />
                    <span>Supplier info is internal only — buyers will not see this.</span>
                  </div>
                </div>
              )}

              {drawerTab === 'performance' && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { icon: <Eye size={22} />, val: drawerProduct.views || 0, label: 'Total Views' },
                      { icon: <ShoppingCart size={22} />, val: drawerProduct.orders || 0, label: 'Orders Placed' },
                      { icon: <Percent size={22} />, val: conversionRate(drawerProduct), label: 'Conversion Rate' },
                      { icon: <TrendingUp size={22} />, val: `₹${((drawerProduct.orders || 0) * ((drawerProduct.sellingPrice || 0) - (drawerProduct.product?.basePrice || 0))).toFixed(0)}`, label: 'Est. Margin Earned' },
                    ].map(({ icon, val, label }) => (
                      <div key={label} className="bg-[#f8fafc] rounded-[10px] p-4 flex flex-col items-center gap-2 text-center border border-[#eef2f6]">
                        <div className="text-primary">{icon}</div>
                        <h4 className="text-xl font-extrabold text-[#0f172a] m-0">{val}</h4>
                        <span className="text-xs text-[#64748b]">{label}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 bg-[#f8fafc] rounded-[8px] px-3 py-2.5 text-xs text-[#64748b]">
                    <BarChart2 size={13} className="shrink-0 mt-0.5" />
                    <span>Performance data reflects the last 30 days. Analytics are updated daily.</span>
                  </div>
                </div>
              )}
            </div>

            {drawerTab === 'pricing' && (
              <div className="flex gap-3 p-4 border-t border-[#eef2f6]">
                <button className="flex-1 px-4 py-2.5 bg-white border border-[#e2e8f0] text-[#475569] font-semibold text-sm rounded-[8px] cursor-pointer hover:bg-[#f8fafc]" onClick={closeDrawer}>Cancel</button>
                <Button onClick={saveDrawer} loading={saving} className="flex-1">Save Changes</Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ResellerMyProducts;
