import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { RecommendedMeasure } from '../advisor/types.ts';
import type {
  CalculationResult,
  EmissionEntryInput,
  SampleFactory,
  ValidationFieldError,
} from '../engine/types.ts';
import type { Language, TranslationBundle } from '../i18n/translations.ts';
import type {
  GreenPointsSummary,
  MarketplaceVendor,
  QuoteRequest,
  TreePledge,
} from '../marketplace/types.ts';
import type {
  ActionChecklist,
  CombinedPlanResult,
  PlannerScenarioInput,
} from '../planner/types.ts';
import { BuyerReportScreen } from './BuyerReportScreen.tsx';
import { HomeScreen, type FormEntryRow } from './HomeScreen.tsx';
import { MarketplaceScreen } from './MarketplaceScreen.tsx';
import { PlannerScreen, type PlannerDraftPreset } from './PlannerScreen.tsx';
import { ResultsScreen } from './ResultsScreen.tsx';

export type DetailsTab =
  | 'results'
  | 'planner'
  | 'marketplace'
  | 'report'
  | 'manual';

type MonthKey = keyof TranslationBundle['months'];

interface DetailsDrawerProps {
  isOpen: boolean;
  activeTab: DetailsTab;
  onSelectTab: (tab: DetailsTab) => void;
  onClose: () => void;
  lang: Language;
  t: TranslationBundle;
  // Shared app data
  samples: readonly SampleFactory[];
  rows: FormEntryRow[];
  activeSampleId: SampleFactory['id'] | null;
  loadingSampleId: SampleFactory['id'] | null;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors: ValidationFieldError[];
  result: CalculationResult | null;
  baselineEntries: EmissionEntryInput[];
  recommendations: RecommendedMeasure[];
  plannerScenarios: PlannerScenarioInput[];
  planResult: CombinedPlanResult | null;
  checklist: ActionChecklist | null;
  extraMeasureIds: string[];
  completedChecklistIds: string[];
  presetDraft: PlannerDraftPreset | null;
  factoryName: string;
  reportMonth: MonthKey;
  reportYear: string;
  vendors: readonly MarketplaceVendor[];
  quoteRequests: readonly QuoteRequest[];
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  // Handlers
  onStartTalking: () => void;
  onLoadSample: (sample: SampleFactory) => void;
  onUpdateRow: (id: string, patch: Partial<FormEntryRow>) => void;
  onAddRow: () => void;
  onRemoveRow: (id: string) => void;
  onResetForm: () => void;
  onSubmitManual: () => void;
  onTryInPlanner: (rec: RecommendedMeasure) => void;
  onToggleChecklistMeasure: (measureId: string) => void;
  onAddScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onUpdateScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onRemoveScenario: (scenarioId: string) => Promise<void>;
  onRemoveTreePledge: (pledgeId: string) => void;
  onToggleChecklistDone: (itemId: string) => void;
  onFactoryNameChange: (name: string) => void;
  onReportMonthChange: (month: MonthKey) => void;
  onReportYearChange: (year: string) => void;
  onAddQuoteRequest: (req: QuoteRequest) => void;
  onAddCustomVendor: (vendor: MarketplaceVendor) => void;
  onAddTreePledge: (pledge: TreePledge) => void;
}

export function DetailsDrawer({
  isOpen,
  activeTab,
  onSelectTab,
  onClose,
  lang,
  t,
  samples,
  rows,
  activeSampleId,
  loadingSampleId,
  isSubmitting,
  serverError,
  fieldErrors,
  result,
  baselineEntries,
  recommendations,
  plannerScenarios,
  planResult,
  checklist,
  extraMeasureIds,
  completedChecklistIds,
  presetDraft,
  factoryName,
  reportMonth,
  reportYear,
  vendors,
  quoteRequests,
  treePledges,
  greenPoints,
  onStartTalking,
  onLoadSample,
  onUpdateRow,
  onAddRow,
  onRemoveRow,
  onResetForm,
  onSubmitManual,
  onTryInPlanner,
  onToggleChecklistMeasure,
  onAddScenario,
  onUpdateScenario,
  onRemoveScenario,
  onRemoveTreePledge,
  onToggleChecklistDone,
  onFactoryNameChange,
  onReportMonthChange,
  onReportYearChange,
  onAddQuoteRequest,
  onAddCustomVendor,
  onAddTreePledge,
}: DetailsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const tabs: ReadonlyArray<{ id: DetailsTab; label: string }> = [
    { id: 'results', label: t.mission.detailsTabResults },
    { id: 'planner', label: t.mission.detailsTabPlanner },
    { id: 'marketplace', label: t.mission.detailsTabMarketplace },
    { id: 'report', label: t.mission.detailsTabReport },
    { id: 'manual', label: t.mission.detailsTabManual },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#17261C]/50 backdrop-blur-[2px] sm:items-center sm:p-4 print:static print:block print:bg-white print:p-0"
    >
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl border border-[#E6DFCE] bg-[#FAF7F0] shadow-2xl sm:rounded-3xl print:max-h-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:shadow-none">
        {/* Mobile grab handle */}
        <div
          className="flex justify-center pt-2.5 pb-1 sm:hidden print:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-11 rounded-full bg-[#CFC7B5]" />
        </div>

        {/* Drawer Header + Segmented Tabs */}
        <div className="shrink-0 border-b border-[#E6DFCE] bg-[#FAF7F0] px-4 pt-2 pb-3 sm:px-6 sm:pt-4 print:hidden">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="details-drawer-title"
              className="text-lg sm:text-xl font-extrabold text-[#17261C]"
            >
              {t.mission.detailsDrawerTitle}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.mission.closeDetailsLabel}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#D4CFC1] bg-white text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label={t.mission.detailsDrawerTitle}
            className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto rounded-xl bg-[#EAE3D2] p-1"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => onSelectTab(tab.id)}
                  className={`min-h-[48px] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-[#485B4E] hover:text-[#17261C]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 py-5 pb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 print:overflow-visible print:p-0">
          {activeTab === 'results' && (
            <ResultsScreen
              lang={lang}
              t={t}
              result={result}
              activeSampleId={activeSampleId}
              recommendations={recommendations}
              extraMeasureIds={extraMeasureIds}
              onEditInputs={() => onSelectTab('manual')}
              onStartTalking={onStartTalking}
              onTryInPlanner={(rec) => {
                onTryInPlanner(rec);
                onSelectTab('planner');
              }}
              onToggleChecklistMeasure={onToggleChecklistMeasure}
              onOpenPlanner={() => onSelectTab('planner')}
              onOpenMarketplace={() => onSelectTab('marketplace')}
              onOpenReport={() => onSelectTab('report')}
            />
          )}

          {activeTab === 'planner' && (
            <PlannerScreen
              lang={lang}
              t={t}
              baselineEntries={baselineEntries}
              baselineResult={result}
              scenarios={plannerScenarios}
              planResult={planResult}
              checklist={checklist}
              completedChecklistIds={completedChecklistIds}
              presetDraft={presetDraft}
              treePledges={treePledges}
              quoteRequests={quoteRequests}
              greenPoints={greenPoints}
              onAddScenario={onAddScenario}
              onUpdateScenario={onUpdateScenario}
              onRemoveScenario={onRemoveScenario}
              onRemoveTreePledge={onRemoveTreePledge}
              onToggleChecklistDone={onToggleChecklistDone}
              onGoToHome={() => onSelectTab('manual')}
              onStartTalking={onStartTalking}
              onOpenReport={() => onSelectTab('report')}
              onOpenMarketplace={() => onSelectTab('marketplace')}
            />
          )}

          {activeTab === 'marketplace' && (
            <MarketplaceScreen
              lang={lang}
              t={t}
              vendors={vendors}
              planResult={planResult}
              factoryName={factoryName}
              quoteRequests={quoteRequests}
              treePledges={treePledges}
              greenPoints={greenPoints}
              onAddQuoteRequest={onAddQuoteRequest}
              onAddCustomVendor={onAddCustomVendor}
              onAddTreePledge={onAddTreePledge}
            />
          )}

          {activeTab === 'report' && (
            <BuyerReportScreen
              lang={lang}
              t={t}
              result={result}
              activeSampleId={activeSampleId}
              planResult={planResult}
              factoryName={factoryName}
              reportMonth={reportMonth}
              reportYear={reportYear}
              returnTo="results"
              onFactoryNameChange={onFactoryNameChange}
              onReportMonthChange={onReportMonthChange}
              onReportYearChange={onReportYearChange}
              onBack={() => onSelectTab('results')}
              onGoToHome={() => onSelectTab('manual')}
              onStartTalking={onStartTalking}
            />
          )}

          {activeTab === 'manual' && (
            <HomeScreen
              lang={lang}
              t={t}
              samples={samples}
              rows={rows}
              activeSampleId={activeSampleId}
              loadingSampleId={loadingSampleId}
              isSubmitting={isSubmitting}
              serverError={serverError}
              fieldErrors={fieldErrors}
              onStartTalking={onStartTalking}
              onLoadSample={(sample) => {
                onLoadSample(sample);
                onClose();
              }}
              onUpdateRow={onUpdateRow}
              onAddRow={onAddRow}
              onRemoveRow={onRemoveRow}
              onResetForm={onResetForm}
              onSubmit={onSubmitManual}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
