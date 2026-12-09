import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  MapPin,
  Clock,
  ShieldCheck,
  IndianRupee,
  Search,
  Package,
  ArrowRight,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import Layout from '../components/layout/Layout';
import PincodeChecker from '../components/common/PincodeChecker';
import { useShipping } from '../contexts/ShippingContext';
import { useOrders } from '../contexts/OrderContext';
import { useAuth } from '../contexts/AuthContext';
import { formatPrice, formatDate, getStatusColor, getStatusLabel } from '../utils/format';
import { formatEstimatedDeliveryWindow } from '../utils/shipping';

const ShippingPage: React.FC = () => {
  const { shippingConfig, activeLocationGroups, expressLocationGroups } = useShipping();
  const { orders, refreshOrders } = useOrders();
  const { isAuthenticated } = useAuth();

  const [lookupId, setLookupId] = useState('');
  const [searched, setSearched] = useState(false);

  const normalizedQuery = lookupId.trim().replace(/^#/, '').toUpperCase();
  const matchedOrder =
    searched && normalizedQuery
      ? orders.find(
          (o) =>
            o.id.toUpperCase() === normalizedQuery ||
            o.id.slice(-8).toUpperCase() === normalizedQuery
        )
      : undefined;

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    await refreshOrders();
    setSearched(true);
  };

  return (
    <Layout>
      <div className="bg-sage-50 min-h-screen py-10 sm:py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-forest-100 text-forest-800 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-3">
              <Truck className="w-3.5 h-3.5" />
              <span>Delivery &amp; Logistics</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest-900">
              Shipping &amp; Delivery Information
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-600">
              Live shipping charges, delivery locations, transit timelines, packaging policies, and order tracking.
            </p>
          </div>

          {/* 6-Digit PIN Code Availability Checker */}
          <PincodeChecker />

          {/* Core Shipping Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                <IndianRupee className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-gray-900 text-base">Shipping Charges</h3>
              <p className="text-2xl font-bold text-forest-800 mt-2">
                {shippingConfig.standardFee === 0 ? 'FREE' : formatPrice(shippingConfig.standardFee)}
              </p>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                {shippingConfig.freeShippingEnabled
                  ? `Free standard delivery on orders of ${formatPrice(
                      shippingConfig.freeShippingThreshold
                    )} and above.`
                  : 'Flat standard delivery rate across all eligible orders.'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center mb-3">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-gray-900 text-base">Estimated Delivery Time</h3>
              <p className="text-xl font-bold text-gray-900 mt-2">
                {shippingConfig.estimatedDeliveryDays}
              </p>
              <p className="text-xs font-medium text-forest-700 mt-1">
                Order today: {formatEstimatedDeliveryWindow(shippingConfig.estimatedDeliveryDays)}
              </p>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                {shippingConfig.expressAvailable
                  ? `Express (${shippingConfig.expressDeliveryDays}): ${formatPrice(
                      shippingConfig.expressFee
                    )} — est. ${formatEstimatedDeliveryWindow(shippingConfig.expressDeliveryDays)}.`
                  : 'Standard insured live-plant transit across serviceable pincodes.'}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm sm:col-span-2 lg:col-span-1">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-gray-900 text-base">Live Plant Safety</h3>
              <p className="text-sm font-semibold text-forest-800 mt-2">
                Ventilated Eco-Packaging
              </p>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                Every plant is moisture-secured, pot-braced, and covered by our 48-hour safe arrival guarantee.
              </p>
            </div>
          </div>

          {/* Delivery Locations & Shipping Policy */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <h2 className="font-display text-xl font-bold text-gray-900 flex items-center gap-2 mb-3">
                <MapPin className="w-5 h-5 text-forest-600" />
                Delivery Locations
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mb-4">
                Active regions covered by our {shippingConfig.supportedPincodes.length} currently supported PIN codes:
              </p>
              {activeLocationGroups.length === 0 ? (
                <p className="text-xs text-rose-600">
                  No delivery PIN codes are currently configured.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeLocationGroups.map((group) => (
                    <span
                      key={group.location}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest-50 text-forest-800 text-xs font-medium border border-forest-100"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-forest-600" />
                      <span>{group.location}</span>
                      <span className="font-mono text-[10px] text-forest-600">
                        ({group.pincodes.join(', ')})
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {shippingConfig.supportedPincodes && shippingConfig.supportedPincodes.length > 0 && (
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-700 mb-2">
                      Supported Standard PIN Codes ({shippingConfig.supportedPincodes.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {shippingConfig.supportedPincodes.map((pin) => (
                        <span
                          key={pin}
                          className="font-mono text-[11px] px-2 py-0.5 rounded bg-gray-100 text-gray-700"
                        >
                          {pin}
                        </span>
                      ))}
                    </div>
                  </div>

                  {shippingConfig.expressAvailable && (
                    <div>
                      <p className="text-xs font-semibold text-amber-800 mb-1.5 flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        Express Delivery Eligible Locations ({expressLocationGroups.reduce((acc, g) => acc + g.pincodes.length, 0)} PIN codes):
                      </p>
                      {expressLocationGroups.length === 0 ? (
                        <p className="text-xs text-gray-500">
                          Express delivery is currently not assigned to any PIN codes (Standard delivery available).
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {expressLocationGroups.map((group) => (
                            <span
                              key={`exp-${group.location}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 text-[11px] font-medium border border-amber-200"
                            >
                              <span>{group.location}</span>
                              <span className="font-mono text-[10px] text-amber-700">
                                ({group.pincodes.join(', ')})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-3">
              <h2 className="font-display text-xl font-bold text-gray-900 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                Shipping Policy &amp; Dispatch Rules
              </h2>
              <p className="text-sm text-gray-700 leading-relaxed">
                {shippingConfig.policySummary}
              </p>
              <ul className="space-y-2 text-xs text-gray-600 pt-1">
                <li>
                  • <strong>Order Cut-off:</strong> Orders confirmed before 2:00 PM IST are packed the next morning after a root hydration check.
                </li>
                <li>
                  • <strong>Soil &amp; Pot Bracing:</strong> Pots are collar-taped so potting mix remains firmly in place during transit.
                </li>
                <li>
                  • <strong>Need a Return?</strong>{' '}
                  <Link to="/returns" className="text-forest-700 font-semibold hover:underline">
                    Visit Returns &amp; Refunds →
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Real Order Tracking Lookup */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-100 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-forest-600" />
                  Order Tracking Information
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Enter your Order ID (or open My Orders) to check live packing &amp; delivery progress.
                </p>
              </div>
              {isAuthenticated && (
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:text-forest-900"
                >
                  Open My Orders
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            <form onSubmit={handleTrackLookup} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupId}
                  onChange={(e) => {
                    setLookupId(e.target.value);
                    setSearched(false);
                  }}
                  placeholder="Enter your Order ID (e.g., ORD-... or last 8 characters)"
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 bg-forest-700 hover:bg-forest-800 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                Track Order
              </button>
            </form>

            {searched && (
              <div className="mt-5">
                {matchedOrder ? (
                  <div className="rounded-xl border border-forest-200 bg-forest-50/40 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-semibold text-gray-800">
                          Order #{matchedOrder.id.slice(-8).toUpperCase()}
                        </p>
                        <p className="text-xs text-gray-500">
                          Placed on {formatDate(matchedOrder.createdAt)} •{' '}
                          {formatPrice(matchedOrder.total)}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                          matchedOrder.status
                        )}`}
                      >
                        {getStatusLabel(matchedOrder.status)}
                      </span>
                    </div>

                    <p className="text-xs text-gray-700">
                      <strong>Estimated Delivery:</strong>{' '}
                      {matchedOrder.estimatedDelivery || shippingConfig.estimatedDeliveryDays}
                    </p>

                    <div className="flex flex-wrap gap-3 pt-1">
                      <Link
                        to={`/orders/${matchedOrder.id}`}
                        className="text-xs font-semibold text-forest-700 hover:underline"
                      >
                        View Full Timeline →
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs sm:text-sm text-gray-600">
                    No order found matching <strong>&ldquo;{lookupId}&rdquo;</strong>. Double-check your Order ID in{' '}
                    <Link to="/orders" className="text-forest-700 font-semibold hover:underline">
                      My Orders
                    </Link>
                    .
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default ShippingPage;
