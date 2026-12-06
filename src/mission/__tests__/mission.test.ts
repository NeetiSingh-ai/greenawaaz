import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../../../server.ts';
import { calculateEmissions } from '../../engine/calculator.ts';
import { DEMO_SCENARIOS } from '../../engine/samples.ts';
import type { EmissionEntryInput } from '../../engine/types.ts';
import { SAMPLE_VENDORS } from '../../marketplace/data.ts';
import {
  auditMissionEntries,
  buildClientFallbackAdvisorCuts,
  buildMissionReportJson,
  extractBillingMonthFromText,
  formatElapsedMs,
  matchTopVendorPerCut,
} from '../engine.ts';
import {
  handleAdvisorCutsRequest,
  sanitizeAndComputeAdvisorCuts,
} from '../../server/advisorCuts.ts';
import {
  buildCertificateFilename,
  buildCertificateSummaryText,
  computeFiguresFingerprint,
  generateCertificateId,
  type CertificateFiguresPayload,
} from '../../utils/greenCertificate.ts';

async function withServer(
  app: ReturnType<typeof createApiApp>,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Mission Advisor cuts (deterministic sanitization & calculation)', () => {
  const sampleEntries: EmissionEntryInput[] = [
    {
      source: 'grid_electricity',
      quantity: 10_000,
      unit: 'kWh',
      basis: 'measured',
      label: 'Main meter - Ravi Sharma +91 9876543210',
    },
    {
      source: 'coal',
      quantity: 5_000,
      unit: 'kg',
      basis: 'measured',
      label: 'Boiler coal',
    },
  ];

  const baseline = calculateEmissions(sampleEntries);

  it('drops sources not present in user data and percents outside 1-30, and computes exact kg and INR', () => {
    const { cuts, plan, droppedCount } = sanitizeAndComputeAdvisorCuts(
      baseline,
      [
        // Source NOT in user data -> MUST be dropped
        {
          source: 'diesel',
          percentReduction: 15,
          title: 'Cut DG runtime',
          reason: 'Should be dropped because user has no diesel.',
          isSolar: false,
        },
        // Percent > 30 -> MUST be dropped
        {
          source: 'grid_electricity',
          percentReduction: 45,
          title: 'Unrealistic electricity cut',
          reason: 'Exceeds 30% cap.',
          isSolar: true,
        },
        // Percent < 1 -> MUST be dropped
        {
          source: 'coal',
          percentReduction: 0,
          title: 'Zero cut',
          reason: 'Below 1% floor.',
          isSolar: false,
        },
        // Valid cut #1: 20% rooftop solar on grid_electricity
        {
          source: 'grid_electricity',
          percentReduction: 20,
          title: 'Install rooftop solar',
          reason: 'Offsets 20% of monthly grid power.',
          isSolar: true,
        },
        // Valid cut #2: 10% coal efficiency
        {
          source: 'coal',
          percentReduction: 10,
          title: 'Tune coal boiler',
          reason: 'Reduces unburnt coal loss by 10%.',
          isSolar: false,
        },
      ],
      { grid_electricity: 8.5, coal: 8 },
    );

    expect(droppedCount).toBe(3);
    expect(cuts).toHaveLength(2);
    expect(cuts.map((c) => c.source)).toEqual(['grid_electricity', 'coal']);

    // Deterministic check: 20% of 10,000 kWh = 2,000 kWh * 0.727 kg/kWh = 1,454 kg CO2e; 2,000 * ₹8.5 = ₹17,000
    expect(cuts[0].isSolar).toBe(true);
    expect(cuts[0].emissionsAvoidedKg).toBe(1454);
    expect(cuts[0].monthlyCostSavingsInr).toBe(17_000);
    expect(cuts[0].hasNeedsReviewFactor).toBe(false);

    // Deterministic check: 10% of 5,000 kg coal = 500 kg * 1.9 = 950 kg CO2e; 500 * ₹8 = ₹4,000
    expect(cuts[1].emissionsAvoidedKg).toBe(950);
    expect(cuts[1].monthlyCostSavingsInr).toBe(4_000);
    expect(cuts[1].hasNeedsReviewFactor).toBe(true);

    expect(plan.netAvoidedKgCo2e).toBe(2404);
    expect(plan.totalMonthlyCostSavingsInr).toBe(21_000);
  });

  it('caps output to at most 3 cuts even if Gemini returns more', () => {
    const { cuts } = sanitizeAndComputeAdvisorCuts(baseline, [
      { source: 'grid_electricity', percentReduction: 10, title: 'Cut 1', reason: 'r1', isSolar: true },
      { source: 'grid_electricity', percentReduction: 8, title: 'Cut 2', reason: 'r2', isSolar: false },
      { source: 'coal', percentReduction: 10, title: 'Cut 3', reason: 'r3', isSolar: false },
      { source: 'coal', percentReduction: 5, title: 'Cut 4', reason: 'r4', isSolar: false },
    ]);
    expect(cuts).toHaveLength(3);
  });

  it('falls back to deterministic library cuts when Gemini throws or returns only invalid cuts', async () => {
    const failOutcome = await handleAdvisorCutsRequest(
      { entries: sampleEntries, language: 'en' },
      async () => {
        throw new Error('Network error');
      },
    );
    expect(failOutcome.ok).toBe(true);
    if (failOutcome.ok) {
      expect(failOutcome.data.usedFallback).toBe(true);
      expect(failOutcome.data.cuts.length).toBeGreaterThan(0);
      expect(failOutcome.data.cuts.length).toBeLessThanOrEqual(3);
      for (const cut of failOutcome.data.cuts) {
        expect(['grid_electricity', 'coal']).toContain(cut.source);
        expect(cut.percentReduction).toBeGreaterThanOrEqual(1);
        expect(cut.percentReduction).toBeLessThanOrEqual(30);
      }
    }

    const invalidOutcome = await handleAdvisorCutsRequest(
      { entries: sampleEntries, language: 'en' },
      async () =>
        JSON.stringify({
          cuts: [
            { source: 'lpg', percentReduction: 10, title: 'Wrong fuel', reason: 'Not present' },
            { source: 'coal', percentReduction: 99, title: 'Too high', reason: 'Invalid pct' },
          ],
        }),
    );
    expect(invalidOutcome.ok).toBe(true);
    if (invalidOutcome.ok) {
      expect(invalidOutcome.data.usedFallback).toBe(true);
      expect(invalidOutcome.data.droppedCount).toBe(2);
      expect(invalidOutcome.data.cuts.length).toBeGreaterThan(0);
    }
  });

  it('POST /api/advisor-cuts never forwards labels, names, or phone numbers to Gemini', async () => {
    let seenPayload = '';
    const app = createApiApp({
      advisorCutsCaller: async (sanitizedSourcesJson) => {
        seenPayload = sanitizedSourcesJson;
        return JSON.stringify({
          cuts: [
            {
              source: 'grid_electricity',
              percentReduction: 15,
              title: 'Rooftop solar panels',
              reason: 'Lower monthly grid bill.',
              isSolar: true,
            },
          ],
        });
      },
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/advisor-cuts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: sampleEntries,
          language: 'en',
          factoryName: 'Secret Private Factory Pvt Ltd',
          phone: '+91 9876543210',
        }),
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.usedFallback).toBe(false);
      expect(data.cuts).toHaveLength(1);
      expect(data.cuts[0].emissionsAvoidedKg).toBe(1090.5);

      // Privacy invariant: personal data, factory names, phone numbers, and labels must NEVER reach Gemini
      expect(seenPayload).not.toContain('Ravi Sharma');
      expect(seenPayload).not.toContain('9876543210');
      expect(seenPayload).not.toContain('Secret Private Factory');
      expect(seenPayload).not.toContain('Main meter');
    });
  });
});

describe('Mission Auditor, Sourcing, and Reporter (deterministic)', () => {
  it('parses English and Hindi billing months cleanly', () => {
    expect(extractBillingMonthFromText('Electricity bill for November 2026')).toEqual({
      monthKey: '11',
      year: '2026',
    });
    expect(extractBillingMonthFromText('अक्टूबर 2026 का बिल')).toEqual({
      monthKey: '10',
      year: '2026',
    });
    expect(extractBillingMonthFromText('12000 units power and 500 litres diesel')).toBeNull();
  });

  it('Auditor passes clean demo scenarios without pausing and pauses on missing month, odd values, or offline mode', () => {
    const demo = DEMO_SCENARIOS[0];
    const demoAudit = auditMissionEntries({
      entries: demo.entries,
      billingMonthDetected: false,
      isDemoScenario: true,
    });
    expect(demoAudit.needsUser).toBe(false);
    expect(demoAudit.issues).toEqual([]);

    const missingMonthAudit = auditMissionEntries({
      entries: demo.entries,
      billingMonthDetected: false,
      isDemoScenario: false,
    });
    expect(missingMonthAudit.needsUser).toBe(true);
    expect(missingMonthAudit.issues).toContain('missing_month');

    const oddValueAudit = auditMissionEntries({
      entries: [
        {
          source: 'diesel',
          quantity: 120_000,
          unit: 'litres',
          basis: 'measured',
        },
      ],
      billingMonthDetected: true,
      listenerOffline: true,
    });
    expect(oddValueAudit.needsUser).toBe(true);
    expect(oddValueAudit.issues).toContain('odd_value');
    expect(oddValueAudit.issues).toContain('offline_check');
    expect(oddValueAudit.flaggedRowIndices).toEqual([0]);
  });

  it('Sourcing matches each cut to a top Marketplace vendor and Reporter JSON includes factor_status', () => {
    const demo = DEMO_SCENARIOS[0];
    const baseline = calculateEmissions(demo.entries);
    const { cuts, plan } = buildClientFallbackAdvisorCuts(baseline, 'en');

    const matches = matchTopVendorPerCut(baseline, cuts, SAMPLE_VENDORS);
    expect(matches.length).toBe(cuts.length);
    expect(matches.length).toBeGreaterThan(0);

    const jsonText = buildMissionReportJson({
      calculation: baseline,
      plan,
      cuts,
      vendorMatches: matches,
      factoryName: demo.id,
      billingPeriod: 'November 2026',
      isExampleData: true,
      disclaimer: '* Numbers are estimates from standard factors.',
      lang: 'en',
    });
    const parsed = JSON.parse(jsonText) as {
      entries: Array<{ factor_status: string }>;
      recommendedCuts: Array<{ factor_status: string }>;
      matchedVendors: Array<{ vendorId: string }>;
    };

    expect(parsed.entries.length).toBe(baseline.entries.length);
    for (const entry of parsed.entries) {
      expect(['verified', 'needs_review']).toContain(entry.factor_status);
    }
    expect(parsed.recommendedCuts.length).toBe(cuts.length);
    for (const cut of parsed.recommendedCuts) {
      expect(['verified', 'needs_review']).toContain(cut.factor_status);
    }
    expect(parsed.matchedVendors.length).toBe(matches.length);
  });

  it('formats real elapsed ms honestly', () => {
    expect(formatElapsedMs(0.4, 'en')).toBe('<1 ms');
    expect(formatElapsedMs(248.6, 'en')).toBe('249 ms');
    expect(formatElapsedMs(120, 'hi')).toBe('120 मिलीसेकंड');
  });
});

describe('Step 3 live What-If Planner recalculation', () => {
  it('recalculates kg saved, Before/After totals, percentage drop, toggles, custom actions, and ₹ saved only when prices are entered', async () => {
    const { advisorCutsToWhatIfActions, evaluateLiveWhatIfPlan } = await import(
      '../engine.ts'
    );
    const entries: EmissionEntryInput[] = [
      {
        source: 'grid_electricity',
        quantity: 10_000,
        unit: 'kWh',
        basis: 'measured',
      },
      {
        source: 'diesel',
        quantity: 1_000,
        unit: 'litres',
        basis: 'measured',
      },
    ];
    const baseline = calculateEmissions(entries);
    const { cuts } = buildClientFallbackAdvisorCuts(baseline, 'en');
    const actions = advisorCutsToWhatIfActions(cuts);

    // Without user-entered prices, rupees saved must be null while kg saved is computed live
    const noPriceResult = evaluateLiveWhatIfPlan(baseline, actions, {});
    expect(noPriceResult.beforeKg).toBe(baseline.totalKgCo2e);
    expect(noPriceResult.afterKg).toBeLessThan(noPriceResult.beforeKg);
    expect(noPriceResult.percentDrop).toBeGreaterThan(0);
    expect(noPriceResult.totalRupeesSaved).toBeNull();

    // Moving first slider to 0% or turning off all actions resets After === Before
    const allOff = actions.map((a) => ({ ...a, enabled: false }));
    const offResult = evaluateLiveWhatIfPlan(baseline, allOff, {
      grid_electricity: 8.5,
    });
    expect(offResult.savedKg).toBe(0);
    expect(offResult.afterKg).toBe(offResult.beforeKg);
    expect(offResult.percentDrop).toBe(0);

    // Adding a custom What-If action with a user-entered diesel price computes both kg and ₹ saved live
    const withCustom = evaluateLiveWhatIfPlan(
      baseline,
      [
        {
          id: 'custom-1',
          title: 'Reduce DG runtime at lunch',
          source: 'diesel',
          percentReduction: 20,
          enabled: true,
          isSolar: false,
          isCustom: true,
        },
      ],
      { diesel: 90 },
    );
    // 20% of 1,000 litres diesel = 200 litres * 2.6444 = 528.88 kg CO2e; 200 * ₹90 = ₹18,000
    expect(withCustom.savedKg).toBe(528.88);
    expect(withCustom.totalRupeesSaved).toBe(18_000);
    expect(withCustom.afterKg).toBe(Number((baseline.totalKgCo2e - 528.88).toFixed(2)));
  });
});

describe('Step 1 sample bills, CSV/JSON import, and formula-injection guard', () => {
  it('generates a valid sample CSV and parses it back cleanly', async () => {
    const {
      buildSampleUploadCsv,
      parseUploadedCsvOrJson,
      SAMPLE_BILL_OFFLINE_VALUES,
    } = await import('../../utils/dataFileImport.ts');

    const csv = buildSampleUploadCsv();
    expect(csv).toContain('source,quantity,unit,month');
    expect(csv).toContain('grid_electricity,9000,kWh,November 2026');
    expect(csv).toContain('diesel,650,litres,November 2026');

    const parsed = parseUploadedCsvOrJson(csv, 'sample.csv');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.entries).toHaveLength(2);
      expect(parsed.entries[0]).toMatchObject({
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
      });
      expect(parsed.entries[1]).toMatchObject({
        source: 'diesel',
        quantity: 650,
        unit: 'litres',
      });
      expect(parsed.detectedMonth).toEqual({ monthKey: '11', year: '2026' });
    }

    // Printed offline sample bill values match exact specifications
    expect(SAMPLE_BILL_OFFLINE_VALUES.electricity).toMatchObject({
      source: 'grid_electricity',
      quantity: 9000,
      unit: 'kWh',
      amountInr: 82425,
    });
    expect(SAMPLE_BILL_OFFLINE_VALUES.diesel).toMatchObject({
      source: 'diesel',
      quantity: 650,
      unit: 'litres',
      amountInr: 58500,
    });
  });

  it('guards against formula injection in uploaded CSV and JSON files and parses valid JSON entries', async () => {
    const { parseUploadedCsvOrJson } = await import(
      '../../utils/dataFileImport.ts'
    );

    const maliciousCsv = [
      'source,quantity,unit,month',
      '=CMD("calc"),=1+1,kWh,=HYPERLINK("http://evil")',
      'coal,5,tonnes,October 2026',
    ].join('\n');

    const csvRes = parseUploadedCsvOrJson(maliciousCsv, 'upload.csv');
    expect(csvRes.ok).toBe(true);
    if (csvRes.ok) {
      expect(csvRes.sanitizedFormulaCells).toBeGreaterThan(0);
      expect(csvRes.skippedRows).toBe(1);
      expect(csvRes.entries).toHaveLength(1);
      expect(csvRes.entries[0]).toMatchObject({
        source: 'coal',
        quantity: 5000,
        unit: 'kg',
      });
      expect(csvRes.detectedMonth).toEqual({ monthKey: '10', year: '2026' });
    }

    const jsonText = JSON.stringify([
      { source: 'electricity', quantity: 9000, unit: 'kWh', month: 'November 2026' },
      { source: 'diesel', quantity: 650, unit: 'L', month: 'November 2026' },
    ]);
    const jsonRes = parseUploadedCsvOrJson(jsonText, 'usage.json');
    expect(jsonRes.ok).toBe(true);
    if (jsonRes.ok) {
      expect(jsonRes.entries).toHaveLength(2);
      expect(jsonRes.entries[0].source).toBe('grid_electricity');
      expect(jsonRes.entries[1].unit).toBe('litres');
    }
  });

  it('Auditor always asks the user to confirm when confirmBillPhoto is true', () => {
    const audit = auditMissionEntries({
      entries: [
        {
          source: 'grid_electricity',
          quantity: 9000,
          unit: 'kWh',
          basis: 'measured',
        },
      ],
      billingMonthDetected: true,
      confirmBillPhoto: true,
    });
    expect(audit.needsUser).toBe(true);
    expect(audit.issues).toContain('bill_confirm');
  });

  it('exports results as formula-safe CSV and structured JSON', async () => {
    const { buildResultsCsv, buildResultsJson } = await import(
      '../../utils/resultsExport.ts'
    );
    const calc = calculateEmissions(DEMO_SCENARIOS[0].entries);
    const csv = buildResultsCsv({
      result: calc,
      factoryName: '=CMD("evil")',
      periodLabel: 'November 2026',
      sourceLabel: (s) => s,
      unitLabel: (u) => u,
    });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"'=CMD(""evil"")"`);
    expect(csv).toContain('by_source');
    expect(csv).toContain('factor');

    const json = buildResultsJson({
      result: calc,
      planResult: null,
      factoryName: 'Sunrise Textiles',
      periodLabel: 'November 2026',
    });
    const parsed = JSON.parse(json);
    expect(parsed.app).toBe('GreenAwaaz');
    expect(parsed.calculation.totalKgCo2e).toBe(calc.totalKgCo2e);
    expect(parsed.calculation.bySource.length).toBe(calc.bySource.length);
  });
});

describe('Detailed Report helpers (Report ID, PDF filename, effort levels)', () => {
  it('generates short human-readable Report IDs and clean GreenAwaaz_Report_<business>_<period>.pdf filenames', async () => {
    const {
      generateReportId,
      buildDetailedReportFilename,
      deriveEffortLevel,
    } = await import('../../utils/detailedReport.ts');

    const id1 = generateReportId();
    const id2 = generateReportId();
    expect(id1).toMatch(/^GA-[A-Z2-9]{4}-[A-Z2-9]{2}$/);
    expect(id2).toMatch(/^GA-[A-Z2-9]{4}-[A-Z2-9]{2}$/);

    expect(
      buildDetailedReportFilename('Sunrise Dyeing Works Pvt. Ltd.', 'November 2026'),
    ).toBe('GreenAwaaz_Report_Sunrise_Dyeing_Works_Pvt_Ltd_November_2026.pdf');
    expect(buildDetailedReportFilename('   ', '   ', 'csv')).toBe(
      'GreenAwaaz_Report_Business_Period.csv',
    );
    expect(
      buildDetailedReportFilename('सूर्योदय डाइंग यूनिट', 'नवंबर 2026'),
    ).toBe('GreenAwaaz_Report_सूर्योदय_डाइंग_यूनिट_नवंबर_2026.pdf');

    const baseScenario = {
      id: 'sc-1',
      type: 'percentReduction' as const,
      targetSource: 'grid_electricity' as const,
      emissionsAvoidedKg: 500,
      emissionsAvoidedTonnes: 0.5,
      netEmissionsChangeKg: -500,
      percentOfCurrentTotal: 5,
      grossTargetSourceRemovalKg: 500,
      grossNewSourceAddedKg: 0,
      monthlyCostSavingsInr: undefined,
      details: { percentReduction: 8 },
      hasNeedsReviewFactor: false,
      cautions: [],
      assumptions: [],
    };
    expect(deriveEffortLevel(baseScenario)).toBe('low');
    expect(
      deriveEffortLevel({ ...baseScenario, details: { percentReduction: 15 } }),
    ).toBe('medium');
    expect(
      deriveEffortLevel({ ...baseScenario, details: { percentReduction: 25 } }),
    ).toBe('high');
    expect(deriveEffortLevel({ ...baseScenario, type: 'solar' })).toBe('high');
    expect(deriveEffortLevel({ ...baseScenario, type: 'fuelSwitch' })).toBe(
      'medium',
    );
  });

  it('keeps exact integer slider % cut (e.g. 20%, never 19%) and kg saved = source kg × percent / 100 identically across What-If, Preview, and PDF', async () => {
    const { roundTo } = await import('../../engine/calculator.ts');
    const { evaluateLiveWhatIfPlan, advisorCutsToWhatIfActions } = await import(
      '../engine.ts'
    );
    const { resolveScenarioCutPercent } = await import(
      '../../utils/detailedReport.ts'
    );

    // Multi-source factory where electricity is ~93% of total emissions (previously 20% solar showed 19%!)
    const baseline = calculateEmissions([
      { source: 'grid_electricity', quantity: 9123, unit: 'kWh', basis: 'measured' },
      { source: 'diesel', quantity: 185, unit: 'litres', basis: 'measured' },
    ]);

    const live = evaluateLiveWhatIfPlan(
      baseline,
      [
        {
          id: 'solar-20',
          title: 'Install rooftop solar',
          source: 'grid_electricity',
          percentReduction: 20,
          enabled: true,
          isSolar: true,
          isCustom: false,
        },
        {
          id: 'diesel-15',
          title: 'Cut DG runtime',
          source: 'diesel',
          percentReduction: 15,
          enabled: true,
          isSolar: false,
          isCustom: false,
        },
      ],
      { grid_electricity: 8.5, diesel: 90 },
    );

    expect(live.combinedPlan.scenarios).toHaveLength(2);

    live.rows.forEach((row, idx) => {
      const sc = live.combinedPlan.scenarios[idx];
      const sourceKg =
        baseline.bySource.find((s) => s.source === row.action.source)?.kgCo2e ??
        0;
      const expectedKg = roundTo((sourceKg * row.action.percentReduction) / 100, 2);

      // Exact integer percentage stored and displayed identically everywhere
      expect(Number.isInteger(row.action.percentReduction)).toBe(true);
      expect(sc.details.percentReduction).toBe(row.action.percentReduction);
      expect(resolveScenarioCutPercent(sc, baseline)).toBe(
        row.action.percentReduction,
      );

      // Exact kg saved = source kg × percent / 100 and identical across What-If and Detailed Report
      expect(row.kgSaved).toBe(expectedKg);
      expect(sc.emissionsAvoidedKg).toBe(expectedKg);
    });

    expect(resolveScenarioCutPercent(live.combinedPlan.scenarios[0], baseline)).toBe(20);
    expect(resolveScenarioCutPercent(live.combinedPlan.scenarios[1], baseline)).toBe(15);

    // Verify across all 3 demo factories as well
    for (const demo of DEMO_SCENARIOS) {
      const demoBaseline = calculateEmissions(demo.entries);
      const { cuts } = buildClientFallbackAdvisorCuts(demoBaseline, 'en');
      const actions = advisorCutsToWhatIfActions(cuts);
      const demoLive = evaluateLiveWhatIfPlan(demoBaseline, actions, {});
      demoLive.rows.forEach((row, idx) => {
        const sc = demoLive.combinedPlan.scenarios[idx];
        const sourceKg =
          demoBaseline.bySource.find((s) => s.source === row.action.source)
            ?.kgCo2e ?? 0;
        const expectedKg = roundTo(
          (sourceKg * row.action.percentReduction) / 100,
          2,
        );
        expect(resolveScenarioCutPercent(sc, demoBaseline)).toBe(
          row.action.percentReduction,
        );
        expect(row.kgSaved).toBe(expectedKg);
        expect(sc.emissionsAvoidedKg).toBe(expectedKg);
      });
    }
  });
});

describe('Step 1 "Try saying" example chips & offline Hindi/Hinglish parser', () => {
  it('parses all 4 example sentences accurately offline (quantities, units, and fuel types) and triggers offline confirmation', async () => {
    const { TRY_SAYING_EXAMPLES } = await import('../examples.ts');
    const { parseTypedTextOffline } = await import('../../utils/offlineParser.ts');

    expect(TRY_SAYING_EXAMPLES).toHaveLength(4);

    // 1. Hinglish: "Is mahine 650 litre diesel aur 14500 unit bijli"
    const ex1 = parseTypedTextOffline(TRY_SAYING_EXAMPLES[0].text);
    expect(ex1.entries).toEqual([
      expect.objectContaining({ source: 'diesel', quantity: 650, unit: 'litres' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 14500,
        unit: 'kWh',
      }),
    ]);

    // 2. Hindi: "इस महीने 650 लीटर डीज़ल और 14500 यूनिट बिजली"
    const ex2 = parseTypedTextOffline(TRY_SAYING_EXAMPLES[1].text);
    expect(ex2.entries).toEqual([
      expect.objectContaining({ source: 'diesel', quantity: 650, unit: 'litres' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 14500,
        unit: 'kWh',
      }),
    ]);

    // 3. English: "November 2026: 18 tonnes coal and 9,000 kWh electricity" (2026 must NOT be parsed as quantity)
    const ex3 = parseTypedTextOffline(TRY_SAYING_EXAMPLES[2].text);
    expect(ex3.entries).toEqual([
      expect.objectContaining({ source: 'coal', quantity: 18000, unit: 'kg' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
      }),
    ]);
    expect(extractBillingMonthFromText(TRY_SAYING_EXAMPLES[2].text)).toEqual({
      monthKey: '11',
      year: '2026',
    });

    // 4. Hinglish: "Humne is mahine 3 tonne coal aur 8000 unit bijli use ki"
    const ex4 = parseTypedTextOffline(TRY_SAYING_EXAMPLES[3].text);
    expect(ex4.entries).toEqual([
      expect.objectContaining({ source: 'coal', quantity: 3000, unit: 'kg' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 8000,
        unit: 'kWh',
      }),
    ]);

    // Auditor still asks user to check numbers in offline mode
    const offlineAudit = auditMissionEntries({
      entries: ex3.entries,
      billingMonthDetected: true,
      listenerOffline: true,
    });
    expect(offlineAudit.needsUser).toBe(true);
    expect(offlineAudit.issues).toContain('offline_check');
    expect(offlineAudit.issues).not.toContain('no_entries');
  });

  it('handles Devanagari digits and spoken Hindi number words offline, and flags no_entries only when truly empty', async () => {
    const { parseTypedTextOffline } = await import('../../utils/offlineParser.ts');

    const devanagariDigits = parseTypedTextOffline(
      'इस महीने ६५० लीटर डीज़ल और १४,५०० यूनिट बिजली',
    );
    expect(devanagariDigits.entries).toEqual([
      expect.objectContaining({ source: 'diesel', quantity: 650, unit: 'litres' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 14500,
        unit: 'kWh',
      }),
    ]);

    const spokenHindi = parseTypedTextOffline(
      'हमने इस महीने तीन टन कोयला और आठ हज़ार यूनिट बिजली उपयोग की',
    );
    expect(spokenHindi.entries).toEqual([
      expect.objectContaining({ source: 'coal', quantity: 3000, unit: 'kg' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 8000,
        unit: 'kWh',
      }),
    ]);

    const spokenHalf = parseTypedTextOffline(
      'साढ़े छह सौ लीटर डीज़ल और नौ हज़ार यूनिट बिजली',
    );
    expect(spokenHalf.entries).toEqual([
      expect.objectContaining({ source: 'diesel', quantity: 650, unit: 'litres' }),
      expect.objectContaining({
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
      }),
    ]);

    const empty = parseTypedTextOffline('hello factory');
    expect(empty.entries).toEqual([]);
    const emptyAudit = auditMissionEntries({
      entries: empty.entries,
      billingMonthDetected: false,
      listenerOffline: true,
    });
    expect(emptyAudit.needsUser).toBe(true);
    expect(emptyAudit.issues).toContain('no_entries');
  });
});

describe('Gemini technical error details and API key redaction', () => {
  it('extracts HTTP status codes (402, 403, 404, 429) and error text while redacting API keys', async () => {
    const {
      extractClientApiFailureDetails,
      extractGeminiErrorDetails,
      redactApiKeys,
    } = await import('../../utils/geminiError.ts');

    const fakeKey = 'AIzaSyFakeSecretKey1234567890abcdef';

    // 403 invalid key inside embedded @google/genai JSON message
    const err403 = Object.assign(
      new Error(
        `got status: 403 Forbidden. {"error":{"code":403,"message":"API key ${fakeKey} not valid. Please pass a valid API key.","status":"PERMISSION_DENIED"}}`,
      ),
      { status: 403 },
    );
    const parsed403 = extractGeminiErrorDetails(err403, fakeKey);
    expect(parsed403.status).toBe(403);
    expect(parsed403.message).toContain('PERMISSION_DENIED');
    expect(parsed403.message).toContain('not valid');
    expect(parsed403.message).not.toContain(fakeKey);
    expect(parsed403.message).toContain('[REDACTED]');

    // 404 model not found
    const err404 = Object.assign(
      new Error(
        '{"error":{"code":404,"message":"models/gemini-missing is not found for API version v1beta","status":"NOT_FOUND"}}',
      ),
      { status: 404 },
    );
    const parsed404 = extractGeminiErrorDetails(err404);
    expect(parsed404.status).toBe(404);
    expect(parsed404.message).toContain('NOT_FOUND');
    expect(parsed404.message).toContain('is not found');

    // 429 quota exceeded + URL query key leak
    const clientLine429 = extractClientApiFailureDetails({
      responseStatus: 429,
      parsedData: {
        error: 'Quota exceeded',
        debug: {
          status: 429,
          message: `RESOURCE_EXHAUSTED: Quota exceeded at https://generativelanguage.googleapis.com/v1beta?key=${fakeKey}`,
        },
      },
    });
    expect(clientLine429).toContain('HTTP 429');
    expect(clientLine429).toContain('Quota exceeded');
    expect(clientLine429).not.toContain(fakeKey);

    // 402 payment required
    const clientLine402 = extractClientApiFailureDetails({
      responseStatus: 503,
      parsedData: {
        debug: {
          status: 402,
          message: 'Payment required for billing account',
        },
      },
    });
    expect(clientLine402).toBe('HTTP 402 — Payment required for billing account');

    // Direct redaction of headers and Bearer tokens
    const redacted = redactApiKeys(
      `x-goog-api-key: ${fakeKey} Authorization: Bearer super-secret-token.abc`,
      'my-custom-secret-key',
    );
    expect(redacted).not.toContain(fakeKey);
    expect(redacted).not.toContain('super-secret-token.abc');
    expect(redacted).toContain('[REDACTED]');
  });

  it('returns sanitized geminiError on Advisor fallback and redacted debug on Listener failure', async () => {
    const { handleIntakeRequest } = await import('../../server/intake.ts');
    const fakeKey = 'AIzaSyAnotherLeakedKey9876543210xyz';

    const advisorFail = await handleAdvisorCutsRequest(
      {
        entries: [
          {
            source: 'grid_electricity',
            quantity: 9000,
            unit: 'kWh',
            basis: 'measured',
          },
        ],
        language: 'en',
      },
      async () => {
        const err = new Error(
          `{"error":{"code":404,"message":"models/gemini-3.1-flash-lite is not found (key=${fakeKey})","status":"NOT_FOUND"}}`,
        );
        (err as { status?: number }).status = 404;
        throw err;
      },
    );

    expect(advisorFail.ok).toBe(true);
    if (advisorFail.ok) {
      expect(advisorFail.data.usedFallback).toBe(true);
      expect(advisorFail.data.geminiError?.status).toBe(404);
      expect(advisorFail.data.geminiError?.message).toContain('NOT_FOUND');
      expect(advisorFail.data.geminiError?.message).not.toContain(fakeKey);
    }

    const intakeFail = await handleIntakeRequest(
      { mode: 'text', text: '650 litre diesel' },
      async () => {
        const err = new Error(
          `Request failed for https://api.example?key=${fakeKey}: API key invalid`,
        );
        (err as { status?: number }).status = 403;
        throw err;
      },
    );

    expect(intakeFail.ok).toBe(false);
    if (!intakeFail.ok) {
      expect(intakeFail.debug?.status).toBe(403);
      expect(intakeFail.debug?.message).toContain('API key invalid');
      expect(intakeFail.debug?.message).not.toContain(fakeKey);
    }
  });
});

describe('Listener audio WAV encoding, MIME priority, and text-only vs voice intake', () => {
  it('checks MediaRecorder MIME types in exact priority order (webm/opus, mp4, ogg/opus)', async () => {
    const { pickSupportedAudioMime } = await import('../../utils/audioWav.ts');

    const probed: string[] = [];
    const pickMp4 = pickSupportedAudioMime({
      isTypeSupported: (mime) => {
        probed.push(mime);
        return mime === 'audio/mp4';
      },
    });
    expect(pickMp4).toBe('audio/mp4');
    expect(probed).toEqual(['audio/webm;codecs=opus', 'audio/mp4']);

    const probedAll: string[] = [];
    const pickOgg = pickSupportedAudioMime({
      isTypeSupported: (mime) => {
        probedAll.push(mime);
        return mime === 'audio/ogg;codecs=opus';
      },
    });
    expect(pickOgg).toBe('audio/ogg;codecs=opus');
    expect(probedAll).toEqual([
      'audio/webm;codecs=opus',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ]);
  });

  it('resamples stereo 48 kHz audio to mono 16 kHz 16-bit PCM WAV with proper 44-byte header and raw base64', async () => {
    const {
      arrayBufferToBase64,
      encodePcm16Wav,
      resampleToMono16k,
      TARGET_WAV_SAMPLE_RATE,
    } = await import('../../utils/audioWav.ts');

    // 1 second of stereo 48 kHz audio (left=0.5, right=-0.5 -> mono=0; then half-second 0.5/0.5 -> mono=0.5)
    const len48k = 48_000;
    const left = new Float32Array(len48k).fill(0.5);
    const right = new Float32Array(len48k).fill(0.5);
    const mono16k = resampleToMono16k([left, right], 48_000, TARGET_WAV_SAMPLE_RATE);
    expect(mono16k.length).toBe(16_000);
    expect(mono16k[100]).toBeCloseTo(0.5, 3);

    const wavBuffer = encodePcm16Wav(mono16k, TARGET_WAV_SAMPLE_RATE);
    expect(wavBuffer.byteLength).toBe(44 + 16_000 * 2);

    const view = new DataView(wavBuffer);
    const readAscii = (offset: number, len: number) =>
      String.fromCharCode(
        ...Array.from({ length: len }, (_, i) => view.getUint8(offset + i)),
      );

    expect(readAscii(0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + 16_000 * 2);
    expect(readAscii(8, 4)).toBe('WAVE');
    expect(readAscii(12, 4)).toBe('fmt ');
    expect(view.getUint32(16, true)).toBe(16); // PCM fmt chunk
    expect(view.getUint16(20, true)).toBe(1); // PCM format
    expect(view.getUint16(22, true)).toBe(1); // Mono
    expect(view.getUint32(24, true)).toBe(16_000); // 16 kHz
    expect(view.getUint32(28, true)).toBe(32_000); // ByteRate = 16000 * 1 * 2
    expect(view.getUint16(32, true)).toBe(2); // BlockAlign
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(readAscii(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(16_000 * 2);

    const b64 = arrayBufferToBase64(wavBuffer);
    expect(b64.startsWith('data:')).toBe(false);
    // "RIFF" in base64 always starts with "UklGR"
    expect(b64.startsWith('UklGR')).toBe(true);
  });

  it('sends strictly text-only payload for typed text and audio/wav with transcript+month for voice', async () => {
    const { handleIntakeRequest } = await import('../../server/intake.ts');
    const { arrayBufferToBase64, encodePcm16Wav } = await import(
      '../../utils/audioWav.ts'
    );

    const calls: Array<Record<string, unknown>> = [];
    const mockExtractor = async (input: unknown) => {
      calls.push(input as Record<string, unknown>);
      return JSON.stringify({
        entries: [
          { source: 'diesel', quantity: 650, unit: 'litres', basis: 'measured' },
        ],
        missing: [],
        followUpQuestion: '',
        detectedLanguage: 'hi',
        transcript: 'November 2026: 650 litre diesel',
        month: 'November 2026',
      });
    };

    // 1. Typed text: NO audio fields at all
    const textOutcome = await handleIntakeRequest(
      { mode: 'text', text: 'November 2026: 650 litre diesel', languageHint: 'en' },
      mockExtractor,
    );
    expect(textOutcome.ok).toBe(true);
    expect(calls[0].mode).toBe('text');
    expect(calls[0].audioBase64).toBeUndefined();
    expect(calls[0].mimeType).toBeUndefined();

    // 2. Voice WAV: exact mimeType "audio/wav", raw base64 (no data: prefix), returns transcript & month
    const wavB64 = arrayBufferToBase64(
      encodePcm16Wav(new Float32Array(8000), 16_000),
    );
    const audioOutcome = await handleIntakeRequest(
      {
        mode: 'audio',
        audioBase64: wavB64,
        mimeType: 'audio/wav',
        durationSeconds: 1.5,
        languageHint: 'hi',
      },
      mockExtractor,
    );
    expect(audioOutcome.ok).toBe(true);
    expect(calls[1].mode).toBe('audio');
    expect(calls[1].mimeType).toBe('audio/wav');
    expect(String(calls[1].audioBase64).startsWith('data:')).toBe(false);
    if (audioOutcome.ok) {
      expect(audioOutcome.data.transcript).toBe('November 2026: 650 litre diesel');
      expect(audioOutcome.data.month).toBe('November 2026');
    }

    // 3. Auditor pauses for voice confirmation before running Calculator
    const voiceAudit = auditMissionEntries({
      entries: [
        { source: 'diesel', quantity: 650, unit: 'litres', basis: 'measured' },
      ],
      billingMonthDetected: true,
      confirmVoiceTranscript: true,
    });
    expect(voiceAudit.needsUser).toBe(true);
    expect(voiceAudit.issues).toContain('voice_confirm');
  });
});

describe('Green Plan Certificate utilities (SHA-256 fingerprint & filename)', () => {
  it('computes a deterministic 12-char uppercase SHA-256 fingerprint that changes when any figure changes', async () => {
    const basePayload: CertificateFiguresPayload = {
      businessName: 'Shree Ganesh Dyeing',
      month: 'November 2026',
      baselineKgCo2e: 40743,
      baselineTonnesCo2e: 40.74,
      plannedReductionKgCo2e: 6840,
      plannedReductionPercent: 16.8,
      actions: [
        {
          title: 'Reduce Coal by 20%',
          source: 'coal',
          percentCut: 20,
          kgSaved: 6840,
        },
      ],
      monthlyRupeesSaved: null,
      greenPointsTotal: 680,
      selfReportedPoints: 630,
      documentAddedPoints: 50,
      isDemoData: false,
    };

    const fp1 = await computeFiguresFingerprint(basePayload);
    const fp2 = await computeFiguresFingerprint({ ...basePayload });
    expect(fp1).toMatch(/^[0-9A-F]{12}$/);
    expect(fp1).toBe(fp2);

    // Tampering with a single figure changes the fingerprint
    const fpTampered = await computeFiguresFingerprint({
      ...basePayload,
      plannedReductionKgCo2e: 6841,
    });
    expect(fpTampered).toMatch(/^[0-9A-F]{12}$/);
    expect(fpTampered).not.toBe(fp1);

    // Changing demo status also changes the fingerprint
    const fpDemo = await computeFiguresFingerprint({
      ...basePayload,
      isDemoData: true,
    });
    expect(fpDemo).not.toBe(fp1);
  });

  it('formats certificate filename, ID, and plain-text summary cleanly', () => {
    expect(
      buildCertificateFilename('Shree Ganesh Dyeing', 'November 2026'),
    ).toBe('GreenAwaaz_Certificate_Shree_Ganesh_Dyeing_November_2026.pdf');

    expect(generateCertificateId()).toMatch(/^GA-CERT-[A-Z2-9]{4}-[A-Z2-9]{2}$/);

    const summaryWithoutPrices = buildCertificateSummaryText({
      title: 'Green Plan Certificate',
      headline:
        'Shree Ganesh Dyeing has planned to reduce its carbon emissions by 6,840 kg CO₂ (16.8%) in November 2026',
      certificateId: 'GA-CERT-AB12-CD',
      generatedDate: '05 Dec 2026',
      fingerprint: 'Figures fingerprint: A1B2C3D4E5F6',
      fingerprintNote:
        'Shows the figures were not changed after this certificate was made.',
      baselineLine: 'Baseline emissions: 40,743 kg CO₂ (40.74 t)',
      plannedCutLine: 'Planned reduction: 6,840 kg CO₂ (16.8%)',
      actionLines: ['Reduce Coal: 20% · 6,840 kg CO₂'],
      pointsLine: 'Green Points & evidence: 680 pts',
      evidenceLine: 'Self-reported: 630 | Document added: 50',
      demoBanner: 'DEMO DATA',
      disclaimer:
        "Self-declared plan, calculated by GreenAwaaz from the owner's own data using published factors (CEA, IPCC). Not audited. Not a carbon credit. Not issued by any government body.",
    });

    expect(summaryWithoutPrices).toContain('[DEMO DATA]');
    expect(summaryWithoutPrices).toContain('A1B2C3D4E5F6');
    expect(summaryWithoutPrices).not.toContain('₹');
  });
});
