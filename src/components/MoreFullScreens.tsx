import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calculator,
  Check,
  Download,
  FileSpreadsheet,
  Fuel,
  Globe,
  Info,
  ShieldCheck,
  Trees,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { EMISSION_FACTORS, SUPPORTED_SOURCES } from '../engine/factors.ts';
import { DEMO_SCENARIOS } from '../engine/samples.ts';
import type {
  CalculationResult,
  EmissionEntryInput,
  FactorUsedItem,
  SampleFactory,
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
import {
  buildSampleUploadCsv,
  MAX_DATA_FILE_BYTES,
  parseUploadedCsvOrJson,
} from '../utils/dataFileImport.ts';
import {
  generateSampleBillImage,
  type GeneratedSampleBill,
  type SampleBillKind,
} from '../utils/sampleBills.ts';
import { BuyerReportScreen } from './BuyerReportScreen.tsx';
import { DetailedReportScreen } from './DetailedReportScreen.tsx';
import { GreenCertificateScreen } from './GreenCertificateScreen.tsx';
import { HowWeCalculatedSection } from './HowWeCalculatedSection.tsx';
import { TreeAndPointsSection } from './MarketplaceBlocks.tsx';
import { MarketplaceScreen } from './MarketplaceScreen.tsx';
import type { MoreViewId } from './MoreMenuSheet.tsx';
import { PageFootnote } from './PageFootnote.tsx';
import { PlannerScreen, type PlannerDraftPreset } from './PlannerScreen.tsx';

type MonthKey = keyof TranslationBundle['months'];

function buildAllStandardFactorsList(): FactorUsedItem[] {
  return SUPPORTED_SOURCES.map((sourceId) => {
    const f = EMISSION_FACTORS[sourceId];
    return {
      sourceId: f.id,
      value: f.value,
      unit: f.unit,
      inputUnit: f.inputUnit,
      sourceText: f.source,
      status: f.status,
      version: f.version,
    };
  });
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface MoreFullScreenProps {
  view: MoreViewId;
  lang: Language;
  t: TranslationBundle;
  result: CalculationResult | null;
  activeSampleId: SampleFactory['id'] | null;
  isDemoData: boolean;
  customScenarioTitleMap?: ReadonlyMap<string, string>;
  baselineEntries: EmissionEntryInput[];
  plannerScenarios: PlannerScenarioInput[];
  planResult: CombinedPlanResult | null;
  checklist: ActionChecklist | null;
  completedChecklistIds: string[];
  presetDraft: PlannerDraftPreset | null;
  factoryName: string;
  reportMonth: MonthKey;
  reportYear: string;
  vendors: readonly MarketplaceVendor[];
  quoteRequests: readonly QuoteRequest[];
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  onBackToMission: () => void;
  onSelectView: (view: MoreViewId) => void;
  onChangeLanguage: (lang: Language) => void;
  onAddScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onUpdateScenario: (scenario: PlannerScenarioInput) => Promise<void>;
  onRemoveScenario: (scenarioId: string) => Promise<void>;
  onToggleChecklistDone: (itemId: string) => void;
  onFactoryNameChange: (name: string) => void;
  onReportMonthChange: (month: MonthKey) => void;
  onReportYearChange: (year: string) => void;
  onAddQuoteRequest: (req: QuoteRequest) => void;
  onAddCustomVendor: (vendor: MarketplaceVendor) => void;
  onAddTreePledge: (pledge: TreePledge) => void;
  onRemoveTreePledge: (pledgeId: string) => void;
  onRunSampleBill: (bill: GeneratedSampleBill) => void;
  onRunDemoFactory: (demo: SampleFactory) => void;
  onRunUploadedDataFile: (payload: {
    entries: EmissionEntryInput[];
    detectedMonth: { monthKey: string; year: string } | null;
  }) => void;
}

export function MoreFullScreen({
  view,
  lang,
  t,
  result,
  activeSampleId,
  isDemoData,
  customScenarioTitleMap,
  baselineEntries,
  plannerScenarios,
  planResult,
  checklist,
  completedChecklistIds,
  presetDraft,
  factoryName,
  reportMonth,
  reportYear,
  vendors,
  quoteRequests,
  treePledges,
  greenPoints,
  onBackToMission,
  onSelectView,
  onChangeLanguage,
  onAddScenario,
  onUpdateScenario,
  onRemoveScenario,
  onToggleChecklistDone,
  onFactoryNameChange,
  onReportMonthChange,
  onReportYearChange,
  onAddQuoteRequest,
  onAddCustomVendor,
  onAddTreePledge,
  onRemoveTreePledge,
  onRunSampleBill,
  onRunDemoFactory,
  onRunUploadedDataFile,
}: MoreFullScreenProps) {
  // Sample bills preview state (for the Sample bills full screen)
  const [samplePreview, setSamplePreview] =
    useState<GeneratedSampleBill | null>(null);
  const [sampleBusyKind, setSampleBusyKind] = useState<SampleBillKind | null>(
    null,
  );
  const [sampleError, setSampleError] = useState<string | null>(null);

  // Upload CSV/JSON state (for the Upload CSV or JSON full screen)
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!samplePreview) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSamplePreview(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [samplePreview]);

  const handleOpenSampleBill = async (kind: SampleBillKind) => {
    setSampleError(null);
    setSampleBusyKind(kind);
    try {
      const generated = await generateSampleBillImage(kind);
      setSamplePreview(generated);
    } catch {
      setSampleError(t.billPhotoReadFailed);
    } finally {
      setSampleBusyKind(null);
    }
  };

  const handleDownloadSampleBill = async (
    kind: SampleBillKind,
    existing?: GeneratedSampleBill | null,
  ) => {
    setSampleError(null);
    try {
      const bill = existing ?? (await generateSampleBillImage(kind));
      const url = URL.createObjectURL(bill.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = bill.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setSampleError(t.billPhotoReadFailed);
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = buildSampleUploadCsv();
    triggerDownload(
      csv,
      'sample-factory-energy-nov-2026.csv',
      'text/csv;charset=utf-8',
    );
  };

  const handleUploadDataFile = async (file: File | null) => {
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_DATA_FILE_BYTES) {
      setUploadError(t.mission.uploadCsvJsonErrorTooLarge);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseUploadedCsvOrJson(text, file.name);
      if (!parsed.ok) {
        setUploadError(
          parsed.errorCode === 'NO_VALID_ROWS'
            ? t.mission.uploadCsvJsonErrorNoRows
            : t.mission.uploadCsvJsonErrorFormat,
        );
        return;
      }
      onRunUploadedDataFile({
        entries: parsed.entries,
        detectedMonth: parsed.detectedMonth,
      });
    } catch {
      setUploadError(t.mission.uploadCsvJsonErrorFormat);
    }
  };

  const factorsToDisplay =
    result && result.factorsUsed.length > 0
      ? result.factorsUsed
      : buildAllStandardFactorsList();

  return (
    <div className="space-y-5">
      {/* Consistent Top Back-to-Mission Bar (hidden on Buyer Report which has its own top bar, and hidden in print) */}
      {view !== 'buyer_report' && (
        <div className="print:hidden">
          <button
            type="button"
            onClick={onBackToMission}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-4 py-2.5 text-base font-extrabold text-[#17261C] shadow-[0_2px_8px_rgba(23,38,28,0.04)] transition-colors hover:border-[#14532D] hover:bg-[#F2F9F3]"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.mission.moreBackToMission}</span>
          </button>
        </div>
      )}

      {/* 1. MARKETPLACE (Full list of vendors) */}
      {view === 'marketplace' && (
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

      {/* 2. MY PLAN (Full Planner & Checklist Screen) */}
      {view === 'my_plan' && (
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
          onGoToHome={onBackToMission}
          onStartTalking={onBackToMission}
          onOpenReport={() => onSelectView('buyer_report')}
          onOpenMarketplace={() => onSelectView('marketplace')}
        />
      )}

      {/* 3. PLANT TREES & GREEN POINTS */}
      {view === 'trees_points' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
              <Trees className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
              {t.mission.moreItemTreesPoints}*
            </h1>
          </div>

          <TreeAndPointsSection
            lang={lang}
            t={t}
            treePledges={treePledges}
            greenPoints={greenPoints}
            onAddTreePledge={onAddTreePledge}
            onRemoveTreePledge={onRemoveTreePledge}
            idPrefix="more-tp"
          />

          <PageFootnote t={t} showIllustration />
        </div>
      )}

      {/* 4. BUYER REPORT */}
      {view === 'buyer_report' && (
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
          backLabel={t.mission.moreBackToMission}
          customScenarioTitleMap={customScenarioTitleMap}
          onFactoryNameChange={onFactoryNameChange}
          onReportMonthChange={onReportMonthChange}
          onReportYearChange={onReportYearChange}
          onBack={onBackToMission}
          onGoToHome={onBackToMission}
          onStartTalking={onBackToMission}
        />
      )}

      {/* 4B. DETAILED REPORT (A4 PDF) */}
      {view === 'detailed_report' && (
        <DetailedReportScreen
          lang={lang}
          t={t}
          result={result}
          planResult={planResult}
          isDemoData={isDemoData}
          initialBusinessName={factoryName}
          initialPeriod={`${t.months[reportMonth]} ${reportYear}`}
          treePledges={treePledges}
          greenPoints={greenPoints}
          customScenarioTitleMap={customScenarioTitleMap}
          onBusinessNameSync={onFactoryNameChange}
          onBackToMission={onBackToMission}
        />
      )}

      {/* 4C. GREEN PLAN CERTIFICATE (1-Page A4 PDF) */}
      {view === 'certificate' && (
        <GreenCertificateScreen
          lang={lang}
          t={t}
          result={result}
          planResult={planResult}
          greenPoints={greenPoints}
          isDemoData={isDemoData}
          initialBusinessName={factoryName}
          initialMonth={`${t.months[reportMonth]} ${reportYear}`}
          customScenarioTitleMap={customScenarioTitleMap}
          onBusinessNameSync={onFactoryNameChange}
          onBackToMission={onBackToMission}
        />
      )}

      {/* 5. HOW WE CALCULATED */}
      {view === 'how_calculated' && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
              <Calculator className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
                {t.howCalculatedTitle}
              </h1>
              {!result && (
                <p className="text-base font-medium text-[#46594C]">
                  {t.mission.moreHowCalcAllFactorsNote}
                </p>
              )}
            </div>
          </div>

          <HowWeCalculatedSection
            t={t}
            factorsUsed={factorsToDisplay}
            defaultOpen={true}
            headingId="more-how-calculated-heading"
          />

          <PageFootnote t={t} showEstimate />
        </div>
      )}

      {/* 6. SAMPLE BILLS AND SAMPLE CSV */}
      {view === 'sample_bills' && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFEDD5] text-[#C2410C]">
                <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
                {t.mission.moreItemSampleBills}
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DFD7C5] bg-[#FAF7F0]">
                <button
                  type="button"
                  disabled={sampleBusyKind !== null}
                  onClick={() => void handleOpenSampleBill('electricity')}
                  className="flex min-h-[84px] w-full flex-col items-start gap-1.5 p-4 text-left transition-colors hover:bg-[#ECF7EE] disabled:opacity-60"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                    <Zap className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-base font-extrabold leading-snug text-[#17261C]">
                    {t.mission.sampleElecTitle}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#374B3E] tabular-nums">
                    {t.mission.sampleElecMeta}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSampleBill('electricity')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border-t border-[#E6DFCE] bg-white px-3 py-2 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#F2F9F3]"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {t.mission.downloadSampleBillLink}
                  </span>
                </button>
              </div>

              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DFD7C5] bg-[#FAF7F0]">
                <button
                  type="button"
                  disabled={sampleBusyKind !== null}
                  onClick={() => void handleOpenSampleBill('diesel')}
                  className="flex min-h-[84px] w-full flex-col items-start gap-1.5 p-4 text-left transition-colors hover:bg-[#ECF7EE] disabled:opacity-60"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#C2410C]">
                    <Fuel className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-base font-extrabold leading-snug text-[#17261C]">
                    {t.mission.sampleDieselTitle}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#374B3E] tabular-nums">
                    {t.mission.sampleDieselMeta}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSampleBill('diesel')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border-t border-[#E6DFCE] bg-white px-3 py-2 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#F2F9F3]"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {t.mission.downloadSampleBillLink}
                  </span>
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#14532D] bg-[#ECF7EE] px-5 text-base font-extrabold text-[#14532D] transition-colors hover:bg-[#14532D] hover:text-white"
              >
                <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.downloadSampleCsvLink}</span>
              </button>
            </div>

            {sampleError && (
              <p role="alert" className="text-base font-bold text-[#B91C1C]">
                {sampleError}
              </p>
            )}

            <div className="space-y-3 border-t border-[#EFECE3] pt-4">
              <p className="text-base font-extrabold text-[#17261C]">
                {t.mission.moreSampleFactoriesHeading}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {DEMO_SCENARIOS.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => onRunDemoFactory(demo)}
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-[#D6CEBC] bg-[#FAF7F0] px-4 py-2 text-base font-bold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
                  >
                    {t.sampleMeta[demo.id].name}
                  </button>
                ))}
              </div>
            </div>

            <p className="border-t border-[#EFECE3] pt-3 text-sm font-medium text-[#2C3B31]">
              {t.mission.sampleBillFootnote}
            </p>
          </section>

          {/* Sample Bill Preview Modal — mounted ONLY while open */}
          {samplePreview &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="more-sample-bill-preview-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setSamplePreview(null);
                  }
                }}
                className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E6DFCE] bg-[#FAF7F0] shadow-2xl sm:rounded-3xl">
                  <div className="flex items-center justify-between gap-3 border-b border-[#E6DFCE] bg-white px-5 py-3.5">
                    <h2
                      id="more-sample-bill-preview-title"
                      className="text-lg font-extrabold text-[#17261C]"
                    >
                      {t.mission.samplePreviewTitle}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSamplePreview(null)}
                      aria-label={t.marketplaceQuoteCancelButton}
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#D4CFC1] bg-white text-[#17261C] hover:border-[#14532D]"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4">
                    <img
                      src={samplePreview.dataUrl}
                      alt={
                        samplePreview.kind === 'electricity'
                          ? t.mission.sampleElecTitle
                          : t.mission.sampleDieselTitle
                      }
                      className="mx-auto w-full rounded-xl border border-[#D6CEBC] bg-white shadow-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 border-t border-[#E6DFCE] bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        const chosen = samplePreview;
                        setSamplePreview(null);
                        onRunSampleBill(chosen);
                      }}
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                      <span>{t.mission.samplePreviewUseButton}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleDownloadSampleBill(
                          samplePreview.kind,
                          samplePreview,
                        )
                      }
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-white px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
                    >
                      <Download
                        className="h-5 w-5 text-[#14532D]"
                        aria-hidden="true"
                      />
                      <span>{t.mission.downloadSampleBillLink}</span>
                    </button>
                  </div>
                </div>
              </div>,
              document.body,
            )}
        </div>
      )}

      {/* 7. UPLOAD CSV OR JSON */}
      {view === 'upload_data' && (
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            void handleUploadDataFile(dropped);
          }}
          className={`rounded-3xl border bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 transition-colors ${
            isDraggingFile
              ? 'border-[#15803D] bg-[#F2FBF4]'
              : 'border-[#E6DFCE]'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3E8FF] text-[#7E22CE]">
              <Upload className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
              {t.mission.moreItemUploadData}
            </h1>
          </div>

          <p className="text-base leading-relaxed text-[#374B3E]">
            {t.mission.moreUploadColumnsNote}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-6 text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
              <span>{t.mission.uploadCsvJsonButton}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-[#FAF7F0] px-5 text-base font-bold text-[#14532D] transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
            >
              <FileSpreadsheet className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t.mission.downloadSampleCsvLink}</span>
            </button>

            <input
              ref={uploadInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null;
                e.target.value = '';
                void handleUploadDataFile(chosen);
              }}
              className="hidden"
            />
          </div>

          {uploadError && (
            <p role="alert" className="text-base font-bold text-[#B91C1C]">
              {uploadError}
            </p>
          )}
        </section>
      )}

      {/* 8. LANGUAGE */}
      {view === 'language' && (
        <section className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0369A1]">
              <Globe className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
              {t.mission.moreLanguageHeading}
            </h1>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={lang === 'en'}
              onClick={() => onChangeLanguage('en')}
              className={`flex min-h-[96px] flex-col items-start justify-between rounded-2xl border p-5 text-left transition-colors ${
                lang === 'en'
                  ? 'border-[#14532D] bg-[#ECFDF3] ring-2 ring-[#14532D]/20'
                  : 'border-[#D4CFC1] bg-[#FAF7F0] hover:border-[#14532D]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xl font-extrabold text-[#17261C]">
                  English (EN)
                </span>
                {lang === 'en' && (
                  <Check
                    className="h-5 w-5 text-[#14532D]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="mt-2 text-sm font-medium text-[#374B3E]">
                {t.mission.moreLanguageEnglishDesc}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={lang === 'hi'}
              onClick={() => onChangeLanguage('hi')}
              className={`flex min-h-[96px] flex-col items-start justify-between rounded-2xl border p-5 text-left transition-colors ${
                lang === 'hi'
                  ? 'border-[#14532D] bg-[#ECFDF3] ring-2 ring-[#14532D]/20'
                  : 'border-[#D4CFC1] bg-[#FAF7F0] hover:border-[#14532D]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xl font-extrabold text-[#17261C]">
                  हिन्दी
                </span>
                {lang === 'hi' && (
                  <Check
                    className="h-5 w-5 text-[#14532D]"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className="mt-2 text-sm font-medium text-[#374B3E]">
                {t.mission.moreLanguageHindiDesc}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* 9. ABOUT GREENAWAAZ */}
      {view === 'about' && (
        <section className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
              <Info className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
              {t.mission.moreAboutHeading}
            </h1>
          </div>

          <p className="text-base leading-relaxed text-[#25362B]">
            {t.mission.moreAboutIntro}
          </p>

          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-5 space-y-1.5">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#14532D]">
                <Calculator className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.moreAboutPoint1Title}</span>
              </h2>
              <p className="text-base leading-relaxed text-[#374B3E]">
                {t.mission.moreAboutPoint1Body}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-5 space-y-1.5">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#14532D]">
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.moreAboutPoint2Title}</span>
              </h2>
              <p className="text-base leading-relaxed text-[#374B3E]">
                {t.mission.moreAboutPoint2Body}
              </p>
            </div>

            <div className="rounded-2xl border border-[#F2DAA0] bg-[#FFFBEB] p-5 space-y-1.5">
              <h2 className="text-lg font-extrabold text-[#78350F]">
                {t.mission.moreAboutPoint3Title}
              </h2>
              <p className="text-base leading-relaxed text-[#5C3D12]">
                {t.mission.moreAboutPoint3Body}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
