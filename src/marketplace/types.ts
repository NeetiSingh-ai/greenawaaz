import type { Language } from '../i18n/translations.ts';
import type { EvaluatedScenario } from '../planner/types.ts';

export type VendorCategory =
  | 'solar_installer'
  | 'efficient_boilers'
  | 'fuel_supplier'
  | 'energy_auditor'
  | 'waste_heat_recovery'
  | 'tree_partner';

export const VENDOR_CATEGORIES: readonly VendorCategory[] = [
  'solar_installer',
  'efficient_boilers',
  'fuel_supplier',
  'energy_auditor',
  'waste_heat_recovery',
  'tree_partner',
] as const;

export interface BilingualText {
  en: string;
  hi: string;
}

export interface MarketplaceVendor {
  id: string;
  /** Built-in sample vendors have localized text; user-created listings store plain text in both fields */
  name: BilingualText;
  city: BilingualText;
  category: VendorCategory;
  offer: BilingualText;
  greenPromise: BilingualText;
  certifications: BilingualText;
  tags?: readonly BilingualText[];
  isUserSubmitted?: boolean;
}

export interface MatchedVendor {
  vendor: MarketplaceVendor;
  matchedScenarioIds: string[];
  matchedTreePledge: boolean;
}

export interface QuoteRequest {
  id: string;
  vendorId: string;
  vendorName: string;
  vendorCategory: VendorCategory;
  vendorCity: string;
  requesterName: string;
  factoryName: string;
  contact: string;
  message: string;
  createdAt: string;
}

export interface TreePledge {
  id: string;
  trees: number;
  kgPerTreePerYear: number;
  estimatedKgPerYear: number;
  createdAt: string;
}

export type GreenPointsEntryKind =
  | 'plan_item'
  | 'bill_upload'
  | 'tree_pledge'
  | 'quote_request';

export type GreenPointsEvidenceLevel =
  | 'self_reported'
  | 'document_added'
  | 'third_party_verified';

export interface GreenPointsEntry {
  id: string;
  kind: GreenPointsEntryKind;
  points: number;
  /** Supporting numeric values for localized formatting */
  quantity?: number;
  kgAvoided?: number;
  scenario?: EvaluatedScenario;
  label?: string;
}

export interface GreenPointsLedgerEntry {
  id: string;
  kind: GreenPointsEntryKind;
  /** ISO timestamp or YYYY-MM-DD date string */
  date: string;
  /** Points awarded (0 when monthly cap is reached) */
  points: number;
  evidence: 'self_reported' | 'document_added';
  capped?: boolean;
  monthlyCapLimit?: number;
  /** Supporting metadata for localized action descriptions */
  quantity?: number;
  kgAvoided?: number;
  scenario?: EvaluatedScenario;
  label?: string;
}

export interface GreenPointsByEvidence {
  selfReportedPoints: number;
  documentAddedPoints: number;
  thirdPartyVerifiedPoints: 0;
}

export interface GreenPointsSummary {
  totalPoints: number;
  nextMilestone: number;
  progressPercent: number;
  entries: GreenPointsEntry[];
  ledger: GreenPointsLedgerEntry[];
  byEvidence: GreenPointsByEvidence;
  monthlyLimits: {
    treePledgesPerMonth: number;
    quoteRequestsPerMonth: number;
    billUploadsPerMonth: number;
  };
  cappedCounts: {
    treePledges: number;
    quoteRequests: number;
    billUploads: number;
  };
}

export interface MarketplaceStoredState {
  customVendors: MarketplaceVendor[];
  quoteRequests: QuoteRequest[];
  treePledges: TreePledge[];
  billUploadCount: number;
  billUploadDates?: string[];
}

export function getVendorFieldText(
  field: BilingualText,
  lang: Language,
): string {
  return field[lang] || field.en;
}
