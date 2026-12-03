import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, Store, ShoppingBag, CheckCircle2, X, MapPin, CreditCard, ArrowRight, ShoppingCart } from 'lucide-react';
import MainLayout from '@/shared/layout/MainLayout';
import resellerService, { type BuyerPaymentOptions } from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

type MarketplaceItem = Awaited<ReturnType<typeof resellerService.getPublicMarketplace>>['products'][number];

function buildPaymentChoices(opts?: BuyerPaymentOptions) {
  const bpo = opts || { prepaid: true, cod: true, creditEnabled: false, creditDays: 7, advanceEnabled: false, advancePercent: 20 };
  const list: Array<{ key: 'PREPAID' | 'COD' | 'CREDIT' | 'ADVANCE'; label: string }> = [];
  if (bpo.prepaid !== false) list.push({ key: 'PREPAID', label: 'Prepaid' });
  if (bpo.cod !== false) list.push({ key: 'COD', label: 'Cash on Delivery (COD)' });
  if (bpo.creditEnabled) list.push({ key: 'CREDIT', label: `Credit (${bpo.creditDays || 7} days)` });
  if (bpo.advanceEnabled) list.push({ key: 'ADVANCE', label: `Advance (${bpo.advancePercent || 20}%)` });
  if (list.length === 0) list.push({ key: 'PREPAID', label: 'Prepaid' });
  return list;
}

const DukaandarMarketplace: React.FC = () => {
  const { totalCount: cartCount } = useDukaandarCart();
  const [products, setProducts] = useState<MarketplaceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(t);
  }, [search]);

  // Checkout Modal State
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [selectedPay, setSelectedPay] = useState<'PREPAID' | 'COD' | 'CREDIT' | 'ADVANCE'>('PREPAID');
  const [addr, setAddr] = useState({ name: '', phone: '', address: '', city: '', state: '', pincode: '' });
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderSuccessNo, setOrderSuccessNo] = useState('');

  useEffect(() => {
    resellerService.getPublicMarketplace()
      .then((res) => {
        setProducts(res.products || []);
        setCategories(res.categories || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      const qOk = !q || `${p.name} ${p.category || ''} ${p.store.storeName}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, debouncedSearch, activeCategory]);

  const openBuy = (item: MarketplaceItem) => {
    const choices = buildPaymentChoices(item.store.buyerPaymentOptions);
    setSelectedItem(item);
    setOrderQty(1);
    setSelectedPay(choices[0].key);
    setOrderError('');
    setOrderSuccessNo('');
  };

  const placeOrder = async () => {
    if (!selectedItem) return;
    setOrderError('');
    if (!addr.name.trim() || !addr.phone.trim() || !addr.address.trim() || !addr.city.trim()) {
      setOrderError('Please enter your name, phone, delivery address, and city.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await resellerService.createStoreOrder(selectedItem.store.storeSlug, {
        partnershipId: selectedItem.partnershipId,
        quantity: Math.max(1, orderQty),
        selectedPaymentOption: selectedPay,
        addressSnapshot: addr,
      });
      setOrderSuccessNo(res?.orderNumber || res?.orderId || 'Confirmed');
    } catch (err: any) {
      if (err?.response?.status === 401) {
        setOrderError('Please sign in or create a Buyer account to place an order.');
      } else {
        setOrderError(err?.response?.data?.message || 'Could not place order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="min-h-screen bg-[#f8fafc]">
        {/* Hero / Search Header */}
        <div className="bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white py-10 px-4">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/10 border border-white/20 px-3 py-1 rounded-full mb-3">
                <Store size={12} /> AMJSTAR Dukaandar Marketplace
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold !text-white m-0">Shop Directly from Trusted Dukaandars</h1>
              <p className="text-sm text-slate-300 mt-1.5 mb-0">
                Fixed prices, transparent payment options (Prepaid, COD, Credit &amp; Advance), direct delivery.
              </p>
            </div>
            <div className="w-full md:w-[420px] flex flex-col gap-2">
              <div className="relative">
                <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products, categories, or Dukaandar stores..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-slate-900 bg-white border-none outline-none shadow-lg"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1">
                <Link to="/register?mode=buyer" className="text-amber-300 font-bold no-underline hover:underline">
                  Create Buyer Account →
                </Link>
                <Link to="/dukaandar/cart" className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-slate-900 font-bold no-underline hover:bg-amber-50">
                  <ShoppingCart size={13} className="text-primary" /> Cart ({cartCount})
                </Link>
                <Link to="/register?mode=reseller" className="text-slate-200 font-semibold no-underline hover:underline">
                  Become a Dukaandar →
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6">
          {/* Category Pills */}
          {categories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
              {['All', ...categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer transition-all ${
                    activeCategory === cat
                      ? 'bg-[#e65c00] text-white border-[#e65c00]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <ShoppingBag size={40} className="text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-extrabold text-slate-800 m-0">No Dukaandar products found</h3>
              <p className="text-xs text-slate-500 mt-1">Try another search keyword or category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filtered.map((item) => {
                const choices = buildPaymentChoices(item.store.buyerPaymentOptions);
                return (
                  <div
                    key={item.partnershipId}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col hover:shadow-lg transition-all"
                  >
                    <Link
                      to={`/dukaandar/product/${item.partnershipId}`}
                      state={{ item }}
                      className="aspect-[4/3] bg-slate-100 relative overflow-hidden block"
                    >
                      {item.images?.[0] ? (
                        <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <ShoppingBag size={32} />
                        </div>
                      )}
                      {item.category && (
                        <span className="absolute top-2 left-2 text-[10px] font-bold bg-white/90 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200">
                          {item.category}
                        </span>
                      )}
                    </Link>
                    <div className="p-3.5 flex flex-col flex-1 gap-2">
                      <div>
                        <Link
                          to={`/dukaandar/product/${item.partnershipId}`}
                          state={{ item }}
                          className="text-sm font-bold text-slate-900 m-0 line-clamp-2 no-underline hover:text-primary block"
                        >
                          {item.name}
                        </Link>
                        <Link
                          to={`/store/${item.store.storeSlug}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e65c00] no-underline hover:underline mt-1"
                        >
                          <Store size={11} /> {item.store.storeName}
                          {item.store.city && (
                            <span className="text-slate-400 font-normal inline-flex items-center gap-0.5">
                              · <MapPin size={9} /> {item.store.city}
                            </span>
                          )}
                        </Link>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {choices.map((c) => (
                          <span key={c.key} className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                            {c.label}
                          </span>
                        ))}
                      </div>
                      <div className="mt-auto pt-2 flex items-center justify-between border-t border-slate-100">
                        <div>
                          <span className="text-base font-extrabold text-slate-900">
                            ₹{(item.price || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-1">/ {item.unit || 'pc'}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBuy(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#e65c00] text-white border-none cursor-pointer hover:opacity-90"
                        >
                          Buy Now <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Buyer Checkout Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => !submitting && setSelectedItem(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-extrabold text-gray-900 m-0">Order from {selectedItem.store.storeName}</h3>
                <span className="text-xs text-gray-500">
                  {selectedItem.name} · ₹{selectedItem.price.toLocaleString('en-IN')}/{selectedItem.unit || 'pc'}
                </span>
              </div>
              <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg border-none bg-transparent cursor-pointer" onClick={() => setSelectedItem(null)}>
                <X size={18} />
              </button>
            </div>

            {orderSuccessNo ? (
              <div className="p-8 text-center flex flex-col items-center gap-3">
                <CheckCircle2 size={44} className="text-green-600" />
                <h4 className="text-lg font-extrabold text-gray-900 m-0">Order Placed!</h4>
                <p className="text-sm text-gray-600 m-0">
                  Order <strong>{orderSuccessNo}</strong> has been sent to <strong>{selectedItem.store.storeName}</strong>.
                </p>
                <div className="flex gap-2 mt-2">
                  <Link to="/profile?tab=orders" className="px-4 py-2 rounded-lg text-xs font-bold bg-[#0f172a] text-white no-underline">
                    View My Orders
                  </Link>
                  <button onClick={() => setSelectedItem(null)} className="px-4 py-2 rounded-lg text-xs font-bold bg-[#e65c00] text-white border-none cursor-pointer">
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 flex flex-col gap-3 max-h-[78vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-600 block mb-1">Quantity *</label>
                    <input
                      type="number"
                      min={1}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                    />
                  </div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2 flex flex-col justify-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Order Total</span>
                    <span className="text-sm font-extrabold text-slate-900">
                      ₹{(selectedItem.price * orderQty).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Payment Options offered by this Dukaandar */}
                <div>
                  <label className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
                    <CreditCard size={12} /> Payment Option Accepted by {selectedItem.store.storeName}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {buildPaymentChoices(selectedItem.store.buyerPaymentOptions).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSelectedPay(opt.key)}
                        className={`px-3 py-2 rounded-lg text-xs font-bold border text-left cursor-pointer transition-colors ${
                          selectedPay === opt.key
                            ? 'bg-orange-50 border-[#e65c00] text-[#c2410c]'
                            : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {(selectedPay === 'PREPAID' || selectedPay === 'ADVANCE') && (selectedItem.store.bankDetails?.accountNumber || selectedItem.store.paymentQrUrl) && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                    {selectedItem.store.paymentQrUrl && (
                      <a href={selectedItem.store.paymentQrUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                        <img src={selectedItem.store.paymentQrUrl} alt="Dukaandar Payment QR" className="w-20 h-20 object-contain bg-white border border-slate-200 rounded-lg p-1" />
                      </a>
                    )}
                    <div className="text-[11px] text-slate-700 leading-relaxed min-w-0">
                      <p className="font-extrabold text-slate-900 m-0 mb-0.5">Pay {selectedItem.store.storeName} Directly</p>
                      {selectedItem.store.bankDetails?.accountNumber && (
                        <>
                          <div><strong>Bank:</strong> {selectedItem.store.bankDetails.bankName} · <strong>Name:</strong> {selectedItem.store.bankDetails.accountName}</div>
                          <div><strong>A/C:</strong> {selectedItem.store.bankDetails.accountNumber} · <strong>IFSC:</strong> {selectedItem.store.bankDetails.ifscCode}</div>
                        </>
                      )}
                      {selectedItem.store.paymentQrUrl && <div className="text-[#c2410c] font-semibold">Or scan the QR code to pay</div>}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <input type="text" value={addr.name} onChange={(e) => setAddr((a) => ({ ...a, name: e.target.value }))} placeholder="Full Name *" className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  <input type="tel" value={addr.phone} onChange={(e) => setAddr((a) => ({ ...a, phone: e.target.value }))} placeholder="Phone *" className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <input type="text" value={addr.address} onChange={(e) => setAddr((a) => ({ ...a, address: e.target.value }))} placeholder="Delivery Address *" className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                <div className="grid grid-cols-3 gap-2">
                  <input type="text" value={addr.city} onChange={(e) => setAddr((a) => ({ ...a, city: e.target.value }))} placeholder="City *" className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  <input type="text" value={addr.state} onChange={(e) => setAddr((a) => ({ ...a, state: e.target.value }))} placeholder="State" className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  <input type="text" value={addr.pincode} onChange={(e) => setAddr((a) => ({ ...a, pincode: e.target.value }))} placeholder="Pincode" className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>

                {orderError && <div className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{orderError}</div>}

                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg text-sm font-bold text-white bg-[#e65c00] border-none cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  );
};

export default DukaandarMarketplace;
