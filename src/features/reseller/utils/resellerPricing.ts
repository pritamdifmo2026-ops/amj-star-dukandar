export interface PriceTierInput {
  minQty: number;
  maxQty?: number | null;
  pricePerUnit: number;
}

export interface ProcurementCostSummary {
  minTaxable: number;
  maxTaxable: number;
  minInclGst: number;
  maxInclGst: number;
  fixedTaxable: number;
  fixedInclGst: number;
  hasRange: boolean;
  gstRate: number;
  supGstIncluded: boolean;
  sortedTiers: PriceTierInput[];
  resellerMoq: number;
}

export interface MarginRangeSummary {
  minMargin: number;
  maxMargin: number;
  fixedMargin: number;
  hasRange: boolean;
  includedGst: number;
  taxableSelling: number;
}

export interface SupplierFixedPriceMetrics {
  taxablePerUnit: number;
  inclGstPerUnit: number;
  gstPerUnit: number;
  commissionPercent: number | null;
  platformDeductionPerUnit: number;
  netRevenuePerUnit: number;
  revenueAtMoq: number;
  revenueAtStock: number;
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export const formatInr = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * Computes the single fixed wholesale procurement cost for a Reseller (taxable & GST-inclusive).
 * Multi-slab quantity price ranges are disabled — one fixed supplier price applies per product.
 */
export function getProcurementCostSummary(prod: any): ProcurementCostSummary {
  const gstRate = Number(prod?.gstRate ?? 18);
  const supGstIncluded = Boolean(prod?.gstIncluded);
  const base = Number(prod?.basePrice ?? prod?.price ?? 0);
  const resellerMoq = Math.max(1, Number(prod?.resellerMoq || prod?.moq || 1));

  const fixedTaxable =
    supGstIncluded && gstRate > 0 ? round2(base / (1 + gstRate / 100)) : round2(base);
  const fixedInclGst = supGstIncluded ? round2(base) : round2(base * (1 + gstRate / 100));

  return {
    minTaxable: fixedTaxable,
    maxTaxable: fixedTaxable,
    minInclGst: fixedInclGst,
    maxInclGst: fixedInclGst,
    fixedTaxable,
    fixedInclGst,
    hasRange: false,
    gstRate,
    supGstIncluded,
    sortedTiers: [],
    resellerMoq,
  };
}

/**
 * Computes the exact net margin (after GST / ITC) for a fixed selling price and fixed wholesale cost.
 */
export function getEstimatedMarginRange(
  sellingPriceInclGst: number,
  cost: ProcurementCostSummary
): MarginRangeSummary {
  const sp = Number(sellingPriceInclGst || 0);
  const taxableSelling =
    cost.gstRate > 0 ? round2(sp / (1 + cost.gstRate / 100)) : round2(sp);
  const includedGst = round2(sp - taxableSelling);
  const fixedMargin = round2(sp - cost.fixedInclGst);

  return {
    minMargin: fixedMargin,
    maxMargin: fixedMargin,
    fixedMargin,
    hasRange: false,
    includedGst,
    taxableSelling,
  };
}

/**
 * Computes fixed supplier payout & revenue figures (before 0.1% 194-O TDS) for listing & dashboard tables.
 */
export function getSupplierFixedPriceMetrics(params: {
  basePrice?: number;
  gstRate?: number;
  gstIncluded?: boolean;
  resellerMoq?: number;
  stock?: number;
  commissionRate?: number | null;
}): SupplierFixedPriceMetrics {
  const base = Math.max(0, Number(params.basePrice || 0));
  const gstRate = Number(params.gstRate ?? 18);
  const gstIncluded = Boolean(params.gstIncluded);
  const moq = Math.max(1, Number(params.resellerMoq || 1));
  const stock = Math.max(0, Number(params.stock || 0));

  const taxablePerUnit =
    gstIncluded && gstRate > 0 ? round2(base / (1 + gstRate / 100)) : round2(base);
  const inclGstPerUnit = gstIncluded ? round2(base) : round2(base * (1 + gstRate / 100));
  const gstPerUnit = round2(inclGstPerUnit - taxablePerUnit);

  const hasComm = params.commissionRate !== undefined && params.commissionRate !== null && !isNaN(Number(params.commissionRate));
  const commPct = hasComm ? Number(params.commissionRate) : null;
  const baseFee = commPct !== null ? round2((taxablePerUnit * commPct) / 100) : 0;
  const feeGst = commPct !== null ? round2(baseFee * 0.18) : 0;
  const platformDeductionPerUnit = round2(baseFee + feeGst);
  const netRevenuePerUnit = round2(Math.max(0, taxablePerUnit - platformDeductionPerUnit));

  return {
    taxablePerUnit,
    inclGstPerUnit,
    gstPerUnit,
    commissionPercent: commPct,
    platformDeductionPerUnit,
    netRevenuePerUnit,
    revenueAtMoq: round2(netRevenuePerUnit * moq),
    revenueAtStock: round2(netRevenuePerUnit * stock),
  };
}
