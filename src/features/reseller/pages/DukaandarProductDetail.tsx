import React, { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  Store,
  MapPin,
  Package,
  ShieldCheck,
  Zap,
  CheckCircle2,
  Minus,
  Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '@/features/landing/components/Navbar';
import Footer from '@/features/landing/components/Footer';
import resellerService from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

const DukaandarProductDetail: React.FC = () => {
  const { partnershipId } = useParams<{ partnershipId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { totalCount, addItem } = useDukaandarCart();

  const [item, setItem] = useState<any>((location.state as any)?.item || null);
  const [loading, setLoading] = useState(!item);
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState<number>(item?.moq || 1);

  useEffect(() => {
    if (item) {
      setQty(item.moq || 1);
      return;
    }
    if (!partnershipId) return;
    setLoading(true);
    resellerService
      .getPublicMarketplace()
      .then((res) => {
        const found = (res.products || []).find((p: any) => p.partnershipId === partnershipId);
        if (found) {
          setItem(found);
          setQty(found.moq || 1);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [partnershipId, item]);

  const handleAddToCart = (goToCheckout = false) => {
    if (!item) return;
    const minQty = item.moq || 1;
    const finalQty = Math.max(minQty, qty);
    addItem({
      partnershipId: item.partnershipId,
      productId: item.productId || item.partnershipId,
      name: item.name,
      image: item.images?.[0],
      price: item.price,
      moq: minQty,
      unit: item.unit || 'pcs',
      category: item.category,
      gstRate: item.gstRate ?? 18,
      quantity: finalQty,
      store: {
        storeName: item.store.storeName,
        storeSlug: item.store.storeSlug,
        city: item.store.city,
        state: item.store.state,
        paymentQrUrl: item.store.paymentQrUrl,
        bankDetails: item.store.bankDetails,
        buyerPaymentOptions: item.store.buyerPaymentOptions,
      },
    });
    if (goToCheckout) {
      navigate('/dukaandar/checkout');
    } else {
      toast.success(`Added ${finalQty} ${item.unit || 'pcs'} to cart`);
    }
  };

  const images: string[] = item?.images?.length ? item.images : [];
  const opts = item?.store?.buyerPaymentOptions || {};

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#475569] hover:text-[#0f172a] bg-transparent border-none cursor-pointer"
          >
            <ArrowLeft size={16} /> Back to Marketplace
          </button>
          <Link
            to="/dukaandar/cart"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-[#e2e8f0] text-sm font-bold text-[#0f172a] no-underline hover:border-primary shadow-sm"
          >
            <ShoppingCart size={16} className="text-primary" />
            Cart
            {totalCount > 0 && (
              <span className="px-2 py-0.5 text-xs rounded-full bg-primary text-white">{totalCount}</span>
            )}
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-16 text-center text-sm text-[#64748b]">
            Loading product details...
          </div>
        ) : !item ? (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-16 text-center">
            <Package size={44} className="mx-auto text-[#94a3b8] mb-3" />
            <h2 className="text-lg font-bold text-[#0f172a] m-0 mb-1">Product Not Found</h2>
            <p className="text-sm text-[#64748b] mb-4">This product may no longer be listed.</p>
            <Link
              to="/"
              className="inline-block px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-bold no-underline"
            >
              Browse Dukaandar Marketplace
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left: Images */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="aspect-square rounded-xl border border-[#f1f5f9] bg-[#f8fafc] overflow-hidden flex items-center justify-center">
                {images[selectedImage] ? (
                  <img
                    src={images[selectedImage]}
                    alt={item.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Package size={56} className="text-[#cbd5e1]" />
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImage(idx)}
                      className={`w-16 h-16 rounded-lg border-2 overflow-hidden shrink-0 cursor-pointer bg-white ${
                        selectedImage === idx ? 'border-primary' : 'border-[#e2e8f0]'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Details & Actions */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748b]">
                <span className="px-2.5 py-0.5 rounded-full bg-[#f1f5f9] font-semibold text-[#334155]">
                  {item.category || 'General'}
                </span>
                <span className="inline-flex items-center gap-1 text-[#059669] font-semibold">
                  <ShieldCheck size={13} /> Verified Dukaandar
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] m-0">{item.name}</h1>

              <Link
                to={`/store/${item.store.storeSlug}`}
                className="inline-flex items-center gap-2 text-sm font-bold text-primary no-underline hover:underline w-fit"
              >
                <Store size={15} />
                {item.store.storeName}
                {(item.store.city || item.store.state) && (
                  <span className="text-xs font-normal text-[#64748b] inline-flex items-center gap-1">
                    <MapPin size={12} /> {[item.store.city, item.store.state].filter(Boolean).join(', ')}
                  </span>
                )}
              </Link>

              <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#0f172a]">
                    ₹{Number(item.price).toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm text-[#64748b]">/ {item.unit || 'unit'} (incl. {item.gstRate ?? 18}% GST)</span>
                </div>
                <p className="text-xs text-[#64748b] m-0 mt-1">
                  Minimum Order Quantity (MOQ): <strong>{item.moq || 1} {item.unit || 'pcs'}</strong>
                </p>
              </div>

              {item.description && (
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#64748b] m-0 mb-1.5">
                    Product Description
                  </h3>
                  <p className="text-sm text-[#334155] leading-relaxed m-0">{item.description}</p>
                </div>
              )}

              {/* Payment Options */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#64748b] m-0 mb-2">
                  Accepted Payment Methods
                </h3>
                <div className="flex flex-wrap gap-2">
                  {opts.prepaid !== false && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#ecfdf5] text-[#065f46] border border-[#a7f3d0]">
                      <CheckCircle2 size={12} /> Prepaid (Bank / QR)
                    </span>
                  )}
                  {opts.cod && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
                      <CheckCircle2 size={12} /> Cash on Delivery
                    </span>
                  )}
                  {opts.credit?.enabled && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
                      <CheckCircle2 size={12} /> Credit ({opts.credit.days || 7} days)
                    </span>
                  )}
                  {opts.advance?.enabled && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#f3e8ff] text-[#6b21a8] border border-[#e9d5ff]">
                      <CheckCircle2 size={12} /> Advance ({opts.advance.percent || 20}%)
                    </span>
                  )}
                </div>
              </div>

              {/* Quantity & CTAs */}
              <div className="pt-2 border-t border-[#f1f5f9] flex flex-wrap items-center gap-4">
                <div className="flex items-center border border-[#cbd5e1] rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(item.moq || 1, q - 1))}
                    className="p-2.5 text-[#334155] hover:bg-[#f8fafc] border-none bg-transparent cursor-pointer"
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    type="number"
                    min={item.moq || 1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(item.moq || 1, Number(e.target.value) || 1))}
                    className="w-16 text-center text-sm font-bold text-[#0f172a] border-none outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    className="p-2.5 text-[#334155] hover:bg-[#f8fafc] border-none bg-transparent cursor-pointer"
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddToCart(false)}
                  className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-primary text-primary bg-white text-sm font-extrabold hover:bg-[#fff7ed] cursor-pointer"
                >
                  <ShoppingCart size={17} /> Add to Cart
                </button>

                <button
                  type="button"
                  onClick={() => handleAddToCart(true)}
                  className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-white text-sm font-extrabold hover:opacity-95 border-none cursor-pointer shadow-sm"
                >
                  <Zap size={17} /> Buy Now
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

export default DukaandarProductDetail;
