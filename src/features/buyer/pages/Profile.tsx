import React, { useState } from 'react';
import { useAppSelector, useAppDispatch } from '@/store/hooks';
import env from '@/config/env';
import { toast } from 'react-hot-toast';
import { useSearchParams, useNavigate, Navigate, useLocation } from 'react-router-dom';
import {
  User, Package, MapPin, Bell, Heart,
  X, Mail, Phone, ShoppingBag, ShoppingCart,
  LogOut, ChevronRight, Star, Clock, Check, MessageCircle,
  Plus, Trash2, Edit2, CheckCircle2, BookUser, ClipboardList,
  CheckCheck, Truck, Tag, LocateFixed
} from 'lucide-react';
import { notificationApi, type INotification } from '@/features/notifications/notificationApi';
import { setCredentials, logout } from '@/features/auth/store/auth.slice';
import authService from '@/features/auth/services/auth.service';
import ProductCard from '@/features/product/components/ProductCard';
import ChatInbox from '@/features/chat/components/ChatInbox';
import { useSocket } from '@/shared/contexts/SocketContext';
import { chatApi } from '@/features/chat/services/chat.api';
import adminService from '@/features/admin/services/admin.service';
import RaiseTicketForm from '../components/RaiseTicketForm';
import { Camera, Loader2 } from 'lucide-react';
import OrderList from '../components/OrderList';
import { orderApi } from '@/features/order/services/order.api';
import { addressApi } from '@/features/buyer/services/address.api';
import { indiaStates, stateCityMap } from '@/utils/indiaAddressData';
import { useLocateMe } from '@/shared/hooks/useLocateMe';
import Navbar from '@/features/landing/components/Navbar';
import Modal from '@/shared/components/ui/Modal';
import KycField, { type KycDocValue } from '@/shared/components/ui/KycField';
import { validateKycFieldValue } from '@/shared/utils/validators';
import AccountOverviewSection from '@/features/buyer/components/AccountOverviewSection';
import MyRequirementsList from '@/features/buyer/components/MyRequirementsList';
import BuyerHelpDeskCard from '@/features/buyer/components/BuyerHelpDeskCard';
import { CartContent } from '@/features/buyer/pages/Cart';
import { CheckoutContent } from '@/features/order/pages/Checkout';
import Button from '@/shared/components/ui/Button';
import { buyerProfileApi } from '@/features/buyer/services/buyer-profile.api';
import { compressImage } from '@/shared/utils/compressImage';

// Local input styling utilities
const inputCls = (hasError = false) =>
  `w-full border ${hasError ? 'border-[#dc2626] bg-[#fef2f2]' : 'border-[#e2e8f0]'} rounded-[8px] px-3 py-2.5 text-sm text-[#1e293b] outline-none focus:border-primary transition-colors`;



const emptyAddressForm = {
  fullName: '',
  phone: '',
  pincode: '',
  state: '',
  city: '',
  houseNo: '',
  area: '',
  isDefault: false,
};




const Profile: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user) as any;
  const wishlistItems = useAppSelector((state) => state.wishlist.items);
  const cartItems = useAppSelector((state) => state.cart.items);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const checkoutBuyNowItem = location.state?.buyNowItem;
  const activeTab = searchParams.get('tab') || 'overview';
  const setActiveTab = (tab: string) => setSearchParams({ tab });

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [gstDoc, setGstDoc] = useState<KycDocValue>({
    number: user?.kyc?.gst?.number || user?.gstin || '',
    documentUrl: user?.kyc?.gst?.documentUrl || '',
    mimeType: user?.kyc?.gst?.mimeType,
    status: user?.kyc?.gst?.status,
    rejectionReason: user?.kyc?.gst?.rejectionReason,
  });
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', message: '' });
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [orderCount, setOrderCount] = useState(0);
  const [totalOrderCount, setTotalOrderCount] = useState(0);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [requirementsCount, setRequirementsCount] = useState(0);
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : '';
  const isEmailVerified = user?.isEmailVerified || false;
  const { socket } = useSocket();
  const [totalUnread, setTotalUnread] = useState(0);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notifPage, setNotifPage] = useState(1);
  const NOTIF_PAGE_SIZE = 15;
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressSubmitting, setAddressSubmitting] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressForm, setAddressForm] = useState(emptyAddressForm);
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});

  const defaultAddress = addresses.find(a => a.isDefault) || addresses[0];
  const profileAddress = user?.address?.city ? {
    _id: 'profile-address',
    fullName: user?.name || 'Saved Address',
    phone: user?.phone || '',
    pincode: user.address.pincode,
    state: user.address.state,
    city: user.address.city,
    houseNo: user.address.fullAddress || '',
    area: '',
    isDefault: addresses.length === 0,
    isProfileAddress: true,
  } : null;
  const primaryAddress = defaultAddress || profileAddress;

  const addressList = addresses.length > 0
    ? addresses
    : profileAddress
      ? [profileAddress]
      : [];

  const formatAddressLine = (addr: any) => {
    const firstLine = [addr.houseNo, addr.area].filter(Boolean).join(', ');
    const secondLine = [addr.city, addr.state].filter(Boolean).join(', ');
    return { firstLine, secondLine: [secondLine, addr.pincode].filter(Boolean).join(' - ') };
  };

  const fetchUnreadCount = async () => {
    try {
      const conversations = await chatApi.getConversations();
      const uid = user?._id || user?.id;
      const count = conversations.reduce((acc: number, conv: any) => {
        const unread = conv.unreadCount?.[uid] || conv.unreadCount?.[user?.id] || 0;
        return acc + unread;
      }, 0);
      setTotalUnread(count);
    } catch (err) {
      console.error('Failed to fetch unread count for profile badge');
    }
  };

  React.useEffect(() => {
    if (user) fetchUnreadCount();
  }, [user]);

  // Keep the sidebar badge live + clear it when the buyer reads a chat
  React.useEffect(() => {
    if (!socket) return;
    const refresh = () => fetchUnreadCount();
    socket.on('new_notification', refresh);
    socket.on('messages_read', refresh);
    return () => { socket.off('new_notification', refresh); socket.off('messages_read', refresh); };
  }, [socket, user]);

  React.useEffect(() => {
    if (!socket) return;
    const handleNewMsg = () => fetchUnreadCount();
    socket.on('new_notification', handleNewMsg);
    return () => { socket.off('new_notification', handleNewMsg); };
  }, [socket]);

  const fetchOrderCount = async () => {
    try {
      const res = await orderApi.list();
      const all = res.data ?? [];
      const DONE = new Set(['completed', 'delivered', 'cancelled']);
      const PENDING_STATUSES = new Set(['pending', 'paid', 'processing', 'packed', 'shipped', 'awaiting_confirmation']);
      setTotalOrderCount(all.length);
      setOrderCount(all.filter((o: any) => !DONE.has(o.status)).length);
      setPendingOrderCount(all.filter((o: any) => PENDING_STATUSES.has(o.status)).length);
    } catch (err) {
      console.error('Failed to fetch order count');
    }
  };

  const fetchRequirementsCount = async () => {
    try {
      const list = await buyerProfileApi.getMyRequirements();
      setRequirementsCount(list.filter(r => r.status !== 'Closed').length);
    } catch (err) {
      console.error('Failed to fetch requirements count');
    }
  };

  React.useEffect(() => {
    if (user) {
      fetchOrderCount();
      fetchRequirementsCount();
    }
  }, [user]);

  const fetchAddresses = async () => {
    setAddressesLoading(true);
    try {
      const data = await addressApi.getAddresses();
      setAddresses(data);
    } catch (err) {
      console.error('Failed to fetch addresses');
    } finally {
      setAddressesLoading(false);
    }
  };

  React.useEffect(() => {
    if (user) fetchAddresses();
  }, [user]);

  const fetchNotifications = async () => {
    setNotificationsLoading(true);
    try {
      const data = await notificationApi.getAll();
      setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch notifications');
    } finally {
      setNotificationsLoading(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'notifications' && user) {
      setNotifPage(1);
      fetchNotifications();
    }
  }, [activeTab, user]);

  React.useEffect(() => {
    if (activeTab === 'overview' && searchParams.get('scrollTo') === 'requirement') {
      const timer = setTimeout(() => {
        document.getElementById('buyer-requirement-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [activeTab, searchParams]);

  const handleMarkNotifRead = async (id: string) => {
    try {
      await notificationApi.markRead(id);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    } catch {}
  };

  const handleMarkAllNotifRead = async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch {}
  };

  // Redirect admin/superadmin users to admin dashboard (placed after all hooks)
  if (user?.role === 'admin' || user?.role === 'superadmin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const validateAddressForm = () => {
    const nextErrors: Record<string, string> = {};
    if (!addressForm.fullName.trim()) nextErrors.fullName = 'Full name is required';
    if (!/^\d{10}$/.test(addressForm.phone)) nextErrors.phone = 'Enter a valid 10-digit phone number';
    if (!/^\d{6}$/.test(addressForm.pincode)) nextErrors.pincode = 'Enter a valid 6-digit pincode';
    if (!addressForm.state.trim()) nextErrors.state = 'State is required';
    if (!addressForm.city.trim()) nextErrors.city = 'City is required';
    if (!addressForm.houseNo.trim()) nextErrors.houseNo = 'House/building is required';
    if (!addressForm.area.trim()) nextErrors.area = 'Area/street is required';
    setAddressErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const updateAddressField = (field: string, value: string | boolean) => {
    if (field === 'state') {
      setAddressForm(prev => ({ ...prev, state: value as string, city: '' }));
    } else {
      setAddressForm(prev => ({ ...prev, [field]: value }));
    }
    if (addressErrors[field as string]) {
      setAddressErrors(prev => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const { locate, locating, error: locateError } = useLocateMe();
  const handleLocateMe = () => {
    locate((geo) => {
      const matchedState = indiaStates.find(s => s.toLowerCase() === geo.state.toLowerCase()) || '';
      const cityOptions = matchedState ? (stateCityMap[matchedState] ?? []) : [];
      const matchedCity = cityOptions.find(c => c.toLowerCase() === geo.city.toLowerCase()) || '';

      setAddressForm(prev => ({
        ...prev,
        pincode: geo.pincode || prev.pincode,
        state: matchedState || prev.state,
        city: matchedCity || prev.city,
        houseNo: geo.houseNo || prev.houseNo,
        area: geo.area || geo.formattedAddress || prev.area,
      }));
      setAddressErrors({});
    });
  };



  const resetAddressForm = () => {
    setShowAddressForm(false);
    setEditingAddressId(null);
    setAddressForm(emptyAddressForm);
    setAddressErrors({});
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAddressForm()) return;
    setAddressSubmitting(true);
    try {
      if (editingAddressId) {
        await addressApi.updateAddress(editingAddressId, addressForm);
        toast.success('Address updated');
      } else {
        await addressApi.addAddress(addressForm);
        toast.success('Address added');
      }
      await fetchAddresses();
      resetAddressForm();
    } catch (err) {
      toast.error('Failed to save address');
    } finally {
      setAddressSubmitting(false);
    }
  };

  const handleAddressEdit = (addr: any) => {
    setAddressForm({
      fullName: addr.fullName || '',
      phone: addr.phone || '',
      pincode: addr.pincode || '',
      state: addr.state || '',
      city: addr.city || '',
      houseNo: addr.houseNo || '',
      area: addr.area || '',
      isDefault: addr.isProfileAddress ? true : !!addr.isDefault,
    });
    // Profile addresses have no real _id — treat as new address creation
    setEditingAddressId(addr.isProfileAddress ? null : addr._id);
    setShowAddressForm(true);
    setAddressErrors({});
  };

  const handleSetPrimaryAddress = async (addr: any) => {
    if (addr.isProfileAddress) {
      toast('This is already shown as your primary profile address.');
      return;
    }
    try {
      await addressApi.setDefault(addr._id);
      await fetchAddresses();
      toast.success('Primary address updated');
    } catch (err) {
      toast.error('Failed to update primary address');
    }
  };

  const handleAddressDelete = async (addr: any) => {
    if (addr.isProfileAddress) {
      toast('Profile address cannot be deleted here.');
      return;
    }
    if (!window.confirm('Delete this address?')) return;
    try {
      await addressApi.deleteAddress(addr._id);
      await fetchAddresses();
      toast.success('Address deleted');
    } catch (err) {
      toast.error('Failed to delete address');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setIsUploadingAvatar(true);
    try {
      const compressed = await compressImage(file, 400, 0.85);
      const imageUrl = await adminService.uploadImage(compressed);
      const response = await authService.updateProfile({ avatar: imageUrl });
      dispatch(setCredentials({ user: response.user }));
      toast.success('Profile picture updated successfully!');
    } catch (err) {
      console.error('Failed to upload avatar:', err);
      toast.error('Failed to update profile picture.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveInfo = async () => {
    if (user) {
      try {
        const payload: any = {};
        if (editName && editName.trim().length >= 2) payload.name = editName.trim();
        if (editEmail && editEmail.trim().length > 0) {
          if (!/^[a-z0-9]+@[a-z0-9]+\.[a-z]{2,}$/.test(editEmail.trim())) {
            toast.error('Please enter a valid email address');
            return;
          }
          payload.email = editEmail.trim();
        }
        const gstErr = validateKycFieldValue('gst', gstDoc, false);
        if (gstErr) {
          toast.error(gstErr);
          return;
        }
        const cleanGst = (gstDoc.number || '').trim().toUpperCase();
        if (cleanGst) {
          payload.gstin = cleanGst;
          payload.gstDocumentUrl = gstDoc.documentUrl;
          payload.gstMimeType = gstDoc.mimeType;
          payload.kyc = { gst: { ...gstDoc, number: cleanGst } };
        } else if (user.gstin) {
          payload.gstin = '';
          payload.gstDocumentUrl = '';
        }
        const response = await authService.updateProfile(payload);
        dispatch(setCredentials({ user: response.user }));
        setIsEditingInfo(false);
        if (editEmail !== user.email && editEmail) {
          toast.success(`Verification email sent to ${editEmail}. Please check your inbox.`);
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Failed to update profile.');
      }
    }
  };

  const handleSendVerifyEmail = async () => {
    setIsSendingEmail(true);
    try {
      await authService.sendVerificationEmail();
      toast.success('Verification email sent! Please check your inbox.');
    } catch (err) {
      toast.error('Failed to send verification email.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleEnquirySubmit = async () => {
    if (enquiryForm.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    if (enquiryForm.phone.trim().length < 10) {
      toast.error('Enter a valid phone number (at least 10 digits).');
      return;
    }
    if (enquiryForm.message.trim().length < 10) {
      toast.error('Please describe your query in at least 10 characters.');
      return;
    }
    setEnquirySubmitting(true);
    try {
      await adminService.submitEnquiry(enquiryForm);
      toast.success('Our team will contact you soon!');
      setEnquiryForm(prev => ({ ...prev, message: '' }));
    } catch (err: any) {
      const firstFieldError = err?.response?.data?.errors?.[0]?.message;
      toast.error(firstFieldError || err?.response?.data?.message || 'Failed to submit. Please try again.');
    } finally {
      setEnquirySubmitting(false);
    }
  };

  const menuItems = [
    { id: 'overview', label: 'Account Overview', icon: User },
    ...(!env.IS_DUKAANDAR ? [{ id: 'requirements', label: 'My Requirements', icon: ClipboardList, badge: requirementsCount }] : []),
    { id: 'orders', label: 'My Orders', icon: Package, badge: orderCount },
    { id: 'cart', label: 'My Cart', icon: ShoppingCart, badge: cartItems.length },
    ...(!env.IS_DUKAANDAR ? [{ id: 'messages', label: 'Enquiries', icon: MessageCircle, badge: totalUnread }] : []),
    { id: 'wishlist', label: 'Wishlist', icon: Heart, badge: wishlistItems.length },
    { id: 'addresses', label: 'Addresses', icon: MapPin },

    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'contactus', label: 'Contact Us', icon: MessageCircle },
  ];













  const AvatarContent = () => (
    <>
      {isUploadingAvatar ? (
        <Loader2 className="animate-spin text-white/70" size={24} />
      ) : user?.avatar ? (
        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
      ) : (
        <span className="text-2xl font-extrabold">{user?.name ? user.name.charAt(0).toUpperCase() : 'U'}</span>
      )}
    </>
  );

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <Navbar />
      <div className="flex flex-1 min-h-0 bg-[#f8fafc] max-lg:flex-col">
        <aside className="w-[260px] max-lg:w-full bg-white border-r border-[#eef2f6] flex flex-col shrink-0 max-lg:border-r-0 max-lg:border-b">
          <div className="flex items-center justify-between p-5 border-b border-[#f1f5f9] max-lg:py-3 max-lg:px-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 max-lg:w-9 max-lg:h-9 rounded-full bg-primary text-white flex items-center justify-center shrink-0 overflow-hidden">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-base max-lg:text-sm font-extrabold">{user?.name ? user.name.charAt(0).toUpperCase() : 'U'}</span>
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0f172a] m-0">{user?.name?.split(' ')[0] || 'Guest'}</h4>
                <p className="text-xs text-[#64748b] m-0 capitalize">{user?.role || 'Buyer'}</p>
              </div>
            </div>
            <button
              onClick={() => setShowLogoutModal(true)}
              className="hidden max-lg:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#dc2626] bg-[#fef2f2] border-none rounded-[6px] cursor-pointer hover:bg-[#fee2e2] transition-colors"
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-2 max-lg:flex max-lg:overflow-x-auto max-lg:py-0 max-lg:border-b max-lg:border-[#eef2f6] [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none' }}>
            {menuItems.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full max-lg:w-auto shrink-0 flex items-center justify-between max-lg:justify-center px-5 py-3 max-lg:py-3.5 max-lg:px-4 text-sm transition-colors border-none cursor-pointer ${activeTab === item.id ? 'bg-[#fef2f2] max-lg:bg-transparent text-primary font-bold border-r-4 max-lg:border-r-0 max-lg:border-b-2 border-primary' : 'bg-transparent text-[#475569] hover:bg-[#f8fafc] max-lg:hover:bg-transparent font-semibold'}`}
                >
                  <div className="flex items-center gap-3 max-lg:gap-2">
                    <Icon size={18} className={activeTab === item.id ? 'text-primary' : 'text-[#94a3b8]'} />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </div>
                  {item.badge ? (
                    <span className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center max-lg:ml-2">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : (
                    <ChevronRight size={16} className={`max-lg:hidden ${activeTab === item.id ? 'text-primary' : 'text-[#cbd5e1]'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </aside>
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'overview' && (
            <>
              <div className="relative bg-gradient-to-r from-[#9a2f0c] via-[#BC461E] to-[#c0622a] px-8 pt-8 pb-16 max-sm:px-5 max-sm:pt-7 max-sm:pb-14 shadow-md">
                {/* Decorative blobs — contained, won't clip avatar */}
                <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
                <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-black/10 blur-2xl pointer-events-none" />

                <div className="flex items-center gap-6 max-sm:gap-4 relative z-10">
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div className="w-20 h-20 max-sm:w-16 max-sm:h-16 rounded-full bg-[#BC461E] text-white flex items-center justify-center overflow-hidden border-[3px] border-white/70 shadow-lg">
                      <AvatarContent />
                    </div>
                    <label className="absolute -bottom-1 -right-1 w-7 h-7 bg-white rounded-full flex items-center justify-center cursor-pointer shadow border border-[#e2e8f0] hover:bg-[#f1f5f9] transition-colors">
                      <Camera size={13} className="text-[#475569]" />
                      <input type="file" accept="image/*" onChange={handleAvatarUpload} hidden />
                    </label>
                  </div>

                  {/* User Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h1 className="text-lg font-extrabold text-white m-0 truncate max-sm:text-base">{user?.name || 'Valued Partner'}</h1>
                      {isEmailVerified && (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-[#10b981] bg-[#ecfdf5] px-2 py-0.5 rounded-full shrink-0">
                          <Check size={10} /> Verified
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-medium text-white/80 mb-3 flex-wrap">
                      <span>Buyer Account</span>
                      <span className="w-1 h-1 rounded-full bg-white/50" />
                      <span>Member since {memberSince}</span>
                      {user?.buyerRating ? (
                        <>
                          <span className="w-1 h-1 rounded-full bg-white/50" />
                          <span className="flex items-center gap-1 bg-amber-400/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-300/30">
                            <Star size={11} className="fill-amber-300 text-amber-300" />
                            {Number(user.buyerRating).toFixed(1)} / 5 ({user.buyerRatingsCount || 0} {user.buyerRatingsCount === 1 ? 'rating' : 'ratings'})
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-5 max-sm:gap-3 flex-wrap">
                      <div className="flex items-center gap-2 text-xs text-white/70">
                        <Mail size={12} className="text-white/50 shrink-0" />
                        <span className="truncate">{user?.email || 'Not provided'}</span>
                        {!isEmailVerified && user?.email && (
                          <button
                            className="shrink-0 text-[10px] font-bold text-[#fbbf24] bg-transparent border border-[#fbbf24] rounded-full px-2 py-0.5 cursor-pointer hover:bg-[#fbbf24]/10"
                            onClick={handleSendVerifyEmail}
                            disabled={isSendingEmail}
                          >
                            {isSendingEmail ? 'Sending…' : 'Verify'}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-white/70">
                        <Phone size={12} className="text-white/50 shrink-0" />
                        <span>{user?.phone || 'Not provided'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-8 max-sm:px-4 -mt-8 relative z-20">
                <div className="grid grid-cols-4 gap-3 mb-6 max-sm:grid-cols-2">
                  {[
                    { icon: <ShoppingBag size={20} />, value: totalOrderCount, label: 'Orders' },
                    { icon: <Heart size={20} />, value: wishlistItems.length, label: 'Wishlist' },
                    {
                      icon: <Star size={20} className={user?.buyerRating ? 'text-amber-500 fill-amber-400' : ''} />,
                      value: user?.buyerRating ? `${Number(user.buyerRating).toFixed(1)} ★` : '—',
                      label: `Buyer Rating (${user?.buyerRatingsCount || 0})`,
                    },
                    { icon: <Clock size={20} />, value: pendingOrderCount, label: 'Pending' },
                  ].map((stat) => (
                    <div key={stat.label} className="bg-white border border-[#eef2f6] rounded-[14px] p-4 shadow-[0_4px_16px_rgba(0,0,0,0.08)] flex items-center gap-3">
                      <div className="w-9 h-9 bg-[#fff7ed] rounded-[8px] flex items-center justify-center text-primary shrink-0">{stat.icon}</div>
                      <div>
                        <div className="text-xl font-extrabold text-[#0f172a] leading-none">{stat.value}</div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5">{stat.label}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-6 pt-6 pb-24">
                <div className="grid grid-cols-2 gap-5 mb-8 max-lg:grid-cols-1">
                <div className="bg-white border border-[#eef2f6] rounded-[16px] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-sm font-extrabold text-[#0f172a] m-0">Personal Information</h3>
                    {!isEditingInfo ? (
                      <button className="text-xs font-bold text-primary bg-transparent border-none cursor-pointer hover:underline p-0" onClick={() => setIsEditingInfo(true)}>Edit Profile</button>
                    ) : (
                      <div className="flex gap-2">
                        <button className="text-xs font-semibold text-[#475569] bg-[#f8fafc] border border-[#e2e8f0] rounded-[6px] px-3 py-1.5 cursor-pointer hover:bg-[#f1f5f9] transition-colors" onClick={() => setIsEditingInfo(false)}>Cancel</button>
                        <button className="text-xs font-bold text-white bg-primary border-none rounded-[6px] px-3 py-1.5 cursor-pointer hover:opacity-90 transition-opacity" onClick={handleSaveInfo}>Save</button>
                      </div>
                    )}
                  </div>
                  {!isEditingInfo ? (
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-[8px] bg-[#fff7ed] flex items-center justify-center shrink-0 mt-0.5 text-primary"><User size={15} /></div>
                        <div>
                          <p className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider m-0">Full Name</p>
                          <p className="text-sm text-[#0f172a] font-medium m-0 mt-0.5">{user?.name || 'Not provided'}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-[8px] bg-[#fff7ed] flex items-center justify-center shrink-0 mt-0.5 text-primary"><Mail size={15} /></div>
                        <div>
                          <p className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider m-0">Email Address</p>
                          <p className="text-sm text-[#0f172a] font-medium m-0 mt-0.5">{user?.email || 'Not provided'}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-[8px] bg-[#fff7ed] flex items-center justify-center shrink-0 mt-0.5 text-primary"><Phone size={15} /></div>
                        <div>
                          <p className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider m-0">Phone Number</p>
                          <p className="text-sm text-[#0f172a] font-medium m-0 mt-0.5">{user?.phone || 'Not provided'}</p>
                        </div>
                      </div>
                      {!env.IS_DUKAANDAR && (
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-[8px] bg-[#fff7ed] flex items-center justify-center shrink-0 mt-0.5 text-primary"><ClipboardList size={15} /></div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider m-0">GST Number</p>
                            <p className="text-sm text-[#0f172a] font-medium m-0 mt-0.5">{user?.gstin || 'Not provided'}</p>
                            {user?.kyc?.gst?.documentUrl ? (
                              <a href={user.kyc.gst.documentUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-semibold text-emerald-700 hover:underline">
                                View GST Doc ({user.kyc.gst.status || 'PENDING'})
                              </a>
                            ) : user?.gstin ? (
                              <span className="text-[11px] font-semibold text-amber-700">GST document missing</span>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Full Name</label>
                        <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className={inputCls()} placeholder="Enter full name" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Email Address</label>
                        <input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} className={inputCls()} placeholder="Enter email" />
                      </div>
                      {!env.IS_DUKAANDAR && (
                        <KycField
                          type="gst"
                          required={false}
                          label="GST Number"
                          value={gstDoc}
                          onChange={setGstDoc}
                          inputClassName={inputCls()}
                          placeholder="e.g. 27ABCDE1234F1Z5"
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#eef2f6] rounded-[16px] p-6 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.05)] transition-all flex flex-col">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-sm font-extrabold text-[#0f172a] m-0">Default Delivery Address</h3>
                    <button onClick={() => setActiveTab('addresses')} className="text-xs font-bold text-primary bg-transparent border-none cursor-pointer hover:underline p-0">Manage Addresses</button>
                  </div>
                  {primaryAddress ? (
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-[#0f172a] m-0 mb-1">{primaryAddress.fullName}</h4>
                        {primaryAddress.phone && <p className="text-xs text-[#64748b] m-0 mb-3">{primaryAddress.phone}</p>}
                        <div className="flex items-start gap-2 text-sm text-[#475569]">
                          <MapPin size={15} className="text-primary shrink-0 mt-0.5" />
                          <p className="m-0 leading-relaxed">
                            {[primaryAddress.houseNo, primaryAddress.area].filter(Boolean).join(', ')}
                            <br />
                            {[primaryAddress.city, primaryAddress.state, primaryAddress.pincode].filter(Boolean).join(', ')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
                      <MapPin size={24} className="text-[#94a3b8]" />
                      <p className="text-sm text-[#64748b] m-0">No default address set.</p>
                    </div>
                  )}
                </div>
              </div>
              <AccountOverviewSection />
            </div>
            </>
          )}

          {!env.IS_DUKAANDAR && activeTab === 'requirements' && (
            <div className="p-6">
              <MyRequirementsList />
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="p-6">
              <OrderList />
            </div>
          )}

          {activeTab === 'cart' && (
            <div className="p-6">
              <h3 className="text-base font-extrabold text-[#0f172a] m-0 mb-5 flex items-center gap-2">
                <ShoppingCart size={18} className="text-primary" /> My Cart
              </h3>
              <CartContent />
            </div>
          )}

          {activeTab === 'checkout' && (
            <div className="p-6">
              <CheckoutContent
                buyNowItem={checkoutBuyNowItem}
                onBack={() => setActiveTab('cart')}
                onOrderPlaced={() => setActiveTab('orders')}
              />
            </div>
          )}

          {!env.IS_DUKAANDAR && activeTab === 'messages' && (
            <div className="h-full">
              <ChatInbox />
            </div>
          )}

          {activeTab === 'wishlist' && (
          <div className="p-6">
            <h3 className="text-base font-extrabold text-[#0f172a] m-0 mb-5">My Wishlist ({wishlistItems.length})</h3>
            {wishlistItems.length > 0 ? (
              <div className="grid grid-cols-5 gap-4 max-xl:grid-cols-4 max-lg:grid-cols-3 max-md:grid-cols-2 max-sm:grid-cols-2 max-sm:gap-2">
                {wishlistItems.map((item) => (
                  <ProductCard key={item.id} product={item} variant="wishlist" />
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#64748b]">Your wishlist is empty.</p>
            )}
          </div>
        )}

          {activeTab === 'addresses' && (
          <div className="p-6">
            <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a] m-0">My Addresses</h3>
                <p className="text-sm text-[#64748b] m-0 mt-1">Choose the primary address shown on your account overview.</p>
              </div>
              {!showAddressForm && (
                <button
                  className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white font-bold text-sm rounded-[8px] border-none cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressForm({
                      ...emptyAddressForm,
                      fullName: user?.name || '',
                      phone: user?.phone || '',
                      isDefault: addresses.length === 0,
                    });
                    setShowAddressForm(true);
                  }}
                >
                  <Plus size={16} /> Add Another Address
                </button>
              )}
            </div>

            {showAddressForm && (
              <form onSubmit={handleAddressSubmit} className="bg-white border border-[#eef2f6] rounded-[12px] p-5 mb-5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
                  <h4 className="text-sm font-extrabold text-[#0f172a] m-0">{editingAddressId ? 'Edit Address' : 'Add Address'}</h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLocateMe}
                      disabled={locating}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-primary bg-[#fff7ed] border border-[#fed7aa] rounded-[8px] cursor-pointer hover:bg-[#ffedd5] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {locating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />}
                      {locating ? 'Detecting...' : 'Locate Me'}
                    </button>
                    <button type="button" onClick={resetAddressForm} className="bg-transparent border-none text-[#64748b] hover:text-[#0f172a] p-0">
                      <X size={18} />
                    </button>
                  </div>
                </div>
                {locateError && <p className="text-xs text-[#dc2626] mb-3 -mt-2">{locateError}</p>}

                <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                  {/* Full Name */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">Full Name</label>
                    <input value={addressForm.fullName} placeholder="Enter full name"
                      onChange={e => updateAddressField('fullName', e.target.value)}
                      className={inputCls(!!addressErrors.fullName)} />
                    {addressErrors.fullName && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.fullName}</p>}
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">Phone Number</label>
                    <input value={addressForm.phone} placeholder="10-digit mobile number" maxLength={10}
                      onChange={e => updateAddressField('phone', e.target.value.replace(/\D/g, ''))}
                      className={inputCls(!!addressErrors.phone)} />
                    {addressErrors.phone && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.phone}</p>}
                  </div>

                  {/* Pincode */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">Pincode</label>
                    <input value={addressForm.pincode} placeholder="6-digit pincode" maxLength={6}
                      onChange={e => updateAddressField('pincode', e.target.value.replace(/\D/g, ''))}
                      className={inputCls(!!addressErrors.pincode)} />
                    {addressErrors.pincode && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.pincode}</p>}
                  </div>

                  {/* State — dropdown */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">State</label>
                    <select value={addressForm.state} onChange={e => updateAddressField('state', e.target.value)}
                      className={`w-full border ${addressErrors.state ? 'border-[#dc2626] bg-[#fef2f2]' : 'border-[#e2e8f0]'} rounded-[8px] px-3 py-2.5 text-sm text-[#1e293b] outline-none focus:border-primary transition-colors bg-white appearance-none cursor-pointer`}>
                      <option value="">Select state</option>
                      {indiaStates.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {addressErrors.state && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.state}</p>}
                  </div>

                  {/* City — dropdown, depends on state */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">City</label>
                    <select value={addressForm.city} onChange={e => updateAddressField('city', e.target.value)}
                      disabled={!addressForm.state}
                      className={`w-full border ${addressErrors.city ? 'border-[#dc2626] bg-[#fef2f2]' : 'border-[#e2e8f0]'} rounded-[8px] px-3 py-2.5 text-sm text-[#1e293b] outline-none focus:border-primary transition-colors bg-white appearance-none ${!addressForm.state ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                      <option value="">{addressForm.state ? 'Select city' : 'Select state first'}</option>
                      {(stateCityMap[addressForm.state] ?? []).map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {addressErrors.city && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.city}</p>}
                  </div>

                  {/* House / Building */}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">House / Building</label>
                    <input value={addressForm.houseNo} placeholder="House no. or building"
                      onChange={e => updateAddressField('houseNo', e.target.value)}
                      className={inputCls(!!addressErrors.houseNo)} />
                    {addressErrors.houseNo && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.houseNo}</p>}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1">Area / Street / Sector</label>
                  <textarea
                    rows={3}
                    value={addressForm.area}
                    placeholder="Area details"
                    onChange={e => updateAddressField('area', e.target.value)}
                    className={`${inputCls} resize-y ${addressErrors.area ? 'border-[#dc2626] bg-[#fef2f2]' : ''}`}
                  />
                  {addressErrors.area && <p className="text-xs text-[#dc2626] mt-1 mb-0">{addressErrors.area}</p>}
                </div>

                <label className="flex items-center gap-2 text-sm text-[#475569] cursor-pointer my-4">
                  <input
                    type="checkbox"
                    checked={addressForm.isDefault}
                    onChange={e => updateAddressField('isDefault', e.target.checked)}
                    className="accent-primary"
                  />
                  Make this my primary address
                </label>

                <button
                  type="submit"
                  disabled={addressSubmitting}
                  className="px-5 py-2.5 bg-primary text-white font-bold text-sm rounded-[8px] border-none cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {addressSubmitting ? 'Saving...' : 'Save Address'}
                </button>
              </form>
            )}

            {addressesLoading ? (
              <div className="flex items-center gap-2 text-sm text-[#64748b]">
                <Loader2 size={16} className="animate-spin text-primary" /> Loading addresses...
              </div>
            ) : addressList.length === 0 ? (
              <div className="bg-white border border-[#eef2f6] rounded-[12px] p-10 flex flex-col items-center text-center gap-3">
                <BookUser size={36} className="text-[#94a3b8]" />
                <h4 className="text-base font-extrabold text-[#0f172a] m-0">No addresses found</h4>
                <p className="text-sm text-[#64748b] m-0">Add an address to use it as your primary delivery address.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
                {addressList.map(addr => {
                  const lines = formatAddressLine(addr);
                  const isPrimary = addr._id === primaryAddress?._id;
                  return (
                    <div
                      key={addr._id}
                      className={`bg-white rounded-[12px] p-5 ${isPrimary ? 'border-2 border-primary shadow-[0_0_0_4px_rgba(217,79,0,0.08)]' : 'border border-[#eef2f6]'}`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <h4 className="text-sm font-bold text-[#0f172a] m-0">{addr.fullName}</h4>
                          {addr.phone && <p className="text-xs text-[#64748b] m-0 mt-0.5">{addr.phone}</p>}
                        </div>
                        {isPrimary && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-[#059669] bg-[#ecfdf5] px-2 py-0.5 rounded-full">
                            <CheckCircle2 size={12} /> Primary
                          </span>
                        )}
                      </div>

                      <div className="flex items-start gap-2 text-sm text-[#475569] mb-4">
                        <MapPin size={15} className="text-primary shrink-0 mt-0.5" />
                        <p className="m-0 leading-relaxed">
                          {lines.firstLine && <>{lines.firstLine}<br /></>}
                          {lines.secondLine}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 flex-wrap">
                        {!isPrimary && !addr.isProfileAddress && (
                          <button onClick={() => handleSetPrimaryAddress(addr)} className="text-xs font-bold text-primary bg-transparent border-none cursor-pointer hover:underline p-0">
                            Set Primary
                          </button>
                        )}
                        <button onClick={() => handleAddressEdit(addr)} className="flex items-center gap-1.5 text-xs font-bold text-[#475569] bg-transparent border-none cursor-pointer hover:text-primary p-0">
                          <Edit2 size={13} /> Edit
                        </button>
                        {!addr.isProfileAddress && (
                          <button onClick={() => handleAddressDelete(addr)} className="flex items-center gap-1.5 text-xs font-bold text-[#dc2626] bg-transparent border-none cursor-pointer hover:underline p-0">
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}


        {activeTab === 'notifications' && (
          <div className="p-6">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a] m-0">Notifications</h3>
                <p className="text-xs text-[#64748b] m-0 mt-0.5">All your activity alerts and updates</p>
              </div>
              {notifications.some(n => !n.isRead) && (
                <button
                  onClick={handleMarkAllNotifRead}
                  className="flex items-center gap-1.5 text-xs font-bold text-primary bg-[#fff7ed] border border-[#fed7aa] rounded-[8px] px-3 py-1.5 cursor-pointer hover:bg-[#ffedd5] transition-colors"
                >
                  <CheckCheck size={14} /> Mark all as read
                </button>
              )}
            </div>

            {notificationsLoading ? (
              <div className="flex items-center gap-2 text-sm text-[#64748b]">
                <Loader2 size={16} className="animate-spin text-primary" /> Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="bg-white border border-[#eef2f6] rounded-[12px] p-10 flex flex-col items-center text-center gap-3">
                <Bell size={36} className="text-[#94a3b8]" />
                <h4 className="text-base font-extrabold text-[#0f172a] m-0">No Notifications Yet</h4>
                <p className="text-sm text-[#64748b] m-0">Activity alerts, order updates, and messages will appear here.</p>
              </div>
            ) : (() => {
              const totalPages = Math.ceil(notifications.length / NOTIF_PAGE_SIZE);
              const pageItems = notifications.slice((notifPage - 1) * NOTIF_PAGE_SIZE, notifPage * NOTIF_PAGE_SIZE);
              return (
                <>
                  <div className="flex flex-col gap-2">
                    {pageItems.map(notif => (
                      <div
                        key={notif._id}
                        onClick={() => { if (!notif.isRead) handleMarkNotifRead(notif._id); }}
                        className={`bg-white border rounded-[12px] p-4 cursor-pointer transition-all hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)] ${notif.isRead ? 'border-[#eef2f6]' : 'border-primary/20 bg-[#fff7ed]/30'}`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${notif.isRead ? 'bg-[#f1f5f9] text-[#94a3b8]' : 'bg-[#fff7ed] text-primary'}`}>
                            {notif.type === 'message' ? <MessageCircle size={16} /> :
                             notif.type === 'quotation' ? <Package size={16} /> :
                             notif.type === 'order_status' ? <Truck size={16} /> :
                             notif.type === 'counter_offer' ? <Tag size={16} /> :
                             notif.type === 'inquiry' ? <ClipboardList size={16} /> :
                             <Bell size={16} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 flex-wrap">
                              <p className={`text-sm font-bold m-0 ${notif.isRead ? 'text-[#475569]' : 'text-[#0f172a]'}`}>{notif.title}</p>
                              <span className="text-[10px] text-[#94a3b8] shrink-0">
                                {new Date(notif.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-xs text-[#64748b] m-0 mt-0.5 leading-relaxed">{notif.body}</p>
                          </div>
                          {!notif.isRead && (
                            <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-5 pt-4 border-t border-[#eef2f6]">
                      <p className="text-xs text-[#64748b] m-0">
                        Showing {(notifPage - 1) * NOTIF_PAGE_SIZE + 1}–{Math.min(notifPage * NOTIF_PAGE_SIZE, notifications.length)} of {notifications.length}
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setNotifPage(p => p - 1)}
                          disabled={notifPage === 1}
                          className="px-3 py-1.5 text-xs font-semibold text-[#475569] bg-white border border-[#e2e8f0] rounded-[6px] cursor-pointer hover:bg-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          ← Prev
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                          <button
                            key={p}
                            onClick={() => setNotifPage(p)}
                            className={`w-8 h-8 text-xs font-bold rounded-[6px] border cursor-pointer transition-colors ${p === notifPage ? 'bg-primary text-white border-primary' : 'bg-white text-[#475569] border-[#e2e8f0] hover:bg-[#f8fafc]'}`}
                          >
                            {p}
                          </button>
                        ))}
                        <button
                          onClick={() => setNotifPage(p => p + 1)}
                          disabled={notifPage === totalPages}
                          className="px-3 py-1.5 text-xs font-semibold text-[#475569] bg-white border border-[#e2e8f0] rounded-[6px] cursor-pointer hover:bg-[#f8fafc] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {activeTab === 'contactus' && (
          <div className="p-6">
            <BuyerHelpDeskCard />
            <h3 className="text-base font-extrabold text-[#0f172a] m-0 mb-4">Send an Enquiry or Raise a Support Ticket</h3>
            <p className="text-sm text-[#64748b] mb-6">Have a specific question or technical issue? Fill in the form and our team will reach out to you.</p>
            <div className="grid md:grid-cols-2 gap-6">
              {/* Existing Enquiry Form */}
              <div className="bg-white border border-[#eef2f6] rounded-[12px] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col gap-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    value={enquiryForm.name}
                    onChange={e => setEnquiryForm(prev => ({ ...prev, name: e.target.value }))}
                    className={inputCls()}
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Phone *</label>
                  <input
                    type="text"
                    value={enquiryForm.phone}
                    onChange={e => setEnquiryForm(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '') }))}
                    className={inputCls()}
                    placeholder="10-digit mobile number"
                    maxLength={10}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Email</label>
                  <input
                    type="email"
                    value={enquiryForm.email}
                    onChange={e => setEnquiryForm(prev => ({ ...prev, email: e.target.value }))}
                    className={inputCls()}
                    placeholder="your@email.com"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Your Query *</label>
                  <textarea
                    value={enquiryForm.message}
                    onChange={e => setEnquiryForm(prev => ({ ...prev, message: e.target.value }))}
                    rows={5}
                    className={inputCls() + ' resize-y'}
                    placeholder="Describe your problem, question, or enquiry... (min. 10 characters)"
                  />
                  <p className="text-xs text-[#94a3b8] mt-1 mb-0">{enquiryForm.message.trim().length}/10 minimum characters</p>
                </div>
                <button
                  type="button"
                  onClick={handleEnquirySubmit}
                  className="px-5 py-2.5 bg-primary text-white font-bold text-sm rounded-[8px] border-none cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                  disabled={enquirySubmitting}
                >
                  {enquirySubmitting ? 'Submitting...' : 'Submit Enquiry'}
                </button>
              </div>

              {/* Raise Ticket Form */}
              <RaiseTicketForm />
            </div>
          </div>
        )}
        
        <Modal
          isOpen={showLogoutModal}
          onClose={() => setShowLogoutModal(false)}
          title="Sign Out"
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowLogoutModal(false)}>Cancel</Button>
              <Button variant="danger" onClick={handleLogout}>Sign Out</Button>
            </>
          }
        >
          Are you sure you want to sign out of your account?
        </Modal>
        </div>
      </div>
    </div>
  );
};

export default Profile;
