import React, { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, XCircle, Truck, Zap, Search, AlertTriangle } from 'lucide-react';
import { useShipping } from '../../contexts/ShippingContext';
import { formatPrice } from '../../utils/format';
import { normalizePincode, PincodeCheckResult } from '../../utils/shipping';

interface PincodeCheckerProps {
  initialPincode?: string;
  subtotal?: number;
  compact?: boolean;
  onResultChange?: (result: PincodeCheckResult | null) => void;
}

const PincodeChecker: React.FC<PincodeCheckerProps> = ({
  initialPincode = '',
  subtotal = 0,
  compact = false,
  onResultChange,
}) => {
  const { shippingConfig, checkPincode, calculateShippingFee } = useShipping();
  const [inputPin, setInputPin] = useState(normalizePincode(initialPincode));
  const [result, setResult] = useState<PincodeCheckResult | null>(() => {
    const clean = normalizePincode(initialPincode);
    return clean.length === 6 ? checkPincode(clean) : null;
  });
  const [touched, setTouched] = useState(false);

  // Sync automatically if initialPincode changes externally (e.g., saved address switch)
  useEffect(() => {
    const clean = normalizePincode(initialPincode);
    if (clean) {
      setInputPin(clean);
      if (clean.length === 6) {
        const res = checkPincode(clean);
        setResult(res);
        setTouched(true);
        onResultChange?.(res);
      } else {
        setResult(null);
        onResultChange?.(null);
      }
    }
  }, [initialPincode, checkPincode, onResultChange]);

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    const clean = normalizePincode(inputPin);
    setInputPin(clean);
    const res = checkPincode(clean);
    setResult(res);
    onResultChange?.(res);
  };

  const handleInputChange = (val: string) => {
    const clean = normalizePincode(val);
    setInputPin(clean);
    if (clean.length === 6) {
      const res = checkPincode(clean);
      setResult(res);
      setTouched(true);
      onResultChange?.(res);
    } else {
      setResult(null);
      onResultChange?.(null);
    }
  };

  const standardFee =
    subtotal > 0
      ? calculateShippingFee(subtotal, 'standard')
      : shippingConfig.standardFee;

  return (
    <div
      className={`rounded-2xl border border-gray-200 bg-white ${
        compact ? 'p-4' : 'p-5 sm:p-6 shadow-sm'
      } space-y-3`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-forest-600 flex-shrink-0" />
          <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
            Check 6-Digit PIN Code Delivery Availability
          </h3>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={inputPin}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder="Enter 6-digit PIN code (e.g. 400001)"
            className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:bg-white focus:ring-2 focus:ring-forest-600 outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => handleCheck()}
          className="px-5 py-2.5 bg-forest-700 hover:bg-forest-800 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
        >
          Check PIN Code
        </button>
      </div>

      {touched && inputPin.length > 0 && inputPin.length < 6 && (
        <p className="text-xs text-rose-600 font-medium">
          Please enter a complete 6-digit PIN code.
        </p>
      )}

      {result && !result.validFormat && inputPin.length === 6 && (
        <div className="rounded-xl p-3.5 border bg-amber-50 border-amber-200 text-amber-900 text-xs sm:text-sm space-y-1">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>Invalid PIN code</span>
          </div>
          <p className="text-xs text-amber-800">
            {result.invalidReason ||
              `PIN code "${result.pincode}" is not a valid Indian postal PIN code.`}
          </p>
        </div>
      )}

      {result && result.validFormat && (
        <div
          className={`rounded-xl p-3.5 border text-xs sm:text-sm ${
            result.supported
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {result.supported ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>
                  Delivery available to PIN code {result.pincode}
                  {result.locationLabel ? ` (${result.locationLabel})` : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                <div className="bg-white/80 rounded-lg p-2.5 border border-emerald-100">
                  <div className="flex items-center justify-between font-semibold text-gray-900">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-forest-600" />
                      Standard Delivery
                    </span>
                    <span className="text-forest-800">
                      {standardFee === 0 ? 'FREE' : formatPrice(standardFee)}
                    </span>
                  </div>
                  <p className="text-gray-600 mt-1">
                    Est. delivery: <strong>{result.standardEstimate}</strong> ({shippingConfig.estimatedDeliveryDays})
                  </p>
                </div>

                {result.expressSupported ? (
                  <div className="bg-white/80 rounded-lg p-2.5 border border-emerald-100">
                    <div className="flex items-center justify-between font-semibold text-gray-900">
                      <span className="inline-flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        Express Delivery
                      </span>
                      <span className="text-forest-800">
                        {formatPrice(shippingConfig.expressFee)}
                      </span>
                    </div>
                    <p className="text-gray-600 mt-1">
                      Est. delivery: <strong>{result.expressEstimate}</strong> ({shippingConfig.expressDeliveryDays})
                    </p>
                  </div>
                ) : (
                  <div className="bg-white/60 rounded-lg p-2.5 border border-gray-200 text-gray-500 flex items-center">
                    Express delivery is unavailable for PIN {result.pincode} (Standard delivery available).
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-semibold text-rose-800">
                <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>Sorry, delivery is not available to PIN code {result.pincode}.</span>
              </div>
              <p className="text-xs text-rose-700">
                Please enter a supported delivery PIN code ({shippingConfig.supportedPincodes.length} PIN codes currently supported).
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PincodeChecker;
