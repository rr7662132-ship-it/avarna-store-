import React, { useState, useMemo, useEffect } from 'react';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  Banknote,
  RefreshCw,
  Phone,
  Mail,
  Clock,
  Filter,
  AlertTriangle,
} from 'lucide-react';
import { useOrders } from '../../contexts/OrderContext';
import { useToast } from '../common/Toast';
import { ReturnRequestStatus } from '../../types';
import { formatPrice, formatDate } from '../../utils/format';
import { isRefundCompleted, isUnpaidCodOrder } from '../../utils/returns';

const statusBadgeMap: Record<ReturnRequestStatus, { label: string; className: string }> = {
  pending: { label: 'Pending Review', className: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Return Approved', className: 'bg-teal-100 text-teal-800' },
  rejected: { label: 'Rejected', className: 'bg-rose-100 text-rose-800' },
  'refund-initiated': { label: 'Refund Initiated', className: 'bg-sky-100 text-sky-800' },
  refunded: { label: 'Refund Completed', className: 'bg-emerald-100 text-emerald-800' },
};

const QUICK_REJECTION_REASONS = [
  'Return window expired (48h live plants / 7d accessories)',
  'Unpaid Cash on Delivery order is not eligible for refund',
  'Plant care/transit condition does not qualify under policy',
  'Insufficient evidence / mismatched order details',
];

const ReturnsManager: React.FC = () => {
  const { orders, loading, refreshOrders, resolveReturnRequest, confirmOrderRefund } = useOrders();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'all' | ReturnRequestStatus>('all');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [confirmingRefundOrderId, setConfirmingRefundOrderId] = useState<string | null>(null);
  const [refundConfirmedChecks, setRefundConfirmedChecks] = useState<Record<string, boolean>>({});
  const [refundRefs, setRefundRefs] = useState<Record<string, string>>({});
  const [restockChoices, setRestockChoices] = useState<Record<string, boolean>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<Record<string, string>>({});

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  const returnOrders = useMemo(() => {
    return orders
      .filter((o) => Boolean(o.returnRequest))
      .sort(
        (a, b) =>
          new Date(b.returnRequest!.createdAt).getTime() -
          new Date(a.returnRequest!.createdAt).getTime()
      );
  }, [orders]);

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return returnOrders;
    return returnOrders.filter((o) => o.returnRequest?.status === statusFilter);
  }, [returnOrders, statusFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshOrders();
    setRefreshing(false);
  };

  const clearCardError = (orderId: string) => {
    setActionError((prev) => {
      if (!prev[orderId]) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const handleApprove = async (orderId: string, defaultRestock: boolean) => {
    clearCardError(orderId);
    setProcessingId(orderId);
    try {
      const restockItems = restockChoices[orderId] ?? defaultRestock;
      await resolveReturnRequest(orderId, 'approved', {
        adminNote: adminNotes[orderId],
        restockItems,
      });
      setRejectingOrderId(null);
      showToast(
        restockItems
          ? 'Return approved and stock restored to inventory.'
          : 'Return request approved.',
        'success'
      );
    } catch (err: any) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: err?.message || 'Failed to approve request.',
      }));
    } finally {
      setProcessingId(null);
    }
  };

  const handleSubmitReject = async (orderId: string) => {
    clearCardError(orderId);
    const reasonText = (rejectionReasons[orderId] ?? adminNotes[orderId] ?? '').trim();
    if (!reasonText) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: 'Please enter or select a rejection reason before rejecting.',
      }));
      return;
    }

    setProcessingId(orderId);
    try {
      await resolveReturnRequest(orderId, 'rejected', {
        rejectionReason: reasonText,
        adminNote: adminNotes[orderId]?.trim() || reasonText,
      });
      setRejectingOrderId(null);
      showToast('Return request rejected and customer notified.', 'info');
    } catch (err: any) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: err?.message || 'Failed to reject request.',
      }));
    } finally {
      setProcessingId(null);
    }
  };

  const handleInitiateRefund = async (orderId: string, defaultRestock: boolean) => {
    clearCardError(orderId);
    setProcessingId(orderId);
    try {
      const restockItems = restockChoices[orderId] ?? defaultRestock;
      await resolveReturnRequest(orderId, 'refund-initiated', {
        adminNote: adminNotes[orderId],
        refundReference: refundRefs[orderId],
        restockItems,
      });
      showToast('Refund initiated — mark completed once payout settles.', 'success');
    } catch (err: any) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: err?.message || 'Cannot initiate refund.',
      }));
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmRefundCompleted = async (orderId: string) => {
    clearCardError(orderId);
    if (!refundConfirmedChecks[orderId]) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: 'Please confirm that the actual refund payout has been completed first.',
      }));
      return;
    }

    setProcessingId(orderId);
    try {
      await confirmOrderRefund(orderId, refundRefs[orderId]);
      setConfirmingRefundOrderId(null);
      showToast('Refund confirmed and marked Completed!', 'success');
    } catch (err: any) {
      setActionError((prev) => ({
        ...prev,
        [orderId]: err?.message || 'Cannot complete refund.',
      }));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Returns &amp; Refunds</h1>
          <p className="text-sm text-gray-500 mt-1">
            {returnOrders.length} total request{returnOrders.length !== 1 ? 's' : ''} •{' '}
            {returnOrders.filter((o) => o.returnRequest?.status === 'pending').length} pending review
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing || loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-sm font-medium transition-colors self-start sm:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Requests'}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ReturnRequestStatus)}
            className="pl-9 pr-8 py-2 bg-white border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-green-500"
          >
            <option value="all">All Requests ({returnOrders.length})</option>
            <option value="pending">
              Pending ({returnOrders.filter((o) => o.returnRequest?.status === 'pending').length})
            </option>
            <option value="approved">
              Approved ({returnOrders.filter((o) => o.returnRequest?.status === 'approved').length})
            </option>
            <option value="refund-initiated">
              Refund Initiated ({returnOrders.filter((o) => o.returnRequest?.status === 'refund-initiated').length})
            </option>
            <option value="refunded">
              Completed ({returnOrders.filter((o) => o.returnRequest?.status === 'refunded').length})
            </option>
            <option value="rejected">
              Rejected ({returnOrders.filter((o) => o.returnRequest?.status === 'rejected').length})
            </option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-12 text-center">
          <RotateCcw className="w-14 h-14 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-900">No return or refund requests</h3>
          <p className="text-sm text-gray-500 mt-1">
            {statusFilter === 'all'
              ? 'Customer return & refund requests will appear here as soon as submitted.'
              : `No requests currently marked as "${statusFilter}".`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((order) => {
            const req = order.returnRequest!;
            const badge = statusBadgeMap[req.status];
            const isBusy = processingId === order.id;
            const refundDone = isRefundCompleted(order);
            const unpaidCod = !refundDone && order.paymentStatus !== 'refund_initiated' && isUnpaidCodOrder(order);
            const isDamagedReason =
              req.reason.toLowerCase().includes('damaged') ||
              req.reason.toLowerCase().includes('rot') ||
              req.reason.toLowerCase().includes('cracked');
            const defaultRestock = req.requestType === 'return-refund' && !isDamagedReason;
            const addr = order.address || order.shippingAddress;
            const customerEmail = req.customerEmail || order.customerEmail || addr?.email;

            return (
              <div
                key={req.id}
                className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-gray-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-gray-800">
                        #{req.id.slice(-8).toUpperCase()}
                      </span>
                      <span className="text-xs text-gray-400">•</span>
                      <span className="text-xs font-medium text-gray-600">
                        Order #{order.id.slice(-8).toUpperCase()}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Requested on {formatDate(req.createdAt)} • Type:{' '}
                      <strong className="text-gray-700">
                        {req.requestType === 'return-refund' ? 'Return & Refund' : 'Refund Only'}
                      </strong>
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-gray-500">Refund Amount</p>
                    <p className="text-lg font-bold text-forest-800">
                      {formatPrice(req.refundAmount)}
                    </p>
                  </div>
                </div>

                {/* Customer + Ordered Items */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="bg-gray-50 rounded-xl p-3.5 space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      Customer Details
                    </p>
                    <p className="font-semibold text-gray-900">{req.customerName}</p>
                    <p className="text-xs text-gray-600 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      {req.customerPhone}
                    </p>
                    {customerEmail && (
                      <p className="text-xs text-gray-600 flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-gray-400" />
                        {customerEmail}
                      </p>
                    )}
                  </div>

                  <div className="bg-gray-50 rounded-xl p-3.5 space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      Ordered Products
                    </p>
                    {req.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs text-gray-700">
                        <span>
                          <strong className="text-forest-800">{item.quantity}×</strong>{' '}
                          {item.productName || item.name}
                        </span>
                        <span className="font-medium">{formatPrice(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reason & Comments */}
                <div className="bg-amber-50/60 border border-amber-100 rounded-xl p-3.5 text-xs sm:text-sm space-y-1">
                  <p className="text-gray-900">
                    <strong>Reason:</strong> {req.reason}
                  </p>
                  {req.comments && (
                    <p className="text-gray-700">
                      <strong>Customer Notes:</strong> {req.comments}
                    </p>
                  )}
                  <p className="text-xs text-gray-600">
                    <strong>Order Payment:</strong> {order.paymentMethod.toUpperCase()} ({order.paymentStatus})
                  </p>
                </div>

                {req.status === 'rejected' && (req.rejectionReason || req.adminNote) && (
                  <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-900">
                    <strong>Rejection Reason (visible to customer):</strong>{' '}
                    {req.rejectionReason || req.adminNote}
                  </div>
                )}

                {unpaidCod && req.status !== 'rejected' && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>
                      Unpaid Cash on Delivery order: Refunds are blocked until COD payment is marked paid/completed in Manage Orders.
                    </span>
                  </div>
                )}

                {/* Admin Response & Action Controls */}
                <div className="pt-2 border-t border-gray-100 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={adminNotes[order.id] ?? req.adminNote ?? ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Optional note to customer (e.g., Pickup scheduled / Replacement dispatched)..."
                      className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:ring-2 focus:ring-green-600 outline-none"
                    />
                  </div>

                  {(req.status === 'pending' || req.status === 'approved') &&
                    !req.restocked &&
                    req.requestType === 'return-refund' && (
                      <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={restockChoices[order.id] ?? defaultRestock}
                          onChange={(e) =>
                            setRestockChoices((prev) => ({
                              ...prev,
                              [order.id]: e.target.checked,
                            }))
                          }
                          className="rounded text-green-700"
                        />
                        <span>Restock returned item(s) back into product inventory</span>
                      </label>
                    )}

                  {req.restocked && (
                    <span className="inline-block text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      Items Restocked to Inventory
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    {req.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprove(order.id, defaultRestock)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve Return
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            clearCardError(order.id);
                            setRejectingOrderId(rejectingOrderId === order.id ? null : order.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject Request
                        </button>
                      </>
                    )}

                    {(req.status === 'pending' || req.status === 'approved') && !unpaidCod && !refundDone && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleInitiateRefund(order.id, defaultRestock)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <Banknote className="w-4 h-4" />
                        Initiate Refund ({formatPrice(req.refundAmount)})
                      </button>
                    )}

                    {(req.status === 'refund-initiated' || req.status === 'approved') && !unpaidCod && !refundDone && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          clearCardError(order.id);
                          setConfirmingRefundOrderId(
                            confirmingRefundOrderId === order.id ? null : order.id
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Refund Completed
                      </button>
                    )}

                    {(req.status === 'refunded' || refundDone) && (
                      <div className="w-full p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-emerald-800 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Refund Completed ({formatPrice(req.refundAmount)}) • Payment Status: Refunded
                        </span>
                        <span className="text-emerald-700">
                          {req.refundReference ? `Ref: ${req.refundReference} • ` : ''}
                          {req.refundConfirmedAt
                            ? `Confirmed on ${formatDate(req.refundConfirmedAt)}`
                            : `Updated ${formatDate(req.updatedAt)}`}
                        </span>
                      </div>
                    )}

                    {req.status === 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(order.id, defaultRestock)}
                        className="text-xs font-medium text-gray-600 hover:text-gray-900 underline"
                      >
                        Re-open &amp; Approve Instead
                      </button>
                    )}
                  </div>

                  {/* Rejection Reason Form (when Reject Request is clicked) */}
                  {rejectingOrderId === order.id && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                      <p className="text-xs font-bold text-rose-900">
                        Specify Rejection Reason (shown to customer):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REJECTION_REASONS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              clearCardError(order.id);
                              setRejectionReasons((prev) => ({ ...prev, [order.id]: preset }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-100 text-[11px] text-rose-900"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={rejectionReasons[order.id] ?? ''}
                        onChange={(e) => {
                          clearCardError(order.id);
                          setRejectionReasons((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }));
                        }}
                        placeholder="Enter reason for rejecting this return/refund request..."
                        className="w-full px-3 py-2 bg-white border border-rose-300 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectingOrderId(null)}
                          className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-medium text-gray-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSubmitReject(order.id)}
                          className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          Confirm Reject
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Explicit Refund Payout Confirmation Box */}
                  {confirmingRefundOrderId === order.id && !unpaidCod && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                      <p className="text-xs font-bold text-emerald-900">
                        Confirm Actual Refund Completion ({formatPrice(req.refundAmount)})
                      </p>
                      <input
                        type="text"
                        value={refundRefs[order.id] ?? req.refundReference ?? ''}
                        onChange={(e) =>
                          setRefundRefs((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Optional Bank / UPI UTR Transaction Reference ID..."
                        className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-green-600"
                      />
                      <label className="flex items-center gap-2 text-xs text-emerald-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(refundConfirmedChecks[order.id])}
                          onChange={(e) => {
                            clearCardError(order.id);
                            setRefundConfirmedChecks((prev) => ({
                              ...prev,
                              [order.id]: e.target.checked,
                            }));
                          }}
                          className="rounded text-green-700"
                        />
                        <span>
                          I confirm the refund payout has actually been completed and settled.
                        </span>
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingRefundOrderId(null)}
                          className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-xs font-medium text-gray-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirmRefundCompleted(order.id)}
                          className="px-4 py-1.5 rounded-lg bg-green-700 hover:bg-green-800 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          Mark Refund Completed
                        </button>
                      </div>
                    </div>
                  )}

                  {actionError[order.id] && (
                    <p className="text-xs font-medium text-rose-600">{actionError[order.id]}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ReturnsManager;
