import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../contexts/ProductContext';
import { useToast } from '../common/Toast';
import { formatPrice } from '../../utils/format';
import { Product } from '../../types';
import { isSupabaseConfigured } from '../../services/supabase';
import CloudSyncModal from './CloudSyncModal';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  X,
  AlertTriangle,
  Package,
  ChevronLeft,
  ChevronRight,
  Filter,
  Cloud,
  Check,
} from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const ProductManager: React.FC = () => {
  const { products, categories, deleteProduct, updateProduct } = useProducts();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low-stock' | 'out-of-stock'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteModal, setDeleteModal] = useState<Product | null>(null);
  const [cloudSyncModalOpen, setCloudSyncModalOpen] = useState(false);
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const isCloudActive = isSupabaseConfigured();

  const lowStockCount = useMemo(
    () => products.filter((p) => (p.stockCount ?? 0) > 0 && (p.stockCount ?? 0) <= 5).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => (p.stockCount ?? 0) <= 0 || !p.inStock).length,
    [products]
  );

  // Filter and search products
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory =
        categoryFilter === 'all' || product.category === categoryFilter;
      const qty = product.stockCount ?? 0;
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'out-of-stock' && (qty <= 0 || !product.inStock)) ||
        (stockFilter === 'low-stock' && qty <= 5);
      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, searchQuery, categoryFilter, stockFilter]);

  const handleSaveInlineStock = (product: Product) => {
    const rawDraft = stockDrafts[product.id];
    const nextQty = Math.max(
      0,
      Math.floor(rawDraft !== undefined ? rawDraft : product.stockCount ?? 0)
    );
    updateProduct(product.id, {
      stockCount: nextQty,
      inStock: nextQty > 0,
    });
    setStockDrafts((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    showToast(
      `Updated stock for "${product.name}" to ${nextQty} (${nextQty > 0 ? 'In Stock' : 'Out of Stock'}).`,
      'success'
    );
  };

  // Pagination
  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleDelete = () => {
    if (deleteModal) {
      deleteProduct(deleteModal.id);
      setDeleteModal(null);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Products</h1>
          <p className="text-sm text-gray-500 mt-1">{filteredProducts.length} products found</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCloudSyncModalOpen(true)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all border ${
              isCloudActive
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            <Cloud className={`w-4 h-4 ${isCloudActive ? 'text-emerald-600' : 'text-gray-400'}`} />
            <span>{isCloudActive ? '🟢 Cloud Sync Active' : '☁️ Cloud Sync & Multi-Device'}</span>
          </button>

          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-2 bg-green-800 text-white px-4 py-2.5 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Add New Product
          </Link>
        </div>
      </div>

      {/* Low Stock & Out-of-Stock Alert Banner */}
      {(lowStockCount > 0 || outOfStockCount > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-900">
              <p className="font-bold">Inventory Attention Needed</p>
              <p className="text-amber-800 mt-0.5">
                {outOfStockCount > 0 && (
                  <span className="font-semibold text-red-700">
                    {outOfStockCount} out-of-stock product{outOfStockCount === 1 ? '' : 's'}
                  </span>
                )}
                {outOfStockCount > 0 && lowStockCount > 0 && ' • '}
                {lowStockCount > 0 && (
                  <span>
                    {lowStockCount} low-stock product{lowStockCount === 1 ? '' : 's'} (≤ 5 units left)
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setStockFilter(stockFilter === 'low-stock' ? 'all' : 'low-stock');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                stockFilter === 'low-stock'
                  ? 'bg-amber-700 text-white border-amber-700'
                  : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
              }`}
            >
              {stockFilter === 'low-stock' ? 'Show All Products' : 'Filter Low / Out of Stock'}
            </button>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 pr-8 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm appearance-none bg-white min-w-[180px]"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
        <select
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value as 'all' | 'low-stock' | 'out-of-stock');
            setCurrentPage(1);
          }}
          className="px-3.5 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm bg-white"
        >
          <option value="all">All Stock Levels</option>
          <option value="low-stock">Low / Out of Stock (≤ 5)</option>
          <option value="out-of-stock">Out of Stock Only (0)</option>
        </select>
      </div>

      {/* Products Table (Desktop) */}
      {paginatedProducts.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
          <Package className="w-16 h-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No products found</h3>
          <p className="text-gray-500 mb-4">Try adjusting your search or filter criteria.</p>
          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-2 text-green-700 hover:text-green-800 font-medium"
          >
            <Plus className="w-4 h-4" /> Add a product
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 bg-gray-50 border-b border-gray-100">
                    <th className="px-6 py-3 font-medium">Product</th>
                    <th className="px-6 py-3 font-medium">Category</th>
                    <th className="px-6 py-3 font-medium">Price</th>
                    <th className="px-6 py-3 font-medium">Stock</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {paginatedProducts.map((product) => {
                    const category = categories.find((c) => c.id === product.category);
                    return (
                      <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                            />
                            <span className="font-medium text-gray-900 truncate max-w-[200px]">
                              {product.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {category?.name || product.category}
                        </td>
                        <td className="px-6 py-4 font-medium text-gray-900">
                          {formatPrice(product.price)}
                        </td>
                        <td className="px-6 py-4">
                          {(() => {
                            const savedQty = product.stockCount ?? 0;
                            const draftQty =
                              stockDrafts[product.id] !== undefined
                                ? stockDrafts[product.id]
                                : savedQty;
                            const isDirty = draftQty !== savedQty;
                            return (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={draftQty}
                                  onChange={(e) =>
                                    setStockDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: Math.max(0, parseInt(e.target.value, 10) || 0),
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveInlineStock(product);
                                    }
                                  }}
                                  className={`w-20 px-2.5 py-1 text-sm border rounded-lg outline-none focus:ring-2 focus:ring-green-500 ${
                                    draftQty <= 0
                                      ? 'border-red-300 text-red-700 bg-red-50'
                                      : draftQty <= 5
                                      ? 'border-amber-300 text-amber-800 bg-amber-50'
                                      : 'border-gray-300 text-gray-900 bg-white'
                                  }`}
                                  aria-label={`Stock quantity for ${product.name}`}
                                />
                                {isDirty && (
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineStock(product)}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-green-700 hover:bg-green-800 text-white rounded-lg text-xs font-semibold transition-colors"
                                    title="Save stock quantity"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Save
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-4">
                          {product.inStock && (product.stockCount ?? 0) > 0 ? (
                            (product.stockCount ?? 0) <= 5 ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                                Low Stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                In Stock
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              Out of Stock
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/admin/products/edit/${product.id}`}
                              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 text-xs font-medium bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              Edit
                            </Link>
                            <button
                              onClick={() => setDeleteModal(product)}
                              className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 text-xs font-medium bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {paginatedProducts.map((product) => {
              const category = categories.find((c) => c.id === product.category);
              return (
                <div
                  key={product.id}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 p-4"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 truncate">{product.name}</h3>
                      <p className="text-sm text-gray-500">{category?.name || product.category}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="font-semibold text-gray-900">
                          {formatPrice(product.price)}
                        </span>
                        <span className="text-sm text-gray-500">
                          Stock: {product.stockCount ?? 0}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <label className="text-xs text-gray-500">Stock:</label>
                        <input
                          type="number"
                          min={0}
                          value={
                            stockDrafts[product.id] !== undefined
                              ? stockDrafts[product.id]
                              : product.stockCount ?? 0
                          }
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [product.id]: Math.max(0, parseInt(e.target.value, 10) || 0),
                            }))
                          }
                          className="w-20 px-2 py-1 text-xs border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-green-500"
                        />
                        {stockDrafts[product.id] !== undefined &&
                          stockDrafts[product.id] !== (product.stockCount ?? 0) && (
                            <button
                              type="button"
                              onClick={() => handleSaveInlineStock(product)}
                              className="px-2.5 py-1 bg-green-700 text-white rounded-lg text-xs font-semibold"
                            >
                              Save
                            </button>
                          )}
                      </div>
                      <div className="mt-2">
                        {product.inStock && (product.stockCount ?? 0) > 0 ? (
                          (product.stockCount ?? 0) <= 5 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                              Low Stock
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              In Stock
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                            Out of Stock
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                    <Link
                      to={`/admin/products/edit/${product.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1 text-blue-600 hover:text-blue-800 text-sm font-medium bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-lg transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                      Edit
                    </Link>
                    <button
                      onClick={() => setDeleteModal(product)}
                      className="flex-1 inline-flex items-center justify-center gap-1 text-red-600 hover:text-red-800 text-sm font-medium bg-red-50 hover:bg-red-100 px-3 py-2 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-xl shadow-sm border border-gray-100 px-4 py-3">
              <p className="text-sm text-gray-500">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredProducts.length)} of{' '}
                {filteredProducts.length}
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                      page === currentPage
                        ? 'bg-green-800 text-white'
                        : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Delete Product</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-gray-900">"{deleteModal.name}"</span>? This will
              permanently remove the product from your store.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteModal(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Sync & Multi-Device Modal */}
      <CloudSyncModal
        isOpen={cloudSyncModalOpen}
        onClose={() => setCloudSyncModalOpen(false)}
      />
    </div>
  );
};

export default ProductManager;
