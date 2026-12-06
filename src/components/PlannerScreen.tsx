import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  ClipboardCheck,
  Download,
  FileText,
  Layers,
  ListChecks,
  Loader2,
  MessageSquareText,
  Mic,
  Plus,
  SlidersHorizontal,
  Store,
  Trash2,
  Trees,
} from 'lucide-react';
import { getMeasureById } from '../advisor/library.ts';
import { EMISSION_FACTORS, SUPPORTED_SOURCES } from '../engine/factors.ts';
import type {
  CalculationResult,
  EmissionEntryInput,
  EmissionSourceId,
} from '../engine/types.ts';
import { buildPlanCsv } from '../marketplace/engine.ts';
import type {
  GreenPointsSummary,
  QuoteRequest,
  TreePledge,
} from '../marketplace/types.ts';
import { evaluateScenario } from '../planner/calculator.ts';
import type {
  ActionChecklist,
  ActionChecklistItem,
  CombinedPlanResult,
  EvaluatedScenario,
  PlannerScenarioInput,
  PlannerScenarioType,
} from '../planner/types.ts';
import {
  DEFAULT_SOLAR_UNITS_PER_KWP,
  MAX_PRICE_PER_UNIT,
  validateScenarioInput,
} from '../planner/validation.ts';
import {
  buildScenarioSummaryFromTemplate,
  formatNumber,
  formatTemplate,
  localizeErrorKey,
  type BilingualMessage,
  type Language,
  type ServerErrorKey,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { safeParseJsonResponse } from '../utils/http.ts';
import { CarbonTooltip } from './CarbonTooltip.tsx';
import { PageFootnote } from './PageFootnote.tsx';
import { SourceIconBadge } from './SourceIcon.tsx';

export interface PlannerDraftPreset {
  tab: PlannerScenarioType;
  measureId?: string;
  targetSource?: EmissionSourceId;
  newSource?: EmissionSourceId;
  stamp: number;
}

interface ExplainState {
  isOpen: boolean;
  loading: boolean;
  textByLang: Partial<Record<Language, string>>;
  usedFallbackByLang: Partial<Record<Language, boolean>>;
  hadAiResponse: boolean;
  scenario: EvaluatedScenario;
}

interface BuilderErrorState {
  localized?: BilingualMessage;
  key?: ServerErrorKey;
  params?: Record<string, string | number>;
}

interface PlannerScreenProps {
  lang: Language;
  t: TranslationBundle;
  baselineEntries: EmissionEntryInput[];
  baselineResult: CalculationResult | null;
  scenarios: PlannerScenarioInput[];
  planResult: CombinedPlanResult | null;
  checklist: ActionChecklist | null;
  completedChecklistIds: string[];
  presetDraft: PlannerDraftPreset | null;
  treePledges: readonly TreePledge[];
  quoteRequests: readonly QuoteRequest[];
  greenPoints: GreenPointsSummary;
  onAddScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onUpdateScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onRemoveScenario: (scenarioId: string) => Promise<void>;
  onRemoveTreePledge: (pledgeId: string) => void;
  onToggleChecklistDone: (itemId: string) => void;
  onGoToHome: () => void;
  onStartTalking: () => void;
  onOpenReport: () => void;
  onOpenMarketplace: () => void;
}

let scenarioIdCounter = 1;
function makeScenarioId(): string {
  scenarioIdCounter += 1;
  return `sc-${Date.now()}-${scenarioIdCounter}`;
}

export function PlannerScreen({
  lang,
  t,
  baselineEntries,
  baselineResult,
  scenarios,
  planResult,
  checklist,
  completedChecklistIds,
  presetDraft,
  treePledges,
  quoteRequests,
  greenPoints,
  onAddScenario,
  onUpdateScenario,
  onRemoveScenario,
  onRemoveTreePledge,
  onToggleChecklistDone,
  onGoToHome,
  onStartTalking,
  onOpenReport,
  onOpenMarketplace,
}: PlannerScreenProps) {
  const [activeTab, setActiveTab] = useState<PlannerScenarioType>('solar');
  const [linkedMeasureId, setLinkedMeasureId] = useState<string | undefined>(
    undefined,
  );

  // Solar form state
  const [solarMode, setSolarMode] = useState<'kwh' | 'kwp'>('kwp');
  const [solarMonthlyKwh, setSolarMonthlyKwh] = useState('3000');
  const [solarSizeKwp, setSolarSizeKwp] = useState('25');
  const [solarUnitsPerKwp, setSolarUnitsPerKwp] = useState(
    String(DEFAULT_SOLAR_UNITS_PER_KWP),
  );
  const [solarPrice, setSolarPrice] = useState('');

  // Fuel switch form state
  const [oldSource, setOldSource] = useState<EmissionSourceId>('coal');
  const [oldQtyReplaced, setOldQtyReplaced] = useState('');
  const [newSource, setNewSource] =
    useState<EmissionSourceId>('piped_natural_gas');
  const [newQtyNeeded, setNewQtyNeeded] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [newPrice, setNewPrice] = useState('');

  // Percent reduction form state
  const [percentSource, setPercentSource] =
    useState<EmissionSourceId>('grid_electricity');
  const [percentValue, setPercentValue] = useState('10');
  const [percentPrice, setPercentPrice] = useState('');

  // Preview & server errors
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);
  const [previewScenario, setPreviewScenario] =
    useState<EvaluatedScenario | null>(null);
  const [previewInput, setPreviewInput] =
    useState<PlannerScenarioInput | null>(null);
  const [builderError, setBuilderError] = useState<BuilderErrorState | null>(
    null,
  );

  // Explanations keyed by "preview" or scenario.id
  const [explanations, setExplanations] = useState<
    Record<string, ExplainState>
  >({});

  // Inline price draft text for scenarios already added to My plan without a price
  const [planPriceDrafts, setPlanPriceDrafts] = useState<
    Record<string, { primary?: string; secondary?: string }>
  >({});

  // Sync defaults when baseline changes
  useEffect(() => {
    if (!baselineResult || baselineResult.bySource.length === 0) return;
    const topSource = baselineResult.bySource[0].source;
    setPercentSource(topSource);
    const fuelSource =
      baselineResult.bySource.find((s) => s.source !== 'grid_electricity')
        ?.source ?? topSource;
    setOldSource(fuelSource);
    const matchedRow = baselineResult.bySource.find(
      (s) => s.source === fuelSource,
    );
    if (matchedRow) {
      setOldQtyReplaced(String(matchedRow.totalQuantity));
    }
    setNewSource(
      fuelSource === 'piped_natural_gas' ? 'lpg' : 'piped_natural_gas',
    );
  }, [baselineResult]);

  // Apply preset when launched from an Advisor measure card
  useEffect(() => {
    if (!presetDraft) return;
    setActiveTab(presetDraft.tab);
    setLinkedMeasureId(presetDraft.measureId);
    setPreviewScenario(null);
    setPreviewInput(null);
    setBuilderError(null);

    if (presetDraft.tab === 'percentReduction' && presetDraft.targetSource) {
      setPercentSource(presetDraft.targetSource);
      setPercentPrice('');
    }
    if (presetDraft.tab === 'fuelSwitch' && presetDraft.targetSource) {
      setOldSource(presetDraft.targetSource);
      const matched = baselineResult?.bySource.find(
        (s) => s.source === presetDraft.targetSource,
      );
      if (matched) {
        setOldQtyReplaced(String(matched.totalQuantity));
      }
      if (
        presetDraft.newSource &&
        presetDraft.newSource !== presetDraft.targetSource
      ) {
        setNewSource(presetDraft.newSource);
      }
    }
  }, [presetDraft, baselineResult]);

  // Refresh open AI explanations when language switches
  useEffect(() => {
    for (const [key, state] of Object.entries(explanations)) {
      if (
        state.isOpen &&
        state.hadAiResponse &&
        !state.loading &&
        !state.textByLang[lang]
      ) {
        void fetchScenarioExplanation(key, state.scenario, lang);
      }
    }
  }, [lang, explanations]);

  // Keep an already-calculated preview live-synced when the user edits their price or inputs
  useEffect(() => {
    if (!baselineResult || !previewScenario || !previewInput) return;

    const parseOptNum = (txt: string): number | undefined => {
      const trimmed = txt.trim();
      return trimmed === '' ? undefined : Number(trimmed);
    };

    let candidate: PlannerScenarioInput;
    if (activeTab === 'solar') {
      const price = parseOptNum(solarPrice);
      candidate = {
        id: previewInput.id,
        type: 'solar',
        ...(linkedMeasureId
          ? { measureId: linkedMeasureId }
          : { measureId: 'elec_rooftop_solar' }),
        inputMode: solarMode,
        ...(solarMode === 'kwh'
          ? {
              monthlyKwh:
                solarMonthlyKwh.trim() === ''
                  ? Number.NaN
                  : Number(solarMonthlyKwh.trim()),
            }
          : {
              systemSizeKwp:
                solarSizeKwp.trim() === ''
                  ? Number.NaN
                  : Number(solarSizeKwp.trim()),
              unitsPerKwpPerMonth:
                solarUnitsPerKwp.trim() === ''
                  ? Number.NaN
                  : Number(solarUnitsPerKwp.trim()),
            }),
        ...(price !== undefined ? { electricityPricePerKwh: price } : {}),
      };
    } else if (activeTab === 'fuelSwitch') {
      const op = parseOptNum(oldPrice);
      const np = parseOptNum(newPrice);
      candidate = {
        id: previewInput.id,
        type: 'fuelSwitch',
        ...(linkedMeasureId ? { measureId: linkedMeasureId } : {}),
        oldSource,
        oldQuantityReplaced:
          oldQtyReplaced.trim() === ''
            ? Number.NaN
            : Number(oldQtyReplaced.trim()),
        newSource,
        newQuantityNeeded:
          newQtyNeeded.trim() === '' ? Number.NaN : Number(newQtyNeeded.trim()),
        ...(op !== undefined ? { oldPricePerUnit: op } : {}),
        ...(np !== undefined ? { newPricePerUnit: np } : {}),
      };
    } else {
      const unitPrice = parseOptNum(percentPrice);
      candidate = {
        id: previewInput.id,
        type: 'percentReduction',
        ...(linkedMeasureId ? { measureId: linkedMeasureId } : {}),
        source: percentSource,
        percentReduction:
          percentValue.trim() === '' ? Number.NaN : Number(percentValue.trim()),
        ...(unitPrice !== undefined ? { pricePerUnit: unitPrice } : {}),
      };
    }

    const validated = validateScenarioInput(candidate, 0);
    if (!validated.ok) return;

    const nextEvaluated = evaluateScenario(baselineResult, validated.data);
    setPreviewInput(validated.data);
    setPreviewScenario(nextEvaluated);
    setBuilderError(null);
  }, [
    activeTab,
    linkedMeasureId,
    solarMode,
    solarMonthlyKwh,
    solarSizeKwp,
    solarUnitsPerKwp,
    solarPrice,
    oldSource,
    oldQtyReplaced,
    newSource,
    newQtyNeeded,
    oldPrice,
    newPrice,
    percentSource,
    percentValue,
    percentPrice,
    baselineResult,
  ]);

  const buildLocalScenarioFallback = (
    sc: EvaluatedScenario,
    targetLang: Language,
  ): string => {
    const measure = sc.measureId ? getMeasureById(sc.measureId) : undefined;
    if (measure) {
      return `${measure.whatToDo[targetLang]} ${measure.caution[targetLang]}`.trim();
    }
    const requiresAudit = sc.type === 'solar' || sc.type === 'fuelSwitch';
    return buildScenarioSummaryFromTemplate(
      {
        targetSource: sc.targetSource,
        emissionsAvoidedKg: sc.emissionsAvoidedKg,
        percentOfCurrentTotal: sc.percentOfCurrentTotal,
        requiresAudit,
        hasNeedsReviewFactor: sc.hasNeedsReviewFactor,
      },
      targetLang,
    );
  };

  async function fetchScenarioExplanation(
    key: string,
    sc: EvaluatedScenario,
    targetLang: Language,
  ) {
    setExplanations((prev) => {
      const existing = prev[key];
      return {
        ...prev,
        [key]: {
          isOpen: true,
          loading: true,
          textByLang: existing?.textByLang ?? {},
          usedFallbackByLang: existing?.usedFallbackByLang ?? {},
          hadAiResponse: existing?.hadAiResponse ?? false,
          scenario: sc,
        },
      };
    });

    const measure = sc.measureId ? getMeasureById(sc.measureId) : undefined;
    const requiresAudit =
      measure?.requiresAudit ??
      (sc.type === 'solar' || sc.type === 'fuelSwitch');

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          kind: 'scenario',
          language: targetLang,
          ...(sc.measureId ? { measureId: sc.measureId } : {}),
          scenarioType: sc.type,
          targetSource: sc.targetSource,
          ...(sc.newSource ? { newSource: sc.newSource } : {}),
          emissionsAvoidedKg: sc.emissionsAvoidedKg,
          emissionsAvoidedTonnes: sc.emissionsAvoidedTonnes,
          percentOfCurrentTotal: sc.percentOfCurrentTotal,
          ...(sc.monthlyCostSavingsInr !== undefined
            ? { monthlyCostSavingsInr: sc.monthlyCostSavingsInr }
            : {}),
          ...(sc.details.solarKwh !== undefined
            ? { solarKwh: sc.details.solarKwh }
            : {}),
          ...(sc.details.percentReduction !== undefined
            ? { percentReduction: sc.details.percentReduction }
            : {}),
          requiresAudit,
          hasNeedsReviewFactor: sc.hasNeedsReviewFactor,
        }),
      });

      if (!response.ok) throw new Error('Explain failed');
      const parsed = await safeParseJsonResponse<{
        explanation: string;
        usedFallback: boolean;
      }>(response);
      if (!parsed.ok) throw new Error(parsed.errorMessage);
      const data = parsed.data;
      setExplanations((prev) => {
        const existing = prev[key];
        return {
          ...prev,
          [key]: {
            isOpen: true,
            loading: false,
            textByLang: {
              ...(existing?.textByLang ?? {}),
              [targetLang]: data.explanation,
            },
            usedFallbackByLang: {
              ...(existing?.usedFallbackByLang ?? {}),
              [targetLang]: data.usedFallback,
            },
            hadAiResponse:
              (existing?.hadAiResponse ?? false) || !data.usedFallback,
            scenario: sc,
          },
        };
      });
    } catch {
      const fallbackText = buildLocalScenarioFallback(sc, targetLang);
      setExplanations((prev) => {
        const existing = prev[key];
        return {
          ...prev,
          [key]: {
            isOpen: true,
            loading: false,
            textByLang: {
              ...(existing?.textByLang ?? {}),
              [targetLang]: fallbackText,
            },
            usedFallbackByLang: {
              ...(existing?.usedFallbackByLang ?? {}),
              [targetLang]: true,
            },
            hadAiResponse: existing?.hadAiResponse ?? false,
            scenario: sc,
          },
        };
      });
    }
  }

  const describeScenarioTitle = (sc: EvaluatedScenario): string => {
    if (sc.measureId) {
      const m = getMeasureById(sc.measureId);
      if (m) return m.title[lang];
    }
    if (sc.type === 'solar') {
      return formatTemplate(t.scenarioTitleSolarTemplate, {
        kwh: formatNumber(sc.details.solarKwh ?? 0, lang, 0),
      });
    }
    if (sc.type === 'fuelSwitch' && sc.newSource) {
      return formatTemplate(t.scenarioTitleFuelSwitchTemplate, {
        oldSource: t.sources[sc.targetSource],
        newSource: t.sources[sc.newSource],
      });
    }
    return formatTemplate(t.scenarioTitlePercentTemplate, {
      source: t.sources[sc.targetSource],
      percent: formatNumber(sc.details.percentReduction ?? 0, lang, 1),
    });
  };

  const totalTreesPledged = treePledges.reduce(
    (sum, item) => sum + item.trees,
    0,
  );
  const totalTreesCo2PerYear = treePledges.reduce(
    (sum, item) => sum + item.estimatedKgPerYear,
    0,
  );

  const handleDownloadPlanCsv = () => {
    try {
      const csv = buildPlanCsv({
        planResult,
        describeScenario: describeScenarioTitle,
        treePledges,
        quoteRequests,
        greenPoints,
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
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'greenawaaz-plan.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Fail gracefully without crashing UI
    }
  };

  const renderEverythingInOnePlace = () => (
    <section
      aria-labelledby="my-plan-everything-heading"
      className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="my-plan-everything-heading"
            className="text-xl font-extrabold text-[#17261C]"
          >
            {t.myPlanEverythingHeading}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPlanCsv}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#14532D] sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.myPlanDownloadCsvButton}</span>
          </button>
          <button
            type="button"
            onClick={onOpenMarketplace}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2 text-xs font-extrabold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3] sm:text-sm"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.myPlanOpenMarketplaceButton}</span>
          </button>
        </div>
      </div>

      {/* 5 Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-3.5">
          <p className="text-xs font-bold text-[#14532D]">
            {t.myPlanTotalEmissionsLabel}
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#14532D] tabular-nums">
            {formatNumber(planResult?.netAvoidedKgCo2e ?? 0, lang, 0)}*
          </p>
          <p className="text-[11px] font-semibold text-[#2E5738]">
            {t.kgCo2eUnit}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-3.5">
          <p className="text-xs font-bold text-[#526558]">
            {t.myPlanTotalSavingsLabel}
          </p>
          {planResult?.totalMonthlyCostSavingsInr !== undefined ? (
            <p className="mt-1 font-mono text-lg font-extrabold text-[#17261C] tabular-nums">
              {formatTemplate(t.inrPerMonthTemplate, {
                amount: formatNumber(
                  Math.abs(planResult.totalMonthlyCostSavingsInr),
                  lang,
                  0,
                ),
              })}
              *
            </p>
          ) : (
            <p className="mt-1 text-xs font-semibold text-[#5A6D60]">
              {t.addPriceForSavingsHint}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-3.5">
          <p className="text-xs font-bold text-[#526558]">
            {t.myPlanTreesPledgedLabel}
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#17261C] tabular-nums">
            {formatNumber(totalTreesPledged, lang, 0)}
          </p>
          <p className="text-[11px] font-semibold text-[#5A6D60] tabular-nums">
            {formatTemplate(t.marketplaceTreesEstimateTemplate, {
              kg: formatNumber(totalTreesCo2PerYear, lang, 0),
            })}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-3.5">
          <p className="text-xs font-bold text-[#526558]">
            {t.myPlanQuoteRequestsLabel}
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#17261C] tabular-nums">
            {formatNumber(quoteRequests.length, lang, 0)}
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-[#EED9A5] bg-[#FFFBEB] p-3.5 sm:col-span-1">
          <p className="inline-flex items-center gap-1 text-xs font-bold text-[#854D0E]">
            <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.myPlanGreenPointsLabel}</span>
          </p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#78350F] tabular-nums">
            {formatNumber(greenPoints.totalPoints, lang, 0)}{' '}
            <span className="text-xs font-bold">
              {t.marketplacePointsBalanceUnit}
            </span>
          </p>
        </div>
      </div>

      {/* Pledged tree batches */}
      {treePledges.length > 0 && (
        <div className="rounded-2xl border border-[#DCEAD7] bg-[#F7FBF6] p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
            <Trees className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.myPlanTreesPledgedLabel}</span>
          </div>
          <ul className="divide-y divide-[#E4EFE0]">
            {treePledges.map((pledge) => (
              <li
                key={pledge.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <p className="text-xs font-bold text-[#25362B] sm:text-sm tabular-nums">
                  {formatTemplate(t.myPlanTreeBatchLineTemplate, {
                    count: formatNumber(pledge.trees, lang, 0),
                    kg: formatNumber(pledge.estimatedKgPerYear, lang, 0),
                    quantity: formatNumber(pledge.kgPerTreePerYear, lang, 0),
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => onRemoveTreePledge(pledge.id)}
                  aria-label={t.myPlanRemoveTreePledgeAria}
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[#56695C] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );

  if (!baselineResult || baselineEntries.length === 0) {
    return (
      <div className="animate-gentle-fade space-y-6">
        <section className="mx-auto max-w-xl rounded-[22px] border border-[#EAE4D5] bg-white p-8 text-center shadow-[0_6px_22px_rgba(23,38,28,0.06)]">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
            <SlidersHorizontal className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-extrabold text-[#17261C]">
            {t.plannerEmptyTitle}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-[#46594C]">
            {t.plannerEmptyBody}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onStartTalking}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#166534] px-6 py-3 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D]"
            >
              <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t.goToTalkButton}</span>
            </button>
            <button
              type="button"
              onClick={onGoToHome}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#C9C2B2] bg-[#FAF7F0] px-6 py-3 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.goToCalculatorButton}</span>
            </button>
          </div>
        </section>

        {(treePledges.length > 0 ||
          quoteRequests.length > 0 ||
          greenPoints.totalPoints > 0) && (
          <>
            {renderEverythingInOnePlace()}
            <PageFootnote showEstimate t={t} />
          </>
        )}
      </div>
    );
  }

  const buildCurrentScenarioInput = (): PlannerScenarioInput => {
    const id = makeScenarioId();
    const parseOptNum = (txt: string): number | undefined => {
      const trimmed = txt.trim();
      return trimmed === '' ? undefined : Number(trimmed);
    };

    if (activeTab === 'solar') {
      const price = parseOptNum(solarPrice);
      return {
        id,
        type: 'solar',
        ...(linkedMeasureId ? { measureId: linkedMeasureId } : { measureId: 'elec_rooftop_solar' }),
        inputMode: solarMode,
        ...(solarMode === 'kwh'
          ? {
              monthlyKwh:
                solarMonthlyKwh.trim() === ''
                  ? Number.NaN
                  : Number(solarMonthlyKwh.trim()),
            }
          : {
              systemSizeKwp:
                solarSizeKwp.trim() === ''
                  ? Number.NaN
                  : Number(solarSizeKwp.trim()),
              unitsPerKwpPerMonth:
                solarUnitsPerKwp.trim() === ''
                  ? Number.NaN
                  : Number(solarUnitsPerKwp.trim()),
            }),
        ...(price !== undefined ? { electricityPricePerKwh: price } : {}),
      };
    }

    if (activeTab === 'fuelSwitch') {
      const op = parseOptNum(oldPrice);
      const np = parseOptNum(newPrice);
      return {
        id,
        type: 'fuelSwitch',
        ...(linkedMeasureId ? { measureId: linkedMeasureId } : {}),
        oldSource,
        oldQuantityReplaced:
          oldQtyReplaced.trim() === ''
            ? Number.NaN
            : Number(oldQtyReplaced.trim()),
        newSource,
        newQuantityNeeded:
          newQtyNeeded.trim() === '' ? Number.NaN : Number(newQtyNeeded.trim()),
        ...(op !== undefined ? { oldPricePerUnit: op } : {}),
        ...(np !== undefined ? { newPricePerUnit: np } : {}),
      };
    }

    const unitPrice = parseOptNum(percentPrice);
    return {
      id,
      type: 'percentReduction',
      ...(linkedMeasureId ? { measureId: linkedMeasureId } : {}),
      source: percentSource,
      percentReduction:
        percentValue.trim() === '' ? Number.NaN : Number(percentValue.trim()),
      ...(unitPrice !== undefined ? { pricePerUnit: unitPrice } : {}),
    };
  };

  const handleEvaluatePreview = async () => {
    setIsEvaluating(true);
    setBuilderError(null);
    setPreviewScenario(null);
    setPreviewInput(null);

    const candidate = buildCurrentScenarioInput();
    const localValidation = validateScenarioInput(candidate, 0);

    try {
      const response = await fetch('/api/planner/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          entries: baselineEntries,
          scenario: candidate,
        }),
      });
      const parsed = await safeParseJsonResponse<
        | { scenario: EvaluatedScenario }
        | {
            error?: string;
            errorKey?: ServerErrorKey;
            errorParams?: Record<string, string | number>;
            errorLocalized?: BilingualMessage;
          }
      >(response);
      if (!parsed.ok) {
        if (localValidation.ok) {
          setPreviewScenario(
            evaluateScenario(baselineResult, localValidation.data),
          );
          setPreviewInput(localValidation.data);
          return;
        }
        setBuilderError({
          localized: localValidation.errorLocalized,
          key: localValidation.errorKey,
          ...(localValidation.errorParams
            ? { params: localValidation.errorParams }
            : {}),
        });
        return;
      }
      const data = parsed.data;

      if (!response.ok) {
        const errData = data as {
          errorKey?: ServerErrorKey;
          errorParams?: Record<string, string | number>;
          errorLocalized?: BilingualMessage;
        };
        setBuilderError({
          ...(errData.errorLocalized
            ? { localized: errData.errorLocalized }
            : {}),
          key: errData.errorKey ?? 'NETWORK_ERROR',
          ...(errData.errorParams ? { params: errData.errorParams } : {}),
        });
        return;
      }

      setPreviewScenario((data as { scenario: EvaluatedScenario }).scenario);
      setPreviewInput(
        localValidation.ok ? localValidation.data : candidate,
      );
    } catch {
      if (localValidation.ok) {
        setPreviewScenario(
          evaluateScenario(baselineResult, localValidation.data),
        );
        setPreviewInput(localValidation.data);
      } else {
        setBuilderError({
          localized: localValidation.errorLocalized,
          key: localValidation.errorKey,
          ...(localValidation.errorParams
            ? { params: localValidation.errorParams }
            : {}),
        });
      }
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleAddPreviewToPlan = async () => {
    const latestCandidate = buildCurrentScenarioInput();
    const latestValid = validateScenarioInput(latestCandidate, 0);
    const toAdd = latestValid.ok ? latestValid.data : previewInput;
    if (!toAdd) return;
    setIsUpdatingPlan(true);
    await onAddScenario(toAdd);
    setIsUpdatingPlan(false);
    setPreviewScenario(null);
    setPreviewInput(null);
    setExplanations((prev) => {
      const next = { ...prev };
      delete next.preview;
      return next;
    });
  };

  const handlePlanInlinePriceChange = (
    rawInput: PlannerScenarioInput,
    slot: 'primary' | 'secondary',
    rawValue: string,
  ) => {
    setPlanPriceDrafts((prev) => ({
      ...prev,
      [rawInput.id]: {
        ...(prev[rawInput.id] ?? {}),
        [slot]: rawValue,
      },
    }));

    const trimmed = rawValue.trim();
    const parsedNum = trimmed === '' ? undefined : Number(trimmed);
    if (
      parsedNum !== undefined &&
      (!Number.isFinite(parsedNum) ||
        parsedNum < 0 ||
        parsedNum > MAX_PRICE_PER_UNIT)
    ) {
      return;
    }

    if (rawInput.type === 'solar') {
      const next: PlannerScenarioInput = {
        ...rawInput,
      };
      if (parsedNum === undefined) {
        delete next.electricityPricePerKwh;
      } else {
        next.electricityPricePerKwh = parsedNum;
      }
      void onUpdateScenario(next);
      return;
    }

    if (rawInput.type === 'percentReduction') {
      const next: PlannerScenarioInput = {
        ...rawInput,
      };
      if (parsedNum === undefined) {
        delete next.pricePerUnit;
      } else {
        next.pricePerUnit = parsedNum;
      }
      void onUpdateScenario(next);
      return;
    }

    const next: PlannerScenarioInput = {
      ...rawInput,
    };
    if (slot === 'primary') {
      if (parsedNum === undefined) {
        delete next.oldPricePerUnit;
      } else {
        next.oldPricePerUnit = parsedNum;
      }
    } else {
      if (parsedNum === undefined) {
        delete next.newPricePerUnit;
      } else {
        next.newPricePerUnit = parsedNum;
      }
    }
    void onUpdateScenario(next);
  };

  const getDisplayExplanation = (
    key: string,
    sc: EvaluatedScenario,
  ): { text: string; usedFallback: boolean } | null => {
    const state = explanations[key];
    if (!state?.isOpen) return null;
    const cached = state.textByLang[lang];
    if (cached !== undefined) {
      return {
        text: cached,
        usedFallback: Boolean(state.usedFallbackByLang[lang]),
      };
    }
    return {
      text: buildLocalScenarioFallback(sc, lang),
      usedFallback: true,
    };
  };

  const describeChecklistItem = (item: ActionChecklistItem): string => {
    if (item.measureId) {
      const m = getMeasureById(item.measureId);
      if (m) return m.title[lang];
    }
    const matchingScenario = planResult?.scenarios.find(
      (s) => s.id === item.scenarioId,
    );
    if (matchingScenario) {
      return describeScenarioTitle(matchingScenario);
    }
    return t.sources[item.targetSource];
  };

  const linkedMeasure = linkedMeasureId
    ? getMeasureById(linkedMeasureId)
    : undefined;
  const activeBaselineSources = baselineResult.bySource.map((s) => s.source);

  const checklistBuckets = checklist
    ? [
        {
          key: '30',
          title: t.checklist30Title,
          sub: t.checklist30Sub,
          items: checklist.days30,
          accentClass: 'bg-[#ECFCCB] text-[#3F6212]',
        },
        {
          key: '60',
          title: t.checklist60Title,
          sub: t.checklist60Sub,
          items: checklist.days60,
          accentClass: 'bg-[#FEF3C7] text-[#92400E]',
        },
        {
          key: '90',
          title: t.checklist90Title,
          sub: t.checklist90Sub,
          items: checklist.days90,
          accentClass: 'bg-[#FFEDD5] text-[#9A3412]',
        },
      ]
    : [];

  const totalChecklistCount = checklist
    ? checklist.days30.length +
      checklist.days60.length +
      checklist.days90.length
    : 0;

  return (
    <div className="animate-gentle-fade space-y-7">
      {/* Header */}
      <section className="flex items-start gap-3.5 max-w-3xl">
        <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <SlidersHorizontal className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-[clamp(1.75rem,3.4vw,2.45rem)] font-extrabold leading-[1.15] tracking-tight text-[#17261C] [text-wrap:balance]">
            {t.plannerHeading}
          </h1>
          <p className="text-base leading-relaxed text-[#46594C]">
            {t.plannerSubtitle}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left/Main: What-If Scenario Builder */}
        <section
          aria-labelledby="planner-builder-heading"
          className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5 lg:col-span-6"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <h2
                id="planner-builder-heading"
                className="text-xl font-extrabold text-[#17261C]"
              >
                {t.plannerBuilderHeading}
              </h2>
              {linkedMeasure && (
                <p className="text-xs font-bold text-[#14532D]">
                  {linkedMeasure.title[lang]}
                </p>
              )}
            </div>
          </div>

          {/* 3 Scenario Tabs */}
          <div
            role="tablist"
            aria-label={t.plannerBuilderHeading}
            className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F3EEE2] p-1.5"
          >
            {(
              [
                ['solar', t.plannerTabSolar],
                ['fuelSwitch', t.plannerTabFuelSwitch],
                ['percentReduction', t.plannerTabPercent],
              ] as const
            ).map(([tabId, label]) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tabId);
                    setLinkedMeasureId(
                      tabId === 'solar' ? 'elec_rooftop_solar' : undefined,
                    );
                    setPreviewScenario(null);
                    setPreviewInput(null);
                    setBuilderError(null);
                  }}
                  className={`min-h-[48px] rounded-xl px-2 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                    active
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#4E6154] hover:text-[#17261C]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Error banner */}
          {builderError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] p-3.5 text-sm font-semibold text-[#991B1B]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]"
                  aria-hidden="true"
                />
                <span>
                  {builderError.localized?.[lang] ??
                    localizeErrorKey(
                      builderError.key ?? 'NETWORK_ERROR',
                      lang,
                      builderError.params,
                    )}
                </span>
              </div>
            </div>
          )}

          {/* Scenario Form */}
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleEvaluatePreview();
            }}
            className="space-y-4"
          >
            {activeTab === 'solar' && (
              <>
                <div
                  role="group"
                  aria-label={t.plannerTabSolar}
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF7F0] p-1 border border-[#E6DFCE]"
                >
                  {(
                    [
                      ['kwp', t.solarModeKwp],
                      ['kwh', t.solarModeKwh],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={solarMode === mode}
                      onClick={() => setSolarMode(mode)}
                      className={`min-h-[48px] rounded-lg px-2.5 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                        solarMode === mode
                          ? 'bg-[#166534] text-white'
                          : 'text-[#415347] hover:text-[#17261C]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {solarMode === 'kwh' ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="solar-monthly-kwh"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {t.solarMonthlyKwhLabel}
                    </label>
                    <input
                      id="solar-monthly-kwh"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={solarMonthlyKwh}
                      onChange={(e) => setSolarMonthlyKwh(e.target.value)}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="solar-size-kwp"
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.solarSizeKwpLabel}
                      </label>
                      <input
                        id="solar-size-kwp"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={solarSizeKwp}
                        onChange={(e) => setSolarSizeKwp(e.target.value)}
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="solar-units-per-kwp"
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.solarYieldLabel}
                      </label>
                      <input
                        id="solar-units-per-kwp"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        max="500"
                        value={solarUnitsPerKwp}
                        onChange={(e) => setSolarUnitsPerKwp(e.target.value)}
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                      />
                      <p className="text-xs font-medium text-[#5A6D60]">
                        {t.solarYieldHelper}
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3.5 space-y-1.5">
                  <label
                    htmlFor="solar-price"
                    className="block text-sm font-bold text-[#25362B]"
                  >
                    {formatTemplate(t.pricePerUnitLabelTemplate, {
                      source: t.sources.grid_electricity,
                      unit: t.priceUnits.kWh,
                    })}
                  </label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#485B4E]"
                    >
                      ₹
                    </span>
                    <input
                      id="solar-price"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      placeholder={t.optionalPlaceholder}
                      value={solarPrice}
                      onChange={(e) => setSolarPrice(e.target.value)}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-white pl-8 pr-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534]"
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'fuelSwitch' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-old-source"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {t.fuelOldSourceLabel}
                    </label>
                    <select
                      id="fs-old-source"
                      value={oldSource}
                      onChange={(e) => {
                        const next = e.target.value as EmissionSourceId;
                        setOldSource(next);
                        setOldPrice('');
                        if (next === newSource) {
                          setNewSource(
                            next === 'piped_natural_gas'
                              ? 'lpg'
                              : 'piped_natural_gas',
                          );
                          setNewPrice('');
                        }
                      }}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-bold text-[#17261C] focus:border-[#166534] focus:bg-white"
                    >
                      {SUPPORTED_SOURCES.map((s) => (
                        <option key={s} value={s}>
                          {formatTemplate(t.sourceWithUnitTemplate, {
                            source: t.sources[s],
                            unit: t.units[EMISSION_FACTORS[s].inputUnit],
                          })}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-old-qty"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {formatTemplate(t.fuelQtyWithUnitTemplate, {
                        label: t.fuelOldQtyLabel,
                        unit: t.units[EMISSION_FACTORS[oldSource].inputUnit],
                      })}
                    </label>
                    <input
                      id="fs-old-qty"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={oldQtyReplaced}
                      onChange={(e) => setOldQtyReplaced(e.target.value)}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-new-source"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {t.fuelNewSourceLabel}
                    </label>
                    <select
                      id="fs-new-source"
                      value={newSource}
                      onChange={(e) => {
                        setNewSource(e.target.value as EmissionSourceId);
                        setNewPrice('');
                      }}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-bold text-[#17261C] focus:border-[#166534] focus:bg-white"
                    >
                      {SUPPORTED_SOURCES.filter((s) => s !== oldSource).map(
                        (s) => (
                          <option key={s} value={s}>
                            {formatTemplate(t.sourceWithUnitTemplate, {
                              source: t.sources[s],
                              unit: t.units[EMISSION_FACTORS[s].inputUnit],
                            })}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-new-qty"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {formatTemplate(t.fuelQtyWithUnitTemplate, {
                        label: t.fuelNewQtyLabel,
                        unit: t.units[EMISSION_FACTORS[newSource].inputUnit],
                      })}
                    </label>
                    <input
                      id="fs-new-qty"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={newQtyNeeded}
                      onChange={(e) => setNewQtyNeeded(e.target.value)}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                    />
                    <p className="text-xs font-medium text-[#5A6D60]">
                      {t.fuelNewQtyHelper}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-old-price"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {formatTemplate(t.pricePerUnitLabelTemplate, {
                        source: t.sources[oldSource],
                        unit: t.priceUnits[
                          EMISSION_FACTORS[oldSource].inputUnit
                        ],
                      })}
                    </label>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#485B4E]"
                      >
                        ₹
                      </span>
                      <input
                        id="fs-old-price"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder={t.optionalPlaceholder}
                        value={oldPrice}
                        onChange={(e) => setOldPrice(e.target.value)}
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-white pl-8 pr-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fs-new-price"
                      className="block text-sm font-bold text-[#25362B]"
                    >
                      {formatTemplate(t.pricePerUnitLabelTemplate, {
                        source: t.sources[newSource],
                        unit: t.priceUnits[
                          EMISSION_FACTORS[newSource].inputUnit
                        ],
                      })}
                    </label>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#485B4E]"
                      >
                        ₹
                      </span>
                      <input
                        id="fs-new-price"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder={t.optionalPlaceholder}
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-white pl-8 pr-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'percentReduction' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="pct-source"
                    className="block text-sm font-bold text-[#25362B]"
                  >
                    {t.percentSourceLabel}
                  </label>
                  <select
                    id="pct-source"
                    value={percentSource}
                    onChange={(e) => {
                      setPercentSource(e.target.value as EmissionSourceId);
                      setPercentPrice('');
                    }}
                    className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 text-base font-bold text-[#17261C] focus:border-[#166534] focus:bg-white"
                  >
                    {(activeBaselineSources.length > 0
                      ? activeBaselineSources
                      : SUPPORTED_SOURCES
                    ).map((s) => (
                      <option key={s} value={s}>
                        {t.sources[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pct-value"
                    className="block text-sm font-bold text-[#25362B]"
                  >
                    {t.percentValueLabel}
                  </label>
                  <input
                    id="pct-value"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="100"
                    step="any"
                    value={percentValue}
                    onChange={(e) => setPercentValue(e.target.value)}
                    className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                  />
                </div>

                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3.5 space-y-1.5">
                  <label
                    htmlFor="pct-price"
                    className="block text-sm font-bold text-[#25362B]"
                  >
                    {formatTemplate(t.pricePerUnitLabelTemplate, {
                      source: t.sources[percentSource],
                      unit: t.priceUnits[
                        EMISSION_FACTORS[percentSource].inputUnit
                      ],
                    })}
                  </label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#485B4E]"
                    >
                      ₹
                    </span>
                    <input
                      id="pct-price"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      placeholder={t.optionalPlaceholder}
                      value={percentPrice}
                      onChange={(e) => setPercentPrice(e.target.value)}
                      className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-white pl-8 pr-4 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534]"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isEvaluating}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#166534] px-5 py-3 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D] disabled:opacity-60"
            >
              <span>
                {isEvaluating ? t.previewingButton : t.previewScenarioButton}
              </span>
            </button>
          </form>

          {/* Evaluated Scenario Preview */}
          {previewScenario && (
            <div className="animate-gentle-fade rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <SourceIconBadge source={previewScenario.targetSource} />
                  <div>
                    <p className="text-xs font-bold text-[#485B4E]">
                      {previewScenario.emissionsAvoidedKg >= 0
                        ? t.emissionsAvoidedLabel
                        : t.emissionsIncreaseLabel}
                      {previewScenario.hasNeedsReviewFactor && (
                        <span
                          className="ml-0.5 text-[#D97706]"
                          aria-hidden="true"
                        >
                          *
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-2xl font-bold text-[#14532D] tabular-nums">
                      {formatNumber(
                        Math.abs(previewScenario.emissionsAvoidedKg),
                        lang,
                        2,
                      )}
                      *{' '}
                      <span className="text-sm font-bold">
                        {t.kgCo2eUnit}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums">
                  <p className="text-lg font-bold text-[#17261C]">
                    {previewScenario.emissionsAvoidedKg >= 0 ? '-' : '+'}
                    {formatNumber(
                      Math.abs(previewScenario.percentOfCurrentTotal),
                      lang,
                      1,
                    )}
                    %
                  </p>
                  <p className="text-xs font-semibold text-[#526558]">
                    {t.percentOfCurrentTotalLabel}
                  </p>
                </div>
              </div>

              {previewScenario.monthlyCostSavingsInr !== undefined ? (
                <div className="rounded-xl bg-white px-3.5 py-2.5">
                  <p className="text-sm font-extrabold text-[#14532D] tabular-nums">
                    {formatTemplate(
                      previewScenario.monthlyCostSavingsInr >= 0
                        ? t.moneySavedPerMonthTemplate
                        : t.extraCostPerMonthTemplate,
                      {
                        amount: formatNumber(
                          Math.abs(previewScenario.monthlyCostSavingsInr),
                          lang,
                          2,
                        ),
                      },
                    )}
                    *
                  </p>
                </div>
              ) : (
                <p className="rounded-xl bg-white/80 px-3.5 py-2.5 text-xs font-semibold text-[#526558]">
                  {t.addPriceForSavingsHint}
                </p>
              )}

              {(() => {
                const previewExplain = getDisplayExplanation(
                  'preview',
                  previewScenario,
                );
                if (!previewExplain) return null;
                return (
                  <div className="rounded-xl bg-white px-3.5 py-3 text-sm text-[#1F3526] space-y-1">
                    <p className="leading-relaxed font-medium">
                      {previewExplain.text}
                    </p>
                    {previewExplain.usedFallback && (
                      <p className="text-[11px] font-semibold text-[#526558]">
                        {t.explainFallbackNote}
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={isUpdatingPlan}
                  onClick={() => void handleAddPreviewToPlan()}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#14532D] disabled:opacity-60"
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.addToPlanButton}</span>
                </button>

                <button
                  type="button"
                  disabled={explanations.preview?.loading}
                  onClick={() =>
                    void fetchScenarioExplanation(
                      'preview',
                      previewScenario,
                      lang,
                    )
                  }
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#D4CFC1] bg-white px-3.5 py-2.5 text-sm font-bold text-[#17261C] hover:border-[#166534]"
                >
                  {explanations.preview?.loading ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageSquareText
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {explanations.preview?.loading
                      ? t.explainingButton
                      : t.explainSimplyButton}
                  </span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Combined "My plan" Summary */}
        <section
          aria-labelledby="my-plan-heading"
          className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5 lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2
                id="my-plan-heading"
                className="text-xl font-extrabold text-[#17261C]"
              >
                {t.myPlanHeading}
              </h2>
              <CarbonTooltip t={t} />
            </div>
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(22,101,52,0.18)] transition-colors duration-150 hover:bg-[#14532D] whitespace-nowrap shrink-0"
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.buyerReportButton}</span>
            </button>
          </div>

          {scenarios.length === 0 || !planResult ? (
            <p className="rounded-2xl bg-[#FAF7F0] p-5 text-sm leading-relaxed font-medium text-[#485B4E]">
              {t.myPlanEmptyBody}
            </p>
          ) : (
            <div className="space-y-5">
              {/* Before / After / Change Totals */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
                  <p className="text-xs font-bold text-[#526558]">
                    {t.beforeTotalLabel}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#17261C] tabular-nums">
                    {formatNumber(planResult.beforeTonnesCo2e, lang, 2)}*
                  </p>
                  <p className="text-[11px] font-semibold text-[#5A6D60]">
                    {t.tonnesCo2eUnit}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F2F9F0] p-3.5 border border-[#CFE4C9]">
                  <p className="text-xs font-bold text-[#14532D]">
                    {t.afterTotalLabel}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#14532D] tabular-nums">
                    {formatNumber(planResult.afterTonnesCo2e, lang, 2)}*
                  </p>
                  <p className="text-[11px] font-semibold text-[#2E5738]">
                    {t.tonnesCo2eUnit}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF7F0] p-3.5">
                  <p className="text-xs font-bold text-[#526558]">
                    {t.netChangeLabel}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#14532D] tabular-nums">
                    {planResult.percentChange > 0 ? '+' : ''}
                    {formatNumber(planResult.percentChange, lang, 1)}%*
                  </p>
                  <p className="font-mono text-[11px] font-semibold text-[#5A6D60] tabular-nums">
                    {formatNumber(planResult.netAvoidedKgCo2e, lang, 0)}{' '}
                    {t.kgCo2eUnit}
                  </p>
                </div>
              </div>

              {/* Overlap notes when multiple scenarios target the same source */}
              {planResult.overlapNotes.length > 0 && (
                <div className="space-y-2">
                  {planResult.overlapNotes.map((note) => (
                    <div
                      key={note.source}
                      className="rounded-xl border border-[#EED9A5] bg-[#FFF9EB] px-4 py-3 text-xs text-[#7A4B0C]"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5">
                          <p className="font-extrabold text-[#854D0E]">
                            {formatTemplate(t.overlapHeadingTemplate, {
                              source: t.sources[note.source],
                            })}
                          </p>
                          <p className="leading-relaxed">
                            {note.wasCappedAt100Percent
                              ? t.overlapCappedText
                              : t.overlapUncappedText}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Added scenarios list */}
              <ul className="divide-y divide-[#F0ECE2]">
                {planResult.scenarios.map((sc) => {
                  const exp = explanations[sc.id];
                  const scExplain = getDisplayExplanation(sc.id, sc);
                  const title = describeScenarioTitle(sc);
                  const rawInput = scenarios.find((s) => s.id === sc.id);
                  const inlineDraft = planPriceDrafts[sc.id];
                  const showInlinePriceEditor =
                    rawInput !== undefined &&
                    (sc.monthlyCostSavingsInr === undefined ||
                      inlineDraft !== undefined);
                  return (
                    <li
                      key={sc.id}
                      className="py-4 first:pt-1 last:pb-0 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <SourceIconBadge source={sc.targetSource} size="sm" />
                          <div className="space-y-1 min-w-0 flex-1">
                            <p className="text-sm font-extrabold text-[#17261C]">
                              {title}
                              {sc.hasNeedsReviewFactor && (
                                <span
                                  className="ml-0.5 text-[#D97706]"
                                  aria-hidden="true"
                                >
                                  *
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-xs font-semibold text-[#14532D] tabular-nums">
                              {sc.emissionsAvoidedKg >= 0 ? '-' : '+'}
                              {formatNumber(
                                Math.abs(sc.emissionsAvoidedKg),
                                lang,
                                2,
                              )}
                              * {t.kgCo2eUnit} (
                              {formatNumber(
                                Math.abs(sc.percentOfCurrentTotal),
                                lang,
                                1,
                              )}
                              %)
                            </p>
                            {sc.monthlyCostSavingsInr !== undefined ? (
                              <p className="text-xs font-bold text-[#14532D] tabular-nums">
                                {formatTemplate(
                                  sc.monthlyCostSavingsInr >= 0
                                    ? t.moneySavedPerMonthTemplate
                                    : t.extraCostPerMonthTemplate,
                                  {
                                    amount: formatNumber(
                                      Math.abs(sc.monthlyCostSavingsInr),
                                      lang,
                                      2,
                                    ),
                                  },
                                )}
                                *
                              </p>
                            ) : (
                              <p className="text-xs font-medium text-[#5A6D60]">
                                {t.addPriceForSavingsHint}
                              </p>
                            )}
                            {showInlinePriceEditor && rawInput && (
                              <div className="pt-1 space-y-1.5 max-w-xs">
                                {rawInput.type === 'fuelSwitch' ? (
                                  <div className="grid grid-cols-2 gap-2">
                                    <label className="space-y-0.5 text-[11px] font-bold text-[#485B4E]">
                                      <span className="block truncate">
                                        {t.sources[rawInput.oldSource]} (₹/
                                        {
                                          t.priceUnits[
                                            EMISSION_FACTORS[rawInput.oldSource]
                                              .inputUnit
                                          ]
                                        }
                                        )
                                      </span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        placeholder={t.optionalPlaceholder}
                                        value={
                                          inlineDraft?.primary ??
                                          (rawInput.oldPricePerUnit !==
                                          undefined
                                            ? String(rawInput.oldPricePerUnit)
                                            : '')
                                        }
                                        onChange={(e) =>
                                          handlePlanInlinePriceChange(
                                            rawInput,
                                            'primary',
                                            e.target.value,
                                          )
                                        }
                                        className="min-h-[40px] w-full rounded-lg border border-[#D4CFC1] bg-[#FCFBF8] px-2.5 font-mono text-xs font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                                      />
                                    </label>
                                    <label className="space-y-0.5 text-[11px] font-bold text-[#485B4E]">
                                      <span className="block truncate">
                                        {t.sources[rawInput.newSource]} (₹/
                                        {
                                          t.priceUnits[
                                            EMISSION_FACTORS[rawInput.newSource]
                                              .inputUnit
                                          ]
                                        }
                                        )
                                      </span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        placeholder={t.optionalPlaceholder}
                                        value={
                                          inlineDraft?.secondary ??
                                          (rawInput.newPricePerUnit !==
                                          undefined
                                            ? String(rawInput.newPricePerUnit)
                                            : '')
                                        }
                                        onChange={(e) =>
                                          handlePlanInlinePriceChange(
                                            rawInput,
                                            'secondary',
                                            e.target.value,
                                          )
                                        }
                                        className="min-h-[40px] w-full rounded-lg border border-[#D4CFC1] bg-[#FCFBF8] px-2.5 font-mono text-xs font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                                      />
                                    </label>
                                  </div>
                                ) : (
                                  <label className="block space-y-0.5 text-[11px] font-bold text-[#485B4E]">
                                    <span>
                                      {formatTemplate(
                                        t.pricePerUnitLabelTemplate,
                                        {
                                          source: t.sources[sc.targetSource],
                                          unit: t.priceUnits[
                                            EMISSION_FACTORS[sc.targetSource]
                                              .inputUnit
                                          ],
                                        },
                                      )}
                                    </span>
                                    <div className="relative">
                                      <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-[#485B4E]"
                                      >
                                        ₹
                                      </span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        placeholder={t.optionalPlaceholder}
                                        value={
                                          inlineDraft?.primary ??
                                          (rawInput.type === 'solar'
                                            ? rawInput.electricityPricePerKwh !==
                                              undefined
                                              ? String(
                                                  rawInput.electricityPricePerKwh,
                                                )
                                              : ''
                                            : rawInput.pricePerUnit !==
                                                undefined
                                              ? String(rawInput.pricePerUnit)
                                              : '')
                                        }
                                        onChange={(e) =>
                                          handlePlanInlinePriceChange(
                                            rawInput,
                                            'primary',
                                            e.target.value,
                                          )
                                        }
                                        className="min-h-[40px] w-full rounded-lg border border-[#D4CFC1] bg-[#FCFBF8] pl-6 pr-2.5 font-mono text-xs font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
                                      />
                                    </div>
                                  </label>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={exp?.loading}
                            onClick={() =>
                              void fetchScenarioExplanation(sc.id, sc, lang)
                            }
                            aria-label={formatTemplate(t.explainAriaTemplate, {
                              title,
                            })}
                            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-[#17261C] hover:border-[#166534]"
                          >
                            {exp?.loading ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <MessageSquareText
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRemoveScenario(sc.id)}
                            aria-label={formatTemplate(
                              t.removeScenarioAriaTemplate,
                              { title },
                            )}
                            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#56695C] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {scExplain && (
                        <div className="rounded-xl border border-[#D8E7D6] bg-[#F5FBF4] px-3.5 py-2.5 text-xs text-[#1F3526] space-y-1">
                          <p className="leading-relaxed font-medium">
                            {scExplain.text}
                          </p>
                          {scExplain.usedFallback && (
                            <p className="text-[11px] font-semibold text-[#526558]">
                              {t.explainFallbackNote}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Bottom total of kg CO₂e avoided and ₹ saved */}
              <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-4 space-y-2">
                <p className="text-xs font-extrabold text-[#14532D]">
                  {t.myPlanTotalHeading}
                </p>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-bold text-[#25362B]">
                    {t.myPlanTotalEmissionsLabel}
                  </span>
                  <span className="font-mono font-extrabold text-[#14532D] tabular-nums">
                    {formatNumber(planResult.netAvoidedKgCo2e, lang, 2)}*{' '}
                    {t.kgCo2eUnit}
                  </span>
                </div>
                {planResult.totalMonthlyCostSavingsInr !== undefined ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-bold text-[#25362B]">
                      {planResult.totalMonthlyCostSavingsInr >= 0
                        ? t.myPlanTotalSavingsLabel
                        : t.myPlanTotalExtraCostLabel}
                    </span>
                    <span className="font-mono font-extrabold text-[#14532D] tabular-nums">
                      {formatTemplate(t.inrPerMonthTemplate, {
                        amount: formatNumber(
                          Math.abs(planResult.totalMonthlyCostSavingsInr),
                          lang,
                          2,
                        ),
                      })}
                      *
                    </span>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-[#526558]">
                    {t.addPriceForSavingsHint}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Everything in one place: Plan totals, trees pledged, quote requests, Green Points & CSV */}
      {renderEverythingInOnePlace()}

      {/* 30 / 60 / 90 Day Action Plan Checklist (In Memory Only) */}
      <section
        aria-labelledby="checklist-heading"
        className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <ListChecks className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2
              id="checklist-heading"
              className="text-xl font-extrabold text-[#17261C]"
            >
              {t.checklistHeading}
            </h2>
            <p className="text-sm text-[#485B4E]">{t.checklistSubtitle}</p>
          </div>
        </div>

        {totalChecklistCount === 0 ? (
          <p className="rounded-2xl bg-[#FAF7F0] p-5 text-sm font-medium text-[#485B4E]">
            {t.checklistEmptyBody}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {checklistBuckets.map((bucket) => (
              <div
                key={bucket.key}
                className="rounded-2xl border border-[#ECE6D8] bg-[#FCFBF8] p-4 space-y-3"
              >
                <div className="space-y-1">
                  <span
                    className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold ${bucket.accentClass}`}
                  >
                    {bucket.title}
                  </span>
                  <p className="text-xs font-medium text-[#526558]">
                    {bucket.sub}
                  </p>
                </div>

                {bucket.items.length === 0 ? (
                  <p className="text-xs text-[#708175]">
                    {t.checklistBucketEmpty}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {bucket.items.map((item) => {
                      const done = completedChecklistIds.includes(item.id);
                      const label = describeChecklistItem(item);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={done}
                            onClick={() => onToggleChecklistDone(item.id)}
                            className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                              done
                                ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                                : 'border-[#E5DEC9] bg-white hover:border-[#166534]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                done
                                  ? 'border-[#166534] bg-[#166534] text-white'
                                  : 'border-[#B8B09D] bg-white'
                              }`}
                            >
                              {done && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <span className="min-w-0 space-y-1">
                              <span
                                className={`block text-sm font-bold leading-snug ${
                                  done
                                    ? 'line-through text-[#5A6D60]'
                                    : 'text-[#17261C]'
                                }`}
                              >
                                {label}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Single always-visible readable footnote (>=14px, normal contrast) */}
      <PageFootnote showEstimate t={t} />
    </div>
  );
}
