import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { saveToStorage, loadFromStorage, getUserScopedKey, STORAGE_KEYS } from '../utils/storage';
import { useAuth } from './AuthContext';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface WishlistContextValue {
  items: string[];
  itemCount: number;
  addToWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
}

/* ------------------------------------------------------------------ */
/*  Context & Provider                                                 */
/* ------------------------------------------------------------------ */

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const wishlistKey = getUserScopedKey(STORAGE_KEYS.WISHLIST, user?.id);

  const [items, setItems] = useState<string[]>(() =>
    user?.id ? loadFromStorage<string[]>(getUserScopedKey(STORAGE_KEYS.WISHLIST, user.id), []) : []
  );

  // Switch wishlist cleanly whenever account changes or clears on logout
  useEffect(() => {
    if (!user?.id) {
      setItems([]);
      return;
    }
    setItems(loadFromStorage<string[]>(wishlistKey, []));
  }, [user?.id, wishlistKey]);

  // Persist to user-scoped localStorage key when signed in
  useEffect(() => {
    if (user?.id) {
      saveToStorage(wishlistKey, items);
    }
  }, [items, user?.id, wishlistKey]);

  /* ---- Actions ---- */

  const addToWishlist = useCallback((productId: string) => {
    setItems((prev) => {
      if (prev.includes(productId)) return prev;
      return [...prev, productId];
    });
  }, []);

  const removeFromWishlist = useCallback((productId: string) => {
    setItems((prev) => prev.filter((id) => id !== productId));
  }, []);

  const toggleWishlist = useCallback((productId: string) => {
    setItems((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      return [...prev, productId];
    });
  }, []);

  const isInWishlist = useCallback(
    (productId: string) => items.includes(productId),
    [items],
  );

  const value: WishlistContextValue = {
    items,
    itemCount: items.length,
    addToWishlist,
    removeFromWishlist,
    toggleWishlist,
    isInWishlist,
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

/**
 * Custom hook to access the WishlistContext.
 * Throws if used outside of a WishlistProvider.
 */
export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext);
  if (context === undefined) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
