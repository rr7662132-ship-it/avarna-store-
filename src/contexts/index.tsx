import React from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { ProductProvider, useProducts } from './ProductContext';
import { ShippingProvider, useShipping } from './ShippingContext';
import { CartProvider, useCart } from './CartContext';
import { WishlistProvider, useWishlist } from './WishlistContext';
import { OrderProvider, useOrders } from './OrderContext';
import { ProductModalProvider, useProductModal } from './ProductModalContext';

import { ToastProvider, useToast } from '../components/common/Toast';

/* ------------------------------------------------------------------ */
/*  AppProviders – wraps the entire app with all context providers      */
/*  Order: Toast > Auth > Product > Shipping > Cart > Wishlist > Order */
/* ------------------------------------------------------------------ */

export const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <ToastProvider>
      <AuthProvider>
        <ProductProvider>
          <ShippingProvider>
            <CartProvider>
              <WishlistProvider>
                <OrderProvider>
                  <ProductModalProvider>
                    {children}
                  </ProductModalProvider>
                </OrderProvider>
              </WishlistProvider>
            </CartProvider>
          </ShippingProvider>
        </ProductProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

/* ------------------------------------------------------------------ */
/*  Re-export all context hooks for convenient single-file imports     */
/* ------------------------------------------------------------------ */

export { useAuth } from './AuthContext';
export { useCart } from './CartContext';
export { useWishlist } from './WishlistContext';
export { useProducts } from './ProductContext';
export { useShipping } from './ShippingContext';
export { useOrders } from './OrderContext';
export { useProductModal } from './ProductModalContext';
export { useToast } from '../components/common/Toast';

export { AuthProvider } from './AuthContext';
export { CartProvider } from './CartContext';
export { WishlistProvider } from './WishlistContext';
export { ProductProvider } from './ProductContext';
export { ShippingProvider } from './ShippingContext';
export { OrderProvider } from './OrderContext';
export { ProductModalProvider } from './ProductModalContext';
