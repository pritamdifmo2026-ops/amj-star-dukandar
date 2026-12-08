/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  MessageCircle, X, ChevronDown, ArrowLeft,
  Check, CheckCheck, FileText, Phone, Maximize2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useSocket } from '../../contexts/SocketContext';
import { useChat } from '../../hooks/useChat';
import { chatApi } from '@/features/chat/services/chat.api';
import { quotationApi } from '@/features/supplier/services/quotation.api';
import apiClient from '@/api/client';
import uploadService from '@/features/product/services/upload.service';

type UIState = 'CLOSED' | 'MINIMIZED' | 'ACTIVE';
type ActivePanel = 'list' | 'chat';
type GstType = 'CGST_SGST' | 'IGST' | 'exempt';

// ── Phone unlock animation ──────────────────────────────────────────────────
const PhoneReveal = ({ phone, label }: { phone: string; label: string }) => {
  const [phase, setPhase] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 700);
    const t2 = setTimeout(() => setPhase(2), 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  const fmt = (p: string) => {
    const d = p.replace(/\D/g, '').slice(-10);
    return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
  };

  return (
    <div className="flex items-center justify-center gap-1 mt-1.5">
      <Phone size={10} className="text-[#059669] shrink-0" />
      <span className="text-[9px] font-semibold text-[#059669]">{label}:</span>
      <div style={{ position: 'relative', minWidth: '110px', height: '16px', display: 'inline-flex', alignItems: 'center' }}>
        <span style={{
          position: 'absolute', left: 0, fontSize: '12px',
          opacity: phase === 2 ? 0 : 1,
          transform: phase === 1 ? 'rotate(-22deg) scale(1.35)' : 'rotate(0deg) scale(1)',
          transition: phase === 2 ? 'opacity 0.35s ease' : 'transform 0.3s cubic-bezier(.36,.07,.19,.97)',
          display: 'inline-block',
        }}>
          {phase === 0 ? '🔒' : '🔓'}
        </span>
        <span style={{
          position: 'absolute', left: 0, fontSize: '10px', fontWeight: 700, color: '#059669', whiteSpace: 'nowrap',
          opacity: phase === 2 ? 1 : 0,
          transform: phase === 2 ? 'translateX(0)' : 'translateX(-8px)',
          transition: 'all 0.45s ease',
        }}>
          {fmt(phone)}
        </span>
      </div>
    </div>
  );
};

// ── Quote preview card (static, compact for FloatingChat) ───────────────────
const QuotePreviewCard = ({
  form, gstAmount, grandTotal,
}: {
  form: { cartItems?: any[]; itemName: string; hsnCode: string; quantity: number; price: number; gstType: GstType; gstRate: number; shipping: number; deliveryTimeline: string; terms: string };
  gstAmount: number;
  grandTotal: number;
}) => {
  const computedTotalBeforeGst = form.cartItems && form.cartItems.length > 0
    ? form.cartItems.reduce((acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0)
    : form.price * form.quantity;

  return (
    <div className="bg-white border border-gray-100 rounded-[10px] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-100">
        <span className="text-[12px] font-extrabold text-slate-800">Quotation</span>
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-yellow-50 text-yellow-700">Awaiting Response</span>
      </div>
      <div className="px-3 py-2 flex flex-col gap-1 text-xs">
        {form.cartItems && form.cartItems.length > 0 ? (
          form.cartItems.map((it: any, idx: number) => (
            <div key={idx} className="flex flex-col border-b border-gray-100 pb-1.5 mb-1 last:border-0 last:pb-0 last:mb-0">
              <span className="text-gray-700 font-medium">{it.name}{it.hsnCode ? ` (HSN: ${it.hsnCode})` : ''}</span>
              <div className="flex justify-between text-gray-500 mt-0.5">
                <span>₹{(Number(it.price) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} × {it.quantity}</span>
                <span>₹{((Number(it.price) || 0) * (Number(it.quantity) || 1)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="flex justify-between">
            <span>{form.itemName} × {form.quantity}{form.hsnCode ? ` (HSN: ${form.hsnCode})` : ''}</span>
            <span className="font-semibold">₹{form.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        )}
        <div className="flex justify-between text-gray-500 pt-1 border-t border-gray-100">
          <span>Price</span>
          <span className="font-semibold">₹{computedTotalBeforeGst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        {form.gstType !== 'exempt' ? (
          form.gstType === 'IGST' ? (
            <div className="flex justify-between text-blue-600">
              <span>IGST @ {form.gstRate}%</span>
              <span className="font-semibold">₹{gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          ) : (
            <>
              <div className="flex justify-between text-blue-600">
                <span>CGST @ {form.gstRate / 2}%</span>
                <span className="font-semibold">₹{(gstAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-blue-600">
                <span>SGST @ {form.gstRate / 2}%</span>
                <span className="font-semibold">₹{(gstAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </>
          )
        ) : (
          <div className="flex justify-between text-gray-400"><span>GST</span><span>Exempt / Nil</span></div>
        )}
        {form.shipping > 0 && (
          <div className="flex justify-between text-gray-400"><span>Shipping</span><span>₹{form.shipping.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
        )}
        <div className="flex justify-between font-extrabold text-[13px] border-t border-gray-100 pt-1.5 mt-0.5">
          <span>Grand Total</span>
          <span>₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        {form.deliveryTimeline && (
          <p className="text-[10px] text-gray-400 m-0">Delivery: {form.deliveryTimeline}</p>
        )}
        {form.terms && <p className="text-[10px] text-gray-400 m-0">Terms: {form.terms}</p>}
      </div>
    </div>
  );
};

export const FloatingChat: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useSelector((state: any) => state.auth);
  const { socket, isConnected, activeChatId } = useSocket();

  const [uiState, setUiState] = useState<UIState>('CLOSED');
  const [panel, setPanel] = useState<ActivePanel>('list');
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any>(null);
  const [totalUnread, setTotalUnread] = useState(0);

  const { messages, isTyping, loadMessages, sendMessage } = useChat(activeConv?._id);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [customMsgOpen, setCustomMsgOpen] = useState(false);
  const [customMsgText, setCustomMsgText] = useState('');
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null);
  const [showPaymentProofModal, setShowPaymentProofModal] = useState(false);
  const [paymentUtr, setPaymentUtr] = useState('');
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [paymentMsgContext, setPaymentMsgContext] = useState<any>(null);
  const [quoteForm, setQuoteForm] = useState({
    itemName: '',
    hsnCode: '',
    quantity: 1,
    price: 0,
    gstType: 'CGST_SGST' as GstType,
    gstRate: 18,
    shipping: 0,
    deliveryTimeline: '',
    shippingNotes: '',
    terms: 'Standard delivery terms apply.',
    priceTag: '' as '' | 'Best Price' | 'Last Price',
  });
  const [isNegotiating, setIsNegotiating] = useState(false);
  const [poRejectTargetMsgId, setPoRejectTargetMsgId] = useState<string | null>(null);
  const [poRejectReason, setPoRejectReason] = useState('');
  const [isPoSubmitting, setIsPoSubmitting] = useState(false);
  const apiBase = import.meta.env.VITE_API_BASE_URL?.replace(/\/api$/, '');
  const computedGstAmount = quoteForm.gstType === 'exempt'
    ? 0
    : Math.round((quoteForm.price * quoteForm.gstRate / 100) * 100) / 100;
  const computedGrandTotal = quoteForm.price + computedGstAmount + quoteForm.shipping;

  const getOtherUser = (conv: any) => {
    const currentUserId = user?._id || user?.id;
    const buyerId = conv?.buyerId?._id || conv?.buyerId;
    if (buyerId?.toString() === currentUserId?.toString()) return conv?.supplierId;
    return conv?.buyerId;
  };

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  const loadConversations = useCallback(async () => {
    try {
      const data = await chatApi.getConversations();
      setConversations(data);
      const unread = data.reduce((acc: number, conv: any) => acc + (conv.unreadCount?.[user?.id] || 0), 0);
      setTotalUnread(unread);
      return data;
    } catch (err) { console.error('loadConversations error', err); }
  }, [user?.id]);

  useEffect(() => { if (isAuthenticated && isConnected) loadConversations(); }, [isAuthenticated, isConnected, loadConversations]);

  useEffect(() => {
    if (!socket) return;
    const handler = (notif: any) => {
      if (notif.type === 'CHAT_MESSAGE' || notif.type === 'QUOTATION_UPDATE') {
        loadConversations();
        if (activeConv?._id === notif.conversationId) loadMessages();
      }
    };
    socket.on('new_notification', handler);
    return () => { socket.off('new_notification', handler); };
  }, [socket, loadConversations, activeConv, loadMessages]);

  useEffect(() => { scrollToBottom(); }, [messages]);

  useEffect(() => {
    if (!activeChatId) return;
    (async () => {
      let data: any[] = conversations;
      if (!conversations.find(c => c._id === activeChatId)) {
        const fetched = await loadConversations();
        if (fetched) data = fetched;
      }
      const found = data.find(c => c._id === activeChatId);
      if (found) { setActiveConv(found); setPanel('chat'); setUiState('ACTIVE'); }
    })();
  }, [activeChatId]);

  const openConversation = (conv: any) => {
    setActiveConv(conv); setPanel('chat');
    if (uiState !== 'ACTIVE') setUiState('ACTIVE');
  };

  const handleMinimize = () => { setUiState(activeConv ? 'MINIMIZED' : 'CLOSED'); };
  const handleClose = () => setUiState('CLOSED');
  const handleBubbleClick = () => {
    if (uiState === 'CLOSED' || uiState === 'MINIMIZED') {
      setUiState('ACTIVE');
      setPanel(activeConv ? 'chat' : 'list');
    } else { setUiState('MINIMIZED'); }
  };

  const handleQuickReply = (text: string) => {
    if (!activeConv) return;
    const other = getOtherUser(activeConv);
    const receiverId = other?._id || other?.id;
    if (!receiverId) return;
    sendMessage(text, receiverId);
  };

  const handleCreateQuotation = async () => {
    if (!activeConv) return;
    const other = getOtherUser(activeConv);
    const buyerId = typeof other === 'string' ? other : other?._id || other?.id;
    try {
      await quotationApi.createQuotation({
        conversationId: activeConv._id,
        buyerId,
        items: [{
          name: quoteForm.itemName,
          quantity: quoteForm.quantity,
          price: quoteForm.quantity > 0 ? quoteForm.price / quoteForm.quantity : quoteForm.price,
          hsnCode: quoteForm.hsnCode || undefined,
          image: activeConv?.productId?.images?.[0] || undefined,
          gstRate: quoteForm.gstType === 'exempt' ? 0 : quoteForm.gstRate,
        }],
        taxableAmount: quoteForm.price,
        totalAmount: computedGrandTotal,
        gstType: quoteForm.gstType,
        gstRate: quoteForm.gstType === 'exempt' ? 0 : quoteForm.gstRate,
        gstAmount: computedGstAmount,
        shippingCost: quoteForm.shipping,
        deliveryTimeline: quoteForm.deliveryTimeline || undefined,
        shippingNotes: quoteForm.shippingNotes || undefined,
        terms: quoteForm.terms,
        priceTag: quoteForm.priceTag || undefined,
      });
      setIsQuoteModalOpen(false);
      setShowPreview(false);
      loadMessages();
      loadConversations();
      toast.success('Quotation sent!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to send quotation');
    }
  };

  const handleAcceptQuote = async (quoteId: string, paymentMethod: 'direct' | 'amjstar' = 'direct') => {
    const t = toast.loading('Confirming deal...');
    try {
      await quotationApi.acceptQuotation(quoteId, paymentMethod);
      loadMessages();
      loadConversations();
      toast.success('Deal Confirmed!', { id: t });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to confirm deal', { id: t });
    }
  };

  const handleRejectQuote = async (quoteId: string, reason?: string) => {
    const t = toast.loading('Declining quote...');
    try {
      await quotationApi.rejectQuotation(quoteId, reason);
      loadMessages();
      loadConversations();
      toast.success('Quote declined', { id: t });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to decline quote', { id: t });
    }
  };

  const QuotationCard = ({ msg, onActiveChange }: { msg: any; onActiveChange?: (isActive: boolean) => void }) => {
    const isSupplier = user?.role === 'supplier';
    const [quote, setQuote] = useState<any>(null);
    const [showCounter, setShowCounter] = useState(false);
    const [counterPrice, setCounterPrice] = useState('');
    const [counterTimeline, setCounterTimeline] = useState('');
    const [counterNote, setCounterNote] = useState('');
    const [counterSubmitting, setCounterSubmitting] = useState(false);
    const [contactPhone, setContactPhone] = useState<string | null>(null);
    const [confirmAction, setConfirmAction] = useState<'accept' | 'decline' | null>(null);
    const [declineReason, setDeclineReason] = useState('');
    const [payMethod, setPayMethod] = useState<'direct' | 'amjstar'>('direct');
    const [directAck, setDirectAck] = useState(false);
    const hasFetchedContact = useRef(false);

    const fetchQuote = () => {
      if (msg.quotationId) quotationApi.getQuotation(msg.quotationId).then(setQuote);
    };

    useEffect(() => { fetchQuote(); }, [msg.quotationId]);

    useEffect(() => {
      if (!socket) return;
      const handler = (notif: any) => {
        if (notif.type === 'QUOTATION_UPDATE') fetchQuote();
      };
      socket.on('new_notification', handler);
      return () => { socket.off('new_notification', handler); };
    }, [socket, msg.quotationId]);

    // Fetch contact phone once deal is confirmed
    useEffect(() => {
      const qStatus = (quote?.status || '').toLowerCase();
      const orderObjId = typeof quote?.orderId === 'object' ? quote?.orderId?._id : quote?.orderId;
      if (qStatus === 'quotation_accepted' && orderObjId && !hasFetchedContact.current) {
        hasFetchedContact.current = true;
        apiClient.get(`/orders/${orderObjId}`).then(res => {
          const snap = res.data.data?.snapshot || {};
          const phone = isSupplier ? snap.buyerPhone : snap.supplierPhone;
          if (phone) setContactPhone(phone);
        }).catch(() => { });
      }
    }, [quote?.status, quote?.orderId, isSupplier]);

    if (!quote) return <div className="text-[0.9rem] text-gray-400 italic">Loading quotation…</div>;

    const normalizedStatus = (quote.status || '').toLowerCase();
    const isActive = normalizedStatus === 'negotiation_pending' || normalizedStatus === 'counter_offer_sent';
    useEffect(() => {
      if (onActiveChange) onActiveChange(isActive);
    }, [isActive, onActiveChange]);

    const statusMeta: Record<string, { label: string; cls: string }> = {
      negotiation_pending: { label: 'Awaiting Response', cls: 'bg-yellow-50 text-yellow-700' },
      counter_offer_sent: { label: 'Counter Offered', cls: 'bg-blue-50 text-blue-700' },
      supplier_accepted: { label: 'Supplier Agreed', cls: 'bg-green-50 text-green-700' },
      buyer_accepted: { label: 'Buyer Agreed', cls: 'bg-green-50 text-green-700' },
      quotation_accepted: { label: 'Deal Confirmed ✅', cls: 'bg-green-50 text-green-700' },
      cancelled: { label: 'Declined / Cancelled', cls: 'bg-red-50 text-red-600' },
      held: { label: 'Held (Insufficient Balance)', cls: 'bg-amber-50 text-amber-700' },
      // uppercase aliases for backwards compatibility
      NEGOTIATION_PENDING: { label: 'Awaiting Response', cls: 'bg-yellow-50 text-yellow-700' },
      COUNTER_OFFER_SENT: { label: 'Counter Offered', cls: 'bg-blue-50 text-blue-700' },
      SUPPLIER_ACCEPTED: { label: 'Supplier Agreed', cls: 'bg-green-50 text-green-700' },
      BUYER_ACCEPTED: { label: 'Buyer Agreed', cls: 'bg-green-50 text-green-700' },
      QUOTATION_ACCEPTED: { label: 'Deal Confirmed ✅', cls: 'bg-green-50 text-green-700' },
      CANCELLED: { label: 'Declined / Cancelled', cls: 'bg-red-50 text-red-600' },
      HELD: { label: 'Held (Insufficient Balance)', cls: 'bg-amber-50 text-amber-700' },
    };
    const meta = statusMeta[normalizedStatus] || statusMeta[quote.status] || { label: quote.status, cls: 'bg-gray-100 text-gray-500' };

    const displayItems = ((msg as any)?.metadata?.items && Array.isArray((msg as any).metadata.items) && (msg as any).metadata.items.length > 0)
      ? (msg as any).metadata.items
      : (quote.items || []);

    const itemsDerivedTotal = displayItems.reduce((acc: number, item: any) => acc + (Number(item.price) * Number(item.quantity)), 0);
    const taxableAmt = ((msg as any)?.metadata?.taxableAmount !== undefined)
      ? Number((msg as any).metadata.taxableAmount)
      : (itemsDerivedTotal > 0 ? itemsDerivedTotal : (Number(quote.taxableAmount) ?? Number(quote.totalAmount) ?? 0));
    const gstRate = Number(quote.gstRate) || 0;
    const gstAmt = ((msg as any)?.metadata?.gstAmount !== undefined)
      ? Number((msg as any).metadata.gstAmount)
      : (quote.gstType === 'exempt' ? 0 : (gstRate > 0 ? (Math.round((taxableAmt * gstRate / 100) * 100) / 100) : (Number(quote.gstAmount) ?? 0)));
    const shipCost = ((msg as any)?.metadata?.shippingCost !== undefined)
      ? Number((msg as any).metadata.shippingCost)
      : (Number(quote.shippingCost) ?? 0);
    const courierGst = quote.transportationTerms?.includes('Courier') ? (Math.round((shipCost * 0.18) * 100) / 100) : 0;
    const grandTotal = ((msg as any)?.metadata?.totalAmount !== undefined)
      ? Number((msg as any).metadata.totalAmount)
      : (taxableAmt + gstAmt + shipCost + courierGst);
    const halfRate = gstRate / 2;

    const fmtTimeline = (v: string) => {
      if (!v) return v;
      if (/day|week|month|hour/i.test(v)) return v;
      return v.replace(/-/g, '–') + ' days';
    };

    const submitCounter = async () => {
      if (!counterPrice && !counterTimeline.trim()) return;
      setCounterSubmitting(true);
      try {
        const res = await quotationApi.counterOffer(quote._id, {
          price: counterPrice ? Number(counterPrice) : undefined,
          deliveryTimeline: counterTimeline.trim() || undefined,
          note: counterNote.trim() || undefined,
        });
        loadMessages();
        setShowCounter(false);
        setCounterPrice(''); setCounterTimeline(''); setCounterNote('');
        if (res?.warningFlag) {
          toast.error('Warning: Your offer exceeded the retail price', { icon: '⚠️', duration: 5000 });
        }
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Failed to send counter');
      } finally { setCounterSubmitting(false); }
    };

    const effectivePriceTag = quote.priceTag || (msg as any)?.metadata?.priceTag || '';
    const isFinalPrice = effectivePriceTag === 'Last Price';

    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm text-gray-700 overflow-hidden my-1">
        {/* Header */}
        <div className="flex justify-between items-center px-3 py-2 bg-gray-50 border-b border-gray-100">
          <span className="text-[12px] font-extrabold text-slate-800">Quotation</span>
          <div className="flex items-center gap-1.5">
            {effectivePriceTag && (
              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-[4px] uppercase tracking-wider border flex items-center gap-1 shadow-xs ${effectivePriceTag === 'Best Price'
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-indigo-600 text-white border-indigo-700'
                }`}>
                {effectivePriceTag === 'Best Price' ? '⚡ Best Price' : '🏷️ Last Price'}
              </span>
            )}
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${meta.cls}`}>{meta.label}</span>
          </div>
        </div>

        {/* Items + Totals */}
        <div className="px-3 py-2 flex flex-col gap-1 text-xs">
          {displayItems.map((item: any, i: number) => {
            const itemImg = item.image || item.imageUrl;
            return (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {itemImg && (
                    <img
                      src={itemImg}
                      alt={item.name}
                      onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      className="w-5 h-5 rounded object-cover shrink-0 border border-[#e2e8f0]"
                    />
                  )}
                  <span className="truncate">{item.name} × {item.quantity} {item.unit}{item.hsnCode ? ` (HSN: ${item.hsnCode})` : ''}</span>
                </div>
                <span className="font-semibold shrink-0">₹{(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            );
          })}

          <div className="flex justify-between text-gray-500 pt-1 border-t border-gray-100">
            <span>Amount</span>
            <span className="font-semibold">₹{taxableAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>

          {quote.gstType && quote.gstType !== 'exempt' && gstAmt > 0 ? (
            quote.gstType === 'IGST' ? (
              <div className="flex justify-between text-blue-600">
                <span>IGST @ {quote.gstRate}%</span>
                <span className="font-semibold">₹{gstAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-blue-600">
                  <span>CGST @ {halfRate}%</span>
                  <span className="font-semibold">₹{(gstAmt / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-blue-600">
                  <span>SGST @ {halfRate}%</span>
                  <span className="font-semibold">₹{(gstAmt / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </>
            )
          ) : (
            <div className="flex justify-between text-gray-400"><span>GST</span><span>Exempt / Nil</span></div>
          )}

          {shipCost > 0 && (
            <div className="flex justify-between text-gray-400"><span>Shipping</span><span>₹{shipCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
          )}

          <div className="flex justify-between font-extrabold text-[13px] border-t border-gray-100 pt-1.5 mt-0.5">
            <span>Grand Total</span>
            <span>₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>

          {quote.deliveryTimeline && (
            <p className="text-[10px] text-gray-400 m-0">Delivery: {quote.deliveryTimeline}</p>
          )}
          {quote.terms && <p className="text-[10px] text-gray-400 m-0">Terms: {quote.terms}</p>}
        </div>

        {/* Counter offer details */}
        {normalizedStatus !== 'cancelled' && quote.counterOffer && (quote.counterOffer.price || quote.counterOffer.note || quote.counterOffer.deliveryTimeline) && (() => {
          const counterAuthor = quote.counterOffer.counteredBy
            ? (quote.counterOffer.counteredBy === 'buyer' ? 'Buyer' : 'Supplier')
            : (quote.currentTurn === 'supplier' ? 'Buyer' : (quote.currentTurn === 'buyer' ? 'Supplier' : (quote.initiatedBy === 'buyer' ? 'Buyer' : 'Supplier')));
          return (
            <div className="mx-3 mb-2 bg-blue-50 border border-blue-100 rounded-[6px] px-2 py-1.5 text-xs text-blue-700">
              <span className="font-bold block">Counter Offer from {counterAuthor}</span>
              {quote.items?.length > 1 && quote.counterOffer.itemPrices && quote.counterOffer.itemPrices.length > 0 ? (
                <div className="flex flex-col gap-1 my-1 border-y border-blue-200 py-1 text-[11px]">
                  {quote.items.map((it: any, idx: number) => {
                    const counterIt = quote.counterOffer.itemPrices?.find((cip: any) =>
                      cip.productId?.toString() === it._id?.toString() || cip.productId?.toString() === it.productId?.toString()
                    );
                    const unitPrice = counterIt?.price ?? it.price;
                    return (
                      <div key={idx} className="flex justify-between">
                        <span className="truncate pr-1">{it.name} ({it.quantity} {it.unit || 'pcs'})</span>
                        <span className="font-semibold shrink-0">₹{(unitPrice * it.quantity).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-between font-bold pt-0.5 border-t border-blue-200">
                    <span>Total Counter:</span>
                    <span>₹{quote.counterOffer.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              ) : (
                <span>
                  ₹{quote.counterOffer.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} total
                  {quote.items?.[0]?.quantity > 1 && (
                    <span className="text-blue-500 font-normal ml-1">
                      (₹{(quote.counterOffer.price / quote.items[0].quantity).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/{quote.items[0].unit || 'pcs'})
                    </span>
                  )}
                  <span className="font-normal text-blue-400"> (excl. GST &amp; shipping)</span>
                </span>
              )}
              {quote.counterOffer.deliveryTimeline && (
                <span className="block text-[11px] text-blue-600 mt-0.5">Timeline: {fmtTimeline(quote.counterOffer.deliveryTimeline)}</span>
              )}
              {quote.counterOffer.note && <span className="block text-blue-500 mt-0.5">{quote.counterOffer.note}</span>}
            </div>
          );
        })()}

        {/* Price Highlight / Final Offer Banner */}
        {effectivePriceTag === 'Last Price' && (
          <div className="mx-3 mb-2 p-2 rounded-[6px] bg-amber-50 border border-amber-200 flex items-start gap-1.5">
            <span className="text-xs shrink-0 mt-0.5">🔒</span>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold text-amber-900 m-0">🏷️ Last Price Offered</p>
              <p className="text-[9px] text-amber-700 m-0 mt-0.5 leading-snug">
                This is the supplier's final price. Negotiation is closed—you can only accept or decline this offer.
              </p>
            </div>
          </div>
        )}
        {effectivePriceTag === 'Best Price' && (
          <div className="mx-3 mb-2 p-2 rounded-[6px] bg-amber-50/60 border border-amber-200/70 flex items-start gap-1.5">
            <span className="text-xs shrink-0 mt-0.5">⚡</span>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold text-amber-900 m-0"> Best Price Offered</p>
              <p className="text-[9px] text-amber-700 m-0 mt-0.5 leading-snug">
                The supplier has highlighted this as their best price. You can accept this offer or counter.
              </p>
            </div>
          </div>
        )}

        {/* Cancelled / Declined info banner */}
        {normalizedStatus === 'cancelled' && (() => {
          let label = 'Declined / Cancelled';
          if (quote.cancellationReason === 'Superseded by new quotation') {
            label = 'Superseded by new quotation';
          } else if (quote.cancellationReason && /counter|sugg/i.test(quote.cancellationReason)) {
            label = `Superseded due to ${quote.cancellationReason}`;
          } else if (quote.cancelledBy === 'system') {
            label = 'Superseded by new quotation';
          } else if (quote.cancelledBy) {
            label = `Cancelled by ${quote.cancelledBy === 'supplier' ? 'Supplier' : 'Buyer'}`;
          }

          return (
            <div className="mx-3 mb-2.5 bg-red-50 border border-red-100 rounded-[6px] p-2">
              <p className="text-[11px] font-bold text-red-600 m-0">{label}</p>
              {quote.cancellationReason && quote.cancellationReason !== 'Superseded by new quotation' && !label.includes(quote.cancellationReason) && (
                <p className="text-[10px] text-red-700 m-0 mt-0.5 leading-relaxed">
                  Reason: {quote.cancellationReason}
                </p>
              )}
            </div>
          );
        })()}

        {/* Waiting for other party */}
        {quote.currentTurn !== (isSupplier ? 'supplier' : 'buyer') && isActive && (
          <div className="px-3 pb-2">
            <p className="text-[10px] text-blue-600 font-semibold text-center m-0 bg-blue-50 border border-blue-100 rounded-[5px] py-1.5">
              Awaiting {isSupplier ? "buyer's" : "supplier's"} response.
            </p>
          </div>
        )}

        {/* Actions: only when it's user's turn */}
        {quote.currentTurn === (isSupplier ? 'supplier' : 'buyer') && isActive && !showCounter && (
          <>
            <div className="flex gap-1.5 px-3 pb-3">
              <button onClick={() => setConfirmAction('accept')}
                className="flex-1 py-1.5 bg-green-500 text-white text-[11px] font-bold border-none rounded-[6px] cursor-pointer hover:bg-green-600">
                Accept Deal
              </button>
              {(!(!isSupplier && isFinalPrice)) && (
                <button onClick={() => setShowCounter(true)}
                  className="flex-1 py-1.5 bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-200 rounded-[6px] cursor-pointer hover:bg-blue-100">
                  Counter
                </button>
              )}
              <button onClick={() => setConfirmAction('decline')}
                className="flex-1 py-1.5 bg-red-50 text-red-600 text-[11px] font-bold border border-red-100 rounded-[6px] cursor-pointer hover:bg-red-100">
                Decline
              </button>
            </div>

            {confirmAction && (
              <div className="mx-3 mb-3 bg-gray-50 border border-gray-100 rounded-[8px] p-2.5">
                {confirmAction === 'accept' ? (
                  <>
                    <p className="text-[11px] font-extrabold text-slate-800 m-0 mb-2">Choose how you'll pay</p>

                    {/* Direct Payment */}
                    <button
                      onClick={() => setPayMethod('direct')}
                      className={`w-full text-left mb-1.5 p-2 rounded-[7px] border cursor-pointer transition-colors ${payMethod === 'direct' ? 'border-[#059669] bg-[#f0fdf4]' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-3 h-3 rounded-full border-2 shrink-0 flex-none ${payMethod === 'direct' ? 'border-[#059669] bg-[#059669]' : 'border-gray-300'}`} />
                        <span className="text-[11px] font-bold text-slate-800">Direct Payment to Supplier</span>
                      </div>
                      <p className="text-[10px] text-gray-500 m-0 mt-0.5 ml-[18px] leading-relaxed">
                        UPI / bank / cash. Phone numbers unlock so you can coordinate.
                      </p>
                    </button>

                    {/* AMJSTAR Escrow — coming soon */}
                    <div className="w-full mb-1.5 p-2 rounded-[7px] border border-dashed border-gray-200 bg-white opacity-60 cursor-not-allowed">
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-full border-2 border-gray-300 shrink-0 flex-none" />
                        <span className="text-[11px] font-bold text-gray-400">Pay Through AMJSTAR (Escrow)</span>
                        <span className="text-[8px] font-bold text-[#d97706] bg-[#fffbeb] border border-[#fcd34d] px-1 py-0.5 rounded-full ml-auto">COMING SOON</span>
                      </div>
                    </div>

                    {/* Acknowledgement */}
                    {payMethod === 'direct' && (
                      <label className="flex items-start gap-1.5 mb-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={directAck}
                          onChange={e => setDirectAck(e.target.checked)}
                          className="mt-0.5 accent-[#059669] shrink-0"
                        />
                        <span className="text-[10px] text-gray-500 leading-relaxed">
                          I understand payment is handled <strong>directly between me and the supplier</strong>. AMJSTAR is not responsible.
                        </span>
                      </label>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-extrabold text-red-600 m-0 mb-1">Decline this quote?</p>
                    <p className="text-[10px] text-gray-500 m-0 mb-1.5">
                      The other party will be notified. Please provide a reason:
                    </p>
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {['Price is too high', 'Delivery timeline too long', 'Found alternative supplier', 'Specifications do not match'].map(preset => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setDeclineReason(preset)}
                          className={`text-[9px] px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${declineReason === preset ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-600 border-gray-200 hover:border-red-300'}`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={declineReason}
                      onChange={e => setDeclineReason(e.target.value)}
                      placeholder="Reason for declining (required)..."
                      className="w-full border border-red-200 rounded-[5px] p-1.5 text-[10px] outline-none focus:border-red-500 resize-none mb-1.5 bg-white"
                    />
                  </>
                )}
                <div className="flex gap-1.5">
                  <button onClick={() => { setConfirmAction(null); setDirectAck(false); setDeclineReason(''); }}
                    className="flex-1 py-1.5 text-[10px] font-semibold text-gray-500 bg-white border border-gray-200 rounded-[5px] cursor-pointer">
                    Cancel
                  </button>
                  <button
                    disabled={(confirmAction === 'accept' && payMethod === 'direct' && !directAck) || (confirmAction === 'decline' && !declineReason.trim())}
                    onClick={() => {
                      const action = confirmAction;
                      const r = declineReason.trim();
                      setConfirmAction(null);
                      setDirectAck(false);
                      setDeclineReason('');
                      if (action === 'accept') handleAcceptQuote(quote._id, payMethod);
                      else handleRejectQuote(quote._id, r);
                    }}
                    className={`flex-1 py-1.5 text-[10px] font-bold text-white rounded-[5px] border-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${confirmAction === 'accept' ? 'bg-[#059669] hover:bg-[#047857]' : 'bg-red-500 hover:bg-red-600'}`}>
                    {confirmAction === 'accept' ? 'Confirm & Generate' : 'Yes, Decline'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Counter form — only when it's user's turn */}
        {quote.currentTurn === (isSupplier ? 'supplier' : 'buyer') && isActive && showCounter && !(!isSupplier && isFinalPrice) && (
          <div className="px-3 pb-3 flex flex-col gap-1.5">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center border border-gray-200 rounded-[6px] focus-within:border-blue-400">
                <span className="px-2 py-1.5 text-[11px] text-gray-400 border-r border-gray-200">₹</span>
                <input autoFocus type="text" inputMode="numeric" pattern="[0-9]*" value={counterPrice}
                  onChange={e => setCounterPrice(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter total amount"
                  className="flex-1 border-none outline-none px-2 py-1.5 text-[11px] bg-transparent" />
              </div>
              <p className="text-[9px] text-gray-400 m-0">Excluding GST &amp; shipping charges. Leave blank to keep current.</p>
            </div>
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] text-gray-500 font-semibold">Delivery Timeline Request <span className="font-normal text-gray-400">(enter days)</span></label>
              <input type="text" value={counterTimeline}
                onChange={e => setCounterTimeline(e.target.value)}
                onBlur={e => { const raw = e.target.value.trim(); if (raw) setCounterTimeline(fmtTimeline(raw)); }}
                placeholder="e.g. 3 or 7–10"
                className="border border-gray-200 rounded-[6px] px-2 py-1.5 text-[11px] outline-none focus:border-blue-400" />
            </div>
            <input type="text" value={counterNote} onChange={e => setCounterNote(e.target.value)}
              placeholder="Note (optional)" className="border border-gray-200 rounded-[6px] px-2 py-1.5 text-[11px] outline-none" />
            <div className="flex gap-1.5">
              <button onClick={() => setShowCounter(false)}
                className="flex-1 py-1.5 text-[11px] font-semibold text-gray-500 bg-gray-50 border border-gray-200 rounded-[6px] cursor-pointer">
                Cancel
              </button>
              <button onClick={submitCounter} disabled={counterSubmitting || (!counterPrice && !counterTimeline.trim())}
                className="flex-1 py-1.5 text-[11px] font-bold text-white bg-blue-600 rounded-[6px] border-none cursor-pointer disabled:opacity-50">
                {counterSubmitting ? 'Sending…' : 'Send Counter'}
              </button>
            </div>
          </div>
        )}

        {/* Deal Confirmed */}
        {(normalizedStatus === 'quotation_accepted' || quote.status === 'QUOTATION_ACCEPTED') && (
          <div className="mx-3 mb-3 bg-green-50 border border-green-100 rounded-[6px] p-2 text-center">
            <p className="text-[11px] font-extrabold text-green-700 m-0">🎉 Deal Confirmed!</p>
            <p className="text-[10px] text-green-600 m-0 mt-0.5">Proceed as per agreed terms.</p>
            {contactPhone && (
              <div className="mt-1.5 pt-1.5 border-t border-green-100">
                <PhoneReveal
                  phone={contactPhone}
                  label={isSupplier ? "Buyer's Phone" : "Supplier's Phone"}
                />
              </div>
            )}
            {(() => {
              const orderObjId = typeof quote.orderId === 'object' ? quote.orderId?._id : quote.orderId;
              const poNum = typeof quote.orderId === 'object' ? quote.orderId?.poNumber : undefined;
              if (orderObjId) {
                return (
                  <a
                    href={`${apiBase}/api/orders/${orderObjId}/po-download`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 bg-green-500 text-white text-[10px] font-bold rounded-[5px] no-underline hover:bg-green-600"
                  >
                    <FileText size={10} /> View/Download PO {poNum ? `(${poNum})` : ''}
                  </a>
                );
              }
              return <p className="text-[10px] text-green-400 m-0 mt-0.5">Order being processed…</p>;
            })()}
          </div>
        )}
        {(normalizedStatus === 'quotation_accepted' || quote.status === 'QUOTATION_ACCEPTED') && quote.orderId && (
          <div className="mx-3 mb-3 text-[11px] font-bold text-green-700 text-center">Order Created ✅</div>
        )}
      </div>
    );
  };

  if (!isAuthenticated) return null;
  const otherUser = getOtherUser(activeConv);

  return (
    <div className="fixed bottom-14 right-5 z-[9999] flex flex-col items-end gap-3 font-sans pointer-events-none max-sm:bottom-14 max-sm:right-3 max-sm:left-3 max-sm:gap-2 [&>*]:pointer-events-auto">

      {/* ACTIVE: full chat window */}
      {uiState === 'ACTIVE' && (
        <div className={`w-[360px] max-sm:w-full bg-cream rounded-[10px] shadow-[0_12px_48px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden animate-slide-up border border-black/5`} style={{ height: panel === 'list' ? 460 : 520, maxHeight: 'calc(100dvh - 112px)' }}>
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              {panel === 'chat' && activeConv ? (
                <>
                  <div className="w-[34px] h-[34px] rounded-full bg-white/30 flex items-center justify-center font-bold text-white text-[13px] shrink-0">
                    {otherUser?.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div>
                    <h3 className="m-0 text-sm font-semibold text-white leading-tight">{otherUser?.name || (user?.role === 'supplier' ? 'Buyer' : 'Supplier')}</h3>
                    {isTyping
                      ? <p className="m-0 text-[11px] text-white/85">Typing…</p>
                      : activeConv.productId?.name
                        ? <p className="m-0 text-[11px] text-white/85">Re: {activeConv.productId.name}</p>
                        : null}
                  </div>
                </>
              ) : (
                <h3 className="m-0 text-sm font-semibold text-white">Messages</h3>
              )}
            </div>
            <div className="flex gap-1">
              {panel === 'chat' && user?.role === 'supplier' && (
                <button
                  className="bg-white/20 border border-white/40 text-white px-2 py-1 rounded-[6px] text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:bg-white/30 transition-colors"
                  onClick={() => {
                    setQuoteForm(p => ({
                      ...p,
                      itemName: activeConv?.productId?.name || '',
                      hsnCode: activeConv?.productId?.hsnCode || '',
                    }));
                    setIsQuoteModalOpen(true);
                  }}
                >
                  <FileText size={14} /> Quote
                </button>
              )}
              {panel === 'chat' && (
                <button className="bg-white/15 border-none text-white w-7 h-7 rounded-[8px] flex items-center justify-center cursor-pointer hover:bg-white/28 transition-colors" onClick={() => setPanel('list')}><ArrowLeft size={16} /></button>
              )}
              <button
                className="bg-white/15 border-none text-white w-7 h-7 rounded-[8px] flex items-center justify-center cursor-pointer hover:bg-white/28 transition-colors"
                title="Open full chat"
                onClick={() => {
                  handleClose();
                  if (user?.role === 'supplier') {
                    navigate('/supplier/dashboard?tab=chat');
                  } else {
                    navigate('/profile?tab=messages');
                  }
                }}
              >
                <Maximize2 size={13} />
              </button>
              <button className="bg-white/15 border-none text-white w-7 h-7 rounded-[8px] flex items-center justify-center cursor-pointer hover:bg-white/28 transition-colors" onClick={handleMinimize}><ChevronDown size={16} /></button>
              <button className="bg-white/15 border-none text-white w-7 h-7 rounded-[8px] flex items-center justify-center cursor-pointer hover:bg-white/28 transition-colors" onClick={handleClose}><X size={16} /></button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 flex flex-col gap-2.5 bg-gray-50 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-gray-200 [&::-webkit-scrollbar-thumb]:rounded-sm">
            {panel === 'list' ? (
              <div className="flex flex-col">
                {conversations.length === 0 ? (
                  <div className="py-12 text-center text-[#aaa] text-[13px]">No conversations yet.</div>
                ) : conversations.map(conv => {
                  const other = getOtherUser(conv);
                  const unread = conv.unreadCount?.[user?.id] || 0;
                  return (
                    <div key={conv._id} onClick={() => openConversation(conv)}
                      className="p-3 flex items-center gap-2.5 cursor-pointer border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <div className="w-[34px] h-[34px] rounded-full bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] flex items-center justify-center font-bold text-white text-[13px] shrink-0">
                        {other?.name?.[0]?.toUpperCase() || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="font-semibold text-[13px] text-slate-900 block truncate">{other?.name || 'User'}</span>
                        <span className="text-[11.5px] text-[#888] truncate block">
                          {conv.productId ? `[${conv.productId.name}] ` : ''}{conv.lastMessage || 'Start a conversation'}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-[10px] text-[#bbb]">
                          {new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {unread > 0 && (
                          <span className="bg-[#ff4d4d] text-white text-[10px] min-w-4 h-4 rounded-full flex items-center justify-center px-1">{unread}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => {
                  const isMine = (msg.senderId?._id || msg.senderId)?.toString() === (user?._id || user?.id)?.toString();
                  if (msg.messageType === 'system') {
                    return (
                      <div key={msg._id || idx} className="w-full self-center flex items-center gap-1.5 py-0.5">
                        <div className="flex-1 h-px bg-gray-200" />
                        <div className="bg-gray-50 border border-gray-100 rounded-[8px] px-3 py-2 text-center max-w-[260px]">
                          {msg.text.split('\n').map((line: string, i: number) => (
                            <p key={i} className={`m-0 ${i === 0 ? 'text-[11px] font-extrabold text-slate-800' : 'text-[10px] text-gray-500 mt-0.5'}`}>{line}</p>
                          ))}
                        </div>
                        <div className="flex-1 h-px bg-gray-200" />
                      </div>
                    );
                  }
                  if (msg.messageType === 'quotation' || msg.messageType === 'buyer_counter_offer') {
                    return (
                      <div key={msg._id || idx} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <QuotationCard msg={msg} onActiveChange={setIsNegotiating} />
                      </div>
                    );
                  }
                  if (msg.messageType === 'po_supplier_approval_request') {
                    const isLatest = messages.filter(m => m.messageType === 'po_supplier_approval_request').pop()?._id === msg._id;
                    const msgIdx = messages.findIndex(m => m._id === msg._id);
                    const hasPO = messages.slice(msgIdx + 1).some(m => m.text?.includes('Purchase Order Generated') || m.messageType === 'po_generated');
                    const isPoRejecting = poRejectTargetMsgId === msg._id;

                    return (
                      <div key={msg._id || idx} className="w-full flex justify-center py-1">
                        <div className="w-[90%] bg-orange-50 border border-orange-200 rounded-[10px] p-3 shadow-sm relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-1 h-full bg-orange-500"></div>
                          <p className="text-[10px] font-bold text-orange-600 uppercase tracking-wide m-0 mb-1">Final Approval Required</p>
                          <p className="text-xs text-orange-950 m-0 mb-2">{msg.text}</p>
                          {user?.role === 'supplier' && (() => {
                            if (isLatest && !hasPO) {
                              if (isPoRejecting) {
                                return (
                                  <div className="mt-2 bg-white border border-red-200 rounded-[8px] p-2 flex flex-col gap-1.5">
                                    <p className="text-[11px] font-bold text-red-600 m-0">Reject PO Request</p>
                                    <div className="flex flex-wrap gap-1">
                                      {['Out of stock', 'Delivery timeline impossible', 'Pricing disagreement', 'Other'].map(r => (
                                        <button
                                          key={r}
                                          type="button"
                                          onClick={() => setPoRejectReason(r)}
                                          className={`text-[9px] px-1.5 py-0.5 rounded-full border cursor-pointer ${poRejectReason === r ? 'bg-red-600 text-white border-red-600' : 'bg-gray-50 text-gray-600 border-gray-200'}`}
                                        >
                                          {r}
                                        </button>
                                      ))}
                                    </div>
                                    <textarea
                                      rows={2}
                                      value={poRejectReason}
                                      onChange={e => setPoRejectReason(e.target.value)}
                                      placeholder="Reason for rejecting PO (required)..."
                                      className="w-full border border-gray-200 rounded-[5px] p-1.5 text-[10px] outline-none focus:border-red-400 resize-none bg-gray-50"
                                    />
                                    <div className="flex gap-1.5 justify-end">
                                      <button
                                        type="button"
                                        onClick={() => { setPoRejectTargetMsgId(null); setPoRejectReason(''); }}
                                        className="px-2 py-1 text-[10px] font-medium text-gray-500 bg-gray-100 rounded-[5px] border-none cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!poRejectReason.trim() || isPoSubmitting}
                                        onClick={async () => {
                                          setIsPoSubmitting(true);
                                          try {
                                            const qId = typeof msg.quotationId === 'object' ? (msg.quotationId as any)._id : msg.quotationId;
                                            await quotationApi.rejectQuotation(qId, poRejectReason.trim());
                                            toast.success('PO rejected');
                                            setPoRejectTargetMsgId(null);
                                            setPoRejectReason('');
                                            await loadMessages();
                                            await loadConversations();
                                          } catch (err: any) {
                                            toast.error(err.response?.data?.message || 'Failed to reject PO');
                                          } finally {
                                            setIsPoSubmitting(false);
                                          }
                                        }}
                                        className="px-2.5 py-1 text-[10px] font-bold text-white bg-red-600 rounded-[5px] border-none cursor-pointer disabled:opacity-50"
                                      >
                                        {isPoSubmitting ? 'Rejecting…' : 'Confirm Reject'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div className="flex gap-1.5 mt-2">
                                  <button
                                    onClick={() => {
                                      setPoRejectTargetMsgId(msg._id);
                                      setPoRejectReason('');
                                    }}
                                    className="flex-1 py-1.5 bg-white border border-orange-300 text-orange-700 hover:bg-orange-50 text-[10px] font-bold rounded-[6px] cursor-pointer transition-colors"
                                  >
                                    ✕ Reject PO
                                  </button>
                                  <button
                                    disabled={isPoSubmitting}
                                    onClick={async (e) => {
                                      const btn = e.currentTarget;
                                      const origText = btn.innerText;
                                      btn.disabled = true;
                                      btn.innerText = 'Approving...';
                                      try {
                                        const qId = typeof msg.quotationId === 'object' ? (msg.quotationId as any)._id : msg.quotationId;
                                        await quotationApi.supplierApprove(qId);
                                        toast.success('PO Approved!');
                                        await loadMessages();
                                        await loadConversations();
                                      } catch (err: any) {
                                        btn.disabled = false;
                                        btn.innerText = origText;
                                        toast.error(err.response?.data?.message || 'Failed to approve PO');
                                      }
                                    }}
                                    className="flex-1 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold rounded-[6px] cursor-pointer border-none transition-colors disabled:opacity-50"
                                  >
                                    ✓ Approve PO
                                  </button>
                                </div>
                              );
                            }
                            return <p className="text-[10px] font-bold text-orange-600 m-0 italic">Approved</p>;
                          })()}
                        </div>
                      </div>
                    );
                  }
                  if (msg.messageType === 'payment_request') {
                    const isCOD = msg.metadata?.requestType === 'cod' || msg.text?.includes('COD');
                    const isCredit = msg.metadata?.requestType === 'credit' || msg.text?.includes('Credit');
                    const isBalance = msg.metadata?.requestType === 'balance' || msg.text?.includes('Balance');
                    const title = isCOD ? 'COD Payment Required' : isCredit ? 'Credit Payment Required' : isBalance ? 'Balance Payment Required' : 'Advance Payment Required';
                    const badgeColor = isCOD ? 'bg-blue-500' : isCredit ? 'bg-indigo-500' : isBalance ? 'bg-amber-500' : 'bg-[#eab308]';
                    const textColor = isCOD ? 'text-blue-700' : isCredit ? 'text-indigo-700' : isBalance ? 'text-amber-700' : 'text-[#ca8a04]';
                    const bgColor = isCOD ? 'bg-blue-50 border-blue-200' : isCredit ? 'bg-indigo-50 border-indigo-200' : isBalance ? 'bg-amber-50 border-amber-200' : 'bg-[#fefce8] border-[#fef08a]';
                    const btnBg = isCOD ? 'bg-blue-600 hover:bg-blue-700' : isCredit ? 'bg-indigo-600 hover:bg-indigo-700' : isBalance ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#eab308] hover:bg-[#ca8a04]';

                    return (
                      <div key={msg._id || idx} className="w-full flex justify-center py-1">
                        <div className={`w-[90%] ${bgColor} border rounded-[10px] p-3 shadow-sm relative overflow-hidden`}>
                          <div className={`absolute top-0 left-0 w-1 h-full ${badgeColor}`}></div>
                          <p className={`text-[10px] font-bold ${textColor} uppercase tracking-wide m-0 mb-1`}>{title}</p>
                          <p className="text-xs text-[#334155] m-0 mb-2 whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          {user?.role === 'buyer' && (() => {
                            const isLatest = messages.filter(m => m.messageType === 'payment_request').pop()?._id === msg._id;
                            const hasProof = messages.some(m => m.messageType === 'payment_proof' && new Date(m.createdAt) > new Date(msg.createdAt));
                            if (isLatest && !hasProof) {
                              return (
                                <button
                                  onClick={() => {
                                    const input = document.createElement('input');
                                    input.type = 'file';
                                    input.accept = 'image/*,application/pdf';
                                    input.onchange = async (e: any) => {
                                      const file = e.target.files[0];
                                      if (!file) return;
                                      setPaymentProofFile(file);
                                      setPaymentMsgContext(msg);
                                      setShowPaymentProofModal(true);
                                      setPaymentUtr('');
                                    };
                                    input.click();
                                  }}
                                  className={`w-full py-1.5 ${btnBg} text-white text-[11px] font-bold rounded-[6px] cursor-pointer border-none transition-colors`}
                                >
                                  Upload Payment Proof
                                </button>
                              );
                            }
                            return <p className={`text-[10px] font-bold ${textColor} m-0 italic`}>Proof Uploaded</p>;
                          })()}
                        </div>
                      </div>
                    );
                  }
                  if (msg.messageType === 'payment_proof') {
                    return (
                      <div key={msg._id || idx} className="w-full flex justify-center py-1">
                        <div className="w-[90%] bg-[#f0fdf4] border border-[#bbf7d0] rounded-[10px] p-3 shadow-sm relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-1 h-full bg-[#22c55e]"></div>
                          <p className="text-[10px] font-bold text-[#166534] uppercase tracking-wide m-0 mb-1">Payment Proof Uploaded</p>
                          {msg.metadata?.paymentUtrNumber && (
                            <p className="text-xs font-semibold text-[#14532d] m-0 mb-1.5">
                              UTR: <span className="font-mono bg-[#dcfce7] px-1.5 py-0.5 rounded text-[#166534] border border-[#bbf7d0]">{msg.metadata.paymentUtrNumber}</span>
                            </p>
                          )}
                          {msg.metadata?.paymentProofUrl && (
                            <div className="mb-2 rounded-[6px] overflow-hidden border border-[#bbf7d0]">
                              <a href={msg.metadata.paymentProofUrl} target="_blank" rel="noreferrer" className="block text-center py-1.5 bg-[#dcfce7] text-[#166534] text-[10px] font-bold hover:bg-[#bbf7d0] transition-colors no-underline">
                                📄 View Payment Proof
                              </a>
                            </div>
                          )}
                          {user?.role === 'supplier' && (() => {
                            const isLatest = messages.filter(m => m.messageType === 'payment_proof').pop()?._id === msg._id;
                            const isVerified = messages.some(m => m.messageType === 'payment_verified' && new Date(m.createdAt) > new Date(msg.createdAt));
                            if (isLatest && !isVerified) {
                              return (
                                <button
                                  onClick={async (e) => {
                                    const btn = e.currentTarget;
                                    btn.disabled = true;
                                    btn.innerText = 'Confirming...';
                                    try {
                                      const anyQuoteWithOrder = messages.slice().reverse().find(m => (m.messageType === 'quotation' || m.messageType === 'buyer_counter_offer') && (m.quotationId as any)?.orderId);
                                      const fallbackOrderId = (anyQuoteWithOrder?.quotationId as any)?.orderId?._id || (anyQuoteWithOrder?.quotationId as any)?.orderId;
                                      const orderId = msg.metadata?.orderId || (msg.quotationId as any)?.orderId?._id || (msg.quotationId as any)?.orderId || fallbackOrderId;
                                      if (!orderId) throw new Error('Order ID not found in Chat');

                                      await apiClient.post(`/orders/${orderId}/payment-verify`);
                                      toast.success('Payment confirmed successfully');
                                      loadMessages();
                                    } catch (err: any) {
                                      btn.disabled = false;
                                      btn.innerText = 'Confirm Payment Received';
                                      toast.error(err.response?.data?.message || 'Failed to confirm payment');
                                    }
                                  }}
                                  className="w-full py-1.5 bg-[#22c55e] hover:bg-[#16a34a] text-white text-[11px] font-bold rounded-[6px] cursor-pointer border-none transition-colors disabled:opacity-50"
                                >
                                  Confirm Payment Received
                                </button>
                              );
                            }
                            return <p className="text-[10px] font-bold text-[#166534] m-0 italic">Payment Confirmed</p>;
                          })()}
                        </div>
                      </div>
                    );
                  }
                  if (msg.messageType === 'payment_verified') {
                    const isCOD = msg.text?.includes('COD');
                    const isCredit = msg.text?.includes('Credit');
                    const title = isCOD ? 'COD Payment Confirmed' : isCredit ? 'Credit Payment Confirmed' : 'Payment Confirmed';
                    const badgeColor = isCOD ? 'bg-blue-500' : isCredit ? 'bg-indigo-500' : 'bg-[#10b981]';
                    const textColor = isCOD ? 'text-blue-700' : isCredit ? 'text-indigo-700' : 'text-[#047857]';
                    const bgColor = isCOD ? 'bg-blue-50 border-blue-200' : isCredit ? 'bg-indigo-50 border-indigo-200' : 'bg-[#ecfdf5] border-[#a7f3d0]';
                    return (
                      <div key={msg._id || idx} className="w-full flex justify-center py-1">
                        <div className={`w-[90%] ${bgColor} border rounded-[10px] p-3 shadow-sm relative overflow-hidden`}>
                          <div className={`absolute top-0 left-0 w-1 h-full ${badgeColor}`}></div>
                          <p className={`text-[10px] font-bold ${textColor} uppercase tracking-wide m-0 mb-1`}>{title}</p>
                          <p className="text-xs text-[#334155] m-0 whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        </div>
                      </div>
                    );
                  }
                  const bubbleImages = (msg.metadata?.images && msg.metadata.images.length > 0)
                    ? msg.metadata.images
                    : (Array.isArray(msg.metadata?.negotiationItems)
                      ? msg.metadata.negotiationItems.map((it: any) => it.imageUrl || it.image).filter(Boolean)
                      : (msg.metadata?.imageUrl ? [msg.metadata.imageUrl] : []));

                  return (
                    <div key={msg._id || idx} className={`whitespace-pre-wrap leading-snug max-w-[80%] px-3 py-2 rounded-[8px] text-[0.9rem] relative ${isMine ? 'self-end bg-primary text-white rounded-br-[2px]' : 'self-start bg-cream text-gray-800 rounded-bl-[4px] shadow-sm'}`}>
                      {bubbleImages.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-1.5">
                          {bubbleImages.slice(0, 4).map((img: string, bIdx: number) => (
                            <img
                              key={bIdx}
                              src={img}
                              alt="Product"
                              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              className="w-9 h-9 rounded object-cover border border-white/20"
                            />
                          ))}
                          {bubbleImages.length > 4 && (
                            <span className="w-9 h-9 rounded flex items-center justify-center text-[10px] font-bold bg-black/20 text-white">
                              +{bubbleImages.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mb-0.5">{msg.text}</div>
                      {isMine && (
                        <div className="flex justify-end text-[10px] opacity-70">
                          {msg.isRead ? <CheckCheck size={12} className="text-sky-300" /> : <Check size={12} className="text-white/60" />}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Quick replies — available in all chats */}
          {panel === 'chat' && (
            <div className="px-3 py-2 border-t border-gray-100 bg-white shrink-0">
              {isNegotiating ? (
                <div className="p-3 text-center text-[11px] font-semibold text-orange-600 bg-orange-50 rounded-[8px] border border-orange-200">
                  Chat is disabled during active negotiation. Please use the quotation buttons above.
                </div>
              ) : customMsgOpen ? (
                <div className="flex flex-col gap-1.5">
                  <textarea
                    autoFocus
                    rows={2}
                    value={customMsgText}
                    onChange={e => setCustomMsgText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        const t = customMsgText.trim();
                        if (t) { handleQuickReply(t); setCustomMsgText(''); setCustomMsgOpen(false); }
                      }
                    }}
                    placeholder={user?.role === 'supplier' ? 'Type your reply…' : 'Type your question…'}
                    className="w-full border border-gray-200 rounded-[8px] px-2.5 py-2 text-[12px] text-slate-800 outline-none focus:border-orange-400 resize-none"
                  />
                  <div className="flex gap-1.5 justify-end">
                    <button
                      onClick={() => { setCustomMsgOpen(false); setCustomMsgText(''); }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-gray-500 bg-gray-50 border border-gray-200 rounded-[6px] cursor-pointer">
                      Cancel
                    </button>
                    <button
                      disabled={!customMsgText.trim()}
                      onClick={() => {
                        const t = customMsgText.trim();
                        if (t) { handleQuickReply(t); setCustomMsgText(''); setCustomMsgOpen(false); }
                      }}
                      className="px-3 py-1 text-[11px] font-bold text-white bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] rounded-[6px] border-none cursor-pointer disabled:opacity-40">
                      Send
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider m-0 mb-1.5">Quick Replies</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {(user?.role === 'supplier'
                      ? [
                        { label: '⏳ Processing', text: 'Your order is currently being processed. We will update you soon.' },
                        { label: '🚚 Shipped', text: 'Your order has been shipped and is on the way.' },
                        { label: '📬 Confirm delivery', text: 'Could you please confirm if you have received the order?' },
                        { label: '🕐 24 hrs update', text: 'We will update you on your order status within 24 hours.' },
                      ]
                      : [
                        { label: '📦 Order status?', text: 'Hi, could you please share the current status of my order?' },
                        { label: '⏳ No update yet', text: "I haven't received any update on my order yet." },
                        { label: 'Order received', text: 'I have received my order. Thank you!' },
                        { label: '❓ Have a question', text: '' },
                      ]
                    ).map(qr => (
                      <button
                        key={qr.label}
                        onClick={() => {
                          if (qr.label.startsWith('❓')) { setCustomMsgOpen(true); }
                          else { handleQuickReply(qr.text); }
                        }}
                        className="shrink-0 px-2.5 py-1 text-[10px] font-semibold text-gray-500 bg-gray-50 border border-gray-200 rounded-full cursor-pointer hover:border-orange-400 hover:text-orange-600 hover:bg-orange-50 transition-colors whitespace-nowrap"
                      >
                        {qr.label}
                      </button>
                    ))}
                    {user?.role === 'supplier' && (
                      <button
                        onClick={() => setCustomMsgOpen(true)}
                        className="shrink-0 px-2.5 py-1 text-[10px] font-semibold text-orange-600 bg-orange-50 border border-orange-200 rounded-full cursor-pointer hover:bg-orange-100 transition-colors whitespace-nowrap">
                        ✏️ Write your reply
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* MINIMIZED: pill bar */}
      {uiState === 'MINIMIZED' && activeConv && (
        <div
          onClick={() => { setUiState('ACTIVE'); setPanel('chat'); }}
          className="w-[280px] max-sm:w-full bg-cream rounded-[8px] shadow-[0_4px_20px_rgba(0,0,0,0.12)] border border-black/[0.06] px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer animate-slide-up hover:shadow-[0_6px_24px_rgba(0,0,0,0.16)] transition-shadow"
        >
          <div className="w-[34px] h-[34px] rounded-full bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] flex items-center justify-center font-bold text-white text-[13px] shrink-0">
            {otherUser?.name?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[13px] font-semibold text-slate-900 block truncate">{otherUser?.name || (user?.role === 'supplier' ? 'Buyer' : 'Supplier')}</span>
            <span className="text-[11px] text-[#888] block truncate">{activeConv.lastMessage || 'Tap to continue…'}</span>
          </div>
          <div onClick={e => e.stopPropagation()}>
            <button onClick={handleClose} className="bg-transparent border-none text-[#888] cursor-pointer p-1">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Bubble */}
      <div
        onClick={handleBubbleClick}
        className="w-14 h-14 rounded-full bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] shadow-[0_6px_20px_rgba(255,77,77,0.4)] flex items-center justify-center text-white cursor-pointer relative shrink-0 transition-[transform,box-shadow] duration-[250ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.12] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(255,77,77,0.5)] active:scale-[0.96]"
      >
        {uiState === 'ACTIVE' ? <ChevronDown size={26} /> : (
          <>
            <MessageCircle size={26} />
            {totalUnread > 0 && (
              <div className="absolute -top-[3px] -right-[3px] bg-[#e53935] text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-[9px] flex items-center justify-center border-2 border-white px-1">
                {totalUnread > 99 ? '99+' : totalUnread}
              </div>
            )}
          </>
        )}
      </div>

      {/* Quotation Form Modal */}
      {isQuoteModalOpen && !showPreview && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[100]" onClick={() => setIsQuoteModalOpen(false)}>
          <div className="bg-white rounded-2xl w-full max-w-[440px] max-h-[90vh] overflow-y-auto p-5 shadow-[0_8px_32px_rgba(0,0,0,0.2)]" onClick={e => e.stopPropagation()}>
            <h2 className="m-0 mb-4 text-base font-bold text-slate-900">Send Quotation</h2>

            <div className="flex flex-col gap-3">
              {/* Item Name */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1 font-semibold">Item Name</label>
                <input type="text" value={quoteForm.itemName}
                  onChange={e => setQuoteForm(p => ({ ...p, itemName: e.target.value }))}
                  className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
              </div>

              {/* HSN + Quantity */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-[11px] text-[#666] mb-1 font-semibold">HSN Code</label>
                  <input type="text" value={quoteForm.hsnCode} placeholder="Optional"
                    onChange={e => setQuoteForm(p => ({ ...p, hsnCode: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
                </div>
                <div className="flex-1">
                  <label className="block text-[11px] text-[#666] mb-1 font-semibold">Quantity</label>
                  <input type="number" min="1" value={quoteForm.quantity}
                    onChange={e => setQuoteForm(p => ({ ...p, quantity: Number(e.target.value) }))}
                    onWheel={e => e.currentTarget.blur()}
                    className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
                </div>
              </div>

              {/* Taxable Amount */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1 font-semibold">Amount ₹ (before GST)</label>
                <input type="number" min="0" value={quoteForm.price}
                  onChange={e => setQuoteForm(p => ({ ...p, price: Number(e.target.value) }))}
                  onWheel={e => e.currentTarget.blur()}
                  className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
              </div>

              {/* GST Type */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1.5 font-semibold">GST Type</label>
                <div className="flex gap-2">
                  {(['CGST_SGST', 'IGST', 'exempt'] as const).map(t => (
                    <button key={t} type="button"
                      className={`flex-1 py-1.5 text-[11px] font-bold rounded-[6px] border cursor-pointer transition-colors ${quoteForm.gstType === t ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-500 border-gray-200 hover:border-orange-400'}`}
                      onClick={() => setQuoteForm(p => ({ ...p, gstType: t }))}>
                      {t === 'CGST_SGST' ? 'CGST+SGST' : t === 'IGST' ? 'IGST' : 'Exempt'}
                    </button>
                  ))}
                </div>
              </div>

              {/* GST Rate */}
              {quoteForm.gstType !== 'exempt' && (
                <div>
                  <label className="block text-[11px] text-[#666] mb-1.5 font-semibold">GST Rate</label>
                  <div className="flex gap-2">
                    {[5, 12, 18, 28].map(r => (
                      <button key={r} type="button"
                        className={`flex-1 py-1.5 text-[11px] font-bold rounded-[6px] border cursor-pointer transition-colors ${quoteForm.gstRate === r ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-500 border-gray-200 hover:border-orange-400'}`}
                        onClick={() => setQuoteForm(p => ({ ...p, gstRate: r }))}>
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Shipping + Delivery */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-[11px] text-[#666] mb-1 font-semibold">Shipping ₹</label>
                  <input type="number" min="0" value={quoteForm.shipping}
                    onChange={e => setQuoteForm(p => ({ ...p, shipping: Number(e.target.value) }))}
                    onWheel={e => e.currentTarget.blur()}
                    className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
                </div>
                <div className="flex-1">
                  <label className="block text-[11px] text-[#666] mb-1 font-semibold">Delivery Timeline</label>
                  <input type="text" value={quoteForm.deliveryTimeline} placeholder="e.g. 7–10 days"
                    onChange={e => setQuoteForm(p => ({ ...p, deliveryTimeline: e.target.value }))}
                    className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
                </div>
              </div>

              {/* Shipping Notes */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1 font-semibold">Shipping Notes</label>
                <input type="text" value={quoteForm.shippingNotes} placeholder="e.g. Ex-factory, door delivery included"
                  onChange={e => setQuoteForm(p => ({ ...p, shippingNotes: e.target.value }))}
                  className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none" />
              </div>

              {/* Terms */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1 font-semibold">Terms & Conditions</label>
                <textarea rows={2} value={quoteForm.terms}
                  onChange={e => setQuoteForm(p => ({ ...p, terms: e.target.value }))}
                  className="w-full px-2.5 py-2 border border-gray-200 rounded-[8px] text-[13px] outline-none resize-none" />
              </div>

              {/* Price Highlight (Optional) */}
              <div>
                <label className="block text-[11px] text-[#666] mb-1 font-semibold">Price Highlight (Optional)</label>
                <div className="flex gap-2">
                  {(['', 'Best Price', 'Last Price'] as const).map(t => (
                    <button
                      key={t || 'none'}
                      type="button"
                      className={`flex-1 py-1.5 text-xs font-bold rounded-[6px] border cursor-pointer transition-colors ${quoteForm.priceTag === t
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-orange-400'
                        }`}
                      onClick={() => setQuoteForm(p => ({ ...p, priceTag: t }))}
                    >
                      {t || 'None'}
                    </button>
                  ))}
                </div>
                {quoteForm.priceTag === 'Last Price' && (
                  <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[6px] p-2 mt-1.5 m-0 flex items-start gap-1">
                    <span>🔒</span>
                    <span><strong>Final Offer:</strong> Choosing <strong>Last Price</strong> disables further negotiations for the buyer.</span>
                  </p>
                )}
                {quoteForm.priceTag === 'Best Price' && (
                  <p className="text-[10px] text-amber-800 bg-amber-50/60 border border-amber-200/70 rounded-[6px] p-2 mt-1.5 m-0 flex items-start gap-1">
                    <span>⚡</span>
                    <span><strong>Highlight:</strong> Displays a <strong>Best Price</strong> badge to the buyer while keeping negotiations open.</span>
                  </p>
                )}
              </div>

              {/* Live Breakdown */}
              <div className="bg-gray-50 border border-gray-200 rounded-[8px] px-3 py-2.5 flex flex-col gap-1 text-[12px]">
                <div className="flex justify-between text-gray-500">
                  <span>Amount</span>
                  <span className="font-semibold">₹{quoteForm.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                {quoteForm.gstType !== 'exempt' ? (
                  quoteForm.gstType === 'IGST' ? (
                    <div className="flex justify-between text-blue-600">
                      <span>IGST @ {quoteForm.gstRate}%</span>
                      <span className="font-semibold">₹{computedGstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-blue-600">
                        <span>CGST @ {quoteForm.gstRate / 2}%</span>
                        <span className="font-semibold">₹{(computedGstAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-blue-600">
                        <span>SGST @ {quoteForm.gstRate / 2}%</span>
                        <span className="font-semibold">₹{(computedGstAmount / 2).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    </>
                  )
                ) : (
                  <div className="flex justify-between text-gray-400"><span>GST</span><span>Exempt / Nil</span></div>
                )}
                {quoteForm.shipping > 0 && (
                  <div className="flex justify-between text-gray-500">
                    <span>Shipping</span>
                    <span className="font-semibold">₹{quoteForm.shipping.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-[13px] border-t border-gray-200 pt-1.5 mt-0.5 text-slate-900">
                  <span>Grand Total</span>
                  <span>₹{computedGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 mt-4">
              <button onClick={() => setIsQuoteModalOpen(false)}
                className="flex-1 py-2.5 rounded-[8px] border-none text-[13px] font-semibold bg-gray-100 text-[#666] cursor-pointer">Cancel</button>
              <button
                disabled={!quoteForm.itemName.trim() || quoteForm.price <= 0 || quoteForm.quantity <= 0}
                onClick={() => setShowPreview(true)}
                className="flex-1 py-2.5 rounded-[8px] border-none text-[13px] font-semibold bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">Preview & Send →</button>
            </div>
          </div>
        </div>
      )}

      {/* Quotation Preview / Confirm Modal */}
      {isQuoteModalOpen && showPreview && (
        <div className="fixed inset-0 bg-black/65 flex items-center justify-center p-4 z-[100]" onClick={() => setShowPreview(false)}>
          <div className="bg-white rounded-[16px] w-full max-w-[380px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.22)]" onClick={e => e.stopPropagation()}>
            <div className="px-4 py-3.5 bg-gray-50 border-b border-gray-100">
              <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest m-0 mb-0.5">How the buyer will see this</p>
              <h3 className="text-sm font-extrabold text-slate-900 m-0">Confirm & Send Quotation</h3>
            </div>
            <div className="p-3.5">
              <QuotePreviewCard form={quoteForm} gstAmount={computedGstAmount} grandTotal={computedGrandTotal} />
            </div>
            <div className="px-4 pb-4 pt-1 flex gap-2.5">
              <button
                className="flex-1 py-2.5 text-[13px] font-semibold text-[#475569] bg-gray-50 border border-gray-200 rounded-[10px] cursor-pointer hover:bg-gray-100 transition-colors"
                onClick={() => setShowPreview(false)}>
                ← Edit
              </button>
              <button
                className="flex-1 py-2.5 text-[13px] font-bold text-white bg-gradient-to-br from-[#ff4d4d] to-[#f9a825] rounded-[10px] border-none cursor-pointer hover:opacity-90 transition-opacity"
                onClick={handleCreateQuotation}>
                ✓ Confirm & Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Proof Modal */}
      {showPaymentProofModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4" onClick={() => !isUploadingProof && setShowPaymentProofModal(false)}>
          <div className="bg-white rounded-[12px] p-4 max-w-xs w-full shadow-lg" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-slate-800 m-0 mb-1">Upload Payment Proof</h3>
            <p className="text-[11px] text-gray-500 m-0 mb-3">Enter the UTR / transaction number for verification.</p>
            <div className="flex flex-col gap-2">
              <div>
                <label className="text-[10px] font-semibold text-gray-500 block mb-1">UTR / Transaction ID *</label>
                <input
                  type="text"
                  value={paymentUtr}
                  onChange={e => setPaymentUtr(e.target.value)}
                  placeholder="e.g. 123456789012"
                  className="w-full border border-gray-200 rounded-[6px] px-2.5 py-1.5 text-xs outline-none focus:border-orange-400"
                />
              </div>
              {paymentProofFile && (
                <div className="text-[10px] text-gray-600 bg-gray-50 p-2 rounded border border-gray-200 truncate">
                  📎 {paymentProofFile.name}
                </div>
              )}
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  disabled={isUploadingProof}
                  onClick={() => setShowPaymentProofModal(false)}
                  className="flex-1 py-1.5 text-xs font-semibold text-gray-500 bg-gray-100 rounded-[6px] border-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!paymentUtr.trim() || isUploadingProof}
                  onClick={async () => {
                    if (!paymentProofFile || !paymentUtr.trim() || !paymentMsgContext) return;
                    setIsUploadingProof(true);
                    try {
                      const res = await uploadService.uploadImage(paymentProofFile);
                      const proofUrl = typeof res === 'object' && res.url ? res.url : res;

                      const anyQuoteWithOrder = messages.slice().reverse().find(m => (m.messageType === 'quotation' || m.messageType === 'buyer_counter_offer') && (m.quotationId as any)?.orderId);
                      const fallbackOrderId = (anyQuoteWithOrder?.quotationId as any)?.orderId?._id || (anyQuoteWithOrder?.quotationId as any)?.orderId;
                      const orderId = paymentMsgContext.metadata?.orderId || (paymentMsgContext.quotationId as any)?.orderId?._id || (paymentMsgContext.quotationId as any)?.orderId || fallbackOrderId;

                      if (!orderId) throw new Error('Order ID not found in Chat');

                      await apiClient.post(`/orders/${orderId}/payment-proof`, {
                        paymentProofUrl: proofUrl,
                        paymentUtrNumber: paymentUtr
                      });

                      toast.success('Payment proof uploaded');
                      setShowPaymentProofModal(false);
                      loadMessages();
                    } catch (err: any) {
                      toast.error(err.response?.data?.message || 'Failed to upload proof');
                    } finally {
                      setIsUploadingProof(false);
                    }
                  }}
                  className="flex-1 py-1.5 text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-[6px] border-none cursor-pointer disabled:opacity-50"
                >
                  {isUploadingProof ? 'Uploading…' : 'Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
