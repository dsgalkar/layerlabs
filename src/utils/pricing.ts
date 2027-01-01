/**
 * Pure pricing calculation utility shared by CustomOrderStudio and automated unit tests.
 */
import { LAYER_OPTIONS, MATERIALS } from '../components/data/catalog.ts';

export interface QuoteInput {
  volumeCm3: number;
  materialId: string;
  layerId: string;
  infillPct: number;
  quantity: number;
}

export interface QuoteOutput {
  unitPrice: number;
  discountedUnit: number;
  discountPct: number;
  lineTotal: number;
  leadTimeLabel: string;
  estWeightGrams: number;
}

export function calculateCustomQuote(input: QuoteInput): QuoteOutput {
  const material = MATERIALS.find((m) => m.id === input.materialId) ?? MATERIALS[0];
  const layer = LAYER_OPTIONS.find((l) => l.id === input.layerId) ?? LAYER_OPTIONS[1];
  const safeVol = Math.max(1, Number.isFinite(input.volumeCm3) ? input.volumeCm3 : 1);
  const safeInfill = Math.min(100, Math.max(15, Number.isFinite(input.infillPct) ? input.infillPct : 25));
  const safeQty = Math.min(500, Math.max(1, Math.round(Number.isFinite(input.quantity) ? input.quantity : 1)));

  const infillFactor = 0.72 + (safeInfill / 100) * 0.65;
  const setupFee = material.id === 'tough-resin' ? 240 : 120;
  const rawUnit = setupFee + safeVol * material.pricePerCm3 * infillFactor * layer.multiplier;
  const unitPrice = Math.max(299, Math.round(rawUnit / 10) * 10);

  let discountPct = 0;
  if (safeQty >= 50) discountPct = 25;
  else if (safeQty >= 20) discountPct = 18;
  else if (safeQty >= 5) discountPct = 10;

  const discountedUnit = Math.round(unitPrice * (1 - discountPct / 100));
  const lineTotal = discountedUnit * safeQty;
  const leadDays = material.leadTimeDays + (safeQty >= 20 ? 3 : safeQty >= 5 ? 1 : 0);

  return {
    unitPrice,
    discountedUnit,
    discountPct,
    lineTotal,
    leadTimeLabel: `${leadDays}–${leadDays + 2} business days`,
    estWeightGrams: Math.round(safeVol * (0.45 + (safeInfill / 100) * 0.78)),
  };
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export function isValidIndianPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
}
