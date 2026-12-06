import { describe, expect, it } from 'vitest';
import { calculateEmissions, roundTo } from '../calculator.ts';
import { EMISSION_FACTORS } from '../factors.ts';
import { DEMO_SCENARIOS, SAMPLE_FACTORIES } from '../samples.ts';
import type { EmissionEntryInput } from '../types.ts';
import { MAX_ENTRIES, MAX_QUANTITY, validateCalculationPayload } from '../validation.ts';

describe('Emission factors configuration', () => {
  it('defines all six required Indian MSME factors with expected values and review statuses', () => {
    expect(EMISSION_FACTORS.grid_electricity).toMatchObject({
      value: 0.727,
      inputUnit: 'kWh',
      status: 'verified',
    });
    expect(EMISSION_FACTORS.grid_electricity.source).toContain('CEA CO2 Baseline Database v20.0');

    expect(EMISSION_FACTORS.diesel).toMatchObject({
      value: 2.6444,
      inputUnit: 'litres',
      status: 'verified',
    });
    expect(EMISSION_FACTORS.petrol).toMatchObject({
      value: 2.27193,
      inputUnit: 'litres',
      status: 'verified',
    });
    expect(EMISSION_FACTORS.lpg).toMatchObject({
      value: 2.985,
      inputUnit: 'kg',
      status: 'needs_review',
    });
    expect(EMISSION_FACTORS.coal).toMatchObject({
      value: 1.9,
      inputUnit: 'kg',
      status: 'needs_review',
    });
    expect(EMISSION_FACTORS.piped_natural_gas).toMatchObject({
      value: 2.0,
      inputUnit: 'SCM',
      status: 'needs_review',
    });
  });
});

describe('Deterministic emissions calculator — individual factors', () => {
  it('calculates grid electricity (kWh) accurately and marks as verified', () => {
    const result = calculateEmissions([
      { source: 'grid_electricity', quantity: 1000, unit: 'kWh', basis: 'measured' },
    ]);
    expect(result.totalKgCo2e).toBe(727);
    expect(result.totalTonnesCo2e).toBe(0.727);
    expect(result.hasNeedsReviewFactor).toBe(false);
    expect(result.bySource[0].sharePercent).toBe(100);
    expect(result.factorsUsed).toHaveLength(1);
    expect(result.factorsUsed[0]).toMatchObject({
      sourceId: 'grid_electricity',
      value: 0.727,
      status: 'verified',
    });
  });

  it('calculates diesel (litres) accurately', () => {
    const result = calculateEmissions([
      { source: 'diesel', quantity: 500, unit: 'litres', basis: 'measured' },
    ]);
    expect(result.totalKgCo2e).toBe(1322.2);
    expect(result.totalTonnesCo2e).toBe(1.3222);
    expect(result.hasNeedsReviewFactor).toBe(false);
  });

  it('calculates petrol (litres) accurately', () => {
    const result = calculateEmissions([
      { source: 'petrol', quantity: 100, unit: 'litres', basis: 'estimated' },
    ]);
    expect(result.totalKgCo2e).toBe(227.19);
    expect(result.totalTonnesCo2e).toBe(0.2272);
    expect(result.hasNeedsReviewFactor).toBe(false);
  });

  it('calculates LPG (kg) accurately and flags needs_review', () => {
    const result = calculateEmissions([
      { source: 'lpg', quantity: 200, unit: 'kg', basis: 'measured' },
    ]);
    expect(result.totalKgCo2e).toBe(597);
    expect(result.totalTonnesCo2e).toBe(0.597);
    expect(result.hasNeedsReviewFactor).toBe(true);
    expect(result.bySource[0].needsReview).toBe(true);
  });

  it('calculates coal (kg) accurately and flags needs_review', () => {
    const result = calculateEmissions([
      { source: 'coal', quantity: 10000, unit: 'kg', basis: 'measured' },
    ]);
    expect(result.totalKgCo2e).toBe(19000);
    expect(result.totalTonnesCo2e).toBe(19);
    expect(result.hasNeedsReviewFactor).toBe(true);
  });

  it('calculates piped natural gas (SCM) accurately and flags needs_review', () => {
    const result = calculateEmissions([
      { source: 'piped_natural_gas', quantity: 750, unit: 'SCM', basis: 'estimated' },
    ]);
    expect(result.totalKgCo2e).toBe(1500);
    expect(result.totalTonnesCo2e).toBe(1.5);
    expect(result.hasNeedsReviewFactor).toBe(true);
  });
});

describe('Unit handling, zero values, rounding, and ranking', () => {
  it('throws if mismatched unit is passed directly to calculateEmissions', () => {
    expect(() =>
      calculateEmissions([
        { source: 'grid_electricity', quantity: 100, unit: 'litres', basis: 'measured' },
      ]),
    ).toThrow(/Invalid unit/);
  });

  it('handles zero quantities cleanly without NaN or negative zero', () => {
    const result = calculateEmissions([
      { source: 'grid_electricity', quantity: 0, unit: 'kWh', basis: 'measured' },
      { source: 'diesel', quantity: 0, unit: 'litres', basis: 'estimated' },
    ]);
    expect(result.totalKgCo2e).toBe(0);
    expect(result.totalTonnesCo2e).toBe(0);
    expect(result.bySource).toHaveLength(2);
    for (const row of result.bySource) {
      expect(row.kgCo2e).toBe(0);
      expect(row.sharePercent).toBe(0);
      expect(Number.isNaN(row.sharePercent)).toBe(false);
    }
  });

  it('rounds fractional emissions consistently to 2 decimals (kg), 4 decimals (tonnes), and 1 decimal (%)', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(-0, 2)).toBe(0);

    const result = calculateEmissions([
      { source: 'petrol', quantity: 1, unit: 'litres', basis: 'measured' }, // 2.27193 kg
      { source: 'grid_electricity', quantity: 3, unit: 'kWh', basis: 'measured' }, // 2.181 kg
    ]);
    // Total raw = 4.45293 kg -> 4.45 kg, 0.0045 tonnes
    expect(result.entries[0].kgCo2e).toBe(2.27);
    expect(result.entries[1].kgCo2e).toBe(2.18);
    expect(result.totalKgCo2e).toBe(4.45);
    expect(result.totalTonnesCo2e).toBe(0.0045);
    expect(result.bySource[0].sharePercent).toBe(51);
    expect(result.bySource[1].sharePercent).toBe(49);
  });

  it('ranks sources strictly from largest to smallest and aggregates duplicate sources', () => {
    const entries: EmissionEntryInput[] = [
      { source: 'diesel', quantity: 100, unit: 'litres', basis: 'measured' }, // 264.44 kg
      { source: 'coal', quantity: 5000, unit: 'kg', basis: 'measured' }, // 9500 kg
      { source: 'diesel', quantity: 200, unit: 'litres', basis: 'estimated' }, // 528.88 kg -> total diesel 793.32 kg
      { source: 'grid_electricity', quantity: 4000, unit: 'kWh', basis: 'measured' }, // 2908 kg
    ];

    const result = calculateEmissions(entries);
    expect(result.bySource.map((s) => s.source)).toEqual([
      'coal',
      'grid_electricity',
      'diesel',
    ]);
    expect(result.bySource.map((s) => s.rank)).toEqual([1, 2, 3]);

    // Duplicate diesel entries are aggregated with basis = 'mixed'
    const dieselSummary = result.bySource[2];
    expect(dieselSummary.totalQuantity).toBe(300);
    expect(dieselSummary.kgCo2e).toBe(793.32);
    expect(dieselSummary.basis).toBe('mixed');
    expect(dieselSummary.entries).toHaveLength(2);

    // factorsUsed matches unique sources in ranked order
    expect(result.factorsUsed.map((f) => f.sourceId)).toEqual([
      'coal',
      'grid_electricity',
      'diesel',
    ]);
  });
});

describe('Server validation rules', () => {
  it('accepts valid payloads including zero and upper boundary quantity', () => {
    const res = validateCalculationPayload({
      entries: [
        { source: 'grid_electricity', quantity: 0, unit: 'kWh', basis: 'measured' },
        { source: 'coal', quantity: MAX_QUANTITY, unit: 'kg', basis: 'estimated' },
      ],
    });
    expect(res.ok).toBe(true);
  });

  it('rejects non-object payloads and empty entry lists', () => {
    expect(validateCalculationPayload(null).ok).toBe(false);
    expect(validateCalculationPayload([]).ok).toBe(false);
    expect(validateCalculationPayload({ entries: 'bad' }).ok).toBe(false);

    const empty = validateCalculationPayload({ entries: [] });
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.fieldErrors[0].code).toBe('EMPTY_ENTRIES');
    }
  });

  it('rejects negative quantities', () => {
    const res = validateCalculationPayload({
      entries: [{ source: 'diesel', quantity: -5, unit: 'litres', basis: 'measured' }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors[0].code).toBe('NEGATIVE_QUANTITY');
    }
  });

  it('rejects non-numeric, NaN, and Infinity quantities', () => {
    for (const badQuantity of ['100', null, undefined, NaN, Infinity, -Infinity, true]) {
      const res = validateCalculationPayload({
        entries: [{ source: 'diesel', quantity: badQuantity, unit: 'litres', basis: 'measured' }],
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.fieldErrors[0].code).toBe('NON_NUMERIC_QUANTITY');
      }
    }
  });

  it('rejects absurd quantities above 100,000,000', () => {
    const res = validateCalculationPayload({
      entries: [
        { source: 'grid_electricity', quantity: MAX_QUANTITY + 1, unit: 'kWh', basis: 'measured' },
      ],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors[0].code).toBe('ABSURD_QUANTITY');
    }
  });

  it('rejects unknown sources including prototype property names', () => {
    for (const badSource of ['wood_biomass', '__proto__', 'constructor', 'toString', '']) {
      const res = validateCalculationPayload({
        entries: [{ source: badSource, quantity: 10, unit: 'kg', basis: 'measured' }],
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.fieldErrors[0].code).toBe('UNKNOWN_SOURCE');
      }
    }
  });

  it('rejects unknown units and mismatched units for a valid source', () => {
    const unknownUnit = validateCalculationPayload({
      entries: [{ source: 'diesel', quantity: 10, unit: 'gallons', basis: 'measured' }],
    });
    expect(unknownUnit.ok).toBe(false);
    if (!unknownUnit.ok) {
      expect(unknownUnit.fieldErrors[0].code).toBe('UNKNOWN_UNIT');
    }

    const mismatch = validateCalculationPayload({
      entries: [{ source: 'grid_electricity', quantity: 100, unit: 'kg', basis: 'measured' }],
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.fieldErrors[0].code).toBe('UNIT_MISMATCH');
    }
  });

  it('rejects invalid basis values', () => {
    const res = validateCalculationPayload({
      entries: [{ source: 'lpg', quantity: 50, unit: 'kg', basis: 'guessed' }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors[0].code).toBe('INVALID_BASIS');
    }
  });

  it('allows up to 50 entries and rejects more than 50 entries', () => {
    const makeEntries = (n: number) =>
      Array.from({ length: n }, () => ({
        source: 'grid_electricity',
        quantity: 10,
        unit: 'kWh',
        basis: 'measured',
      }));

    expect(validateCalculationPayload({ entries: makeEntries(MAX_ENTRIES) }).ok).toBe(true);

    const tooMany = validateCalculationPayload({ entries: makeEntries(MAX_ENTRIES + 1) });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) {
      expect(tooMany.fieldErrors[0].code).toBe('TOO_MANY_ENTRIES');
    }
  });
});

describe('Sample factories', () => {
  it('provides three valid sample factories that calculate cleanly', () => {
    expect(SAMPLE_FACTORIES).toHaveLength(3);
    for (const sample of SAMPLE_FACTORIES) {
      expect(sample.isSample).toBe(true);
      const validation = validateCalculationPayload({ entries: sample.entries });
      expect(validation.ok).toBe(true);
      if (validation.ok) {
        const calc = calculateEmissions(validation.entries);
        expect(calc.totalTonnesCo2e).toBeGreaterThan(0);
        expect(calc.bySource[0].sharePercent).toBeGreaterThan(0);
        // Verify strictly descending rank order
        for (let i = 1; i < calc.bySource.length; i++) {
          expect(calc.bySource[i - 1].kgCo2e).toBeGreaterThanOrEqual(calc.bySource[i].kgCo2e);
        }
      }
    }
  });

  it('provides three demo scenarios (Dyeing unit, Foundry, Bakery) with exact monthly quantities', () => {
    expect(DEMO_SCENARIOS.map((s) => s.id)).toEqual([
      'dyeing_unit',
      'foundry',
      'bakery',
    ]);

    const dyeing = calculateEmissions(DEMO_SCENARIOS[0].entries);
    // Coal 18,000 kg (34,200 kg) + Grid 9,000 kWh (6,543 kg) = 40,743 kg = 40.743 tCO2e
    expect(dyeing.totalKgCo2e).toBe(40743);
    expect(dyeing.totalTonnesCo2e).toBe(40.743);
    expect(dyeing.hasNeedsReviewFactor).toBe(true);

    const foundry = calculateEmissions(DEMO_SCENARIOS[1].entries);
    // Grid 42,000 kWh (30,534 kg) + Diesel 650 L (1,718.86 kg) = 32,252.86 kg
    expect(foundry.totalKgCo2e).toBe(32252.86);
    expect(foundry.totalTonnesCo2e).toBe(32.2529);
    expect(foundry.hasNeedsReviewFactor).toBe(false);

    const bakery = calculateEmissions(DEMO_SCENARIOS[2].entries);
    // LPG 600 kg (1,791 kg) + Grid 3,500 kWh (2,544.5 kg) = 4,335.5 kg
    expect(bakery.totalKgCo2e).toBe(4335.5);
    expect(bakery.totalTonnesCo2e).toBe(4.3355);
    expect(bakery.hasNeedsReviewFactor).toBe(true);
  });
});
