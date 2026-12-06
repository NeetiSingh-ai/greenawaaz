import { getMeasureById } from '../advisor/library.ts';
import { isSupportedSource } from '../engine/factors.ts';
import type { EmissionEntryInput } from '../engine/types.ts';
import { MAX_QUANTITY, validateCalculationPayload } from '../engine/validation.ts';
import {
  buildBilingualError,
  localizeValidationError,
  type BilingualMessage,
  type PriceFieldKey,
  type ServerErrorKey,
} from '../i18n/translations.ts';
import type {
  FuelSwitchScenarioInput,
  PercentReductionScenarioInput,
  PlannerScenarioInput,
  SolarScenarioInput,
} from './types.ts';

export const DEFAULT_SOLAR_UNITS_PER_KWP = 120;
export const MAX_SCENARIOS_IN_PLAN = 20;
export const MAX_SOLAR_KWP = 100_000;
export const MAX_SOLAR_UNITS_PER_KWP = 500;
export const MAX_PRICE_PER_UNIT = 100_000;

export interface PlannerValidationSuccess<T> {
  ok: true;
  data: T;
}

export interface PlannerValidationFailure {
  ok: false;
  error: string;
  errorKey: ServerErrorKey;
  errorParams?: Record<string, string | number>;
  errorLocalized: BilingualMessage;
}

export type PlannerValidationOutcome<T> =
  | PlannerValidationSuccess<T>
  | PlannerValidationFailure;

function fail(
  errorKey: ServerErrorKey,
  errorParams?: Record<string, string | number>,
): PlannerValidationFailure {
  return {
    ok: false,
    ...buildBilingualError(errorKey, errorParams),
  };
}

function isFiniteNonNegative(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function validateOptionalPrice(
  val: unknown,
  priceFieldKey: PriceFieldKey,
): PlannerValidationOutcome<number | undefined> {
  if (val === undefined || val === null || val === '') {
    return { ok: true, data: undefined };
  }
  if (!isFiniteNonNegative(val)) {
    return fail('PLANNER_PRICE_INVALID', { priceFieldKey });
  }
  if (val > MAX_PRICE_PER_UNIT) {
    return fail('PLANNER_PRICE_MAX', {
      priceFieldKey,
      max: MAX_PRICE_PER_UNIT,
    });
  }
  return { ok: true, data: val };
}

function sanitizeId(raw: unknown, fallback: string): string {
  if (
    typeof raw === 'string' &&
    raw.trim().length > 0 &&
    raw.trim().length <= 64
  ) {
    return raw.trim();
  }
  return fallback;
}

function validateOptionalMeasureId(
  raw: unknown,
): PlannerValidationOutcome<string | undefined> {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, data: undefined };
  }
  if (typeof raw !== 'string' || !getMeasureById(raw)) {
    return fail('PLANNER_UNKNOWN_MEASURE');
  }
  return { ok: true, data: raw };
}

export function validateScenarioInput(
  raw: unknown,
  index = 0,
): PlannerValidationOutcome<PlannerScenarioInput> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('PLANNER_SCENARIO_OBJECT');
  }

  const obj = raw as Record<string, unknown>;
  const id = sanitizeId(obj.id, `scenario-${index + 1}`);
  const measureCheck = validateOptionalMeasureId(obj.measureId);
  if (!measureCheck.ok) return measureCheck;
  const measureId = measureCheck.data;

  if (obj.type === 'solar') {
    const inputMode = obj.inputMode;
    if (inputMode !== 'kwh' && inputMode !== 'kwp') {
      return fail('PLANNER_SOLAR_MODE');
    }

    const priceCheck = validateOptionalPrice(
      obj.electricityPricePerKwh,
      'electricityPrice',
    );
    if (!priceCheck.ok) return priceCheck;

    if (inputMode === 'kwh') {
      if (!isFiniteNonNegative(obj.monthlyKwh)) {
        return fail('PLANNER_SOLAR_KWH_INVALID');
      }
      if (obj.monthlyKwh > MAX_QUANTITY) {
        return fail('PLANNER_SOLAR_KWH_MAX', { max: MAX_QUANTITY });
      }

      const optionalPercentReduction =
        typeof obj.percentReduction === 'number' &&
        Number.isFinite(obj.percentReduction) &&
        obj.percentReduction >= 0 &&
        obj.percentReduction <= 100
          ? Math.round(obj.percentReduction)
          : undefined;

      const valid: SolarScenarioInput = {
        id,
        type: 'solar',
        ...(measureId ? { measureId } : {}),
        inputMode: 'kwh',
        monthlyKwh: obj.monthlyKwh,
        ...(priceCheck.data !== undefined
          ? { electricityPricePerKwh: priceCheck.data }
          : {}),
        ...(optionalPercentReduction !== undefined
          ? { percentReduction: optionalPercentReduction }
          : {}),
      };
      return { ok: true, data: valid };
    }

    // kwp mode
    if (!isFiniteNonNegative(obj.systemSizeKwp)) {
      return fail('PLANNER_SOLAR_KWP_INVALID');
    }
    if (obj.systemSizeKwp > MAX_SOLAR_KWP) {
      return fail('PLANNER_SOLAR_KWP_MAX', { max: MAX_SOLAR_KWP });
    }

    const rawYield =
      obj.unitsPerKwpPerMonth === undefined
        ? DEFAULT_SOLAR_UNITS_PER_KWP
        : obj.unitsPerKwpPerMonth;
    if (
      typeof rawYield !== 'number' ||
      !Number.isFinite(rawYield) ||
      rawYield <= 0
    ) {
      return fail('PLANNER_SOLAR_YIELD_INVALID');
    }
    if (rawYield > MAX_SOLAR_UNITS_PER_KWP) {
      return fail('PLANNER_SOLAR_YIELD_MAX', { max: MAX_SOLAR_UNITS_PER_KWP });
    }

    const valid: SolarScenarioInput = {
      id,
      type: 'solar',
      ...(measureId ? { measureId } : {}),
      inputMode: 'kwp',
      systemSizeKwp: obj.systemSizeKwp,
      unitsPerKwpPerMonth: rawYield,
      ...(priceCheck.data !== undefined
        ? { electricityPricePerKwh: priceCheck.data }
        : {}),
    };
    return { ok: true, data: valid };
  }

  if (obj.type === 'fuelSwitch') {
    if (!isSupportedSource(obj.oldSource)) {
      return fail('PLANNER_FUEL_OLD_UNSUPPORTED');
    }
    if (!isSupportedSource(obj.newSource)) {
      return fail('PLANNER_FUEL_NEW_UNSUPPORTED');
    }
    if (obj.oldSource === obj.newSource) {
      return fail('PLANNER_FUEL_SAME');
    }
    if (!isFiniteNonNegative(obj.oldQuantityReplaced)) {
      return fail('PLANNER_FUEL_OLD_QTY_INVALID');
    }
    if (obj.oldQuantityReplaced > MAX_QUANTITY) {
      return fail('PLANNER_FUEL_OLD_QTY_MAX', { max: MAX_QUANTITY });
    }
    if (!isFiniteNonNegative(obj.newQuantityNeeded)) {
      return fail('PLANNER_FUEL_NEW_QTY_INVALID');
    }
    if (obj.newQuantityNeeded > MAX_QUANTITY) {
      return fail('PLANNER_FUEL_NEW_QTY_MAX', { max: MAX_QUANTITY });
    }

    const oldPriceCheck = validateOptionalPrice(
      obj.oldPricePerUnit,
      'oldFuelPrice',
    );
    if (!oldPriceCheck.ok) return oldPriceCheck;

    const newPriceCheck = validateOptionalPrice(
      obj.newPricePerUnit,
      'newFuelPrice',
    );
    if (!newPriceCheck.ok) return newPriceCheck;

    const valid: FuelSwitchScenarioInput = {
      id,
      type: 'fuelSwitch',
      ...(measureId ? { measureId } : {}),
      oldSource: obj.oldSource,
      oldQuantityReplaced: obj.oldQuantityReplaced,
      newSource: obj.newSource,
      newQuantityNeeded: obj.newQuantityNeeded,
      ...(oldPriceCheck.data !== undefined
        ? { oldPricePerUnit: oldPriceCheck.data }
        : {}),
      ...(newPriceCheck.data !== undefined
        ? { newPricePerUnit: newPriceCheck.data }
        : {}),
    };
    return { ok: true, data: valid };
  }

  if (obj.type === 'percentReduction') {
    if (!isSupportedSource(obj.source)) {
      return fail('PLANNER_PERCENT_SOURCE_UNSUPPORTED');
    }
    if (!isFiniteNonNegative(obj.percentReduction)) {
      return fail('PLANNER_PERCENT_INVALID');
    }
    if (obj.percentReduction > 100) {
      return fail('PLANNER_PERCENT_MAX');
    }

    const priceCheck = validateOptionalPrice(obj.pricePerUnit, 'unitPrice');
    if (!priceCheck.ok) return priceCheck;

    const valid: PercentReductionScenarioInput = {
      id,
      type: 'percentReduction',
      ...(measureId ? { measureId } : {}),
      source: obj.source,
      percentReduction: obj.percentReduction,
      ...(priceCheck.data !== undefined
        ? { pricePerUnit: priceCheck.data }
        : {}),
    };
    return { ok: true, data: valid };
  }

  return fail('PLANNER_SCENARIO_TYPE_UNSUPPORTED');
}

export function validateEvaluateScenarioPayload(
  payload: unknown,
): PlannerValidationOutcome<{
  entries: EmissionEntryInput[];
  scenario: PlannerScenarioInput;
}> {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return fail('PLANNER_INVALID_BODY');
  }
  const obj = payload as Record<string, unknown>;
  const baselineCheck = validateCalculationPayload({ entries: obj.entries });
  if (!baselineCheck.ok) {
    const first = baselineCheck.fieldErrors[0];
    return {
      ok: false,
      error: baselineCheck.error,
      errorKey: first?.code ?? 'INVALID_PAYLOAD',
      errorLocalized: first
        ? {
            en: localizeValidationError(first, 'en'),
            hi: localizeValidationError(first, 'hi'),
          }
        : buildBilingualError('INVALID_PAYLOAD').errorLocalized,
    };
  }
  const scenarioCheck = validateScenarioInput(obj.scenario, 0);
  if (!scenarioCheck.ok) {
    return scenarioCheck;
  }
  return {
    ok: true,
    data: {
      entries: baselineCheck.entries,
      scenario: scenarioCheck.data,
    },
  };
}

export function validateCombinedPlanPayload(
  payload: unknown,
): PlannerValidationOutcome<{
  entries: EmissionEntryInput[];
  scenarios: PlannerScenarioInput[];
  extraMeasureIds: string[];
}> {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return fail('PLANNER_INVALID_BODY');
  }
  const obj = payload as Record<string, unknown>;
  const baselineCheck = validateCalculationPayload({ entries: obj.entries });
  if (!baselineCheck.ok) {
    const first = baselineCheck.fieldErrors[0];
    return {
      ok: false,
      error: baselineCheck.error,
      errorKey: first?.code ?? 'INVALID_PAYLOAD',
      errorLocalized: first
        ? {
            en: localizeValidationError(first, 'en'),
            hi: localizeValidationError(first, 'hi'),
          }
        : buildBilingualError('INVALID_PAYLOAD').errorLocalized,
    };
  }

  if (!Array.isArray(obj.scenarios)) {
    return fail('PLANNER_SCENARIOS_ARRAY');
  }
  if (obj.scenarios.length > MAX_SCENARIOS_IN_PLAN) {
    return fail('PLANNER_SCENARIOS_MAX', {
      count: obj.scenarios.length,
      max: MAX_SCENARIOS_IN_PLAN,
    });
  }

  const sanitizedScenarios: PlannerScenarioInput[] = [];
  for (let i = 0; i < obj.scenarios.length; i++) {
    const res = validateScenarioInput(obj.scenarios[i], i);
    if (!res.ok) {
      return fail(res.errorKey, {
        ...(res.errorParams ?? {}),
        scenarioIndex: i + 1,
      });
    }
    sanitizedScenarios.push(res.data);
  }

  const extraMeasureIds: string[] = [];
  if (obj.extraMeasureIds !== undefined) {
    if (!Array.isArray(obj.extraMeasureIds)) {
      return fail('PLANNER_EXTRA_MEASURES_ARRAY');
    }
    if (obj.extraMeasureIds.length > MAX_SCENARIOS_IN_PLAN) {
      return fail('PLANNER_EXTRA_MEASURES_MAX');
    }
    for (const rawId of obj.extraMeasureIds) {
      if (typeof rawId !== 'string' || !getMeasureById(rawId)) {
        return fail('PLANNER_UNKNOWN_MEASURE');
      }
      if (!extraMeasureIds.includes(rawId)) {
        extraMeasureIds.push(rawId);
      }
    }
  }

  return {
    ok: true,
    data: {
      entries: baselineCheck.entries,
      scenarios: sanitizedScenarios,
      extraMeasureIds,
    },
  };
}
