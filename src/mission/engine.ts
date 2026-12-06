import { getRecommendedMeasures } from '../advisor/advisor.ts';
import { roundTo } from '../engine/calculator.ts';
import { EMISSION_FACTORS, isSupportedSource } from '../engine/factors.ts';
import type {
  CalculationResult,
  EmissionEntryInput,
  EmissionSourceId,
} from '../engine/types.ts';
import { MAX_QUANTITY } from '../engine/validation.ts';
import type { Language } from '../i18n/translations.ts';
import { getCategoriesForScenario } from '../marketplace/engine.ts';
import type { MarketplaceVendor } from '../marketplace/types.ts';
import {
  evaluateCombinedPlan,
  evaluateScenario,
} from '../planner/calculator.ts';
import type {
  CombinedPlanResult,
  PlannerScenarioInput,
} from '../planner/types.ts';
import type {
  AuditCheckResult,
  AuditIssueCode,
  AuditorDraftRow,
  CutVendorMatch,
  MissionAdvisorCut,
  SavedMissionPlan,
  WhatIfActionItem,
  WhatIfLiveSummary,
  WhatIfRowEvaluation,
} from './types.ts';

/**
 * Reasonable upper bounds for a single Indian MSME monthly bill.
 * Values above these are NOT rejected, but flagged by the Auditor ("Needs you")
 * so the user confirms no extra zero or wrong unit slipped in.
 */
const ODD_MONTHLY_UPPER_BOUNDS: Record<EmissionSourceId, number> = {
  grid_electricity: 500_000,
  diesel: 50_000,
  petrol: 20_000,
  coal: 250_000,
  lpg: 50_000,
  piped_natural_gas: 200_000,
};

export const MISSION_DEFAULT_UNIT_PRICES_INR: Record<EmissionSourceId, number> = {
  grid_electricity: 8.5,
  diesel: 90,
  petrol: 100,
  coal: 8,
  lpg: 75,
  piped_natural_gas: 50,
};

const FALLBACK_MEASURE_PERCENT: Record<string, number> = {
  rooftop_solar_grid: 20,
  motors_vfd_compressed_air: 10,
  led_lighting_power_factor: 8,
  coal_boiler_tuning_insulation: 10,
  coal_to_biomass_or_png: 15,
  diesel_dg_runtime_reduction: 15,
  lpg_png_burner_tuning: 10,
  process_heat_recovery: 12,
  petrol_fleet_route_tuning: 12,
};

const MONTH_PATTERNS: ReadonlyArray<{ key: string; patterns: RegExp[] }> = [
  { key: '01', patterns: [/\bjan(?:uary)?\b/i, /जनवरी/] },
  { key: '02', patterns: [/\bfeb(?:ruary)?\b/i, /फ़रवरी|फरवरी/] },
  { key: '03', patterns: [/\bmar(?:ch)?\b/i, /मार्च/] },
  { key: '04', patterns: [/\bapr(?:il)?\b/i, /अप्रैल/] },
  { key: '05', patterns: [/\bmay\b/i, /मई/] },
  { key: '06', patterns: [/\bjun(?:e)?\b/i, /जून/] },
  { key: '07', patterns: [/\bjul(?:y)?\b/i, /जुलाई/] },
  { key: '08', patterns: [/\baug(?:ust)?\b/i, /अगस्त/] },
  { key: '09', patterns: [/\bsep(?:t|tember)?\b/i, /सितंबर|सितम्बर/] },
  { key: '10', patterns: [/\boct(?:ober)?\b/i, /अक्टूबर|अक्तूबर/] },
  { key: '11', patterns: [/\bnov(?:ember)?\b/i, /नवंबर|नवम्बर/] },
  { key: '12', patterns: [/\bdec(?:ember)?\b/i, /दिसंबर|दिसम्बर/] },
];

export interface DetectedMonthInfo {
  monthKey: string;
  year: string;
}

/**
 * Deterministic month & year parser for English/Hindi text or bill strings.
 */
export function extractBillingMonthFromText(
  text: string | null | undefined,
): DetectedMonthInfo | null {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  for (const entry of MONTH_PATTERNS) {
    if (entry.patterns.some((re) => re.test(trimmed))) {
      const yearMatch = trimmed.match(/\b(20\d{2})\b/);
      return {
        monthKey: entry.key,
        year: yearMatch ? yearMatch[1] : String(new Date().getFullYear()),
      };
    }
  }
  return null;
}

/**
 * Deterministic Auditor agent (Step 3, fixed code — no AI).
 * Checks units, billing month, odd/unusual numbers, missing details,
 * offline mode, and low-confidence bill fields.
 */
export function auditMissionEntries(input: {
  entries: readonly EmissionEntryInput[];
  billingMonthDetected: boolean;
  listenerMissingCount?: number;
  listenerOffline?: boolean;
  billHasLowConfidence?: boolean;
  billReadFailed?: boolean;
  confirmBillPhoto?: boolean;
  confirmVoiceTranscript?: boolean;
  isDemoScenario?: boolean;
}): AuditCheckResult {
  const issues: AuditIssueCode[] = [];
  const flaggedSet = new Set<number>();

  const pushIssue = (code: AuditIssueCode) => {
    if (!issues.includes(code)) {
      issues.push(code);
    }
  };

  if (input.entries.length === 0) {
    pushIssue('no_entries');
  }

  input.entries.forEach((entry, idx) => {
    if (!isSupportedSource(entry.source)) {
      pushIssue('unit_mismatch');
      flaggedSet.add(idx);
      return;
    }

    const expectedUnit = EMISSION_FACTORS[entry.source].inputUnit;
    if (entry.unit !== expectedUnit) {
      pushIssue('unit_mismatch');
      flaggedSet.add(idx);
    }

    if (
      typeof entry.quantity !== 'number' ||
      !Number.isFinite(entry.quantity) ||
      entry.quantity <= 0 ||
      entry.quantity > MAX_QUANTITY
    ) {
      pushIssue('invalid_quantity');
      flaggedSet.add(idx);
    } else if (entry.quantity > ODD_MONTHLY_UPPER_BOUNDS[entry.source]) {
      pushIssue('odd_value');
      flaggedSet.add(idx);
    }
  });

  if (input.billReadFailed || input.billHasLowConfidence) {
    pushIssue('low_confidence_bill');
  } else if (input.confirmBillPhoto && !input.listenerOffline) {
    pushIssue('bill_confirm');
  }

  if (input.listenerOffline) {
    pushIssue('offline_check');
  } else if (input.confirmVoiceTranscript && input.entries.length > 0) {
    pushIssue('voice_confirm');
  }

  if ((input.listenerMissingCount ?? 0) > 0) {
    pushIssue('listener_missing');
  }

  if (!input.isDemoScenario && !input.billingMonthDetected) {
    pushIssue('missing_month');
  }

  return {
    needsUser: issues.length > 0,
    issues,
    flaggedRowIndices: Array.from(flaggedSet),
    checkedCount: input.entries.length,
  };
}

let auditorRowCounter = 1;
export function entriesToAuditorDraftRows(
  entries: readonly EmissionEntryInput[],
  flaggedIndices: readonly number[] = [],
): AuditorDraftRow[] {
  const flaggedSet = new Set(flaggedIndices);
  if (entries.length === 0) {
    auditorRowCounter += 1;
    return [
      {
        id: `audit-row-${auditorRowCounter}`,
        source: 'grid_electricity',
        quantityText: '',
        unit: EMISSION_FACTORS.grid_electricity.inputUnit,
        basis: 'measured',
        label: '',
        flagged: true,
      },
    ];
  }
  return entries.map((entry, idx) => {
    auditorRowCounter += 1;
    return {
      id: `audit-row-${auditorRowCounter}`,
      source: entry.source,
      quantityText:
        Number.isFinite(entry.quantity) && entry.quantity > 0
          ? String(entry.quantity)
          : '',
      unit: EMISSION_FACTORS[entry.source].inputUnit,
      basis: entry.basis,
      label: entry.label ?? '',
      flagged: flaggedSet.has(idx),
    };
  });
}

/**
 * Deterministic client-side offline fallback for Advisor cuts (when network/API fails).
 * Mirrors the server fallback strictly with 1–30% bounds and sources present in baseline.
 */
export function buildClientFallbackAdvisorCuts(
  baseline: CalculationResult,
  language: Language,
  unitPrices: Partial<Record<EmissionSourceId, number>> = {},
): {
  cuts: MissionAdvisorCut[];
  plan: CombinedPlanResult;
} {
  const activeSourceMap = new Map(
    baseline.bySource
      .filter((s) => s.kgCo2e > 0 && s.totalQuantity > 0)
      .map((s) => [s.source, s]),
  );

  const recommended = getRecommendedMeasures(baseline);
  const cuts: MissionAdvisorCut[] = [];

  for (const rec of recommended) {
    if (cuts.length >= 3) break;
    const summary = activeSourceMap.get(rec.targetSource);
    if (!summary) continue;

    const pct = Math.round(FALLBACK_MEASURE_PERCENT[rec.measure.id] ?? 10);
    const isSolar =
      rec.measure.whatIfType === 'solar' &&
      rec.targetSource === 'grid_electricity';
    const unitPriceUsedInr =
      unitPrices[rec.targetSource] ??
      MISSION_DEFAULT_UNIT_PRICES_INR[rec.targetSource];
    const id = `mission-cut-${cuts.length + 1}-${rec.targetSource}`;

    const scenarioInput: PlannerScenarioInput = isSolar
      ? {
          id,
          type: 'solar',
          measureId: rec.measure.id,
          inputMode: 'kwh',
          monthlyKwh: roundTo((summary.totalQuantity * pct) / 100, 2),
          percentReduction: pct,
          electricityPricePerKwh: unitPriceUsedInr,
        }
      : {
          id,
          type: 'percentReduction',
          measureId: rec.measure.id,
          source: rec.targetSource,
          percentReduction: pct,
          pricePerUnit: unitPriceUsedInr,
        };

    const evaluated = evaluateScenario(baseline, scenarioInput);
    cuts.push({
      id,
      source: rec.targetSource,
      percentReduction: pct,
      title: rec.measure.title[language],
      reason: rec.measure.whatToDo[language],
      isSolar,
      measureId: rec.measure.id,
      emissionsAvoidedKg: evaluated.emissionsAvoidedKg,
      emissionsAvoidedTonnes: evaluated.emissionsAvoidedTonnes,
      monthlyCostSavingsInr: evaluated.monthlyCostSavingsInr ?? 0,
      unitPriceUsedInr,
      hasNeedsReviewFactor:
        EMISSION_FACTORS[rec.targetSource].status === 'needs_review',
      scenarioInput,
    });
  }

  if (cuts.length === 0) {
    const top = baseline.bySource.find(
      (s) => s.kgCo2e > 0 && s.totalQuantity > 0,
    );
    if (top) {
      const unitPriceUsedInr =
        unitPrices[top.source] ?? MISSION_DEFAULT_UNIT_PRICES_INR[top.source];
      const id = `mission-cut-1-${top.source}`;
      const scenarioInput: PlannerScenarioInput = {
        id,
        type: 'percentReduction',
        source: top.source,
        percentReduction: 10,
        pricePerUnit: unitPriceUsedInr,
      };
      const evaluated = evaluateScenario(baseline, scenarioInput);
      cuts.push({
        id,
        source: top.source,
        percentReduction: 10,
        title:
          language === 'hi'
            ? 'मुख्य ईंधन और बिजली की खपत में 10% बचत'
            : 'Trim top energy use by 10%',
        reason:
          language === 'hi'
            ? 'मशीनों की नियमित जांच और बंद समय में उपकरण बंद रखने से खपत घटती है।'
            : 'Regular maintenance and switching off idle equipment cut monthly use.',
        isSolar: false,
        emissionsAvoidedKg: evaluated.emissionsAvoidedKg,
        emissionsAvoidedTonnes: evaluated.emissionsAvoidedTonnes,
        monthlyCostSavingsInr: evaluated.monthlyCostSavingsInr ?? 0,
        unitPriceUsedInr,
        hasNeedsReviewFactor:
          EMISSION_FACTORS[top.source].status === 'needs_review',
        scenarioInput,
      });
    }
  }

  const plan = evaluateCombinedPlan(
    baseline,
    cuts.map((c) => c.scenarioInput),
  );
  return { cuts, plan };
}

/**
 * Deterministic Sourcing agent (Step 6, fixed code — no AI).
 * Matches each Advisor cut to the top relevant Marketplace vendor, preferring
 * distinct vendors across cuts when multiple vendors fit the category.
 */
export function matchTopVendorPerCut(
  baseline: CalculationResult,
  cuts: readonly MissionAdvisorCut[],
  vendors: readonly MarketplaceVendor[],
): CutVendorMatch[] {
  const usedVendorIds = new Set<string>();
  const matches: CutVendorMatch[] = [];

  for (const cut of cuts) {
    const evaluated = evaluateScenario(baseline, cut.scenarioInput);
    const categories = getCategoriesForScenario(evaluated);

    let chosen: MarketplaceVendor | undefined;
    for (const cat of categories) {
      const candidate = vendors.find(
        (v) => v.category === cat && !usedVendorIds.has(v.id),
      );
      if (candidate) {
        chosen = candidate;
        break;
      }
    }

    if (!chosen) {
      for (const cat of categories) {
        const candidate = vendors.find((v) => v.category === cat);
        if (candidate) {
          chosen = candidate;
          break;
        }
      }
    }

    if (chosen) {
      usedVendorIds.add(chosen.id);
      matches.push({ cut, vendor: chosen });
    }
  }

  return matches;
}

/**
 * Deterministic JSON report export for Reporter agent (Step 7).
 * Includes explicit `factor_status` on every entry and recommended cut.
 */
export function buildMissionReportJson(input: {
  calculation: CalculationResult;
  plan: CombinedPlanResult | null;
  cuts: readonly MissionAdvisorCut[];
  vendorMatches: readonly CutVendorMatch[];
  factoryName: string;
  billingPeriod: string;
  isExampleData: boolean;
  disclaimer: string;
  lang: Language;
}): string {
  const payload = {
    app: 'GreenAwaaz',
    generatedAt: new Date().toISOString(),
    factoryName: input.factoryName.trim() || null,
    billingPeriod: input.billingPeriod,
    isExampleData: input.isExampleData,
    totals: {
      totalKgCo2e: input.calculation.totalKgCo2e,
      totalTonnesCo2e: input.calculation.totalTonnesCo2e,
      avoidedKgCo2e: input.plan?.netAvoidedKgCo2e ?? 0,
      avoidedTonnesCo2e: input.plan?.netAvoidedTonnesCo2e ?? 0,
      monthlyCostSavingsInr: input.plan?.totalMonthlyCostSavingsInr ?? 0,
    },
    entries: input.calculation.entries.map((entry) => ({
      source: entry.source,
      quantity: entry.quantity,
      unit: entry.unit,
      basis: entry.basis,
      kgCo2e: entry.kgCo2e,
      tonnesCo2e: entry.tonnesCo2e,
      factor_value: entry.factorValue,
      factor_unit: entry.factorUnit,
      factor_source: EMISSION_FACTORS[entry.source].source,
      factor_status: entry.factorStatus,
    })),
    recommendedCuts: input.cuts.map((cut) => ({
      id: cut.id,
      title: cut.title,
      source: cut.source,
      percentReduction: cut.percentReduction,
      emissionsAvoidedKg: cut.emissionsAvoidedKg,
      emissionsAvoidedTonnes: cut.emissionsAvoidedTonnes,
      monthlyCostSavingsInr: cut.monthlyCostSavingsInr,
      factor_status: cut.hasNeedsReviewFactor ? 'needs_review' : 'verified',
    })),
    matchedVendors: input.vendorMatches.map((m) => ({
      cutId: m.cut.id,
      cutTitle: m.cut.title,
      vendorId: m.vendor.id,
      vendorName: m.vendor.name[input.lang],
      city: m.vendor.city[input.lang],
      category: m.vendor.category,
    })),
    disclaimer: input.disclaimer,
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Converts Advisor cuts into editable Step 3 What-If action rows (enabled by default).
 */
export function advisorCutsToWhatIfActions(
  cuts: readonly MissionAdvisorCut[],
): WhatIfActionItem[] {
  return cuts.map((cut) => ({
    id: cut.id,
    title: cut.title,
    reason: cut.reason,
    source: cut.source,
    percentReduction: Math.max(0, Math.min(30, Math.round(cut.percentReduction))),
    enabled: true,
    isSolar: cut.isSolar,
    isCustom: false,
    ...(cut.measureId ? { measureId: cut.measureId } : {}),
  }));
}

/**
 * Deterministic live What-If calculator for Step 3.
 * Recalculates kg saved, ₹ saved (ONLY when a positive price is entered for that source),
 * and combined Before/After totals without double-counting overlapping cuts.
 */
export function evaluateLiveWhatIfPlan(
  baseline: CalculationResult,
  actions: readonly WhatIfActionItem[],
  userPrices: Partial<Record<EmissionSourceId, number>> = {},
): WhatIfLiveSummary {
  const sourceQtyMap = new Map(
    baseline.bySource.map((s) => [s.source, s.totalQuantity]),
  );

  const rows: WhatIfRowEvaluation[] = [];
  const activeScenarios: PlannerScenarioInput[] = [];
  let rupeesSum = 0;
  let hasAnyRupees = false;

  for (const action of actions) {
    const clampedPct = Math.max(
      0,
      Math.min(30, Math.round(action.percentReduction)),
    );
    const hasNeedsReviewFactor =
      EMISSION_FACTORS[action.source].status === 'needs_review';
    const rawPrice = userPrices[action.source];
    const validPrice =
      typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0
        ? roundTo(rawPrice, 2)
        : undefined;

    if (!action.enabled || clampedPct <= 0) {
      rows.push({
        action: { ...action, percentReduction: clampedPct },
        kgSaved: 0,
        rupeesSaved: validPrice !== undefined ? 0 : null,
        hasNeedsReviewFactor,
        scenarioInput: null,
      });
      continue;
    }

    const baseQty = sourceQtyMap.get(action.source) ?? 0;
    const scenarioInput: PlannerScenarioInput =
      action.isSolar && action.source === 'grid_electricity'
        ? {
            id: action.id,
            type: 'solar',
            ...(action.measureId ? { measureId: action.measureId } : {}),
            inputMode: 'kwh',
            monthlyKwh: roundTo((baseQty * clampedPct) / 100, 2),
            percentReduction: clampedPct,
            ...(validPrice !== undefined
              ? { electricityPricePerKwh: validPrice }
              : {}),
          }
        : {
            id: action.id,
            type: 'percentReduction',
            ...(action.measureId ? { measureId: action.measureId } : {}),
            source: action.source,
            percentReduction: clampedPct,
            ...(validPrice !== undefined ? { pricePerUnit: validPrice } : {}),
          };

    const evaluated = evaluateScenario(baseline, scenarioInput);
    const rupeesSaved =
      evaluated.monthlyCostSavingsInr !== undefined
        ? evaluated.monthlyCostSavingsInr
        : null;

    if (rupeesSaved !== null) {
      rupeesSum += rupeesSaved;
      hasAnyRupees = true;
    }

    activeScenarios.push(scenarioInput);
    rows.push({
      action: { ...action, percentReduction: clampedPct },
      kgSaved: evaluated.emissionsAvoidedKg,
      rupeesSaved,
      hasNeedsReviewFactor,
      scenarioInput,
    });
  }

  const combinedPlan = evaluateCombinedPlan(baseline, activeScenarios);
  const beforeKg = baseline.totalKgCo2e;
  const beforeTonnes = baseline.totalTonnesCo2e;
  const afterKg = combinedPlan.afterKgCo2e;
  const afterTonnes = combinedPlan.afterTonnesCo2e;
  const savedKg = combinedPlan.netAvoidedKgCo2e;
  const savedTonnes = combinedPlan.netAvoidedTonnesCo2e;
  const percentDrop =
    beforeKg > 0 ? roundTo((savedKg / beforeKg) * 100, 1) : 0;

  return {
    rows,
    beforeKg,
    beforeTonnes,
    afterKg,
    afterTonnes,
    savedKg,
    savedTonnes,
    percentDrop,
    totalRupeesSaved: hasAnyRupees
      ? (combinedPlan.totalMonthlyCostSavingsInr ?? roundTo(rupeesSum, 2))
      : null,
    activeScenarios,
    combinedPlan,
  };
}

export const SAVED_MISSION_PLAN_KEY = 'greenawaaz_saved_mission_plan_v1';

export function saveMissionPlanToStorage(plan: SavedMissionPlan): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(SAVED_MISSION_PLAN_KEY, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function loadMissionPlanFromStorage(): SavedMissionPlan | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVED_MISSION_PLAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMissionPlan>;
    if (
      !parsed ||
      !Array.isArray(parsed.entries) ||
      !Array.isArray(parsed.actions) ||
      typeof parsed.savedAt !== 'string'
    ) {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      entries: parsed.entries,
      actions: parsed.actions,
      userPrices:
        parsed.userPrices && typeof parsed.userPrices === 'object'
          ? parsed.userPrices
          : {},
    };
  } catch {
    return null;
  }
}

/**
 * Formats real elapsed milliseconds cleanly without faking.
 */
export function formatElapsedMs(ms: number | null, lang: Language): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  const unit = lang === 'hi' ? 'मिलीसेकंड' : 'ms';
  if (ms < 1) {
    return `<1 ${unit}`;
  }
  return `${Math.round(ms).toLocaleString('en-IN')} ${unit}`;
}
