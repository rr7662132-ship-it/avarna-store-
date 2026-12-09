import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Product,
  Order,
  OrderStatus,
  OrderTimelineStep,
  ReturnRequest,
  ShippingConfig,
  DeliveryMethod,
  RefundStatus,
} from '../types';
import { getPincodeValidationError, isValidPincode } from '../utils/shipping';
import { isPaymentMethodAvailable, ONLINE_PAYMENTS_ENABLED } from '../utils/payment';
import { canCancelOrder, evaluateReturnEligibility } from '../utils/returns';

function isValidUrl(url: string): boolean {
  return Boolean(
    url &&
    url.startsWith('https://') &&
    !url.includes('placeholder') &&
    !url.includes('your-project-id')
  );
}

export function getActiveSupabaseCredentials(): { url: string; key: string } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (isValidUrl(envUrl) && envKey) {
    return { url: envUrl, key: envKey };
  }

  try {
    const localUrl = (localStorage.getItem('avarna_supabase_url') || '').trim();
    const localKey = (localStorage.getItem('avarna_supabase_key') || '').trim();
    if (isValidUrl(localUrl) && localKey) {
      return { url: localUrl, key: localKey };
    }
  } catch {
    // localStorage not available
  }

  return { url: '', key: '' };
}

let activeClient: SupabaseClient | null = null;

function initClient(): SupabaseClient | null {
  const creds = getActiveSupabaseCredentials();
  if (isValidUrl(creds.url) && creds.key) {
    try {
      return createClient(creds.url, creds.key);
    } catch (err) {
      console.error('Failed to init Supabase client:', err);
      return null;
    }
  }
  return null;
}

activeClient = initClient();

export const isSupabaseConfigured = (): boolean => {
  const creds = getActiveSupabaseCredentials();
  return isValidUrl(creds.url) && Boolean(creds.key);
};

export const getSupabaseClient = (): SupabaseClient | null => {
  if (!activeClient) {
    activeClient = initClient();
  }
  return activeClient;
};

export const supabase = activeClient;

export function saveSupabaseConfig(url: string, key: string): boolean {
  if (!isValidUrl(url) || !key.trim()) return false;
  try {
    localStorage.setItem('avarna_supabase_url', url.trim());
    localStorage.setItem('avarna_supabase_key', key.trim());
    activeClient = createClient(url.trim(), key.trim());
    return true;
  } catch (err) {
    console.error('Failed to save Supabase config:', err);
    return false;
  }
}

export function clearSupabaseConfig(): void {
  try {
    localStorage.removeItem('avarna_supabase_url');
    localStorage.removeItem('avarna_supabase_key');
    activeClient = null;
  } catch (err) {
    console.error('Failed to clear Supabase config:', err);
  }
}

export async function testSupabaseConnection(
  url: string,
  key: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (!isValidUrl(url)) {
      return { success: false, message: 'Invalid URL. Must start with https:// and be a valid project URL.' };
    }
    if (!key.trim()) {
      return { success: false, message: 'Anon Key cannot be blank.' };
    }
    const tempClient = createClient(url.trim(), key.trim());
    const { error } = await tempClient.from('products').select('id').limit(1);
    if (error) {
      return { success: false, message: `Database error: ${error.message}. Ensure table "products" exists.` };
    }
    return { success: true, message: 'Connected to Supabase successfully!' };
  } catch (err: any) {
    return { success: false, message: err.message || 'Connection failed.' };
  }
}

/**
 * Fetch all products from Supabase
 */
export async function getSupabaseProducts(): Promise<Product[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Supabase fetch error, fallback to local:', error.message);
      return null;
    }

    if (!data || data.length === 0) return null;

    return data.map((item) => {
      const stockCount = Math.max(0, Number(item.stock_count ?? item.stockCount ?? 0));
      const rawInStock = Boolean(item.in_stock ?? item.inStock);
      return {
        id: item.id,
        name: item.name,
        scientificName: item.scientific_name || item.scientificName,
        price: Number(item.price),
        originalPrice: item.original_price ? Number(item.original_price) : (item.originalPrice ? Number(item.originalPrice) : undefined),
        salePrice: item.sale_price ? Number(item.sale_price) : (item.salePrice ? Number(item.salePrice) : undefined),
        description: item.description,
        shortDescription: item.short_description || item.shortDescription,
        longDescription: item.long_description || item.longDescription,
        category: item.category,
        image: item.image,
        images: item.images,
        inStock: rawInStock && stockCount > 0,
        stockCount,
        sunlight: item.sunlight || 'Indirect Light',
        watering: item.watering || 'Moderate watering',
        difficulty: item.difficulty || 'Easy',
        size: item.size,
        petFriendly: Boolean(item.pet_friendly ?? item.petFriendly),
        airPurifying: Boolean(item.air_purifying ?? item.airPurifying),
        tags: Array.isArray(item.tags) ? item.tags : undefined,
        rating: Number(item.rating || 4.5),
        reviewCount: Number(item.review_count ?? item.reviewCount ?? 0),
        featured: Boolean(item.featured),
        bestSeller: Boolean(item.best_seller ?? item.bestSeller),
        newArrival: Boolean(item.new_arrival ?? item.newArrival),
        createdAt: item.created_at || item.createdAt || new Date().toISOString(),
      };
    });
  } catch (err) {
    console.error('Error fetching Supabase products:', err);
    return null;
  }
}

/**
 * Upsert a product to Supabase
 */
export async function upsertSupabaseProduct(product: Product): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const safeStock = Math.max(0, Number(product.stockCount ?? 0));
    const row = {
      id: product.id,
      name: product.name,
      scientific_name: product.scientificName,
      price: product.price,
      original_price: product.originalPrice,
      sale_price: product.salePrice,
      description: product.description,
      short_description: product.shortDescription,
      long_description: product.longDescription,
      category: product.category,
      image: product.image,
      images: product.images,
      in_stock: Boolean(product.inStock) && safeStock > 0,
      stock_count: safeStock,
      sunlight: product.sunlight,
      watering: product.watering,
      difficulty: product.difficulty,
      size: product.size,
      pet_friendly: product.petFriendly,
      air_purifying: product.airPurifying,
      tags: product.tags,
      rating: product.rating,
      review_count: product.reviewCount,
      featured: product.featured,
      best_seller: product.bestSeller,
      new_arrival: product.newArrival,
      created_at: product.createdAt,
    };

    const { error } = await client.from('products').upsert(row);
    if (error) {
      console.error('Error saving to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to upsert product:', err);
    return false;
  }
}

/**
 * Delete a product from Supabase
 */
export async function deleteSupabaseProduct(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('products').delete().eq('id', id);
    if (error) {
      console.error('Error deleting from Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to delete product from Supabase:', err);
    return false;
  }
}

/**
 * Push all local products to Supabase in batch
 */
export async function syncAllProductsToSupabase(products: Product[]): Promise<{ success: boolean; count: number }> {
  const client = getSupabaseClient();
  if (!client || products.length === 0) return { success: false, count: 0 };
  let count = 0;
  for (const p of products) {
    const ok = await upsertSupabaseProduct(p);
    if (ok) count++;
  }
  return { success: count > 0, count };
}

/* ------------------------------------------------------------------ */
/*  Orders Cloud Sync (public.orders)                                 */
/* ------------------------------------------------------------------ */

function serializeOrderTimeline(order: Order): any[] {
  const steps = (order.timeline || []).filter((entry: any) => !entry?.__meta);
  const meta: any[] = [];
  if (order.returnRequest) {
    meta.push({ __meta: 'return_request', data: order.returnRequest });
  }
  if (order.estimatedDelivery) {
    meta.push({ __meta: 'estimated_delivery', data: order.estimatedDelivery });
  }
  if (order.shippingMethod) {
    meta.push({ __meta: 'shipping_method', data: order.shippingMethod });
  }
  const lifecycle: Record<string, any> = {};
  if (order.deliveredAt) lifecycle.deliveredAt = order.deliveredAt;
  if (order.cancelledAt) lifecycle.cancelledAt = order.cancelledAt;
  if (order.cancellationReason) lifecycle.cancellationReason = order.cancellationReason;
  if (order.cancelledBy) lifecycle.cancelledBy = order.cancelledBy;
  if (order.stockRestored !== undefined) lifecycle.stockRestored = order.stockRestored;
  if (order.refundStatus) lifecycle.refundStatus = order.refundStatus;
  if (order.refundReference) lifecycle.refundReference = order.refundReference;
  if (order.refundInitiatedAt) lifecycle.refundInitiatedAt = order.refundInitiatedAt;
  if (order.refundConfirmedAt) lifecycle.refundConfirmedAt = order.refundConfirmedAt;
  if (Object.keys(lifecycle).length > 0) {
    meta.push({ __meta: 'order_lifecycle', data: lifecycle });
  }
  return [...steps, ...meta];
}

function mapRowToOrder(row: any): Order {
  const shippingAddr = row.shipping_address || {};
  const rawTimeline = Array.isArray(row.timeline) ? row.timeline : [];

  const returnMeta = rawTimeline.find((entry: any) => entry?.__meta === 'return_request');
  const deliveryMeta = rawTimeline.find((entry: any) => entry?.__meta === 'estimated_delivery');
  const methodMeta = rawTimeline.find((entry: any) => entry?.__meta === 'shipping_method');
  const lifecycleMeta = rawTimeline.find((entry: any) => entry?.__meta === 'order_lifecycle');
  const lifecycle = lifecycleMeta?.data || {};
  const cleanTimeline = rawTimeline.filter(
    (entry: any) => entry && !entry.__meta
  ) as OrderTimelineStep[];

  return {
    id: row.id,
    userId: row.user_id || '',
    customerEmail: shippingAddr.email || undefined,
    items: Array.isArray(row.items) ? row.items : [],
    address: shippingAddr,
    shippingAddress: shippingAddr,
    subtotal: Number(row.subtotal ?? row.total ?? 0),
    shipping: Number(row.shipping_cost ?? 0),
    shippingCost: Number(row.shipping_cost ?? 0),
    shippingMethod: (methodMeta?.data || shippingAddr.shippingMethod || 'standard') as DeliveryMethod,
    discount: row.discount !== null && row.discount !== undefined ? Number(row.discount) : undefined,
    tax: Number(row.tax ?? 0),
    total: Number(row.total ?? 0),
    status: (row.order_status || 'confirmed') as OrderStatus,
    paymentMethod: row.payment_method || 'cod',
    paymentStatus: (row.payment_status || 'pending') as Order['paymentStatus'],
    estimatedDelivery: deliveryMeta?.data || row.estimated_delivery || undefined,
    deliveredAt: lifecycle.deliveredAt || undefined,
    cancelledAt: lifecycle.cancelledAt || undefined,
    cancellationReason: lifecycle.cancellationReason || undefined,
    cancelledBy: lifecycle.cancelledBy || undefined,
    stockRestored: lifecycle.stockRestored ?? undefined,
    refundStatus: (lifecycle.refundStatus || undefined) as RefundStatus | undefined,
    refundReference: lifecycle.refundReference || undefined,
    refundInitiatedAt: lifecycle.refundInitiatedAt || undefined,
    refundConfirmedAt: lifecycle.refundConfirmedAt || undefined,
    timeline: cleanTimeline.length > 0 ? cleanTimeline : undefined,
    returnRequest: returnMeta?.data as ReturnRequest | undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
  };
}

export interface SupabaseActorContext {
  userId?: string;
  email?: string;
  isAdmin?: boolean;
}

/**
 * Fetch orders from Supabase ordered newest-first, scoped by actor ownership.
 * Non-admin customers only receive orders belonging to their userId/email.
 */
export async function getSupabaseOrders(actor?: SupabaseActorContext): Promise<Order[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  if (actor && !actor.isAdmin && !actor.userId) {
    return [];
  }
  try {
    let query = client
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (actor && !actor.isAdmin && actor.userId) {
      query = query.eq('user_id', actor.userId);
    }

    const { data, error } = await query;

    if (error) {
      console.warn('Supabase orders fetch error:', error.message);
      return null;
    }

    return (data || []).map(mapRowToOrder);
  } catch (err) {
    console.error('Failed to fetch Supabase orders:', err);
    return null;
  }
}

/**
 * Insert or update an order in Supabase.
 */
export async function upsertSupabaseOrder(order: Order): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const addressPayload = {
      ...(order.address || order.shippingAddress || {}),
      ...(order.customerEmail ? { email: order.customerEmail } : {}),
      ...(order.shippingMethod ? { shippingMethod: order.shippingMethod } : {}),
    };

    const isoDelivery =
      order.estimatedDelivery && !isNaN(Date.parse(order.estimatedDelivery))
        ? new Date(order.estimatedDelivery).toISOString()
        : null;

    const row = {
      id: order.id,
      user_id: order.userId || '',
      items: order.items,
      total: order.total,
      subtotal: order.subtotal,
      shipping_cost: order.shippingCost ?? order.shipping ?? 0,
      discount: order.discount ?? 0,
      tax: order.tax ?? 0,
      shipping_address: addressPayload,
      payment_method: order.paymentMethod,
      payment_status: order.paymentStatus,
      order_status: order.status,
      timeline: serializeOrderTimeline(order),
      created_at: order.createdAt,
      estimated_delivery: isoDelivery,
    };

    const { error } = await client.from('orders').upsert(row);
    if (error) {
      console.error('Error saving order to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to upsert order to Supabase:', err);
    return false;
  }
}

/**
 * Update order_status, timeline, return_request metadata, and payment_status in Supabase.
 */
export async function updateSupabaseOrder(order: Order): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client
      .from('orders')
      .update({
        order_status: order.status,
        payment_status: order.paymentStatus,
        timeline: serializeOrderTimeline(order),
      })
      .eq('id', order.id);

    if (error) {
      console.error('Error updating order in Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to update order in Supabase:', err);
    return false;
  }
}

/**
 * Update order_status (and optionally payment_status) in Supabase.
 */
export async function updateSupabaseOrderStatus(
  orderId: string,
  status: OrderStatus,
  paymentStatus?: Order['paymentStatus']
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const updatePayload: Record<string, any> = { order_status: status };
    if (paymentStatus) {
      updatePayload.payment_status = paymentStatus;
    }
    const { error } = await client.from('orders').update(updatePayload).eq('id', orderId);
    if (error) {
      console.error('Error updating order status in Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to update order status in Supabase:', err);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/*  Store Settings Cloud Sync (public.store_settings)                 */
/* ------------------------------------------------------------------ */

export async function adjustSupabaseProductsStock(
  deltas: Array<{ productId: string; delta: number }>
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || deltas.length === 0) return false;

  try {
    for (const { productId, delta } of deltas) {
      if (!productId || !delta) continue;
      const { data: currentRow, error: fetchErr } = await client
        .from('products')
        .select('id, stock_count')
        .eq('id', productId)
        .maybeSingle();

      if (fetchErr || !currentRow) continue;

      const currentCount = Math.max(0, Number(currentRow.stock_count ?? 0));
      const nextCount = Math.max(0, currentCount + delta);
      await client
        .from('products')
        .update({ stock_count: nextCount, in_stock: nextCount > 0 })
        .eq('id', productId);
    }
    return true;
  } catch (err) {
    console.error('Failed to adjust product stock in Supabase:', err);
    return false;
  }
}

/**
 * Backend validation + atomic stock reservation + order creation in Supabase.
 * Verifies live PIN code eligibility and live product stock from the database before inserting.
 */
export async function validateAndCreateSupabaseOrder(
  order: Order,
  fallbackSupportedPincodes: string[]
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  const pin = (order.address?.pincode || '').trim();
  const pinErr = getPincodeValidationError(pin);
  if (pinErr) {
    return { ok: false, error: pinErr };
  }

  if (!isPaymentMethodAvailable(order.paymentMethod)) {
    return {
      ok: false,
      error: 'Selected payment method is unavailable until online payment gateway integration is completed. Please choose Cash on Delivery.',
    };
  }

  if (
    !ONLINE_PAYMENTS_ENABLED &&
    order.paymentMethod?.toLowerCase() !== 'cod' &&
    (order.paymentStatus === 'completed' || order.paymentStatus === 'paid')
  ) {
    return {
      ok: false,
      error: 'Online payment verification failed: payment gateway is not enabled.',
    };
  }

  // 1. Try atomic PostgreSQL RPC if deployed in Supabase
  try {
    const addressPayload = {
      ...(order.address || order.shippingAddress || {}),
      ...(order.customerEmail ? { email: order.customerEmail } : {}),
      ...(order.shippingMethod ? { shippingMethod: order.shippingMethod } : {}),
    };
    const { error: rpcError } = await client.rpc('place_verified_order', {
      p_order_id: order.id,
      p_user_id: order.userId || '',
      p_items: order.items,
      p_subtotal: order.subtotal,
      p_shipping_cost: order.shippingCost ?? order.shipping ?? 0,
      p_discount: order.discount ?? 0,
      p_tax: order.tax ?? 0,
      p_total: order.total,
      p_shipping_address: addressPayload,
      p_payment_method: order.paymentMethod,
      p_payment_status: order.paymentStatus,
      p_order_status: order.status,
      p_timeline: serializeOrderTimeline(order),
      p_created_at: order.createdAt,
      p_fallback_pincodes: fallbackSupportedPincodes,
    });

    if (!rpcError) {
      return { ok: true };
    }

    const msg = rpcError.message || '';
    const isMissingFn =
      rpcError.code === 'PGRST202' ||
      rpcError.code === '42883' ||
      msg.toLowerCase().includes('could not find the function') ||
      msg.toLowerCase().includes('does not exist');

    if (!isMissingFn) {
      // Genuine backend validation rejection from Postgres RPC (invalid PIN / unsupported PIN / out of stock)
      return { ok: false, error: msg };
    }
  } catch {
    // RPC not deployed yet — proceed to live PostgREST backend check
  }

  // 2. Live PostgREST backend validation against fresh store_settings & products tables
  try {
    // Re-verify PIN code directly from live database config
    const { config: liveShippingCfg } = await getSupabaseShippingConfig();
    const liveSupportedPins =
      liveShippingCfg && Array.isArray(liveShippingCfg.supportedPincodes)
        ? liveShippingCfg.supportedPincodes
        : fallbackSupportedPincodes;
    const liveExpressPins =
      liveShippingCfg && Array.isArray(liveShippingCfg.expressPincodes)
        ? liveShippingCfg.expressPincodes
        : [];

    if (!isValidPincode(pin)) {
      return { ok: false, error: 'Invalid PIN code. Please enter a valid 6-digit PIN code.' };
    }
    if (!liveSupportedPins.includes(pin)) {
      return {
        ok: false,
        error: `Delivery is not available to PIN code ${pin}. Order rejected by shipping verification.`,
      };
    }
    if (
      order.shippingMethod === 'express' &&
      (!liveShippingCfg?.expressAvailable || !liveExpressPins.includes(pin))
    ) {
      return {
        ok: false,
        error: `Express delivery is not available for PIN code ${pin}. Please choose Standard delivery.`,
      };
    }

    // Re-verify stock directly from live products table
    const itemIds = order.items.map((i) => i.productId).filter(Boolean);
    const { data: dbProducts, error: prodErr } = await client
      .from('products')
      .select('id, name, in_stock, stock_count')
      .in('id', itemIds);

    if (prodErr) {
      return { ok: false, error: `Unable to verify product inventory: ${prodErr.message}` };
    }

    const dbMap = new Map((dbProducts || []).map((row: any) => [row.id, row]));
    const reserved: Array<{ id: string; prevStock: number; qty: number }> = [];

    for (const item of order.items) {
      const dbRow = dbMap.get(item.productId);
      if (!dbRow) {
        return {
          ok: false,
          error: `Product "${item.productName}" is no longer available in the catalog.`,
        };
      }
      const available = Math.max(0, Number(dbRow.stock_count ?? 0));
      if (!dbRow.in_stock || available < item.quantity) {
        return {
          ok: false,
          error:
            available <= 0
              ? `"${dbRow.name}" is currently Out of Stock.`
              : `Only ${available} unit(s) of "${dbRow.name}" left in stock.`,
        };
      }
    }

    // Conditionally decrement each product with optimistic concurrency guard (gte stock_count)
    for (const item of order.items) {
      const dbRow = dbMap.get(item.productId)!;
      const prevStock = Number(dbRow.stock_count ?? 0);
      const nextStock = Math.max(0, prevStock - item.quantity);

      const { data: updatedRows, error: updateErr } = await client
        .from('products')
        .update({ stock_count: nextStock, in_stock: nextStock > 0 })
        .eq('id', item.productId)
        .gte('stock_count', item.quantity)
        .select('id');

      if (updateErr || !updatedRows || updatedRows.length === 0) {
        // Roll back earlier decrements
        for (const prev of reserved) {
          await client
            .from('products')
            .update({ stock_count: prev.prevStock, in_stock: prev.prevStock > 0 })
            .eq('id', prev.id);
        }
        return {
          ok: false,
          error: `Insufficient stock for "${item.productName}". Please review your cart and try again.`,
        };
      }

      reserved.push({ id: item.productId, prevStock, qty: item.quantity });
    }

    // Insert verified order
    const ok = await upsertSupabaseOrder(order);
    if (!ok) {
      for (const prev of reserved) {
        await client
          .from('products')
          .update({ stock_count: prev.prevStock, in_stock: prev.prevStock > 0 })
          .eq('id', prev.id);
      }
      return { ok: false, error: 'Failed to save order to database. Please try again.' };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Backend order validation failed.' };
  }
}

export async function submitVerifiedSupabaseReturnRequest(
  orderId: string,
  updatedOrder: Order,
  actor?: SupabaseActorContext
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  try {
    const { data: row, error: fetchErr } = await client
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchErr || !row) {
      return { ok: false, error: 'Order record not found on server.' };
    }

    const dbOrder = mapRowToOrder(row);
    if (
      actor &&
      !actor.isAdmin &&
      dbOrder.userId !== actor.userId &&
      (!actor.email || dbOrder.customerEmail?.toLowerCase() !== actor.email.toLowerCase())
    ) {
      return { ok: false, error: 'Unauthorized: You do not have permission to request a return for this order.' };
    }

    const dbProducts = (await getSupabaseProducts()) || [];
    const eligibility = evaluateReturnEligibility(dbOrder, dbProducts);
    if (!eligibility.eligible) {
      return { ok: false, error: eligibility.reason || 'Order is not eligible for return.' };
    }

    const ok = await updateSupabaseOrder(updatedOrder);
    return ok ? { ok: true } : { ok: false, error: 'Failed to save return request to database.' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Return validation failed.' };
  }
}

export async function cancelVerifiedSupabaseOrder(
  orderId: string,
  updatedOrder: Order,
  actor?: SupabaseActorContext
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };

  try {
    const { data: row, error: fetchErr } = await client
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchErr || !row) {
      return { ok: false, error: 'Order not found on server.' };
    }

    const dbOrder = mapRowToOrder(row);
    if (
      actor &&
      !actor.isAdmin &&
      dbOrder.userId !== actor.userId &&
      (!actor.email || dbOrder.customerEmail?.toLowerCase() !== actor.email.toLowerCase())
    ) {
      return { ok: false, error: 'Unauthorized: You do not have permission to cancel this order.' };
    }

    if (!canCancelOrder(dbOrder)) {
      return {
        ok: false,
        error: 'Order cannot be cancelled because it has already been shipped or completed.',
      };
    }

    const ok = await updateSupabaseOrder(updatedOrder);
    return ok ? { ok: true } : { ok: false, error: 'Failed to persist cancellation to database.' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Cancellation failed.' };
  }
}

export async function getSupabaseShippingConfig(): Promise<{
  config: ShippingConfig | null;
  tableAvailable: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) return { config: null, tableAvailable: false };
  try {
    const { data, error } = await client
      .from('store_settings')
      .select('value')
      .eq('id', 'shipping_config')
      .maybeSingle();

    if (error) {
      return { config: null, tableAvailable: false };
    }
    return {
      config: (data?.value as ShippingConfig) || null,
      tableAvailable: true,
    };
  } catch {
    return { config: null, tableAvailable: false };
  }
}

export async function saveSupabaseShippingConfig(config: ShippingConfig): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('store_settings').upsert({
      id: 'shipping_config',
      value: config,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('Could not save shipping config to Supabase:', error.message);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}