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
} from 'lucide-react';
import { useOrders } from '../../contexts/OrderContext';
import { ReturnRequestStatus } from '../../types';
import { formatPrice, formatDate } from '../../utils/format';

const statusBadgeMap: Record<ReturnRequestStatus, { label: string; className: string }> = {
  pending: { label: 'Pending Review', className: 'bg-amber-100 text-amber-800' },
  approved: { label: 'Return Approved', className: 'bg-teal-100 text-teal-800' },
  rejected: { label: 'Rejected', className: 'bg-rose-100 text-rose-800' },
  refunded: { label: 'Refunded', className: 'bg-emerald-100 text-emerald-800' },
};

const ReturnsManager: React.FC = () => {
  const { orders, loading, refreshOrders, resolveReturnRequest } = useOrders();
  const [statusFilter, setStatusFilter] = useState<'all' | ReturnRequestStatus>('all');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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

  const handleDecision = async (
    orderId: string,
    decision: Exclude<ReturnRequestStatus, 'pending'>
  ) => {
    setProcessingId(orderId);
    try {
      await resolveReturnRequest(orderId, decision, adminNotes[orderId]);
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
            <option value="refunded">
              Refunded ({returnOrders.filter((o) => o.returnRequest?.status === 'refunded').length})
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
                </div>

                {/* Admin Response & Action Controls */}
                <div className="pt-2 border-t border-gray-100 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={adminNotes[order.id] ?? req.adminNote ?? ''}
                      onChange={(e) =>
                        setAdminNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Optional note to customer (e.g., Pickup scheduled / Refund issued via UPI)..."
                      className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm focus:bg-white focus:ring-2 focus:ring-green-600 outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {req.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(order.id, 'approved')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve Return
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(order.id, 'rejected')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject Request
                        </button>
                      </>
                    )}

                    {(req.status === 'pending' || req.status === 'approved') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(order.id, 'refunded')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        <Banknote className="w-4 h-4" />
                        Process Refund ({formatPrice(req.refundAmount)})
                      </button>
                    )}

                    {req.status === 'refunded' && (
                      <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        Refund completed (Payment status: {order.paymentStatus})
                      </span>
                    )}

                    {req.status === 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(order.id, 'approved')}
                        className="text-xs font-medium text-gray-600 hover:text-gray-900 underline"
                      >
                        Re-open &amp; Approve Instead
                      </button>
                    )}
                  </div>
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
