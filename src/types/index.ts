export interface Product {
  id: string;
  name: string;
  scientificName?: string;
  price: number;
  originalPrice?: number;
  salePrice?: number;
  description: string;
  shortDescription?: string;
  longDescription?: string;
  category: CategoryId;
  image: string;
  images?: string[];
  inStock: boolean;
  stockCount: number;
  sunlight: 'Low Light' | 'Indirect Light' | 'Bright Indirect' | 'Direct Sunlight' | 'Partial Shade';
  watering: string;
  difficulty: 'Easy' | 'Moderate' | 'Expert';
  size?: string;
  petFriendly?: boolean;
  airPurifying?: boolean;
  tags?: string[];
  rating: number;
  reviewCount: number;
  featured?: boolean;
  bestSeller?: boolean;
  newArrival?: boolean;
  createdAt: string;
}

export type CategoryId =
  | 'indoor'
  | 'outdoor'
  | 'flowering'
  | 'succulents'
  | 'air-purifying'
  | 'low-maintenance'
  | 'pots-accessories'
  | (string & {});

export interface Category {
  id: CategoryId;
  name: string;
  description: string;
  image: string;
  productCount?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  // Convenience properties matching product for legacy component access
  id?: string;
  productId?: string;
  name?: string;
  price?: number;
  image?: string;
  maxQuantity?: number;
}

export interface WishlistItem {
  productId: string;
  addedAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  avatar?: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface Address {
  id: string;
  userId: string;
  name: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface OrderTimelineStep {
  status: string;
  label: string;
  timestamp: string;
  completed: boolean;
}

export type ReturnRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'refund-initiated'
  | 'refunded';

export type RefundStatus = 'none' | 'initiated' | 'completed';

export interface ReturnRequest {
  id: string;
  orderId: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  requestType: 'return-refund' | 'refund-only';
  reason: string;
  comments?: string;
  refundAmount: number;
  items: OrderItem[];
  status: ReturnRequestStatus;
  adminNote?: string;
  rejectionReason?: string;
  refundStatus?: RefundStatus;
  refundReference?: string;
  refundInitiatedAt?: string;
  refundConfirmedAt?: string;
  restocked?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DeliveryMethod = 'standard' | 'express';

export interface ShippingConfig {
  standardFee: number;
  freeShippingThreshold: number;
  freeShippingEnabled: boolean;
  estimatedDeliveryDays: string;
  expressAvailable: boolean;
  expressFee: number;
  expressDeliveryDays: string;
  serviceableLocations: string[];
  supportedPincodes: string[];
  expressPincodes?: string[];
  pincodeLocations?: Record<string, string>;
  policySummary: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  userId: string;
  customerEmail?: string;
  items: OrderItem[];
  address: Address;
  shippingAddress?: Address;
  subtotal: number;
  shipping: number;
  shippingCost?: number;
  shippingMethod?: DeliveryMethod;
  discount?: number;
  tax: number;
  total: number;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refund_initiated' | 'refunded' | 'paid';
  estimatedDelivery?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  cancelledBy?: 'customer' | 'admin';
  stockRestored?: boolean;
  refundStatus?: RefundStatus;
  refundReference?: string;
  refundInitiatedAt?: string;
  refundConfirmedAt?: string;
  timeline?: OrderTimelineStep[];
  returnRequest?: ReturnRequest;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'out-for-delivery'
  | 'delivered'
  | 'cancelled'
  | 'return-requested'
  | 'return-approved'
  | 'return-rejected'
  | 'returned';

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
  category?: string;
  id?: string;
  name?: string;
  image?: string;
}

export interface Testimonial {
  id: string;
  name: string;
  avatar?: string;
  rating: number;
  review: string;
  text?: string;
  location?: string;
  product?: string;
  isDemo: boolean;
}

export interface PlantCareTip {
  id: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
}
