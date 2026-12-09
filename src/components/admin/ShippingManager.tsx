import React, { useState, useEffect } from 'react';
import {
  Truck,
  Save,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Copy,
  Check,
} from 'lucide-react';
import { useShipping } from '../../contexts/ShippingContext';
import { isSupabaseConfigured } from '../../services/supabase';
import {
  deriveLocationsFromPincodes,
  getPincodeLocationLabel,
  getPincodeValidationError,
  isValidPincode,
} from '../../utils/shipping';

const STORE_SETTINGS_SQL = `CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Read Access for Store Settings" ON public.store_settings FOR SELECT USING (true);
CREATE POLICY "Allow All Modifications for Store Settings" ON public.store_settings FOR ALL USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings;`;

const ShippingManager: React.FC = () => {
  const { shippingConfig, cloudSynced, updateShippingConfig } = useShipping();

  const [standardFee, setStandardFee] = useState<number>(shippingConfig.standardFee);
  const [freeShippingEnabled, setFreeShippingEnabled] = useState<boolean>(
    shippingConfig.freeShippingEnabled
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(
    shippingConfig.freeShippingThreshold
  );
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState<string>(
    shippingConfig.estimatedDeliveryDays
  );
  const [expressAvailable, setExpressAvailable] = useState<boolean>(
    shippingConfig.expressAvailable
  );
  const [expressFee, setExpressFee] = useState<number>(shippingConfig.expressFee);
  const [expressDeliveryDays, setExpressDeliveryDays] = useState<string>(
    shippingConfig.expressDeliveryDays
  );
  const [locations, setLocations] = useState<string[]>(shippingConfig.serviceableLocations);
  const [newLocation, setNewLocation] = useState('');
  const [supportedPincodes, setSupportedPincodes] = useState<string[]>(
    shippingConfig.supportedPincodes || []
  );
  const [newPincodeInput, setNewPincodeInput] = useState('');
  const [pincodeError, setPincodeError] = useState('');
  const [expressPincodes, setExpressPincodes] = useState<string[]>(
    shippingConfig.expressPincodes || []
  );
  const [newExpressPincodeInput, setNewExpressPincodeInput] = useState('');
  const [policySummary, setPolicySummary] = useState<string>(shippingConfig.policySummary);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    setStandardFee(shippingConfig.standardFee);
    setFreeShippingEnabled(shippingConfig.freeShippingEnabled);
    setFreeShippingThreshold(shippingConfig.freeShippingThreshold);
    setEstimatedDeliveryDays(shippingConfig.estimatedDeliveryDays);
    setExpressAvailable(shippingConfig.expressAvailable);
    setExpressFee(shippingConfig.expressFee);
    setExpressDeliveryDays(shippingConfig.expressDeliveryDays);
    setLocations(shippingConfig.serviceableLocations);
    setSupportedPincodes(shippingConfig.supportedPincodes || []);
    setExpressPincodes(shippingConfig.expressPincodes || []);
    setPolicySummary(shippingConfig.policySummary);
  }, [shippingConfig]);

  const handleAddLocation = () => {
    const trimmed = newLocation.trim();
    if (!trimmed) return;
    if (!locations.includes(trimmed)) {
      setLocations((prev) => [...prev, trimmed]);
    }
    setNewLocation('');
  };

  const handleRemoveLocation = (idx: number) => {
    setLocations((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddPincodes = () => {
    const tokens = newPincodeInput
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const validTokens = tokens.filter(isValidPincode);
    const invalidTokens = tokens.filter((t) => !isValidPincode(t));

    if (invalidTokens.length > 0) {
      const hasSixDigitInvalid = invalidTokens.some((t) => /^\d{6}$/.test(t));
      setPincodeError(
        hasSixDigitInvalid
          ? `Invalid PIN code(s): ${invalidTokens.join(', ')}. PIN codes must be valid 6-digit Indian PIN codes (cannot start with 0).`
          : `Invalid PIN code format: ${invalidTokens.join(', ')}. Enter valid 6-digit PIN codes.`
      );
    } else {
      setPincodeError('');
    }

    if (validTokens.length > 0) {
      const nextPins = Array.from(new Set([...supportedPincodes, ...validTokens]));
      setSupportedPincodes(nextPins);
      setLocations(deriveLocationsFromPincodes(nextPins, shippingConfig.pincodeLocations).map((g) => g.location));
      setNewPincodeInput('');
    }
  };

  const handleRemovePincode = (pin: string) => {
    const nextPins = supportedPincodes.filter((p) => p !== pin);
    setSupportedPincodes(nextPins);
    setExpressPincodes((prev) => prev.filter((p) => p !== pin));
    setLocations(deriveLocationsFromPincodes(nextPins, shippingConfig.pincodeLocations).map((g) => g.location));
  };

  const handleAddExpressPincodes = () => {
    const tokens = newExpressPincodeInput
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const validTokens = tokens.filter(isValidPincode);
    const invalidTokens = tokens.filter((t) => Boolean(getPincodeValidationError(t)));
    if (invalidTokens.length > 0) {
      setPincodeError(`Invalid Express PIN code(s): ${invalidTokens.join(', ')}`);
    } else {
      setPincodeError('');
    }
    if (validTokens.length === 0) return;

    const nextPins = Array.from(new Set([...supportedPincodes, ...validTokens]));
    setSupportedPincodes(nextPins);
    setExpressPincodes((prev) => Array.from(new Set([...prev, ...validTokens])));
    setLocations(deriveLocationsFromPincodes(nextPins, shippingConfig.pincodeLocations).map((g) => g.location));
    setNewExpressPincodeInput('');
  };

  const handleRemoveExpressPincode = (pin: string) => {
    setExpressPincodes((prev) => prev.filter((p) => p !== pin));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    try {
      const synced = await updateShippingConfig({
        standardFee: Math.max(0, Number(standardFee) || 0),
        freeShippingEnabled,
        freeShippingThreshold: Math.max(0, Number(freeShippingThreshold) || 0),
        estimatedDeliveryDays: estimatedDeliveryDays.trim() || '4–6 business days',
        expressAvailable,
        expressFee: Math.max(0, Number(expressFee) || 0),
        expressDeliveryDays: expressDeliveryDays.trim() || '1–2 business days',
        serviceableLocations: locations,
        supportedPincodes,
        expressPincodes,
        policySummary: policySummary.trim(),
      });

      if (synced) {
        setStatusMessage({
          type: 'success',
          text: 'Shipping charges & delivery settings saved to Cloud Database and updated across Cart, Checkout, and Shipping Info!',
        });
      } else {
        setStatusMessage({
          type: 'info',
          text: isSupabaseConfigured()
            ? 'Shipping settings applied on this browser! To sync shipping fees across other phones/computers too, run the store_settings SQL table below in Supabase.'
            : 'Shipping settings saved locally and updated across Cart, Checkout, and Shipping Info!',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(STORE_SETTINGS_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Truck className="w-6 h-6 text-green-700" />
          Shipping &amp; Delivery Management
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Changes here automatically update Cart totals, Checkout calculations, Shipping Info, and FAQ.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-6">
        {/* Charges Section */}
        <div>
          <h2 className="text-base font-semibold text-gray-900 mb-4">Shipping Charges</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                Standard Shipping Charge (₹)
              </label>
              <input
                type="number"
                min={0}
                value={standardFee}
                onChange={(e) => setStandardFee(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-green-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                Estimated Delivery Time
              </label>
              <input
                type="text"
                value={estimatedDeliveryDays}
                onChange={(e) => setEstimatedDeliveryDays(e.target.value)}
                placeholder="e.g. 4–6 business days"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-green-600 outline-none"
              />
            </div>
          </div>

          <div className="mt-4 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={freeShippingEnabled}
                onChange={(e) => setFreeShippingEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-green-700 focus:ring-green-600"
              />
              <span className="text-sm font-medium text-gray-800">
                Offer Free Shipping above a minimum subtotal
              </span>
            </label>

            {freeShippingEnabled && (
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Free Shipping Minimum Order (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={freeShippingThreshold}
                  onChange={(e) => setFreeShippingThreshold(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-green-600 outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Express Delivery Option */}
        <div className="pt-4 border-t border-gray-100">
          <label className="inline-flex items-center gap-2.5 cursor-pointer mb-3">
            <input
              type="checkbox"
              checked={expressAvailable}
              onChange={(e) => setExpressAvailable(e.target.checked)}
              className="w-4 h-4 rounded text-green-700 focus:ring-green-600"
            />
            <span className="text-sm font-semibold text-gray-800">
              Show Express Metro Delivery Option on Shipping Info Page
            </span>
          </label>

          {expressAvailable && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Express Delivery Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={expressFee}
                    onChange={(e) => setExpressFee(Number(e.target.value))}
                    className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Express Delivery Timeframe
                  </label>
                  <input
                    type="text"
                    value={expressDeliveryDays}
                    onChange={(e) => setExpressDeliveryDays(e.target.value)}
                    className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none"
                  />
                </div>
              </div>

              {/* Optional Express-specific PIN codes */}
              <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                <p className="text-xs font-semibold text-gray-700">
                  Express-Eligible PIN Codes{' '}
                  <span className="font-normal text-gray-500">
                    (leave empty to allow Express for all supported PIN codes)
                  </span>
                </p>
                {expressPincodes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {expressPincodes.map((pin) => (
                      <span
                        key={pin}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-mono text-xs"
                      >
                        {pin}
                        <button
                          type="button"
                          onClick={() => handleRemoveExpressPincode(pin)}
                          className="text-amber-700 hover:text-red-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newExpressPincodeInput}
                    onChange={(e) => setNewExpressPincodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddExpressPincodes();
                      }
                    }}
                    placeholder="Optional: restrict Express to specific 6-digit PINs (comma separated)"
                    className="flex-1 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddExpressPincodes}
                    className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg text-xs font-semibold text-gray-700"
                  >
                    Add Express PIN
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Supported 6-Digit PIN Codes */}
        <div className="pt-4 border-t border-gray-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <label className="block text-sm font-semibold text-gray-900">
                Supported 6-Digit PIN Codes ({supportedPincodes.length})
              </label>
              <p className="text-xs text-gray-500 mt-0.5">
                Customers outside these PIN codes are blocked from placing orders at Checkout.
              </p>
            </div>
            {supportedPincodes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSupportedPincodes([]);
                  setExpressPincodes([]);
                }}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold"
              >
                Clear All
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-gray-50 rounded-xl border border-gray-200">
            {supportedPincodes.length === 0 ? (
              <span className="text-xs text-rose-600 p-1">
                No supported PIN codes configured — all checkout orders will be blocked until you add at least one PIN code.
              </span>
            ) : (
              supportedPincodes.map((pin) => (
                <span
                  key={pin}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-gray-800 text-xs font-semibold border border-gray-300"
                >
                  <span className="font-mono">{pin}</span>
                  <span className="text-[10px] font-normal text-gray-500">
                    ({getPincodeLocationLabel(pin, shippingConfig.pincodeLocations)})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemovePincode(pin)}
                    className="text-gray-400 hover:text-red-600"
                    aria-label={`Remove PIN ${pin}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newPincodeInput}
              onChange={(e) => {
                setNewPincodeInput(e.target.value);
                if (pincodeError) setPincodeError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPincodes();
                }
              }}
              placeholder="Add 6-digit PIN codes (single or comma-separated, e.g. 560001, 400002)"
              className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-green-600"
            />
            <button
              type="button"
              onClick={handleAddPincodes}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-xl text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add PIN Code(s)
            </button>
          </div>

          {pincodeError && <p className="text-xs text-rose-600 font-medium">{pincodeError}</p>}
        </div>

        {/* Delivery Locations */}
        <div className="pt-4 border-t border-gray-100 space-y-3">
          <label className="block text-sm font-semibold text-gray-900 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-green-700" />
            Serviceable Delivery Locations
          </label>

          <div className="flex flex-wrap gap-2">
            {locations.map((loc, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-50 text-green-900 text-xs font-medium border border-green-200"
              >
                {loc}
                <button
                  type="button"
                  onClick={() => handleRemoveLocation(idx)}
                  className="text-green-700 hover:text-red-600"
                  aria-label={`Remove ${loc}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLocation();
                }
              }}
              placeholder="Add city or delivery zone (e.g., Kochi, Chandigarh)..."
              className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:bg-white focus:ring-2 focus:ring-green-600"
            />
            <button
              type="button"
              onClick={handleAddLocation}
              className="inline-flex items-center gap-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>

        {/* Policy Text */}
        <div className="pt-4 border-t border-gray-100">
          <label className="block text-sm font-semibold text-gray-900 mb-1.5">
            Shipping &amp; Packaging Policy
          </label>
          <textarea
            rows={3}
            value={policySummary}
            onChange={(e) => setPolicySummary(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-green-600 outline-none"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-green-800 hover:bg-green-900 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Shipping Settings'}</span>
          </button>
        </div>
      </form>

      {/* Optional Supabase Table Helper if store_settings table hasn't been created yet */}
      {isSupabaseConfigured() && !cloudSynced && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-amber-900">
              Enable Multi-Device Cloud Sync for Shipping Settings
            </h3>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'Copied SQL!' : 'Copy SQL'}</span>
            </button>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            Run this once in your Supabase SQL Editor so Shipping Charge updates sync across all customer phones and browsers automatically:
          </p>
          <pre className="text-[11px] bg-white border border-amber-200 rounded-xl p-3 overflow-x-auto text-gray-700">
            {STORE_SETTINGS_SQL}
          </pre>
        </div>
      )}
    </div>
  );
};

export default ShippingManager;
