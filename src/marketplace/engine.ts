import { roundTo } from '../engine/calculator.ts';
import type { CombinedPlanResult, EvaluatedScenario } from '../planner/types.ts';
import {
  VENDOR_CATEGORIES,
  type GreenPointsEntry,
  type GreenPointsLedgerEntry,
  type GreenPointsSummary,
  type MarketplaceStoredState,
  type MarketplaceVendor,
  type MatchedVendor,
  type QuoteRequest,
  type TreePledge,
  type VendorCategory,
} from './types.ts';

export const DEFAULT_KG_CO2_PER_TREE_PER_YEAR = 20;
export const MIN_TREES_PLEDGE = 1;
export const MAX_TREES_PLEDGE = 1000;
export const MIN_KG_PER_TREE = 1;
export const MAX_KG_PER_TREE = 100;

export const POINTS_PER_100_KG_AVOIDED = 10;
export const POINTS_PER_BILL_UPLOAD = 50;
export const POINTS_PER_TREE_BATCH = 20;
export const POINTS_PER_QUOTE_REQUEST = 100;

/** Monthly anti-farming caps on earnable Green Points */
export const MAX_TREE_PLEDGE_POINTS_PER_MONTH = 10;
export const MAX_QUOTE_REQUEST_POINTS_PER_MONTH = 5;
export const MAX_BILL_UPLOAD_POINTS_PER_MONTH = 5;

export const MARKETPLACE_STORAGE_KEY = 'greenawaaz_marketplace_demo_v1';

/**
 * Deterministic mapping from a My plan scenario to relevant demo vendor categories.
 */
export function getCategoriesForScenario(
  scenario: EvaluatedScenario,
): VendorCategory[] {
  if (scenario.type === 'solar') {
    return ['solar_installer'];
  }
  if (scenario.type === 'fuelSwitch') {
    if (scenario.targetSource === 'coal') {
      return ['fuel_supplier', 'efficient_boilers', 'energy_auditor'];
    }
    return ['fuel_supplier', 'energy_auditor'];
  }
  // percentReduction
  switch (scenario.targetSource) {
    case 'grid_electricity':
      return ['solar_installer', 'energy_auditor'];
    case 'coal':
      return ['efficient_boilers', 'waste_heat_recovery', 'energy_auditor'];
    case 'diesel':
    case 'petrol':
      return ['waste_heat_recovery', 'energy_auditor'];
    case 'lpg':
    case 'piped_natural_gas':
      return ['efficient_boilers', 'waste_heat_recovery', 'energy_auditor'];
  }
}

/**
 * Matches vendors whose category corresponds to items in the user's plan
 * (including tree pledges when present). Neutral ordering, never "best".
 */
export function matchVendorsToPlan(
  vendors: readonly MarketplaceVendor[],
  planScenarios: readonly EvaluatedScenario[],
  treePledges: readonly TreePledge[] = [],
): MatchedVendor[] {
  if (planScenarios.length === 0 && treePledges.length === 0) {
    return [];
  }

  const categoryToScenarioIds = new Map<VendorCategory, string[]>();
  for (const sc of planScenarios) {
    const categories = getCategoriesForScenario(sc);
    for (const cat of categories) {
      const existing = categoryToScenarioIds.get(cat) ?? [];
      if (!existing.includes(sc.id)) {
        existing.push(sc.id);
      }
      categoryToScenarioIds.set(cat, existing);
    }
  }

  const hasTreePledges = treePledges.length > 0;
  const matched: MatchedVendor[] = [];

  for (const vendor of vendors) {
    const scenarioIds = categoryToScenarioIds.get(vendor.category) ?? [];
    const matchedTreePledge =
      hasTreePledges && vendor.category === 'tree_partner';
    if (scenarioIds.length > 0 || matchedTreePledge) {
      matched.push({
        vendor,
        matchedScenarioIds: scenarioIds,
        matchedTreePledge,
      });
    }
  }

  return matched;
}

/**
 * Pure deterministic estimate for tree adoption.
 * Uses the user's editable assumption (default 20 kg CO2 per tree per year).
 */
export function calculateTreeAdoptionEstimate(
  trees: number,
  kgPerTreePerYear: number = DEFAULT_KG_CO2_PER_TREE_PER_YEAR,
): { ok: true; trees: number; kgPerTreePerYear: number; estimatedKgPerYear: number } | { ok: false; reason: 'invalid_trees' | 'invalid_assumption' } {
  if (
    !Number.isInteger(trees) ||
    trees < MIN_TREES_PLEDGE ||
    trees > MAX_TREES_PLEDGE
  ) {
    return { ok: false, reason: 'invalid_trees' };
  }
  if (
    typeof kgPerTreePerYear !== 'number' ||
    !Number.isFinite(kgPerTreePerYear) ||
    kgPerTreePerYear < MIN_KG_PER_TREE ||
    kgPerTreePerYear > MAX_KG_PER_TREE
  ) {
    return { ok: false, reason: 'invalid_assumption' };
  }
  return {
    ok: true,
    trees,
    kgPerTreePerYear: roundTo(kgPerTreePerYear, 2),
    estimatedKgPerYear: roundTo(trees * kgPerTreePerYear, 1),
  };
}

function extractYearMonthKey(isoOrDate: string | undefined, fallbackIso: string): string {
  const candidate = typeof isoOrDate === 'string' && isoOrDate.trim() ? isoOrDate.trim() : fallbackIso;
  const match = candidate.match(/^(\d{4}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(candidate);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return fallbackIso.slice(0, 7);
}

/**
 * Deterministic Green Points calculation (programme points only, not a carbon credit):
 * - 10 points per 100 kg CO2e avoided per plan item (rounded down) [Self-reported]
 * - 50 points for each bill uploaded & confirmed, max 5 bills per calendar month [Document added]
 * - 20 points for each tree pledge batch, max 10 pledges per calendar month [Self-reported]
 * - 100 points for each quote request sent, max 5 requests per calendar month [Self-reported]
 */
export function calculateGreenPoints(input: {
  planScenarios: readonly EvaluatedScenario[];
  billUploadCount: number;
  billUploadDates?: readonly string[];
  treePledges: readonly TreePledge[];
  quoteRequests: readonly QuoteRequest[];
  referenceDateIso?: string;
}): GreenPointsSummary {
  const todayIso = input.referenceDateIso ?? new Date().toISOString();
  const entries: GreenPointsEntry[] = [];
  const ledger: GreenPointsLedgerEntry[] = [];
  let totalPoints = 0;
  let selfReportedPoints = 0;
  let documentAddedPoints = 0;

  // 1. Plan items (Self-reported)
  for (const sc of input.planScenarios) {
    const avoided = sc.emissionsAvoidedKg > 0 ? sc.emissionsAvoidedKg : 0;
    const pts = Math.floor(avoided / 100) * POINTS_PER_100_KG_AVOIDED;
    if (pts > 0) {
      totalPoints += pts;
      selfReportedPoints += pts;
      entries.push({
        id: `pts-plan-${sc.id}`,
        kind: 'plan_item',
        points: pts,
        kgAvoided: avoided,
        scenario: sc,
      });
      ledger.push({
        id: `ledger-plan-${sc.id}`,
        kind: 'plan_item',
        date: todayIso,
        points: pts,
        evidence: 'self_reported',
        kgAvoided: avoided,
        scenario: sc,
      });
    }
  }

  // 2. Bill uploads (Document added, capped at 5 bills/month)
  const safeBillCount =
    Number.isInteger(input.billUploadCount) && input.billUploadCount > 0
      ? input.billUploadCount
      : 0;
  const rawBillDates = Array.isArray(input.billUploadDates)
    ? input.billUploadDates.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
    : [];
  const resolvedBillDates: string[] = [];
  const billTotalToProcess = Math.max(safeBillCount, rawBillDates.length);
  for (let i = 0; i < billTotalToProcess; i++) {
    resolvedBillDates.push(rawBillDates[i] ?? todayIso);
  }

  let billPointsTotal = 0;
  let billCountAwarded = 0;
  let billCountCapped = 0;
  const billsByMonth = new Map<string, number>();

  // Evaluate in chronological order so oldest uploads within a month earn points first
  const billIndexed = resolvedBillDates
    .map((date, idx) => ({ date, idx }))
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const bill of billIndexed) {
    const ym = extractYearMonthKey(bill.date, todayIso);
    const used = billsByMonth.get(ym) ?? 0;
    if (used < MAX_BILL_UPLOAD_POINTS_PER_MONTH) {
      billsByMonth.set(ym, used + 1);
      billPointsTotal += POINTS_PER_BILL_UPLOAD;
      billCountAwarded += 1;
      ledger.push({
        id: `ledger-bill-${bill.idx + 1}`,
        kind: 'bill_upload',
        date: bill.date,
        points: POINTS_PER_BILL_UPLOAD,
        evidence: 'document_added',
        quantity: 1,
      });
    } else {
      billCountCapped += 1;
      ledger.push({
        id: `ledger-bill-${bill.idx + 1}`,
        kind: 'bill_upload',
        date: bill.date,
        points: 0,
        evidence: 'document_added',
        capped: true,
        monthlyCapLimit: MAX_BILL_UPLOAD_POINTS_PER_MONTH,
        quantity: 1,
      });
    }
  }

  if (billPointsTotal > 0) {
    totalPoints += billPointsTotal;
    documentAddedPoints += billPointsTotal;
    entries.push({
      id: 'pts-bills',
      kind: 'bill_upload',
      points: billPointsTotal,
      quantity: billCountAwarded,
    });
  }

  // 3. Tree pledges (Self-reported, capped at 10 pledges/month)
  let treePointsTotal = 0;
  let treeCountAwarded = 0;
  let treeCountCapped = 0;
  const treesByMonth = new Map<string, number>();

  const pledgesChronological = [...input.treePledges].sort((a, b) =>
    (a.createdAt || '').localeCompare(b.createdAt || ''),
  );
  for (const pledge of pledgesChronological) {
    const dateStr = pledge.createdAt || todayIso;
    const ym = extractYearMonthKey(dateStr, todayIso);
    const used = treesByMonth.get(ym) ?? 0;
    if (used < MAX_TREE_PLEDGE_POINTS_PER_MONTH) {
      treesByMonth.set(ym, used + 1);
      treePointsTotal += POINTS_PER_TREE_BATCH;
      treeCountAwarded += 1;
      ledger.push({
        id: `ledger-tree-${pledge.id}`,
        kind: 'tree_pledge',
        date: dateStr,
        points: POINTS_PER_TREE_BATCH,
        evidence: 'self_reported',
        quantity: pledge.trees,
      });
    } else {
      treeCountCapped += 1;
      ledger.push({
        id: `ledger-tree-${pledge.id}`,
        kind: 'tree_pledge',
        date: dateStr,
        points: 0,
        evidence: 'self_reported',
        capped: true,
        monthlyCapLimit: MAX_TREE_PLEDGE_POINTS_PER_MONTH,
        quantity: pledge.trees,
      });
    }
  }

  if (treePointsTotal > 0) {
    totalPoints += treePointsTotal;
    selfReportedPoints += treePointsTotal;
    entries.push({
      id: 'pts-trees',
      kind: 'tree_pledge',
      points: treePointsTotal,
      quantity: treeCountAwarded,
    });
  }

  // 4. Quote requests (Self-reported, capped at 5 requests/month)
  let quotePointsTotal = 0;
  let quoteCountAwarded = 0;
  let quoteCountCapped = 0;
  const quotesByMonth = new Map<string, number>();

  const quotesChronological = [...input.quoteRequests].sort((a, b) =>
    (a.createdAt || '').localeCompare(b.createdAt || ''),
  );
  for (const quote of quotesChronological) {
    const dateStr = quote.createdAt || todayIso;
    const ym = extractYearMonthKey(dateStr, todayIso);
    const used = quotesByMonth.get(ym) ?? 0;
    if (used < MAX_QUOTE_REQUEST_POINTS_PER_MONTH) {
      quotesByMonth.set(ym, used + 1);
      quotePointsTotal += POINTS_PER_QUOTE_REQUEST;
      quoteCountAwarded += 1;
      ledger.push({
        id: `ledger-quote-${quote.id}`,
        kind: 'quote_request',
        date: dateStr,
        points: POINTS_PER_QUOTE_REQUEST,
        evidence: 'self_reported',
        label: quote.vendorName,
      });
    } else {
      quoteCountCapped += 1;
      ledger.push({
        id: `ledger-quote-${quote.id}`,
        kind: 'quote_request',
        date: dateStr,
        points: 0,
        evidence: 'self_reported',
        capped: true,
        monthlyCapLimit: MAX_QUOTE_REQUEST_POINTS_PER_MONTH,
        label: quote.vendorName,
      });
    }
  }

  if (quotePointsTotal > 0) {
    totalPoints += quotePointsTotal;
    selfReportedPoints += quotePointsTotal;
    entries.push({
      id: 'pts-quotes',
      kind: 'quote_request',
      points: quotePointsTotal,
      quantity: quoteCountAwarded,
    });
  }

  // Sort ledger newest first for clear display
  ledger.sort((a, b) => b.date.localeCompare(a.date));

  // Calm milestone ladder (500, 1000, 2000, 5000, ...)
  const milestones = [500, 1000, 2000, 5000, 10000];
  let nextMilestone =
    milestones.find((m) => totalPoints < m) ??
    Math.ceil((totalPoints + 1) / 5000) * 5000;
  if (nextMilestone <= 0) nextMilestone = 500;

  const progressPercent = Math.min(
    100,
    Math.max(0, roundTo((totalPoints / nextMilestone) * 100, 1)),
  );

  return {
    totalPoints,
    nextMilestone,
    progressPercent,
    entries,
    ledger,
    byEvidence: {
      selfReportedPoints,
      documentAddedPoints,
      thirdPartyVerifiedPoints: 0,
    },
    monthlyLimits: {
      treePledgesPerMonth: MAX_TREE_PLEDGE_POINTS_PER_MONTH,
      quoteRequestsPerMonth: MAX_QUOTE_REQUEST_POINTS_PER_MONTH,
      billUploadsPerMonth: MAX_BILL_UPLOAD_POINTS_PER_MONTH,
    },
    cappedCounts: {
      treePledges: treeCountCapped,
      quoteRequests: quoteCountCapped,
      billUploads: billCountCapped,
    },
  };
}

export function sanitizePlainText(raw: string, maxLength: number): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export interface VendorListingFormInput {
  businessName: string;
  category: string;
  city: string;
  offer: string;
  greenPromise: string;
  certifications: string;
}

export function validateVendorListingInput(
  input: VendorListingFormInput,
):
  | {
      ok: true;
      data: {
        businessName: string;
        category: VendorCategory;
        city: string;
        offer: string;
        greenPromise: string;
        certifications: string;
      };
    }
  | { ok: false; field: keyof VendorListingFormInput } {
  const businessName = sanitizePlainText(input.businessName, 80);
  if (businessName.length < 2) return { ok: false, field: 'businessName' };

  if (!VENDOR_CATEGORIES.includes(input.category as VendorCategory)) {
    return { ok: false, field: 'category' };
  }

  const city = sanitizePlainText(input.city, 60);
  if (city.length < 2) return { ok: false, field: 'city' };

  const offer = sanitizePlainText(input.offer, 240);
  if (offer.length < 5) return { ok: false, field: 'offer' };

  const greenPromise = sanitizePlainText(input.greenPromise, 180);
  if (greenPromise.length < 5) return { ok: false, field: 'greenPromise' };

  const certifications = sanitizePlainText(input.certifications, 140);

  return {
    ok: true,
    data: {
      businessName,
      category: input.category as VendorCategory,
      city,
      offer,
      greenPromise,
      certifications,
    },
  };
}

export interface QuoteFormInput {
  requesterName: string;
  factoryName: string;
  contact: string;
  message: string;
}

export function validateQuoteFormInput(
  input: QuoteFormInput,
):
  | { ok: true; data: QuoteFormInput }
  | { ok: false; field: keyof QuoteFormInput } {
  const requesterName = sanitizePlainText(input.requesterName, 80);
  if (requesterName.length < 2) return { ok: false, field: 'requesterName' };

  const factoryName = sanitizePlainText(input.factoryName, 100);
  if (factoryName.length < 2) return { ok: false, field: 'factoryName' };

  const contact = sanitizePlainText(input.contact, 100);
  if (contact.length < 4) return { ok: false, field: 'contact' };

  const message = sanitizePlainText(input.message, 500);
  if (message.length < 5) return { ok: false, field: 'message' };

  return {
    ok: true,
    data: {
      requesterName,
      factoryName,
      contact,
      message,
    },
  };
}

/**
 * Escapes a CSV cell safely and neutralizes spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildPlanCsv(input: {
  planResult: CombinedPlanResult | null;
  describeScenario: (sc: EvaluatedScenario) => string;
  treePledges: readonly TreePledge[];
  quoteRequests: readonly QuoteRequest[];
  greenPoints: GreenPointsSummary;
  labels: {
    sectionHeader: string;
    itemHeader: string;
    emissionsHeader: string;
    savingsHeader: string;
    notesHeader: string;
    summarySection: string;
    planSection: string;
    treesSection: string;
    quotesSection: string;
    totalEmissionsLabel: string;
    totalSavingsLabel: string;
    treesTotalLabel: string;
    quotesTotalLabel: string;
    greenPointsLabel: string;
    greenPointsDisclaimer: string;
    treesDisclaimer: string;
    demoNote: string;
  };
}): string {
  const rows: Array<Array<string | number>> = [];

  rows.push([
    input.labels.sectionHeader,
    input.labels.itemHeader,
    input.labels.emissionsHeader,
    input.labels.savingsHeader,
    'factor_status',
    input.labels.notesHeader,
  ]);

  const totalAvoided = input.planResult?.netAvoidedKgCo2e ?? 0;
  const totalSavings = input.planResult?.totalMonthlyCostSavingsInr;
  const totalTrees = input.treePledges.reduce((acc, p) => acc + p.trees, 0);
  const totalTreeKgYr = roundTo(
    input.treePledges.reduce((acc, p) => acc + p.estimatedKgPerYear, 0),
    1,
  );
  const summaryFactorStatus =
    input.planResult && input.planResult.scenarios.length > 0
      ? input.planResult.scenarios.some((sc) => sc.hasNeedsReviewFactor)
        ? 'needs_review'
        : 'verified'
      : '';

  rows.push([
    input.labels.summarySection,
    input.labels.totalEmissionsLabel,
    totalAvoided,
    totalSavings !== undefined ? totalSavings : '',
    summaryFactorStatus,
    input.labels.demoNote,
  ]);
  rows.push([
    input.labels.summarySection,
    input.labels.treesTotalLabel,
    `${totalTrees} (${totalTreeKgYr} kg CO2/yr)`,
    '',
    '',
    input.labels.treesDisclaimer,
  ]);
  rows.push([
    input.labels.summarySection,
    input.labels.quotesTotalLabel,
    input.quoteRequests.length,
    '',
    '',
    input.labels.demoNote,
  ]);
  rows.push([
    input.labels.summarySection,
    input.labels.greenPointsLabel,
    input.greenPoints.totalPoints,
    '',
    '',
    input.labels.greenPointsDisclaimer,
  ]);

  for (const sc of input.planResult?.scenarios ?? []) {
    rows.push([
      input.labels.planSection,
      input.describeScenario(sc),
      sc.emissionsAvoidedKg,
      sc.monthlyCostSavingsInr !== undefined ? sc.monthlyCostSavingsInr : '',
      sc.hasNeedsReviewFactor ? 'needs_review' : 'verified',
      sc.hasNeedsReviewFactor ? 'Under review factor' : 'Standard factor',
    ]);
  }

  for (const pledge of input.treePledges) {
    rows.push([
      input.labels.treesSection,
      `${pledge.trees} trees`,
      `${pledge.estimatedKgPerYear} kg CO2/yr`,
      '',
      '',
      `${pledge.kgPerTreePerYear} kg/tree/yr — ${input.labels.treesDisclaimer}`,
    ]);
  }

  for (const req of input.quoteRequests) {
    rows.push([
      input.labels.quotesSection,
      `${req.vendorName} (${req.vendorCity})`,
      '',
      '',
      '',
      `${req.factoryName}: ${req.message}`,
    ]);
  }

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

/**
 * Builds a UTF-8 BOM CSV export of the owner's Green Points ledger with formula-injection protection.
 */
export function buildGreenPointsLedgerCsv(input: {
  greenPoints: GreenPointsSummary;
  formatDate: (iso: string) => string;
  describeAction: (entry: GreenPointsLedgerEntry) => string;
  labels: {
    dateHeader: string;
    actionHeader: string;
    pointsHeader: string;
    evidenceHeader: string;
    notesHeader: string;
    evidenceSelfReported: string;
    evidenceDocumentAdded: string;
    evidenceThirdParty: string;
    notAvailableYet: string;
    cappedNote: string;
    totalRowLabel: string;
    disclaimer: string;
  };
}): string {
  const rows: Array<Array<string | number>> = [];
  rows.push([
    input.labels.dateHeader,
    input.labels.actionHeader,
    input.labels.pointsHeader,
    input.labels.evidenceHeader,
    input.labels.notesHeader,
  ]);

  for (const row of input.greenPoints.ledger) {
    const evidenceText =
      row.evidence === 'document_added'
        ? input.labels.evidenceDocumentAdded
        : input.labels.evidenceSelfReported;
    rows.push([
      input.formatDate(row.date),
      input.describeAction(row),
      row.points,
      evidenceText,
      row.capped ? input.labels.cappedNote : '',
    ]);
  }

  rows.push([
    '',
    input.labels.evidenceThirdParty,
    0,
    input.labels.evidenceThirdParty,
    input.labels.notAvailableYet,
  ]);

  rows.push([
    '',
    input.labels.totalRowLabel,
    input.greenPoints.totalPoints,
    `${input.labels.evidenceSelfReported}: ${input.greenPoints.byEvidence.selfReportedPoints}; ${input.labels.evidenceDocumentAdded}: ${input.greenPoints.byEvidence.documentAddedPoints}`,
    input.labels.disclaimer,
  ]);

  return '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

const EMPTY_STORED_STATE: MarketplaceStoredState = {
  customVendors: [],
  quoteRequests: [],
  treePledges: [],
  billUploadCount: 0,
  billUploadDates: [],
};

export function loadMarketplaceState(): MarketplaceStoredState {
  if (typeof window === 'undefined') return EMPTY_STORED_STATE;
  try {
    const raw = window.localStorage.getItem(MARKETPLACE_STORAGE_KEY);
    if (!raw) return EMPTY_STORED_STATE;
    const parsed = JSON.parse(raw) as Partial<MarketplaceStoredState>;
    const customVendors = Array.isArray(parsed.customVendors)
      ? parsed.customVendors.filter(
          (v): v is MarketplaceVendor =>
            Boolean(v) &&
            typeof v.id === 'string' &&
            VENDOR_CATEGORIES.includes(v.category) &&
            typeof v.name?.en === 'string',
        )
      : [];
    const quoteRequests = Array.isArray(parsed.quoteRequests)
      ? parsed.quoteRequests.filter(
          (q): q is QuoteRequest =>
            Boolean(q) &&
            typeof q.id === 'string' &&
            typeof q.vendorName === 'string' &&
            typeof q.message === 'string',
        )
      : [];
    const treePledges = Array.isArray(parsed.treePledges)
      ? parsed.treePledges.filter(
          (p): p is TreePledge =>
            Boolean(p) &&
            typeof p.id === 'string' &&
            typeof p.trees === 'number' &&
            Number.isFinite(p.trees) &&
            p.trees > 0 &&
            typeof p.estimatedKgPerYear === 'number',
        )
      : [];
    const billUploadCount =
      typeof parsed.billUploadCount === 'number' &&
      Number.isInteger(parsed.billUploadCount) &&
      parsed.billUploadCount >= 0
        ? parsed.billUploadCount
        : 0;
    const billUploadDates = Array.isArray(parsed.billUploadDates)
      ? parsed.billUploadDates.filter(
          (d): d is string => typeof d === 'string' && d.trim().length > 0,
        )
      : [];
    return {
      customVendors,
      quoteRequests,
      treePledges,
      billUploadCount: Math.max(billUploadCount, billUploadDates.length),
      billUploadDates,
    };
  } catch {
    return EMPTY_STORED_STATE;
  }
}

export function saveMarketplaceState(state: MarketplaceStoredState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or disabled (private browsing / iframe) — stay cleanly in memory
  }
}
