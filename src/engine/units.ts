import { EMISSION_FACTORS, isSupportedSource } from './factors.ts';
import type { EmissionSourceId, EmissionUnit } from './types.ts';

export interface UnitConversionSuccess {
  ok: true;
  quantity: number;
  unit: EmissionUnit;
  convertedFrom?: {
    quantity: number;
    unit: string;
  };
}

export interface UnitConversionFailure {
  ok: false;
  error: string;
}

export type UnitConversionResult = UnitConversionSuccess | UnitConversionFailure;

interface UnitAliasSpec {
  canonicalUnit: EmissionUnit;
  multiplier: number;
  displayLabel: string;
}

/**
 * Deterministic unit conversion table — performed strictly in code, never by an LLM.
 * Maps real-world spoken/written units for each supported source into Stage 1 canonical units.
 */
const SOURCE_UNIT_CONVERSIONS: Record<
  EmissionSourceId,
  Record<string, UnitAliasSpec>
> = {
  grid_electricity: {
    kwh: { canonicalUnit: 'kWh', multiplier: 1, displayLabel: 'kWh' },
    'kw-h': { canonicalUnit: 'kWh', multiplier: 1, displayLabel: 'kWh' },
    unit: { canonicalUnit: 'kWh', multiplier: 1, displayLabel: 'units' },
    units: { canonicalUnit: 'kWh', multiplier: 1, displayLabel: 'units' },
    mwh: { canonicalUnit: 'kWh', multiplier: 1000, displayLabel: 'MWh' },
    'mw-h': { canonicalUnit: 'kWh', multiplier: 1000, displayLabel: 'MWh' },
  },
  diesel: {
    l: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    litre: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    litres: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    liter: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    liters: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    kl: { canonicalUnit: 'litres', multiplier: 1000, displayLabel: 'kilolitres' },
    kilolitre: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kilolitres: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kiloliter: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kiloliters: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    ml: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
    millilitre: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
    millilitres: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
  },
  petrol: {
    l: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    litre: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    litres: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    liter: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    liters: { canonicalUnit: 'litres', multiplier: 1, displayLabel: 'litres' },
    kl: { canonicalUnit: 'litres', multiplier: 1000, displayLabel: 'kilolitres' },
    kilolitre: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kilolitres: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kiloliter: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    kiloliters: {
      canonicalUnit: 'litres',
      multiplier: 1000,
      displayLabel: 'kilolitres',
    },
    ml: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
    millilitre: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
    millilitres: {
      canonicalUnit: 'litres',
      multiplier: 0.001,
      displayLabel: 'millilitres',
    },
  },
  lpg: {
    kg: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kgs: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kilogram: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kilograms: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    tonne: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    tonnes: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    ton: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    tons: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    mt: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    t: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    'metric tonne': {
      canonicalUnit: 'kg',
      multiplier: 1000,
      displayLabel: 'tonnes',
    },
    'metric tonnes': {
      canonicalUnit: 'kg',
      multiplier: 1000,
      displayLabel: 'tonnes',
    },
    quintal: { canonicalUnit: 'kg', multiplier: 100, displayLabel: 'quintals' },
    quintals: { canonicalUnit: 'kg', multiplier: 100, displayLabel: 'quintals' },
    g: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
    gram: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
    grams: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
  },
  coal: {
    kg: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kgs: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kilogram: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    kilograms: { canonicalUnit: 'kg', multiplier: 1, displayLabel: 'kg' },
    tonne: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    tonnes: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    ton: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    tons: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    mt: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    t: { canonicalUnit: 'kg', multiplier: 1000, displayLabel: 'tonnes' },
    'metric tonne': {
      canonicalUnit: 'kg',
      multiplier: 1000,
      displayLabel: 'tonnes',
    },
    'metric tonnes': {
      canonicalUnit: 'kg',
      multiplier: 1000,
      displayLabel: 'tonnes',
    },
    quintal: { canonicalUnit: 'kg', multiplier: 100, displayLabel: 'quintals' },
    quintals: { canonicalUnit: 'kg', multiplier: 100, displayLabel: 'quintals' },
    g: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
    gram: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
    grams: { canonicalUnit: 'kg', multiplier: 0.001, displayLabel: 'grams' },
  },
  piped_natural_gas: {
    scm: { canonicalUnit: 'SCM', multiplier: 1, displayLabel: 'SCM' },
    nm3: { canonicalUnit: 'SCM', multiplier: 1, displayLabel: 'SCM' },
    m3: { canonicalUnit: 'SCM', multiplier: 1, displayLabel: 'SCM' },
    'cubic meter': { canonicalUnit: 'SCM', multiplier: 1, displayLabel: 'SCM' },
    'cubic meters': {
      canonicalUnit: 'SCM',
      multiplier: 1,
      displayLabel: 'SCM',
    },
    'cubic metre': { canonicalUnit: 'SCM', multiplier: 1, displayLabel: 'SCM' },
    'cubic metres': {
      canonicalUnit: 'SCM',
      multiplier: 1,
      displayLabel: 'SCM',
    },
  },
};

function cleanUnitKey(rawUnit: string): string {
  return rawUnit.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Deterministically converts an extracted quantity & unit into the source's canonical unit.
 * Rejects unknown sources, unknown units, or incompatible unit-source combinations.
 */
export function convertToCanonicalUnit(
  source: unknown,
  quantity: unknown,
  rawUnit: unknown,
): UnitConversionResult {
  if (!isSupportedSource(source)) {
    return {
      ok: false,
      error: `Unsupported energy source "${String(source ?? '')}".`,
    };
  }

  if (typeof quantity !== 'number' || !Number.isFinite(quantity)) {
    return {
      ok: false,
      error: 'Quantity must be a valid finite number.',
    };
  }

  if (quantity < 0) {
    return {
      ok: false,
      error: 'Quantity cannot be negative.',
    };
  }

  if (typeof rawUnit !== 'string' || rawUnit.trim().length === 0) {
    return {
      ok: false,
      error: `Missing unit for "${source}". Expected "${EMISSION_FACTORS[source].inputUnit}".`,
    };
  }

  const key = cleanUnitKey(rawUnit);
  const table = SOURCE_UNIT_CONVERSIONS[source];

  if (!Object.prototype.hasOwnProperty.call(table, key)) {
    return {
      ok: false,
      error: `Unit "${rawUnit}" is not supported for "${source}". Expected "${EMISSION_FACTORS[source].inputUnit}".`,
    };
  }

  const spec = table[key];
  const convertedQuantity = Number((quantity * spec.multiplier).toPrecision(12));

  if (spec.multiplier !== 1) {
    return {
      ok: true,
      quantity: convertedQuantity,
      unit: spec.canonicalUnit,
      convertedFrom: {
        quantity,
        unit: spec.displayLabel,
      },
    };
  }

  return {
    ok: true,
    quantity: convertedQuantity,
    unit: spec.canonicalUnit,
  };
}
