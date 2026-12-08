import React, { useState, useEffect, useMemo } from 'react';
import {
  Handshake,
  Search,
  Phone,
  Mail,
  Building,
  Clock,
  PlusCircle,
  Package,
  MapPin,
  X,
  CheckCircle2,
  Send,
  Eye,
  Tag,
} from 'lucide-react';
import resellerService from '../services/reseller.service';
import apiClient from '@/api/client';
import { getProcurementCostSummary, getEstimatedMarginRange, formatInr } from '../utils/resellerPricing';

const thCls =
  'text-left px-4 py-3.5 text-[#94a3b8] text-[0.7rem] font-extrabold uppercase tracking-[0.1em] border-b border-[#f1f5f9]';
const tdCls = 'px-4 py-4 border-b border-[#f8fafc] text-sm text-[#334155]';

type PartnerTab = 'accepted' | 'discover' | 'pending';

interface EligibleSupplier {
  _id: string;
  businessName: string;
  city?: string;
  state?: string;
  phone?: string;
  email?: string;
  userName?: string;
  categories: string[];
  products: any[];
}

function getPriceCap(prod: any): number {
  const base = Number(prod?.basePrice || 0);
  const mrp = Number(prod?.mrp || 0);
  const cap = Number(prod?.resellerMaxPrice || 0);
  if (mrp > 0 && cap > 0) return Math.min(mrp, cap);
  if (mrp > 0) return mrp;
  if (cap > 0) return cap;
  return Math.round(base * 1.5 * 100) / 100;
}

const ResellerSupplierPartners: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PartnerTab>('accepted');
  const [supplierPartnerships, setSupplierPartnerships] = useState<any[]>([]);
  const [productRequests, setProductRequests] = useState<any[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [stockByProduct, setStockByProduct] = useState<Record<string, any>>({});
  const [listingQuota, setListingQuota] = useState<{ freeLimit: number; extraListingFee: number }>({
    freeLimit: 100,
    extraListingFee: 10,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSupplier, setSelectedSupplier] = useState<EligibleSupplier | null>(null);
  const [modalMode, setModalMode] = useState<'preview' | 'list'>('preview');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [supData, catRes, stockData, settingsRes] = await Promise.all([
        resellerService.getMySupplierPartnerships(),
        apiClient.get('/partnership/catalog'),
        resellerService.getStockSummary().catch(() => ({ byProduct: {} })),
        apiClient.get('/settings/platform').catch(() => ({ data: { settings: null } })),
      ]);
      setSupplierPartnerships(supData.supplierPartnerships || []);
      setProductRequests(supData.requests || []);
      setCatalogProducts(catRes.data?.products || []);
      setStockByProduct(stockData?.byProduct || {});
      const s = settingsRes?.data?.settings;
      if (s) {
        setListingQuota({
          freeLimit: Number(s.resellerFreeActiveListings ?? 100),
          extraListingFee: Number(s.resellerExtraListingFee ?? 10),
        });
      }
    } catch (err: any) {
      console.error('Failed to load supplier partnerships data', err);
      setFeedback({ type: 'error', message: err?.response?.data?.message || 'Failed to load suppliers.' });
    } finally {
      setLoading(false);
    }
  };

  // Listed product map: productId -> Partnership record (APPROVED)
  const listedProductMap = useMemo(() => {
    const map = new Map<string, any>();
    productRequests.forEach((r: any) => {
      const pid = r.product?._id || r.product?.id || r.productId;
      if (r.status === 'APPROVED' && pid) {
        map.set(String(pid), r);
      }
    });
    return map;
  }, [productRequests]);

  // Map supplierId -> status from SupplierPartnership
  const supplierStatusMap = useMemo(() => {
    const map = new Map<string, any>();
    supplierPartnerships.forEach((sp: any) => {
      const sid = String(sp.supplier?._id || sp.supplier);
      if (sid) map.set(sid, sp);
    });
    return map;
  }, [supplierPartnerships]);

  // All resell-eligible suppliers grouped from getResellableCatalog
  const eligibleSuppliers = useMemo<EligibleSupplier[]>(() => {
    const map = new Map<string, EligibleSupplier>();
    catalogProducts.forEach((prod: any) => {
      const sup = prod.supplierId;
      if (!sup || !sup._id) return;
      const sid = String(sup._id);
      if (!map.has(sid)) {
        map.set(sid, {
          _id: sid,
          businessName: sup.businessName || 'Verified Supplier',
          city: sup.city,
          state: sup.state,
          categories: prod.category ? [prod.category] : [],
          products: [prod],
        });
      } else {
        const entry = map.get(sid)!;
        entry.products.push(prod);
        if (prod.category && !entry.categories.includes(prod.category)) {
          entry.categories.push(prod.category);
        }
      }
    });
    return Array.from(map.values());
  }, [catalogProducts]);

  // Tab 1: Accepted Partners (SupplierPartnership APPROVED OR legacy per-product APPROVED)
  const acceptedPartners = useMemo(() => {
    const map = new Map<string, any>();

    supplierPartnerships
      .filter((sp: any) => sp.status === 'APPROVED' && sp.supplier)
      .forEach((sp: any) => {
        const sid = String(sp.supplier._id);
        const catSup = eligibleSuppliers.find((e) => e._id === sid);
        const allProds = catSup?.products || [];
        const liveProds = allProds.filter((p: any) => listedProductMap.get(String(p._id))?.visible !== false && listedProductMap.has(String(p._id)));
        map.set(sid, {
          ...sp.supplier,
          _id: sid,
          joinedAt: sp.respondedAt || sp.createdAt,
          resellerPaymentOptions: sp.resellerPaymentOptions || ['PREPAID'],
          eligibleProducts: allProds,
          liveProducts: liveProds,
        });
      });

    // Merge legacy per-product approved partners if not already in SupplierPartnership
    productRequests
      .filter((r: any) => r.status === 'APPROVED' && r.supplier && r.product)
      .forEach((req: any) => {
        const sid = String(req.supplier._id);
        if (!map.has(sid)) {
          const catSup = eligibleSuppliers.find((e) => e._id === sid);
          const allProds = catSup?.products || [req.product];
          const liveProds = allProds.filter((p: any) => listedProductMap.has(String(p._id)) && listedProductMap.get(String(p._id))?.visible !== false);
          map.set(sid, {
            ...req.supplier,
            _id: sid,
            joinedAt: req.respondedAt || req.createdAt,
            resellerPaymentOptions: req.resellerPaymentOptions || ['PREPAID'],
            eligibleProducts: allProds,
            liveProducts: liveProds,
          });
        }
      });

    return Array.from(map.values());
  }, [supplierPartnerships, productRequests, eligibleSuppliers, listedProductMap]);

  const acceptedIdSet = useMemo(() => new Set(acceptedPartners.map((p) => p._id)), [acceptedPartners]);

  // Tab 3: Pending Requests (both Supplier-level & legacy product-level)
  const pendingRequests = useMemo(() => {
    const supPending = supplierPartnerships
      .filter((sp: any) => sp.status === 'PENDING')
      .map((sp: any) => ({ ...sp, isSupplierLevel: true }));
    const prodPending = productRequests
      .filter((r: any) => r.status === 'PENDING')
      .map((r: any) => ({ ...r, isSupplierLevel: false }));
    return [...supPending, ...prodPending];
  }, [supplierPartnerships, productRequests]);

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    eligibleSuppliers.forEach((s) => s.categories.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [eligibleSuppliers]);

  // Filtered lists per tab
  const filteredAccepted = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return acceptedPartners;
    return acceptedPartners.filter(
      (p) =>
        p.businessName?.toLowerCase().includes(q) ||
        p.userId?.name?.toLowerCase().includes(q)
    );
  }, [acceptedPartners, searchTerm]);

  const filteredEligibleSuppliers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return eligibleSuppliers.filter((s) => {
      const matchesSearch =
        !q ||
        s.businessName.toLowerCase().includes(q) ||
        s.city?.toLowerCase().includes(q) ||
        s.state?.toLowerCase().includes(q);
      const matchesCat =
        selectedCategory === 'ALL' || s.categories.includes(selectedCategory);
      return matchesSearch && matchesCat;
    });
  }, [eligibleSuppliers, searchTerm, selectedCategory]);

  const filteredPending = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return pendingRequests;
    return pendingRequests.filter(
      (r: any) =>
        r.supplier?.businessName?.toLowerCase().includes(q) ||
        r.product?.name?.toLowerCase().includes(q)
    );
  }, [pendingRequests, searchTerm]);

  const openSupplierProductsModal = (sup: EligibleSupplier, mode: 'preview' | 'list') => {
    const drafts: Record<string, string> = {};
    sup.products.forEach((prod: any) => {
      const existing = listedProductMap.get(String(prod._id));
      drafts[prod._id] = String(existing?.sellingPrice || prod.basePrice || 0);
    });
    setPriceDrafts(drafts);
    setModalMode(mode);
    setSelectedSupplier(sup);
  };

  const handleSendSupplierRequest = async (supplierId: string) => {
    setBusyId(supplierId);
    setFeedback(null);
    try {
      await resellerService.requestSupplierPartnership(supplierId);
      setFeedback({ type: 'success', message: 'Partnership request sent to supplier! Track it under Pending Requests.' });
      await fetchData();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Could not send partnership request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const activeStorefrontCount = useMemo(
    () => productRequests.filter((r: any) => r.status === 'APPROVED' && r.visible === true).length,
    [productRequests]
  );
  const isFreeSlotAvailable = activeStorefrontCount < listingQuota.freeLimit;

  const handleListProduct = async (prod: any) => {
    const raw = Number(priceDrafts[prod._id] ?? prod.basePrice);
    const base = Number(prod.basePrice || 0);
    const cap = getPriceCap(prod);

    if (Number.isNaN(raw) || raw < base) {
      setFeedback({ type: 'error', message: `Selling price must be at least supplier base price (₹${base}).` });
      return;
    }
    if (cap > 0 && raw > cap) {
      setFeedback({ type: 'error', message: `Selling price (₹${raw}) cannot exceed MRP / maximum cap (₹${cap}).` });
      return;
    }

    setBusyId(prod._id);
    setFeedback(null);
    try {
      const res = await resellerService.listProductToStorefront(prod._id, raw);
      const feeMsg =
        Number(res?.listingFeeCharged || 0) > 0
          ? ` (₹${res.listingFeeCharged} listing fee deducted from wallet)`
          : ' (Free under your subscription quota)';
      setFeedback({ type: 'success', message: `"${prod.name}" is now Live on your Storefront at ₹${raw}!${feeMsg}` });
      await fetchData();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Could not list product on storefront.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-start gap-4 mb-5 max-md:flex-col">
        <div>
          <h2 className="text-2xl font-extrabold text-[#0f172a] m-0 mb-1">Supplier Partnerships</h2>
          <p className="text-sm text-[#64748b] m-0">
            Request partnership with resell-eligible suppliers, choose products once accepted, and set storefront prices within MRP.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap max-sm:w-full">
          {activeTab === 'discover' && allCategories.length > 0 && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="border border-[#e2e8f0] rounded-[10px] px-3 py-2.5 bg-white text-sm text-[#1e293b] shadow-sm outline-none focus:border-primary"
            >
              <option value="ALL">All Categories</option>
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-2 border border-[#e2e8f0] rounded-[10px] px-4 py-2.5 bg-white shadow-sm min-w-[240px] max-sm:min-w-0 max-sm:flex-1 focus-within:border-primary">
            <Search size={16} className="text-[#94a3b8] shrink-0" />
            <input
              className="border-none outline-none text-sm flex-1 bg-transparent text-[#1e293b] placeholder:text-[#94a3b8]"
              type="text"
              placeholder={
                activeTab === 'discover'
                  ? 'Search supplier, city, state...'
                  : 'Search suppliers or products...'
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* 3-Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-[#e2e8f0] mb-6 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('accepted')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'accepted'
              ? 'border-primary text-primary'
              : 'border-transparent text-[#64748b] hover:text-[#0f172a]'
          }`}
        >
          <Handshake size={16} />
          Accepted Partners
          <span className="px-2 py-0.5 text-xs rounded-full bg-[#f1f5f9] text-[#334155]">
            {acceptedPartners.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('discover')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'discover'
              ? 'border-primary text-primary'
              : 'border-transparent text-[#64748b] hover:text-[#0f172a]'
          }`}
        >
          <PlusCircle size={16} />
          Request New
          <span className="px-2 py-0.5 text-xs rounded-full bg-[#f1f5f9] text-[#334155]">
            {eligibleSuppliers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'pending'
              ? 'border-primary text-primary'
              : 'border-transparent text-[#64748b] hover:text-[#0f172a]'
          }`}
        >
          <Clock size={16} />
          Pending Requests
          <span className="px-2 py-0.5 text-xs rounded-full bg-[#fff7ed] text-[#c2410c]">
            {pendingRequests.length}
          </span>
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-4 px-4 py-3 rounded-[10px] text-sm font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0]'
              : 'bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-current opacity-70 hover:opacity-100 border-none bg-transparent cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-[#64748b]">Loading suppliers...</div>
      ) : activeTab === 'accepted' ? (
        filteredAccepted.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-[#64748b]">
            <Handshake size={48} strokeWidth={1.5} />
            <h3 className="text-lg font-bold text-[#1e293b] m-0">No accepted partners yet</h3>
            <p className="text-sm m-0">
              {searchTerm
                ? 'Try adjusting your search.'
                : 'Switch to "Request New" to partner with resell-eligible suppliers.'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-[10px] border border-[#eef2f6] shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {['Supplier', 'Contact & Terms', 'Live in Storefront', 'Partner Since', 'Actions'].map((h) => (
                      <th key={h} className={thCls}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredAccepted.map((partner) => {
                    const supObj: EligibleSupplier = {
                      _id: partner._id,
                      businessName: partner.businessName,
                      city: partner.city,
                      state: partner.state,
                      categories: [],
                      products: partner.eligibleProducts || [],
                    };
                    return (
                      <tr key={partner._id} className="hover:bg-[#fafbfc]">
                        <td className={tdCls}>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-[#fff7ed] rounded-[8px] flex items-center justify-center text-primary shrink-0">
                              <Building size={18} />
                            </div>
                            <div>
                              <strong className="text-[#0f172a] block text-sm">{partner.businessName}</strong>
                              <p className="text-xs text-[#64748b] m-0">
                                {[partner.city, partner.state].filter(Boolean).join(', ') || 'Authorized Supplier'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={tdCls}>
                          <div className="flex flex-col gap-1">
                            {(partner.phone || partner.userId?.phone) && (
                              <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                                <Phone size={12} /> {partner.phone || partner.userId?.phone}
                              </div>
                            )}
                            {partner.userId?.email && (
                              <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                                <Mail size={12} /> {partner.userId.email}
                              </div>
                            )}
                            <span className="text-[11px] font-semibold text-[#c2410c]">
                              Terms: {(partner.resellerPaymentOptions || ['PREPAID']).join(', ')}
                            </span>
                          </div>
                        </td>
                        <td className={tdCls}>
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span className="text-xs font-bold text-[#059669] bg-[#ecfdf5] border border-[#a7f3d0] px-2 py-0.5 rounded-full">
                              {partner.liveProducts.length} / {partner.eligibleProducts.length} Live
                            </span>
                            {partner.liveProducts.slice(0, 2).map((p: any) => (
                              <span
                                key={p._id}
                                className="text-[10px] bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa] px-2 py-0.5 rounded-full font-semibold"
                              >
                                {p.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className={tdCls}>
                          {partner.joinedAt ? new Date(partner.joinedAt).toLocaleDateString() : '—'}
                        </td>
                        <td className={tdCls}>
                          <button
                            type="button"
                            onClick={() => openSupplierProductsModal(supObj, 'list')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-primary text-white text-xs font-bold border-none cursor-pointer hover:opacity-95"
                          >
                            <Tag size={13} /> Choose &amp; List Products
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeTab === 'discover' ? (
        filteredEligibleSuppliers.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-[#64748b]">
            <Building size={48} strokeWidth={1.5} />
            <h3 className="text-lg font-bold text-[#1e293b] m-0">No resell-eligible suppliers found</h3>
            <p className="text-sm m-0">Try changing your search or category filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEligibleSuppliers.map((sup) => {
              const supStatus = supplierStatusMap.get(sup._id)?.status;
              const isAccepted = acceptedIdSet.has(sup._id) || supStatus === 'APPROVED';
              const isPending = supStatus === 'PENDING';
              return (
                <div
                  key={sup._id}
                  className="bg-white rounded-[12px] border border-[#eef2f6] p-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors"
                >
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <div className="w-10 h-10 bg-[#fff7ed] rounded-[8px] flex items-center justify-center text-primary shrink-0">
                        <Building size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0f172a] m-0 truncate">{sup.businessName}</h3>
                        {(sup.city || sup.state) && (
                          <p className="text-xs text-[#64748b] m-0 mt-0.5 flex items-center gap-1">
                            <MapPin size={12} /> {[sup.city, sup.state].filter(Boolean).join(', ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {sup.categories.slice(0, 3).map((cat) => (
                        <span
                          key={cat}
                          className="text-[11px] bg-[#f8fafc] text-[#475569] border border-[#e2e8f0] px-2 py-0.5 rounded-full font-medium"
                        >
                          {cat}
                        </span>
                      ))}
                      {sup.categories.length > 3 && (
                        <span className="text-[11px] text-[#64748b] px-1">+{sup.categories.length - 3} more</span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#475569] flex items-center gap-1.5">
                      <Package size={14} className="text-primary" />
                      {sup.products.length} Resellable {sup.products.length === 1 ? 'Product' : 'Products'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#f1f5f9]">
                    <button
                      type="button"
                      onClick={() => openSupplierProductsModal(sup, isAccepted ? 'list' : 'preview')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-[8px] bg-[#f8fafc] text-[#334155] border border-[#e2e8f0] text-xs font-bold hover:bg-[#f1f5f9] cursor-pointer"
                    >
                      <Eye size={13} /> {isAccepted ? 'List Products' : 'View Products'}
                    </button>

                    {isAccepted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-[8px] bg-[#ecfdf5] text-[#065f46]">
                        <CheckCircle2 size={14} /> Partnered
                      </span>
                    ) : isPending ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-[8px] bg-[#fff7ed] text-[#c2410c]">
                        <Clock size={14} /> Request Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === sup._id}
                        onClick={() => handleSendSupplierRequest(sup._id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer border-none"
                      >
                        <Send size={13} />
                        {busyId === sup._id ? 'Sending...' : 'Send Request'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredPending.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-20 text-[#64748b]">
          <Clock size={48} strokeWidth={1.5} />
          <h3 className="text-lg font-bold text-[#1e293b] m-0">No pending requests</h3>
          <p className="text-sm m-0">Requests you send to suppliers will appear here until approved.</p>
        </div>
      ) : (
        <div className="bg-white rounded-[10px] border border-[#eef2f6] shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {['Supplier', 'Scope', 'Requested On', 'Status'].map((h) => (
                    <th key={h} className={thCls}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredPending.map((req: any) => (
                  <tr key={req._id} className="hover:bg-[#fafbfc]">
                    <td className={tdCls}>
                      <strong className="text-[#0f172a] text-sm">
                        {req.supplier?.businessName || 'Supplier'}
                      </strong>
                    </td>
                    <td className={tdCls}>
                      {req.isSupplierLevel ? (
                        <span className="text-xs font-semibold text-[#475569]">Full Resellable Catalog Partnership</span>
                      ) : (
                        req.product?.name || 'Product'
                      )}
                    </td>
                    <td className={tdCls}>
                      {req.requestedAt || req.createdAt
                        ? new Date(req.requestedAt || req.createdAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className={tdCls}>
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa]">
                        <Clock size={12} /> Pending Approval
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Supplier Products Modal (Preview OR List with MRP Cap Validation) */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#0f172a] m-0">
                  {selectedSupplier.businessName}
                </h3>
                <p className="text-xs text-[#64748b] m-0 mt-0.5">
                  {modalMode === 'list'
                    ? `Choose products to list live on your Dukaandar storefront (${selectedSupplier.products.length} resellable)`
                    : `Preview resell-eligible products (${selectedSupplier.products.length})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex flex-col gap-3">
              {selectedSupplier.products.map((prod: any) => {
                const listed = listedProductMap.get(String(prod._id));
                const isLive = listed && listed.visible !== false;
                const cap = getPriceCap(prod);
                const draftVal = Number(priceDrafts[prod._id] ?? prod.basePrice);
                const isOverCap = cap > 0 && draftVal > cap;
                const isUnderBase = draftVal < Number(prod.basePrice || 0);
                const cost = getProcurementCostSummary(prod);
                const marginRange = getEstimatedMarginRange(draftVal, cost);
                const inHandQty = Number(stockByProduct[String(prod._id)]?.inHandQty || 0);

                return (
                  <div
                    key={prod._id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 rounded-[12px] border ${
                      isLive ? 'border-[#a7f3d0] bg-[#f0fdf4]' : 'border-[#eef2f6] bg-[#fafbfc]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {prod.images?.[0] ? (
                        <img
                          src={prod.images[0]}
                          alt={prod.name}
                          className="w-14 h-14 rounded-[10px] object-cover shrink-0 border border-[#e2e8f0]"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-[10px] bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] shrink-0">
                          <Package size={20} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-sm font-bold text-[#0f172a] leading-snug">{prod.name}</strong>
                          {isLive && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#059669] text-white whitespace-nowrap shrink-0">
                              <CheckCircle2 size={11} /> Live on Storefront (₹{listed.sellingPrice})
                            </span>
                          )}
                          {inHandQty > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] whitespace-nowrap shrink-0">
                              In Stock: {inHandQty} {prod.unit || 'pcs'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748b] mt-1">
                          <span>
                            Fixed Cost (incl. {cost.gstRate}% GST):{' '}
                            <strong className="text-[#334155]">
                              {formatInr(cost.fixedInclGst)}/{prod.unit || 'unit'}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>{prod.mrp ? `MRP: ₹${prod.mrp.toLocaleString('en-IN')}` : `Max Allowed: ₹${cap.toLocaleString('en-IN')}`}</span>
                          <span>•</span>
                          <span>MOQ: {cost.resellerMoq}</span>
                        </div>
                      </div>
                    </div>

                    {modalMode === 'list' ? (
                      <div className="flex flex-col items-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#e2e8f0]/70">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#64748b]">
                          Your Price (incl. {cost.gstRate}% GST)
                        </span>
                        <div className="flex items-center justify-end gap-2.5">
                          <div>
                            <div className="flex items-center border border-[#cbd5e1] rounded-[8px] bg-white px-2.5 py-1.5">
                              <span className="text-xs text-[#64748b] mr-1">₹</span>
                              <input
                                type="number"
                                min={prod.basePrice || 1}
                                max={cap || undefined}
                                value={priceDrafts[prod._id] ?? ''}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({ ...prev, [prod._id]: e.target.value }))
                                }
                                className="w-20 text-sm font-bold text-[#0f172a] border-none outline-none bg-transparent"
                              />
                            </div>
                            {(isOverCap || isUnderBase) && (
                              <span className="text-[10px] text-[#dc2626] font-semibold block mt-0.5">
                                {isOverCap ? `Max ₹${cap}` : `Min ₹${prod.basePrice}`}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={busyId === prod._id || isOverCap || isUnderBase}
                            onClick={() => handleListProduct(prod)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 cursor-pointer border-none whitespace-nowrap"
                          >
                            {busyId === prod._id
                              ? 'Saving...'
                              : isLive
                              ? 'Update Price'
                              : isFreeSlotAvailable
                              ? 'List Free'
                              : `List (₹${listingQuota.extraListingFee})`}
                          </button>
                        </div>
                        <div className="text-[11px] text-right">
                          {isLive ? (
                            <span className="text-emerald-700 font-semibold">Already live (price update is free)</span>
                          ) : isFreeSlotAvailable ? (
                            <span className="text-emerald-700 font-semibold">
                              Free slot ({activeStorefrontCount}/{listingQuota.freeLimit} active used)
                            </span>
                          ) : (
                            <span className="text-amber-700 font-bold">
                              Free quota full ({activeStorefrontCount}/{listingQuota.freeLimit}) · ₹{listingQuota.extraListingFee} wallet fee applies
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-right text-[#64748b]">
                          <span>Incl. {cost.gstRate}% GST: {formatInr(marginRange.includedGst)}</span>
                          <span className="mx-1.5">•</span>
                          <span className={marginRange.fixedMargin >= 0 ? 'font-bold text-[#059669]' : 'font-bold text-[#d97706]'}>
                            Net Margin:{' '}
                            {`${marginRange.fixedMargin >= 0 ? '+' : '-'}${formatInr(Math.abs(marginRange.fixedMargin))}`}
                          </span>
                          <span className="block text-[10px] text-[#94a3b8]">
                            (vs Supplier {formatInr(cost.fixedInclGst)} incl. GST)
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-[#64748b] shrink-0">
                        {prod.category || 'Resellable'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResellerSupplierPartners;
