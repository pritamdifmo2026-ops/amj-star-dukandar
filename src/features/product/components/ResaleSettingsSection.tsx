import React from 'react';
import { Store, Plus, Trash2, Lock } from 'lucide-react';
import type { ResellerPriceTier, ResellerPaymentOption } from '../services/product.service';

export interface ResaleConfigValue {
  allowResale?: boolean;
  resellerMoq?: number;
  resellerMaxPrice?: number;
  resellerPriceTiers?: ResellerPriceTier[];
  resellerPaymentOptions?: ResellerPaymentOption[];
}

interface ResaleSettingsSectionProps {
  value: ResaleConfigValue;
  onChange: (patch: Partial<ResaleConfigValue>) => void;
  /** When false (e.g. VERIFIED ₹2,100 supplier), resale toggle is locked with upgrade notice. */
  canEnableResale: boolean;
  isAdmin?: boolean;
}

const PAYMENT_OPTIONS: { key: ResellerPaymentOption; label: string }[] = [
  { key: 'PREPAID', label: 'Prepaid (UPI / Bank)' },
  { key: 'COD', label: 'Cash on Delivery (COD)' },
  { key: 'ON_CREDIT', label: 'On Credit' },
];

export const ResaleSettingsSection: React.FC<ResaleSettingsSectionProps> = ({
  value,
  onChange,
  canEnableResale,
  isAdmin = false,
}) => {
  const tiers = value.resellerPriceTiers || [];
  const paymentOpts = value.resellerPaymentOptions || ['PREPAID', 'COD'];

  const addTier = () => {
    const last = tiers[tiers.length - 1];
    const nextMin = last ? (last.maxQty ? last.maxQty + 1 : last.minQty + 5) : (value.resellerMoq || 1);
    onChange({
      resellerPriceTiers: [...tiers, { minQty: nextMin, pricePerUnit: 0 }],
    });
  };

  const updateTier = (idx: number, patch: Partial<ResellerPriceTier>) => {
    const next = tiers.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    onChange({ resellerPriceTiers: next });
  };

  const removeTier = (idx: number) => {
    onChange({ resellerPriceTiers: tiers.filter((_, i) => i !== idx) });
  };

  const togglePayment = (opt: ResellerPaymentOption) => {
    const exists = paymentOpts.includes(opt);
    const next = exists ? paymentOpts.filter((o) => o !== opt) : [...paymentOpts, opt];
    onChange({ resellerPaymentOptions: next.length ? next : ['PREPAID'] });
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#eef2f6] p-6 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-start justify-between gap-4 flex-wrap pb-4 border-b border-[#f1f5f9]">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-[8px] bg-[#fff7ed] text-[#e65c00] flex items-center justify-center shrink-0">
            <Store size={18} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-[#0f172a] m-0">
              Dukaandar Reseller Settings
            </h3>
            <p className="text-xs text-[#64748b] m-0 mt-0.5">
              {isAdmin
                ? 'Admin override: configure whether this product is available on Dukaandar, MOQ, max retail cap, and quantity-range pricing.'
                : 'Make this product available to Dukaandar resellers with fixed quantity-range prices.'}
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(value.allowResale)}
            disabled={!canEnableResale && !value.allowResale}
            onChange={(e) => onChange({ allowResale: e.target.checked })}
            className="w-4 h-4 accent-[#e65c00] cursor-pointer disabled:opacity-50"
          />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#0f172a]">
            Available for Resale
          </span>
        </label>
      </div>

      {!canEnableResale && !isAdmin && (
        <div className="mt-4 p-3.5 rounded-[8px] bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
          <Lock size={15} className="shrink-0 text-amber-700" />
          <span>
            Reseller (Dukaandar) listing is available on <strong>SME TrustSEAL Gamma (₹21,000)</strong> and{' '}
            <strong>Beta (₹51,000)</strong> plans. Upgrade your plan in Settings to enable resale.
          </span>
        </div>
      )}

      {(value.allowResale || isAdmin) && (
        <div className="mt-5 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#94a3b8] tracking-wider mb-1.5">
                Reseller MOQ (Min Qty)
              </label>
              <input
                type="number"
                min={1}
                value={value.resellerMoq ?? 1}
                onChange={(e) => onChange({ resellerMoq: Math.max(1, Number(e.target.value) || 1) })}
                className="w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2 text-sm text-[#1e293b] outline-none focus:border-primary"
              />
              <span className="text-[11px] text-[#64748b] mt-1 block">
                Set 1 for single-piece procurement, or higher for MOQ.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#94a3b8] tracking-wider mb-1.5">
                Max Reseller Selling Price (₹)
              </label>
              <input
                type="number"
                min={0}
                value={value.resellerMaxPrice ?? ''}
                placeholder="Optional ceiling price"
                onChange={(e) =>
                  onChange({
                    resellerMaxPrice: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2 text-sm text-[#1e293b] outline-none focus:border-primary"
              />
              <span className="text-[11px] text-[#64748b] mt-1 block">
                Maximum price a reseller can charge end-buyers on Dukaandar.
              </span>
            </div>
          </div>

          {/* Quantity-Range Price Slabs */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase text-[#94a3b8] tracking-wider m-0">
                Reseller Quantity-Range Price Slabs (₹ / unit)
              </label>
              <button
                type="button"
                onClick={addTier}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#f8fafc] border border-[#e2e8f0] text-xs font-bold text-[#0f172a] hover:border-[#cbd5e1] cursor-pointer"
              >
                <Plus size={13} /> Add Range
              </button>
            </div>

            {tiers.length === 0 ? (
              <p className="text-xs text-[#64748b] bg-[#f8fafc] border border-dashed border-[#e2e8f0] rounded-[8px] p-3 m-0">
                No quantity slabs added yet. Click <strong>Add Range</strong> to set tiered reseller rates (e.g., 1–5 pcs at ₹500, 6–20 pcs at ₹450).
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {tiers.map((tier, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_1.2fr_auto] gap-2 items-center">
                    <input
                      type="number"
                      min={1}
                      placeholder="Min Qty"
                      value={tier.minQty}
                      onChange={(e) => updateTier(idx, { minQty: Math.max(1, Number(e.target.value) || 1) })}
                      className="border border-[#e2e8f0] rounded-[8px] px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Max Qty (blank = +)"
                      value={tier.maxQty ?? ''}
                      onChange={(e) =>
                        updateTier(idx, {
                          maxQty: e.target.value === '' ? undefined : Math.max(1, Number(e.target.value)),
                        })
                      }
                      className="border border-[#e2e8f0] rounded-[8px] px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="₹ / unit"
                      value={tier.pricePerUnit}
                      onChange={(e) => updateTier(idx, { pricePerUnit: Math.max(0, Number(e.target.value) || 0) })}
                      className="border border-[#e2e8f0] rounded-[8px] px-2.5 py-1.5 text-sm outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => removeTier(idx)}
                      className="p-1.5 rounded-[6px] text-[#dc2626] hover:bg-[#fef2f2] border-none bg-transparent cursor-pointer"
                      title="Remove slab"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Options */}
          <div>
            <label className="block text-xs font-bold uppercase text-[#94a3b8] tracking-wider mb-2">
              Payment Options Offered to Resellers
            </label>
            <div className="flex flex-wrap gap-3">
              {PAYMENT_OPTIONS.map((opt) => (
                <label
                  key={opt.key}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] text-xs font-semibold text-[#1e293b] cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={paymentOpts.includes(opt.key)}
                    onChange={() => togglePayment(opt.key)}
                    className="w-3.5 h-3.5 accent-[#e65c00]"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
