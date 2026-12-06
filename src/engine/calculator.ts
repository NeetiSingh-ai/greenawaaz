import { EMISSION_FACTORS } from './factors.ts';
import type {
  CalculatedEntryResult,
  CalculationResult,
  EmissionEntryInput,
  EmissionSourceId,
  FactorUsedItem,
  SourceBasisSummary,
  SourceSummaryResult,
} from './types.ts';

/**
 * Deterministic rounding helper using Number.EPSILON mitigation for binary float edge cases.
 */
export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value) || value === 0) {
    return 0;
  }
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Pure deterministic emissions calculator.
 * Inputs must be pre-validated via validateCalculationPayload (or strictly conform to EmissionEntryInput).
 */
export function calculateEmissions(entries: readonly EmissionEntryInput[]): CalculationResult {
  const rawEntryKg: number[] = [];

  for (const entry of entries) {
    const factor = EMISSION_FACTORS[entry.source];
    if (!factor) {
      throw new Error(`Unsupported emission source: ${String(entry.source)}`);
    }
    if (entry.unit !== factor.inputUnit) {
      throw new Error(
        `Invalid unit "${entry.unit}" for source "${entry.source}" (expected "${factor.inputUnit}")`,
      );
    }
    const kg = entry.quantity * factor.value;
    rawEntryKg.push(kg);
  }

  const rawTotalKg = rawEntryKg.reduce((sum, val) => sum + val, 0);
  const totalKgCo2e = roundTo(rawTotalKg, 2);
  const totalTonnesCo2e = roundTo(rawTotalKg / 1000, 4);

  const calculatedEntries: CalculatedEntryResult[] = entries.map((entry, index) => {
    const factor = EMISSION_FACTORS[entry.source];
    const kg = rawEntryKg[index];
    const share = rawTotalKg > 0 ? (kg / rawTotalKg) * 100 : 0;

    return {
      index,
      source: entry.source,
      quantity: entry.quantity,
      unit: entry.unit,
      basis: entry.basis,
      ...(entry.label ? { label: entry.label } : {}),
      kgCo2e: roundTo(kg, 2),
      tonnesCo2e: roundTo(kg / 1000, 4),
      sharePercent: roundTo(share, 1),
      factorValue: factor.value,
      factorUnit: factor.unit,
      factorStatus: factor.status,
      needsReview: factor.status === 'needs_review',
    };
  });

  // Aggregate by source so duplicate sources in the same month are ranked cleanly together
  const sourceGroups = new Map<
    EmissionSourceId,
    {
      rawKg: number;
      totalQuantity: number;
      entries: CalculatedEntryResult[];
      hasMeasured: boolean;
      hasEstimated: boolean;
    }
  >();

  calculatedEntries.forEach((calcEntry, index) => {
    const existing = sourceGroups.get(calcEntry.source);
    const rawKg = rawEntryKg[index];
    if (existing) {
      existing.rawKg += rawKg;
      existing.totalQuantity += calcEntry.quantity;
      existing.entries.push(calcEntry);
      if (calcEntry.basis === 'measured') existing.hasMeasured = true;
      if (calcEntry.basis === 'estimated') existing.hasEstimated = true;
    } else {
      sourceGroups.set(calcEntry.source, {
        rawKg,
        totalQuantity: calcEntry.quantity,
        entries: [calcEntry],
        hasMeasured: calcEntry.basis === 'measured',
        hasEstimated: calcEntry.basis === 'estimated',
      });
    }
  });

  const unsortedSources = Array.from(sourceGroups.entries()).map(([sourceId, group]) => {
    const factor = EMISSION_FACTORS[sourceId];
    const share = rawTotalKg > 0 ? (group.rawKg / rawTotalKg) * 100 : 0;
    let basis: SourceBasisSummary = 'measured';
    if (group.hasMeasured && group.hasEstimated) {
      basis = 'mixed';
    } else if (group.hasEstimated) {
      basis = 'estimated';
    }

    return {
      rawKg: group.rawKg,
      summary: {
        rank: 0,
        source: sourceId,
        unit: factor.inputUnit,
        totalQuantity: roundTo(group.totalQuantity, 4),
        kgCo2e: roundTo(group.rawKg, 2),
        tonnesCo2e: roundTo(group.rawKg / 1000, 4),
        sharePercent: roundTo(share, 1),
        basis,
        factorStatus: factor.status,
        needsReview: factor.status === 'needs_review',
        entries: group.entries,
      } satisfies SourceSummaryResult,
    };
  });

  // Rank strictly from largest to smallest emissions (tie-break deterministically by sourceId)
  unsortedSources.sort((a, b) => {
    if (b.rawKg !== a.rawKg) {
      return b.rawKg - a.rawKg;
    }
    return a.summary.source.localeCompare(b.summary.source);
  });

  const bySource: SourceSummaryResult[] = unsortedSources.map((item, idx) => ({
    ...item.summary,
    rank: idx + 1,
  }));

  // Build factorsUsed in ranked order of sources used
  const factorsUsed: FactorUsedItem[] = bySource.map((item) => {
    const factor = EMISSION_FACTORS[item.source];
    return {
      sourceId: factor.id,
      value: factor.value,
      unit: factor.unit,
      inputUnit: factor.inputUnit,
      sourceText: factor.source,
      version: factor.version,
      status: factor.status,
    };
  });

  const hasNeedsReviewFactor = factorsUsed.some((f) => f.status === 'needs_review');

  return {
    entries: calculatedEntries,
    bySource,
    totalKgCo2e,
    totalTonnesCo2e,
    hasNeedsReviewFactor,
    factorsUsed,
  };
}
