import type { CalculationResult, SourceSummaryResult } from '../engine/types.ts';
import { VETTED_MEASURES } from './library.ts';
import type {
  CostBand,
  EffortLevel,
  RecommendedMeasure,
  VettedMeasure,
} from './types.ts';

const EFFORT_RANK: Record<EffortLevel, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
};

const COST_RANK: Record<CostBand, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
};

function findMatchingSource(
  measure: VettedMeasure,
  activeSources: readonly SourceSummaryResult[],
): SourceSummaryResult | null {
  const { appliesWhen } = measure;

  if (activeSources.length === 0) {
    return null;
  }

  const topTwo = activeSources.slice(0, 2);

  switch (appliesWhen.type) {
    case 'top_two': {
      return (
        topTwo.find((s) => appliesWhen.sources.includes(s.source)) ?? null
      );
    }
    case 'present': {
      const minShare = appliesWhen.minSharePercent ?? 0;
      return (
        activeSources.find(
          (s) =>
            appliesWhen.sources.includes(s.source) &&
            s.sharePercent >= minShare,
        ) ?? null
      );
    }
    case 'top_source_min_share': {
      const top = activeSources[0];
      if (
        top &&
        appliesWhen.sources.includes(top.source) &&
        top.sharePercent >= appliesWhen.minSharePercent
      ) {
        return top;
      }
      return null;
    }
  }
}

/**
 * Deterministic advisor: matches vetted measures against a factory's calculated
 * emissions breakdown and ranks them by targeted emissions share (largest first),
 * then lowest effort, then lowest cost band.
 */
export function getRecommendedMeasures(
  result: CalculationResult,
): RecommendedMeasure[] {
  if (result.totalKgCo2e <= 0) {
    return [];
  }

  // Only consider sources with positive emissions (already sorted largest-first in result.bySource)
  const activeSources = result.bySource.filter((s) => s.kgCo2e > 0);
  const matched: RecommendedMeasure[] = [];

  for (const measure of VETTED_MEASURES) {
    const target = findMatchingSource(measure, activeSources);
    if (!target) continue;

    matched.push({
      measure,
      targetSource: target.source,
      targetSharePercent: target.sharePercent,
      targetKgCo2e: target.kgCo2e,
      targetTonnesCo2e: target.tonnesCo2e,
      targetNeedsReview: target.needsReview,
    });
  }

  matched.sort((a, b) => {
    if (b.targetSharePercent !== a.targetSharePercent) {
      return b.targetSharePercent - a.targetSharePercent;
    }
    const effortDiff =
      EFFORT_RANK[a.measure.effort] - EFFORT_RANK[b.measure.effort];
    if (effortDiff !== 0) {
      return effortDiff;
    }
    const costDiff =
      COST_RANK[a.measure.costBand] - COST_RANK[b.measure.costBand];
    if (costDiff !== 0) {
      return costDiff;
    }
    return a.measure.id.localeCompare(b.measure.id);
  });

  return matched;
}
