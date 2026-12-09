import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { DeliveryMethod, ShippingConfig } from '../types';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import {
  deriveExpressLocationsFromPincodes,
  deriveLocationsFromPincodes,
  evaluatePincodeDelivery,
  PincodeCheckResult,
  ServiceLocationGroup,
} from '../utils/shipping';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  getSupabaseShippingConfig,
  saveSupabaseShippingConfig,
} from '../services/supabase';

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  standardFee: 99,
  freeShippingThreshold: 999,
  freeShippingEnabled: true,
  estimatedDeliveryDays: '4–6 business days',
  expressAvailable: true,
  expressFee: 199,
  expressDeliveryDays: '1–2 business days',
  serviceableLocations: [
    'Mumbai & Navi Mumbai',
    'Delhi NCR (Delhi, Gurugram, Noida)',
    'Bengaluru',
    'Hyderabad',
    'Chennai',
    'Pune',
    'Kolkata',
    'Ahmedabad & Surat',
    'Jaipur & Lucknow',
  ],
  supportedPincodes: [
    '400001',
    '400050',
    '400703',
    '110001',
    '122001',
    '201301',
    '560001',
    '560034',
    '500001',
    '600001',
    '411001',
    '700001',
    '380001',
    '395001',
    '302001',
    '226001',
  ],
  expressPincodes: [
    '400001',
    '400050',
    '110001',
    '560001',
    '560034',
    '500001',
    '600001',
    '411001',
  ],
  pincodeLocations: {},
  policySummary:
    'Live plants are shipped in custom-engineered ventilated eco-boxes with coco-husk moisture wraps on Mondays through Fridays to avoid weekend transit delays.',
  updatedAt: new Date().toISOString(),
};

function mergeWithDefaults(partial?: Partial<ShippingConfig> | null): ShippingConfig {
  if (!partial) return DEFAULT_SHIPPING_CONFIG;
  const supportedPincodes = Array.isArray(partial.supportedPincodes)
    ? partial.supportedPincodes
    : DEFAULT_SHIPPING_CONFIG.supportedPincodes;
  const expressPincodes = Array.isArray(partial.expressPincodes)
    ? partial.expressPincodes
    : DEFAULT_SHIPPING_CONFIG.expressPincodes;
  const pincodeLocations = partial.pincodeLocations || DEFAULT_SHIPPING_CONFIG.pincodeLocations;
  const derivedLocations = deriveLocationsFromPincodes(supportedPincodes, pincodeLocations).map(
    (g) => g.location
  );

  return {
    ...DEFAULT_SHIPPING_CONFIG,
    ...partial,
    supportedPincodes,
    expressPincodes,
    pincodeLocations,
    serviceableLocations: derivedLocations,
  };
}

interface ShippingContextValue {
  shippingConfig: ShippingConfig;
  activeLocationGroups: ServiceLocationGroup[];
  expressLocationGroups: ServiceLocationGroup[];
  cloudSynced: boolean;
  loading: boolean;
  calculateShippingFee: (subtotal: number, method?: DeliveryMethod) => number;
  checkPincode: (pincode: string) => PincodeCheckResult;
  isPincodeSupported: (pincode: string) => boolean;
  isExpressSupportedForPincode: (pincode: string) => boolean;
  updateShippingConfig: (updates: Partial<ShippingConfig>) => Promise<boolean>;
  refreshShippingConfig: () => Promise<void>;
}

const ShippingContext = createContext<ShippingContextValue | undefined>(undefined);

export const ShippingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>(() => {
    const stored = loadFromStorage<Partial<ShippingConfig> | null>(STORAGE_KEYS.SHIPPING_CONFIG, null);
    return mergeWithDefaults(stored);
  });
  const [cloudSynced, setCloudSynced] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured());

  const refreshShippingConfig = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    try {
      const { config, tableAvailable } = await getSupabaseShippingConfig();
      setCloudSynced(tableAvailable);
      if (config) {
        const merged = mergeWithDefaults(config);
        setShippingConfig(merged);
        saveToStorage(STORAGE_KEYS.SHIPPING_CONFIG, merged);
      }
    } catch (err) {
      console.warn('Error refreshing shipping config:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshShippingConfig();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.SHIPPING_CONFIG && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Partial<ShippingConfig>;
          setShippingConfig(mergeWithDefaults(parsed));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorage);

    const client = getSupabaseClient();
    if (isSupabaseConfigured() && client) {
      const channel = client
        .channel('public:store_settings')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'store_settings' },
          () => {
            refreshShippingConfig();
          }
        )
        .subscribe();

      return () => {
        window.removeEventListener('storage', handleStorage);
        client.removeChannel(channel);
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshShippingConfig]);

  const calculateShippingFee = useCallback(
    (subtotal: number, method: DeliveryMethod = 'standard'): number => {
      if (subtotal <= 0) return 0;
      if (method === 'express' && shippingConfig.expressAvailable) {
        return Math.max(0, shippingConfig.expressFee);
      }
      if (
        shippingConfig.freeShippingEnabled &&
        subtotal >= shippingConfig.freeShippingThreshold
      ) {
        return 0;
      }
      return Math.max(0, shippingConfig.standardFee);
    },
    [shippingConfig]
  );

  const checkPincode = useCallback(
    (pincode: string): PincodeCheckResult => evaluatePincodeDelivery(pincode, shippingConfig),
    [shippingConfig]
  );

  const isPincodeSupported = useCallback(
    (pincode: string): boolean => evaluatePincodeDelivery(pincode, shippingConfig).supported,
    [shippingConfig]
  );

  const isExpressSupportedForPincode = useCallback(
    (pincode: string): boolean => evaluatePincodeDelivery(pincode, shippingConfig).expressSupported,
    [shippingConfig]
  );

  const updateShippingConfig = useCallback(
    async (updates: Partial<ShippingConfig>): Promise<boolean> => {
      const mergedPincodes = updates.supportedPincodes ?? shippingConfig.supportedPincodes;
      const mergedLocMap = updates.pincodeLocations ?? shippingConfig.pincodeLocations;
      const derivedLocations = deriveLocationsFromPincodes(mergedPincodes, mergedLocMap).map(
        (g) => g.location
      );

      const next: ShippingConfig = {
        ...shippingConfig,
        ...updates,
        supportedPincodes: mergedPincodes,
        pincodeLocations: mergedLocMap,
        serviceableLocations: derivedLocations,
        updatedAt: new Date().toISOString(),
      };
      setShippingConfig(next);
      saveToStorage(STORAGE_KEYS.SHIPPING_CONFIG, next);

      if (isSupabaseConfigured()) {
        const savedCloud = await saveSupabaseShippingConfig(next);
        setCloudSynced(savedCloud);
        return savedCloud;
      }
      return false;
    },
    [shippingConfig]
  );

  const activeLocationGroups = deriveLocationsFromPincodes(
    shippingConfig.supportedPincodes,
    shippingConfig.pincodeLocations
  );

  const expressLocationGroups = deriveExpressLocationsFromPincodes(
    shippingConfig.expressPincodes || [],
    shippingConfig.supportedPincodes,
    shippingConfig.pincodeLocations
  );

  return (
    <ShippingContext.Provider
      value={{
        shippingConfig,
        activeLocationGroups,
        expressLocationGroups,
        cloudSynced,
        loading,
        calculateShippingFee,
        checkPincode,
        isPincodeSupported,
        isExpressSupportedForPincode,
        updateShippingConfig,
        refreshShippingConfig,
      }}
    >
      {children}
    </ShippingContext.Provider>
  );
};

export function useShipping(): ShippingContextValue {
  const ctx = useContext(ShippingContext);
  if (!ctx) {
    throw new Error('useShipping must be used within a ShippingProvider');
  }
  return ctx;
}
