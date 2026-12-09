import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  CartItem,
  Address,
  Order,
  OrderStatus,
  OrderItem,
  ReturnRequest,
  ReturnRequestStatus,
  DeliveryMethod,
} from '../types';
import { saveToStorage, loadFromStorage, STORAGE_KEYS } from '../utils/storage';
import { generateId } from '../utils/format';
import { formatEstimatedDeliveryWindow } from '../utils/shipping';
import { useShipping } from './ShippingContext';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getSupabaseOrders,
  upsertSupabaseOrder,
  updateSupabaseOrder,
  updateSupabaseOrderStatus,
} from '../services/supabase';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface SubmitReturnPayload {
  requestType: 'return-refund' | 'refund-only';
  reason: string;
  comments?: string;
}

interface OrderContextValue {
  orders: Order[];
  loading: boolean;
  refreshOrders: () => Promise<void>;
  createOrder: (
    items: CartItem[],
    address: Address,
    paymentMethod: string,
    customerEmail?: string,
    shippingMethod?: DeliveryMethod
  ) => Promise<Order>;
  getOrdersByUser: (userId: string) => Order[];
  getAllOrders: () => Order[];
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updatePaymentStatus: (orderId: string, paymentStatus: Order['paymentStatus']) => Promise<void>;
  submitReturnRequest: (orderId: string, payload: SubmitReturnPayload) => Promise<ReturnRequest | null>;
  resolveReturnRequest: (
    orderId: string,
    decision: Exclude<ReturnRequestStatus, 'pending'>,
    adminNote?: string
  ) => Promise<void>;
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
  const {
    calculateShippingFee,
    shippingConfig,
    isPincodeSupported,
    isExpressSupportedForPincode,
  } = useShipping();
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
      customerEmail?: string,
      shippingMethod: DeliveryMethod = 'standard'
    ): Promise<Order> => {
      if (!isPincodeSupported(address.pincode)) {
        throw new Error(
          `Delivery is not available to PIN code ${address.pincode}. Please select a supported delivery PIN code.`
        );
      }

      const effectiveMethod: DeliveryMethod =
        shippingMethod === 'express' && isExpressSupportedForPincode(address.pincode)
          ? 'express'
          : 'standard';

      const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      const shipping = calculateShippingFee(subtotal, effectiveMethod);
      const tax = Math.round(subtotal * 0.05);
      const total = subtotal + shipping + tax;

      const timeframe =
        effectiveMethod === 'express'
          ? shippingConfig.expressDeliveryDays
          : shippingConfig.estimatedDeliveryDays;
      const estimatedDeliveryDates = formatEstimatedDeliveryWindow(timeframe);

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
        shippingMethod: effectiveMethod,
        tax,
        total,
        status: 'confirmed' as OrderStatus,
        estimatedDelivery: `${estimatedDeliveryDates} (${timeframe})`,
        timeline: [
          {
            status: 'confirmed',
            label: 'Order Confirmed',
            timestamp: now,
            completed: true,
          },
          { status: 'processing', label: 'Packing Live Plants', timestamp: '', completed: false },
          { status: 'shipped', label: 'Shipped', timestamp: '', completed: false },
          { status: 'delivered', label: 'Delivered', timestamp: '', completed: false },
        ],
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
    [
      calculateShippingFee,
      isPincodeSupported,
      isExpressSupportedForPincode,
      shippingConfig.estimatedDeliveryDays,
      shippingConfig.expressDeliveryDays,
    ]
  );

  const getOrdersByUser = useCallback(
    (userId: string) => orders.filter((o) => o.userId === userId),
    [orders]
  );

  const getAllOrders = useCallback(() => orders, [orders]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const now = new Date().toISOString();
    let updatedOrderObj: Order | undefined;

    setOrders((prev) => {
      const next = prev.map((o) => {
        if (o.id !== orderId) return o;
        const stepOrder = ['confirmed', 'processing', 'shipped', 'delivered'];
        const targetIdx =
          status === 'out-for-delivery' ? 2 : stepOrder.indexOf(status);

        const nextTimeline = (o.timeline || []).map((step) => {
          const stepIdx = stepOrder.indexOf(step.status);
          if (targetIdx >= 0 && stepIdx >= 0 && stepIdx <= targetIdx) {
            return {
              ...step,
              completed: true,
              timestamp: step.timestamp || now,
            };
          }
          return step;
        });

        updatedOrderObj = {
          ...o,
          status,
          timeline: nextTimeline.length > 0 ? nextTimeline : o.timeline,
          updatedAt: now,
        };
        return updatedOrderObj;
      });
      saveToStorage(STORAGE_KEYS.ORDERS, next);
      return next;
    });

    if (isSupabaseConfigured()) {
      if (updatedOrderObj) {
        await updateSupabaseOrder(updatedOrderObj);
      } else {
        await updateSupabaseOrderStatus(orderId, status);
      }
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

  const submitReturnRequest = useCallback(
    async (orderId: string, payload: SubmitReturnPayload): Promise<ReturnRequest | null> => {
      const now = new Date().toISOString();
      let createdReq: ReturnRequest | null = null;
      let updatedOrderObj: Order | undefined;

      setOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id !== orderId) return o;
          const addr = o.address || o.shippingAddress;
          createdReq = {
            id: `RET-${generateId().toUpperCase()}`,
            orderId: o.id,
            userId: o.userId,
            customerName: addr?.name || 'Customer',
            customerPhone: addr?.phone || 'N/A',
            customerEmail: o.customerEmail || addr?.email,
            requestType: payload.requestType,
            reason: payload.reason,
            comments: payload.comments?.trim() || undefined,
            refundAmount: o.total,
            items: o.items,
            status: 'pending',
            createdAt: now,
            updatedAt: now,
          };
          updatedOrderObj = {
            ...o,
            status: 'return-requested',
            returnRequest: createdReq,
            updatedAt: now,
          };
          return updatedOrderObj;
        });
        saveToStorage(STORAGE_KEYS.ORDERS, next);
        return next;
      });

      if (isSupabaseConfigured() && updatedOrderObj) {
        await updateSupabaseOrder(updatedOrderObj);
      }

      return createdReq;
    },
    []
  );

  const resolveReturnRequest = useCallback(
    async (
      orderId: string,
      decision: Exclude<ReturnRequestStatus, 'pending'>,
      adminNote?: string
    ) => {
      const now = new Date().toISOString();
      let updatedOrderObj: Order | undefined;

      setOrders((prev) => {
        const next = prev.map((o) => {
          if (o.id !== orderId || !o.returnRequest) return o;
          const nextOrderStatus: OrderStatus =
            decision === 'approved'
              ? 'return-approved'
              : decision === 'rejected'
              ? 'return-rejected'
              : 'returned';
          const nextPaymentStatus: Order['paymentStatus'] =
            decision === 'refunded' ? 'refunded' : o.paymentStatus;

          updatedOrderObj = {
            ...o,
            status: nextOrderStatus,
            paymentStatus: nextPaymentStatus,
            returnRequest: {
              ...o.returnRequest,
              status: decision,
              adminNote: adminNote?.trim() || o.returnRequest.adminNote,
              updatedAt: now,
            },
            updatedAt: now,
          };
          return updatedOrderObj;
        });
        saveToStorage(STORAGE_KEYS.ORDERS, next);
        return next;
      });

      if (isSupabaseConfigured() && updatedOrderObj) {
        await updateSupabaseOrder(updatedOrderObj);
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
    submitReturnRequest,
    resolveReturnRequest,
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
