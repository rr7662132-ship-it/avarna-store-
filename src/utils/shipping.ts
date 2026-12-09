import { DeliveryMethod, ShippingConfig } from '../types';

export function normalizePincode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}

/**
 * Valid Indian 6-digit PIN codes cannot start with 0 (e.g. 000000, 012345 are invalid).
 */
export function isValidPincode(pincode: string): boolean {
  const clean = pincode.trim();
  return /^[1-9]\d{5}$/.test(clean);
}

/**
 * Returns a specific warning message for invalid PIN inputs, or null when valid.
 * Distinguishes malformed/impossible PINs like 000000 ("Invalid PIN code")
 * from incomplete entries (< 6 digits).
 */
export function getPincodeValidationError(rawPincode: string): string | null {
  const clean = rawPincode.trim();
  if (!clean) return 'PIN code is required.';
  if (!/^\d+$/.test(clean)) return 'Invalid PIN code. Only digits are allowed.';
  if (clean.length < 6) return 'Please enter a complete 6-digit PIN code.';
  if (clean.length > 6 || !/^[1-9]\d{5}$/.test(clean)) {
    return 'Invalid PIN code. Please enter a valid 6-digit PIN code (cannot start with 0).';
  }
  return null;
}

export const KNOWN_PINCODE_LOCATIONS: Record<string, string> = {
  '400001': 'Mumbai',
  '400050': 'Mumbai',
  '400703': 'Navi Mumbai',
  '110001': 'Delhi',
  '122001': 'Gurugram',
  '201301': 'Noida',
  '560001': 'Bengaluru',
  '560034': 'Bengaluru',
  '570001': 'Mysuru',
  '575001': 'Mangaluru',
  '500001': 'Hyderabad',
  '600001': 'Chennai',
  '641001': 'Coimbatore',
  '682001': 'Kochi',
  '411001': 'Pune',
  '440001': 'Nagpur',
  '700001': 'Kolkata',
  '380001': 'Ahmedabad',
  '395001': 'Surat',
  '302001': 'Jaipur',
  '226001': 'Lucknow',
  '160001': 'Chandigarh',
  '462001': 'Bhopal',
  '452001': 'Indore',
  '800001': 'Patna',
  '751001': 'Bhubaneswar',
};

const PREFIX3_CITY_MAP: Record<string, string> = {
  '110': 'Delhi',
  '122': 'Gurugram',
  '160': 'Chandigarh',
  '201': 'Noida',
  '226': 'Lucknow',
  '302': 'Jaipur',
  '380': 'Ahmedabad',
  '395': 'Surat',
  '400': 'Mumbai',
  '411': 'Pune',
  '440': 'Nagpur',
  '452': 'Indore',
  '462': 'Bhopal',
  '500': 'Hyderabad',
  '530': 'Visakhapatnam',
  '560': 'Bengaluru',
  '570': 'Mysuru',
  '575': 'Mangaluru',
  '580': 'Hubballi',
  '600': 'Chennai',
  '641': 'Coimbatore',
  '682': 'Kochi',
  '695': 'Thiruvananthapuram',
  '700': 'Kolkata',
  '751': 'Bhubaneswar',
  '800': 'Patna',
};

const PREFIX_REGION_MAP: Record<string, string> = {
  '11': 'Delhi',
  '12': 'Gurugram / Haryana NCR',
  '13': 'Haryana',
  '14': 'Punjab',
  '16': 'Chandigarh',
  '20': 'Noida / NCR',
  '22': 'Lucknow / Uttar Pradesh',
  '30': 'Jaipur / Rajasthan',
  '38': 'Ahmedabad / Gujarat',
  '39': 'Surat / Gujarat',
  '40': 'Mumbai Metropolitan',
  '41': 'Pune / Maharashtra',
  '44': 'Nagpur / Vidarbha',
  '45': 'Indore / Madhya Pradesh',
  '46': 'Bhopal / Madhya Pradesh',
  '50': 'Hyderabad / Telangana',
  '53': 'Visakhapatnam / Andhra Pradesh',
  '56': 'Bengaluru / Karnataka',
  '57': 'Mysuru & Coastal Karnataka',
  '58': 'North Karnataka',
  '60': 'Chennai / Tamil Nadu',
  '64': 'Coimbatore / Tamil Nadu',
  '67': 'Kozhikode / Kerala',
  '68': 'Kochi / Kerala',
  '69': 'Thiruvananthapuram / Kerala',
  '70': 'Kolkata / West Bengal',
  '75': 'Bhubaneswar / Odisha',
  '80': 'Patna / Bihar',
};

export function getPincodeLocationLabel(
  pincode: string,
  customMap?: Record<string, string>
): string {
  const clean = pincode.trim();
  const custom = customMap?.[clean]?.trim();
  if (custom) return custom;
  if (KNOWN_PINCODE_LOCATIONS[clean]) return KNOWN_PINCODE_LOCATIONS[clean];
  const prefix3 = clean.slice(0, 3);
  if (PREFIX3_CITY_MAP[prefix3]) return PREFIX3_CITY_MAP[prefix3];
  const prefix2 = clean.slice(0, 2);
  if (PREFIX_REGION_MAP[prefix2]) return PREFIX_REGION_MAP[prefix2];
  return `PIN ${clean}`;
}

export interface ServiceLocationGroup {
  location: string;
  pincodes: string[];
}

/**
 * Derive advertised delivery location groups directly from actual supported PIN codes
 * so advertised cities always match serviceable PIN codes 1-to-1.
 */
export function deriveLocationsFromPincodes(
  supportedPincodes: string[],
  customMap?: Record<string, string>
): ServiceLocationGroup[] {
  const groups = new Map<string, string[]>();
  for (const rawPin of supportedPincodes || []) {
    const pin = rawPin.trim();
    if (!isValidPincode(pin)) continue;
    const loc = getPincodeLocationLabel(pin, customMap);
    const existing = groups.get(loc) || [];
    if (!existing.includes(pin)) {
      groups.set(loc, [...existing, pin]);
    }
  }
  return Array.from(groups.entries()).map(([location, pincodes]) => ({
    location,
    pincodes,
  }));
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

export function deriveExpressLocationsFromPincodes(
  expressPincodes: string[],
  supportedPincodes: string[],
  customMap?: Record<string, string>
): ServiceLocationGroup[] {
  const validExpressPins = (expressPincodes || []).filter(
    (pin) => isValidPincode(pin) && (supportedPincodes || []).includes(pin)
  );
  return deriveLocationsFromPincodes(validExpressPins, customMap);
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
  invalidReason?: string;
  supported: boolean;
  expressSupported: boolean;
  locationLabel?: string;
  standardEstimate: string;
  expressEstimate: string;
}

export function evaluatePincodeDelivery(
  rawPincode: string,
  config: ShippingConfig
): PincodeCheckResult {
  const pincode = rawPincode.trim();
  const validationError = getPincodeValidationError(pincode);
  const validFormat = validationError === null;
  const supportedList = config.supportedPincodes || [];
  const supported = validFormat && supportedList.includes(pincode);

  const expressList = config.expressPincodes || [];
  // Do NOT assume all supported PIN codes are Express-eligible when expressList is empty
  const expressSupported =
    supported && config.expressAvailable && expressList.includes(pincode);

  return {
    pincode,
    validFormat,
    invalidReason: validationError || undefined,
    supported,
    expressSupported,
    locationLabel: supported ? getPincodeLocationLabel(pincode, config.pincodeLocations) : undefined,
    standardEstimate: formatEstimatedDeliveryWindow(config.estimatedDeliveryDays),
    expressEstimate: formatEstimatedDeliveryWindow(config.expressDeliveryDays),
  };
}

export function getDeliveryMethodLabel(method?: DeliveryMethod | string): string {
  if (method === 'express') return 'Express Delivery';
  return 'Standard Delivery';
}
