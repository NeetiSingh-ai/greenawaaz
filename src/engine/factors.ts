import type { EmissionFactorConfig, EmissionSourceId, EmissionUnit } from './types.ts';

/**
 * Standard emission factors for Stage 1 of GreenAwaaz.
 * All factors are deterministic constants — no AI or dynamic guessing is used in calculations.
 */
export const EMISSION_FACTORS: Record<EmissionSourceId, EmissionFactorConfig> = {
  // Grid electricity (Scope 2): Central Electricity Authority (CEA) CO2 Baseline Database
  // for the Indian Power Sector, Version 20.0 (FY2023-24), all-India weighted average grid factor.
  // Verified baseline; newer CEA database editions exist and should replace this value once audited.
  grid_electricity: {
    id: 'grid_electricity',
    value: 0.727,
    unit: 'kg CO2 per kWh',
    inputUnit: 'kWh',
    source: 'CEA CO2 Baseline Database v20.0, FY2023-24, all-India weighted average',
    version: 'CEA v20.0 (FY2023-24)',
    status: 'verified',
  },
  // Diesel (Scope 1): High-speed diesel (HSD) used in backup DG sets, boilers, or on-site vehicles.
  // Derived from IPCC 2006 stationary/mobile combustion default energy content and CO2 factor
  // as published in the India GHG Program emission factors workbook.
  diesel: {
    id: 'diesel',
    value: 2.6444,
    unit: 'kg CO2 per litre',
    inputUnit: 'litres',
    source: 'IPCC factor as cited by India GHG Program',
    version: 'India GHG Program / IPCC 2006',
    status: 'verified',
  },
  // Petrol / motor spirit (Scope 1): Used in light utility vehicles or small petrol equipment.
  // Derived from IPCC 2006 default net calorific value and CO2 emission factor per litre
  // as cited by the India GHG Program.
  petrol: {
    id: 'petrol',
    value: 2.27193,
    unit: 'kg CO2 per litre',
    inputUnit: 'litres',
    source: 'IPCC factor as cited by India GHG Program',
    version: 'India GHG Program / IPCC 2006',
    status: 'verified',
  },
  // LPG (Scope 1): Liquefied petroleum gas used in industrial ovens, burners, preheating, or forklifts.
  // Uses the IPCC 2006 default CO2 factor by mass (kg). Marked 'needs_review' until reconciled
  // against supplier-specific Indian commercial propane/butane blend composition.
  lpg: {
    id: 'lpg',
    value: 2.985,
    unit: 'kg CO2 per kg',
    inputUnit: 'kg',
    source: 'IPCC 2006 default',
    version: 'IPCC 2006 default',
    status: 'needs_review',
  },
  // Coal (Scope 1): Thermal coal burned in MSME steam boilers and furnaces.
  // Approximate value combining the IPCC 2006 default CO2 intensity with a typical Indian
  // thermal coal net calorific value. Marked 'needs_review' because actual emissions vary
  // significantly with coal grade, moisture, and ash content (GCV).
  coal: {
    id: 'coal',
    value: 1.9,
    unit: 'kg CO2 per kg',
    inputUnit: 'kg',
    source: 'IPCC 2006 default on typical Indian thermal coal, approximate',
    version: 'IPCC 2006 default (approximate)',
    status: 'needs_review',
  },
  // Piped natural gas / PNG (Scope 1): City Gas Distribution (CGD) pipeline gas billed in SCM.
  // Approximate IPCC 2006 default converted to Standard Cubic Metres (SCM). Marked 'needs_review'
  // because gas calorific value varies slightly across CGD networks and billing pressure/temperature.
  piped_natural_gas: {
    id: 'piped_natural_gas',
    value: 2.0,
    unit: 'kg CO2 per SCM',
    inputUnit: 'SCM',
    source: 'IPCC 2006 default, approximate',
    version: 'IPCC 2006 default (approximate)',
    status: 'needs_review',
  },
};

export const SUPPORTED_SOURCES: readonly EmissionSourceId[] = [
  'grid_electricity',
  'diesel',
  'petrol',
  'lpg',
  'coal',
  'piped_natural_gas',
] as const;

export const SUPPORTED_UNITS: readonly EmissionUnit[] = [
  'kWh',
  'litres',
  'kg',
  'SCM',
] as const;

export function getFactorConfig(source: EmissionSourceId): EmissionFactorConfig {
  return EMISSION_FACTORS[source];
}

export function isSupportedSource(value: unknown): value is EmissionSourceId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(EMISSION_FACTORS, value)
  );
}

export function isSupportedUnit(value: unknown): value is EmissionUnit {
  return (
    typeof value === 'string' &&
    (SUPPORTED_UNITS as readonly string[]).includes(value)
  );
}
