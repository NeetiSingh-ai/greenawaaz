import type {
  BillPhotoExtractionResponse,
  CalculationResult,
  DataBasis,
  EmissionEntryInput,
  EmissionSourceId,
  EmissionUnit,
} from '../engine/types.ts';
import type { MarketplaceVendor } from '../marketplace/types.ts';
import type {
  CombinedPlanResult,
  PlannerScenarioInput,
} from '../planner/types.ts';

export type AgentId =
  | 'listener'
  | 'bill_reader'
  | 'auditor'
  | 'calculator'
  | 'advisor'
  | 'sourcing'
  | 'reporter';

export type AgentStatus = 'waiting' | 'working' | 'done' | 'needs_you';

export type AuditIssueCode =
  | 'no_entries'
  | 'invalid_quantity'
  | 'odd_value'
  | 'unit_mismatch'
  | 'missing_month'
  | 'low_confidence_bill'
  | 'bill_confirm'
  | 'voice_confirm'
  | 'listener_missing'
  | 'offline_check';

export interface AuditorDraftRow {
  id: string;
  source: EmissionSourceId;
  quantityText: string;
  unit: EmissionUnit;
  basis: DataBasis;
  label: string;
  flagged?: boolean;
}

export interface AuditCheckResult {
  needsUser: boolean;
  issues: AuditIssueCode[];
  flaggedRowIndices: number[];
  checkedCount: number;
}

export interface MissionAdvisorCut {
  id: string;
  source: EmissionSourceId;
  percentReduction: number;
  title: string;
  reason: string;
  isSolar: boolean;
  measureId?: string;
  emissionsAvoidedKg: number;
  emissionsAvoidedTonnes: number;
  monthlyCostSavingsInr: number;
  unitPriceUsedInr: number;
  hasNeedsReviewFactor: boolean;
  scenarioInput: PlannerScenarioInput;
}

export interface CutVendorMatch {
  cut: MissionAdvisorCut;
  vendor: MarketplaceVendor;
}

export interface AgentStepState {
  id: AgentId;
  status: AgentStatus;
  elapsedMs: number | null;
  offlineMode?: boolean;
  technicalDetails?: string;
  transcript?: string;
  summaryText?: string;
  billData?: BillPhotoExtractionResponse | null;
  billReadFailed?: boolean;
  auditIssues?: AuditIssueCode[];
  calculation?: CalculationResult | null;
  advisorCuts?: MissionAdvisorCut[];
  advisorPlan?: CombinedPlanResult | null;
  vendorMatches?: CutVendorMatch[];
}

export type MissionStepNumber = 1 | 2 | 3;

export interface WhatIfActionItem {
  id: string;
  title: string;
  reason?: string;
  source: EmissionSourceId;
  percentReduction: number;
  enabled: boolean;
  isSolar: boolean;
  isCustom: boolean;
  measureId?: string;
}

export interface WhatIfRowEvaluation {
  action: WhatIfActionItem;
  kgSaved: number;
  rupeesSaved: number | null;
  hasNeedsReviewFactor: boolean;
  scenarioInput: PlannerScenarioInput | null;
}

export interface WhatIfLiveSummary {
  rows: WhatIfRowEvaluation[];
  beforeKg: number;
  beforeTonnes: number;
  afterKg: number;
  afterTonnes: number;
  savedKg: number;
  savedTonnes: number;
  percentDrop: number;
  totalRupeesSaved: number | null;
  activeScenarios: PlannerScenarioInput[];
  combinedPlan: CombinedPlanResult;
}

export interface SavedMissionPlan {
  savedAt: string;
  entries: EmissionEntryInput[];
  actions: WhatIfActionItem[];
  userPrices: Partial<Record<EmissionSourceId, number>>;
}

