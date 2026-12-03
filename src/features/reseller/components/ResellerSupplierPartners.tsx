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
} from 'lucide-react';
import resellerService from '../services/reseller.service';
import apiClient from '@/api/client';

const thCls =
  'text-left px-4 py-3.5 text-[#94a3b8] text-[0.7rem] font-extrabold uppercase tracking-[0.1em] border-b border-[#f1f5f9]';
const tdCls = 'px-4 py-4 border-b border-[#f8fafc] text-sm text-[#334155]';

type PartnerTab = 'accepted' | 'discover' | 'pending';

interface EligibleSupplier {
  _id: string;
  businessName: string;
  city?: string;
  state?: string;
  categories: string[];
  products: any[];
}

const ResellerSupplierPartners: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PartnerTab>('accepted');
  const [requests, setRequests] = useState<any[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSupplier, setSelectedSupplier] = useState<EligibleSupplier | null>(null);
  const [requestingProductId, setRequestingProductId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reqData, catRes] = await Promise.all([
        resellerService.getRequests(),
        apiClient.get('/partnership/catalog'),
      ]);
      setRequests(reqData.requests || []);
      setCatalogProducts(catRes.data?.products || []);
    } catch (err: any) {
      console.error('Failed to load supplier partnerships data', err);
      setFeedback({ type: 'error', message: err?.response?.data?.message || 'Failed to load suppliers.' });
    } finally {
      setLoading(false);
    }
  };

  // Map productId -> request status ('APPROVED' | 'PENDING' | 'REJECTED')
  const requestStatusByProduct = useMemo(() => {
    const map = new Map<string, string>();
    requests.forEach((r: any) => {
      const pid = r.product?._id || r.productId;
      if (pid) map.set(String(pid), r.status);
    });
    return map;
  }, [requests]);

  // Tab 1: Accepted Partners
  const acceptedPartners = useMemo(() => {
    const approved = requests.filter((r: any) => r.status === 'APPROVED' && r.supplier && r.product);
    const supplierMap = new Map<string, any>();
    approved.forEach((req: any) => {
      const sid = String(req.supplier._id);
      if (!supplierMap.has(sid)) {
        supplierMap.set(sid, {
          ...req.supplier,
          products: [req.product.name],
          joinedAt: req.respondedAt || req.createdAt,
        });
      } else {
        const existing = supplierMap.get(sid);
        if (!existing.products.includes(req.product.name)) {
          existing.products.push(req.product.name);
        }
      }
    });
    return Array.from(supplierMap.values());
  }, [requests]);

  // Tab 2: All Resell-Eligible Suppliers grouped from getResellableCatalog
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

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    eligibleSuppliers.forEach((s) => s.categories.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [eligibleSuppliers]);

  // Tab 3: Pending Requests
  const pendingRequests = useMemo(
    () => requests.filter((r: any) => r.status === 'PENDING'),
    [requests]
  );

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

  const handleSendRequest = async (productId: string) => {
    setRequestingProductId(productId);
    setFeedback(null);
    try {
      await resellerService.requestProduct(productId);
      setFeedback({ type: 'success', message: 'Partnership request sent to supplier!' });
      const reqData = await resellerService.getRequests();
      setRequests(reqData.requests || []);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Could not send partnership request.',
      });
    } finally {
      setRequestingProductId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-start gap-4 mb-5 max-md:flex-col">
        <div>
          <h2 className="text-2xl font-extrabold text-[#0f172a] m-0 mb-1">Supplier Partnerships</h2>
          <p className="text-sm text-[#64748b] m-0">
            Manage accepted partners, discover resell-eligible suppliers, and track pending requests.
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
          <button type="button" onClick={() => setFeedback(null)} className="text-current opacity-70 hover:opacity-100">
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
                : 'Switch to "Request New" to browse resell-eligible suppliers and send requests.'}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-[10px] border border-[#eef2f6] shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    {['Supplier', 'Contact Info', 'Approved Products', 'Partner Since', 'Actions'].map((h) => (
                      <th key={h} className={thCls}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredAccepted.map((partner) => (
                    <tr key={partner._id} className="hover:bg-[#fafbfc]">
                      <td className={tdCls}>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#fff7ed] rounded-[8px] flex items-center justify-center text-primary shrink-0">
                            <Building size={18} />
                          </div>
                          <div>
                            <strong className="text-[#0f172a] block text-sm">{partner.businessName}</strong>
                            <p className="text-xs text-[#64748b] m-0">
                              {partner.userId?.name || 'Authorized Supplier'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={tdCls}>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                            <Phone size={12} /> {partner.phone || 'N/A'}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-[#475569]">
                            <Mail size={12} /> {partner.userId?.email || 'N/A'}
                          </div>
                        </div>
                      </td>
                      <td className={tdCls}>
                        <div className="flex flex-wrap gap-1.5">
                          {partner.products.map((p: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-[10px] bg-[#fff7ed] text-[#c2410c] border border-[#fed7aa] px-2 py-0.5 rounded-full font-semibold"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className={tdCls}>{new Date(partner.joinedAt).toLocaleDateString()}</td>
                      <td className={tdCls}>
                        <a
                          href={`tel:${partner.phone}`}
                          className="flex items-center gap-1.5 text-xs font-bold text-primary no-underline hover:underline"
                        >
                          <Phone size={13} /> Call Supplier
                        </a>
                      </td>
                    </tr>
                  ))}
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
            {filteredEligibleSuppliers.map((sup) => (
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

                  <div className="flex flex-wrap gap-1.5 mb-3">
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
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#f1f5f9]">
                  <span className="text-xs font-semibold text-[#475569] flex items-center gap-1.5">
                    <Package size={14} className="text-primary" />
                    {sup.products.length} Resellable {sup.products.length === 1 ? 'Product' : 'Products'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSupplier(sup)}
                    className="px-3.5 py-2 rounded-[8px] bg-primary text-white text-xs font-bold hover:opacity-95 transition-opacity cursor-pointer border-none"
                  >
                    View Products
                  </button>
                </div>
              </div>
            ))}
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
                  {['Supplier', 'Product', 'Requested On', 'Status'].map((h) => (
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
                    <td className={tdCls}>{req.product?.name || 'Product'}</td>
                    <td className={tdCls}>
                      {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : '—'}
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

      {/* Supplier Products Modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-[#f1f5f9] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#0f172a] m-0">
                  {selectedSupplier.businessName}
                </h3>
                <p className="text-xs text-[#64748b] m-0 mt-0.5">
                  Resell-eligible products ({selectedSupplier.products.length})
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
                const status = requestStatusByProduct.get(String(prod._id));
                return (
                  <div
                    key={prod._id}
                    className="flex items-center justify-between gap-4 p-3.5 rounded-[10px] border border-[#eef2f6] bg-[#fafbfc]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {prod.images?.[0] ? (
                        <img
                          src={prod.images[0]}
                          alt={prod.name}
                          className="w-12 h-12 rounded-[8px] object-cover shrink-0 border border-[#e2e8f0]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-[8px] bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] shrink-0">
                          <Package size={18} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <strong className="text-sm text-[#0f172a] block truncate">{prod.name}</strong>
                        <span className="text-xs text-[#64748b]">
                          {prod.category || 'General'} • ₹{prod.basePrice?.toLocaleString('en-IN')}/{prod.unit || 'unit'} • MOQ: {prod.resellerMoq || prod.moq || 1}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {status === 'APPROVED' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-[8px] bg-[#ecfdf5] text-[#065f46]">
                          <CheckCircle2 size={14} /> Approved
                        </span>
                      ) : status === 'PENDING' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-[8px] bg-[#fff7ed] text-[#c2410c]">
                          <Clock size={14} /> Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={requestingProductId === prod._id}
                          onClick={() => handleSendRequest(prod._id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 cursor-pointer border-none"
                        >
                          <Send size={13} />
                          {requestingProductId === prod._id ? 'Sending...' : 'Send Request'}
                        </button>
                      )}
                    </div>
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
