import { useEffect, useMemo, useRef, useState } from 'react';
import { getRecommendedMeasures } from './advisor/advisor.ts';
import type { RecommendedMeasure } from './advisor/types.ts';
import type { FormEntryRow } from './components/HomeScreen.tsx';
import {
  MissionScreen,
  type MissionExternalRun,
} from './components/MissionScreen.tsx';
import { MoreFullScreen } from './components/MoreFullScreens.tsx';
import { MoreMenuSheet, type MoreViewId } from './components/MoreMenuSheet.tsx';
import type { PlannerDraftPreset } from './components/PlannerScreen.tsx';
import { calculateEmissions } from './engine/calculator.ts';
import { EMISSION_FACTORS } from './engine/factors.ts';
import type {
  CalculationResult,
  EmissionEntryInput,
  SampleFactory,
  ValidationFieldError,
} from './engine/types.ts';
import {
  TRANSLATIONS,
  type BilingualMessage,
  type Language,
  type ServerErrorKey,
  type TranslationBundle,
} from './i18n/translations.ts';
import { SAMPLE_VENDORS } from './marketplace/data.ts';
import {
  calculateGreenPoints,
  loadMarketplaceState,
  saveMarketplaceState,
} from './marketplace/engine.ts';
import type {
  MarketplaceStoredState,
  MarketplaceVendor,
  QuoteRequest,
  TreePledge,
} from './marketplace/types.ts';
import {
  buildActionChecklist,
  evaluateCombinedPlan,
} from './planner/calculator.ts';
import type {
  ActionChecklist,
  CombinedPlanResult,
  PlannerScenarioInput,
} from './planner/types.ts';
import { safeParseJsonResponse } from './utils/http.ts';

type MonthKey = keyof TranslationBundle['months'];

function getDefaultMonthKey(): MonthKey {
  const m = String(new Date().getMonth() + 1).padStart(2, '0');
  return m as MonthKey;
}

let nextRowCounter = 1;
function makeRowId(): string {
  nextRowCounter += 1;
  return `row-${nextRowCounter}`;
}

function createBlankRow(
  source: FormEntryRow['source'] = 'grid_electricity',
): FormEntryRow {
  return {
    id: makeRowId(),
    source,
    quantityText: '',
    unit: EMISSION_FACTORS[source].inputUnit,
    basis: 'measured',
    label: '',
  };
}

function entriesToRows(entries: readonly EmissionEntryInput[]): FormEntryRow[] {
  return entries.map((entry) => ({
    id: makeRowId(),
    source: entry.source,
    quantityText: String(entry.quantity),
    unit: entry.unit,
    basis: entry.basis,
    label: entry.label ?? '',
  }));
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [activeMoreView, setActiveMoreView] = useState<MoreViewId | null>(null);
  const [externalRunRequest, setExternalRunRequest] =
    useState<MissionExternalRun | null>(null);
  const externalRunCounterRef = useRef(0);

  const [, setRows] = useState<FormEntryRow[]>(() => [
    createBlankRow('grid_electricity'),
  ]);
  const [activeSampleId, setActiveSampleId] = useState<
    SampleFactory['id'] | null
  >(null);
  const [isDemoData, setIsDemoData] = useState(false);
  const [customActionTitles, setCustomActionTitles] = useState<
    Record<string, string>
  >({});
  const [, setServerError] = useState<{
    localized?: BilingualMessage;
    key?: ServerErrorKey;
  } | null>(null);
  const [, setFieldErrors] = useState<ValidationFieldError[]>([]);
  const [result, setResult] = useState<CalculationResult | null>(null);

  // Advisor, What-If Planner, and 30/60/90 checklist state
  const [baselineEntries, setBaselineEntries] = useState<EmissionEntryInput[]>(
    [],
  );
  const [, setRecommendations] = useState<RecommendedMeasure[]>(
    [],
  );
  const [plannerScenarios, setPlannerScenarios] = useState<
    PlannerScenarioInput[]
  >([]);
  const [planResult, setPlanResult] = useState<CombinedPlanResult | null>(null);
  const [checklist, setChecklist] = useState<ActionChecklist | null>(null);
  const [extraMeasureIds, setExtraMeasureIds] = useState<string[]>([]);
  const [completedChecklistIds, setCompletedChecklistIds] = useState<string[]>(
    [],
  );
  const [presetDraft, setPresetDraft] = useState<PlannerDraftPreset | null>(
    null,
  );

  // Buyer Report state (in-memory)
  const [factoryName, setFactoryName] = useState('');
  const [reportMonth, setReportMonth] = useState<MonthKey>(getDefaultMonthKey);
  const [reportYear, setReportYear] = useState(() =>
    String(new Date().getFullYear()),
  );

  // Marketplace state (local memory / localStorage with try/catch)
  const [marketplaceState, setMarketplaceState] =
    useState<MarketplaceStoredState>(() => loadMarketplaceState());

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.appTitle;
  }, [lang, t.appTitle]);

  useEffect(() => {
    saveMarketplaceState(marketplaceState);
  }, [marketplaceState]);

  const allVendors = useMemo<MarketplaceVendor[]>(
    () => [...marketplaceState.customVendors, ...SAMPLE_VENDORS],
    [marketplaceState.customVendors],
  );

  const customScenarioTitleMap = useMemo(
    () => new Map<string, string>(Object.entries(customActionTitles)),
    [customActionTitles],
  );

  const greenPoints = useMemo(
    () =>
      calculateGreenPoints({
        planScenarios: planResult?.scenarios ?? [],
        billUploadCount: marketplaceState.billUploadCount,
        billUploadDates: marketplaceState.billUploadDates,
        treePledges: marketplaceState.treePledges,
        quoteRequests: marketplaceState.quoteRequests,
      }),
    [
      planResult,
      marketplaceState.billUploadCount,
      marketplaceState.billUploadDates,
      marketplaceState.treePledges,
      marketplaceState.quoteRequests,
    ],
  );

  function computeLocalPlan(
    entries: EmissionEntryInput[],
    nextScenarios: PlannerScenarioInput[],
    nextExtraMeasureIds: string[],
  ): void {
    const baseline = calculateEmissions(entries);
    const plan = evaluateCombinedPlan(baseline, nextScenarios);
    const nextChecklist = buildActionChecklist(
      plan.scenarios,
      nextExtraMeasureIds,
    );
    setPlanResult(plan);
    setChecklist(nextChecklist);
  }

  async function syncPlanWithServer(
    entries: EmissionEntryInput[],
    nextScenarios: PlannerScenarioInput[],
    nextExtraMeasureIds: string[],
  ): Promise<void> {
    if (entries.length === 0) {
      setPlanResult(null);
      setChecklist(null);
      return;
    }

    try {
      const response = await fetch('/api/planner/plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          entries,
          scenarios: nextScenarios,
          extraMeasureIds: nextExtraMeasureIds,
        }),
      });
      if (!response.ok) {
        computeLocalPlan(entries, nextScenarios, nextExtraMeasureIds);
        return;
      }
      const parsed = await safeParseJsonResponse<{
        plan: CombinedPlanResult;
        checklist: ActionChecklist;
      }>(response);
      if (!parsed.ok) {
        computeLocalPlan(entries, nextScenarios, nextExtraMeasureIds);
        return;
      }
      setPlanResult(parsed.data.plan);
      setChecklist(parsed.data.checklist);
    } catch {
      computeLocalPlan(entries, nextScenarios, nextExtraMeasureIds);
    }
  }

  const handleMissionCalculated = ({
    entries,
    calculation,
    sampleId,
    isDemoData: nextIsDemoData,
  }: {
    entries: EmissionEntryInput[];
    calculation: CalculationResult;
    sampleId: SampleFactory['id'] | null;
    isDemoData: boolean;
  }) => {
    setActiveSampleId(sampleId);
    setIsDemoData(nextIsDemoData);
    setRows(entriesToRows(entries));
    setResult(calculation);
    setBaselineEntries(entries);
    setRecommendations(getRecommendedMeasures(calculation));
    setExtraMeasureIds([]);
    setCompletedChecklistIds([]);
    setPresetDraft(null);
    setServerError(null);
    setFieldErrors([]);
  };

  const handleMissionPlanUpdated = ({
    scenarios,
    plan,
    actionTitles,
  }: {
    scenarios: PlannerScenarioInput[];
    plan: CombinedPlanResult;
    actionTitles: Record<string, string>;
  }) => {
    setPlannerScenarios(scenarios);
    setPlanResult(plan);
    setCustomActionTitles(actionTitles);
    setChecklist(buildActionChecklist(plan.scenarios, extraMeasureIds));
  };

  // Planner handlers (for full-screen My plan view)
  const handleAddScenario = async (scenario: PlannerScenarioInput) => {
    const nextScenarios = [...plannerScenarios, scenario];
    setPlannerScenarios(nextScenarios);
    computeLocalPlan(baselineEntries, nextScenarios, extraMeasureIds);
    await syncPlanWithServer(baselineEntries, nextScenarios, extraMeasureIds);
  };

  const handleUpdateScenario = async (updated: PlannerScenarioInput) => {
    const nextScenarios = plannerScenarios.map((s) =>
      s.id === updated.id ? updated : s,
    );
    setPlannerScenarios(nextScenarios);
    computeLocalPlan(baselineEntries, nextScenarios, extraMeasureIds);
    await syncPlanWithServer(baselineEntries, nextScenarios, extraMeasureIds);
  };

  const handleRemoveScenario = async (scenarioId: string) => {
    const nextScenarios = plannerScenarios.filter((s) => s.id !== scenarioId);
    setPlannerScenarios(nextScenarios);
    computeLocalPlan(baselineEntries, nextScenarios, extraMeasureIds);
    await syncPlanWithServer(baselineEntries, nextScenarios, extraMeasureIds);
  };

  const handleToggleChecklistDone = (itemId: string) => {
    setCompletedChecklistIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId],
    );
  };

  // Marketplace local-only handlers
  const handleAddQuoteRequest = (req: QuoteRequest) => {
    setMarketplaceState((prev) => ({
      ...prev,
      quoteRequests: [req, ...prev.quoteRequests],
    }));
  };

  const handleAddCustomVendor = (vendor: MarketplaceVendor) => {
    setMarketplaceState((prev) => ({
      ...prev,
      customVendors: [vendor, ...prev.customVendors],
    }));
  };

  const handleAddTreePledge = (pledge: TreePledge) => {
    setMarketplaceState((prev) => ({
      ...prev,
      treePledges: [pledge, ...prev.treePledges],
    }));
  };

  const handleRemoveTreePledge = (pledgeId: string) => {
    setMarketplaceState((prev) => ({
      ...prev,
      treePledges: prev.treePledges.filter((item) => item.id !== pledgeId),
    }));
  };

  const handleBillUploaded = () => {
    const nowIso = new Date().toISOString();
    setMarketplaceState((prev) => ({
      ...prev,
      billUploadCount: prev.billUploadCount + 1,
      billUploadDates: [...(prev.billUploadDates ?? []), nowIso],
    }));
  };

  const handleOpenMoreView = (view: MoreViewId) => {
    setMoreSheetOpen(false);
    setActiveMoreView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToMission = () => {
    setActiveMoreView(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const triggerExternalMissionRun = (
    payload:
      | Omit<Extract<MissionExternalRun, { kind: 'sample_bill' }>, 'id'>
      | Omit<Extract<MissionExternalRun, { kind: 'demo_factory' }>, 'id'>
      | Omit<Extract<MissionExternalRun, { kind: 'data_file' }>, 'id'>,
  ) => {
    externalRunCounterRef.current += 1;
    setActiveMoreView(null);
    setExternalRunRequest({
      ...payload,
      id: externalRunCounterRef.current,
    } as MissionExternalRun);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAF7F0] text-[#17261C] print:bg-white">
      {/* Minimal Single-Row Top Bar: Title "GreenAwaaz" + More + EN/हिन्दी toggle */}
      <header className="safe-top sticky top-0 z-30 border-b border-[#E6DFCE] bg-[#FAF7F0]/95 backdrop-blur-md print:hidden">
        <div className="safe-x mx-auto flex h-16 max-w-4xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              setActiveMoreView(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[48px] text-xl font-extrabold tracking-tight text-[#14532D] whitespace-nowrap shrink-0"
          >
            {t.appName}
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMoreSheetOpen(true)}
              className="min-h-[48px] rounded-xl border border-[#D4CFC1] bg-white px-4 text-base font-bold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F2F9F3] whitespace-nowrap shrink-0"
            >
              {t.mission.moreButton}
            </button>

            <div
              role="group"
              aria-label={t.langToggleLabel}
              className="flex items-center rounded-xl bg-[#EAE3D2] p-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
                className={`min-h-[40px] min-w-[48px] rounded-lg px-3 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#374B3E] hover:text-[#17261C]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={lang === 'hi'}
                onClick={() => setLang('hi')}
                className={`min-h-[40px] min-w-[54px] rounded-lg px-3 text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'hi'
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-[#374B3E] hover:text-[#17261C]'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content: Mission Screen (always mounted to preserve Step 1-3 state) + Optional Full-Screen More View */}
      <main className="safe-x safe-bottom mx-auto w-full max-w-4xl flex-1 py-5 sm:py-7 print:max-w-none print:p-0">
        <div className={activeMoreView ? 'hidden' : ''}>
          <MissionScreen
            lang={lang}
            t={t}
            vendors={allVendors}
            factoryName={factoryName}
            reportMonth={reportMonth}
            reportYear={reportYear}
            quoteRequests={marketplaceState.quoteRequests}
            treePledges={marketplaceState.treePledges}
            greenPoints={greenPoints}
            externalRunRequest={externalRunRequest}
            onConsumeExternalRun={() => setExternalRunRequest(null)}
            onFactoryNameChange={setFactoryName}
            onReportMonthChange={setReportMonth}
            onReportYearChange={setReportYear}
            onMissionCalculated={handleMissionCalculated}
            onMissionPlanUpdated={handleMissionPlanUpdated}
            onBillUploaded={handleBillUploaded}
            onAddQuoteRequest={handleAddQuoteRequest}
            onAddCustomVendor={handleAddCustomVendor}
            onAddTreePledge={handleAddTreePledge}
            onRemoveTreePledge={handleRemoveTreePledge}
            onOpenMarketplaceFull={() => handleOpenMoreView('marketplace')}
            onOpenDetailedReport={() => handleOpenMoreView('detailed_report')}
            onOpenCertificate={() => handleOpenMoreView('certificate')}
          />
        </div>

        {activeMoreView && (
          <MoreFullScreen
            view={activeMoreView}
            lang={lang}
            t={t}
            result={result}
            activeSampleId={activeSampleId}
            isDemoData={isDemoData}
            customScenarioTitleMap={customScenarioTitleMap}
            baselineEntries={baselineEntries}
            plannerScenarios={plannerScenarios}
            planResult={planResult}
            checklist={checklist}
            completedChecklistIds={completedChecklistIds}
            presetDraft={presetDraft}
            factoryName={factoryName}
            reportMonth={reportMonth}
            reportYear={reportYear}
            vendors={allVendors}
            quoteRequests={marketplaceState.quoteRequests}
            treePledges={marketplaceState.treePledges}
            greenPoints={greenPoints}
            onBackToMission={handleBackToMission}
            onSelectView={handleOpenMoreView}
            onChangeLanguage={setLang}
            onAddScenario={handleAddScenario}
            onUpdateScenario={handleUpdateScenario}
            onRemoveScenario={handleRemoveScenario}
            onToggleChecklistDone={handleToggleChecklistDone}
            onFactoryNameChange={setFactoryName}
            onReportMonthChange={setReportMonth}
            onReportYearChange={setReportYear}
            onAddQuoteRequest={handleAddQuoteRequest}
            onAddCustomVendor={handleAddCustomVendor}
            onAddTreePledge={handleAddTreePledge}
            onRemoveTreePledge={handleRemoveTreePledge}
            onRunSampleBill={(bill) =>
              triggerExternalMissionRun({ kind: 'sample_bill', bill })
            }
            onRunDemoFactory={(demo) =>
              triggerExternalMissionRun({ kind: 'demo_factory', demo })
            }
            onRunUploadedDataFile={({ entries, detectedMonth }) =>
              triggerExternalMissionRun({
                kind: 'data_file',
                entries,
                detectedMonth,
              })
            }
          />
        )}
      </main>

      {/* "More" Bottom Sheet (mounted ONLY while open) */}
      <MoreMenuSheet
        isOpen={moreSheetOpen}
        t={t}
        onSelectView={handleOpenMoreView}
        onClose={() => setMoreSheetOpen(false)}
      />
    </div>
  );
}
