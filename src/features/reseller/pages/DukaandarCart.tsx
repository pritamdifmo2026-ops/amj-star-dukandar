import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Trash2, Minus, Plus, ArrowRight, Package, Store, ArrowLeft, AlertTriangle } from 'lucide-react';
import Navbar from '@/features/landing/components/Navbar';
import Footer from '@/features/landing/components/Footer';
import resellerService from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

const DukaandarCart: React.FC = () => {
  const navigate = useNavigate();
  const { items, totalCount, subtotal, updateQuantity, removeItem } = useDukaandarCart();
  const [liveStockMap, setLiveStockMap] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (items.length === 0) return;
    let cancelled = false;
    resellerService
      .getPublicMarketplace()
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, number> = {};
        for (const p of res.products || []) {
          map[p.partnershipId] = typeof p.stock === 'number' ? p.stock : 1;
        }
        setLiveStockMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [items.length]);

  const getItemIssue = (item: (typeof items)[0]) => {
    if (!liveStockMap) return null;
    const avail = liveStockMap[item.partnershipId];
    if (avail === undefined || avail <= 0) return 'Out of Stock — currently unavailable';
    if (item.quantity > avail) return `Only ${avail} ${item.unit || 'pcs'} available`;
    return null;
  };

  const hasUnavailableItem = items.some((item) => Boolean(getItemIssue(item)));

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748b] no-underline hover:text-[#0f172a] mb-1">
              <ArrowLeft size={14} /> Continue Shopping
            </Link>
            <h1 className="text-2xl font-extrabold text-[#0f172a] m-0 flex items-center gap-2">
              <ShoppingCart size={22} className="text-primary" /> Your Dukaandar Cart ({totalCount})
            </h1>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-16 text-center">
            <ShoppingCart size={48} className="mx-auto text-[#cbd5e1] mb-3" />
            <h2 className="text-lg font-bold text-[#0f172a] m-0 mb-1">Your cart is empty</h2>
            <p className="text-sm text-[#64748b] mb-5">Explore trusted Dukaandar stores and add products to your cart.</p>
            <Link
              to="/"
              className="inline-block px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold no-underline"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Cart Items */}
            <div className="lg:col-span-8 flex flex-col gap-3">
              {items.map((item) => {
                const issue = getItemIssue(item);
                const availQty = liveStockMap ? liveStockMap[item.partnershipId] : undefined;
                return (
                <div
                  key={item.partnershipId}
                  className={`bg-white rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm ${
                    issue ? 'border-red-300 bg-red-50/40' : 'border-[#e2e8f0]'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-20 h-20 rounded-lg object-cover border border-[#f1f5f9] shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] shrink-0">
                        <Package size={24} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/dukaandar/product/${item.partnershipId}`}
                        className="text-sm font-bold text-[#0f172a] no-underline hover:text-primary block truncate"
                      >
                        {item.name}
                      </Link>
                      <span className="text-xs text-[#64748b] inline-flex items-center gap-1 mt-0.5">
                        <Store size={12} /> {item.store.storeName}
                      </span>
                      <div className="text-sm font-extrabold text-[#0f172a] mt-1">
                        ₹{item.price.toLocaleString('en-IN')} <span className="text-xs font-normal text-[#64748b]">/ {item.unit}</span>
                      </div>
                      {issue && (
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-red-600 mt-1">
                          <AlertTriangle size={12} /> {issue}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#f1f5f9]">
                    <div className="flex items-center border border-[#cbd5e1] rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.partnershipId, item.quantity - 1)}
                        className="p-2 text-[#334155] hover:bg-[#f8fafc] border-none bg-transparent cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-10 text-center text-sm font-bold text-[#0f172a]">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={availQty !== undefined && item.quantity >= availQty}
                        onClick={() => updateQuantity(item.partnershipId, item.quantity + 1)}
                        className="p-2 text-[#334155] hover:bg-[#f8fafc] border-none bg-transparent cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <div className="text-right min-w-[85px]">
                      <span className="text-sm font-extrabold text-[#0f172a]">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.partnershipId)}
                      className="p-2 text-[#94a3b8] hover:text-[#dc2626] bg-transparent border-none cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>

            {/* Summary */}
            <div className="lg:col-span-4">
              <div className="bg-white rounded-xl border border-[#e2e8f0] p-6 shadow-sm sticky top-24">
                <h2 className="text-base font-extrabold text-[#0f172a] m-0 mb-4">Order Summary</h2>
                <div className="flex justify-between text-sm text-[#475569] mb-2">
                  <span>Items ({totalCount})</span>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm text-[#475569] mb-4">
                  <span>GST &amp; Taxes</span>
                  <span>Calculated at checkout</span>
                </div>
                <div className="border-t border-[#f1f5f9] pt-3 mb-5 flex justify-between text-base font-extrabold text-[#0f172a]">
                  <span>Estimated Subtotal</span>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                {hasUnavailableItem && (
                  <p className="text-xs font-semibold text-red-600 mb-3 m-0">
                    Remove out-of-stock or adjust unavailable items before checkout.
                  </p>
                )}
                <button
                  type="button"
                  disabled={hasUnavailableItem}
                  onClick={() => navigate('/dukaandar/checkout')}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white text-sm font-extrabold border-none cursor-pointer hover:opacity-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Proceed to Checkout <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default DukaandarCart;
