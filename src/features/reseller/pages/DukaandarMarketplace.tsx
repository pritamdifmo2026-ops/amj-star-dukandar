import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShoppingBag, ShoppingCart, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import MainLayout from '@/shared/layout/MainLayout';
import BannerSlider from '@/features/landing/components/BannerSlider';
import resellerService from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

type MarketplaceItem = Awaited<ReturnType<typeof resellerService.getPublicMarketplace>>['products'][number];
type SortKey = 'newest' | 'price_asc' | 'price_desc';

const DukaandarMarketplace: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSearch = (searchParams.get('search') || '').trim().toLowerCase();
  const urlCategory = (searchParams.get('category') || '').trim();
  const { addItem } = useDukaandarCart();
  const [products, setProducts] = useState<MarketplaceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState(urlCategory || 'All');
  const [sortBy, setSortBy] = useState<SortKey>('newest');

  useEffect(() => {
    setActiveCategory(urlCategory || 'All');
  }, [urlCategory]);

  useEffect(() => {
    resellerService
      .getPublicMarketplace()
      .then((mkt) => {
        setProducts(mkt.products || []);
        setCategories(mkt.categories || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const catOk = activeCategory === 'All' || (p.category || 'General') === activeCategory;
      const searchOk =
        !urlSearch ||
        p.name.toLowerCase().includes(urlSearch) ||
        (p.category || '').toLowerCase().includes(urlSearch);
      return catOk && searchOk;
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === 'price_desc') return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    return list;
  }, [products, activeCategory, sortBy, urlSearch]);

  const handleCardAction = (item: MarketplaceItem, goToCheckout: boolean) => {
    const minQty = item.moq || 1;
    addItem({
      partnershipId: item.partnershipId,
      productId: item.partnershipId,
      name: item.name,
      image: item.images?.[0],
      price: item.price,
      moq: minQty,
      unit: item.unit || 'pcs',
      category: item.category,
      gstRate: item.gstRate ?? 18,
      quantity: minQty,
      store: item.store,
    });
    if (goToCheckout) {
      navigate('/dukaandar/checkout');
    } else {
      toast.success(`Added ${minQty} ${item.unit || 'pcs'} to cart`);
    }
  };

  return (
    <MainLayout>
      <div className="flex-1 bg-[#f8fafc] pb-8">
        {/* Main-site Promotional Banner Slider */}
        <BannerSlider />

        {/* Template 3: Category Tabs + Sort Bar */}
        <section className="bg-white border-y border-slate-200 sticky top-0 z-10 mt-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-5 overflow-x-auto">
              {['All', ...categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`py-3.5 text-xs sm:text-sm font-bold border-b-2 whitespace-nowrap bg-transparent cursor-pointer transition-colors ${
                    activeCategory === cat
                      ? 'border-primary text-primary'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 outline-none focus:border-primary shrink-0"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </section>

        {/* Product Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
          <div className="mb-3 text-xs font-semibold text-slate-500">
            {loading ? 'Loading products...' : `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}`}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-72 bg-white rounded-lg border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 py-14 px-4 text-center">
              <ShoppingBag size={36} className="mx-auto text-slate-300 mb-2" />
              <h2 className="text-base font-bold text-slate-900 m-0">No products found</h2>
              <p className="text-xs text-slate-500 m-0 mt-1">Try another category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filtered.map((item) => (
                <div
                  key={item.partnershipId}
                  className="bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                >
                  <Link
                    to={`/dukaandar/product/${item.partnershipId}`}
                    state={{ item }}
                    className="aspect-square bg-slate-50 border-b border-slate-100 overflow-hidden block"
                  >
                    {item.images?.[0] ? (
                      <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <ShoppingBag size={32} />
                      </div>
                    )}
                  </Link>

                  <div className="p-3 sm:p-4 flex flex-col flex-1 gap-1.5">
                    <Link
                      to={`/dukaandar/product/${item.partnershipId}`}
                      state={{ item }}
                      className="text-xs sm:text-sm font-bold text-slate-900 m-0 line-clamp-2 no-underline hover:text-primary block"
                    >
                      {item.name}
                    </Link>

                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <div>
                        <span className="text-base sm:text-lg font-extrabold text-slate-900">
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-slate-500"> / {item.unit || 'unit'}</span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        MOQ {item.moq || 1}
                      </span>
                    </div>

                    <div className="mt-auto pt-2.5 flex gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => handleCardAction(item, false)}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2 rounded-md border border-slate-300 bg-white text-slate-900 text-[11px] sm:text-xs font-bold cursor-pointer hover:border-primary hover:text-primary whitespace-nowrap"
                      >
                        <ShoppingCart size={13} className="shrink-0" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCardAction(item, true)}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-1.5 sm:px-2 rounded-md border-none bg-primary text-white text-[11px] sm:text-xs font-bold cursor-pointer hover:opacity-95 whitespace-nowrap"
                      >
                        <Zap size={13} className="shrink-0" /> Buy Now
                      </button>
                    </div>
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
