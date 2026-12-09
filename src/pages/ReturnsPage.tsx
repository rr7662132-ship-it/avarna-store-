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
import { useProducts } from '../contexts/ProductContext';
import { Order, ReturnRequestStatus } from '../types';
import { formatPrice, formatDate } from '../utils/format';
import { evaluateReturnEligibility, isOrderOwnedByUser } from '../utils/returns';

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
    case 'refund-initiated':
      return { label: 'Refund Initiated', className: 'bg-sky-100 text-sky-800 border-sky-200' };
    case 'refunded':
      return { label: 'Refund Completed', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
}

const ReturnsPage: React.FC = () => {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { orders, loading, refreshOrders, submitReturnRequest } = useOrders();
  const { products } = useProducts();
  const [searchParams] = useSearchParams();

  const preselectedOrderId = searchParams.get('orderId') || '';
  const trackedReturnId = searchParams.get('track') || '';

  const [selectedOrderId, setSelectedOrderId] = useState<string>(preselectedOrderId);
  const [requestType, setRequestType] = useState<'return-refund' | 'refund-only'>('return-refund');
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [comments, setComments] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | ReturnRequestStatus>('all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  useEffect(() => {
    if (trackedReturnId) {
      setHistoryFilter('all');
      const el = document.getElementById(`return-${trackedReturnId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [trackedReturnId, orders.length]);

  // Orders strictly belonging to logged-in user (or all for admin)
  const customerOrders = useMemo(() => {
    const filtered = isAdmin
      ? orders
      : orders.filter((o) => isOrderOwnedByUser(o, user));
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [orders, isAdmin, user]);

  // Orders eligible to submit a new return/refund request (must be delivered, no duplicate, within window, not unpaid COD)
  const orderEligibilityList = useMemo(
    () =>
      customerOrders
        .filter((o) => !o.returnRequest && o.status !== 'cancelled' && o.status !== 'returned')
        .map((o) => ({ order: o, eligibility: evaluateReturnEligibility(o, products) })),
    [customerOrders, products]
  );

  const eligibleOrders = useMemo(
    () => orderEligibilityList.filter((entry) => entry.eligibility.eligible).map((e) => e.order),
    [orderEligibilityList]
  );

  const ineligibleOrders = useMemo(
    () => orderEligibilityList.filter((entry) => !entry.eligibility.eligible),
    [orderEligibilityList]
  );

  // Orders that already have a return/refund request (keep approved, rejected, pending, initiated & completed visible)
  const trackedReturns = useMemo(() => {
    const allWithRequests = customerOrders.filter((o) => Boolean(o.returnRequest));
    if (historyFilter === 'all') return allWithRequests;
    return allWithRequests.filter((o) => o.returnRequest?.status === historyFilter);
  }, [customerOrders, historyFilter]);

  useEffect(() => {
    if (preselectedOrderId) {
      if (eligibleOrders.some((o) => o.id === preselectedOrderId)) {
        setSelectedOrderId(preselectedOrderId);
      } else {
        const preOrder = customerOrders.find((o) => o.id === preselectedOrderId);
        if (preOrder) {
          const check = evaluateReturnEligibility(preOrder, products);
          if (!check.eligible && check.reason) {
            setFeedback({ type: 'error', text: check.reason });
          }
        }
      }
    } else if (!selectedOrderId && eligibleOrders.length > 0) {
      setSelectedOrderId(eligibleOrders[0].id);
    }
  }, [preselectedOrderId, eligibleOrders, customerOrders, products, selectedOrderId]);

  const selectedOrder: Order | undefined = eligibleOrders.find((o) => o.id === selectedOrderId);
  const selectedEligibility = selectedOrder
    ? evaluateReturnEligibility(selectedOrder, products)
    : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) {
      setFeedback({ type: 'error', text: 'Please select an eligible delivered order first.' });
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
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'This order is not eligible for a return or refund request.',
      });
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
                  <div className="bg-gray-50 rounded-xl p-6 text-center border border-gray-100 space-y-3">
                    <ShoppingBag className="w-10 h-10 text-gray-300 mx-auto" />
                    <p className="text-sm font-medium text-gray-800">
                      {customerOrders.length === 0
                        ? 'You have not placed any orders yet.'
                        : 'No orders are currently eligible for a new return request.'}
                    </p>
                    <p className="text-xs text-gray-500 max-w-lg mx-auto">
                      Returns open only after delivery (within 48 hours for live plants and 7 days for pots &amp; accessories). Refunds require paid orders and cannot be raised for unpaid Cash on Delivery orders.
                    </p>
                    {ineligibleOrders.length > 0 && (
                      <div className="mt-3 text-left max-w-xl mx-auto space-y-2">
                        {ineligibleOrders.slice(0, 4).map(({ order, eligibility }) => (
                          <div
                            key={order.id}
                            className="p-2.5 rounded-lg bg-white border border-gray-200 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                          >
                            <span className="font-mono font-semibold text-gray-800">
                              #{order.id.slice(-8).toUpperCase()}
                            </span>
                            <span className="text-gray-600">{eligibility.reason}</span>
                          </div>
                        ))}
                      </div>
                    )}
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

                    {selectedOrder && selectedEligibility && (
                      <div className="p-3.5 rounded-xl bg-cream-50 border border-forest-100 space-y-1.5 text-xs text-gray-700">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-gray-900">Eligible items: </span>
                            {selectedEligibility.eligibleItems
                              .map((i) => `${i.productName || i.name} × ${i.quantity}`)
                              .join(', ')}
                          </div>
                          <span className="font-bold text-forest-800">
                            Max Refundable: {formatPrice(selectedEligibility.refundableAmount)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-forest-800 font-medium">
                          {selectedEligibility.hasLivePlants && selectedEligibility.livePlantDeadline && (
                            <span>
                              Live plant return deadline:{' '}
                              {new Date(selectedEligibility.livePlantDeadline).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                          {selectedEligibility.hasAccessories && selectedEligibility.accessoryDeadline && (
                            <span>
                              Accessory return deadline:{' '}
                              {new Date(selectedEligibility.accessoryDeadline).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                        {selectedEligibility.hasLivePlants && !selectedEligibility.livePlantsWithinWindow && (
                          <p className="text-amber-800 font-medium">
                            Note: The 48-hour return window for live plants in this order has expired; only pots/accessories (7-day window) remain eligible.
                          </p>
                        )}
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
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-gray-900 mb-1">
                      Track Your Return &amp; Refund Requests
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500">
                      All approved, rejected, pending, initiated, and completed requests remain visible in your history.
                    </p>
                  </div>
                </div>

                {customerOrders.some((o) => Boolean(o.returnRequest)) && (
                  <div className="flex flex-wrap gap-2 mb-5">
                    {(
                      [
                        { id: 'all', label: 'All History' },
                        { id: 'pending', label: 'Pending' },
                        { id: 'approved', label: 'Approved' },
                        { id: 'refund-initiated', label: 'Refund Initiated' },
                        { id: 'refunded', label: 'Completed' },
                        { id: 'rejected', label: 'Rejected' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHistoryFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                          historyFilter === tab.id
                            ? 'bg-forest-700 text-white border-forest-700'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {trackedReturns.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-500 bg-gray-50 rounded-xl border border-gray-100">
                    {historyFilter === 'all'
                      ? 'No return or refund requests submitted yet.'
                      : `No requests currently marked as "${getReturnBadge(historyFilter).label}".`}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {trackedReturns.map((order) => {
                      const req = order.returnRequest!;
                      const badge = getReturnBadge(req.status);
                      const isHighlighted = trackedReturnId === req.id;
                      return (
                        <div
                          id={`return-${req.id}`}
                          key={req.id}
                          className={`rounded-xl border p-4 sm:p-5 space-y-3 transition-all ${
                            isHighlighted
                              ? 'border-forest-500 ring-2 ring-forest-200 bg-forest-50/20'
                              : 'border-gray-200'
                          }`}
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

                          {req.status === 'rejected' && (req.rejectionReason || req.adminNote) && (
                            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900">
                              <span className="font-semibold">Rejection Reason: </span>
                              {req.rejectionReason || req.adminNote}
                            </div>
                          )}

                          {req.status !== 'rejected' && req.adminNote && (
                            <div className="p-3 rounded-lg bg-forest-50 border border-forest-100 text-xs text-forest-900">
                              <span className="font-semibold">Admin Response: </span>
                              {req.adminNote}
                            </div>
                          )}

                          {(req.refundReference || req.refundConfirmedAt) && (
                            <div className="text-xs text-emerald-800 font-medium flex flex-wrap gap-x-4 gap-y-1">
                              {req.refundReference && (
                                <span>
                                  Refund Reference:{' '}
                                  <span className="font-mono">{req.refundReference}</span>
                                </span>
                              )}
                              {req.refundConfirmedAt && (
                                <span>
                                  Confirmed on {formatDate(req.refundConfirmedAt)}
                                </span>
                              )}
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
