import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Product, CartItem } from '../types';
import {
  saveToStorage,
  loadFromStorage,
  removeFromStorage,
  getUserScopedKey,
  STORAGE_KEYS,
} from '../utils/storage';
import { useShipping } from './ShippingContext';
import { useProducts } from './ProductContext';
import { useAuth } from './AuthContext';
import { useToast } from '../components/common/Toast';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CartState {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
}

interface CartContextValue extends CartState {
  addToCart: (product: Product, quantity?: number) => boolean;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => boolean;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
  getCartItem: (productId: string) => CartItem | undefined;
  getAvailableStock: (productId: string) => number;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const TAX_RATE = 0.05; // 5%

/* ------------------------------------------------------------------ */
/*  Context & Provider                                                 */
/* ------------------------------------------------------------------ */

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { calculateShippingFee } = useShipping();
  const { products } = useProducts();
  const { user } = useAuth();
  const { showToast } = useToast();
  const cartKey = getUserScopedKey(STORAGE_KEYS.CART, user?.id);

  const [items, setItems] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(getUserScopedKey(STORAGE_KEYS.CART, user?.id), []),
  );
  const itemsRef = useRef<CartItem[]>(items);

  // Switch cart cleanly per authenticated user (carry guest cart if signed-in cart is empty)
  useEffect(() => {
    if (!user?.id) {
      const guestItems = loadFromStorage<CartItem[]>(
        getUserScopedKey(STORAGE_KEYS.CART, null),
        []
      );
      itemsRef.current = guestItems;
      setItems(guestItems);
      return;
    }

    const userItems = loadFromStorage<CartItem[]>(cartKey, []);
    const guestKey = getUserScopedKey(STORAGE_KEYS.CART, null);
    const guestItems = loadFromStorage<CartItem[]>(guestKey, []);
    const resolved = userItems.length > 0 ? userItems : guestItems;
    if (userItems.length === 0 && guestItems.length > 0) {
      saveToStorage(cartKey, guestItems);
      removeFromStorage(guestKey);
    }
    itemsRef.current = resolved;
    setItems(resolved);
  }, [user?.id, cartKey]);

  useEffect(() => {
    itemsRef.current = items;
    saveToStorage(cartKey, items);
  }, [items, cartKey]);

  const getAvailableStock = useCallback(
    (productId: string, fallbackProduct?: Product): number => {
      const live = products.find((p) => p.id === productId) || fallbackProduct;
      if (!live) return 0;
      if (live.inStock === false) return 0;
      return Math.max(0, live.stockCount ?? 0);
    },
    [products]
  );

  // Enrich cart items with live catalog prices & stock caps
  const syncedItems = useMemo(() => {
    return items.map((item) => {
      const pid = item.id || item.productId || item.product?.id || '';
      const live = products.find((p) => p.id === pid);
      if (!live) return item;
      const available = live.inStock === false ? 0 : Math.max(0, live.stockCount ?? 0);
      return {
        ...item,
        product: live,
        name: live.name,
        price: live.price,
        image: live.image,
        maxQuantity: available,
      };
    });
  }, [items, products]);

  // Derived totals – recalculated whenever items or shipping config change
  const { itemCount, subtotal, shipping, tax, total } = useMemo(() => {
    const count = syncedItems.reduce((sum, item) => sum + item.quantity, 0);
    const sub = syncedItems.reduce(
      (sum, item) => sum + (item.price ?? item.product?.price ?? 0) * item.quantity,
      0
    );
    const ship = calculateShippingFee(sub);
    const t = Math.round(sub * TAX_RATE);
    return {
      itemCount: count,
      subtotal: sub,
      shipping: ship,
      tax: t,
      total: sub + ship + t,
    };
  }, [syncedItems, calculateShippingFee]);

  /* ---- Actions ---- */

  const addToCart = useCallback(
    (product: Product, quantity = 1): boolean => {
      const live = products.find((p) => p.id === product.id) || product;
      const available = live.inStock === false ? 0 : Math.max(0, live.stockCount ?? 0);

      if (available <= 0) {
        showToast(`"${live.name}" is currently Out of Stock.`, 'error');
        return false;
      }

      const safeRequested = Math.max(1, Math.floor(quantity));
      const prev = itemsRef.current;
      const existing = prev.find(
        (item) => (item.id || item.productId || item.product?.id) === product.id
      );
      const currentQty = existing ? existing.quantity : 0;

      if (currentQty >= available) {
        showToast(
          `Only ${available} unit${available === 1 ? '' : 's'} of "${live.name}" available in stock.`,
          'error'
        );
        return false;
      }

      const targetQty = Math.min(available, currentQty + safeRequested);
      const wasCapped = currentQty + safeRequested > available;

      let nextItems: CartItem[];
      if (existing) {
        nextItems = prev.map((item) =>
          (item.id || item.productId || item.product?.id) === product.id
            ? {
                ...item,
                product: live,
                price: live.price,
                name: live.name,
                image: live.image,
                maxQuantity: available,
                quantity: targetQty,
              }
            : item
        );
      } else {
        const newItem: CartItem = {
          product: live,
          quantity: targetQty,
          id: live.id,
          productId: live.id,
          name: live.name,
          price: live.price,
          image: live.image,
          maxQuantity: available,
        };
        nextItems = [...prev, newItem];
      }

      itemsRef.current = nextItems;
      setItems(nextItems);

      if (wasCapped) {
        showToast(
          `Maximum available stock (${available}) added for "${live.name}".`,
          'info'
        );
      } else {
        showToast(`Added "${live.name}" to cart`, 'success');
      }
      return true;
    },
    [products, showToast]
  );

  const removeFromCart = useCallback((productId: string) => {
    const next = itemsRef.current.filter(
      (item) => (item.id || item.productId || item.product?.id) !== productId
    );
    itemsRef.current = next;
    setItems(next);
  }, []);

  const updateQuantity = useCallback(
    (productId: string, quantity: number): boolean => {
      if (quantity <= 0) {
        removeFromCart(productId);
        return true;
      }

      const live = products.find((p) => p.id === productId);
      const existing = itemsRef.current.find(
        (item) => (item.id || item.productId || item.product?.id) === productId
      );
      const available = live
        ? live.inStock === false
          ? 0
          : Math.max(0, live.stockCount ?? 0)
        : existing?.maxQuantity ?? 99;

      if (available <= 0) {
        showToast(
          `"${live?.name || existing?.name || 'This item'}" is now Out of Stock.`,
          'error'
        );
        return false;
      }

      if (quantity > available) {
        showToast(
          `Only ${available} unit${available === 1 ? '' : 's'} of "${live?.name || existing?.name || 'this item'}" available in stock.`,
          'error'
        );
        const clamped = itemsRef.current.map((item) =>
          (item.id || item.productId || item.product?.id) === productId
            ? { ...item, quantity: available, maxQuantity: available }
            : item
        );
        itemsRef.current = clamped;
        setItems(clamped);
        return false;
      }

      const next = itemsRef.current.map((item) =>
        (item.id || item.productId || item.product?.id) === productId
          ? { ...item, quantity, maxQuantity: available }
          : item
      );
      itemsRef.current = next;
      setItems(next);
      return true;
    },
    [products, removeFromCart, showToast]
  );

  const clearCart = useCallback(() => {
    itemsRef.current = [];
    setItems([]);
  }, []);

  const isInCart = useCallback(
    (productId: string) =>
      syncedItems.some(
        (item) => (item.id || item.productId || item.product?.id) === productId
      ),
    [syncedItems]
  );

  const getCartItem = useCallback(
    (productId: string) =>
      syncedItems.find(
        (item) => (item.id || item.productId || item.product?.id) === productId
      ),
    [syncedItems]
  );

  const value: CartContextValue = {
    items: syncedItems,
    itemCount,
    subtotal,
    shipping,
    tax,
    total,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    isInCart,
    getCartItem,
    getAvailableStock,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

/**
 * Custom hook to access the CartContext.
 * Throws if used outside of a CartProvider.
 */
export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
