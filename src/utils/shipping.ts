import { DeliveryMethod, ShippingConfig } from '../types';

export function normalizePincode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}

export function isValidPincode(pincode: string): boolean {
  return /^\d{6}$/.test(pincode.trim());
}

/**
 * Parse strings like "4–6 business days", "1-2 days", "3 business days" into min/max bounds.
 */
export function parseDeliveryDayBounds(timeframe: string): { minDays: number; maxDays: number } {
  const numbers = (timeframe || '').match(/\d+/g)?.map(Number).filter((n) => !isNaN(n) && n >= 0) || [];
  if (numbers.length === 0) {
    return { minDays: 4, maxDays: 6 };
  }
  if (numbers.length === 1) {
    return { minDays: numbers[0], maxDays: numbers[0] };
  }
  const minDays = Math.min(numbers[0], numbers[1]);
  const maxDays = Math.max(numbers[0], numbers[1]);
  return { minDays, maxDays };
}

/**
 * Add N business days (skipping Saturdays & Sundays) to a starting date.
 */
export function addBusinessDays(startDate: Date, businessDays: number): Date {
  const result = new Date(startDate);
  if (businessDays <= 0) return result;
  let added = 0;
  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) {
      added++;
    }
  }
  return result;
}

/**
 * Format an exact estimated delivery calendar window from a business-day timeframe string.
 * Example: "Mon, 14 Dec – Wed, 16 Dec 2026"
 */
export function formatEstimatedDeliveryWindow(
  timeframe: string,
  fromDate: Date = new Date()
): string {
  const { minDays, maxDays } = parseDeliveryDayBounds(timeframe);
  const start = addBusinessDays(fromDate, minDays);
  const end = addBusinessDays(fromDate, maxDays);

  const fmtShort = (d: Date) =>
    d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtFull = (d: Date) =>
    d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  if (minDays === maxDays) {
    return fmtFull(start);
  }
  return `${fmtShort(start)} – ${fmtFull(end)}`;
}

export interface PincodeCheckResult {
  pincode: string;
  validFormat: boolean;
  supported: boolean;
  expressSupported: boolean;
  standardEstimate: string;
  expressEstimate: string;
}

export function evaluatePincodeDelivery(
  rawPincode: string,
  config: ShippingConfig
): PincodeCheckResult {
  const pincode = rawPincode.trim();
  const validFormat = isValidPincode(pincode);
  const supportedList = config.supportedPincodes || [];
  const supported = validFormat && supportedList.includes(pincode);

  const expressList = config.expressPincodes || [];
  const expressSupported =
    supported &&
    config.expressAvailable &&
    (expressList.length === 0 || expressList.includes(pincode));

  return {
    pincode,
    validFormat,
    supported,
    expressSupported,
    standardEstimate: formatEstimatedDeliveryWindow(config.estimatedDeliveryDays),
    expressEstimate: formatEstimatedDeliveryWindow(config.expressDeliveryDays),
  };
}

export function getDeliveryMethodLabel(method?: DeliveryMethod | string): string {
  if (method === 'express') return 'Express Delivery';
  return 'Standard Delivery';
}
