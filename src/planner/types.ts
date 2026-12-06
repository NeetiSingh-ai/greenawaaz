import type { EffortLevel } from '../advisor/types.ts';
import type { EmissionSourceId, EmissionUnit } from '../engine/types.ts';

export type PlannerScenarioType = 'solar' | 'fuelSwitch' | 'percentReduction';

export interface SolarScenarioInput {
  id: string;
  type: 'solar';
  measureId?: string;
  inputMode: 'kwh' | 'kwp';
  monthlyKwh?: number;
  systemSizeKwp?: number;
  unitsPerKwpPerMonth?: number;
  electricityPricePerKwh?: number;
  /** Exact integer slider percentage when created from the What-If slider or Advisor */
  percentReduction?: number;
}

export interface FuelSwitchScenarioInput {
  id: string;
  type: 'fuelSwitch';
  measureId?: string;
  oldSource: EmissionSourceId;
  oldQuantityReplaced: number;
  newSource: EmissionSourceId;
  newQuantityNeeded: number;
  oldPricePerUnit?: number;
  newPricePerUnit?: number;
}

export interface PercentReductionScenarioInput {
  id: string;
  type: 'percentReduction';
  measureId?: string;
  source: EmissionSourceId;
  percentReduction: number;
  pricePerUnit?: number;
}

export type PlannerScenarioInput =
  | SolarScenarioInput
  | FuelSwitchScenarioInput
  | PercentReductionScenarioInput;

export interface EvaluatedScenario {
  id: string;
  type: PlannerScenarioType;
  measureId?: string;
  targetSource: EmissionSourceId;
  newSource?: EmissionSourceId;
  /** Positive = CO2e avoided (reduction); negative = CO2e increase */
  emissionsAvoidedKg: number;
  emissionsAvoidedTonnes: number;
  /** Positive = net change in emissions (negative means reduction) */
  netEmissionsChangeKg: number;
  percentOfCurrentTotal: number;
  /** Gross kg removed from targetSource (used for overlap capping in combined plan) */
  grossTargetSourceRemovalKg: number;
  /** Gross kg added on newSource (for fuelSwitch) */
  grossNewSourceAddedKg: number;
  /** Monthly cost savings in INR (positive = saved, negative = extra cost) */
  monthlyCostSavingsInr?: number;
  /** Monthly cost change in INR (negative = saved, positive = extra cost) */
  monthlyCostChangeInr?: number;
  hasNeedsReviewFactor: boolean;
  details: {
    solarKwh?: number;
    systemSizeKwp?: number;
    unitsPerKwpPerMonth?: number;
    oldQuantityReplaced?: number;
    oldUnit?: EmissionUnit;
    newQuantityNeeded?: number;
    newUnit?: EmissionUnit;
    percentReduction?: number;
    quantityAvoided?: number;
    unit?: EmissionUnit;
  };
}

export interface SourceOverlapNote {
  source: EmissionSourceId;
  scenarioCount: number;
  baselineSourceKg: number;
  uncappedReductionKg: number;
  appliedReductionKg: number;
  wasCappedAt100Percent: boolean;
}

export interface CombinedPlanResult {
  beforeKgCo2e: number;
  beforeTonnesCo2e: number;
  afterKgCo2e: number;
  afterTonnesCo2e: number;
  netAvoidedKgCo2e: number;
  netAvoidedTonnesCo2e: number;
  /** Negative means reduction (e.g. -25.4 means 25.4% lower emissions) */
  percentChange: number;
  scenarios: EvaluatedScenario[];
  overlapNotes: SourceOverlapNote[];
  totalMonthlyCostSavingsInr?: number;
  hasNeedsReviewFactor: boolean;
}

export type ActionHorizonDays = 30 | 60 | 90;

export interface ActionChecklistItem {
  id: string;
  measureId?: string;
  scenarioId?: string;
  horizonDays: ActionHorizonDays;
  effort: EffortLevel;
  requiresAudit: boolean;
  afterAuditNote: boolean;
  targetSource: EmissionSourceId;
}

export interface ActionChecklist {
  days30: ActionChecklistItem[];
  days60: ActionChecklistItem[];
  days90: ActionChecklistItem[];
}
