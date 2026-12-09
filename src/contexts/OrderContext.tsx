import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  CartItem,
  Address,
  Order,
  OrderStatus,
  OrderItem,
  ReturnRequest,
  ReturnRequestStatus,
  DeliveryMethod,
  RefundStatus,
} from '../types';
import { saveToStorage, loadFromStorage, getUserScopedKey, STORAGE_KEYS } from '../utils/storage';
import { generateId } from '../utils/format';
import { formatEstimatedDeliveryWindow, getPincodeValidationError } from '../utils/shipping';
import {
  canCancelOrder,
  evaluateReturnEligibility,
  isOrderOwnedByUser,
  isRefundCompleted,
  isUnpaidCodOrder,
  shouldInitiateCancellationRefund,
} from '../utils/returns';
import { isPaymentMethodAvailable, ONLINE_PAYMENTS_ENABLED } from '../utils/payment';
import { useShipping } from './ShippingContext';
import { useProducts } from './ProductContext';
import { useAuth } from './AuthContext';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getSupabaseOrders,
  upsertSupabaseOrder,
  updateSupabaseOrder,
  updateSupabaseOrderStatus,
  validateAndCreateSupabaseOrder,
  cancelVerifiedSupabaseOrder,
  submitVerifiedSupabaseReturnRequest,
} from '../services/supabase';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface SubmitReturnPayload {
  requestType: 'return-refund' | 'refund-only';
  reason: string;
  comments?: string;
}

export interface ResolveReturnOptions {
  adminNote?: string;
  rejectionReason?: string;
  refundReference?: string;
  restockItems?: boolean;
  confirmRefund?: boolean;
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
  cancelOrder: (
    orderId: string,
    reason: string,
    cancelledBy?: 'customer' | 'admin'
  ) => Promise<Order>;
  getOrdersByUser: (userId: string) => Order[];
  getAllOrders: () => Order[];
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updatePaymentStatus: (orderId: string, paymentStatus: Order['paymentStatus']) => Promise<void>;
  submitReturnRequest: (orderId: string, payload: SubmitReturnPayload) => Promise<ReturnRequest | null>;
  resolveReturnRequest: (
    orderId: string,
    decision: Exclude<ReturnRequestStatus, 'pending'>,
    noteOrOptions?: string | ResolveReturnOptions
  ) => Promise<void>;
  confirmOrderRefund: (orderId: string, refundReference?: string) => Promise<void>;
  getOrder: (orderId: string) => Order | undefined;
  getAccessibleOrder: (orderId: string) => Order | undefined;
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
  const { products, applyStockDeltas, refreshProducts } = useProducts();
  const { user, isAdmin } = useAuth();
  const ordersStorageKey = getUserScopedKey(
    STORAGE_KEYS.ORDERS,
    user ? (isAdmin ? 'admin' : user.id) : null
  );

  const [orders, setOrders] = useState<Order[]>(() => {
    if (!user) return [];
    const raw = loadFromStorage<Order[]>(ordersStorageKey, []);
    return sortOrdersNewest(
      isAdmin ? raw : raw.filter((o) => isOrderOwnedByUser(o, user))
    );
  });
  const ordersRef = useRef<Order[]>(orders);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured());

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const refreshOrders = useCallback(async () => {
    if (!user) {
      ordersRef.current = [];
      setOrders([]);
      setLoading(false);
      return;
    }

    if (!isSupabaseConfigured()) {
      const localOrders = sortOrdersNewest(
        loadFromStorage<Order[]>(ordersStorageKey, []).filter(
          (o) => isAdmin || isOrderOwnedByUser(o, user)
        )
      );
      ordersRef.current = localOrders;
      setOrders(localOrders);
      setLoading(false);
      return;
    }

    try {
      const cloudOrders = await getSupabaseOrders({
        userId: user.id,
        email: user.email,
        isAdmin,
      });
      if (cloudOrders !== null) {
        const scopedCloud = isAdmin
          ? cloudOrders
          : cloudOrders.filter((o) => isOrderOwnedByUser(o, user));
        const localOrders = loadFromStorage<Order[]>(ordersStorageKey, []).filter(
          (o) => isAdmin || isOrderOwnedByUser(o, user)
        );
        const cloudIds = new Set(scopedCloud.map((o) => o.id));
        const unsyncedLocal = localOrders.filter((o) => !cloudIds.has(o.id));

        for (const localOrder of unsyncedLocal) {
          await upsertSupabaseOrder(localOrder);
        }

        const merged = sortOrdersNewest([...scopedCloud, ...unsyncedLocal]);
        ordersRef.current = merged;
        setOrders(merged);
        saveToStorage(ordersStorageKey, merged);
      }
    } catch (err) {
      console.error('Failed to refresh orders:', err);
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, ordersStorageKey]);

  // Initial fetch + Supabase Realtime subscription + cross-tab localStorage listener
  useEffect(() => {
    refreshOrders();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === ordersStorageKey && e.newValue && user) {
        try {
          const parsed = JSON.parse(e.newValue) as Order[];
          const scoped = isAdmin
            ? parsed
            : parsed.filter((o) => isOrderOwnedByUser(o, user));
          setOrders(sortOrdersNewest(scoped));
        } catch {
          // ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    const client = getSupabaseClient();
    if (isSupabaseConfigured() && client && user) {
      const channel = client
        .channel(`public:orders:${isAdmin ? 'admin' : user.id}`)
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
  }, [refreshOrders, ordersStorageKey, user, isAdmin]);

  // Persist to user-scoped localStorage on every change
  useEffect(() => {
    if (user) {
      saveToStorage(ordersStorageKey, orders);
    }
  }, [orders, user, ordersStorageKey]);

  /* ---- Actions ---- */

  const createOrder = useCallback(
    async (
      items: CartItem[],
      address: Address,
      paymentMethod: string,
      customerEmail?: string,
      shippingMethod: DeliveryMethod = 'standard'
    ): Promise<Order> => {
      if (!user) {
        throw new Error('Please sign in to place an order.');
      }

      if (!items || items.length === 0) {
        throw new Error('Your cart is empty.');
      }

      if (!isPaymentMethodAvailable(paymentMethod)) {
        throw new Error(
          'Selected payment method is currently unavailable until online payment gateway integration is completed. Please choose Cash on Delivery.'
        );
      }

      const pinErr = getPincodeValidationError(address.pincode || '');
      if (pinErr) {
        throw new Error(pinErr);
      }

      if (!isPincodeSupported(address.pincode)) {
        throw new Error(
          `Delivery is not available to PIN code ${address.pincode}. Please select a supported delivery PIN code.`
        );
      }

      // Validate live inventory locally first before hitting backend
      for (const ci of items) {
        const pid = ci.product.id;
        const live = products.find((p) => p.id === pid) || ci.product;
        const available = live.inStock === false ? 0 : Math.max(0, live.stockCount ?? 0);
        if (available < ci.quantity) {
          throw new Error(
            available <= 0
              ? `"${live.name}" is Out of Stock. Please remove it from your cart before placing the order.`
              : `Insufficient stock for "${live.name}". Only ${available} unit(s) available.`
          );
        }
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

      const orderItems: OrderItem[] = items.map((ci) => {
        const live = products.find((p) => p.id === ci.product.id) || ci.product;
        return {
          productId: live.id,
          productName: live.name,
          productImage: live.image,
          price: live.price,
          quantity: ci.quantity,
          category: live.category,
        };
      });

      const now = new Date().toISOString();
      const enrichedAddress: Address = {
        ...address,
        email: customerEmail || address.email,
      };

      const isVerifiedOnline = ONLINE_PAYMENTS_ENABLED && paymentMethod.toLowerCase() !== 'cod';
      const newOrder: Order = {
        id: `ORD-${generateId().toUpperCase()}`,
        userId: user.id,
        customerEmail: user.email || enrichedAddress.email,
        items: orderItems,
        address: enrichedAddress,
        shippingAddress: enrichedAddress,
        paymentMethod,
        paymentStatus: isVerifiedOnline ? 'completed' : 'pending',
        subtotal,
        shipping,
        shippingCost: shipping,
        shippingMethod: effectiveMethod,
        tax,
        total,
        status: 'confirmed' as OrderStatus,
        estimatedDelivery: `${estimatedDeliveryDates} (${timeframe})`,
        stockRestored: false,
        refundStatus: 'none',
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

      const stockDeductions = orderItems.map((oi) => ({
        productId: oi.productId,
        delta: -oi.quantity,
      }));

      if (isSupabaseConfigured()) {
        const backendRes = await validateAndCreateSupabaseOrder(
          newOrder,
          shippingConfig.supportedPincodes
        );
        if (!backendRes.ok) {
          await refreshProducts();
          throw new Error(backendRes.error || 'Order validation failed on server.');
        }
        // Backend already reserved stock atomically; sync local catalog immediately
        await applyStockDeltas(stockDeductions, true);
      } else {
        await applyStockDeltas(stockDeductions, false);
      }

      const nextOrders = sortOrdersNewest([newOrder, ...ordersRef.current]);
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      return newOrder;
    },
    [
      user,
      ordersStorageKey,
      products,
      applyStockDeltas,
      refreshProducts,
      calculateShippingFee,
      isPincodeSupported,
      isExpressSupportedForPincode,
      shippingConfig.estimatedDeliveryDays,
      shippingConfig.expressDeliveryDays,
      shippingConfig.supportedPincodes,
    ]
  );

  const cancelOrder = useCallback(
    async (
      orderId: string,
      reason: string,
      cancelledBy: 'customer' | 'admin' = 'customer'
    ): Promise<Order> => {
      if (!user) {
        throw new Error('Authentication required.');
      }
      if (cancelledBy === 'admin' && !isAdmin) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing) {
        throw new Error('Order not found.');
      }
      if (!isAdmin && !isOrderOwnedByUser(existing, user)) {
        throw new Error('Unauthorized: You cannot cancel another customer’s order.');
      }
      if (!canCancelOrder(existing)) {
        throw new Error(
          'This order can no longer be cancelled because it has already been shipped or closed.'
        );
      }
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        throw new Error('Please provide a reason for cancellation.');
      }

      const now = new Date().toISOString();
      const initiateRefund = shouldInitiateCancellationRefund(existing);
      const nextPaymentStatus: Order['paymentStatus'] = initiateRefund
        ? 'refund_initiated'
        : existing.paymentStatus;
      const nextRefundStatus: RefundStatus = initiateRefund
        ? 'initiated'
        : existing.paymentStatus === 'refunded'
        ? 'completed'
        : 'none';

      const baseTimeline = (existing.timeline || []).filter((s) => s.status !== 'cancelled');
      const nextTimeline = [
        ...baseTimeline,
        {
          status: 'cancelled',
          label: 'Order Cancelled',
          timestamp: now,
          completed: true,
        },
      ];

      const shouldRestoreStock = !existing.stockRestored;
      const updatedOrder: Order = {
        ...existing,
        status: 'cancelled',
        cancelledAt: now,
        cancellationReason: trimmedReason,
        cancelledBy,
        stockRestored: existing.stockRestored || shouldRestoreStock,
        paymentStatus: nextPaymentStatus,
        refundStatus: nextRefundStatus,
        refundInitiatedAt: initiateRefund ? now : existing.refundInitiatedAt,
        timeline: nextTimeline,
        updatedAt: now,
      };

      if (isSupabaseConfigured()) {
        const res = await cancelVerifiedSupabaseOrder(orderId, updatedOrder, {
          userId: user.id,
          email: user.email,
          isAdmin,
        });
        if (!res.ok) {
          throw new Error(res.error || 'Unable to cancel order on server.');
        }
      }

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrder : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      if (shouldRestoreStock) {
        await applyStockDeltas(
          existing.items.map((item) => ({
            productId: item.productId || item.id || '',
            delta: item.quantity,
          }))
        );
      }

      return updatedOrder;
    },
    [applyStockDeltas, user, isAdmin, ordersStorageKey]
  );

  const getOrdersByUser = useCallback(
    (userId: string) => {
      if (!user) return [];
      if (!isAdmin && userId !== user.id) return [];
      return orders.filter((o) => o.userId === userId);
    },
    [orders, user, isAdmin]
  );

  const getAllOrders = useCallback(() => (isAdmin ? orders : []), [orders, isAdmin]);

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing) {
        if (isSupabaseConfigured()) {
          await updateSupabaseOrderStatus(orderId, status);
        }
        return;
      }

      if (status === 'cancelled' && existing.status !== 'cancelled') {
        await cancelOrder(
          orderId,
          existing.cancellationReason || 'Cancelled by administrator',
          'admin'
        );
        return;
      }

      const now = new Date().toISOString();
      const stepOrder = ['confirmed', 'processing', 'shipped', 'delivered'];
      const targetIdx = status === 'out-for-delivery' ? 2 : stepOrder.indexOf(status);

      const nextTimeline = (existing.timeline || []).map((step) => {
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

      const updatedOrderObj: Order = {
        ...existing,
        status,
        deliveredAt: status === 'delivered' ? existing.deliveredAt || now : existing.deliveredAt,
        timeline: nextTimeline.length > 0 ? nextTimeline : existing.timeline,
        updatedAt: now,
      };

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrderObj : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      if (isSupabaseConfigured()) {
        await updateSupabaseOrder(updatedOrderObj);
      }
    },
    [cancelOrder, isAdmin, ordersStorageKey]
  );

  const updatePaymentStatus = useCallback(
    async (orderId: string, paymentStatus: Order['paymentStatus']) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const now = new Date().toISOString();
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing) {
        if (isSupabaseConfigured()) {
          await updateSupabaseOrderStatus(orderId, 'confirmed', paymentStatus);
        }
        return;
      }

      const nextRefundStatus: RefundStatus | undefined =
        paymentStatus === 'refunded'
          ? 'completed'
          : paymentStatus === 'refund_initiated'
          ? 'initiated'
          : paymentStatus === 'completed' || paymentStatus === 'paid' || paymentStatus === 'pending'
          ? 'none'
          : existing.refundStatus;

      const updatedOrderObj: Order = {
        ...existing,
        paymentStatus,
        refundStatus: nextRefundStatus,
        refundConfirmedAt:
          paymentStatus === 'refunded' ? existing.refundConfirmedAt || now : existing.refundConfirmedAt,
        updatedAt: now,
      };

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrderObj : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      if (isSupabaseConfigured()) {
        await updateSupabaseOrder(updatedOrderObj);
      }
    },
    [isAdmin, ordersStorageKey]
  );

  const submitReturnRequest = useCallback(
    async (orderId: string, payload: SubmitReturnPayload): Promise<ReturnRequest | null> => {
      if (!user) {
        throw new Error('Please sign in to submit a return request.');
      }
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing) {
        throw new Error('Order not found.');
      }
      if (!isAdmin && !isOrderOwnedByUser(existing, user)) {
        throw new Error('Unauthorized: You cannot request a return for another customer’s order.');
      }

      const eligibility = evaluateReturnEligibility(existing, products);
      if (!eligibility.eligible) {
        throw new Error(eligibility.reason || 'This order is not eligible for return or refund.');
      }

      const now = new Date().toISOString();
      const addr = existing.address || existing.shippingAddress;
      const createdReq: ReturnRequest = {
        id: `RET-${generateId().toUpperCase()}`,
        orderId: existing.id,
        userId: existing.userId,
        customerName: addr?.name || 'Customer',
        customerPhone: addr?.phone || 'N/A',
        customerEmail: existing.customerEmail || addr?.email,
        requestType: payload.requestType,
        reason: payload.reason,
        comments: payload.comments?.trim() || undefined,
        refundAmount: eligibility.refundableAmount,
        items: eligibility.eligibleItems,
        status: 'pending',
        refundStatus: 'none',
        restocked: false,
        createdAt: now,
        updatedAt: now,
      };

      const updatedOrderObj: Order = {
        ...existing,
        status: 'return-requested',
        returnRequest: createdReq,
        updatedAt: now,
      };

      if (isSupabaseConfigured()) {
        const res = await submitVerifiedSupabaseReturnRequest(orderId, updatedOrderObj, {
          userId: user.id,
          email: user.email,
          isAdmin,
        });
        if (!res.ok) {
          throw new Error(res.error || 'Return request blocked by server validation.');
        }
      }

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrderObj : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      return createdReq;
    },
    [products, user, isAdmin, ordersStorageKey]
  );

  const resolveReturnRequest = useCallback(
    async (
      orderId: string,
      decision: Exclude<ReturnRequestStatus, 'pending'>,
      noteOrOptions?: string | ResolveReturnOptions
    ) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing || !existing.returnRequest) {
        throw new Error('Return request not found.');
      }

      const options: ResolveReturnOptions =
        typeof noteOrOptions === 'string' ? { adminNote: noteOrOptions } : noteOrOptions || {};

      const cleanNote = options.adminNote?.trim();
      const cleanRejectionReason = (options.rejectionReason ?? cleanNote ?? '').trim();

      if (decision === 'rejected' && !cleanRejectionReason) {
        throw new Error('Please provide a reason for rejecting this return request.');
      }

      if (decision === 'refund-initiated' || decision === 'refunded') {
        if (isRefundCompleted(existing)) {
          throw new Error('Refund has already been completed for this order.');
        }
        if (isUnpaidCodOrder(existing)) {
          throw new Error(
            'Refunds cannot be processed for unpaid Cash on Delivery orders until payment is collected.'
          );
        }
      }

      if (decision === 'refunded' && options.confirmRefund === false) {
        throw new Error('Refund cannot be marked completed without payout confirmation.');
      }

      const now = new Date().toISOString();
      const prevReq = existing.returnRequest;

      const nextOrderStatus: OrderStatus =
        decision === 'approved'
          ? 'return-approved'
          : decision === 'rejected'
          ? 'return-rejected'
          : decision === 'refund-initiated'
          ? 'return-approved'
          : 'returned';

      const nextPaymentStatus: Order['paymentStatus'] =
        decision === 'refunded'
          ? 'refunded'
          : decision === 'refund-initiated'
          ? 'refund_initiated'
          : existing.paymentStatus;

      const nextRefundStatus: RefundStatus =
        decision === 'refunded'
          ? 'completed'
          : decision === 'refund-initiated'
          ? 'initiated'
          : prevReq.refundStatus || existing.refundStatus || 'none';

      const shouldRestock =
        Boolean(options.restockItems) &&
        !prevReq.restocked &&
        (decision === 'approved' || decision === 'refund-initiated' || decision === 'refunded');

      const updatedOrderObj: Order = {
        ...existing,
        status: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        refundStatus: nextRefundStatus,
        refundReference: options.refundReference?.trim() || existing.refundReference,
        refundInitiatedAt:
          decision === 'refund-initiated'
            ? existing.refundInitiatedAt || now
            : existing.refundInitiatedAt,
        refundConfirmedAt:
          decision === 'refunded' ? now : existing.refundConfirmedAt,
        returnRequest: {
          ...prevReq,
          status: decision,
          adminNote:
            cleanNote ||
            (decision === 'rejected' ? cleanRejectionReason : prevReq.adminNote),
          rejectionReason:
            decision === 'rejected' ? cleanRejectionReason : prevReq.rejectionReason,
          refundStatus: nextRefundStatus,
          refundReference: options.refundReference?.trim() || prevReq.refundReference,
          refundInitiatedAt:
            decision === 'refund-initiated'
              ? prevReq.refundInitiatedAt || now
              : prevReq.refundInitiatedAt,
          refundConfirmedAt:
            decision === 'refunded' ? now : prevReq.refundConfirmedAt,
          restocked: prevReq.restocked || shouldRestock,
          updatedAt: now,
        },
        updatedAt: now,
      };

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrderObj : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      if (shouldRestock) {
        await applyStockDeltas(
          prevReq.items.map((item) => ({
            productId: item.productId || item.id || '',
            delta: item.quantity,
          }))
        );
      }

      if (isSupabaseConfigured()) {
        await updateSupabaseOrder(updatedOrderObj);
      }
    },
    [applyStockDeltas, isAdmin, ordersStorageKey]
  );

  const confirmOrderRefund = useCallback(
    async (orderId: string, refundReference?: string) => {
      if (!isAdmin) {
        throw new Error('Unauthorized: Admin access required.');
      }
      const existing = ordersRef.current.find((o) => o.id === orderId);
      if (!existing) {
        throw new Error('Order not found.');
      }
      if (isRefundCompleted(existing)) {
        throw new Error('Refund has already been completed for this order.');
      }
      if (isUnpaidCodOrder(existing)) {
        throw new Error('Cannot complete refund on an unpaid Cash on Delivery order.');
      }

      const now = new Date().toISOString();
      const ref = refundReference?.trim() || existing.refundReference || undefined;
      const updatedOrderObj: Order = {
        ...existing,
        status: existing.returnRequest ? 'returned' : existing.status,
        paymentStatus: 'refunded',
        refundStatus: 'completed',
        refundReference: ref,
        refundConfirmedAt: now,
        returnRequest: existing.returnRequest
          ? {
              ...existing.returnRequest,
              status: 'refunded',
              refundStatus: 'completed',
              refundReference: ref || existing.returnRequest.refundReference,
              refundConfirmedAt: now,
              updatedAt: now,
            }
          : undefined,
        updatedAt: now,
      };

      const nextOrders = ordersRef.current.map((o) => (o.id === orderId ? updatedOrderObj : o));
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      saveToStorage(ordersStorageKey, nextOrders);

      if (isSupabaseConfigured()) {
        await updateSupabaseOrder(updatedOrderObj);
      }
    },
    [isAdmin, ordersStorageKey]
  );

  const getOrder = useCallback(
    (orderId: string) => orders.find((o) => o.id === orderId),
    [orders]
  );

  const getAccessibleOrder = useCallback(
    (orderId: string) => {
      if (!user) return undefined;
      const found = orders.find((o) => o.id === orderId);
      if (!found) return undefined;
      if (isAdmin || isOrderOwnedByUser(found, user)) return found;
      return undefined;
    },
    [orders, user, isAdmin]
  );

  const value: OrderContextValue = {
    orders,
    loading,
    refreshOrders,
    createOrder,
    cancelOrder,
    getOrdersByUser,
    getAllOrders,
    updateOrderStatus,
    updatePaymentStatus,
    submitReturnRequest,
    resolveReturnRequest,
    confirmOrderRefund,
    getOrder,
    getAccessibleOrder,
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
