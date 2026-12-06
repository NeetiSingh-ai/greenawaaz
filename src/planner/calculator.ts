import { getMeasureById } from '../advisor/library.ts';
import type { EffortLevel } from '../advisor/types.ts';
import { roundTo } from '../engine/calculator.ts';
import { EMISSION_FACTORS } from '../engine/factors.ts';
import type { CalculationResult, EmissionSourceId } from '../engine/types.ts';
import type {
  ActionChecklist,
  ActionChecklistItem,
  ActionHorizonDays,
  CombinedPlanResult,
  EvaluatedScenario,
  PlannerScenarioInput,
  SourceOverlapNote,
} from './types.ts';
import { DEFAULT_SOLAR_UNITS_PER_KWP } from './validation.ts';

function getBaselineSourceKg(
  baseline: CalculationResult,
  source: EmissionSourceId,
): number {
  return baseline.bySource.find((s) => s.source === source)?.kgCo2e ?? 0;
}

function getBaselineSourceQuantity(
  baseline: CalculationResult,
  source: EmissionSourceId,
): number {
  return baseline.bySource.find((s) => s.source === source)?.totalQuantity ?? 0;
}

/**
 * Pure deterministic calculation for a single What-If scenario.
 */
export function evaluateScenario(
  baseline: CalculationResult,
  scenario: PlannerScenarioInput,
): EvaluatedScenario {
  const baselineTotalKg = baseline.totalKgCo2e;

  if (scenario.type === 'solar') {
    const gridFactor = EMISSION_FACTORS.grid_electricity;
    const unitsPerKwp =
      scenario.unitsPerKwpPerMonth ?? DEFAULT_SOLAR_UNITS_PER_KWP;
    const hasExactPercent =
      typeof scenario.percentReduction === 'number' &&
      Number.isFinite(scenario.percentReduction);
    const exactPercent = hasExactPercent
      ? Math.round(scenario.percentReduction!)
      : undefined;

    const sourceBaselineKg = getBaselineSourceKg(baseline, 'grid_electricity');
    const sourceBaselineQuantity = getBaselineSourceQuantity(
      baseline,
      'grid_electricity',
    );

    const solarKwh =
      exactPercent !== undefined
        ? sourceBaselineQuantity * (exactPercent / 100)
        : scenario.inputMode === 'kwp'
          ? (scenario.systemSizeKwp ?? 0) * unitsPerKwp
          : (scenario.monthlyKwh ?? 0);

    const rawAvoidedKg =
      exactPercent !== undefined
        ? sourceBaselineKg * (exactPercent / 100)
        : solarKwh * gridFactor.value;
    const emissionsAvoidedKg = roundTo(rawAvoidedKg, 2);
    const emissionsAvoidedTonnes = roundTo(rawAvoidedKg / 1000, 4);
    const percentOfCurrentTotal =
      baselineTotalKg > 0 ? roundTo((rawAvoidedKg / baselineTotalKg) * 100, 1) : 0;

    const monthlyCostSavingsInr =
      scenario.electricityPricePerKwh !== undefined
        ? roundTo(solarKwh * scenario.electricityPricePerKwh, 2)
        : undefined;

    return {
      id: scenario.id,
      type: 'solar',
      ...(scenario.measureId ? { measureId: scenario.measureId } : {}),
      targetSource: 'grid_electricity',
      emissionsAvoidedKg,
      emissionsAvoidedTonnes,
      netEmissionsChangeKg: roundTo(-rawAvoidedKg, 2),
      percentOfCurrentTotal,
      grossTargetSourceRemovalKg: rawAvoidedKg,
      grossNewSourceAddedKg: 0,
      ...(monthlyCostSavingsInr !== undefined
        ? {
            monthlyCostSavingsInr,
            monthlyCostChangeInr: roundTo(-monthlyCostSavingsInr, 2),
          }
        : {}),
      hasNeedsReviewFactor: gridFactor.status === 'needs_review',
      details: {
        solarKwh: roundTo(solarKwh, 2),
        ...(exactPercent !== undefined
          ? { percentReduction: exactPercent }
          : {}),
        ...(scenario.inputMode === 'kwp'
          ? {
              systemSizeKwp: scenario.systemSizeKwp,
              unitsPerKwpPerMonth: unitsPerKwp,
            }
          : {}),
      },
    };
  }

  if (scenario.type === 'fuelSwitch') {
    const oldFactor = EMISSION_FACTORS[scenario.oldSource];
    const newFactor = EMISSION_FACTORS[scenario.newSource];

    const oldEmissionsKg = scenario.oldQuantityReplaced * oldFactor.value;
    const newEmissionsKg = scenario.newQuantityNeeded * newFactor.value;
    const rawAvoidedKg = oldEmissionsKg - newEmissionsKg;
    const rawNetChangeKg = newEmissionsKg - oldEmissionsKg;

    const emissionsAvoidedKg = roundTo(rawAvoidedKg, 2);
    const emissionsAvoidedTonnes = roundTo(rawAvoidedKg / 1000, 4);
    const netEmissionsChangeKg = roundTo(rawNetChangeKg, 2);
    const percentOfCurrentTotal =
      baselineTotalKg > 0 ? roundTo((rawAvoidedKg / baselineTotalKg) * 100, 1) : 0;

    let monthlyCostChangeInr: number | undefined;
    let monthlyCostSavingsInr: number | undefined;
    if (
      scenario.oldPricePerUnit !== undefined &&
      scenario.newPricePerUnit !== undefined
    ) {
      const oldCost = scenario.oldQuantityReplaced * scenario.oldPricePerUnit;
      const newCost = scenario.newQuantityNeeded * scenario.newPricePerUnit;
      monthlyCostChangeInr = roundTo(newCost - oldCost, 2);
      monthlyCostSavingsInr = roundTo(oldCost - newCost, 2);
    }

    return {
      id: scenario.id,
      type: 'fuelSwitch',
      ...(scenario.measureId ? { measureId: scenario.measureId } : {}),
      targetSource: scenario.oldSource,
      newSource: scenario.newSource,
      emissionsAvoidedKg,
      emissionsAvoidedTonnes,
      netEmissionsChangeKg,
      percentOfCurrentTotal,
      grossTargetSourceRemovalKg: oldEmissionsKg,
      grossNewSourceAddedKg: newEmissionsKg,
      ...(monthlyCostChangeInr !== undefined
        ? { monthlyCostChangeInr, monthlyCostSavingsInr }
        : {}),
      hasNeedsReviewFactor:
        oldFactor.status === 'needs_review' ||
        newFactor.status === 'needs_review',
      details: {
        oldQuantityReplaced: scenario.oldQuantityReplaced,
        oldUnit: oldFactor.inputUnit,
        newQuantityNeeded: scenario.newQuantityNeeded,
        newUnit: newFactor.inputUnit,
      },
    };
  }

  // percentReduction
  const factor = EMISSION_FACTORS[scenario.source];
  const sourceBaselineKg = getBaselineSourceKg(baseline, scenario.source);
  const sourceBaselineQuantity = getBaselineSourceQuantity(
    baseline,
    scenario.source,
  );
  const rawAvoidedKg = sourceBaselineKg * (scenario.percentReduction / 100);
  const rawQuantityAvoided =
    sourceBaselineQuantity * (scenario.percentReduction / 100);

  const monthlyCostSavingsInr =
    scenario.pricePerUnit !== undefined
      ? roundTo(rawQuantityAvoided * scenario.pricePerUnit, 2)
      : undefined;

  return {
    id: scenario.id,
    type: 'percentReduction',
    ...(scenario.measureId ? { measureId: scenario.measureId } : {}),
    targetSource: scenario.source,
    emissionsAvoidedKg: roundTo(rawAvoidedKg, 2),
    emissionsAvoidedTonnes: roundTo(rawAvoidedKg / 1000, 4),
    netEmissionsChangeKg: roundTo(-rawAvoidedKg, 2),
    percentOfCurrentTotal:
      baselineTotalKg > 0 ? roundTo((rawAvoidedKg / baselineTotalKg) * 100, 1) : 0,
    grossTargetSourceRemovalKg: rawAvoidedKg,
    grossNewSourceAddedKg: 0,
    ...(monthlyCostSavingsInr !== undefined
      ? {
          monthlyCostSavingsInr,
          monthlyCostChangeInr: roundTo(-monthlyCostSavingsInr, 2),
        }
      : {}),
    hasNeedsReviewFactor: factor.status === 'needs_review',
    details: {
      percentReduction: scenario.percentReduction,
      quantityAvoided: roundTo(rawQuantityAvoided, 2),
      unit: factor.inputUnit,
    },
  };
}

/**
 * Evaluates a combined plan of scenarios against the Stage 1 baseline.
 * Caps combined reductions on any single source at 100% of that source's baseline
 * emissions and reports overlap notes whenever multiple scenarios target the same source
 * (or when a single scenario exceeds 100% of that source's current emissions).
 */
export function evaluateCombinedPlan(
  baseline: CalculationResult,
  scenarioInputs: readonly PlannerScenarioInput[],
): CombinedPlanResult {
  const evaluated = scenarioInputs.map((sc) => evaluateScenario(baseline, sc));

  // Group gross reductions by targetSource
  const byTargetSource = new Map<
    EmissionSourceId,
    { count: number; uncappedRemovalKg: number }
  >();

  let totalNewSourceAddedKg = 0;
  let totalCostSavingsAccumulator = 0;
  let hasAnyCostSavings = false;

  for (const sc of evaluated) {
    totalNewSourceAddedKg += sc.grossNewSourceAddedKg;
    if (sc.monthlyCostSavingsInr !== undefined) {
      hasAnyCostSavings = true;
      totalCostSavingsAccumulator += sc.monthlyCostSavingsInr;
    }

    const existing = byTargetSource.get(sc.targetSource);
    if (existing) {
      existing.count += 1;
      existing.uncappedRemovalKg += sc.grossTargetSourceRemovalKg;
    } else {
      byTargetSource.set(sc.targetSource, {
        count: 1,
        uncappedRemovalKg: sc.grossTargetSourceRemovalKg,
      });
    }
  }

  let totalAppliedRemovalKg = 0;
  const overlapNotes: SourceOverlapNote[] = [];

  for (const [source, group] of byTargetSource.entries()) {
    const baselineSourceKg = getBaselineSourceKg(baseline, source);
    const wasCapped = group.uncappedRemovalKg > baselineSourceKg;
    const appliedRemovalKg = wasCapped
      ? baselineSourceKg
      : group.uncappedRemovalKg;

    totalAppliedRemovalKg += appliedRemovalKg;

    if (group.count > 1 || wasCapped) {
      overlapNotes.push({
        source,
        scenarioCount: group.count,
        baselineSourceKg: roundTo(baselineSourceKg, 2),
        uncappedReductionKg: roundTo(group.uncappedRemovalKg, 2),
        appliedReductionKg: roundTo(appliedRemovalKg, 2),
        wasCappedAt100Percent: wasCapped,
      });
    }
  }

  const rawBeforeKg = baseline.totalKgCo2e;
  const rawAfterKg = Math.max(
    0,
    rawBeforeKg - totalAppliedRemovalKg + totalNewSourceAddedKg,
  );
  const rawNetAvoidedKg = rawBeforeKg - rawAfterKg;
  const percentChange =
    rawBeforeKg > 0 ? roundTo(((rawAfterKg - rawBeforeKg) / rawBeforeKg) * 100, 1) : 0;

  const hasNeedsReviewFactor =
    baseline.hasNeedsReviewFactor ||
    evaluated.some((sc) => sc.hasNeedsReviewFactor);

  return {
    beforeKgCo2e: roundTo(rawBeforeKg, 2),
    beforeTonnesCo2e: roundTo(rawBeforeKg / 1000, 4),
    afterKgCo2e: roundTo(rawAfterKg, 2),
    afterTonnesCo2e: roundTo(rawAfterKg / 1000, 4),
    netAvoidedKgCo2e: roundTo(rawNetAvoidedKg, 2),
    netAvoidedTonnesCo2e: roundTo(rawNetAvoidedKg / 1000, 4),
    percentChange,
    scenarios: evaluated,
    overlapNotes,
    ...(hasAnyCostSavings
      ? { totalMonthlyCostSavingsInr: roundTo(totalCostSavingsAccumulator, 2) }
      : {}),
    hasNeedsReviewFactor,
  };
}

export function getHorizonForEffort(effort: EffortLevel): ActionHorizonDays {
  switch (effort) {
    case 'Low':
      return 30;
    case 'Medium':
      return 60;
    case 'High':
      return 90;
  }
}

function defaultEffortForScenarioType(
  type: PlannerScenarioInput['type'],
): { effort: EffortLevel; requiresAudit: boolean } {
  switch (type) {
    case 'solar':
      return { effort: 'High', requiresAudit: true };
    case 'fuelSwitch':
      return { effort: 'High', requiresAudit: true };
    case 'percentReduction':
      return { effort: 'Low', requiresAudit: false };
  }
}

/**
 * Deterministic 30 / 60 / 90 day checklist builder:
 * - Low effort -> 30 days
 * - Medium effort -> 60 days
 * - High effort -> 90 days (after an energy audit)
 */
export function buildActionChecklist(
  scenarios: readonly EvaluatedScenario[],
  extraMeasureIds: readonly string[] = [],
): ActionChecklist {
  const days30: ActionChecklistItem[] = [];
  const days60: ActionChecklistItem[] = [];
  const days90: ActionChecklistItem[] = [];
  const seenMeasureIds = new Set<string>();

  const addToBucket = (item: ActionChecklistItem) => {
    if (item.horizonDays === 30) days30.push(item);
    else if (item.horizonDays === 60) days60.push(item);
    else days90.push(item);
  };

  for (const sc of scenarios) {
    const measure = sc.measureId ? getMeasureById(sc.measureId) : undefined;
    if (measure) {
      if (seenMeasureIds.has(measure.id)) continue;
      seenMeasureIds.add(measure.id);
      const horizonDays = getHorizonForEffort(measure.effort);
      addToBucket({
        id: `measure-${measure.id}`,
        measureId: measure.id,
        scenarioId: sc.id,
        horizonDays,
        effort: measure.effort,
        requiresAudit: measure.requiresAudit,
        afterAuditNote: horizonDays === 90 || measure.requiresAudit,
        targetSource: sc.targetSource,
      });
    } else {
      const defaults = defaultEffortForScenarioType(sc.type);
      const horizonDays = getHorizonForEffort(defaults.effort);
      addToBucket({
        id: `scenario-${sc.id}`,
        scenarioId: sc.id,
        horizonDays,
        effort: defaults.effort,
        requiresAudit: defaults.requiresAudit,
        afterAuditNote: horizonDays === 90 || defaults.requiresAudit,
        targetSource: sc.targetSource,
      });
    }
  }

  for (const measureId of extraMeasureIds) {
    if (seenMeasureIds.has(measureId)) continue;
    const measure = getMeasureById(measureId);
    if (!measure) continue;
    seenMeasureIds.add(measure.id);
    const horizonDays = getHorizonForEffort(measure.effort);
    addToBucket({
      id: `measure-${measure.id}`,
      measureId: measure.id,
      horizonDays,
      effort: measure.effort,
      requiresAudit: measure.requiresAudit,
      afterAuditNote: horizonDays === 90 || measure.requiresAudit,
      targetSource: measure.appliesWhen.sources[0],
    });
  }

  return { days30, days60, days90 };
}
