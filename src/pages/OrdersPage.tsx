import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ChevronDown,
  ChevronUp,
  MapPin,
  CreditCard,
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
  ShoppingBag,
  LogIn,
  RotateCcw,
  XCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useOrders } from '../contexts/OrderContext';
import { useProducts } from '../contexts/ProductContext';
import { useToast } from '../components/common/Toast';
import { Order, ReturnRequestStatus } from '../types';
import { formatPrice, formatDate, getStatusColor, getStatusLabel } from '../utils/format';
import { getDeliveryMethodLabel } from '../utils/shipping';
import {
  canCancelOrder,
  evaluateReturnEligibility,
  isOrderOwnedByUser,
  shouldInitiateCancellationRefund,
} from '../utils/returns';
import Layout from '../components/layout/Layout';
import EmptyState from '../components/common/EmptyState';

const CANCELLATION_REASONS = [
  'Changed my mind',
  'Ordered wrong plant / item',
  'Need to change delivery address or PIN code',
  'Delivery timeline is too long',
  'Other',
];

function getReturnStatusLabel(status: ReturnRequestStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending Review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'refund-initiated':
      return 'Refund Initiated';
    case 'refunded':
      return 'Refund Completed';
  }
}

const OrdersPage: React.FC = () => {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { orders, cancelOrder } = useOrders();
  const { products } = useProducts();
  const { showToast } = useToast();
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>(CANCELLATION_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState<string>('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const visibleOrders = isAdmin
    ? orders
    : orders.filter((o) => isOrderOwnedByUser(o, user));

  const sortedOrders = [...visibleOrders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const toggleOrder = (orderId: string) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const getPaymentMethodLabel = (method: string): string => {
    switch (method) {
      case 'cod':
        return 'Cash on Delivery';
      case 'upi':
        return 'UPI';
      case 'card':
        return 'Credit/Debit Card';
      default:
        return method;
    }
  };

  const getTimelineIcon = (status: string, completed: boolean) => {
    const iconClass = completed ? 'text-green-600' : 'text-gray-300';
    switch (status) {
      case 'confirmed':
        return <CheckCircle2 className={`w-5 h-5 ${iconClass}`} />;
      case 'processing':
        return <Package className={`w-5 h-5 ${iconClass}`} />;
      case 'shipped':
        return <Truck className={`w-5 h-5 ${iconClass}`} />;
      case 'delivered':
        return <PackageCheck className={`w-5 h-5 ${iconClass}`} />;
      default:
        return <Clock className={`w-5 h-5 ${iconClass}`} />;
    }
  };

  const handleOpenCancelModal = (e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    setCancelTargetOrder(order);
    setSelectedCancelReason(CANCELLATION_REASONS[0]);
    setCustomCancelReason('');
    setCancelError('');
  };

  const handleConfirmCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetOrder) return;
    const reasonText =
      selectedCancelReason === 'Other' ? customCancelReason.trim() : selectedCancelReason;
    if (!reasonText) {
      setCancelError('Please specify your cancellation reason.');
      return;
    }

    setCancelling(true);
    setCancelError('');
    try {
      const updated = await cancelOrder(cancelTargetOrder.id, reasonText, 'customer');
      showToast(
        updated.refundStatus === 'initiated'
          ? 'Order cancelled! Stock restored and refund initiated.'
          : 'Order cancelled and inventory restored.',
        'success'
      );
      setCancelTargetOrder(null);
    } catch (err: any) {
      setCancelError(err?.message || 'Unable to cancel this order.');
    } finally {
      setCancelling(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <EmptyState
            icon={LogIn}
            title="Login to view your orders"
            description="Please sign in to your account to view your order history and track your deliveries."
            actionLabel="Login"
            onAction={() => window.location.assign('/login?redirect=/orders')}
          />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">My Orders</h1>
          <p className="mt-1 text-gray-500">
            {sortedOrders.length} {sortedOrders.length === 1 ? 'order' : 'orders'} placed
          </p>
        </div>

        {sortedOrders.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            description="You haven't placed any orders yet. Start shopping to see your orders here!"
            actionLabel="Browse Plants"
            onAction={() => window.location.assign('/shop')}
          />
        ) : (
          <div className="space-y-4">
            {sortedOrders.map((order) => {
              const isExpanded = expandedOrderId === order.id;
              const statusColor = getStatusColor(order.status);
              const cancellable = canCancelOrder(order);
              const returnEligibility = evaluateReturnEligibility(order, products);

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-all duration-200 hover:shadow-md"
                >
                  {/* Order Header - Clickable */}
                  <div className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleOrder(order.id)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-sm font-mono font-semibold text-gray-900">
                            #{order.id.slice(-8).toUpperCase()}
                          </span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusColor}`}
                          >
                            {getStatusLabel(order.status)}
                          </span>
                          {order.refundStatus === 'initiated' && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              Refund Initiated
                            </span>
                          )}
                          {(order.refundStatus === 'completed' || order.paymentStatus === 'refunded') && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                              Refund Completed
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
                          <span>{formatDate(order.createdAt)}</span>
                          <span>•</span>
                          <span>
                            {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-gray-900">
                            {formatPrice(order.total)}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Quick Action Buttons + Expand Chevron */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {cancellable && (
                        <button
                          type="button"
                          onClick={(e) => handleOpenCancelModal(e, order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel Order
                        </button>
                      )}

                      {order.returnRequest && (
                        <Link
                          to={`/returns?track=${order.returnRequest.id}#return-${order.returnRequest.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-forest-800 bg-forest-50 hover:bg-forest-100 border border-forest-200 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Track Return
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleOrder(order.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                        aria-label={isExpanded ? 'Collapse order details' : 'Expand order details'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="border-t border-gray-100 px-5 sm:px-6 py-5 space-y-6 animate-in slide-in-from-top-2">
                      {/* Order Items */}
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          <Package className="w-4 h-4 text-green-600" />
                          Ordered Items
                        </h4>
                        <div className="space-y-3">
                          {order.items.map((item, idx) => (
                            <div key={item.productId || idx} className="flex items-center gap-3">
                              <img
                                src={item.productImage}
                                alt={item.productName}
                                className="w-14 h-14 rounded-lg object-cover bg-gray-100 flex-shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <Link
                                  to={`/product/${item.productId}`}
                                  className="text-sm font-medium text-gray-900 hover:text-green-700 transition-colors"
                                >
                                  {item.productName}
                                </Link>
                                <p className="text-xs text-gray-500 mt-0.5">
                                  Qty: {item.quantity} × {formatPrice(item.price)}
                                </p>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 flex-shrink-0">
                                {formatPrice(item.price * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Delivery Address */}
                      {order.address && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-green-600" />
                            Delivery Address
                          </h4>
                          <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                            <p className="font-medium text-gray-900">{order.address.name}</p>
                            <p>
                              {order.address.addressLine1}
                              {order.address.addressLine2 && `, ${order.address.addressLine2}`}
                            </p>
                            <p>
                              {order.address.city}, {order.address.state} -{' '}
                              {order.address.pincode}
                            </p>
                            <p className="mt-1 text-gray-500">Phone: {order.address.phone}</p>
                          </div>
                        </div>
                      )}

                      {/* Payment & Delivery Method */}
                      <div>
                        <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-green-600" />
                          Payment &amp; Delivery
                        </h4>
                        <p className="text-sm text-gray-600">
                          {getPaymentMethodLabel(order.paymentMethod)}
                        </p>
                        <p className="text-xs text-gray-600 mt-1 flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-green-600" />
                          <span>{getDeliveryMethodLabel(order.shippingMethod)}</span>
                          {order.estimatedDelivery && (
                            <span className="text-gray-400">• Est. {order.estimatedDelivery}</span>
                          )}
                        </p>
                      </div>

                      {/* Order Timeline */}
                      {order.timeline && order.timeline.length > 0 && (
                        <div>
                          <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-green-600" />
                            Order Status
                          </h4>
                          <div className="relative">
                            {order.timeline.map((step, index) => (
                              <div key={step.status} className="flex items-start gap-3 pb-4 last:pb-0">
                                {/* Connector Line */}
                                <div className="relative flex flex-col items-center">
                                  <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                                      step.completed
                                        ? 'bg-green-100'
                                        : 'bg-gray-100'
                                    }`}
                                  >
                                    {getTimelineIcon(step.status, step.completed)}
                                  </div>
                                  {index < order.timeline!.length - 1 && (
                                    <div
                                      className={`w-0.5 h-6 mt-1 ${
                                        step.completed ? 'bg-green-300' : 'bg-gray-200'
                                      }`}
                                    />
                                  )}
                                </div>
                                <div className="pt-1">
                                  <p
                                    className={`text-sm font-medium ${
                                      step.completed ? 'text-gray-900' : 'text-gray-400'
                                    }`}
                                  >
                                    {step.label}
                                  </p>
                                  {step.timestamp && step.completed && (
                                    <p className="text-xs text-gray-500 mt-0.5">
                                      {formatDate(step.timestamp)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Cancellation Details Banner */}
                      {order.status === 'cancelled' && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs space-y-1">
                          <p className="font-semibold text-rose-900">
                            Order Cancelled
                            {order.cancelledAt ? ` on ${formatDate(order.cancelledAt)}` : ''}
                          </p>
                          {order.cancellationReason && (
                            <p className="text-rose-800">
                              <strong>Reason:</strong> {order.cancellationReason}
                            </p>
                          )}
                          {order.refundStatus === 'initiated' && (
                            <p className="text-amber-800 font-medium">
                              Refund of {formatPrice(order.total)} has been initiated and is awaiting payout confirmation.
                            </p>
                          )}
                          {(order.refundStatus === 'completed' || order.paymentStatus === 'refunded') && (
                            <p className="text-emerald-800 font-medium">
                              Refund of {formatPrice(order.total)} completed
                              {order.refundReference ? ` (Ref: ${order.refundReference})` : ''}.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Return Request Status or Action */}
                      {order.returnRequest ? (
                        <div
                          className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                            order.returnRequest.status === 'rejected'
                              ? 'bg-rose-50 border-rose-200'
                              : order.returnRequest.status === 'refunded'
                              ? 'bg-emerald-50 border-emerald-200'
                              : 'bg-amber-50 border-amber-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-gray-900">
                              Return &amp; Refund Status:{' '}
                              <span className="uppercase">
                                {getReturnStatusLabel(order.returnRequest.status)}
                              </span>
                            </span>
                            <Link
                              to={`/returns?track=${order.returnRequest.id}#return-${order.returnRequest.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-forest-800 font-semibold hover:bg-gray-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Track Return →
                            </Link>
                          </div>
                          <p className="text-gray-700">Reason: {order.returnRequest.reason}</p>
                          {order.returnRequest.status === 'rejected' &&
                            (order.returnRequest.rejectionReason || order.returnRequest.adminNote) && (
                              <p className="text-rose-800 font-semibold bg-white/80 rounded-lg p-2 border border-rose-200">
                                Rejection Reason:{' '}
                                {order.returnRequest.rejectionReason || order.returnRequest.adminNote}
                              </p>
                            )}
                          {order.returnRequest.status !== 'rejected' && order.returnRequest.adminNote && (
                            <p className="text-forest-900 font-medium">
                              Admin Note: {order.returnRequest.adminNote}
                            </p>
                          )}
                          {order.returnRequest.status === 'refunded' && (
                            <p className="text-emerald-800 font-semibold">
                              Refund Completed ({formatPrice(order.returnRequest.refundAmount)})
                              {order.returnRequest.refundReference
                                ? ` • Ref: ${order.returnRequest.refundReference}`
                                : ''}
                              {order.returnRequest.refundConfirmedAt
                                ? ` • ${formatDate(order.returnRequest.refundConfirmedAt)}`
                                : ''}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {cancellable && (
                              <button
                                type="button"
                                onClick={(e) => handleOpenCancelModal(e, order)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Cancel Order
                              </button>
                            )}

                            {returnEligibility.eligible ? (
                              <Link
                                to={`/returns?orderId=${order.id}`}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-lg transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Request Return / Refund
                              </Link>
                            ) : (
                              order.status === 'delivered' &&
                              returnEligibility.reason && (
                                <p className="text-xs text-rose-700 font-medium">
                                  {returnEligibility.reason}
                                </p>
                              )
                            )}
                          </div>
                          {returnEligibility.eligible && (
                            <p className="text-[11px] text-gray-500">
                              {returnEligibility.livePlantsWithinWindow && returnEligibility.livePlantDeadline
                                ? `Live plant return deadline: ${new Date(
                                    returnEligibility.livePlantDeadline
                                  ).toLocaleString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}`
                                : ''}
                              {returnEligibility.livePlantsWithinWindow &&
                              returnEligibility.accessoriesWithinWindow &&
                              returnEligibility.hasLivePlants &&
                              returnEligibility.hasAccessories
                                ? ' • '
                                : ''}
                              {returnEligibility.accessoriesWithinWindow &&
                              returnEligibility.hasAccessories &&
                              returnEligibility.accessoryDeadline
                                ? `Accessory return deadline: ${new Date(
                                    returnEligibility.accessoryDeadline
                                  ).toLocaleString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}`
                                : ''}
                            </p>
                          )}
                        </div>
                      )}

                      {/* View Details Link */}
                      <div className="pt-2 border-t border-gray-100">
                        <Link
                          to={`/orders/${order.id}`}
                          className="text-sm font-medium text-green-700 hover:text-green-800 transition-colors"
                        >
                          View Full Details →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancellation Confirmation Modal */}
      {cancelTargetOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 relative">
            <button
              type="button"
              onClick={() => setCancelTargetOrder(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
              aria-label="Close cancellation modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Cancel Order</h3>
                <p className="text-xs text-gray-500">
                  Order #{cancelTargetOrder.id.slice(-8).toUpperCase()} •{' '}
                  {formatPrice(cancelTargetOrder.total)}
                </p>
              </div>
            </div>

            {shouldInitiateCancellationRefund(cancelTargetOrder) ? (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                Prepaid order: A refund of <strong>{formatPrice(cancelTargetOrder.total)}</strong> will be initiated upon cancellation and completed once confirmed.
              </div>
            ) : (
              <div className="mb-4 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700">
                Unpaid Cash on Delivery order: Cancelling frees your items back to stock with no charge.
              </div>
            )}

            <form onSubmit={handleConfirmCancelOrder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-2">
                  Reason for Cancellation <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-2">
                  {CANCELLATION_REASONS.map((r) => (
                    <label
                      key={r}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                        selectedCancelReason === r
                          ? 'border-rose-400 bg-rose-50/50 text-gray-900 font-medium'
                          : 'border-gray-200 hover:border-gray-300 text-gray-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="cancelReason"
                        value={r}
                        checked={selectedCancelReason === r}
                        onChange={() => {
                          setSelectedCancelReason(r);
                          if (cancelError) setCancelError('');
                        }}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span>{r}</span>
                    </label>
                  ))}
                </div>

                {selectedCancelReason === 'Other' && (
                  <textarea
                    rows={2}
                    value={customCancelReason}
                    onChange={(e) => {
                      setCustomCancelReason(e.target.value);
                      if (cancelError) setCancelError('');
                    }}
                    placeholder="Please describe why you are cancelling..."
                    className="mt-2.5 w-full px-3 py-2 border border-gray-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                  />
                )}
              </div>

              {cancelError && (
                <p className="text-xs text-rose-600 font-medium">{cancelError}</p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTargetOrder(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default OrdersPage;
