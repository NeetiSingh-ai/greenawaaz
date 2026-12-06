import type { CalculationResult } from '../engine/types.ts';
import type { CombinedPlanResult } from '../planner/types.ts';
import { escapeCsvCell } from '../marketplace/engine.ts';

/**
 * Builds a formula-injection-guarded CSV of the factory's monthly calculation results.
 */
export function buildResultsCsv(input: {
  result: CalculationResult;
  factoryName: string;
  periodLabel: string;
  sourceLabel: (sourceId: CalculationResult['bySource'][number]['source']) => string;
  unitLabel: (unit: CalculationResult['bySource'][number]['unit']) => string;
}): string {
  const rows: Array<Array<string | number>> = [
    [
      'section',
      'source',
      'quantity',
      'unit',
      'kg_co2e',
      'tonnes_co2e',
      'share_percent',
      'factor_status',
      'notes',
    ],
    [
      'summary',
      input.factoryName.trim() || 'Factory',
      '',
      '',
      input.result.totalKgCo2e,
      input.result.totalTonnesCo2e,
      100,
      input.result.factorsUsed.some((f) => f.status === 'needs_review')
        ? 'needs_review'
        : 'verified',
      `Monthly total (${input.periodLabel}). Estimates from standard factors; confirm with an energy audit.`,
    ],
  ];

  for (const item of input.result.bySource) {
    rows.push([
      'by_source',
      input.sourceLabel(item.source),
      item.totalQuantity,
      input.unitLabel(item.unit),
      item.kgCo2e,
      item.tonnesCo2e,
      item.sharePercent,
      item.needsReview ? 'needs_review' : 'verified',
      item.basis,
    ]);
  }

  for (const factor of input.result.factorsUsed) {
    rows.push([
      'factor',
      input.sourceLabel(factor.sourceId),
      factor.value,
      factor.unit,
      '',
      '',
      '',
      factor.status,
      `${factor.sourceText} (${factor.version})`,
    ]);
  }

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/**
 * Builds a structured JSON export of the factory's calculation results and active plan.
 */
export function buildResultsJson(input: {
  result: CalculationResult;
  planResult: CombinedPlanResult | null;
  factoryName: string;
  periodLabel: string;
}): string {
  return JSON.stringify(
    {
      app: 'GreenAwaaz',
      exportedAt: new Date().toISOString(),
      factoryName: input.factoryName.trim() || null,
      billingPeriod: input.periodLabel,
      disclaimer:
        'Numbers are estimates from standard public factors. Confirm with an energy audit.',
      calculation: {
        totalKgCo2e: input.result.totalKgCo2e,
        totalTonnesCo2e: input.result.totalTonnesCo2e,
        bySource: input.result.bySource,
        factorsUsed: input.result.factorsUsed,
      },
      plan: input.planResult
        ? {
            netAvoidedKgCo2e: input.planResult.netAvoidedKgCo2e,
            netAvoidedTonnesCo2e: input.planResult.netAvoidedTonnesCo2e,
            totalMonthlyCostSavingsInr:
              input.planResult.totalMonthlyCostSavingsInr ?? null,
            scenarios: input.planResult.scenarios,
          }
        : null,
    },
    null,
    2,
  );
}
