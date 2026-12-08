import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CartItem, Address, Order, OrderStatus, OrderItem } from '../types';
import { saveToStorage, loadFromStorage, STORAGE_KEYS } from '../utils/storage';
import { generateId } from '../utils/format';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getSupabaseOrders,
  upsertSupabaseOrder,
  updateSupabaseOrderStatus,
} from '../services/supabase';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface OrderContextValue {
  orders: Order[];
  loading: boolean;
  refreshOrders: () => Promise<void>;
  createOrder: (
    items: CartItem[],
    address: Address,
    paymentMethod: string,
    customerEmail?: string
  ) => Promise<Order>;
  getOrdersByUser: (userId: string) => Order[];
  getAllOrders: () => Order[];
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updatePaymentStatus: (orderId: string, paymentStatus: Order['paymentStatus']) => Promise<void>;
  getOrder: (orderId: string) => Order | undefined;
}

/* ------------------------------------------------------------------ */
/*  Context & Provider                                                 */
/* ------------------------------------------------------------------ */

const OrderContext = createContext<OrderContextValue | undefined>(undefined);

function sortOrdersNewest(list: Order[]): Order[] {
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export const OrderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [orders, setOrders] = useState<Order[]>(() =>
    sortOrdersNewest(loadFromStorage<Order[]>(STORAGE_KEYS.ORDERS, []))
  );
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured());

  const refreshOrders = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      const localOrders = sortOrdersNewest(loadFromStorage<Order[]>(STORAGE_KEYS.ORDERS, []));
      setOrders(localOrders);
      setLoading(false);
      return;
    }

    try {
      const cloudOrders = await getSupabaseOrders();
      if (cloudOrders !== null) {
        const localOrders = loadFromStorage<Order[]>(STORAGE_KEYS.ORDERS, []);
        const cloudIds = new Set(cloudOrders.map((o) => o.id));
        const unsyncedLocal = localOrders.filter((o) => !cloudIds.has(o.id));

        // Sync any local-only orders up to cloud so nothing is lost
        for (const localOrder of unsyncedLocal) {
          await upsertSupabaseOrder(localOrder);
        }

        const merged = sortOrdersNewest([...cloudOrders, ...unsyncedLocal]);
        setOrders(merged);
        saveToStorage(STORAGE_KEYS.ORDERS, merged);
      }
    } catch (err) {
      console.error('Failed to refresh orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + Supabase Realtime subscription + cross-tab localStorage listener
  useEffect(() => {
    refreshOrders();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.ORDERS && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Order[];
          setOrders(sortOrdersNewest(parsed));
        } catch {
          // ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    const client = getSupabaseClient();
    if (isSupabaseConfigured() && client) {
      const channel = client
        .channel('public:orders')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          () => {
            refreshOrders();
          }
        )
        .subscribe();

      return () => {
        window.removeEventListener('storage', handleStorage);
        client.removeChannel(channel);
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshOrders]);

  // Persist to localStorage on every change
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ORDERS, orders);
  }, [orders]);

  /* ---- Actions ---- */

  const createOrder = useCallback(
    async (
      items: CartItem[],
      address: Address,
      paymentMethod: string,
      customerEmail?: string
    ): Promise<Order> => {
      const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      const shipping = subtotal >= 999 ? 0 : 99;
      const tax = Math.round(subtotal * 0.05);
      const total = subtotal + shipping + tax;

      const orderItems: OrderItem[] = items.map((ci) => ({
        productId: ci.product.id,
        productName: ci.product.name,
        productImage: ci.product.image,
        price: ci.product.price,
        quantity: ci.quantity,
      }));

      const now = new Date().toISOString();
      const enrichedAddress: Address = {
        ...address,
        email: customerEmail || address.email,
      };

      const newOrder: Order = {
        id: `ORD-${generateId().toUpperCase()}`,
        userId: address.userId ?? '',
        customerEmail: enrichedAddress.email,
        items: orderItems,
        address: enrichedAddress,
        shippingAddress: enrichedAddress,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'pending' : 'completed',
        subtotal,
        shipping,
        shippingCost: shipping,
        tax,
        total,
        status: 'confirmed' as OrderStatus,
        createdAt: now,
        updatedAt: now,
      };

      setOrders((prev) => {
        const next = sortOrdersNewest([newOrder, ...prev]);
        saveToStorage(STORAGE_KEYS.ORDERS, next);
        return next;
      });

      if (isSupabaseConfigured()) {
        await upsertSupabaseOrder(newOrder);
      }

      return newOrder;
    },
    []
  );

  const getOrdersByUser = useCallback(
    (userId: string) => orders.filter((o) => o.userId === userId),
    [orders]
  );

  const getAllOrders = useCallback(() => orders, [orders]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const now = new Date().toISOString();
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.id === orderId ? { ...o, status, updatedAt: now } : o
      );
      saveToStorage(STORAGE_KEYS.ORDERS, next);
      return next;
    });

    if (isSupabaseConfigured()) {
      await updateSupabaseOrderStatus(orderId, status);
    }
  }, []);

  const updatePaymentStatus = useCallback(
    async (orderId: string, paymentStatus: Order['paymentStatus']) => {
      const now = new Date().toISOString();
      let currentStatus: OrderStatus = 'confirmed';
      setOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id === orderId) {
            currentStatus = o.status;
            return { ...o, paymentStatus, updatedAt: now };
          }
          return o;
        });
        saveToStorage(STORAGE_KEYS.ORDERS, next);
        return next;
      });

      if (isSupabaseConfigured()) {
        await updateSupabaseOrderStatus(orderId, currentStatus, paymentStatus);
      }
    },
    []
  );

  const getOrder = useCallback(
    (orderId: string) => orders.find((o) => o.id === orderId),
    [orders]
  );

  const value: OrderContextValue = {
    orders,
    loading,
    refreshOrders,
    createOrder,
    getOrdersByUser,
    getAllOrders,
    updateOrderStatus,
    updatePaymentStatus,
    getOrder,
  };

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
};

/**
 * Custom hook to access the OrderContext.
 * Throws if used outside of an OrderProvider.
 */
export function useOrders(): OrderContextValue {
  const context = useContext(OrderContext);
  if (context === undefined) {
    throw new Error('useOrders must be used within an OrderProvider');
  }
  return context;
}
