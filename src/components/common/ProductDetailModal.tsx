import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Heart,
  ShoppingCart,
  Minus,
  Plus,
  Sun,
  Droplets,
  Leaf,
  PawPrint,
  Wind,
  Ruler,
  Check,
  XCircle,
  Zap,
} from 'lucide-react';
import { useProductModal } from '../../contexts/ProductModalContext';
import { useProducts } from '../../contexts/ProductContext';
import { useCart } from '../../contexts/CartContext';
import { useWishlist } from '../../contexts/WishlistContext';
import { formatPrice } from '../../utils/format';
import StarRating from './StarRating';

const FALLBACK_PLANT_IMAGE =
  'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=800&auto=format&fit=crop&q=80';

const ProductDetailModal: React.FC = () => {
  const { selectedProduct, closeProduct } = useProductModal();
  const { categories, products } = useProducts();
  const { addToCart, getCartItem } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const navigate = useNavigate();

  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [addedToCart, setAddedToCart] = useState(false);

  // Resolve latest version from live products catalog if available
  const product = useMemo(() => {
    if (!selectedProduct) return null;
    return products.find((p) => p.id === selectedProduct.id) || selectedProduct;
  }, [selectedProduct, products]);

  // Reset modal internal state when product changes
  useEffect(() => {
    setQuantity(1);
    setSelectedImageIndex(0);
    setAddedToCart(false);
  }, [product?.id]);

  // Close on Escape key & lock background scroll without changing page scroll position
  useEffect(() => {
    if (!product) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeProduct();
      }
    };

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, closeProduct]);

  const images: string[] = useMemo(() => {
    if (!product) return [];
    const list = [
      ...(product.image ? [product.image] : []),
      ...(product.images || []),
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [product]);

  if (!product) return null;

  const currentImage = images[selectedImageIndex] ?? product.image ?? FALLBACK_PLANT_IMAGE;
  const availableStock = product.inStock === false ? 0 : Math.max(0, product.stockCount ?? 0);
  const isOutOfStock = availableStock <= 0;
  const inCartQty = getCartItem(product.id)?.quantity || 0;
  const remainingAddable = Math.max(0, availableStock - inCartQty);
  const wishlisted = isInWishlist(product.id);
  const categoryName = categories.find((c) => c.id === product.category)?.name || product.category;

  const effectivePrice = product.salePrice ?? product.price;
  const comparePrice =
    product.originalPrice && product.originalPrice > effectivePrice
      ? product.originalPrice
      : product.salePrice && product.salePrice < product.price
      ? product.price
      : undefined;
  const discountPercent = comparePrice
    ? Math.round(((comparePrice - effectivePrice) / comparePrice) * 100)
    : 0;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    const ok = addToCart(product, quantity);
    if (ok) {
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 1800);
    }
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    if (inCartQty === 0) {
      const ok = addToCart(product, quantity);
      if (!ok) return;
    }
    closeProduct();
    navigate('/checkout');
  };

  const handleToggleWishlist = () => {
    if (wishlisted) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={closeProduct}
      role="dialog"
      aria-modal="true"
      aria-labelledby="plant-modal-title"
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Prominent Close Button */}
        <button
          type="button"
          onClick={closeProduct}
          className="absolute right-3 top-3 sm:right-4 sm:top-4 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/95 text-gray-600 shadow-lg border border-gray-200 hover:bg-gray-100 hover:text-gray-900 transition-colors"
          aria-label="Close plant details"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto overscroll-contain flex-1 p-4 sm:p-6 lg:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {/* Image Column */}
            <div>
              <div className="relative overflow-hidden rounded-2xl bg-sage-50 aspect-[4/4] sm:aspect-square">
                <img
                  src={currentImage}
                  alt={product.name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.fallbackApplied) {
                      target.dataset.fallbackApplied = 'true';
                      target.src = FALLBACK_PLANT_IMAGE;
                    }
                  }}
                />
                {discountPercent > 0 && (
                  <span className="absolute top-3 left-3 rounded-full bg-rose-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                    -{discountPercent}%
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImageIndex(idx)}
                      className={`flex-shrink-0 h-16 w-16 rounded-lg overflow-hidden border-2 transition-colors ${
                        idx === selectedImageIndex
                          ? 'border-forest-600 ring-2 ring-forest-200'
                          : 'border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.name} ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details Column */}
            <div className="flex flex-col justify-between pr-0 md:pr-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2 pr-8">
                  <span className="inline-block rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-forest-700">
                    {categoryName}
                  </span>
                  {!isOutOfStock ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                        availableStock <= 5
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {availableStock <= 5
                        ? `Low Stock (${availableStock} left)`
                        : `In Stock (${availableStock} available)`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Out of Stock
                    </span>
                  )}
                </div>

                <h2
                  id="plant-modal-title"
                  className="font-display text-2xl sm:text-3xl font-bold text-gray-900 leading-tight"
                >
                  {product.name}
                </h2>

                {product.scientificName && (
                  <p className="mt-0.5 text-xs sm:text-sm italic text-gray-400">
                    {product.scientificName}
                  </p>
                )}

                {product.rating !== undefined && (
                  <div className="mt-2">
                    <StarRating
                      rating={product.rating}
                      size="sm"
                      showCount={!!product.reviewCount}
                      count={product.reviewCount}
                    />
                  </div>
                )}

                {/* Price */}
                <div className="mt-4 flex items-baseline gap-3">
                  <span className="text-2xl sm:text-3xl font-bold text-forest-800">
                    {formatPrice(effectivePrice)}
                  </span>
                  {comparePrice && (
                    <span className="text-base text-gray-400 line-through">
                      {formatPrice(comparePrice)}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="mt-3 text-sm text-gray-600 leading-relaxed">
                  {product.longDescription || product.description}
                </p>

                {/* Key Botanical Specs */}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                      <Sun className="h-3.5 w-3.5 text-amber-600" />
                      Sunlight
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-gray-800">{product.sunlight}</p>
                  </div>

                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      <Leaf className="h-3.5 w-3.5 text-emerald-600" />
                      Difficulty
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-gray-800">{product.difficulty}</p>
                  </div>

                  <div className="col-span-2 rounded-xl bg-sky-50/70 border border-sky-100 p-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-800">
                      <Droplets className="h-3.5 w-3.5 text-sky-600" />
                      Watering
                    </div>
                    <p className="mt-0.5 text-xs text-gray-700">{product.watering}</p>
                  </div>
                </div>

                {/* Extra Badges */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.size && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700">
                      <Ruler className="h-3 w-3 text-gray-500" />
                      {product.size}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                      product.petFriendly
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    <PawPrint className="h-3 w-3" />
                    {product.petFriendly ? 'Pet Friendly' : 'Keep away from pets'}
                  </span>
                  {product.airPurifying && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700">
                      <Wind className="h-3 w-3" />
                      Air Purifying
                    </span>
                  )}
                </div>
              </div>

              {/* Quantity & Actions */}
              <div className="mt-6 pt-4 border-t border-gray-100 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-xl border border-gray-300 bg-white">
                    <button
                      type="button"
                      disabled={isOutOfStock || quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 text-gray-600 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold text-gray-900">
                      {isOutOfStock ? 0 : quantity}
                    </span>
                    <button
                      type="button"
                      disabled={isOutOfStock || quantity >= Math.max(1, remainingAddable || availableStock)}
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(Math.max(1, remainingAddable || availableStock), q + 1)
                        )
                      }
                      className="p-2.5 text-gray-600 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isOutOfStock || remainingAddable <= 0}
                    className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-all shadow-sm ${
                      addedToCart
                        ? 'bg-emerald-600'
                        : !isOutOfStock && remainingAddable > 0
                        ? 'bg-forest-700 hover:bg-forest-800'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    {isOutOfStock ? (
                      <>
                        <XCircle className="h-4 w-4" />
                        Out of Stock
                      </>
                    ) : remainingAddable <= 0 ? (
                      'Max Stock in Cart'
                    ) : addedToCart ? (
                      <>
                        <Check className="h-4 w-4" />
                        Added to Cart
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="h-4 w-4" />
                        Add to Cart
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleWishlist}
                    className={`p-3 rounded-xl border transition-colors ${
                      wishlisted
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-gray-300 text-gray-600 hover:border-rose-200 hover:text-rose-500'
                    }`}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Heart className={`h-5 w-5 ${wishlisted ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock}
                  className={`w-full flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
                    isOutOfStock
                      ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                      : 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                  }`}
                >
                  <Zap className="h-4 w-4" />
                  {isOutOfStock ? 'Buy Now Unavailable (Out of Stock)' : 'Buy Now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailModal;
