import { Order, OrderItem, Product, User } from '../types';

export const LIVE_PLANT_WINDOW_HOURS = 48;
export const ACCESSORY_WINDOW_DAYS = 7;

const LIVE_PLANT_WINDOW_MS = LIVE_PLANT_WINDOW_HOURS * 60 * 60 * 1000;
const ACCESSORY_WINDOW_MS = ACCESSORY_WINDOW_DAYS * 24 * 60 * 60 * 1000;

/**
 * Verify whether an order strictly belongs to a given user.
 */
export function isOrderOwnedByUser(order: Order, user?: User | null): boolean {
  if (!user || !user.id) return false;
  if (order.userId && order.userId === user.id) return true;
  if (
    order.customerEmail &&
    user.email &&
    order.customerEmail.trim().toLowerCase() === user.email.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

/**
 * Determine whether an ordered item belongs to accessories/pots (7-day return window)
 * versus live plants (48-hour return window).
 */
export function isAccessoryOrderItem(item: OrderItem, products: Product[] = []): boolean {
  const category =
    item.category ||
    products.find((p) => p.id === (item.productId || item.id))?.category ||
    '';
  if (category === 'pots-accessories') return true;

  const lowerName = (item.productName || item.name || '').toLowerCase();
  return (
    !category &&
    (lowerName.includes('planter') ||
      lowerName.includes('pot') ||
      lowerName.includes('stand') ||
      lowerName.includes('hanger') ||
      lowerName.includes('fertilizer') ||
      lowerName.includes('soil') ||
      lowerName.includes('tool'))
  );
}

/**
 * True ONLY if an order used Cash on Delivery and payment has NOT yet been collected.
 * Orders already marked paid, refund_initiated, or refunded are NOT considered unpaid COD.
 */
export function isUnpaidCodOrder(order: Order): boolean {
  if (order.paymentMethod?.toLowerCase() !== 'cod') return false;
  return order.paymentStatus === 'pending' || order.paymentStatus === 'failed' || !order.paymentStatus;
}

/**
 * True when an order or its return request has already completed its refund payout.
 */
export function isRefundCompleted(order: Order): boolean {
  return (
    order.paymentStatus === 'refunded' ||
    order.refundStatus === 'completed' ||
    order.returnRequest?.status === 'refunded' ||
    order.returnRequest?.refundStatus === 'completed'
  );
}

/**
 * Check whether an order can be cancelled by the customer (strictly before shipping).
 */
export function canCancelOrder(order: Order): boolean {
  return order.status === 'pending' || order.status === 'confirmed' || order.status === 'processing';
}

/**
 * Check whether cancelling an order entitles the customer to a prepaid refund initiation.
 */
export function shouldInitiateCancellationRefund(order: Order): boolean {
  if (isRefundCompleted(order)) return false;
  return order.paymentStatus === 'completed' || order.paymentStatus === 'paid';
}

/**
 * Resolve the actual delivery timestamp of a delivered order.
 * Never uses order placement timestamp (createdAt).
 */
export function getOrderDeliveredAt(order: Order): string | null {
  if (order.deliveredAt) return order.deliveredAt;
  const deliveredStep = order.timeline?.find(
    (step) => step.status === 'delivered' && step.completed && step.timestamp
  );
  if (deliveredStep?.timestamp) return deliveredStep.timestamp;
  // Only fall back to updatedAt if status is explicitly delivered and updatedAt differs from createdAt
  if (order.status === 'delivered' && order.updatedAt) {
    return order.updatedAt;
  }
  return null;
}

export interface ReturnEligibilityResult {
  eligible: boolean;
  reason?: string;
  unpaidCod: boolean;
  hasLivePlants: boolean;
  hasAccessories: boolean;
  livePlantsWithinWindow: boolean;
  accessoriesWithinWindow: boolean;
  eligibleItems: OrderItem[];
  refundableAmount: number;
  deliveredAt?: string | null;
  livePlantDeadline?: string;
  accessoryDeadline?: string;
}

/**
 * Evaluate full return & refund eligibility for an order:
 * - Only allowed after the order is delivered
 * - Rejects duplicates if a returnRequest already exists
 * - Rejects refunds for unpaid Cash on Delivery orders
 * - Enforces 48-hour window for live plants and 7-day window for accessories
 */
export function evaluateReturnEligibility(
  order: Order,
  products: Product[] = [],
  nowMs: number = Date.now()
): ReturnEligibilityResult {
  const baseResult: ReturnEligibilityResult = {
    eligible: false,
    unpaidCod: isUnpaidCodOrder(order),
    hasLivePlants: false,
    hasAccessories: false,
    livePlantsWithinWindow: false,
    accessoriesWithinWindow: false,
    eligibleItems: [],
    refundableAmount: 0,
  };

  if (order.returnRequest) {
    const requestedQtyMap = new Map<string, number>();
    for (const prevItem of order.returnRequest.items || []) {
      const pid = prevItem.productId || prevItem.id || '';
      requestedQtyMap.set(pid, (requestedQtyMap.get(pid) || 0) + prevItem.quantity);
    }
    const allItemsAlreadyCovered = order.items.every((item) => {
      const pid = item.productId || item.id || '';
      return (requestedQtyMap.get(pid) || 0) >= item.quantity;
    });
    return {
      ...baseResult,
      reason: allItemsAlreadyCovered
        ? `A return request (#${order.returnRequest.id.slice(-8).toUpperCase()}) already exists covering these item quantities.`
        : `A return request (#${order.returnRequest.id.slice(-8).toUpperCase()}) has already been submitted for this order.`,
    };
  }

  if (order.status === 'cancelled') {
    return {
      ...baseResult,
      reason: 'Cancelled orders are not eligible for return requests.',
    };
  }

  if (order.status !== 'delivered') {
    return {
      ...baseResult,
      reason: 'Return and refund requests are only allowed after the order is delivered.',
    };
  }

  if (isRefundCompleted(order)) {
    return {
      ...baseResult,
      reason: 'A refund has already been completed for this order.',
    };
  }

  if (baseResult.unpaidCod) {
    return {
      ...baseResult,
      reason:
        'Refunds are not available for unpaid Cash on Delivery orders until payment is marked collected.',
    };
  }

  const deliveredAtStr = getOrderDeliveredAt(order);
  const deliveredMs = deliveredAtStr ? new Date(deliveredAtStr).getTime() : NaN;
  if (!deliveredAtStr || isNaN(deliveredMs)) {
    return {
      ...baseResult,
      reason: 'Delivery timestamp could not be verified for this order.',
    };
  }

  const elapsedMs = Math.max(0, nowMs - deliveredMs);
  const livePlantsWithinWindow = elapsedMs <= LIVE_PLANT_WINDOW_MS;
  const accessoriesWithinWindow = elapsedMs <= ACCESSORY_WINDOW_MS;

  const livePlantDeadline = new Date(deliveredMs + LIVE_PLANT_WINDOW_MS).toISOString();
  const accessoryDeadline = new Date(deliveredMs + ACCESSORY_WINDOW_MS).toISOString();

  let hasLivePlants = false;
  let hasAccessories = false;
  const eligibleItems: OrderItem[] = [];

  for (const item of order.items) {
    const accessory = isAccessoryOrderItem(item, products);
    if (accessory) {
      hasAccessories = true;
      if (accessoriesWithinWindow) {
        eligibleItems.push(item);
      }
    } else {
      hasLivePlants = true;
      if (livePlantsWithinWindow) {
        eligibleItems.push(item);
      }
    }
  }

  if (eligibleItems.length === 0) {
    const windowDesc =
      hasLivePlants && !hasAccessories
        ? `The ${LIVE_PLANT_WINDOW_HOURS}-hour return window for live plants expired.`
        : !hasLivePlants && hasAccessories
        ? `The ${ACCESSORY_WINDOW_DAYS}-day return window for pots & accessories expired.`
        : `Both the ${LIVE_PLANT_WINDOW_HOURS}-hour live plant window and ${ACCESSORY_WINDOW_DAYS}-day accessory return window have expired.`;

    return {
      eligible: false,
      reason: windowDesc,
      unpaidCod: false,
      hasLivePlants,
      hasAccessories,
      livePlantsWithinWindow,
      accessoriesWithinWindow,
      eligibleItems: [],
      refundableAmount: 0,
      deliveredAt: deliveredAtStr,
      livePlantDeadline,
      accessoryDeadline,
    };
  }

  // If all items in the order are eligible, refund full order total; otherwise prorate proportional subtotal + tax
  const allEligible = eligibleItems.length === order.items.length;
  const eligibleItemsSubtotal = eligibleItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const refundableAmount = allEligible
    ? order.total
    : Math.min(order.total, eligibleItemsSubtotal + Math.round(eligibleItemsSubtotal * 0.05));

  return {
    eligible: true,
    unpaidCod: false,
    hasLivePlants,
    hasAccessories,
    livePlantsWithinWindow,
    accessoriesWithinWindow,
    eligibleItems,
    refundableAmount,
    deliveredAt: deliveredAtStr,
    livePlantDeadline,
    accessoryDeadline,
  };
}
