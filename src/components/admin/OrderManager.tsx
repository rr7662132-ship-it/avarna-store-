import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useOrders } from '../../contexts/OrderContext';
import { useProducts } from '../../contexts/ProductContext';
import { Order, OrderStatus } from '../../types';
import { formatPrice, formatDate, getStatusColor, getStatusLabel } from '../../utils/format';
import { getDeliveryMethodLabel } from '../../utils/shipping';
import { isSupabaseConfigured } from '../../services/supabase';
import {
  Filter,
  Eye,
  X,
  ShoppingCart,
  MapPin,
  CreditCard,
  Package,
  ChevronDown,
  ChevronUp,
  Truck,
  Phone,
  Mail,
  RefreshCw,
} from 'lucide-react';

const orderStatuses: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out-for-delivery',
  'delivered',
  'cancelled',
  'return-requested',
  'return-approved',
  'return-rejected',
  'returned',
];

const paymentStatuses: Array<Order['paymentStatus']> = [
  'pending',
  'completed',
  'failed',
  'refund_initiated',
  'refunded',
];

const formatDateTime = (dateStr: string): string => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return formatDate(dateStr);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getPaymentMethodLabel = (method: string): string => {
  switch (method?.toLowerCase()) {
    case 'cod':
      return 'Cash on Delivery';
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Card';
    default:
      return method || 'COD';
  }
};

const OrderManager: React.FC = () => {
  const {
    orders,
    loading,
    refreshOrders,
    updateOrderStatus,
    updatePaymentStatus,
    confirmOrderRefund,
  } = useOrders();
  const { products } = useProducts();
  const [searchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const cloudActive = isSupabaseConfigured();

  // Refresh real orders from database when Admin opens Manage Orders
  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  // Auto-expand order if linked via ?view=ORD-...
  useEffect(() => {
    const viewId = searchParams.get('view');
    if (viewId) {
      setExpandedOrder(viewId);
    }
  }, [searchParams]);

  const filteredOrders = useMemo(() => {
    const sorted = [...orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (statusFilter === 'all') return sorted;
    return sorted.filter((order) => order.status === statusFilter);
  }, [orders, statusFilter]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refreshOrders();
    setRefreshing(false);
  };

  const toggleExpand = (orderId: string) => {
    setExpandedOrder(expandedOrder === orderId ? null : orderId);
  };

  const getProductById = (productId: string) => {
    return products.find((p) => p.id === productId);
  };

  const getCustomerContact = (order: Order) => {
    const addr = order.address || order.shippingAddress;
    return {
      name: addr?.name || 'Customer',
      phone: addr?.phone || 'N/A',
      email: order.customerEmail || addr?.email || '',
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Orders</h1>
          <p className="text-sm text-gray-500 mt-1">
            {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
            {cloudActive ? ' • Connected to Cloud Database' : ' • Local Storage Mode'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing || loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-sm font-medium transition-colors self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Orders'}</span>
        </button>
      </div>

      {/* Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-9 pr-8 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none text-sm appearance-none bg-white min-w-[200px]"
          >
            <option value="all">All Statuses</option>
            {orderStatuses.map((status) => (
              <option key={status} value={status}>
                {getStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        {/* Status summary badges */}
        <div className="flex flex-wrap gap-2">
          {orderStatuses.map((status) => {
            const count = orders.filter((o) => o.status === status).length;
            if (count === 0) return null;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status === statusFilter ? 'all' : status)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  status === statusFilter ? 'ring-2 ring-green-500 ring-offset-1' : ''
                } ${getStatusColor(status)}`}
              >
                {getStatusLabel(status)}
                <span className="bg-white/50 px-1.5 py-0.5 rounded-full text-[10px]">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders */}
      {loading && orders.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center text-gray-500">
          Loading orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
          <ShoppingCart className="w-16 h-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No orders found</h3>
          <p className="text-gray-500">
            {statusFilter === 'all'
              ? 'No customer orders have been placed yet.'
              : `No orders with status "${getStatusLabel(statusFilter as OrderStatus)}".`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Desktop Table */}
          <div className="hidden lg:block bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 bg-gray-50 border-b border-gray-100">
                    <th className="px-5 py-3 font-medium">Order ID & Date</th>
                    <th className="px-5 py-3 font-medium">Customer & Contact</th>
                    <th className="px-5 py-3 font-medium">Ordered Products</th>
                    <th className="px-5 py-3 font-medium text-right">Total</th>
                    <th className="px-5 py-3 font-medium">Payment</th>
                    <th className="px-5 py-3 font-medium">Order Status</th>
                    <th className="px-5 py-3 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.map((order) => {
                    const contact = getCustomerContact(order);
                    return (
                      <React.Fragment key={order.id}>
                        <tr className="hover:bg-gray-50/70 transition-colors align-top">
                          <td className="px-5 py-4">
                            <p className="font-mono text-xs font-semibold text-gray-800">
                              #{order.id.slice(-8).toUpperCase()}
                            </p>
                            <p className="text-xs text-gray-500 mt-1 whitespace-nowrap">
                              {formatDateTime(order.createdAt)}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-semibold text-gray-900">{contact.name}</p>
                            <p className="text-xs text-gray-600 flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-gray-400" />
                              {contact.phone}
                            </p>
                            {contact.email && (
                              <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                <Mail className="w-3 h-3 text-gray-400" />
                                {contact.email}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4 max-w-xs">
                            <div className="space-y-1">
                              {order.items.map((item, idx) => (
                                <div key={idx} className="text-xs text-gray-700 flex items-center gap-1.5">
                                  <span className="font-semibold text-forest-800 bg-forest-50 px-1.5 py-0.5 rounded">
                                    {item.quantity}×
                                  </span>
                                  <span className="truncate">
                                    {item.productName || item.name || 'Plant'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>

                          <td className="px-5 py-4 text-right font-bold text-gray-900 whitespace-nowrap">
                            {formatPrice(order.total)}
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-[11px] font-medium text-gray-500 mb-1">
                              {getPaymentMethodLabel(order.paymentMethod)}
                            </p>
                            <p className="text-[11px] font-medium text-green-700 mb-1">
                              {getDeliveryMethodLabel(order.shippingMethod)} •{' '}
                              {(order.shippingCost ?? order.shipping) === 0
                                ? 'FREE'
                                : formatPrice(order.shippingCost ?? order.shipping ?? 0)}
                            </p>
                            {(order.address?.pincode || order.shippingAddress?.pincode) && (
                              <p className="text-[11px] font-mono text-gray-500 mb-1.5">
                                PIN: {order.address?.pincode || order.shippingAddress?.pincode}
                              </p>
                            )}
                            <select
                              value={order.paymentStatus || 'pending'}
                              onChange={(e) =>
                                updatePaymentStatus(order.id, e.target.value as Order['paymentStatus'])
                              }
                              className={`text-xs font-medium rounded-lg px-2 py-1 border outline-none cursor-pointer ${
                                order.paymentStatus === 'completed' || order.paymentStatus === 'paid'
                                  ? 'bg-green-50 text-green-800 border-green-200'
                                  : order.paymentStatus === 'failed'
                                  ? 'bg-red-50 text-red-800 border-red-200'
                                  : 'bg-yellow-50 text-yellow-800 border-yellow-200'
                              }`}
                            >
                              {paymentStatuses.map((ps) => (
                                <option key={ps} value={ps}>
                                  {ps}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="px-5 py-4">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                updateOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                              className="text-xs border border-gray-300 rounded-lg px-2.5 py-1.5 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none bg-white font-medium"
                            >
                              {orderStatuses.map((status) => (
                                <option key={status} value={status}>
                                  {getStatusLabel(status)}
                                </option>
                              ))}
                            </select>
                            {order.returnRequest && (
                              <Link
                                to="/admin/returns"
                                className="mt-1.5 block text-[11px] font-semibold text-amber-700 hover:underline"
                              >
                                Return: {order.returnRequest.status} →
                              </Link>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => toggleExpand(order.id)}
                              className="inline-flex items-center gap-1 text-green-700 hover:text-green-800 text-xs font-medium bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {expandedOrder === order.id ? 'Hide' : 'View'}
                            </button>
                          </td>
                        </tr>

                        {/* Expanded Detail Row */}
                        {expandedOrder === order.id && (
                          <tr>
                            <td colSpan={7} className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                              <OrderDetail
                                order={order}
                                getProductById={getProductById}
                                onConfirmRefund={confirmOrderRefund}
                                onClose={() => setExpandedOrder(null)}
                              />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="lg:hidden space-y-3">
            {filteredOrders.map((order) => {
              const contact = getCustomerContact(order);
              return (
                <div
                  key={order.id}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-mono text-xs font-semibold text-gray-600">
                          #{order.id.slice(-8).toUpperCase()}
                        </p>
                        <p className="font-semibold text-gray-900 mt-0.5">{contact.name}</p>
                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" /> {contact.phone}
                        </p>
                        {contact.email && (
                          <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3" /> {contact.email}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                          order.status
                        )}`}
                      >
                        {getStatusLabel(order.status)}
                      </span>
                    </div>

                    {/* Ordered Products Summary */}
                    <div className="bg-gray-50 rounded-lg p-2.5 space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs text-gray-700">
                          <span>
                            <strong className="text-forest-800">{item.quantity}×</strong>{' '}
                            {item.productName || item.name || 'Plant'}
                          </span>
                          <span className="font-medium">{formatPrice(item.price * item.quantity)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <span className="text-xs text-gray-500 block">
                          {formatDateTime(order.createdAt)}
                        </span>
                        <span className="text-[11px] font-medium text-green-700">
                          {getDeliveryMethodLabel(order.shippingMethod)}
                          {order.estimatedDelivery ? ` • Est. ${order.estimatedDelivery}` : ''}
                        </span>
                      </div>
                      <span className="font-bold text-gray-900">{formatPrice(order.total)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          updateOrderStatus(order.id, e.target.value as OrderStatus)
                        }
                        className="text-xs border border-gray-300 rounded-lg px-2 py-2 focus:ring-2 focus:ring-green-500 outline-none bg-white"
                      >
                        {orderStatuses.map((status) => (
                          <option key={status} value={status}>
                            {getStatusLabel(status)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={order.paymentStatus || 'pending'}
                        onChange={(e) =>
                          updatePaymentStatus(order.id, e.target.value as Order['paymentStatus'])
                        }
                        className="text-xs border border-gray-300 rounded-lg px-2 py-2 focus:ring-2 focus:ring-green-500 outline-none bg-white"
                      >
                        {paymentStatuses.map((ps) => (
                          <option key={ps} value={ps}>
                            Payment: {ps}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(order.id)}
                      className="w-full flex items-center justify-center gap-1.5 text-green-700 bg-green-50 hover:bg-green-100 px-3 py-2 rounded-lg transition-colors text-xs font-medium"
                    >
                      {expandedOrder === order.id ? (
                        <>
                          <span>Hide Full Details</span>
                          <ChevronUp className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          <span>View Address & Breakdown</span>
                          <ChevronDown className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>

                  {/* Mobile expanded details */}
                  {expandedOrder === order.id && (
                    <div className="border-t border-gray-100 bg-gray-50 p-4">
                      <OrderDetail
                        order={order}
                        getProductById={getProductById}
                        onConfirmRefund={confirmOrderRefund}
                        onClose={() => setExpandedOrder(null)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// Order Detail Component
interface OrderDetailProps {
  order: Order;
  getProductById: (id: string) => any;
  onConfirmRefund: (orderId: string, refundReference?: string) => Promise<void>;
  onClose: () => void;
}

const OrderDetail: React.FC<OrderDetailProps> = ({
  order,
  getProductById,
  onConfirmRefund,
  onClose,
}) => {
  const addr = order.address || order.shippingAddress;
  const contactEmail = order.customerEmail || addr?.email;
  const shippingCharge = order.shippingCost ?? order.shipping ?? 0;
  const [refundRef, setRefundRef] = useState(order.refundReference || '');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const [refundError, setRefundError] = useState('');

  const handleConfirmRefundClick = async () => {
    if (!confirmChecked) {
      setRefundError('Please check the confirmation box after verifying actual payout completion.');
      return;
    }
    setConfirmingRefund(true);
    setRefundError('');
    try {
      await onConfirmRefund(order.id, refundRef);
      setConfirmChecked(false);
    } catch (err: any) {
      setRefundError(err?.message || 'Could not confirm refund.');
    } finally {
      setConfirmingRefund(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Package className="w-4 h-4" />
          Order Details (#{order.id})
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Items */}
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">Ordered Products</h4>
        <div className="space-y-2">
          {order.items.map((item, index) => {
            const product = getProductById(item.productId);
            return (
              <div
                key={index}
                className="flex items-center gap-3 bg-white p-3 rounded-lg border border-gray-100"
              >
                <img
                  src={
                    product?.image ||
                    item.productImage ||
                    item.image ||
                    'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=200&fit=crop'
                  }
                  alt={item.productName || item.name || 'Plant'}
                  className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {item.productName || item.name || 'Plant'}
                  </p>
                  <p className="text-xs text-gray-500">
                    Qty: {item.quantity} × {formatPrice(item.price)}
                  </p>
                </div>
                <p className="text-sm font-semibold text-gray-900">
                  {formatPrice(item.price * item.quantity)}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Customer & Shipping Address */}
        {addr && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
              <MapPin className="w-4 h-4" /> Customer & Delivery Address
            </h4>
            <div className="bg-white p-3 rounded-lg border border-gray-100 text-sm text-gray-600 space-y-1">
              <p className="font-semibold text-gray-900">{addr.name}</p>
              {addr.phone && <p>Phone: {addr.phone}</p>}
              {contactEmail && <p>Email: {contactEmail}</p>}
              <p className="pt-1 font-medium text-gray-800">Complete Delivery Address:</p>
              <p>{addr.addressLine1}</p>
              {addr.addressLine2 && <p>{addr.addressLine2}</p>}
              <p>
                {addr.city}, {addr.state}
              </p>
              <p className="font-mono font-semibold text-gray-900">
                PIN Code: {addr.pincode}
              </p>
              <div className="pt-1.5 mt-1.5 border-t border-gray-100 text-xs space-y-0.5">
                <p>
                  <span className="text-gray-500">Shipping Method:</span>{' '}
                  <strong className="text-gray-900">
                    {getDeliveryMethodLabel(order.shippingMethod)}
                  </strong>
                </p>
                <p>
                  <span className="text-gray-500">Shipping Charges:</span>{' '}
                  <strong className={shippingCharge === 0 ? 'text-green-700' : 'text-gray-900'}>
                    {shippingCharge === 0 ? 'FREE' : formatPrice(shippingCharge)}
                  </strong>
                </p>
                <p>
                  <span className="text-gray-500">Estimated Delivery Date:</span>{' '}
                  <strong className="text-green-700">
                    {order.estimatedDelivery || 'Standard dispatch window'}
                  </strong>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Price & Payment Breakdown */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
            <CreditCard className="w-4 h-4" /> Payment & Total Breakdown
          </h4>
          <div className="bg-white p-3 rounded-lg border border-gray-100 text-sm space-y-2">
            <div className="flex justify-between text-gray-600">
              <span>Payment Method</span>
              <span className="font-medium text-gray-900">
                {getPaymentMethodLabel(order.paymentMethod)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Payment Status</span>
              <span className="font-medium capitalize text-gray-900">
                {order.paymentStatus || 'pending'}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping Method</span>
              <span className="font-medium text-gray-900">
                {getDeliveryMethodLabel(order.shippingMethod)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Estimated Delivery Date</span>
              <span className="font-medium text-green-700 text-right">
                {order.estimatedDelivery || 'Not set'}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotal || order.total)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Tax (GST)</span>
              <span>{formatPrice(order.tax || 0)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping Charges</span>
              <span>
                {shippingCharge === 0 ? (
                  <span className="text-green-600 font-medium">Free</span>
                ) : (
                  formatPrice(shippingCharge)
                )}
              </span>
            </div>
            <div className="flex justify-between font-bold text-gray-900 pt-2 border-t border-gray-100">
              <span>Total Amount</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            {(order.refundStatus || order.refundReference || order.refundConfirmedAt) && (
              <div className="pt-2 border-t border-gray-100 text-xs space-y-1">
                <div className="flex justify-between text-gray-600">
                  <span>Refund Status</span>
                  <span
                    className={`font-semibold capitalize ${
                      order.refundStatus === 'completed' || order.paymentStatus === 'refunded'
                        ? 'text-emerald-700'
                        : order.refundStatus === 'initiated'
                        ? 'text-amber-700'
                        : 'text-gray-700'
                    }`}
                  >
                    {order.refundStatus || (order.paymentStatus === 'refunded' ? 'completed' : 'none')}
                  </span>
                </div>
                {order.refundReference && (
                  <div className="flex justify-between text-gray-600">
                    <span>Refund Reference</span>
                    <span className="font-mono font-medium text-gray-900">{order.refundReference}</span>
                  </div>
                )}
                {order.refundConfirmedAt && (
                  <div className="flex justify-between text-gray-600">
                    <span>Refund Confirmed</span>
                    <span className="text-emerald-700 font-medium">
                      {formatDateTime(order.refundConfirmedAt)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cancellation & Refund Confirmation Details */}
      {order.status === 'cancelled' && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-rose-900">
              Order Cancelled
              {order.cancelledBy ? ` (${order.cancelledBy})` : ''}
              {order.cancelledAt ? ` • ${formatDateTime(order.cancelledAt)}` : ''}
            </span>
            {order.stockRestored && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                Inventory Restored
              </span>
            )}
          </div>
          {order.cancellationReason && (
            <p className="text-rose-800">
              <strong>Cancellation Reason:</strong> {order.cancellationReason}
            </p>
          )}
          {order.refundStatus === 'initiated' && (
            <div className="bg-white rounded-lg p-3 border border-amber-200 space-y-2">
              <p className="font-semibold text-amber-900">
                Prepaid Cancellation Refund Initiated ({formatPrice(order.total)})
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={refundRef}
                  onChange={(e) => setRefundRef(e.target.value)}
                  placeholder="Optional UTR / Payout Reference ID..."
                  className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-green-600"
                />
                <button
                  type="button"
                  disabled={confirmingRefund}
                  onClick={handleConfirmRefundClick}
                  className="px-3 py-1.5 bg-green-700 hover:bg-green-800 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {confirmingRefund ? 'Confirming...' : 'Confirm Refund Completed'}
                </button>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-gray-700">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => {
                    setConfirmChecked(e.target.checked);
                    if (refundError) setRefundError('');
                  }}
                  className="rounded text-green-700"
                />
                <span>I confirm the actual refund payout has been completed.</span>
              </label>
              {refundError && <p className="text-rose-600 font-medium">{refundError}</p>}
            </div>
          )}
          {(order.refundStatus === 'completed' || order.paymentStatus === 'refunded') && (
            <p className="text-emerald-800 font-semibold">
              Refund Confirmed &amp; Completed
              {order.refundReference ? ` • Ref: ${order.refundReference}` : ''}
            </p>
          )}
        </div>
      )}

      {/* Order Timeline */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Truck className="w-4 h-4" />
        <span>
          Order placed on {formatDateTime(order.createdAt)}
          {order.updatedAt && ` • Last updated ${formatDateTime(order.updatedAt)}`}
        </span>
      </div>
    </div>
  );
};

export default OrderManager;
