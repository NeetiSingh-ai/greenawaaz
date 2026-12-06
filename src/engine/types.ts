export type EmissionSourceId =
  | 'grid_electricity'
  | 'diesel'
  | 'petrol'
  | 'lpg'
  | 'coal'
  | 'piped_natural_gas';

export type EmissionUnit = 'kWh' | 'litres' | 'kg' | 'SCM';

export type DataBasis = 'measured' | 'estimated';

export type FactorStatus = 'verified' | 'needs_review';

export interface EmissionFactorConfig {
  id: EmissionSourceId;
  value: number;
  unit: string;
  inputUnit: EmissionUnit;
  source: string;
  version: string;
  status: FactorStatus;
}

export interface EmissionEntryInput {
  source: EmissionSourceId;
  quantity: number;
  unit: EmissionUnit;
  basis: DataBasis;
  label?: string;
}

export interface CalculatedEntryResult {
  index: number;
  source: EmissionSourceId;
  quantity: number;
  unit: EmissionUnit;
  basis: DataBasis;
  label?: string;
  kgCo2e: number;
  tonnesCo2e: number;
  sharePercent: number;
  factorValue: number;
  factorUnit: string;
  factorStatus: FactorStatus;
  needsReview: boolean;
}

export type SourceBasisSummary = 'measured' | 'estimated' | 'mixed';

export interface SourceSummaryResult {
  rank: number;
  source: EmissionSourceId;
  unit: EmissionUnit;
  totalQuantity: number;
  kgCo2e: number;
  tonnesCo2e: number;
  sharePercent: number;
  basis: SourceBasisSummary;
  factorStatus: FactorStatus;
  needsReview: boolean;
  entries: CalculatedEntryResult[];
}

export interface FactorUsedItem {
  sourceId: EmissionSourceId;
  value: number;
  unit: string;
  inputUnit: EmissionUnit;
  sourceText: string;
  version: string;
  status: FactorStatus;
}

export interface CalculationResult {
  entries: CalculatedEntryResult[];
  bySource: SourceSummaryResult[];
  totalKgCo2e: number;
  totalTonnesCo2e: number;
  hasNeedsReviewFactor: boolean;
  factorsUsed: FactorUsedItem[];
}

export type ValidationErrorCode =
  | 'INVALID_PAYLOAD'
  | 'EMPTY_ENTRIES'
  | 'TOO_MANY_ENTRIES'
  | 'INVALID_ENTRY'
  | 'UNKNOWN_SOURCE'
  | 'UNKNOWN_UNIT'
  | 'UNIT_MISMATCH'
  | 'NON_NUMERIC_QUANTITY'
  | 'NEGATIVE_QUANTITY'
  | 'ABSURD_QUANTITY'
  | 'INVALID_BASIS'
  | 'INVALID_LABEL';

export interface ValidationFieldError {
  index?: number;
  field: string;
  code: ValidationErrorCode;
  message: string;
  details?: Record<string, string | number>;
}

export interface ValidationSuccess {
  ok: true;
  entries: EmissionEntryInput[];
}

export interface ValidationFailure {
  ok: false;
  error: string;
  fieldErrors: ValidationFieldError[];
}

export type ValidationOutcome = ValidationSuccess | ValidationFailure;

export type SampleFactoryId =
  | 'textile_dyeing'
  | 'small_foundry'
  | 'packaging_unit'
  | 'dyeing_unit'
  | 'foundry'
  | 'bakery';

export interface SampleFactory {
  id: SampleFactoryId;
  isSample: true;
  entries: EmissionEntryInput[];
}

export interface ConvertedEntry extends EmissionEntryInput {
  convertedFrom?: {
    quantity: number;
    unit: string;
  };
}

export interface IntakeExtractionResponse {
  entries: ConvertedEntry[];
  missing: string[];
  followUpQuestion: string;
  detectedLanguage: 'hi' | 'en';
  transcript: string;
  month?: string;
}

export type IntakeErrorCode =
  | 'INVALID_INPUT'
  | 'EXTRACTION_REJECTED'
  | 'QUOTA_EXCEEDED'
  | 'AI_UNAVAILABLE';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type BillType = 'electricity' | 'diesel' | 'coal' | 'lpg';

export interface BillPhotoField<T> {
  value: T;
  confidence: ConfidenceLevel;
}

export interface BillPhotoExtractionResponse {
  billType: BillPhotoField<BillType | ''>;
  source: EmissionSourceId | '';
  quantity: BillPhotoField<number | null>;
  unit: BillPhotoField<string>;
  canonicalUnit: EmissionUnit | '';
  billingMonth: BillPhotoField<string>;
  amountInr: BillPhotoField<number | null>;
  convertedFrom?: {
    quantity: number;
    unit: string;
  };
}


