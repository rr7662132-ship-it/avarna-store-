import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Package,
  MapPin,
  CreditCard,
  Truck,
  CheckCircle2,
  PackageCheck,
  Clock,
  AlertCircle,
  RotateCcw,
  XCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useOrders } from '../contexts/OrderContext';
import { useProducts } from '../contexts/ProductContext';
import { useToast } from '../components/common/Toast';
import { formatPrice, formatDate, getStatusColor, getStatusLabel } from '../utils/format';
import { getDeliveryMethodLabel } from '../utils/shipping';
import {
  canCancelOrder,
  evaluateReturnEligibility,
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

const OrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { getAccessibleOrder, cancelOrder } = useOrders();
  const { products } = useProducts();
  const { showToast } = useToast();

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedCancelReason, setSelectedCancelReason] = useState(CANCELLATION_REASONS[0]);
  const [customCancelReason, setCustomCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const order = orderId ? getAccessibleOrder(orderId) : undefined;

  if (!order) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <EmptyState
            icon={AlertCircle}
            title="Order Not Found"
            description="We couldn't find the order you're looking for. It may have been removed or the link is incorrect."
            actionLabel="Back to Orders"
            onAction={() => window.location.assign('/orders')}
          />
        </div>
      </Layout>
    );
  }

  const statusColor = getStatusColor(order.status);
  const cancellable = canCancelOrder(order);
  const returnEligibility = evaluateReturnEligibility(order, products);

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    const reasonText =
      selectedCancelReason === 'Other' ? customCancelReason.trim() : selectedCancelReason;
    if (!reasonText) {
      setCancelError('Please specify a reason for cancelling.');
      return;
    }
    setCancelling(true);
    setCancelError('');
    try {
      const updated = await cancelOrder(order.id, reasonText, 'customer');
      showToast(
        updated.refundStatus === 'initiated'
          ? 'Order cancelled! Stock restored and refund initiated.'
          : 'Order cancelled and stock restored.',
        'success'
      );
      setCancelModalOpen(false);
    } catch (err: any) {
      setCancelError(err?.message || 'Unable to cancel this order.');
    } finally {
      setCancelling(false);
    }
  };

  const getTimelineIcon = (status: string, completed: boolean) => {
    const baseClass = 'w-6 h-6';
    const colorClass = completed ? 'text-white' : 'text-gray-400';
    switch (status) {
      case 'confirmed':
        return <CheckCircle2 className={`${baseClass} ${colorClass}`} />;
      case 'processing':
        return <Package className={`${baseClass} ${colorClass}`} />;
      case 'shipped':
        return <Truck className={`${baseClass} ${colorClass}`} />;
      case 'delivered':
        return <PackageCheck className={`${baseClass} ${colorClass}`} />;
      default:
        return <Clock className={`${baseClass} ${colorClass}`} />;
    }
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

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Link */}
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-green-700 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </Link>

        {/* Order Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Order #{order.id.slice(-8).toUpperCase()}
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Placed on {formatDate(order.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center px-4 py-1.5 rounded-full text-sm font-semibold ${statusColor}`}
              >
                {getStatusLabel(order.status)}
              </span>

              {cancellable && (
                <button
                  type="button"
                  onClick={() => {
                    setCancelError('');
                    setCancelModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Order
                </button>
              )}

              {order.returnRequest && (
                <Link
                  to={`/returns?track=${order.returnRequest.id}#return-${order.returnRequest.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-forest-800 bg-forest-50 hover:bg-forest-100 border border-forest-200 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Track Return
                </Link>
              )}
            </div>
          </div>

          {order.estimatedDelivery && order.status !== 'cancelled' && (
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600 bg-green-50 px-4 py-2.5 rounded-xl">
              <Truck className="w-4 h-4 text-green-600 flex-shrink-0" />
              <span>
                Estimated delivery:{' '}
                <span className="font-semibold text-gray-900">{order.estimatedDelivery}</span>
              </span>
            </div>
          )}

          {order.status === 'cancelled' && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm space-y-1">
              <p className="font-semibold text-rose-900">
                Order Cancelled
                {order.cancelledAt ? ` on ${formatDate(order.cancelledAt)}` : ''}
              </p>
              {order.cancellationReason && (
                <p className="text-xs text-rose-800">
                  <strong>Reason:</strong> {order.cancellationReason}
                </p>
              )}
              {order.refundStatus === 'initiated' && (
                <p className="text-xs font-medium text-amber-800">
                  Prepaid refund of {formatPrice(order.total)} has been initiated and is awaiting completion confirmation.
                </p>
              )}
              {(order.refundStatus === 'completed' || order.paymentStatus === 'refunded') && (
                <p className="text-xs font-medium text-emerald-800">
                  Refund of {formatPrice(order.total)} completed
                  {order.refundReference ? ` (Ref: ${order.refundReference})` : ''}.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Status Timeline */}
        {order.timeline && order.timeline.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-900 mb-6">Order Status</h2>

            {/* Horizontal Timeline for Desktop */}
            <div className="hidden sm:block">
              <div className="relative flex items-center justify-between">
                {/* Background Line */}
                <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-gray-200 rounded-full" />

                {/* Progress Line */}
                {(() => {
                  const completedCount = order.timeline.filter((s) => s.completed).length;
                  const totalSteps = order.timeline.length;
                  const progressWidth =
                    completedCount <= 1
                      ? 0
                      : ((completedCount - 1) / (totalSteps - 1)) * 100;
                  return (
                    <div
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-green-500 rounded-full transition-all duration-700"
                      style={{ width: `${progressWidth}%` }}
                    />
                  );
                })()}

                {order.timeline.map((step) => (
                  <div key={step.status} className="relative flex flex-col items-center z-10">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${
                        step.completed
                          ? 'bg-green-600 shadow-lg shadow-green-600/30'
                          : 'bg-gray-100 border-2 border-gray-200'
                      }`}
                    >
                      {getTimelineIcon(step.status, step.completed)}
                    </div>
                    <p
                      className={`mt-2 text-xs font-medium text-center ${
                        step.completed ? 'text-green-800' : 'text-gray-400'
                      }`}
                    >
                      {step.label}
                    </p>
                    {step.timestamp && step.completed && (
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {formatDate(step.timestamp)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Vertical Timeline for Mobile */}
            <div className="sm:hidden space-y-0">
              {order.timeline.map((step, index) => (
                <div key={step.status} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                        step.completed
                          ? 'bg-green-600 shadow-md shadow-green-600/20'
                          : 'bg-gray-100 border-2 border-gray-200'
                      }`}
                    >
                      {getTimelineIcon(step.status, step.completed)}
                    </div>
                    {index < order.timeline!.length - 1 && (
                      <div
                        className={`w-0.5 h-8 ${
                          step.completed ? 'bg-green-400' : 'bg-gray-200'
                        }`}
                      />
                    )}
                  </div>
                  <div className="pt-2 pb-4">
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Order Items */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Package className="w-5 h-5 text-green-600" />
              Items ({order.items.length})
            </h2>
            <div className="space-y-4">
              {order.items.map((item, idx) => (
                <div key={item.productId || idx} className="flex items-center gap-3">
                  <img
                    src={item.productImage}
                    alt={item.productName}
                    className="w-16 h-16 rounded-xl object-cover bg-gray-100 flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${item.productId}`}
                      className="text-sm font-semibold text-gray-900 hover:text-green-700 transition-colors line-clamp-1"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Qty: {item.quantity} × {formatPrice(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-gray-900 flex-shrink-0">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery & Payment */}
          <div className="space-y-6">
            {/* Delivery Address */}
            {order.address && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-green-600" />
                  Delivery Address
                </h2>
                <div className="text-sm text-gray-600 space-y-1">
                  <p className="font-semibold text-gray-900">{order.address.name}</p>
                  <p>
                    {order.address.addressLine1}
                    {order.address.addressLine2 && `, ${order.address.addressLine2}`}
                  </p>
                  <p>
                    {order.address.city}, {order.address.state} - {order.address.pincode}
                  </p>
                  <p className="text-gray-500">Phone: {order.address.phone}</p>
                </div>
              </div>
            )}

            {/* Payment & Delivery Method */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-3">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-green-600" />
                Payment &amp; Delivery
              </h2>
              <div className="text-sm text-gray-700 space-y-1.5">
                <p>
                  <span className="text-gray-500">Payment:</span>{' '}
                  <span className="font-medium">{getPaymentMethodLabel(order.paymentMethod)}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-green-600" />
                  <span className="text-gray-500">Delivery:</span>{' '}
                  <span className="font-medium">
                    {getDeliveryMethodLabel(order.shippingMethod)}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Price Breakdown */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mt-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Price Breakdown</h2>
          <div className="space-y-3 text-sm max-w-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-medium text-gray-900">{formatPrice(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping</span>
              {order.shipping === 0 ? (
                <span className="font-medium text-green-600">FREE</span>
              ) : (
                <span className="font-medium text-gray-900">{formatPrice(order.shipping)}</span>
              )}
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Tax (5%)</span>
              <span className="font-medium text-gray-900">{formatPrice(order.tax)}</span>
            </div>
            <div className="border-t border-gray-100 pt-3">
              <div className="flex justify-between">
                <span className="text-base font-bold text-gray-900">Total</span>
                <span className="text-lg font-bold text-green-800">
                  {formatPrice(order.total)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Return & Refund Status / Request */}
        {order.returnRequest ? (
          <div
            className={`mt-6 rounded-2xl border p-6 space-y-2.5 ${
              order.returnRequest.status === 'rejected'
                ? 'bg-rose-50 border-rose-200'
                : order.returnRequest.status === 'refunded'
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-gray-900">
                Return &amp; Refund Request (#{order.returnRequest.id.slice(-8).toUpperCase()})
              </h2>
              <span className="px-3 py-1 rounded-full bg-white text-gray-900 text-xs font-bold uppercase border border-gray-200">
                {order.returnRequest.status === 'refunded'
                  ? 'Refund Completed'
                  : order.returnRequest.status === 'refund-initiated'
                  ? 'Refund Initiated'
                  : order.returnRequest.status}
              </span>
            </div>
            <p className="text-sm text-gray-800">
              <strong>Reason:</strong> {order.returnRequest.reason}
            </p>
            {order.returnRequest.comments && (
              <p className="text-xs text-gray-700">{order.returnRequest.comments}</p>
            )}
            {order.returnRequest.status === 'rejected' &&
              (order.returnRequest.rejectionReason || order.returnRequest.adminNote) && (
                <p className="text-xs font-semibold text-rose-900 bg-white/90 rounded-lg p-3 border border-rose-200">
                  Rejection Reason:{' '}
                  {order.returnRequest.rejectionReason || order.returnRequest.adminNote}
                </p>
              )}
            {order.returnRequest.status !== 'rejected' && order.returnRequest.adminNote && (
              <p className="text-xs font-semibold text-forest-900 bg-white/80 rounded-lg p-2.5 border border-gray-200">
                Admin Response: {order.returnRequest.adminNote}
              </p>
            )}
            {order.returnRequest.status === 'refunded' && (
              <p className="text-xs font-semibold text-emerald-800">
                Refund Completed ({formatPrice(order.returnRequest.refundAmount)})
                {order.returnRequest.refundReference
                  ? ` • Ref: ${order.returnRequest.refundReference}`
                  : ''}
                {order.returnRequest.refundConfirmedAt
                  ? ` • Confirmed on ${formatDate(order.returnRequest.refundConfirmedAt)}`
                  : ''}
              </p>
            )}
            <Link
              to={`/returns?track=${order.returnRequest.id}#return-${order.returnRequest.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800 hover:underline pt-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Track Return Status →
            </Link>
          </div>
        ) : (
          order.status !== 'cancelled' && (
            <div className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Issue with your plants or order?
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  {returnEligibility.eligible
                    ? 'You can request a return or refund within 48 hours of delivery for live plants (7 days for accessories).'
                    : returnEligibility.reason}
                </p>
              </div>
              {returnEligibility.eligible && (
                <Link
                  to={`/returns?orderId=${order.id}`}
                  className="inline-flex items-center justify-center px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Request Return / Refund
                </Link>
              )}
            </div>
          )
        )}

        {/* Need Help */}
        <div className="mt-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-2xl border border-green-100 p-6 text-center">
          <p className="text-sm text-gray-600">
            Have questions about shipping or policies?{' '}
            <Link to="/faq" className="text-green-700 font-semibold hover:underline">
              Visit FAQ
            </Link>{' '}
            or{' '}
            <Link to="/shipping" className="text-green-700 font-semibold hover:underline">
              Shipping Info
            </Link>
          </p>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 relative">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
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
                  #{order.id.slice(-8).toUpperCase()} • {formatPrice(order.total)}
                </p>
              </div>
            </div>

            {shouldInitiateCancellationRefund(order) ? (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                Prepaid order: Full refund of <strong>{formatPrice(order.total)}</strong> will be initiated upon cancellation.
              </div>
            ) : (
              <div className="mb-4 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700">
                Cash on Delivery order: No payment charged; ordered stock will be restored immediately.
              </div>
            )}

            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <div className="space-y-2">
                {CANCELLATION_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs sm:text-sm cursor-pointer ${
                      selectedCancelReason === r
                        ? 'border-rose-400 bg-rose-50/50 text-gray-900 font-medium'
                        : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="detailCancelReason"
                      value={r}
                      checked={selectedCancelReason === r}
                      onChange={() => {
                        setSelectedCancelReason(r);
                        if (cancelError) setCancelError('');
                      }}
                      className="text-rose-600"
                    />
                    <span>{r}</span>
                  </label>
                ))}
                {selectedCancelReason === 'Other' && (
                  <textarea
                    rows={2}
                    value={customCancelReason}
                    onChange={(e) => setCustomCancelReason(e.target.value)}
                    placeholder="Enter reason for cancellation..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                  />
                )}
              </div>

              {cancelError && <p className="text-xs text-rose-600 font-medium">{cancelError}</p>}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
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

export default OrderDetailPage;
