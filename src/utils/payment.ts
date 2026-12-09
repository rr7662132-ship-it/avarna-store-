/**
 * Payment availability & verification configuration.
 * Online gateways (UPI / Card) are disabled until real payment gateway integration is added.
 */
export const ONLINE_PAYMENTS_ENABLED = false;

export type PaymentMethodId = 'cod' | 'upi' | 'card';

export interface PaymentOptionConfig {
  id: PaymentMethodId;
  label: string;
  description: string;
  enabled: boolean;
  badge?: string;
}

export const PAYMENT_OPTIONS: PaymentOptionConfig[] = [
  {
    id: 'cod',
    label: 'Cash on Delivery (COD)',
    description: 'Pay in cash when your plants arrive at your doorstep.',
    enabled: true,
  },
  {
    id: 'upi',
    label: 'UPI (Google Pay, PhonePe, Paytm)',
    description: 'Online payment gateway integration is currently in progress.',
    enabled: ONLINE_PAYMENTS_ENABLED,
    badge: ONLINE_PAYMENTS_ENABLED ? undefined : 'Coming Soon',
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    description: 'Visa, Mastercard & RuPay gateway integration is currently in progress.',
    enabled: ONLINE_PAYMENTS_ENABLED,
    badge: ONLINE_PAYMENTS_ENABLED ? undefined : 'Coming Soon',
  },
];

export function isPaymentMethodAvailable(method?: string): boolean {
  const clean = (method || '').trim().toLowerCase();
  if (!clean) return false;
  if (clean === 'cod') return true;
  if (clean === 'upi' || clean === 'card') {
    return ONLINE_PAYMENTS_ENABLED;
  }
  return false;
}

export function getPaymentMethodDisplayLabel(method?: string): string {
  switch ((method || '').toLowerCase()) {
    case 'cod':
      return 'Cash on Delivery';
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Credit / Debit Card';
    default:
      return method || 'Cash on Delivery';
  }
}
