import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Search, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import Layout from '../components/layout/Layout';
import { useShipping } from '../contexts/ShippingContext';
import { formatPrice } from '../utils/format';
import { formatEstimatedDeliveryWindow } from '../utils/shipping';
import { ONLINE_PAYMENTS_ENABLED } from '../utils/payment';

type FaqCategory = 'All' | 'Orders' | 'Payments' | 'Delivery' | 'Plant Care' | 'Returns & Refunds';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'All'>;
  question: string;
  answer: string;
}

const CATEGORIES: FaqCategory[] = [
  'All',
  'Orders',
  'Payments',
  'Delivery',
  'Plant Care',
  'Returns & Refunds',
];

const FAQPage: React.FC = () => {
  const { shippingConfig, activeLocationGroups, expressLocationGroups } = useShipping();
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('order-1');

  const faqItems: FaqItem[] = useMemo(() => {
    const standardFeeText =
      shippingConfig.standardFee === 0 ? 'FREE' : formatPrice(shippingConfig.standardFee);
    const freeShippingSummary = shippingConfig.freeShippingEnabled
      ? `Standard delivery is ${standardFeeText}, and orders of ${formatPrice(
          shippingConfig.freeShippingThreshold
        )} or more qualify for FREE standard delivery.`
      : `Standard delivery is a flat ${standardFeeText} across all eligible orders.`;

    const expressFeeText = shippingConfig.expressAvailable
      ? `Express delivery is available for eligible PIN codes at ${formatPrice(
          shippingConfig.expressFee
        )} (${shippingConfig.expressDeliveryDays}).`
      : 'Express delivery is currently unavailable; Standard delivery is available across serviceable PIN codes.';

    const expressLocationsList =
      expressLocationGroups.length > 0
        ? expressLocationGroups
            .map((g) => `${g.location} (${g.pincodes.join(', ')})`)
            .join('; ')
        : '';

    const expressEligibilitySummary = !shippingConfig.expressAvailable
      ? 'Express delivery is currently turned off by the store.'
      : expressLocationsList
      ? `Express delivery is strictly eligible for these PIN codes: ${expressLocationsList}. Orders outside these Express PIN codes will use Standard delivery.`
      : 'Express delivery is not currently assigned to any PIN codes. Standard delivery applies to all supported PIN codes.';

    const standardEstimateWindow = formatEstimatedDeliveryWindow(
      shippingConfig.estimatedDeliveryDays
    );
    const expressEstimateWindow = formatEstimatedDeliveryWindow(
      shippingConfig.expressDeliveryDays
    );

    const standardLocationsList =
      activeLocationGroups.length > 0
        ? activeLocationGroups
            .map((g) => `${g.location} (${g.pincodes.join(', ')})`)
            .join('; ')
        : 'No serviceable PIN codes are currently configured.';

    return [
      {
        id: 'order-1',
        category: 'Orders',
        question: 'How do I place an order on AVARNA Plant Store?',
        answer:
          'Browse any plant in Shop or click a plant card to inspect availability and details, add your chosen quantity (up to live available stock) to Cart, sign in, select or enter a supported 6-digit PIN delivery address, choose Standard or Express delivery (based on your PIN code), select an available payment method, and confirm your order.',
      },
      {
        id: 'order-2',
        category: 'Orders',
        question: 'Where can I view and track my placed orders?',
        answer:
          'Open My Orders from your account menu (or visit /orders). You can also look up live fulfillment progress using your Order ID on our Shipping Information page.',
      },
      {
        id: 'order-3',
        category: 'Orders',
        question: 'Can I cancel my order?',
        answer:
          'Yes, you can cancel your order from My Orders (using the Cancel Order button) before it is shipped — specifically while the order status is Pending, Confirmed, or Processing. You will be asked to choose a reason and confirm cancellation. Cancelled order stock is automatically restored, and eligible prepaid orders have a refund initiated.',
      },
      {
        id: 'payment-1',
        category: 'Payments',
        question: 'What payment methods are accepted?',
        answer: ONLINE_PAYMENTS_ENABLED
          ? 'We accept Cash on Delivery (COD), UPI, and Credit/Debit Cards at checkout. A 5% GST applies to order subtotals.'
          : 'Cash on Delivery (COD) is currently enabled and accepted at checkout. Online payment options — UPI (Google Pay, PhonePe, Paytm) and Credit/Debit Cards — are labeled "Coming Soon" and disabled until payment gateway integration is completed. A 5% GST applies to order subtotals.',
      },
      {
        id: 'payment-2',
        category: 'Payments',
        question: 'Why does Cash on Delivery show Payment Status as Pending?',
        answer:
          'For Cash on Delivery orders, payment status stays Pending until cash is collected upon delivery and confirmed by our store team. Orders are never marked Paid without confirmed payment collection.',
      },
      {
        id: 'delivery-1',
        category: 'Delivery',
        question: 'What are the standard and express shipping charges and free delivery minimum?',
        answer: `${freeShippingSummary} ${expressFeeText} Charges update automatically at Checkout when you select Standard or Express delivery.`,
      },
      {
        id: 'delivery-2',
        category: 'Delivery',
        question: 'What are the estimated delivery dates and express PIN code eligibility rules?',
        answer: `Estimated Standard delivery (${shippingConfig.estimatedDeliveryDays}) if ordered today: ${standardEstimateWindow}. ${
          shippingConfig.expressAvailable
            ? `Estimated Express delivery (${shippingConfig.expressDeliveryDays}) if ordered today: ${expressEstimateWindow}. `
            : ''
        }${expressEligibilitySummary}`,
      },
      {
        id: 'delivery-3',
        category: 'Delivery',
        question: 'Which locations and PIN codes do you deliver to?',
        answer: `Our active Standard delivery locations and supported 6-digit PIN codes are: ${standardLocationsList}. You can verify any 6-digit PIN code anytime using the checker on the Shipping Information or Checkout pages. ${shippingConfig.policySummary}`,
      },
      {
        id: 'care-1',
        category: 'Plant Care',
        question: 'What should I do when my plant arrives in the mail?',
        answer:
          'Unbox your plant promptly, gently remove protective wrapping, check soil moisture 1–2 inches deep before watering, and keep the plant in soft indirect light for the first 48 hours to recover from transit.',
      },
      {
        id: 'care-2',
        category: 'Plant Care',
        question: 'How do I know which plant suits my room or how to fix yellowing leaves?',
        answer:
          'Use our AI Plant Matchmaker on the homepage to match plants strictly by sunlight, watering routine, indoor/outdoor space, soil type, and maintenance level—or click "Ask Dr. Flora AI" anytime for species-specific symptom diagnosis.',
      },
      {
        id: 'return-1',
        category: 'Returns & Refunds',
        question: 'What should I do if my plant arrives damaged?',
        answer:
          'If a live plant arrives damaged, unhealthy, or mismatched, first ensure your order status is marked Delivered. Within 48 hours of the delivery timestamp, open My Orders or the Returns & Refunds Center, select the delivered order, choose "Plant arrived damaged in transit" (or the matching issue), add details, and submit your return request.',
      },
      {
        id: 'return-2',
        category: 'Returns & Refunds',
        question: 'How can I request a return?',
        answer:
          'Once your order is Delivered and within the active return window, click "Request Return / Refund" from My Orders (or visit /returns), choose your order, pick the return reason, and submit. Duplicate return requests for the same delivered order/item quantity are blocked automatically.',
      },
      {
        id: 'return-3',
        category: 'Returns & Refunds',
        question: 'What is the return eligibility period?',
        answer:
          'Return eligibility is calculated from the actual delivery timestamp (not the order placement date): live plants can be requested within 48 hours of delivery, and pots/accessories can be requested within 7 days of delivery. Your exact deadline is shown on eligible orders, and requests automatically lock once the deadline expires.',
      },
      {
        id: 'return-4',
        category: 'Returns & Refunds',
        question: 'How can I request a refund?',
        answer:
          'For paid delivered orders within the return window, select "Return Item & Full Refund" or "Refund Only (Damaged / Missing Item)" in the Returns & Refunds Center (/returns). Refunds are also initiated automatically when you cancel an eligible prepaid order before shipping.',
      },
      {
        id: 'return-5',
        category: 'Returns & Refunds',
        question: 'How long does a refund take?',
        answer:
          'Once our Admin team approves your return/refund request (or after an eligible prepaid order cancellation), your refund is marked as Initiated first and is marked Completed only after the actual refund payout is confirmed and recorded with your confirmation details.',
      },
      {
        id: 'return-6',
        category: 'Returns & Refunds',
        question: 'How can I track my return or refund?',
        answer:
          'Click the "Track Return" button directly in My Orders, or open the Returns & Refunds Center (/returns). Your Return History displays live status badges (Pending Review, Approved, Refund Initiated, Refund Completed, or Rejected) along with admin notes and refund references.',
      },
      {
        id: 'return-7',
        category: 'Returns & Refunds',
        question: 'What happens if my return request is rejected?',
        answer:
          'If our team rejects a return request, the specific rejection reason entered by the Admin is displayed directly inside your Order details card and in your Return History on /returns so you know why it was declined.',
      },
      {
        id: 'return-8',
        category: 'Returns & Refunds',
        question: 'Can I receive a refund for a COD order?',
        answer:
          'Monetary refunds are blocked for unpaid Cash on Delivery orders (where payment status is still Pending). If your COD order has already been delivered and payment has been confirmed as Paid/Completed by our team, it becomes eligible for return and refund within the return window.',
      },
    ];
  }, [shippingConfig, activeLocationGroups, expressLocationGroups]);

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return faqItems.filter((item) => {
      const catMatch = selectedCategory === 'All' || item.category === selectedCategory;
      const textMatch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [faqItems, selectedCategory, searchQuery]);

  return (
    <Layout>
      <div className="bg-sage-50 min-h-screen py-10 sm:py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-forest-100 text-forest-800 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider mb-3">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Help Center</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest-900">
              Frequently Asked Questions
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-600">
              Answers on orders, payments, delivery charges, plant care, returns, and refunds.
            </p>
          </div>

          {/* Search & Category Tabs */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions (e.g., refund, shipping fee, watering, COD)..."
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-forest-700 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-forest-50 hover:text-forest-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Accordion List */}
          <div className="space-y-3">
            {filteredFaqs.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center text-sm text-gray-500 border border-gray-100">
                No matching questions found. Try clearing the search box or switching categories.
              </div>
            ) : (
              filteredFaqs.map((item) => {
                const isOpen = openId === item.id;
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50/60 transition-colors"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-forest-600">
                          {item.category}
                        </span>
                        <h3 className="font-semibold text-gray-900 text-sm sm:text-base mt-0.5">
                          {item.question}
                        </h3>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-5 h-5 text-forest-600 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-5 sm:px-6 pb-5 pt-1 text-sm text-gray-600 leading-relaxed border-t border-gray-100">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Action Footer Links */}
          <div className="bg-white rounded-2xl border border-forest-100 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <div>
              <h3 className="font-semibold text-gray-900 text-base">Need further help?</h3>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Check live shipping policies, track your order, or submit a return request directly.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/shipping"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Shipping Info
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/returns"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-xs font-semibold text-white"
              >
                Returns &amp; Refunds
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default FAQPage;
