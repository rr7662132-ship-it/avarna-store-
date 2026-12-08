import React, { createContext, useContext, useState, useCallback } from 'react';
import { Product } from '../types';

interface ProductModalContextValue {
  selectedProduct: Product | null;
  openProduct: (product: Product) => void;
  closeProduct: () => void;
}

const ProductModalContext = createContext<ProductModalContextValue | undefined>(undefined);

export const ProductModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const openProduct = useCallback((product: Product) => {
    setSelectedProduct(product);
  }, []);

  const closeProduct = useCallback(() => {
    setSelectedProduct(null);
  }, []);

  return (
    <ProductModalContext.Provider value={{ selectedProduct, openProduct, closeProduct }}>
      {children}
    </ProductModalContext.Provider>
  );
};

export function useProductModal(): ProductModalContextValue {
  const ctx = useContext(ProductModalContext);
  if (!ctx) {
    throw new Error('useProductModal must be used within a ProductModalProvider');
  }
  return ctx;
}
