import { useState, useEffect, useCallback } from 'react';
import type { BuyerPaymentOptions } from '../services/reseller.service';

export interface DukaandarCartItem {
  partnershipId: string;
  productId: string;
  name: string;
  image?: string;
  price: number;
  moq: number;
  unit: string;
  category?: string;
  gstRate?: number;
  quantity: number;
  store: {
    storeName: string;
    storeSlug: string;
    city?: string;
    state?: string;
    paymentQrUrl?: string;
    bankDetails?: {
      accountName?: string;
      accountNumber?: string;
      ifscCode?: string;
      bankName?: string;
    };
    buyerPaymentOptions: BuyerPaymentOptions;
  };
}

const STORAGE_KEY = 'amj_dukaandar_cart_v1';
const CART_EVENT = 'amj_dukaandar_cart_updated';

function readCart(): DukaandarCartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DukaandarCartItem[]) : [];
  } catch {
    return [];
  }
}

function writeCart(items: DukaandarCartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {}
}

export function useDukaandarCart() {
  const [items, setItems] = useState<DukaandarCartItem[]>(() => readCart());

  useEffect(() => {
    const sync = () => setItems(readCart());
    window.addEventListener(CART_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CART_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const addItem = useCallback((newItem: DukaandarCartItem) => {
    const current = readCart();
    const idx = current.findIndex((i) => i.partnershipId === newItem.partnershipId);
    if (idx >= 0) {
      current[idx] = {
        ...current[idx],
        quantity: current[idx].quantity + newItem.quantity,
      };
    } else {
      current.push(newItem);
    }
    writeCart(current);
  }, []);

  const updateQuantity = useCallback((partnershipId: string, quantity: number) => {
    const current = readCart().map((item) =>
      item.partnershipId === partnershipId
        ? { ...item, quantity: Math.max(item.moq || 1, quantity) }
        : item
    );
    writeCart(current);
  }, []);

  const removeItem = useCallback((partnershipId: string) => {
    writeCart(readCart().filter((i) => i.partnershipId !== partnershipId));
  }, []);

  const removeItemsByStore = useCallback((storeSlug: string) => {
    writeCart(readCart().filter((i) => i.store.storeSlug !== storeSlug));
  }, []);

  const clearCart = useCallback(() => {
    writeCart([]);
  }, []);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return { items, totalCount, subtotal, addItem, updateQuantity, removeItem, removeItemsByStore, clearCart };
}
