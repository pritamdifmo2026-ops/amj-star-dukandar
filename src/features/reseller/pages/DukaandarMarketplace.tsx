import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, Store, ShoppingBag, MapPin, ShoppingCart } from 'lucide-react';
import MainLayout from '@/shared/layout/MainLayout';
import { useAppSelector } from '@/store/hooks';
import resellerService from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

type MarketplaceItem = Awaited<ReturnType<typeof resellerService.getPublicMarketplace>>['products'][number];

function paymentSummaryText(opts?: MarketplaceItem['store']['buyerPaymentOptions']): string {
  const bpo = opts || { prepaid: true, cod: true, creditEnabled: false, creditDays: 7, advanceEnabled: false, advancePercent: 20 };
  const parts: string[] = [];
  if (bpo.prepaid !== false) parts.push('Prepaid');
  if (bpo.cod !== false) parts.push('COD');
  if (bpo.creditEnabled) parts.push(`Credit (${bpo.creditDays || 7}d)`);
  if (bpo.advanceEnabled) parts.push(`Advance (${bpo.advancePercent || 20}%)`);
  return parts.length > 0 ? parts.join(' · ') : 'Prepaid';
}

const DukaandarMarketplace: React.FC = () => {
  const { isAuthenticated, user } = useAppSelector((s) => s.auth);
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

  useEffect(() => {
    resellerService
      .getPublicMarketplace()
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
      const catOk = activeCategory === 'All' || (p.category || 'General') === activeCategory;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        p.store.storeName.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [products, debouncedSearch, activeCategory]);

  return (
    <MainLayout>
      <div className="min-h-screen bg-[#f8fafc] pb-12">
        {/* Clean Marketplace Header Bar */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 m-0">
                  AMJSTAR Dukaandar
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 m-0 mt-1">
                  Order directly from verified Dukaandar stores at fixed prices.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <Link
                  to="/dukaandar/cart"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 no-underline hover:border-primary"
                >
                  <ShoppingCart size={15} className="text-primary" />
                  Cart ({cartCount})
                </Link>
                {isAuthenticated ? (
                  <Link
                    to={user?.role === 'reseller' ? '/reseller/dashboard' : '/profile?tab=orders'}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 text-white no-underline hover:bg-slate-800"
                  >
                    {user?.role === 'reseller' ? 'Reseller Dashboard' : 'My Orders'}
                  </Link>
                ) : (
                  <>
                    <Link to="/register?mode=buyer" className="text-primary no-underline hover:underline">
                      Buyer Sign Up
                    </Link>
                    <span className="text-slate-300">|</span>
                    <Link to="/register?mode=reseller" className="text-slate-700 no-underline hover:underline">
                      Sell on Dukaandar
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative max-w-2xl w-full">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products, categories, or Dukaandar stores..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg text-sm text-slate-900 bg-slate-50 border border-slate-300 outline-none focus:bg-white focus:border-primary"
              />
            </div>
          </div>

          {/* Category Tabs */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-5 overflow-x-auto border-t border-slate-100">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`py-3 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap bg-transparent cursor-pointer transition-colors ${
                  activeCategory === cat
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Product Catalog */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-slate-500">
              {loading ? 'Loading products...' : `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'} available`}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-72 bg-white rounded-lg border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 py-14 px-4 text-center">
              <ShoppingBag size={36} className="mx-auto text-slate-300 mb-2" />
              <h2 className="text-base font-bold text-slate-900 m-0">No products found</h2>
              <p className="text-xs text-slate-500 m-0 mt-1">Try another search keyword or category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map((item) => (
                <div
                  key={item.partnershipId}
                  className="bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col hover:border-slate-300 hover:shadow-sm transition-all"
                >
                  <Link
                    to={`/dukaandar/product/${item.partnershipId}`}
                    state={{ item }}
                    className="aspect-[4/3] bg-slate-50 border-b border-slate-100 overflow-hidden block"
                  >
                    {item.images?.[0] ? (
                      <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <ShoppingBag size={32} />
                      </div>
                    )}
                  </Link>

                  <div className="p-4 flex flex-col flex-1 gap-2">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      {item.category || 'General'}
                    </div>

                    <Link
                      to={`/dukaandar/product/${item.partnershipId}`}
                      state={{ item }}
                      className="text-sm font-bold text-slate-900 m-0 line-clamp-2 no-underline hover:text-primary block"
                    >
                      {item.name}
                    </Link>

                    <Link
                      to={`/store/${item.store.storeSlug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 no-underline hover:text-primary w-fit"
                    >
                      <Store size={12} />
                      <span className="truncate">{item.store.storeName}</span>
                      {item.store.city && (
                        <span className="text-slate-400 inline-flex items-center gap-0.5">
                          · <MapPin size={10} /> {item.store.city}
                        </span>
                      )}
                    </Link>

                    <div className="mt-1 pt-2 border-t border-slate-100 flex items-baseline justify-between gap-2">
                      <div>
                        <span className="text-lg font-extrabold text-slate-900">
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-slate-500"> / {item.unit || 'unit'}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500">
                        MOQ: {item.moq || 1}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500">
                      {paymentSummaryText(item.store.buyerPaymentOptions)}
                    </div>

                    <Link
                      to={`/dukaandar/product/${item.partnershipId}`}
                      state={{ item }}
                      className="mt-auto block text-center py-2 rounded-lg bg-primary text-white text-xs font-bold no-underline hover:opacity-95"
                    >
                      View &amp; Buy
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </MainLayout>
  );
};

export default DukaandarMarketplace;
