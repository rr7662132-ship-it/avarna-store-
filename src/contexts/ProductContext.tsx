import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Product, Category } from '../types';
import { saveToStorage, loadFromStorage, STORAGE_KEYS } from '../utils/storage';
import { generateId } from '../utils/format';
import { products as defaultProducts } from '../data/products';
import { categories as defaultCategories } from '../data/categories';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getSupabaseProducts,
  upsertSupabaseProduct,
  deleteSupabaseProduct,
  adjustSupabaseProductsStock,
} from '../services/supabase';

function normalizeProductStock(product: Product): Product {
  const safeStock = Math.max(0, Math.floor(Number(product.stockCount ?? 0)));
  return {
    ...product,
    stockCount: safeStock,
    inStock: safeStock > 0 && product.inStock !== false,
  };
}

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface ProductContextValue {
  products: Product[];
  categories: Category[];
  loading: boolean;
  refreshProducts: () => Promise<void>;
  applyStockDeltas: (
    deltas: Array<{ productId: string; delta: number }>,
    skipCloudSync?: boolean
  ) => Promise<void>;
  addProduct: (product: Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  addCategory: (category: Omit<Category, 'productCount'>) => void;
  updateCategory: (id: string, updates: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  getProduct: (id: string) => Product | undefined;
  getProductsByCategory: (category: string) => Product[];
  searchProducts: (query: string) => Product[];
  getFeaturedProducts: () => Product[];
  getBestSellers: () => Product[];
  getNewArrivals: () => Product[];
}

/* ------------------------------------------------------------------ */
/*  Context & Provider                                                 */
/* ------------------------------------------------------------------ */

const ProductContext = createContext<ProductContextValue | undefined>(undefined);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const productsRef = useRef<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>(() => {
    return loadFromStorage<Category[]>('avarna_categories', defaultCategories);
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  // Persist categories whenever updated
  useEffect(() => {
    if (categories && categories.length > 0) {
      saveToStorage('avarna_categories', categories);
    }
  }, [categories]);

  const refreshProducts = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const cloudProducts = await getSupabaseProducts();
      if (cloudProducts && cloudProducts.length > 0) {
        const normalized = cloudProducts.map(normalizeProductStock);
        productsRef.current = normalized;
        setProducts(normalized);
        saveToStorage(STORAGE_KEYS.PRODUCTS, normalized);
        return;
      }
    }
    const stored = loadFromStorage<Product[] | null>(STORAGE_KEYS.PRODUCTS, null);
    if (stored && stored.length > 0) {
      const normalized = stored.map(normalizeProductStock);
      productsRef.current = normalized;
      setProducts(normalized);
    }
  }, []);

  // Initialize products from Supabase (if configured) or localStorage
  useEffect(() => {
    let isMounted = true;

    async function initProducts() {
      if (isSupabaseConfigured()) {
        const cloudProducts = await getSupabaseProducts();
        if (cloudProducts && cloudProducts.length > 0 && isMounted) {
          const normalized = cloudProducts.map(normalizeProductStock);
          productsRef.current = normalized;
          setProducts(normalized);
          saveToStorage(STORAGE_KEYS.PRODUCTS, normalized);
          setLoading(false);
          return;
        } else if (isMounted && defaultProducts.length > 0) {
          // Seed initial products to Supabase if table is empty
          for (const p of defaultProducts) {
            await upsertSupabaseProduct(normalizeProductStock(p));
          }
        }
      }

      // Fallback to local storage or defaults
      const stored = loadFromStorage<Product[] | null>(STORAGE_KEYS.PRODUCTS, null);
      if (stored && stored.length > 0) {
        const normalized = stored.map(normalizeProductStock);
        if (isMounted) {
          productsRef.current = normalized;
          setProducts(normalized);
        }
      } else {
        const normalized = defaultProducts.map(normalizeProductStock);
        if (isMounted) {
          productsRef.current = normalized;
          setProducts(normalized);
          saveToStorage(STORAGE_KEYS.PRODUCTS, normalized);
        }
      }
      if (isMounted) setLoading(false);
    }

    initProducts();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.PRODUCTS && e.newValue) {
        try {
          const parsed = (JSON.parse(e.newValue) as Product[]).map(normalizeProductStock);
          productsRef.current = parsed;
          setProducts(parsed);
        } catch {
          // ignore
        }
      }
      if (e.key === 'avarna_categories' && e.newValue) {
        try {
          setCategories(JSON.parse(e.newValue) as Category[]);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    // Setup Realtime subscription if Supabase is connected
    const client = getSupabaseClient();
    if (isSupabaseConfigured() && client) {
      const channel = client
        .channel('public:products')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'products' },
          async () => {
            const updated = await getSupabaseProducts();
            if (updated && isMounted) {
              const normalized = updated.map(normalizeProductStock);
              productsRef.current = normalized;
              setProducts(normalized);
              saveToStorage(STORAGE_KEYS.PRODUCTS, normalized);
            }
          }
        )
        .subscribe();

      return () => {
        isMounted = false;
        window.removeEventListener('storage', handleStorage);
        client.removeChannel(channel);
      };
    }

    return () => {
      isMounted = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Persist whenever products change (skip initial empty state)
  useEffect(() => {
    if (!loading && products.length > 0) {
      saveToStorage(STORAGE_KEYS.PRODUCTS, products);
    }
  }, [products, loading]);

  /* ---- Actions ---- */

  const applyStockDeltas = useCallback(
    async (deltas: Array<{ productId: string; delta: number }>, skipCloudSync = false) => {
      if (deltas.length === 0) return;

      const deltaMap = new Map<string, number>();
      for (const { productId, delta } of deltas) {
        if (!productId || !delta) continue;
        deltaMap.set(productId, (deltaMap.get(productId) || 0) + delta);
      }
      if (deltaMap.size === 0) return;

      const updated = productsRef.current.map((p) => {
        const delta = deltaMap.get(p.id);
        if (!delta) return p;
        const nextStock = Math.max(0, (p.stockCount ?? 0) + delta);
        return {
          ...p,
          stockCount: nextStock,
          inStock: nextStock > 0,
        };
      });

      productsRef.current = updated;
      setProducts(updated);
      saveToStorage(STORAGE_KEYS.PRODUCTS, updated);

      if (!skipCloudSync && isSupabaseConfigured()) {
        await adjustSupabaseProductsStock(
          Array.from(deltaMap.entries()).map(([productId, delta]) => ({ productId, delta }))
        );
      }
    },
    []
  );

  const addProduct = useCallback(
    (product: Omit<Product, 'id' | 'createdAt' | 'rating' | 'reviewCount'>) => {
      const newProduct = normalizeProductStock({
        ...product,
        id: generateId(),
        createdAt: new Date().toISOString(),
        rating: 0,
        reviewCount: 0,
      });
      const updated = [...productsRef.current, newProduct];
      productsRef.current = updated;
      setProducts(updated);
      saveToStorage(STORAGE_KEYS.PRODUCTS, updated);
      if (isSupabaseConfigured()) {
        upsertSupabaseProduct(newProduct);
      }
    },
    [],
  );

  const updateProduct = useCallback((id: string, updates: Partial<Product>) => {
    let savedMerged: Product | undefined;
    const updated = productsRef.current.map((p) => {
      if (p.id !== id) return p;
      const mergedRaw: Product = { ...p, ...updates };
      // Auto-toggle inStock when admin adjusts stockCount directly without overriding inStock
      if (updates.stockCount !== undefined && updates.inStock === undefined) {
        mergedRaw.inStock = Number(updates.stockCount) > 0;
      }
      const merged = normalizeProductStock(mergedRaw);
      savedMerged = merged;
      return merged;
    });
    productsRef.current = updated;
    setProducts(updated);
    saveToStorage(STORAGE_KEYS.PRODUCTS, updated);
    if (savedMerged && isSupabaseConfigured()) {
      upsertSupabaseProduct(savedMerged);
    }
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      saveToStorage(STORAGE_KEYS.PRODUCTS, updated);
      if (isSupabaseConfigured()) {
        deleteSupabaseProduct(id);
      }
      return updated;
    });
  }, []);

  const addCategory = useCallback((newCat: Omit<Category, 'productCount'>) => {
    const rawId = newCat.id && newCat.id.trim() ? newCat.id : newCat.name;
    const slug = rawId.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');

    const categoryItem: Category = {
      id: slug || generateId(),
      name: newCat.name.trim(),
      description: newCat.description.trim(),
      image: newCat.image.trim() || 'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=600&h=400&fit=crop',
    };

    setCategories((prev) => {
      const existsIndex = prev.findIndex((c) => c.id === categoryItem.id);
      const updated = existsIndex !== -1
        ? prev.map((c) => (c.id === categoryItem.id ? categoryItem : c))
        : [...prev, categoryItem];
      saveToStorage('avarna_categories', updated);
      return updated;
    });
  }, []);

  const updateCategory = useCallback((id: string, updates: Partial<Category>) => {
    setCategories((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, ...updates } : c));
      saveToStorage('avarna_categories', updated);
      return updated;
    });
  }, []);

  const deleteCategory = useCallback((id: string) => {
    setCategories((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      saveToStorage('avarna_categories', updated);
      return updated;
    });
  }, []);

  const getProduct = useCallback(
    (id: string) => products.find((p) => p.id === id),
    [products],
  );

  const getProductsByCategory = useCallback(
    (category: string) =>
      products.filter((p) => p.category.toLowerCase() === category.toLowerCase()),
    [products],
  );

  const searchProducts = useCallback(
    (query: string) => {
      const q = query.toLowerCase().trim();
      if (!q) return products;
      return products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.tags && p.tags.some((tag) => tag.toLowerCase().includes(q))),
      );
    },
    [products],
  );

  const getFeaturedProducts = useCallback(
    () => products.filter((p) => p.featured),
    [products],
  );

  const getBestSellers = useCallback(
    () => products.filter((p) => p.bestSeller),
    [products],
  );

  const getNewArrivals = useCallback(
    () =>
      [...products]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8),
    [products],
  );

  const value: ProductContextValue = {
    products,
    categories,
    loading,
    refreshProducts,
    applyStockDeltas,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    updateCategory,
    deleteCategory,
    getProduct,
    getProductsByCategory,
    searchProducts,
    getFeaturedProducts,
    getBestSellers,
    getNewArrivals,
  };

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
};

/**
 * Custom hook to access the ProductContext.
 * Throws if used outside of a ProductProvider.
 */
export function useProducts(): ProductContextValue {
  const context = useContext(ProductContext);
  if (context === undefined) {
    throw new Error('useProducts must be used within a ProductProvider');
  }
  return context;
}
