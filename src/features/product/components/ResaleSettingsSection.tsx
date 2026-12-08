import React, { useState } from 'react';
import { Store, Lock, IndianRupee } from 'lucide-react';
import type { ResellerPriceTier } from '../services/product.service';
import { getSupplierFixedPriceMetrics, formatInr } from '@/features/reseller/utils/resellerPricing';

export interface ResaleConfigValue {
  allowResale?: boolean;
  resellerMoq?: number;
  resellerMaxPrice?: number;
  resellerPriceTiers?: ResellerPriceTier[];
}

interface ResaleSettingsSectionProps {
  value: ResaleConfigValue;
  onChange: (patch: Partial<ResaleConfigValue>) => void;
  /** When false (e.g. VERIFIED ₹2,100 supplier), resale toggle is locked with upgrade notice. */
  canEnableResale: boolean;
  isAdmin?: boolean;
  basePrice?: number;
  gstRate?: number;
  gstIncluded?: boolean;
  unit?: string;
  stock?: number;
  commissionRate?: number | null;
}

/** Kept as a no-op export for backwards import compatibility; multi-slab pricing is retired. */
export function validateResaleSlabs(
  _tiers?: ResellerPriceTier[],
  _resellerMoq = 1
): string | null {
  return null;
}

export const ResaleSettingsSection: React.FC<ResaleSettingsSectionProps> = ({
  value,
  onChange,
  canEnableResale,
  isAdmin = false,
  basePrice = 0,
  gstRate = 18,
  gstIncluded = false,
  unit = 'pcs',
  stock = 0,
  commissionRate = null,
}) => {
  const [moqTouched, setMoqTouched] = useState(false);

  const moqRaw = value.resellerMoq as any;
  const effectiveMoq = Number(moqRaw) >= 1 ? Number(moqRaw) : 1;
  const moqInvalid = moqTouched && (moqRaw === '' || moqRaw === undefined || Number(moqRaw) < 1);

  const metrics = getSupplierFixedPriceMetrics({
    basePrice,
    gstRate,
    gstIncluded,
    resellerMoq: effectiveMoq,
    stock,
    commissionRate,
  });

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
                ? 'Admin override: configure Dukaandar availability, reseller MOQ, and max retail cap at a single fixed price.'
                : 'Make this product available to Dukaandar resellers at one fixed wholesale price.'}
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={Boolean(value.allowResale)}
            disabled={!canEnableResale && !value.allowResale}
            onChange={(e) => onChange({ allowResale: e.target.checked, resellerPriceTiers: [] })}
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
                Reseller MOQ (Min Qty) <span className="text-[#dc2626]">*</span>
              </label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 1"
                value={value.resellerMoq ?? ''}
                onChange={(e) =>
                  onChange({
                    resellerMoq: e.target.value === '' ? (undefined as any) : Number(e.target.value),
                  })
                }
                onBlur={() => {
                  setMoqTouched(true);
                  const num = Number(value.resellerMoq);
                  if (!Number.isFinite(num) || num < 1) {
                    onChange({ resellerMoq: 1 });
                  } else {
                    onChange({ resellerMoq: Math.round(num) });
                  }
                }}
                className={`w-full border rounded-[8px] px-3 py-2 text-sm text-[#1e293b] outline-none ${
                  moqInvalid ? 'border-[#fca5a5] bg-[#fff5f5]' : 'border-[#e2e8f0] focus:border-primary'
                }`}
              />
              <span className="text-[11px] text-[#64748b] mt-1 block">
                Minimum quantity a reseller must order from you when buyer demand is lower. Any surplus is tracked in their inventory.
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
                placeholder="Optional ceiling price (defaults to MRP)"
                onChange={(e) =>
                  onChange({
                    resellerMaxPrice: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                onBlur={() => {
                  if (value.resellerMaxPrice !== undefined && value.resellerMaxPrice < 0) {
                    onChange({ resellerMaxPrice: 0 });
                  }
                }}
                className="w-full border border-[#e2e8f0] rounded-[8px] px-3 py-2 text-sm text-[#1e293b] outline-none focus:border-primary"
              />
              <span className="text-[11px] text-[#64748b] mt-1 block">
                Maximum price a reseller can charge end-buyers on Dukaandar.
              </span>
            </div>
          </div>

          {/* Fixed Reseller Price & Expected Revenue Preview */}
          <div className="rounded-[10px] border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <div className="flex items-center gap-2 mb-3">
              <IndianRupee size={14} className="text-[#e65c00]" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0f172a]">
                Fixed Reseller Price &amp; Your Revenue Preview
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-[8px] border border-[#e2e8f0] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] block">
                  Fixed Price (Excl. GST)
                </span>
                <strong className="text-sm font-extrabold text-[#0f172a] block mt-0.5">
                  {basePrice > 0 ? `${formatInr(metrics.taxablePerUnit)} / ${unit}` : 'Enter base price'}
                </strong>
                <span className="text-[11px] text-[#64748b] block mt-0.5">
                  Incl. {gstRate}% GST: {basePrice > 0 ? formatInr(metrics.inclGstPerUnit) : '—'}
                </span>
              </div>

              <div className="bg-white rounded-[8px] border border-[#bbf7d0] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#047857] block">
                  {metrics.commissionPercent !== null
                    ? `Net Revenue / ${unit} (after ${metrics.commissionPercent}% fee + GST)`
                    : `Base Revenue / ${unit} (Excl. GST)`}
                </span>
                <strong className="text-sm font-extrabold text-[#059669] block mt-0.5">
                  {basePrice > 0 ? formatInr(metrics.netRevenuePerUnit) : '—'}
                </strong>
                <span className="text-[11px] text-[#64748b] block mt-0.5">
                  At MOQ ({effectiveMoq} {unit}): {basePrice > 0 ? formatInr(metrics.revenueAtMoq) : '—'}
                </span>
              </div>

              <div className="bg-white rounded-[8px] border border-[#e2e8f0] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] block">
                  Potential Stock Revenue ({stock} {unit})
                </span>
                <strong className="text-sm font-extrabold text-[#0f172a] block mt-0.5">
                  {basePrice > 0 && stock > 0 ? formatInr(metrics.revenueAtStock) : '—'}
                </strong>
                <span className="text-[11px] text-[#64748b] block mt-0.5">
                  Fixed across all reseller quantities
                </span>
              </div>
            </div>
          </div>

          {/* Rules Note */}
          <p className="text-xs text-[#64748b] bg-[#f8fafc] border border-[#e2e8f0] rounded-[8px] px-3 py-2 m-0">
            <strong>Fixed Pricing Policy:</strong> Resellers procure at your fixed base price above (no slab discounts), and can only order the exact quantity needed to fulfill a confirmed buyer order (or your Reseller MOQ if higher). Payment terms (Prepaid, COD, On Credit) are configured per reseller in your <strong>Partnerships</strong> tab.
          </p>
        </div>
      )}
    </div>
  );
};
