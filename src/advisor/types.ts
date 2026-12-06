import type { EmissionSourceId } from '../engine/types.ts';

export type EffortLevel = 'Low' | 'Medium' | 'High';
export type CostBand = 'Low' | 'Medium' | 'High';
export type WhatIfType = 'none' | 'percentReduction' | 'solar' | 'fuelSwitch';

export interface BilingualText {
  en: string;
  hi: string;
}

export type AppliesWhenRule =
  | {
      type: 'top_two';
      sources: EmissionSourceId[];
      description: BilingualText;
    }
  | {
      type: 'present';
      sources: EmissionSourceId[];
      minSharePercent?: number;
      description: BilingualText;
    }
  | {
      type: 'top_source_min_share';
      sources: EmissionSourceId[];
      minSharePercent: number;
      description: BilingualText;
    };

export interface VettedMeasure {
  id: string;
  title: BilingualText;
  whatToDo: BilingualText;
  appliesWhen: AppliesWhenRule;
  effort: EffortLevel;
  costBand: CostBand;
  requiresAudit: boolean;
  whatIfType: WhatIfType;
  defaultSwitchTo?: EmissionSourceId;
  caution: BilingualText;
}

export interface RecommendedMeasure {
  measure: VettedMeasure;
  targetSource: EmissionSourceId;
  targetSharePercent: number;
  targetKgCo2e: number;
  targetTonnesCo2e: number;
  targetNeedsReview: boolean;
}
