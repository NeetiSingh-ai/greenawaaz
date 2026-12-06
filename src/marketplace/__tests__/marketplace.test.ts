import { describe, expect, it } from 'vitest';
import { calculateEmissions } from '../../engine/calculator.ts';
import { TRANSLATIONS } from '../../i18n/translations.ts';
import { evaluateCombinedPlan } from '../../planner/calculator.ts';
import { SAMPLE_VENDORS } from '../data.ts';
import {
  buildGreenPointsLedgerCsv,
  buildPlanCsv,
  calculateGreenPoints,
  calculateTreeAdoptionEstimate,
  DEFAULT_KG_CO2_PER_TREE_PER_YEAR,
  escapeCsvCell,
  matchVendorsToPlan,
  MAX_BILL_UPLOAD_POINTS_PER_MONTH,
  MAX_QUOTE_REQUEST_POINTS_PER_MONTH,
  MAX_TREE_PLEDGE_POINTS_PER_MONTH,
  MAX_TREES_PLEDGE,
  validateQuoteFormInput,
  validateVendorListingInput,
} from '../engine.ts';
import {
  getVendorFieldText,
  VENDOR_CATEGORIES,
  type QuoteRequest,
  type TreePledge,
} from '../types.ts';

describe('Marketplace sample data and copy guardrails', () => {
  it('provides 8 clearly fictional sample vendors covering all 6 categories in EN and HI', () => {
    expect(SAMPLE_VENDORS).toHaveLength(8);
    const covered = new Set(SAMPLE_VENDORS.map((v) => v.category));
    for (const cat of VENDOR_CATEGORIES) {
      expect(covered.has(cat)).toBe(true);
    }

    for (const vendor of SAMPLE_VENDORS) {
      expect(vendor.isUserSubmitted).toBeFalsy();
      expect(getVendorFieldText(vendor.name, 'en').length).toBeGreaterThan(3);
      expect(getVendorFieldText(vendor.name, 'hi').length).toBeGreaterThan(3);
      expect(getVendorFieldText(vendor.city, 'en').length).toBeGreaterThan(2);
      expect(getVendorFieldText(vendor.city, 'hi').length).toBeGreaterThan(2);
      expect(getVendorFieldText(vendor.offer, 'en').length).toBeGreaterThan(10);
      expect(getVendorFieldText(vendor.offer, 'hi').length).toBeGreaterThan(10);
      expect(
        getVendorFieldText(vendor.greenPromise, 'en').length,
      ).toBeGreaterThan(10);
      expect(
        getVendorFieldText(vendor.greenPromise, 'hi').length,
      ).toBeGreaterThan(10);
      expect(vendor.tags?.length).toBeGreaterThanOrEqual(2);
      expect(vendor.tags?.length).toBeLessThanOrEqual(3);

      const visibleEn = [
        vendor.name.en,
        vendor.offer.en,
        vendor.greenPromise.en,
        ...(vendor.tags ?? []).map((t) => t.en),
      ].join(' ');
      expect(visibleEn).not.toMatch(/\b(demo|sample)\b/i);
      expect(vendor.name.en).not.toContain('*');
      expect(vendor.name.hi).not.toContain('*');
    }
  });

  it('uses asterisk disclosures and readable footnotes instead of Demo/Sample labels', () => {
    const en = TRANSLATIONS.en;
    const labelsWithoutDemoSample = [
      en.marketplaceHeading,
      en.marketplaceRequestQuoteButton,
      en.marketplaceTreesPledgeButton,
      en.marketplaceQuoteSavedToast,
      en.sampleElectricityBillButton,
      en.sampleDieselInvoiceButton,
      en.samplesHeading,
    ];
    for (const label of labelsWithoutDemoSample) {
      expect(label).not.toMatch(/\b(demo|sample)\b/i);
    }

    expect(en.illustrationFootnote).toBe(
      '* Vendors, tree pledges and Green Points are for illustration. They are not real businesses, carbon credits or money.',
    );
    expect(en.estimateFootnote).toBe(
      '* Numbers are estimates from standard factors. Amber * means we are still checking that factor. Confirm with an energy audit.',
    );
    expect(en.talkFootnote).toBe(
      '* Sample bills are made-up examples. Your own bill is read once and never saved.',
    );
  });

  it('never claims emissions are offset or neutral and uses neutral recommendation wording', () => {
    const en = TRANSLATIONS.en;
    const treeStrings = [
      en.marketplaceTreesHeading,
      en.marketplaceTreesSubtitle,
      en.marketplaceTreesAssumptionNote,
      en.marketplaceTreesEstimateTemplate,
      en.marketplaceTreesDisclaimer,
    ].join(' ');
    expect(treeStrings.toLowerCase()).not.toContain('offset');
    expect(treeStrings.toLowerCase()).not.toContain('neutral');

    const recStrings = [
      en.marketplaceRecommendedHeading,
      en.marketplaceRecommendedSubtitle,
      en.marketplaceMatchesPlanTemplate,
    ].join(' ');
    expect(recStrings.toLowerCase()).not.toContain('best');
  });
});

describe('Marketplace plan matching', () => {
  it('matches solar scenario to solar installers and coal reduction to boilers/WHR', () => {
    const baseline = calculateEmissions([
      {
        source: 'coal',
        quantity: 18000,
        unit: 'kg',
        basis: 'measured',
      },
      {
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
        basis: 'measured',
      },
    ]);

    const plan = evaluateCombinedPlan(baseline, [
      {
        id: 'sc-solar',
        type: 'solar',
        inputMode: 'kwh',
        monthlyKwh: 3000,
      },
      {
        id: 'sc-coal',
        type: 'percentReduction',
        source: 'coal',
        percentReduction: 10,
      },
    ]);

    const matched = matchVendorsToPlan(SAMPLE_VENDORS, plan.scenarios, []);
    const matchedCategories = new Set(matched.map((m) => m.vendor.category));

    expect(matchedCategories.has('solar_installer')).toBe(true);
    expect(matchedCategories.has('efficient_boilers')).toBe(true);
    expect(matchedCategories.has('waste_heat_recovery')).toBe(true);

    const solarMatch = matched.find(
      (m) => m.vendor.category === 'solar_installer',
    );
    expect(solarMatch?.matchedScenarioIds).toContain('sc-solar');
  });

  it('matches tree pledges to tree-planting partner', () => {
    const pledges: TreePledge[] = [
      {
        id: 'tree-1',
        trees: 50,
        kgPerTreePerYear: 20,
        estimatedKgPerYear: 1000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const matched = matchVendorsToPlan(SAMPLE_VENDORS, [], pledges);
    expect(matched.some((m) => m.vendor.category === 'tree_partner')).toBe(
      true,
    );
    expect(matched[0]?.matchedTreePledge).toBe(true);
  });
});

describe('Tree adoption deterministic calculator', () => {
  it('computes indicative kg CO2 per year using default or custom assumption', () => {
    const def = calculateTreeAdoptionEstimate(50);
    expect(def.ok).toBe(true);
    if (def.ok) {
      expect(def.kgPerTreePerYear).toBe(DEFAULT_KG_CO2_PER_TREE_PER_YEAR);
      expect(def.estimatedKgPerYear).toBe(1000);
    }

    const custom = calculateTreeAdoptionEstimate(100, 15);
    expect(custom.ok).toBe(true);
    if (custom.ok) {
      expect(custom.estimatedKgPerYear).toBe(1500);
    }
  });

  it('rejects out-of-range or non-integer tree counts', () => {
    expect(calculateTreeAdoptionEstimate(0).ok).toBe(false);
    expect(calculateTreeAdoptionEstimate(-10).ok).toBe(false);
    expect(calculateTreeAdoptionEstimate(MAX_TREES_PLEDGE + 1).ok).toBe(false);
    expect(calculateTreeAdoptionEstimate(12.5).ok).toBe(false);
    expect(calculateTreeAdoptionEstimate(10, 0).ok).toBe(false);
  });
});

describe('Green Points deterministic scoring', () => {
  it('awards exact demo points across plan items, bills, tree batches, and quote requests', () => {
    const baseline = calculateEmissions([
      {
        source: 'coal',
        quantity: 18000,
        unit: 'kg',
        basis: 'measured',
      },
      {
        source: 'grid_electricity',
        quantity: 9000,
        unit: 'kWh',
        basis: 'measured',
      },
    ]);

    const plan = evaluateCombinedPlan(baseline, [
      {
        id: 'sc-coal-10',
        type: 'percentReduction',
        source: 'coal',
        percentReduction: 10, // 1800 kg * 1.9 = 3420 kg -> floor(3420/100)*10 = 340 pts
      },
      {
        id: 'sc-grid-small',
        type: 'solar',
        inputMode: 'kwh',
        monthlyKwh: 100, // 100 * 0.727 = 72.7 kg -> floor(72.7/100)*10 = 0 pts
      },
    ]);

    const pledges: TreePledge[] = [
      {
        id: 't1',
        trees: 50,
        kgPerTreePerYear: 20,
        estimatedKgPerYear: 1000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 't2',
        trees: 10,
        kgPerTreePerYear: 20,
        estimatedKgPerYear: 200,
        createdAt: '2026-12-01T01:00:00.000Z',
      },
    ];

    const quotes: QuoteRequest[] = [
      {
        id: 'q1',
        vendorId: 'sample-solar-works',
        vendorName: 'Sample Solar Works',
        vendorCategory: 'solar_installer',
        vendorCity: 'Surat',
        requesterName: 'Asha',
        factoryName: 'Sample Textiles',
        contact: '9999900000',
        message: 'Need indicative quote.',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    const summary = calculateGreenPoints({
      planScenarios: plan.scenarios,
      billUploadCount: 2, // 2 * 50 = 100
      treePledges: pledges, // 2 * 20 = 40
      quoteRequests: quotes, // 1 * 100 = 100
    });

    // 340 + 0 + 100 + 40 + 100 = 580
    expect(summary.totalPoints).toBe(580);
    expect(summary.nextMilestone).toBe(1000);
    expect(summary.entries.map((e) => e.kind)).toEqual([
      'plan_item',
      'bill_upload',
      'tree_pledge',
      'quote_request',
    ]);
    expect(summary.byEvidence).toEqual({
      selfReportedPoints: 480,
      documentAddedPoints: 100,
      thirdPartyVerifiedPoints: 0,
    });
  });

  it('enforces monthly anti-farming caps (10 tree pledges, 5 quote requests, 5 bills per month) and resets next month', () => {
    const pledges: TreePledge[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `t-${idx + 1}`,
      trees: 10,
      kgPerTreePerYear: 20,
      estimatedKgPerYear: 200,
      createdAt:
        idx < 11
          ? `2026-11-${String(idx + 1).padStart(2, '0')}T10:00:00.000Z`
          : '2026-12-02T10:00:00.000Z',
    }));

    const quotes: QuoteRequest[] = Array.from({ length: 7 }, (_, idx) => ({
      id: `q-${idx + 1}`,
      vendorId: 'v1',
      vendorName: `Vendor ${idx + 1}`,
      vendorCategory: 'solar_installer',
      vendorCity: 'Surat',
      requesterName: 'Asha',
      factoryName: 'Textile Unit',
      contact: '9999900000',
      message: 'Quote request',
      createdAt:
        idx < 6
          ? `2026-11-${String(idx + 1).padStart(2, '0')}T10:00:00.000Z`
          : '2026-12-03T10:00:00.000Z',
    }));

    const billDates = [
      '2026-11-01T08:00:00.000Z',
      '2026-11-02T08:00:00.000Z',
      '2026-11-03T08:00:00.000Z',
      '2026-11-04T08:00:00.000Z',
      '2026-11-05T08:00:00.000Z',
      '2026-11-06T08:00:00.000Z', // 6th bill in Nov -> capped!
      '2026-12-01T08:00:00.000Z', // 1st bill in Dec -> awarded!
    ];

    const summary = calculateGreenPoints({
      planScenarios: [],
      billUploadCount: billDates.length,
      billUploadDates: billDates,
      treePledges: pledges,
      quoteRequests: quotes,
    });

    expect(summary.monthlyLimits).toEqual({
      treePledgesPerMonth: MAX_TREE_PLEDGE_POINTS_PER_MONTH,
      quoteRequestsPerMonth: MAX_QUOTE_REQUEST_POINTS_PER_MONTH,
      billUploadsPerMonth: MAX_BILL_UPLOAD_POINTS_PER_MONTH,
    });

    // Trees: 10 in Nov + 1 in Dec = 11 awarded * 20 = 220 (1 capped)
    // Quotes: 5 in Nov + 1 in Dec = 6 awarded * 100 = 600 (1 capped)
    // Bills: 5 in Nov + 1 in Dec = 6 awarded * 50 = 300 (1 capped)
    expect(summary.cappedCounts).toEqual({
      treePledges: 1,
      quoteRequests: 1,
      billUploads: 1,
    });
    expect(summary.totalPoints).toBe(220 + 600 + 300);
    expect(summary.byEvidence.selfReportedPoints).toBe(820);
    expect(summary.byEvidence.documentAddedPoints).toBe(300);
    expect(summary.byEvidence.thirdPartyVerifiedPoints).toBe(0);

    const cappedRows = summary.ledger.filter((r) => r.capped);
    expect(cappedRows).toHaveLength(3);
    for (const row of cappedRows) {
      expect(row.points).toBe(0);
    }

    const csv = buildGreenPointsLedgerCsv({
      greenPoints: summary,
      formatDate: (iso) => iso.slice(0, 10),
      describeAction: (entry) =>
        entry.kind === 'quote_request' ? `=Quote ${entry.label ?? ''}` : entry.kind,
      labels: {
        dateHeader: 'Date',
        actionHeader: 'Action',
        pointsHeader: 'Points',
        evidenceHeader: 'Evidence',
        notesHeader: 'Notes',
        evidenceSelfReported: 'Self-reported',
        evidenceDocumentAdded: 'Document added',
        evidenceThirdParty: 'Third-party verified',
        notAvailableYet: 'Not available yet',
        cappedNote: 'Monthly limit reached (0 pts)',
        totalRowLabel: 'Total Green Points',
        disclaimer: 'Programme points only',
      },
    });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=Quote Vendor");
    expect(csv).toContain('Document added');
    expect(csv).toContain('Self-reported');
    expect(csv).toContain('Third-party verified');
    expect(csv).toContain('Not available yet');
    expect(csv).toContain('Monthly limit reached (0 pts)');
  });
});

describe('Marketplace form validation and CSV export', () => {
  it('validates custom vendor listing inputs and trims whitespace', () => {
    const bad = validateVendorListingInput({
      businessName: 'A',
      category: 'solar_installer',
      city: 'Pune',
      offer: 'Solar installation',
      greenPromise: 'Audit-confirmed solar savings',
      certifications: '',
    });
    expect(bad.ok).toBe(false);

    const good = validateVendorListingInput({
      businessName: '  Demo   Solar   Partner  ',
      category: 'solar_installer',
      city: 'Pune',
      offer: 'Rooftop solar EPC for MSME units',
      greenPromise: 'Estimated 25% grid power reduction, confirmed by audit',
      certifications: 'Local electrical license',
    });
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.data.businessName).toBe('Demo Solar Partner');
    }
  });

  it('validates quote request inputs', () => {
    expect(
      validateQuoteFormInput({
        requesterName: 'R',
        factoryName: 'Sample Factory',
        contact: '9876543210',
        message: 'Hello quote',
      }).ok,
    ).toBe(false);

    expect(
      validateQuoteFormInput({
        requesterName: 'Rajesh',
        factoryName: 'Sample Factory',
        contact: '9876543210',
        message: 'Interested in solar audit.',
      }).ok,
    ).toBe(true);
  });

  it('neutralizes CSV formula injection and outputs UTF-8 BOM CSV with all sections', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('plain text')).toBe('plain text');

    const baseline = calculateEmissions([
      {
        source: 'coal',
        quantity: 18000,
        unit: 'kg',
        basis: 'measured',
      },
    ]);
    const plan = evaluateCombinedPlan(baseline, [
      {
        id: 'sc-1',
        type: 'percentReduction',
        source: 'coal',
        percentReduction: 10,
        pricePerUnit: 8,
      },
    ]);

    const t = TRANSLATIONS.en;
    const samplePledges: TreePledge[] = [
      {
        id: 't1',
        trees: 50,
        kgPerTreePerYear: 20,
        estimatedKgPerYear: 1000,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const sampleQuotes: QuoteRequest[] = [
      {
        id: 'q1',
        vendorId: 'v1',
        vendorName: '=EvilVendor',
        vendorCategory: 'efficient_boilers',
        vendorCity: 'Surat',
        requesterName: 'Asha',
        factoryName: 'Sample Dyeing',
        contact: '9999900000',
        message: 'Please send quote',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    const csv = buildPlanCsv({
      planResult: plan,
      describeScenario: () => 'Coal (-10%)',
      treePledges: samplePledges,
      quoteRequests: sampleQuotes,
      greenPoints: calculateGreenPoints({
        planScenarios: plan.scenarios,
        billUploadCount: 1,
        treePledges: samplePledges,
        quoteRequests: sampleQuotes,
      }),
      labels: {
        sectionHeader: t.csvSectionHeader,
        itemHeader: t.csvItemHeader,
        emissionsHeader: t.csvEmissionsHeader,
        savingsHeader: t.csvSavingsHeader,
        notesHeader: t.csvNotesHeader,
        summarySection: t.csvSummarySection,
        planSection: t.csvPlanSection,
        treesSection: t.csvTreesSection,
        quotesSection: t.csvQuotesSection,
        totalEmissionsLabel: t.myPlanTotalEmissionsLabel,
        totalSavingsLabel: t.myPlanTotalSavingsLabel,
        treesTotalLabel: t.myPlanTreesPledgedLabel,
        quotesTotalLabel: t.myPlanQuoteRequestsLabel,
        greenPointsLabel: t.myPlanGreenPointsLabel,
        greenPointsDisclaimer: t.marketplacePointsDisclaimer,
        treesDisclaimer: t.marketplaceTreesDisclaimer,
        demoNote: t.marketplaceDemoBanner,
      },
    });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('factor_status');
    expect(csv).toContain('needs_review');
    expect(csv).toContain('Coal (-10%)');
    expect(csv).toContain('14400');
    expect(csv).toContain("'=EvilVendor");
    expect(csv).toContain(t.marketplacePointsDisclaimer);
    expect(csv).toContain(t.marketplaceTreesDisclaimer);
  });
});
