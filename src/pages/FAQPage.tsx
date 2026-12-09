import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Search, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import Layout from '../components/layout/Layout';
import { useShipping } from '../contexts/ShippingContext';
import { formatPrice } from '../utils/format';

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
  const { shippingConfig } = useShipping();
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>('order-1');

  const faqItems: FaqItem[] = useMemo(() => {
    const shippingSummary = shippingConfig.freeShippingEnabled
      ? `Standard shipping is ${formatPrice(
          shippingConfig.standardFee
        )}, and orders of ${formatPrice(shippingConfig.freeShippingThreshold)} or more qualify for FREE shipping.`
      : `Standard shipping is a flat ${formatPrice(shippingConfig.standardFee)} across all orders.`;

    return [
      {
        id: 'order-1',
        category: 'Orders',
        question: 'How do I place an order on AVARNA Plant Store?',
        answer:
          'Browse any plant in Shop or click a plant card to inspect its details, add your chosen quantity to Cart, sign in, select or enter your delivery address, choose a payment method, and confirm your order. You will immediately receive an Order ID that can be tracked in My Orders.',
      },
      {
        id: 'order-2',
        category: 'Orders',
        question: 'Where can I view and track my placed orders?',
        answer:
          'Open My Orders from your account menu (or visit /orders). You can also look up live fulfillment status using your Order ID on our Shipping Information page.',
      },
      {
        id: 'payment-1',
        category: 'Payments',
        question: 'What payment methods are accepted?',
        answer:
          'We support Cash on Delivery (COD), UPI (Google Pay, PhonePe, Paytm), and Credit/Debit Cards at checkout. A 5% GST applies to order totals.',
      },
      {
        id: 'payment-2',
        category: 'Payments',
        question: 'Why does Cash on Delivery show Payment Status as Pending?',
        answer:
          'For Cash on Delivery orders, payment status stays Pending until cash is collected at delivery and confirmed by our team. Online UPI and Card orders are recorded as Completed immediately upon checkout.',
      },
      {
        id: 'delivery-1',
        category: 'Delivery',
        question: 'How much are the shipping charges?',
        answer: `${shippingSummary} Shipping charges update dynamically inside your Cart and Checkout summary before you place an order.`,
      },
      {
        id: 'delivery-2',
        category: 'Delivery',
        question: 'How long does delivery take and how are live plants packed?',
        answer: `Estimated standard delivery time is ${shippingConfig.estimatedDeliveryDays}. ${shippingConfig.policySummary}`,
      },
      {
        id: 'delivery-3',
        category: 'Delivery',
        question: 'Which locations do you deliver to?',
        answer: `We currently deliver across: ${shippingConfig.serviceableLocations.join(', ')}.`,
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
        question: 'When can I request a return or refund?',
        answer:
          'If a live plant arrives damaged, wilted beyond recovery, or wrong, raise a request within 48 hours of delivery. Pots, planters, and accessories can be returned within 7 days of delivery if defective or damaged.',
      },
      {
        id: 'return-2',
        category: 'Returns & Refunds',
        question: 'How do I submit and track a Return & Refund request?',
        answer:
          'Visit our Returns & Refunds page (/returns) or click "Request Return / Refund" on any order in My Orders. Once submitted, you can track whether our Admin team has Approved, Rejected, or Processed your Refund in real time.',
      },
    ];
  }, [shippingConfig]);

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
