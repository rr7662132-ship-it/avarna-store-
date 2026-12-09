import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  RotateCcw,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Banknote,
  Package,
  AlertCircle,
  RefreshCw,
  LogIn,
  ShoppingBag,
} from 'lucide-react';
import Layout from '../components/layout/Layout';
import EmptyState from '../components/common/EmptyState';
import { useAuth } from '../contexts/AuthContext';
import { useOrders } from '../contexts/OrderContext';
import { Order, ReturnRequestStatus } from '../types';
import { formatPrice, formatDate } from '../utils/format';

const RETURN_REASONS = [
  'Plant arrived damaged in transit',
  'Wrong plant or item delivered',
  'Plant arrived unhealthy / root rot',
  'Missing item from order',
  'Pot or accessory arrived cracked / defective',
  'Other',
];

function getReturnBadge(status: ReturnRequestStatus): { label: string; className: string } {
  switch (status) {
    case 'pending':
      return { label: 'Pending Review', className: 'bg-amber-100 text-amber-800 border-amber-200' };
    case 'approved':
      return { label: 'Approved for Return', className: 'bg-teal-100 text-teal-800 border-teal-200' };
    case 'rejected':
      return { label: 'Rejected', className: 'bg-rose-100 text-rose-800 border-rose-200' };
    case 'refunded':
      return { label: 'Refund Processed', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
}

const ReturnsPage: React.FC = () => {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { orders, loading, refreshOrders, submitReturnRequest } = useOrders();
  const [searchParams] = useSearchParams();

  const preselectedOrderId = searchParams.get('orderId') || '';

  const [selectedOrderId, setSelectedOrderId] = useState<string>(preselectedOrderId);
  const [requestType, setRequestType] = useState<'return-refund' | 'refund-only'>('return-refund');
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [comments, setComments] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  // Orders belonging to logged-in user (or all for admin)
  const customerOrders = useMemo(() => {
    const filtered = isAdmin
      ? orders
      : orders.filter(
          (o) =>
            !o.userId ||
            o.userId === user?.id ||
            (o.customerEmail && o.customerEmail === user?.email)
        );
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [orders, isAdmin, user]);

  // Orders eligible to submit a new return/refund request
  const eligibleOrders = useMemo(
    () =>
      customerOrders.filter(
        (o) => !o.returnRequest && o.status !== 'cancelled' && o.status !== 'returned'
      ),
    [customerOrders]
  );

  // Orders that already have a return/refund request
  const trackedReturns = useMemo(
    () => customerOrders.filter((o) => Boolean(o.returnRequest)),
    [customerOrders]
  );

  useEffect(() => {
    if (preselectedOrderId && eligibleOrders.some((o) => o.id === preselectedOrderId)) {
      setSelectedOrderId(preselectedOrderId);
    } else if (!selectedOrderId && eligibleOrders.length > 0) {
      setSelectedOrderId(eligibleOrders[0].id);
    }
  }, [preselectedOrderId, eligibleOrders, selectedOrderId]);

  const selectedOrder: Order | undefined = eligibleOrders.find((o) => o.id === selectedOrderId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) {
      setFeedback({ type: 'error', text: 'Please select an eligible order first.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await submitReturnRequest(selectedOrder.id, {
        requestType,
        reason,
        comments,
      });
      if (created) {
        setFeedback({
          type: 'success',
          text: `Return request #${created.id.slice(-8).toUpperCase()} submitted! You can track its review & refund status below.`,
        });
        setComments('');
        setSelectedOrderId('');
      } else {
        setFeedback({ type: 'error', text: 'Could not submit request. Please try again.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="bg-sage-50 min-h-screen py-10 sm:py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-forest-100 text-forest-800 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-3">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Returns &amp; Refunds</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest-900">
              Return &amp; Refund Center
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-600">
              Submit a return or refund request for an order and track live approval &amp; refund status.
            </p>
          </div>

          {/* Policy Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <ShieldCheck className="w-7 h-7 text-forest-600 mb-2.5" />
              <h3 className="font-semibold text-gray-900 text-sm">48-Hour Live Plant Guarantee</h3>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                If a live plant arrives damaged, wilted beyond recovery, or incorrect, request a return or full refund within 48 hours of delivery.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <Package className="w-7 h-7 text-forest-600 mb-2.5" />
              <h3 className="font-semibold text-gray-900 text-sm">7-Day Pot &amp; Accessory Returns</h3>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Unused planters, macramé hangers, and garden tools can be returned within 7 days if damaged or mismatched.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <Banknote className="w-7 h-7 text-forest-600 mb-2.5" />
              <h3 className="font-semibold text-gray-900 text-sm">Fast Refund Processing</h3>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Once approved and processed by our team, order payment status updates directly to Refunded and funds settle in 3–5 business days.
              </p>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8">
              <EmptyState
                icon={LogIn}
                title="Sign in to request or track returns"
                description="Log in to view your placed orders, submit a return or refund request, and track live status updates."
                actionLabel="Login to Continue"
                onAction={() => window.location.assign('/login?redirect=/returns')}
              />
            </div>
          ) : (
            <div className="space-y-8">
              {/* Submit Return Request Form */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-gray-900">
                      Request a Return or Refund
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                      Select one of your placed orders below to raise a request.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshOrders()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-700 hover:text-forest-900 self-start"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Sync Status
                  </button>
                </div>

                {feedback && (
                  <div
                    className={`mb-5 p-4 rounded-xl text-sm flex items-start gap-2.5 border ${
                      feedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {feedback.type === 'success' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                )}

                {eligibleOrders.length === 0 ? (
                  <div className="bg-gray-50 rounded-xl p-6 text-center border border-gray-100">
                    <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-800">
                      {customerOrders.length === 0
                        ? 'You have not placed any orders yet.'
                        : 'All of your eligible orders already have active return requests or are closed.'}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-3">
                      <Link
                        to="/shop"
                        className="px-4 py-2 bg-forest-700 hover:bg-forest-800 text-white rounded-lg text-xs font-semibold transition-colors"
                      >
                        Browse Plants
                      </Link>
                      <Link
                        to="/orders"
                        className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 rounded-lg text-xs font-semibold transition-colors"
                      >
                        View My Orders
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                          Select Order
                        </label>
                        <select
                          value={selectedOrderId}
                          onChange={(e) => setSelectedOrderId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
                          required
                        >
                          {eligibleOrders.map((o) => (
                            <option key={o.id} value={o.id}>
                              #{o.id.slice(-8).toUpperCase()} • {formatDate(o.createdAt)} •{' '}
                              {formatPrice(o.total)} ({o.items.length}{' '}
                              {o.items.length === 1 ? 'item' : 'items'})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                          Request Type
                        </label>
                        <select
                          value={requestType}
                          onChange={(e) =>
                            setRequestType(e.target.value as 'return-refund' | 'refund-only')
                          }
                          className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
                        >
                          <option value="return-refund">Return Item &amp; Full Refund</option>
                          <option value="refund-only">Refund Only (Damaged / Missing Item)</option>
                        </select>
                      </div>
                    </div>

                    {selectedOrder && (
                      <div className="p-3.5 rounded-xl bg-cream-50 border border-forest-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-700">
                        <div>
                          <span className="font-semibold text-gray-900">Items in order: </span>
                          {selectedOrder.items
                            .map((i) => `${i.productName || i.name} × ${i.quantity}`)
                            .join(', ')}
                        </div>
                        <span className="font-bold text-forest-800">
                          Refund Amount: {formatPrice(selectedOrder.total)}
                        </span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                        Reason for Return / Refund
                      </label>
                      <select
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
                      >
                        {RETURN_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                        Additional Details (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder="Describe the issue (e.g., broken stem or cracked pot)..."
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || !selectedOrder}
                      className="px-6 py-3 bg-forest-700 hover:bg-forest-800 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {submitting ? 'Submitting Request...' : 'Submit Return & Refund Request'}
                    </button>
                  </form>
                )}
              </div>

              {/* Track Existing Return Requests */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-gray-900 mb-1">
                  Track Your Return &amp; Refund Requests
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mb-6">
                  Status updates sync directly with our Admin team.
                </p>

                {trackedReturns.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-500 bg-gray-50 rounded-xl border border-gray-100">
                    No return or refund requests submitted yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {trackedReturns.map((order) => {
                      const req = order.returnRequest!;
                      const badge = getReturnBadge(req.status);
                      return (
                        <div
                          key={req.id}
                          className="rounded-xl border border-gray-200 p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-gray-800">
                                  Request #{req.id.slice(-8).toUpperCase()}
                                </span>
                                <span className="text-xs text-gray-400">•</span>
                                <Link
                                  to={`/orders/${order.id}`}
                                  className="text-xs font-medium text-forest-700 hover:underline"
                                >
                                  Order #{order.id.slice(-8).toUpperCase()}
                                </Link>
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Submitted on {formatDate(req.createdAt)}
                              </p>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border ${badge.className}`}
                            >
                              {req.status === 'rejected' ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : req.status === 'refunded' || req.status === 'approved' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                              {badge.label}
                            </span>
                          </div>

                          <div className="text-xs sm:text-sm text-gray-700 space-y-1">
                            <p>
                              <span className="font-semibold text-gray-900">Reason:</span>{' '}
                              {req.reason}
                            </p>
                            {req.comments && (
                              <p className="text-gray-600">
                                <span className="font-semibold text-gray-900">Notes:</span>{' '}
                                {req.comments}
                              </p>
                            )}
                            <p>
                              <span className="font-semibold text-gray-900">Items:</span>{' '}
                              {req.items
                                .map((i) => `${i.productName || i.name} × ${i.quantity}`)
                                .join(', ')}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs">
                            <span className="font-semibold text-forest-800">
                              Refund Amount: {formatPrice(req.refundAmount)}
                            </span>
                            <span className="text-gray-500">
                              Payment Status:{' '}
                              <strong className="capitalize text-gray-800">
                                {order.paymentStatus}
                              </strong>
                            </span>
                          </div>

                          {req.adminNote && (
                            <div className="p-3 rounded-lg bg-forest-50 border border-forest-100 text-xs text-forest-900">
                              <span className="font-semibold">Admin Response: </span>
                              {req.adminNote}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default ReturnsPage;
