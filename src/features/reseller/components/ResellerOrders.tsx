import React, { useState, useEffect } from 'react';
import { ShoppingBag, Search, Package, Truck, CheckCircle2, Clock, XCircle, FileText, X, Phone, Mail, IndianRupee, ArrowRightLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '@/api/client';
import Button from '@/shared/components/ui/Button';
import resellerService from '../services/reseller.service';
import OrderManage from '@/features/buyer/components/OrderManage';

interface ResellerOrder {
  _id: string;
  orderNumber: string;
  orderLeg?: 'STANDARD' | 'RESELLER_LEG2' | 'RESELLER_LEG1';
  buyerId?: { _id: string; name?: string; phone?: string; email?: string };
  supplierId?: { _id: string; name?: string; companyName?: string };
  linkedLeg1OrderId?: { _id: string; orderNumber: string; status: string; totalAmount?: number; trackingId?: string; courierName?: string };
  linkedLeg2OrderId?: { _id: string; orderNumber: string; status: string; totalAmount?: number };
  items: Array<{ name: string; quantity: number; price: number; unit?: string; productId?: string; gstRate?: number; gstIncluded?: boolean }>;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  resellerCommissionPercent?: number;
  resellerSelectedPaymentOption?: string;
  platformFee?: number;
  status: string;
  paymentStatus?: string;
  poNumber?: string;
  poUrl?: string;
  trackingId?: string;
  courierName?: string;
  snapshot?: Record<string, any>;
  createdAt: string;
  dispatchedAt?: string;
  completedAt?: string;
}

const STATUS_META: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  pending_approval:       { label: 'Awaiting Acceptance', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: <Clock size={13} /> },
  pending:                { label: 'Processing', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: <Clock size={13} /> },
  processing:             { label: 'Processing', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: <Clock size={13} /> },
  paid:                   { label: 'Processing', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: <Clock size={13} /> },
  packed:                 { label: 'Packed', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: <Package size={13} /> },
  shipped:                { label: 'Shipped', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: <Truck size={13} /> },
  dispatched:             { label: 'Shipped', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: <Truck size={13} /> },
  awaiting_confirmation:  { label: 'Delivered', cls: 'bg-teal-50 text-teal-700 border-teal-200', icon: <CheckCircle2 size={13} /> },
  completed:              { label: 'Completed', cls: 'bg-green-50 text-green-700 border-green-200', icon: <CheckCircle2 size={13} /> },
  disputed:               { label: 'Return Requested', cls: 'bg-red-50 text-red-700 border-red-200', icon: <XCircle size={13} /> },
  cancelled:              { label: 'Cancelled', cls: 'bg-gray-100 text-gray-600 border-gray-200', icon: <XCircle size={13} /> },
};

const statusMeta = (status: string) => STATUS_META[status] || { label: status, cls: 'bg-gray-100 text-gray-600 border-gray-200', icon: <Clock size={13} /> };

const TIMELINE_STEPS = ['pending', 'packed', 'dispatched', 'awaiting_confirmation', 'completed'];
const TIMELINE_LABELS: Record<string, string> = {
  pending: 'Order Placed', packed: 'Packed', dispatched: 'Shipped',
  awaiting_confirmation: 'Delivered', completed: 'Completed',
};

const ResellerOrders: React.FC = () => {
  const [orders, setOrders] = useState<ResellerOrder[]>([]);
  const [procurementOrders, setProcurementOrders] = useState<ResellerOrder[]>([]);
  const [stockByProduct, setStockByProduct] = useState<Record<string, any>>({});
  const [activeLegTab, setActiveLegTab] = useState<'leg2' | 'leg1'>('leg2');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<ResellerOrder | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // 1-Click Leg 1 Procurement Modal
  const [procureTarget, setProcureTarget] = useState<ResellerOrder | null>(null);
  const [procureQty, setProcureQty] = useState(1);
  const [procurePayOpt, setProcurePayOpt] = useState('PREPAID');
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('PROFILE_DEFAULT');

  // Full Main-Site Dispute / Courier Management view
  const [managedOrder, setManagedOrder] = useState<any | null>(null);

  // Ship modal state
  const [shipCourier, setShipCourier] = useState('');
  const [shipTracking, setShipTracking] = useState('');

  useEffect(() => { fetchOrders(); }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await resellerService.getOrders();
      setOrders(data.orders || []);
      setProcurementOrders(data.procurementOrders || []);
      setStockByProduct(data.stockByProduct || {});
    } catch (err) { console.error('Failed to fetch reseller orders', err); }
    finally { setLoading(false); }
  };

  const handleAcceptLeg2 = async (order: ResellerOrder) => {
    setActionLoading(true);
    try {
      const res = await resellerService.acceptLeg2Order(order._id);
      toast.success(res.message || 'Order accepted & retail commission frozen');
      await fetchOrders();
      setSelected(res.order || null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not accept order');
    } finally { setActionLoading(false); }
  };

  const handleRejectLeg2 = async (order: ResellerOrder) => {
    setActionLoading(true);
    try {
      await resellerService.rejectLeg2Order(order._id);
      toast.success('Order rejected');
      await fetchOrders();
      setSelected(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not reject order');
    } finally { setActionLoading(false); }
  };

  const handleLeg2Status = async (order: ResellerOrder, status: 'packed' | 'shipped' | 'awaiting_confirmation') => {
    setActionLoading(true);
    try {
      const res = await resellerService.updateLeg2OrderStatus(order._id, {
        status,
        ...(status === 'shipped' ? { courierName: shipCourier, trackingId: shipTracking } : {}),
      });
      toast.success(`Order marked as ${status.replace('_', ' ')}`);
      await fetchOrders();
      setSelected(res.order || null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update status');
    } finally { setActionLoading(false); }
  };

  const handleApproveReturn = async (order: ResellerOrder) => {
    setActionLoading(true);
    try {
      const res = await resellerService.handleLeg2Return(order._id, { action: 'approve_return' });
      toast.success(res.message || 'Return approved & commission unfrozen');
      await fetchOrders();
      setSelected(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to approve return');
    } finally { setActionLoading(false); }
  };

  const openProcureModal = async (order: ResellerOrder) => {
    const moq = Math.max(1, Number(order.snapshot?.resellerMoq || 1));
    const orderedQty = Number(order.items?.[0]?.quantity || 1);
    const allocated = Number(order.snapshot?.stockAllocatedQty || 0);
    const shortfall = typeof order.snapshot?.stockShortfallQty === 'number'
      ? Math.max(0, order.snapshot.stockShortfallQty)
      : Math.max(0, orderedQty - allocated);
    if (shortfall <= 0) {
      toast.success('This buyer order is already covered from your tracked in-hand inventory.');
      return;
    }
    const opts: string[] = order.snapshot?.resellerPaymentOptions || [];
    setProcureQty(Math.max(moq, shortfall));
    setProcurePayOpt(opts[0] || 'PREPAID');
    setProcureTarget(order);
    try {
      const addrRes = await apiClient.get('/addresses');
      const list = Array.isArray(addrRes.data) ? addrRes.data : (addrRes.data?.addresses || []);
      setSavedAddresses(list);
      const def = list.find((a: any) => a.isDefault) || list[0];
      setSelectedAddressId(def?._id || 'PROFILE_DEFAULT');
    } catch {
      setSavedAddresses([]);
      setSelectedAddressId('PROFILE_DEFAULT');
    }
  };

  const submitProcurement = async () => {
    if (!procureTarget) return;
    const productId = procureTarget.snapshot?.productId || procureTarget.items?.[0]?.productId;
    if (!productId) {
      toast.error('Product reference missing for procurement');
      return;
    }
    const chosenAddr = savedAddresses.find((a) => a._id === selectedAddressId);
    const shippingAddress = chosenAddr
      ? {
          name: chosenAddr.name || chosenAddr.fullName || 'Reseller Store',
          phone: chosenAddr.phone || '',
          address: [chosenAddr.addressLine1, chosenAddr.addressLine2, chosenAddr.street, chosenAddr.address].filter(Boolean).join(', '),
          city: chosenAddr.city || '',
          state: chosenAddr.state || '',
          pincode: chosenAddr.pincode || chosenAddr.postalCode || '',
          country: chosenAddr.country || 'India',
        }
      : undefined;
    setActionLoading(true);
    try {
      const res = await resellerService.procureLeg1Order({
        productId: String(productId),
        quantity: procureQty,
        selectedPaymentOption: procurePayOpt,
        leg2OrderId: procureTarget._id,
        ...(shippingAddress ? { shippingAddress } : {}),
      });
      toast.success(res.message || 'Supplier procurement order placed (Ship-to-Reseller)');
      setProcureTarget(null);
      setSelected(null);
      await fetchOrders();
      setActiveLegTab('leg1');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to place procurement order');
    } finally { setActionLoading(false); }
  };

  const confirmLeg1Delivery = async (order: ResellerOrder) => {
    setActionLoading(true);
    try {
      await apiClient.patch(`/orders/${order._id}/confirm-delivery`, { condition: 'good' });
      toast.success('Delivery confirmed & supplier commission released');
      await fetchOrders();
      setSelected(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not confirm delivery');
    } finally { setActionLoading(false); }
  };

  const downloadInvoice = async (order: ResellerOrder) => {
    setDownloading(true);
    try {
      const res = await apiClient.get(`/order/${order._id}/po-download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.poNumber || order.orderNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Invoice download failed', err);
      alert('Could not download the invoice. Please try again.');
    } finally { setDownloading(false); }
  };

  const openManageOrder = async (order: ResellerOrder) => {
    try {
      const res = await apiClient.get(`/orders/${order._id}`);
      const fullOrder = res.data?.data || res.data?.order || order;
      setSelected(null);
      setManagedOrder(fullOrder);
    } catch {
      setSelected(null);
      setManagedOrder(order);
    }
  };

  const activeList = activeLegTab === 'leg2' ? orders : procurementOrders;
  const filtered = activeList.filter(o => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term ||
      o.orderNumber?.toLowerCase().includes(term) ||
      o.buyerId?.name?.toLowerCase().includes(term) ||
      o.supplierId?.companyName?.toLowerCase().includes(term) ||
      o.items?.some(i => i.name?.toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = orders.filter(o => !['completed', 'cancelled'].includes(o.status)).length;
  const totalValue = orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + (o.totalAmount || 0), 0);

  const timelineIndex = (status: string) => {
    if (status === 'paid') return 0;
    const idx = TIMELINE_STEPS.indexOf(status);
    return idx === -1 ? 0 : idx;
  };

  if (managedOrder) {
    return (
      <OrderManage
        order={managedOrder}
        isSupplier={managedOrder.orderLeg === 'RESELLER_LEG2'}
        isOwnShipping={managedOrder.orderLeg === 'RESELLER_LEG2'}
        allowedMethods={['refund', 'replacement']}
        onBack={() => setManagedOrder(null)}
        onRefresh={async () => {
          await fetchOrders();
          try {
            const res = await apiClient.get(`/orders/${managedOrder._id}`);
            if (res.data?.data) setManagedOrder(res.data.data);
          } catch {}
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center max-sm:flex-col max-sm:items-start max-sm:gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#0f172a] m-0 mb-1">Customer Orders</h2>
          <p className="text-sm text-[#64748b] m-0">Orders placed by buyers through your storefront.</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search orders..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="appearance-none px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="pending">Processing</option>
            <option value="packed">Packed</option>
            <option value="dispatched">Shipped</option>
            <option value="awaiting_confirmation">Delivered</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Customer & Supplier Order Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveLegTab('leg2')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold border-none cursor-pointer transition-colors ${activeLegTab === 'leg2' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          Customer Orders · {orders.length}
        </button>
        <button
          type="button"
          onClick={() => setActiveLegTab('leg1')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold border-none cursor-pointer transition-colors ${activeLegTab === 'leg1' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          Supplier Orders · {procurementOrders.length}
        </button>
      </div>

      {/* Summary cards */}
      {(() => {
        const totalInHandUnits = Object.values(stockByProduct || {}).reduce(
          (sum: number, item: any) => sum + Number(item?.inHandQty || 0),
          0
        );
        return (
          <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {[
              { label: 'Total Orders', val: String(orders.length), icon: <ShoppingBag size={20} />, cls: 'bg-blue-100 text-blue-800' },
              { label: 'Active Orders', val: String(activeCount), icon: <Truck size={20} />, cls: 'bg-amber-100 text-amber-800' },
              { label: 'Total Order Value', val: `₹${totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: <IndianRupee size={20} />, cls: 'bg-green-100 text-green-800' },
              { label: 'Tracked Inventory', val: `${totalInHandUnits} units`, icon: <ArrowRightLeft size={20} />, cls: 'bg-indigo-100 text-indigo-800' },
            ].map(stat => (
              <div key={stat.label} className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">{stat.label}</p>
                  <p className="text-2xl font-extrabold text-gray-900">{stat.val}</p>
                </div>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${stat.cls}`}>{stat.icon}</div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Orders table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
              <tr>
                <th className="px-6 py-4">Order</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Items</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-gray-500">Loading orders...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-gray-500">
                    <div className="flex flex-col items-center gap-3">
                      <ShoppingBag size={36} className="text-gray-300" />
                      <p className="font-semibold text-gray-700 m-0">No orders yet</p>
                      <p className="text-xs m-0">Orders placed via your storefront will appear here.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(order => {
                  const meta = statusMeta(order.status);
                  return (
                    <tr key={order._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-bold text-gray-900 block">{order.orderNumber}</span>
                        {order.poNumber && <span className="text-[11px] text-gray-500">PO: {order.poNumber}</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-semibold text-gray-800 block">{order.buyerId?.name || 'Customer'}</span>
                        {order.buyerId?.phone && <span className="text-xs text-gray-500">{order.buyerId.phone}</span>}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-gray-700 block truncate max-w-[200px]">{order.items?.[0]?.name}</span>
                        {order.items?.length > 1 && <span className="text-xs text-gray-500">+{order.items.length - 1} more</span>}
                      </td>
                      <td className="px-6 py-4 font-bold text-gray-900 whitespace-nowrap">₹{order.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.cls}`}>
                          {meta.icon} {meta.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-500 whitespace-nowrap">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {order.orderLeg === 'RESELLER_LEG2' && order.status === 'pending_approval' && (
                            <button
                              type="button"
                              onClick={() => handleAcceptLeg2(order)}
                              disabled={actionLoading}
                              className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-primary text-white border-none cursor-pointer hover:opacity-90"
                            >
                              Accept
                            </button>
                          )}
                          {order.orderLeg === 'RESELLER_LEG2' && ['processing', 'packed'].includes(order.status) && !order.linkedLeg1OrderId && (() => {
                            const ordQty = Number(order.items?.[0]?.quantity || 0);
                            const allocQty = Number(order.snapshot?.stockAllocatedQty || 0);
                            const gap = typeof order.snapshot?.stockShortfallQty === 'number'
                              ? Math.max(0, order.snapshot.stockShortfallQty)
                              : Math.max(0, ordQty - allocQty);
                            if (gap <= 0) {
                              return (
                                <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#ecfdf5] text-[#059669] border border-[#bbf7d0]">
                                  In-Hand Stock
                                </span>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => openProcureModal(order)}
                                className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] cursor-pointer hover:bg-[#dbeafe]"
                              >
                                Order from Supplier
                              </button>
                            );
                          })()}
                          <button
                            onClick={() => setSelected(order)}
                            className="text-xs font-bold text-primary bg-none border-none cursor-pointer hover:underline"
                          >
                            View Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order detail drawer/modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b border-gray-100 z-10">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900 m-0">{selected.orderNumber}</h3>
                <span className="text-xs text-gray-500">
                  Placed {new Date(selected.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg border-none bg-transparent cursor-pointer" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-6">
              {/* Status timeline */}
              {!['cancelled', 'disputed'].includes(selected.status) ? (
                <div className="flex items-center">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const reached = idx <= timelineIndex(selected.status);
                    return (
                      <React.Fragment key={step}>
                        <div className="flex flex-col items-center gap-1.5 min-w-[64px]">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${reached ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400'}`}>
                            {reached ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                          </div>
                          <span className={`text-[10px] font-bold text-center ${reached ? 'text-gray-900' : 'text-gray-400'}`}>{TIMELINE_LABELS[step]}</span>
                        </div>
                        {idx < TIMELINE_STEPS.length - 1 && (
                          <div className={`flex-1 h-0.5 mb-5 ${idx < timelineIndex(selected.status) ? 'bg-primary' : 'bg-gray-200'}`} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className={`px-4 py-3 rounded-lg border text-sm font-semibold ${statusMeta(selected.status).cls}`}>
                  This order is {statusMeta(selected.status).label.toLowerCase()}.
                </div>
              )}

              {/* Tracking */}
              {selected.trackingId && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800">
                  <strong>Shipment:</strong> {selected.courierName || 'Courier'} — Tracking ID <strong>{selected.trackingId}</strong>
                </div>
              )}

              {/* Parties */}
              <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                <div className="border border-gray-100 rounded-xl p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 m-0 mb-2">Customer</p>
                  <p className="font-bold text-gray-900 m-0 mb-1">{selected.buyerId?.name || 'Customer'}</p>
                  {selected.buyerId?.phone && <p className="text-xs text-gray-600 m-0 flex items-center gap-1.5"><Phone size={11} /> {selected.buyerId.phone}</p>}
                  {selected.buyerId?.email && <p className="text-xs text-gray-600 m-0 flex items-center gap-1.5 mt-0.5"><Mail size={11} /> {selected.buyerId.email}</p>}
                </div>
                <div className="border border-gray-100 rounded-xl p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 m-0 mb-2">Fulfilled By (Supplier)</p>
                  <p className="font-bold text-gray-900 m-0">{selected.supplierId?.companyName || selected.supplierId?.name || 'Supplier'}</p>
                </div>
              </div>

              {/* Items */}
              <div className="border border-gray-100 rounded-xl overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 text-gray-600 text-xs font-bold">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3 text-center">Qty</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selected.items?.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-3 font-semibold text-gray-800">{item.name}</td>
                        <td className="px-4 py-3 text-center text-gray-600">{item.quantity} {item.unit || ''}</td>
                        <td className="px-4 py-3 text-right text-gray-600">₹{item.price?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="px-4 py-3 text-right font-bold text-gray-900">₹{(item.price * item.quantity)?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td colSpan={3} className="px-4 py-2 text-right text-xs text-gray-500">Taxable Subtotal</td>
                      <td className="px-4 py-2 text-right font-semibold text-gray-800">₹{selected.subtotal?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                    {(() => {
                      const snap = selected.snapshot || {};
                      const gstRate = Number(snap.gstRate ?? 18);
                      const gstAmount = Number(snap.gstAmount ?? Math.max(0, (selected.totalAmount || 0) - (selected.subtotal || 0) - (selected.shippingCost || 0)));
                      const gstType = snap.gstType;
                      if (gstType === 'CGST_SGST' || (snap.cgstAmount > 0 || snap.sgstAmount > 0)) {
                        const halfRate = Math.round((gstRate / 2) * 100) / 100;
                        const cgst = Number(snap.cgstAmount ?? gstAmount / 2);
                        const sgst = Number(snap.sgstAmount ?? gstAmount - cgst);
                        return (
                          <>
                            <tr>
                              <td colSpan={3} className="px-4 py-1.5 text-right text-xs text-gray-500">CGST ({halfRate}%)</td>
                              <td className="px-4 py-1.5 text-right font-semibold text-gray-800">₹{cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                            <tr>
                              <td colSpan={3} className="px-4 py-1.5 text-right text-xs text-gray-500">SGST ({halfRate}%)</td>
                              <td className="px-4 py-1.5 text-right font-semibold text-gray-800">₹{sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          </>
                        );
                      }
                      const igst = Number(snap.igstAmount ?? gstAmount);
                      return (
                        <tr>
                          <td colSpan={3} className="px-4 py-1.5 text-right text-xs text-gray-500">IGST ({gstRate}%)</td>
                          <td className="px-4 py-1.5 text-right font-semibold text-gray-800">₹{igst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      );
                    })()}
                    {selected.shippingCost > 0 && (
                      <tr>
                        <td colSpan={3} className="px-4 py-2 text-right text-xs text-gray-500">Shipping</td>
                        <td className="px-4 py-2 text-right font-semibold text-gray-800">₹{selected.shippingCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    )}
                    <tr className="border-t border-gray-200">
                      <td colSpan={3} className="px-4 py-3 text-right text-sm font-bold text-gray-900">Total (incl. GST)</td>
                      <td className="px-4 py-3 text-right text-base font-extrabold text-primary">₹{selected.totalAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Buyer Direct Payment Proof (UTR + Screenshot for Prepaid/Advance) */}
              {selected.snapshot?.paymentProof && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-emerald-900">
                    <strong className="block mb-0.5">Buyer Payment Proof Submitted</strong>
                    {selected.snapshot.paymentProof.utrNumber && (
                      <span>UTR / Ref: <strong>{selected.snapshot.paymentProof.utrNumber}</strong></span>
                    )}
                  </div>
                  {selected.snapshot.paymentProof.screenshotUrl && (
                    <a
                      href={selected.snapshot.paymentProof.screenshotUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-emerald-700 underline"
                    >
                      View Payment Screenshot
                    </a>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col gap-3 pt-2 border-t border-gray-100">
                {selected.orderLeg === 'RESELLER_LEG2' && selected.status === 'pending_approval' && (
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => handleAcceptLeg2(selected)} disabled={actionLoading} className="flex-1">
                      Accept &amp; Freeze Retail Commission
                    </Button>
                    <Button variant="outline" onClick={() => handleRejectLeg2(selected)} disabled={actionLoading}>
                      Reject Order
                    </Button>
                  </div>
                )}

                {selected.orderLeg === 'RESELLER_LEG2' && ['processing', 'packed', 'shipped'].includes(selected.status) && (() => {
                  const prodKey = String(selected.snapshot?.productId || selected.items?.[0]?.productId || '');
                  const orderQty = Number(selected.items?.[0]?.quantity || 0);
                  const allocQty = Number(selected.snapshot?.stockAllocatedQty || 0);
                  const shortfall = typeof selected.snapshot?.stockShortfallQty === 'number'
                    ? Math.max(0, selected.snapshot.stockShortfallQty)
                    : Math.max(0, orderQty - allocQty);
                  const inHandQty = Number(stockByProduct[prodKey]?.inHandQty || 0);
                  const fulfilledFromStock = shortfall <= 0 || selected.snapshot?.stockFulfillmentSource === 'IN_HAND_STOCK';
                  const actualProfit = selected.snapshot?.actualProfit;
                  const actualCost = selected.snapshot?.actualTotalCostInclGst;
                  return (
                  <div className="flex flex-col gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-700">2-Leg Fulfillment Actions</span>
                        <span className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                          Tracked Surplus Stock: {inHandQty} {selected.items?.[0]?.unit || 'pcs'}
                        </span>
                      </div>
                      {!selected.linkedLeg1OrderId ? (
                        fulfilledFromStock ? (
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                            Covered by Tracked Inventory (No Supplier Order Needed)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openProcureModal(selected)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] cursor-pointer hover:bg-[#dbeafe]"
                          >
                            <ArrowRightLeft size={13} /> Procure Exact Qty ({Math.max(shortfall, Number(selected.snapshot?.resellerMoq || 1))})
                          </button>
                        )
                      ) : selected.linkedLeg1OrderId?.orderNumber ? (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                          Supplier Order: {selected.linkedLeg1OrderId.orderNumber} ({selected.linkedLeg1OrderId.status})
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                          Supplier Order Placed
                        </span>
                      )}
                    </div>
                    {(selected.snapshot?.stockFulfillmentSource === 'IN_HAND_STOCK' || selected.snapshot?.stockFulfillmentSource === 'LINKED_LEG1_BATCH' || actualProfit !== undefined) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-3 py-2">
                        <span>
                          FIFO Batch Cost (incl. GST): <strong>₹{Number(actualCost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </span>
                        {actualProfit !== undefined && (
                          <span>
                            Actual Net Profit: <strong className={actualProfit >= 0 ? 'text-emerald-700' : 'text-amber-700'}>
                              {actualProfit >= 0 ? `+₹${actualProfit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `-₹${Math.abs(actualProfit).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            </strong>
                          </span>
                        )}
                      </div>
                    )}
                    {selected.status === 'processing' && (
                      <Button onClick={() => handleLeg2Status(selected, 'packed')} disabled={actionLoading} className="w-fit">
                        Mark Packed
                      </Button>
                    )}
                    {selected.status === 'packed' && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <input type="text" placeholder="Courier Name" value={shipCourier} onChange={e => setShipCourier(e.target.value)} className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs" />
                        <input type="text" placeholder="Tracking ID" value={shipTracking} onChange={e => setShipTracking(e.target.value)} className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs" />
                        <Button onClick={() => handleLeg2Status(selected, 'shipped')} disabled={actionLoading}>
                          Mark Shipped
                        </Button>
                      </div>
                    )}
                    {selected.status === 'shipped' && (
                      <Button onClick={() => handleLeg2Status(selected, 'awaiting_confirmation')} disabled={actionLoading} className="w-fit">
                        Mark Delivered (Await Buyer Confirm)
                      </Button>
                    )}
                  </div>
                  );
                })()}

                {selected.orderLeg === 'RESELLER_LEG2' && selected.status === 'disputed' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-red-50 border border-red-200 rounded-xl p-3">
                    <span className="text-xs font-semibold text-red-700">
                      Buyer raised a dispute/return on this order (handled directly by your Dukaandar store — no return to supplier).
                    </span>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => openManageOrder(selected)}>
                        Open Full Dispute &amp; Courier Flow
                      </Button>
                      <Button onClick={() => handleApproveReturn(selected)} disabled={actionLoading}>
                        Quick Approve Return
                      </Button>
                    </div>
                  </div>
                )}

                {['shipped', 'dispatched', 'awaiting_confirmation'].includes(selected.status) ||
                (selected.orderLeg === 'RESELLER_LEG1' && selected.status === 'disputed') ? (
                  <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <span className="text-xs font-medium text-slate-700">
                      {selected.orderLeg === 'RESELLER_LEG1'
                        ? selected.status === 'awaiting_confirmation'
                          ? 'Delivered — 72-hour window active to confirm or raise a dispute with Supplier.'
                          : 'Need to report damaged/missing goods or raise/track a dispute with Supplier?'
                        : selected.status === 'awaiting_confirmation'
                          ? 'Delivered — Buyer has 72 hours to confirm delivery or request return/dispute.'
                          : 'Manage Buyer courier details or handle any post-delivery issue:'}
                    </span>
                    <Button variant="outline" onClick={() => openManageOrder(selected)}>
                      {selected.orderLeg === 'RESELLER_LEG1' ? 'Raise / Manage Dispute' : 'Manage Order & Disputes'}
                    </Button>
                  </div>
                ) : selected.status === 'completed' ? (
                  <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                    <span className="text-xs font-medium text-emerald-800">
                      Order completed — 72-hour return &amp; dispute window is closed.
                    </span>
                    <Button variant="outline" onClick={() => openManageOrder(selected)}>
                      View Order Summary
                    </Button>
                  </div>
                ) : null}

                {selected.orderLeg === 'RESELLER_LEG1' && selected.status === 'awaiting_confirmation' && (
                  <div className="flex items-center justify-between gap-3 bg-teal-50 border border-teal-200 rounded-xl p-3">
                    <span className="text-xs font-semibold text-teal-800">Supplier marked this Ship-to-Reseller order as delivered (auto-completes in 72h).</span>
                    <Button onClick={() => confirmLeg1Delivery(selected)} disabled={actionLoading}>
                      Confirm Delivery (Release Supplier Fee)
                    </Button>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>
                  {(selected.poNumber || selected.poUrl) && (
                    <Button onClick={() => downloadInvoice(selected)} disabled={downloading} className="flex items-center gap-2">
                      <FileText size={16} /> {downloading ? 'Downloading...' : 'Download Invoice'}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Leg 1 Procurement Modal */}
      {procureTarget && (
        <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4" onClick={() => !actionLoading && setProcureTarget(null)}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-gray-900 m-0">Order from Supplier</h3>
              <button type="button" onClick={() => setProcureTarget(null)} className="bg-transparent border-none text-gray-400 cursor-pointer"><X size={18} /></button>
            </div>
            <p className="text-xs text-gray-600 mb-4 m-0">
              Procure <strong>{procureTarget.items?.[0]?.name}</strong> from supplier with <strong>Ship-to-Reseller</strong> delivery. Supplier wallet commission is frozen independently.
            </p>
            {(() => {
              const moq = Math.max(1, Number(procureTarget.snapshot?.resellerMoq || 1));
              const orderedQty = Number(procureTarget.items?.[0]?.quantity || 1);
              const allocated = Number(procureTarget.snapshot?.stockAllocatedQty || 0);
              const shortfall = typeof procureTarget.snapshot?.stockShortfallQty === 'number'
                ? Math.max(0, procureTarget.snapshot.stockShortfallQty)
                : Math.max(0, orderedQty - allocated);
              const exactRequiredQty = Math.max(moq, shortfall);
              const surplusQty = Math.max(0, exactRequiredQty - shortfall);
              const unitPrice = Number(procureTarget.snapshot?.basePrice || 0);
              const payOpts: string[] = procureTarget.snapshot?.resellerPaymentOptions?.length
                ? procureTarget.snapshot.resellerPaymentOptions
                : ['PREPAID'];
              return (
                <div className="flex flex-col gap-3">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 text-xs text-amber-950 space-y-1">
                    <div className="flex justify-between">
                      <span>Buyer Shortfall Needed:</span>
                      <strong>{shortfall} {procureTarget.items?.[0]?.unit || 'pcs'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Seller MOQ:</span>
                      <strong>{moq} {procureTarget.items?.[0]?.unit || 'pcs'}</strong>
                    </div>
                    {surplusQty > 0 && (
                      <div className="text-[11px] text-amber-800 pt-1 border-t border-amber-200">
                        Extra <strong>{surplusQty} {procureTarget.items?.[0]?.unit || 'pcs'}</strong> (due to MOQ) will be tracked automatically in your inventory for future buyer orders.
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-gray-600 block mb-1">Exact Procurement Qty</label>
                      <input
                        type="number"
                        value={exactRequiredQty}
                        readOnly
                        disabled
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-bold bg-slate-100 text-slate-700 cursor-not-allowed"
                      />
                    </div>
                    <div className="bg-slate-50 rounded-lg px-3 py-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        Fixed Unit Price
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">₹{unitPrice.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-600 block mb-1">Supplier Payment Option</label>
                    <select value={procurePayOpt} onChange={e => setProcurePayOpt(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
                      {payOpts.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-600 block mb-1">Ship-to-Reseller Delivery Address</label>
                    <select
                      value={selectedAddressId}
                      onChange={e => setSelectedAddressId(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
                    >
                      <option value="PROFILE_DEFAULT">Registered Reseller Store Address (Default)</option>
                      {savedAddresses.map((addr: any) => (
                        <option key={addr._id} value={addr._id}>
                          {[addr.label || addr.name, addr.addressLine1 || addr.address, addr.city, addr.pincode].filter(Boolean).join(' — ')}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const gstRate = Number(procureTarget.snapshot?.gstRate ?? procureTarget.items?.[0]?.gstRate ?? 18);
                    const gstIncluded = Boolean(procureTarget.snapshot?.procureGstIncluded ?? procureTarget.items?.[0]?.gstIncluded);
                    const lineTotal = unitPrice * procureQty;
                    const rawBase = gstIncluded ? (gstRate > 0 ? lineTotal / (1 + gstRate / 100) : lineTotal) : lineTotal;
                    const baseAmt = Math.round(rawBase * 100) / 100;
                    const gstAmt = Math.round((gstIncluded ? lineTotal - baseAmt : baseAmt * (gstRate / 100)) * 100) / 100;
                    const finalTotal = Math.round((baseAmt + gstAmt) * 100) / 100;
                    const chosenAddr = savedAddresses.find((a) => a._id === selectedAddressId);
                    const supState = String(procureTarget.snapshot?.supplierState || '').trim().toLowerCase();
                    const destState = String(chosenAddr?.state || procureTarget.snapshot?.resellerState || '').trim().toLowerCase();
                    const isIntraState = !!(supState && destState && supState === destState);
                    const halfRate = Math.round((gstRate / 2) * 100) / 100;
                    const cgst = Math.round((gstAmt / 2) * 100) / 100;
                    const sgst = Math.round((gstAmt - cgst) * 100) / 100;
                    return (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 text-xs text-blue-900 flex flex-col gap-1.5">
                        <div className="flex justify-between">
                          <span className="text-blue-700">Taxable Subtotal:</span>
                          <span className="font-semibold">₹{baseAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        {isIntraState ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-blue-700">CGST ({halfRate}%):</span>
                              <span className="font-semibold">₹{cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-blue-700">SGST ({halfRate}%):</span>
                              <span className="font-semibold">₹{sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between">
                            <span className="text-blue-700">IGST ({gstRate}%):</span>
                            <span className="font-semibold">₹{gstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-1.5 border-t border-blue-200 text-sm font-extrabold text-blue-950">
                          <span>Final Wholesale Total (incl. GST):</span>
                          <span>₹{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="flex gap-2 justify-end mt-2">
                    <Button variant="outline" onClick={() => setProcureTarget(null)} disabled={actionLoading}>Cancel</Button>
                    <Button onClick={submitProcurement} disabled={actionLoading}>
                      {actionLoading ? 'Placing...' : 'Place Procurement Order'}
                    </Button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResellerOrders;
