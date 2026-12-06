import type { SampleFactory } from './types.ts';

/**
 * Three realistic illustrative Indian MSME factory profiles (monthly consumption).
 * Clearly flagged as sample, illustrative data — not audited factory records.
 */
export const SAMPLE_FACTORIES: readonly SampleFactory[] = [
  {
    id: 'textile_dyeing',
    isSample: true,
    entries: [
      {
        source: 'coal',
        quantity: 18000,
        unit: 'kg',
        basis: 'measured',
        label: 'Coal-fired steam boiler',
      },
      {
        source: 'grid_electricity',
        quantity: 14500,
        unit: 'kWh',
        basis: 'measured',
        label: 'Dyeing jiggers, pumps & lighting',
      },
      {
        source: 'diesel',
        quantity: 650,
        unit: 'litres',
        basis: 'estimated',
        label: 'Backup diesel generator',
      },
    ],
  },
  {
    id: 'small_foundry',
    isSample: true,
    entries: [
      {
        source: 'grid_electricity',
        quantity: 32000,
        unit: 'kWh',
        basis: 'measured',
        label: 'Induction furnace & workshop power',
      },
      {
        source: 'lpg',
        quantity: 850,
        unit: 'kg',
        basis: 'measured',
        label: 'Ladle preheating & core baking',
      },
      {
        source: 'diesel',
        quantity: 420,
        unit: 'litres',
        basis: 'estimated',
        label: 'Backup diesel generator',
      },
    ],
  },
  {
    id: 'packaging_unit',
    isSample: true,
    entries: [
      {
        source: 'grid_electricity',
        quantity: 9200,
        unit: 'kWh',
        basis: 'measured',
        label: 'Corrugation & die-cutting lines',
      },
      {
        source: 'diesel',
        quantity: 380,
        unit: 'litres',
        basis: 'measured',
        label: 'Backup diesel generator',
      },
      {
        source: 'lpg',
        quantity: 240,
        unit: 'kg',
        basis: 'estimated',
        label: 'LPG warehouse forklift',
      },
    ],
  },
] as const;

/**
 * Home screen quick-launch demo scenarios (clearly labeled as sample data, not a real factory).
 */
export const DEMO_SCENARIOS: readonly SampleFactory[] = [
  {
    id: 'dyeing_unit',
    isSample: true,
    entries: [
      {
        source: 'coal',
        quantity: 18000,
        unit: 'kg',
        basis: 'measured',
        label: 'Coal-fired steam boiler',
      },
      {
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
        basis: 'measured',
        label: 'Dyeing jiggers, pumps & lighting',
      },
    ],
  },
  {
    id: 'foundry',
    isSample: true,
    entries: [
      {
        source: 'grid_electricity',
        quantity: 42000,
        unit: 'kWh',
        basis: 'measured',
        label: 'Induction furnace & workshop power',
      },
      {
        source: 'diesel',
        quantity: 650,
        unit: 'litres',
        basis: 'estimated',
        label: 'Backup diesel generator',
      },
    ],
  },
  {
    id: 'bakery',
    isSample: true,
    entries: [
      {
        source: 'lpg',
        quantity: 600,
        unit: 'kg',
        basis: 'measured',
        label: 'Bakery ovens & burners',
      },
      {
        source: 'grid_electricity',
        quantity: 3500,
        unit: 'kWh',
        basis: 'measured',
        label: 'Mixers, chillers & lighting',
      },
    ],
  },
] as const;

