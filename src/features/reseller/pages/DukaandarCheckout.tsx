import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Store,
  Package,
  QrCode,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Navbar from '@/features/landing/components/Navbar';
import Footer from '@/features/landing/components/Footer';
import apiClient from '@/api/client';
import resellerService from '../services/reseller.service';
import { useDukaandarCart } from '../utils/dukaandarCart';

const DukaandarCheckout: React.FC = () => {
  const navigate = useNavigate();
  const { items, removeItemsByStore } = useDukaandarCart();

  // Group cart items by Dukaandar storeSlug
  const storeGroups = React.useMemo(() => {
    const map = new Map<string, { store: (typeof items)[0]['store']; items: typeof items; subtotal: number }>();
    for (const item of items) {
      const slug = item.store.storeSlug;
      if (!map.has(slug)) {
        map.set(slug, { store: item.store, items: [item], subtotal: item.price * item.quantity });
      } else {
        const g = map.get(slug)!;
        g.items.push(item);
        g.subtotal += item.price * item.quantity;
      }
    }
    return Array.from(map.values());
  }, [items]);

  const [selectedStoreSlug, setSelectedStoreSlug] = useState<string>('');
  useEffect(() => {
    if (storeGroups.length > 0 && !storeGroups.some((g) => g.store.storeSlug === selectedStoreSlug)) {
      setSelectedStoreSlug(storeGroups[0].store.storeSlug);
    }
  }, [storeGroups, selectedStoreSlug]);

  const activeGroup = storeGroups.find((g) => g.store.storeSlug === selectedStoreSlug) || storeGroups[0];
  const activeItems = activeGroup?.items || [];
  const activeSubtotal = activeGroup?.subtotal || 0;

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('NEW');
  const [addressForm, setAddressForm] = useState({
    name: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [paymentOption, setPaymentOption] = useState<'PREPAID' | 'COD' | 'CREDIT' | 'ADVANCE'>('PREPAID');
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrders, setConfirmedOrders] = useState<any[] | null>(null);

  const primaryStore = activeGroup?.store;
  const opts = primaryStore?.buyerPaymentOptions || { prepaid: true, cod: false };

  useEffect(() => {
    apiClient
      .get('/addresses')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.addresses || [];
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a: any) => a.isDefault) || list[0];
          setSelectedAddressId(def._id);
          setAddressForm({
            name: def.name || def.fullName || '',
            phone: def.phone || '',
            address: [def.addressLine1, def.addressLine2, def.street, def.address].filter(Boolean).join(', '),
            city: def.city || '',
            state: def.state || '',
            pincode: def.pincode || def.postalCode || '',
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectSaved = (id: string) => {
    setSelectedAddressId(id);
    if (id === 'NEW') return;
    const found = savedAddresses.find((a) => a._id === id);
    if (found) {
      setAddressForm({
        name: found.name || found.fullName || '',
        phone: found.phone || '',
        address: [found.addressLine1, found.addressLine2, found.street, found.address].filter(Boolean).join(', '),
        city: found.city || '',
        state: found.state || '',
        pincode: found.pincode || found.postalCode || '',
      });
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressForm.name.trim() || !addressForm.phone.trim() || !addressForm.address.trim() || !addressForm.city.trim() || !addressForm.pincode.trim()) {
      toast.error('Please complete your delivery address.');
      return;
    }
    setSubmitting(true);
    try {
      const placed: any[] = [];
      for (const item of activeItems) {
        const res = await resellerService.createStoreOrder(item.store.storeSlug, {
          partnershipId: item.partnershipId,
          quantity: item.quantity,
          selectedPaymentOption: paymentOption,
          ...(utrNumber.trim() || screenshotUrl
            ? { paymentProof: { utrNumber: utrNumber.trim() || undefined, screenshotUrl: screenshotUrl || undefined } }
            : {}),
          addressSnapshot: { ...addressForm },
        });
        placed.push(res.order || res);
      }
      if (primaryStore?.storeSlug) removeItemsByStore(primaryStore.storeSlug);
      setConfirmedOrders(placed);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not place order. Please sign in and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Blue Animated Order Confirmation Screen
  if (confirmedOrders) {
    return (
      <div className="min-h-screen flex flex-col bg-[#eff6ff]">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-[#bfdbfe] shadow-xl overflow-hidden text-center">
            <div className="bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] px-6 py-10 text-white">
              <div className="relative w-20 h-20 mx-auto mb-4 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-white/25 animate-ping" />
                <div className="relative w-16 h-16 rounded-full bg-white text-[#2563eb] flex items-center justify-center shadow-lg">
                  <CheckCircle2 size={38} strokeWidth={2.5} />
                </div>
              </div>
              <h1 className="text-2xl font-extrabold !text-white m-0">Order Confirmed!</h1>
              <p className="text-sm text-blue-100 mt-1.5 mb-0">
                Thank you for shopping with {primaryStore?.storeName || 'AMJSTAR Dukaandar'}.
              </p>
            </div>

            <div className="p-6 text-left flex flex-col gap-4">
              <div className="bg-[#f8fafc] rounded-xl p-4 border border-[#e2e8f0]">
                <span className="text-xs font-bold uppercase text-[#64748b] block mb-1">Order Reference</span>
                {confirmedOrders.map((ord, idx) => (
                  <div key={idx} className="text-sm font-extrabold text-[#0f172a]">
                    {ord.orderNumber || ord._id}
                  </div>
                ))}
                <span className="text-xs text-[#64748b] block mt-1">
                  Payment Mode: <strong>{paymentOption.replace('_', ' ')}</strong>
                </span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/profile?tab=orders')}
                  className="flex-1 py-3 rounded-xl bg-[#2563eb] text-white text-sm font-bold border-none cursor-pointer hover:bg-[#1d4ed8]"
                >
                  Track Order
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="flex-1 py-3 rounded-xl bg-white text-[#0f172a] border border-[#cbd5e1] text-sm font-bold cursor-pointer hover:bg-[#f8fafc]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        <Link to="/dukaandar/cart" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748b] no-underline hover:text-[#0f172a] mb-2">
          <ArrowLeft size={14} /> Back to Cart
        </Link>
        <h1 className="text-2xl font-extrabold text-[#0f172a] m-0 mb-6">Checkout</h1>

        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-12 text-center">
            <Package size={40} className="mx-auto text-[#94a3b8] mb-2" />
            <p className="text-sm text-[#64748b] mb-4">Your cart is empty.</p>
            <Link to="/" className="px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-bold no-underline">
              Browse Products
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 flex flex-col gap-5">
              {/* Multi-Dukaandar selector when cart has items from >1 store */}
              {storeGroups.length > 1 && (
                <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl p-4">
                  <p className="text-xs font-bold text-[#1e40af] m-0 mb-2">
                    Your cart has {items.length} products from {storeGroups.length} different Dukaandars. Select one Dukaandar to checkout now — remaining items stay in your cart for your next order:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {storeGroups.map((g) => (
                      <button
                        key={g.store.storeSlug}
                        type="button"
                        onClick={() => setSelectedStoreSlug(g.store.storeSlug)}
                        className={`px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                          g.store.storeSlug === activeGroup?.store.storeSlug
                            ? 'bg-[#2563eb] text-white border-[#2563eb]'
                            : 'bg-white text-[#0f172a] border-[#cbd5e1] hover:border-[#2563eb]'
                        }`}
                      >
                        {g.store.storeName} ({g.items.length} {g.items.length === 1 ? 'item' : 'items'} · ₹{g.subtotal.toLocaleString('en-IN')})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 1. Delivery Address */}
              <div className="bg-white rounded-xl border border-[#e2e8f0] p-6 shadow-sm">
                <h2 className="text-base font-extrabold text-[#0f172a] m-0 mb-4 flex items-center gap-2">
                  <MapPin size={18} className="text-primary" /> 1. Delivery Address
                </h2>

                {savedAddresses.length > 0 && (
                  <div className="mb-4">
                    <label className="text-xs font-bold text-[#475569] block mb-1.5">Saved Addresses</label>
                    <select
                      value={selectedAddressId}
                      onChange={(e) => handleSelectSaved(e.target.value)}
                      className="w-full px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm bg-white"
                    >
                      {savedAddresses.map((addr) => (
                        <option key={addr._id} value={addr._id}>
                          {[addr.label || addr.name, addr.addressLine1 || addr.address, addr.city, addr.pincode].filter(Boolean).join(' — ')}
                        </option>
                      ))}
                      <option value="NEW">+ Enter a new delivery address</option>
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Full Name *"
                    value={addressForm.name}
                    onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })}
                    className="px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                  />
                  <input
                    required
                    placeholder="Phone Number *"
                    value={addressForm.phone}
                    onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                    className="px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                  />
                  <input
                    required
                    placeholder="Street / Full Address *"
                    value={addressForm.address}
                    onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })}
                    className="sm:col-span-2 px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                  />
                  <input
                    required
                    placeholder="City *"
                    value={addressForm.city}
                    onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                    className="px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="State"
                      value={addressForm.state}
                      onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                      className="px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                    />
                    <input
                      required
                      placeholder="Pincode *"
                      value={addressForm.pincode}
                      onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                      className="px-3 py-2.5 border border-[#cbd5e1] rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Payment Method */}
              <div className="bg-white rounded-xl border border-[#e2e8f0] p-6 shadow-sm">
                <h2 className="text-base font-extrabold text-[#0f172a] m-0 mb-4 flex items-center gap-2">
                  <CreditCard size={18} className="text-primary" /> 2. Payment Method
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {opts.prepaid !== false && (
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 text-sm font-bold ${paymentOption === 'PREPAID' ? 'border-primary bg-[#fff7ed]' : 'border-[#e2e8f0]'}`}>
                      <input type="radio" name="payOpt" checked={paymentOption === 'PREPAID'} onChange={() => setPaymentOption('PREPAID')} />
                      Prepaid (Bank / QR)
                    </label>
                  )}
                  {opts.cod && (
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 text-sm font-bold ${paymentOption === 'COD' ? 'border-primary bg-[#fff7ed]' : 'border-[#e2e8f0]'}`}>
                      <input type="radio" name="payOpt" checked={paymentOption === 'COD'} onChange={() => setPaymentOption('COD')} />
                      Cash on Delivery (COD)
                    </label>
                  )}
                  {opts.creditEnabled && (
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 text-sm font-bold ${paymentOption === 'CREDIT' ? 'border-primary bg-[#fff7ed]' : 'border-[#e2e8f0]'}`}>
                      <input type="radio" name="payOpt" checked={paymentOption === 'CREDIT'} onChange={() => setPaymentOption('CREDIT')} />
                      Credit ({opts.creditDays || 7} days)
                    </label>
                  )}
                  {opts.advanceEnabled && (
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 text-sm font-bold ${paymentOption === 'ADVANCE' ? 'border-primary bg-[#fff7ed]' : 'border-[#e2e8f0]'}`}>
                      <input type="radio" name="payOpt" checked={paymentOption === 'ADVANCE'} onChange={() => setPaymentOption('ADVANCE')} />
                      Advance ({opts.advancePercent || 20}%)
                    </label>
                  )}
                </div>

                {(paymentOption === 'PREPAID' || paymentOption === 'ADVANCE') &&
                  (primaryStore?.paymentQrUrl || primaryStore?.bankDetails?.accountNumber) && (
                    <div className="bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="text-xs text-[#334155] flex flex-col gap-1">
                          <strong className="text-sm text-[#0f172a] flex items-center gap-1.5">
                            <Store size={14} className="text-primary" /> Pay {primaryStore.storeName} Directly
                          </strong>
                          {primaryStore.bankDetails?.bankName && <span>Bank: {primaryStore.bankDetails.bankName}</span>}
                          {primaryStore.bankDetails?.accountName && <span>A/C Name: {primaryStore.bankDetails.accountName}</span>}
                          {primaryStore.bankDetails?.accountNumber && <span>A/C No: <strong>{primaryStore.bankDetails.accountNumber}</strong></span>}
                          {primaryStore.bankDetails?.ifscCode && <span>IFSC: <strong>{primaryStore.bankDetails.ifscCode}</strong></span>}
                        </div>
                        {primaryStore.paymentQrUrl && (
                          <div className="text-center">
                            <img src={primaryStore.paymentQrUrl} alt="Payment QR" className="w-28 h-28 object-contain rounded-lg border border-[#e2e8f0] bg-white p-1" />
                            <span className="text-[10px] font-bold text-[#64748b] flex items-center justify-center gap-1 mt-1">
                              <QrCode size={10} /> Scan to Pay
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Optional UTR + Payment Screenshot Upload */}
                      <div className="border-t border-[#e2e8f0] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#475569] block mb-1">UTR / Transaction ID (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. 412345678901"
                            value={utrNumber}
                            onChange={(e) => setUtrNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-[#cbd5e1] rounded-lg text-xs bg-white"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#475569] block mb-1">Payment Screenshot (Optional)</label>
                          <div className="flex items-center gap-2">
                            <label className="px-3 py-2 rounded-lg bg-white border border-[#cbd5e1] text-xs font-bold text-[#0f172a] cursor-pointer hover:bg-[#f1f5f9]">
                              {uploadingProof ? 'Uploading...' : screenshotUrl ? 'Replace Screenshot' : 'Upload Screenshot'}
                              <input
                                type="file"
                                accept="image/*"
                                hidden
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setUploadingProof(true);
                                  try {
                                    const fd = new FormData();
                                    fd.append('image', file);
                                    const up = await apiClient.post('/upload/image', fd, {
                                      headers: { 'Content-Type': 'multipart/form-data' },
                                    });
                                    setScreenshotUrl(up.data?.url || up.data?.data?.url || '');
                                    toast.success('Payment screenshot uploaded');
                                  } catch {
                                    toast.error('Could not upload screenshot');
                                  } finally {
                                    setUploadingProof(false);
                                  }
                                }}
                              />
                            </label>
                            {screenshotUrl && (
                              <a href={screenshotUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-primary underline">
                                View
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-4">
              <div className="bg-white rounded-xl border border-[#e2e8f0] p-6 shadow-sm sticky top-24">
                <h2 className="text-base font-extrabold text-[#0f172a] m-0 mb-4">Order Summary</h2>
                <div className="flex flex-col gap-2.5 mb-4">
                  {activeItems.map((item) => (
                    <div key={item.partnershipId} className="flex justify-between text-xs text-[#334155]">
                      <span className="truncate pr-2">{item.name} × {item.quantity}</span>
                      <strong>₹{(item.price * item.quantity).toLocaleString('en-IN')}</strong>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#f1f5f9] pt-3 mb-5 flex justify-between text-base font-extrabold text-[#0f172a]">
                  <span>Subtotal (excl. GST)</span>
                  <span>₹{activeSubtotal.toLocaleString('en-IN')}</span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-[#2563eb] text-white text-sm font-extrabold border-none cursor-pointer hover:bg-[#1d4ed8] disabled:opacity-60 shadow-sm"
                >
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
                <p className="text-[11px] text-[#64748b] flex items-center justify-center gap-1 mt-3 mb-0">
                  <ShieldCheck size={13} className="text-[#059669]" /> Protected by AMJSTAR Dukaandar
                </p>
              </div>
            </div>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default DukaandarCheckout;
