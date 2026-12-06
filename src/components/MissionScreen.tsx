import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Building2,
  Camera,
  Check,
  ClipboardCheck,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Fuel,
  Mic,
  PieChart,
  Plus,
  RotateCcw,
  Save,
  Send,
  Square,
  Store,
  Trash2,
  Trees,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { calculateEmissions, roundTo } from '../engine/calculator.ts';
import { EMISSION_FACTORS, SUPPORTED_SOURCES } from '../engine/factors.ts';
import { DEMO_SCENARIOS } from '../engine/samples.ts';
import type {
  BillPhotoExtractionResponse,
  BillType,
  CalculationResult,
  DataBasis,
  EmissionEntryInput,
  EmissionSourceId,
  IntakeExtractionResponse,
  SampleFactory,
} from '../engine/types.ts';
import { MAX_ENTRIES, MAX_QUANTITY } from '../engine/validation.ts';
import {
  formatNumber,
  formatTemplate,
  TRANSLATIONS,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { buildPlanCsv, matchVendorsToPlan } from '../marketplace/engine.ts';
import {
  type GreenPointsSummary,
  type MarketplaceVendor,
  type QuoteRequest,
  type TreePledge,
} from '../marketplace/types.ts';
import {
  advisorCutsToWhatIfActions,
  auditMissionEntries,
  buildClientFallbackAdvisorCuts,
  entriesToAuditorDraftRows,
  evaluateLiveWhatIfPlan,
  extractBillingMonthFromText,
  matchTopVendorPerCut,
  saveMissionPlanToStorage,
} from '../mission/engine.ts';
import { TRY_SAYING_EXAMPLES } from '../mission/examples.ts';
import type {
  AgentStepState,
  AuditorDraftRow,
  MissionAdvisorCut,
  MissionStepNumber,
  WhatIfActionItem,
} from '../mission/types.ts';
import type {
  CombinedPlanResult,
  EvaluatedScenario,
  PlannerScenarioInput,
} from '../planner/types.ts';
import {
  convertAudioBlobToWavBase64,
  getSpeechRecognitionConstructor,
  MIN_RECORDING_DURATION_SECONDS,
  pickSupportedAudioMime,
  startParallelSpeechRecognition,
  tryOneShotSpeechRecognition,
  type ParallelSpeechRecognitionHandle,
} from '../utils/audioWav.ts';
import {
  buildSampleUploadCsv,
  MAX_DATA_FILE_BYTES,
  parseUploadedCsvOrJson,
  SAMPLE_BILL_OFFLINE_VALUES,
} from '../utils/dataFileImport.ts';
import {
  getCachedExtraction,
  setCachedExtraction,
} from '../utils/extractionCache.ts';
import { extractClientApiFailureDetails } from '../utils/geminiError.ts';
import { safeParseJsonResponse } from '../utils/http.ts';
import { validateAndResizeBillImage } from '../utils/image.ts';
import { parseTypedTextOffline } from '../utils/offlineParser.ts';
import { buildResultsCsv, buildResultsJson } from '../utils/resultsExport.ts';
import {
  generateSampleBillImage,
  type GeneratedSampleBill,
  type SampleBillKind,
} from '../utils/sampleBills.ts';
import { speakAloud, stopSpeaking } from '../utils/speech.ts';
import { AgentCard } from './AgentCard.tsx';
import { BuyerReportScreen } from './BuyerReportScreen.tsx';
import { DonutChart } from './DonutChart.tsx';
import { HowWeCalculatedSection } from './HowWeCalculatedSection.tsx';
import {
  describeEvaluatedScenarioTitle,
  QuoteRequestModal,
  TreeAndPointsSection,
  VendorCard,
  VendorJoinModal,
} from './MarketplaceBlocks.tsx';
import { PageFootnote } from './PageFootnote.tsx';
import { SourceIconBadge } from './SourceIcon.tsx';

type MonthKey = keyof TranslationBundle['months'];

const MONTH_KEYS: readonly MonthKey[] = [
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '07',
  '08',
  '09',
  '10',
  '11',
  '12',
];

const MAX_RECORDING_SECONDS = 20;

const BILL_TYPE_TO_SOURCE: Record<BillType, EmissionSourceId> = {
  electricity: 'grid_electricity',
  diesel: 'diesel',
  coal: 'coal',
  lpg: 'lpg',
};

function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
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

let customActionCounter = 1;
function makeCustomActionId(): string {
  customActionCounter += 1;
  return `custom-whatif-${Date.now()}-${customActionCounter}`;
}

export type MissionExternalRun =
  | { id: number; kind: 'sample_bill'; bill: GeneratedSampleBill }
  | { id: number; kind: 'demo_factory'; demo: SampleFactory }
  | {
      id: number;
      kind: 'data_file';
      entries: EmissionEntryInput[];
      detectedMonth: { monthKey: string; year: string } | null;
    };

interface MissionScreenProps {
  lang: Language;
  t: TranslationBundle;
  vendors: readonly MarketplaceVendor[];
  factoryName: string;
  reportMonth: MonthKey;
  reportYear: string;
  quoteRequests: readonly QuoteRequest[];
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  externalRunRequest?: MissionExternalRun | null;
  onConsumeExternalRun?: () => void;
  onFactoryNameChange: (name: string) => void;
  onReportMonthChange: (month: MonthKey) => void;
  onReportYearChange: (year: string) => void;
  onMissionCalculated: (payload: {
    entries: EmissionEntryInput[];
    calculation: CalculationResult;
    sampleId: SampleFactory['id'] | null;
    isDemoData: boolean;
  }) => void;
  onMissionPlanUpdated: (payload: {
    scenarios: PlannerScenarioInput[];
    plan: CombinedPlanResult;
    actionTitles: Record<string, string>;
  }) => void;
  onBillUploaded: () => void;
  onAddQuoteRequest: (req: QuoteRequest) => void;
  onAddCustomVendor: (vendor: MarketplaceVendor) => void;
  onAddTreePledge: (pledge: TreePledge) => void;
  onRemoveTreePledge: (pledgeId: string) => void;
  onOpenMarketplaceFull: () => void;
  onOpenDetailedReport: () => void;
  onOpenCertificate: () => void;
}

export function MissionScreen({
  lang,
  t,
  vendors,
  factoryName,
  reportMonth,
  reportYear,
  quoteRequests,
  treePledges,
  greenPoints,
  externalRunRequest,
  onConsumeExternalRun,
  onFactoryNameChange,
  onReportMonthChange,
  onReportYearChange,
  onMissionCalculated,
  onMissionPlanUpdated,
  onBillUploaded,
  onAddQuoteRequest,
  onAddCustomVendor,
  onAddTreePledge,
  onRemoveTreePledge,
  onOpenMarketplaceFull,
  onOpenDetailedReport,
  onOpenCertificate,
}: MissionScreenProps) {
  // Active 3-step screen state
  const [activeStep, setActiveStep] = useState<MissionStepNumber>(1);

  // Step 1 input state
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [listeningExampleIdx, setListeningExampleIdx] = useState(0);
  const [inputError, setInputError] = useState<string | null>(null);
  const [isDraggingBill, setIsDraggingBill] = useState(false);
  const [samplePreview, setSamplePreview] =
    useState<GeneratedSampleBill | null>(null);
  const [sampleBusyKind, setSampleBusyKind] = useState<SampleBillKind | null>(
    null,
  );

  // Step 2 agent timeline state (real execution + real ms timings only)
  const [steps, setSteps] = useState<AgentStepState[]>([]);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<SampleFactory['id'] | null>(
    null,
  );
  const [usedSampleBill, setUsedSampleBill] = useState(false);
  const [billPriceHint, setBillPriceHint] = useState<
    Partial<Record<EmissionSourceId, number>>
  >({});

  // Auditor pause & editable confirmation rows
  const [auditorRows, setAuditorRows] = useState<AuditorDraftRow[]>([]);
  const [auditorError, setAuditorError] = useState<string | null>(null);
  const [pendingSpokenLang, setPendingSpokenLang] = useState<Language | null>(
    null,
  );
  const [showVoiceTranscriptBox, setShowVoiceTranscriptBox] = useState(false);

  // Step 3 state: Total carbon + live What-If Planner
  const [missionEntries, setMissionEntries] = useState<EmissionEntryInput[]>(
    [],
  );
  const [missionCalc, setMissionCalc] = useState<CalculationResult | null>(
    null,
  );
  const [whatIfActions, setWhatIfActions] = useState<WhatIfActionItem[]>([]);
  const [userPriceText, setUserPriceText] = useState<
    Partial<Record<EmissionSourceId, string>>
  >({});
  const [planSavedToast, setPlanSavedToast] = useState(false);

  // Add-your-own What-If action form state
  const [showAddOwnForm, setShowAddOwnForm] = useState(false);
  const [customSource, setCustomSource] =
    useState<EmissionSourceId>('grid_electricity');
  const [customPercent, setCustomPercent] = useState(10);
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  // Step 3 Marketplace modal state (Request quote & Are you a vendor? Join)
  const [quoteModalState, setQuoteModalState] = useState<{
    vendor: MarketplaceVendor;
    message: string;
  } | null>(null);
  const [isVendorJoinOpen, setIsVendorJoinOpen] = useState(false);
  const [vendorSectionToast, setVendorSectionToast] = useState<string | null>(
    null,
  );

  // Refs for recording, file input, and run cancellation
  const runIdRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartMsRef = useRef<number>(0);
  const speechRecRef = useRef<ParallelSpeechRecognitionHandle | null>(null);
  const billFileInputRef = useRef<HTMLInputElement | null>(null);
  const dataFileInputRef = useRef<HTMLInputElement | null>(null);

  const reportMonthRef = useRef(reportMonth);
  const reportYearRef = useRef(reportYear);
  useEffect(() => {
    reportMonthRef.current = reportMonth;
    reportYearRef.current = reportYear;
  }, [reportMonth, reportYear]);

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

  useEffect(() => {
    if (!isRecording) return;
    const intervalId = window.setInterval(() => {
      setListeningExampleIdx(
        (prev) => (prev + 1) % TRY_SAYING_EXAMPLES.length,
      );
    }, 4500);
    return () => window.clearInterval(intervalId);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
      }
      speechRecRef.current?.abort();
      speechRecRef.current = null;
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  // Parse user-entered prices (only positive finite numbers count)
  const parsedUserPrices = useMemo<
    Partial<Record<EmissionSourceId, number>>
  >(() => {
    const out: Partial<Record<EmissionSourceId, number>> = {};
    for (const src of SUPPORTED_SOURCES) {
      const raw = userPriceText[src]?.trim() ?? '';
      if (!raw) continue;
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0 && num <= 100_000) {
        out[src] = roundTo(num, 2);
      }
    }
    return out;
  }, [userPriceText]);

  // Live deterministic What-If calculation whenever sliders, toggles, prices, or actions change
  const liveWhatIf = useMemo(() => {
    if (!missionCalc) return null;
    return evaluateLiveWhatIfPlan(missionCalc, whatIfActions, parsedUserPrices);
  }, [missionCalc, whatIfActions, parsedUserPrices]);

  // Keep App-level plan state synced so Marketplace ("Find vendors") and Details drawer always reflect the live plan
  const onMissionPlanUpdatedRef = useRef(onMissionPlanUpdated);
  onMissionPlanUpdatedRef.current = onMissionPlanUpdated;
  useEffect(() => {
    if (!liveWhatIf) return;
    const actionTitles: Record<string, string> = {};
    for (const action of whatIfActions) {
      actionTitles[action.id] = action.title;
    }
    onMissionPlanUpdatedRef.current({
      scenarios: liveWhatIf.activeScenarios,
      plan: liveWhatIf.combinedPlan,
      actionTitles,
    });
  }, [liveWhatIf, whatIfActions]);

  const upsertStep = (runId: number, patch: AgentStepState) => {
    if (runId !== runIdRef.current) return;
    setSteps((prev) => {
      const idx = prev.findIndex((s) => s.id === patch.id);
      if (idx === -1) return [...prev, patch];
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const formatEntryListShort = (
    entries: readonly EmissionEntryInput[],
  ): string => {
    return entries
      .map(
        (e) =>
          `${formatNumber(e.quantity, lang, e.quantity % 1 === 0 ? 0 : 1)} ${t.units[e.unit]} ${t.sources[e.source]}`,
      )
      .join(', ');
  };

  // Run Agents 4 -> 5 -> 6 -> 7 after Auditor confirms
  const runFromCalculator = async (
    runId: number,
    confirmedEntries: EmissionEntryInput[],
    sampleId: SampleFactory['id'] | null,
    isDemoData: boolean,
    unitPrices: Partial<Record<EmissionSourceId, number>>,
    spokenLangForAudio: Language | null,
  ) => {
    if (runId !== runIdRef.current) return;
    setIsPipelineRunning(true);

    // ─── AGENT 4: CALCULATOR (verified fixed code, no AI) ───
    const calcStart = performance.now();
    upsertStep(runId, {
      id: 'calculator',
      status: 'working',
      elapsedMs: null,
    });

    let calculation: CalculationResult;
    try {
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          entries: confirmedEntries.map((e) => ({
            source: e.source,
            quantity: e.quantity,
            unit: e.unit,
            basis: e.basis,
          })),
        }),
      });
      const parsed = await safeParseJsonResponse<CalculationResult>(response);
      if (
        response.ok &&
        parsed.ok &&
        typeof parsed.data?.totalKgCo2e === 'number'
      ) {
        calculation = parsed.data;
      } else {
        calculation = calculateEmissions(confirmedEntries);
      }
    } catch {
      calculation = calculateEmissions(confirmedEntries);
    }

    if (runId !== runIdRef.current) return;
    const calcElapsed = performance.now() - calcStart;

    setMissionEntries(confirmedEntries);
    setMissionCalc(calculation);
    const firstActiveSource =
      calculation.bySource.find((s) => s.kgCo2e > 0)?.source ??
      'grid_electricity';
    setCustomSource(firstActiveSource);

    // Pre-fill price inputs ONLY if a bill photo supplied a real price
    const initialPriceStrings: Partial<Record<EmissionSourceId, string>> = {};
    for (const [src, price] of Object.entries(unitPrices)) {
      if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
        initialPriceStrings[src as EmissionSourceId] = String(price);
      }
    }
    setUserPriceText(initialPriceStrings);

    onMissionCalculated({
      entries: confirmedEntries,
      calculation,
      sampleId,
      isDemoData,
    });

    upsertStep(runId, {
      id: 'calculator',
      status: 'done',
      elapsedMs: calcElapsed,
      calculation,
      summaryText: formatTemplate(t.mission.calculatorSummaryTemplate, {
        tonnes: formatNumber(calculation.totalTonnesCo2e, lang, 2),
        kg: formatNumber(calculation.totalKgCo2e, lang, 0),
      }),
    });

    if (spokenLangForAudio) {
      const tonnesStr = formatNumber(
        calculation.totalTonnesCo2e,
        spokenLangForAudio,
        2,
      );
      speakAloud(
        formatTemplate(
          TRANSLATIONS[spokenLangForAudio].spokenMonthlyTotalTemplate,
          { tonnes: tonnesStr },
        ),
        spokenLangForAudio,
      );
    }

    // ─── AGENT 5: ADVISOR (Gemini JSON cuts -> fixed math checks & computes) ───
    const advisorStart = performance.now();
    upsertStep(runId, {
      id: 'advisor',
      status: 'working',
      elapsedMs: null,
    });

    let advisorCuts: MissionAdvisorCut[] = [];
    let advisorPlan: CombinedPlanResult | null = null;
    let advisorOffline = false;
    let advisorTechnicalDetails: string | undefined;

    try {
      const response = await fetch('/api/advisor-cuts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          entries: confirmedEntries.map((e) => ({
            source: e.source,
            quantity: e.quantity,
            unit: e.unit,
            basis: e.basis,
          })),
          language: lang,
          unitPrices,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        cuts: MissionAdvisorCut[];
        plan: CombinedPlanResult;
        usedFallback: boolean;
        geminiError?: { status: number | null; message: string };
        error?: string;
      }>(response);

      if (response.ok && parsed.ok && Array.isArray(parsed.data?.cuts)) {
        advisorCuts = parsed.data.cuts;
        advisorPlan = parsed.data.plan;
        advisorOffline = Boolean(parsed.data.usedFallback);
        if (parsed.data.geminiError) {
          advisorTechnicalDetails = extractClientApiFailureDetails({
            parsedData: parsed.data,
          });
          console.error(
            '[GreenAwaaz Advisor] Gemini call failed:',
            advisorTechnicalDetails,
          );
        }
      } else {
        advisorTechnicalDetails = extractClientApiFailureDetails({
          responseStatus: response.status,
          responseStatusText: response.statusText,
          parsedData: parsed.ok ? parsed.data : undefined,
          parseErrorMessage: parsed.ok ? undefined : parsed.errorMessage,
        });
        console.error(
          '[GreenAwaaz Advisor] Gemini call failed:',
          advisorTechnicalDetails,
        );
        const fb = buildClientFallbackAdvisorCuts(
          calculation,
          lang,
          unitPrices,
        );
        advisorCuts = fb.cuts;
        advisorPlan = fb.plan;
        advisorOffline = true;
      }
    } catch (err) {
      advisorTechnicalDetails = extractClientApiFailureDetails({
        caughtError: err,
      });
      console.error(
        '[GreenAwaaz Advisor] Gemini call failed:',
        advisorTechnicalDetails,
      );
      const fb = buildClientFallbackAdvisorCuts(calculation, lang, unitPrices);
      advisorCuts = fb.cuts;
      advisorPlan = fb.plan;
      advisorOffline = true;
    }

    if (runId !== runIdRef.current) return;
    const advisorElapsed = performance.now() - advisorStart;

    setWhatIfActions(advisorCutsToWhatIfActions(advisorCuts));
    setPlanSavedToast(false);

    upsertStep(runId, {
      id: 'advisor',
      status: 'done',
      elapsedMs: advisorElapsed,
      offlineMode: advisorOffline,
      technicalDetails: advisorTechnicalDetails,
      advisorCuts,
      advisorPlan,
      summaryText:
        advisorCuts.length > 0 && advisorPlan
          ? formatTemplate(t.mission.advisorSummaryTemplate, {
              count: advisorCuts.length,
              kg: formatNumber(advisorPlan.netAvoidedKgCo2e, lang, 0),
              amount: formatNumber(
                advisorPlan.totalMonthlyCostSavingsInr ?? 0,
                lang,
                0,
              ),
            })
          : t.mission.advisorNoCutsSummary,
    });

    // ─── AGENT 6: SOURCING (fixed code — matches top Marketplace helpers) ───
    const sourcingStart = performance.now();
    upsertStep(runId, {
      id: 'sourcing',
      status: 'working',
      elapsedMs: null,
    });

    const vendorMatches = matchTopVendorPerCut(
      calculation,
      advisorCuts,
      vendors,
    );
    const sourcingElapsed = performance.now() - sourcingStart;

    upsertStep(runId, {
      id: 'sourcing',
      status: 'done',
      elapsedMs: sourcingElapsed,
      vendorMatches,
      summaryText:
        vendorMatches.length > 0
          ? formatTemplate(t.mission.sourcingSummaryTemplate, {
              count: vendorMatches.length,
            })
          : t.mission.sourcingNoMatchSummary,
    });

    // ─── AGENT 7: REPORTER (fixed code — builds downloadable files) ───
    const reporterStart = performance.now();
    upsertStep(runId, {
      id: 'reporter',
      status: 'working',
      elapsedMs: null,
    });
    const reporterElapsed = performance.now() - reporterStart;

    upsertStep(runId, {
      id: 'reporter',
      status: 'done',
      elapsedMs: reporterElapsed,
      summaryText: t.mission.reporterSummary,
    });

    setIsPipelineRunning(false);
    setActiveStep(3);
  };

  // Start the real agent pipeline (Step 1 -> Step 2 -> Step 3)
  const startMissionRun = async (params: {
    mode: 'text' | 'audio' | 'demo' | 'photo' | 'file';
    text?: string;
    audioBase64?: string;
    audioMimeType?: 'audio/wav';
    audioDurationSeconds?: number;
    speechEndedAt?: number;
    browserFallbackTranscript?: string;
    demo?: SampleFactory;
    photoFile?: File | null;
    sampleBillKind?: SampleBillKind;
    fileEntries?: EmissionEntryInput[];
    fileMonth?: { monthKey: string; year: string } | null;
  }) => {
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;

    stopSpeaking();
    setInputError(null);
    setAuditorError(null);
    setPlanSavedToast(false);
    setShowAddOwnForm(false);
    setSteps([]);
    setMissionCalc(null);
    setMissionEntries([]);
    setWhatIfActions([]);
    setAuditorRows([]);
    setPendingSpokenLang(null);
    setShowVoiceTranscriptBox(params.mode === 'audio');
    const isSampleBillRun =
      Boolean(params.sampleBillKind) ||
      params.photoFile?.name === 'sample-electricity-bill-nov-2026.png' ||
      params.photoFile?.name === 'sample-diesel-invoice-nov-2026.png';
    setActiveDemoId(params.demo?.id ?? null);
    setUsedSampleBill(isSampleBillRun);
    setBillPriceHint({});
    setIsPipelineRunning(true);
    setActiveStep(2);

    const trimmedText = (params.text ?? '').trim();
    const hasPhoto = Boolean(params.photoFile);
    let collectedEntries: EmissionEntryInput[] = [];
    let billingMonthDetected = false;
    let listenerMissingCount = 0;
    let listenerOffline = false;
    let detectedSpokenLang: Language | null = null;
    let billHasLowConfidence = false;
    let billReadFailed = false;
    const priceHints: Partial<Record<EmissionSourceId, number>> = {};

    // ─── AGENT 1: LISTENER ───
    // For voice, measure from end of speech to Listener finishing.
    const listenerStart = params.speechEndedAt ?? performance.now();
    upsertStep(runId, {
      id: 'listener',
      status: 'working',
      elapsedMs: null,
    });

    if (params.mode === 'demo' && params.demo) {
      collectedEntries = params.demo.entries.map((e) => ({ ...e }));
      billingMonthDetected = true;
      const elapsed = performance.now() - listenerStart;
      const demoLabel = t.sampleMeta[params.demo.id].name;
      upsertStep(runId, {
        id: 'listener',
        status: 'done',
        elapsedMs: elapsed,
        summaryText: formatTemplate(t.mission.listenerDemoSummaryTemplate, {
          name: demoLabel,
          count: collectedEntries.length,
        }),
      });
    } else if (params.mode === 'file' && params.fileEntries) {
      collectedEntries = params.fileEntries.map((e) => ({ ...e }));
      if (params.fileMonth) {
        billingMonthDetected = true;
        onReportMonthChange(params.fileMonth.monthKey as MonthKey);
        onReportYearChange(params.fileMonth.year);
      }
      const elapsed = performance.now() - listenerStart;
      upsertStep(runId, {
        id: 'listener',
        status: 'done',
        elapsedMs: elapsed,
        summaryText: formatTemplate(t.mission.listenerFileSummaryTemplate, {
          count: collectedEntries.length,
          items: formatEntryListShort(collectedEntries),
        }),
      });
    } else if (params.mode === 'photo' && !trimmedText) {
      const elapsed = performance.now() - listenerStart;
      upsertStep(runId, {
        id: 'listener',
        status: 'done',
        elapsedMs: elapsed,
        summaryText: t.mission.listenerPhotoOnlySummary,
      });
    } else {
      const monthFromText = extractBillingMonthFromText(trimmedText);
      if (monthFromText) {
        billingMonthDetected = true;
        onReportMonthChange(monthFromText.monthKey as MonthKey);
        onReportYearChange(monthFromText.year);
      }

      let extraction: IntakeExtractionResponse | null = null;
      let listenerTechnicalDetails: string | undefined;
      let resolvedTranscript = '';

      if (params.mode === 'text') {
        const cached = getCachedExtraction(trimmedText);
        if (cached) {
          extraction = cached;
        }
      }

      if (!extraction) {
        try {
          const requestBody =
            params.mode === 'audio'
              ? {
                  mode: 'audio' as const,
                  audioBase64: params.audioBase64,
                  mimeType: 'audio/wav' as const,
                  ...(typeof params.audioDurationSeconds === 'number' &&
                  Number.isFinite(params.audioDurationSeconds) &&
                  params.audioDurationSeconds > 0
                    ? { durationSeconds: roundTo(params.audioDurationSeconds, 2) }
                    : {}),
                  languageHint: lang,
                }
              : {
                  mode: 'text' as const,
                  text: trimmedText,
                  languageHint: lang,
                };

          const response = await fetch('/api/intake', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(requestBody),
          });
          const parsed =
            await safeParseJsonResponse<IntakeExtractionResponse>(response);
          if (response.ok && parsed.ok && Array.isArray(parsed.data?.entries)) {
            extraction = parsed.data;
            if (params.mode === 'text' && extraction.entries.length > 0) {
              setCachedExtraction(trimmedText, extraction);
            }
          } else {
            listenerTechnicalDetails = extractClientApiFailureDetails({
              responseStatus: response.status,
              responseStatusText: response.statusText,
              parsedData: parsed.ok ? parsed.data : undefined,
              parseErrorMessage: parsed.ok ? undefined : parsed.errorMessage,
            });
            console.error(
              '[GreenAwaaz Listener] Gemini call failed:',
              listenerTechnicalDetails,
            );
          }
        } catch (err) {
          extraction = null;
          listenerTechnicalDetails = extractClientApiFailureDetails({
            caughtError: err,
          });
          console.error(
            '[GreenAwaaz Listener] Gemini call failed:',
            listenerTechnicalDetails,
          );
        }
      }

      if (runId !== runIdRef.current) return;

      if (extraction) {
        collectedEntries = extraction.entries.map((e) => ({
          source: e.source,
          quantity: e.quantity,
          unit: e.unit,
          basis: e.basis,
          ...(e.label ? { label: e.label } : {}),
        }));
        listenerMissingCount = extraction.missing.length;
        resolvedTranscript = (extraction.transcript ?? '').trim();

        if (params.mode === 'audio') {
          detectedSpokenLang =
            extraction.detectedLanguage === 'hi' ? 'hi' : 'en';
          setPendingSpokenLang(detectedSpokenLang);
          if (resolvedTranscript) {
            setTextInput(resolvedTranscript);
          }
        }

        const monthFromModel =
          extractBillingMonthFromText(extraction.month) ??
          extractBillingMonthFromText(extraction.transcript);
        if (monthFromModel && !billingMonthDetected) {
          billingMonthDetected = true;
          onReportMonthChange(monthFromModel.monthKey as MonthKey);
          onReportYearChange(monthFromModel.year);
        }

        // Rescue check: if Gemini returned 0 entries for readable text/transcript, try the deterministic offline parser
        const rescueSourceText = trimmedText || resolvedTranscript;
        if (collectedEntries.length === 0 && rescueSourceText) {
          const offlineRescue = parseTypedTextOffline(rescueSourceText, lang);
          if (offlineRescue.entries.length > 0) {
            collectedEntries = offlineRescue.entries;
            listenerOffline = true;
          }
        }
      } else {
        listenerOffline = true;
        if (params.mode === 'audio') {
          let speechTranscript = (params.browserFallbackTranscript ?? '').trim();
          if (!speechTranscript && getSpeechRecognitionConstructor()) {
            speechTranscript = await tryOneShotSpeechRecognition('hi-IN', 4000);
            if (runId !== runIdRef.current) return;
          }
          if (speechTranscript) {
            resolvedTranscript = speechTranscript;
            setTextInput(speechTranscript);
            const monthFromSpeech = extractBillingMonthFromText(speechTranscript);
            if (monthFromSpeech && !billingMonthDetected) {
              billingMonthDetected = true;
              onReportMonthChange(monthFromSpeech.monthKey as MonthKey);
              onReportYearChange(monthFromSpeech.year);
            }
            const offlineFromSpeech = parseTypedTextOffline(
              speechTranscript,
              lang,
            );
            collectedEntries = offlineFromSpeech.entries;
          }
        } else if (trimmedText) {
          const offlineParsed = parseTypedTextOffline(trimmedText, lang);
          collectedEntries = offlineParsed.entries;
        }
      }

      const elapsed = performance.now() - listenerStart;
      upsertStep(runId, {
        id: 'listener',
        status: 'done',
        elapsedMs: elapsed,
        offlineMode: listenerOffline,
        technicalDetails: listenerTechnicalDetails,
        transcript: resolvedTranscript || undefined,
        summaryText:
          collectedEntries.length > 0
            ? formatTemplate(t.mission.listenerFoundSummaryTemplate, {
                count: collectedEntries.length,
                items: formatEntryListShort(collectedEntries),
              })
            : t.mission.listenerNoEntriesSummary,
      });
    }

    // ─── AGENT 2: BILL READER (ONLY if a bill photo or PDF was added) ───
    if (hasPhoto && params.photoFile) {
      const billStart = performance.now();
      upsertStep(runId, {
        id: 'bill_reader',
        status: 'working',
        elapsedMs: null,
      });

      let billData: BillPhotoExtractionResponse | null = null;
      let billTechnicalDetails: string | undefined;
      const prepared = await validateAndResizeBillImage(params.photoFile);
      if (runId !== runIdRef.current) return;

      if (prepared.ok) {
        try {
          const response = await fetch('/api/intake-bill', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              imageBase64: prepared.base64,
              mimeType: prepared.mimeType,
            }),
          });
          const parsed =
            await safeParseJsonResponse<BillPhotoExtractionResponse>(response);
          if (response.ok && parsed.ok && parsed.data) {
            billData = parsed.data;
            onBillUploaded();
          } else {
            billReadFailed = true;
            billTechnicalDetails = extractClientApiFailureDetails({
              responseStatus: response.status,
              responseStatusText: response.statusText,
              parsedData: parsed.ok ? parsed.data : undefined,
              parseErrorMessage: parsed.ok ? undefined : parsed.errorMessage,
            });
            console.error(
              '[GreenAwaaz Bill Reader] Gemini call failed:',
              billTechnicalDetails,
            );
          }
        } catch (err) {
          billReadFailed = true;
          billTechnicalDetails = extractClientApiFailureDetails({
            caughtError: err,
          });
          console.error(
            '[GreenAwaaz Bill Reader] Gemini call failed:',
            billTechnicalDetails,
          );
        }
      } else {
        billReadFailed = true;
      }

      if (runId !== runIdRef.current) return;
      const billElapsed = performance.now() - billStart;

      if (billData && !billReadFailed) {
        const resolvedSource: EmissionSourceId | null =
          billData.source ||
          (billData.billType.value
            ? BILL_TYPE_TO_SOURCE[billData.billType.value]
            : null);

        if (
          billData.billType.confidence === 'low' ||
          billData.quantity.confidence === 'low' ||
          billData.unit.confidence === 'low' ||
          billData.billingMonth.confidence === 'low'
        ) {
          billHasLowConfidence = true;
        }

        const monthFromBill = extractBillingMonthFromText(
          billData.billingMonth.value,
        );
        if (monthFromBill) {
          billingMonthDetected = true;
          onReportMonthChange(monthFromBill.monthKey as MonthKey);
          onReportYearChange(monthFromBill.year);
        }

        if (resolvedSource && billData.quantity.value !== null) {
          const unit = EMISSION_FACTORS[resolvedSource].inputUnit;
          const qty = billData.quantity.value;
          const billEntry: EmissionEntryInput = {
            source: resolvedSource,
            quantity: qty,
            unit,
            basis: 'measured',
          };
          collectedEntries = [...collectedEntries, billEntry];

          if (
            typeof billData.amountInr.value === 'number' &&
            billData.amountInr.value > 0 &&
            qty > 0
          ) {
            priceHints[resolvedSource] = roundTo(
              billData.amountInr.value / qty,
              2,
            );
          }

          upsertStep(runId, {
            id: 'bill_reader',
            status: 'done',
            elapsedMs: billElapsed,
            billData,
            summaryText: formatTemplate(t.mission.billReaderSummaryTemplate, {
              items: formatEntryListShort([billEntry]),
              label:
                billData.billingMonth.value ||
                `${t.months[reportMonthRef.current]} ${reportYearRef.current}`,
            }),
          });
        } else {
          billHasLowConfidence = true;
          upsertStep(runId, {
            id: 'bill_reader',
            status: 'done',
            elapsedMs: billElapsed,
            billData,
            billReadFailed: true,
            summaryText: t.mission.billReaderFailedSummary,
          });
        }
      } else {
        // Offline fallback ONLY for the fictional sample bills if Gemini Vision is unavailable
        const inferredSampleKind: SampleBillKind | null =
          params.sampleBillKind ??
          (params.photoFile.name === 'sample-electricity-bill-nov-2026.png'
            ? 'electricity'
            : params.photoFile.name === 'sample-diesel-invoice-nov-2026.png'
              ? 'diesel'
              : null);

        if (inferredSampleKind) {
          const printed = SAMPLE_BILL_OFFLINE_VALUES[inferredSampleKind];
          const billEntry: EmissionEntryInput = {
            source: printed.source,
            quantity: printed.quantity,
            unit: printed.unit,
            basis: 'measured',
          };
          collectedEntries = [...collectedEntries, billEntry];
          priceHints[printed.source] = printed.unitPriceInr;

          const monthFromSample = extractBillingMonthFromText(
            printed.billingMonth,
          );
          if (monthFromSample) {
            billingMonthDetected = true;
            onReportMonthChange(monthFromSample.monthKey as MonthKey);
            onReportYearChange(monthFromSample.year);
          }

          billReadFailed = false;
          listenerOffline = true;
          upsertStep(runId, {
            id: 'bill_reader',
            status: 'done',
            elapsedMs: billElapsed,
            offlineMode: true,
            technicalDetails: billTechnicalDetails,
            summaryText: formatTemplate(t.mission.billReaderSummaryTemplate, {
              items: formatEntryListShort([billEntry]),
              label: printed.billingMonth,
            }),
          });
        } else {
          upsertStep(runId, {
            id: 'bill_reader',
            status: 'done',
            elapsedMs: billElapsed,
            billReadFailed: true,
            technicalDetails: billTechnicalDetails,
            summaryText: t.mission.billReaderFailedSummary,
          });
        }
      }
    }

    setBillPriceHint(priceHints);

    // ─── AGENT 3: AUDITOR (fixed code — pauses & opens by default if anything needs user) ───
    const auditStart = performance.now();
    upsertStep(runId, {
      id: 'auditor',
      status: 'working',
      elapsedMs: null,
    });

    const audit = auditMissionEntries({
      entries: collectedEntries,
      billingMonthDetected,
      listenerMissingCount,
      listenerOffline,
      billHasLowConfidence,
      billReadFailed,
      confirmBillPhoto: hasPhoto,
      confirmVoiceTranscript: params.mode === 'audio',
      isDemoScenario: params.mode === 'demo',
    });
    const auditElapsed = performance.now() - auditStart;

    if (audit.needsUser) {
      setAuditorRows(
        entriesToAuditorDraftRows(collectedEntries, audit.flaggedRowIndices),
      );
      upsertStep(runId, {
        id: 'auditor',
        status: 'needs_you',
        elapsedMs: auditElapsed,
        auditIssues: audit.issues,
        summaryText: audit.issues
          .map((code) => t.mission.auditorIssues[code])
          .join(' '),
      });
      setIsPipelineRunning(false);
      return;
    }

    const periodLabel = `${t.months[reportMonthRef.current]} ${reportYearRef.current}`;
    upsertStep(runId, {
      id: 'auditor',
      status: 'done',
      elapsedMs: auditElapsed,
      summaryText: formatTemplate(t.mission.auditorPassedTemplate, {
        count: collectedEntries.length,
        label: periodLabel,
      }),
    });

    await runFromCalculator(
      runId,
      collectedEntries,
      params.demo?.id ?? null,
      params.mode === 'demo' || isSampleBillRun,
      priceHints,
      detectedSpokenLang,
    );
  };

  // User confirms edited rows in Auditor -> resume Steps 4–7
  const handleConfirmAuditor = async () => {
    setAuditorError(null);
    const cleaned: EmissionEntryInput[] = [];

    for (const row of auditorRows) {
      const qty = Number(row.quantityText.trim());
      if (!Number.isFinite(qty) || qty <= 0 || qty > MAX_QUANTITY) {
        setAuditorError(t.mission.auditorValidationError);
        return;
      }
      cleaned.push({
        source: row.source,
        quantity: qty,
        unit: EMISSION_FACTORS[row.source].inputUnit,
        basis: row.basis,
      });
    }

    if (cleaned.length === 0) {
      setAuditorError(t.mission.auditorValidationError);
      return;
    }

    const runId = runIdRef.current;
    const confirmStart = performance.now();
    const periodLabel = `${t.months[reportMonth]} ${reportYear}`;

    upsertStep(runId, {
      id: 'auditor',
      status: 'done',
      elapsedMs: performance.now() - confirmStart,
      auditIssues: [],
      summaryText: formatTemplate(t.mission.auditorPassedTemplate, {
        count: cleaned.length,
        label: periodLabel,
      }),
    });

    await runFromCalculator(
      runId,
      cleaned,
      activeDemoId,
      activeDemoId !== null || usedSampleBill,
      billPriceHint,
      pendingSpokenLang,
    );
  };

  // Voice recording controls (Step 1)
  const stopVoiceRecording = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleToggleVoice = async () => {
    setInputError(null);
    if (isRecording) {
      stopVoiceRecording();
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setInputError(t.micUnsupportedBody);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const speechEndedAt = performance.now();
        const wallDurationSec =
          (speechEndedAt - recordingStartMsRef.current) / 1000;
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        const speechHandle = speechRecRef.current;
        speechRecRef.current = null;

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });

        void (async () => {
          const browserFallbackTranscript = speechHandle
            ? await speechHandle.stopAndGetTranscript()
            : '';

          if (
            blob.size === 0 ||
            wallDurationSec < MIN_RECORDING_DURATION_SECONDS
          ) {
            setInputError(t.mission.voiceNothingHeard);
            return;
          }

          try {
            const wav = await convertAudioBlobToWavBase64(blob);
            if (
              !wav.base64 ||
              wav.durationSeconds < MIN_RECORDING_DURATION_SECONDS
            ) {
              setInputError(t.mission.voiceNothingHeard);
              return;
            }
            await startMissionRun({
              mode: 'audio',
              audioBase64: wav.base64,
              audioMimeType: 'audio/wav',
              audioDurationSeconds: wav.durationSeconds,
              speechEndedAt,
              browserFallbackTranscript,
            });
          } catch {
            setInputError(t.mission.voiceNothingHeard);
          }
        })();
      };

      mediaRecorderRef.current = recorder;
      recordingStartMsRef.current = performance.now();
      recorder.start();
      speechRecRef.current = startParallelSpeechRecognition('hi-IN');
      setIsRecording(true);
      setRecordingSeconds(0);

      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev + 1 >= MAX_RECORDING_SECONDS) {
            stopVoiceRecording();
            return MAX_RECORDING_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setInputError(t.micDeniedBody);
    }
  };

  // Photo of bill handler -> immediately launches Step 2
  const handleSelectBillFile = async (file: File | null) => {
    if (!file) return;
    setInputError(null);
    const check = await validateAndResizeBillImage(file);
    if (!check.ok) {
      setInputError(
        check.reason === 'TOO_LARGE'
          ? t.billPhotoTooLarge
          : t.billPhotoInvalidType,
      );
      return;
    }
    await startMissionRun({
      mode: textInput.trim() ? 'text' : 'photo',
      text: textInput.trim() || undefined,
      photoFile: file,
    });
  };

  // Sample bill card tap -> draw PNG in browser with SAMPLE watermark and show preview
  const handleOpenSampleBill = async (kind: SampleBillKind) => {
    setInputError(null);
    setSampleBusyKind(kind);
    try {
      const generated = await generateSampleBillImage(kind);
      setSamplePreview(generated);
    } catch {
      setInputError(t.billPhotoReadFailed);
    } finally {
      setSampleBusyKind(null);
    }
  };

  // Download generated sample bill PNG so judges can save & upload via "Photo of bill"
  const handleDownloadSampleBill = async (
    kind: SampleBillKind,
    existing?: GeneratedSampleBill | null,
  ) => {
    setInputError(null);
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
      setInputError(t.billPhotoReadFailed);
    }
  };

  // Use previewed sample bill -> send through the REAL Bill Reader (Gemini Vision) flow
  const handleUseSampleBill = async () => {
    if (!samplePreview) return;
    const chosen = samplePreview;
    setSamplePreview(null);
    const file = new File([chosen.blob], chosen.filename, {
      type: 'image/png',
    });
    await startMissionRun({
      mode: 'photo',
      photoFile: file,
      sampleBillKind: chosen.kind,
    });
  };

  // Download sample CSV (columns: source, quantity, unit, month) with formula guard
  const handleDownloadSampleCsv = () => {
    const csv = buildSampleUploadCsv();
    triggerFileDownload(
      csv,
      'sample-factory-energy-nov-2026.csv',
      'text/csv;charset=utf-8',
    );
  };

  // Upload CSV or JSON file (columns: source, quantity, unit, month) with formula guard
  const handleSelectDataFile = async (file: File | null) => {
    if (!file) return;
    setInputError(null);
    if (file.size > MAX_DATA_FILE_BYTES) {
      setInputError(t.mission.uploadCsvJsonErrorTooLarge);
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseUploadedCsvOrJson(text, file.name);
      if (!parsed.ok) {
        setInputError(
          parsed.errorCode === 'NO_VALID_ROWS'
            ? t.mission.uploadCsvJsonErrorNoRows
            : t.mission.uploadCsvJsonErrorFormat,
        );
        return;
      }
      await startMissionRun({
        mode: 'file',
        fileEntries: parsed.entries,
        fileMonth: parsed.detectedMonth,
      });
    } catch {
      setInputError(t.mission.uploadCsvJsonErrorFormat);
    }
  };

  const handleSubmitText = () => {
    setInputError(null);
    if (!textInput.trim()) return;
    void startMissionRun({
      mode: 'text',
      text: textInput.trim(),
    });
  };

  const handleRunExampleSentence = (sentence: string) => {
    setInputError(null);
    setTextInput(sentence);
    void startMissionRun({
      mode: 'text',
      text: sentence,
    });
  };

  const handleStartOver = () => {
    runIdRef.current += 1;
    stopSpeaking();
    setTextInput('');
    setInputError(null);
    setAuditorError(null);
    setSteps([]);
    setAuditorRows([]);
    setMissionCalc(null);
    setMissionEntries([]);
    setWhatIfActions([]);
    setUserPriceText({});
    setActiveDemoId(null);
    setUsedSampleBill(false);
    setPlanSavedToast(false);
    setIsPipelineRunning(false);
    setActiveStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 3 What-If handlers
  const handleToggleWhatIfAction = (id: string) => {
    setPlanSavedToast(false);
    setWhatIfActions((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  };

  const handleChangeWhatIfPercent = (id: string, nextPercent: number) => {
    setPlanSavedToast(false);
    const clamped = Math.max(0, Math.min(30, Math.round(nextPercent)));
    setWhatIfActions((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              percentReduction: clamped,
              enabled: clamped > 0 ? true : item.enabled,
            }
          : item,
      ),
    );
  };

  const handleRemoveWhatIfAction = (id: string) => {
    setPlanSavedToast(false);
    setWhatIfActions((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddCustomAction = () => {
    const trimmed = customName.trim();
    if (!trimmed) {
      setCustomError(t.mission.step3AddOwnNameError);
      return;
    }
    setCustomError(null);
    setPlanSavedToast(false);
    const newItem: WhatIfActionItem = {
      id: makeCustomActionId(),
      title: trimmed.slice(0, 90),
      source: customSource,
      percentReduction: Math.max(1, Math.min(30, Math.round(customPercent))),
      enabled: true,
      isSolar: false,
      isCustom: true,
    };
    setWhatIfActions((prev) => [...prev, newItem]);
    setCustomName('');
    setCustomPercent(10);
    setShowAddOwnForm(false);
  };

  const handleSaveMyPlan = () => {
    if (!missionCalc) return;
    const saved = saveMissionPlanToStorage({
      savedAt: new Date().toISOString(),
      entries: missionEntries,
      actions: whatIfActions,
      userPrices: parsedUserPrices,
    });
    if (saved) {
      setPlanSavedToast(true);
    }
  };

  const handleDownloadCsv = () => {
    if (!missionCalc || !liveWhatIf) return;
    const csv = buildPlanCsv({
      planResult: liveWhatIf.combinedPlan,
      describeScenario: (sc) => {
        const match = whatIfActions.find((a) => a.id === sc.id);
        return match ? match.title : t.sources[sc.targetSource];
      },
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
    triggerFileDownload(
      `\uFEFF${csv}`,
      `greenawaaz-plan-${reportYear}-${reportMonth}.csv`,
      'text/csv;charset=utf-8',
    );
  };

  // Consume external triggers initiated from the More full screens (Sample bills / Upload CSV or JSON)
  const lastExternalRunIdRef = useRef<number | null>(null);
  const startMissionRunRef = useRef(startMissionRun);
  startMissionRunRef.current = startMissionRun;
  useEffect(() => {
    if (!externalRunRequest) return;
    if (lastExternalRunIdRef.current === externalRunRequest.id) return;
    lastExternalRunIdRef.current = externalRunRequest.id;
    onConsumeExternalRun?.();

    if (externalRunRequest.kind === 'sample_bill') {
      const file = new File(
        [externalRunRequest.bill.blob],
        externalRunRequest.bill.filename,
        { type: 'image/png' },
      );
      void startMissionRunRef.current({
        mode: 'photo',
        photoFile: file,
        sampleBillKind: externalRunRequest.bill.kind,
      });
    } else if (externalRunRequest.kind === 'demo_factory') {
      void startMissionRunRef.current({
        mode: 'demo',
        demo: externalRunRequest.demo,
      });
    } else if (externalRunRequest.kind === 'data_file') {
      void startMissionRunRef.current({
        mode: 'file',
        fileEntries: externalRunRequest.entries,
        fileMonth: externalRunRequest.detectedMonth,
      });
    }
  }, [externalRunRequest, onConsumeExternalRun]);

  // Map What-If action IDs to their plain-language titles for My Plan, Buyer Report, Quote Prefill & Green Points
  const customActionTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const action of whatIfActions) {
      map.set(action.id, action.title);
    }
    return map;
  }, [whatIfActions]);

  const activeWhatIfRows = useMemo(
    () =>
      (liveWhatIf?.rows ?? []).filter(
        (r) => r.action.enabled && r.action.percentReduction > 0,
      ),
    [liveWhatIf],
  );

  // Vendors matched to the switched-on plan actions (plus tree partner if trees pledged)
  const matchedPlanVendors = useMemo(
    () =>
      matchVendorsToPlan(
        vendors,
        liveWhatIf?.combinedPlan.scenarios ?? [],
        treePledges,
      ),
    [vendors, liveWhatIf, treePledges],
  );

  const openStep3QuoteModal = (
    vendor: MarketplaceVendor,
    linkedScenario?: EvaluatedScenario,
  ) => {
    setIsVendorJoinOpen(false);
    setVendorSectionToast(null);
    const planScenarios = liveWhatIf?.combinedPlan.scenarios ?? [];
    const targetScenario = linkedScenario ?? planScenarios[0];
    let message: string;
    if (targetScenario) {
      const title = describeEvaluatedScenarioTitle(
        targetScenario,
        lang,
        t,
        customActionTitleMap,
      );
      const kg = formatNumber(
        Math.max(0, targetScenario.emissionsAvoidedKg),
        lang,
        0,
      );
      message = formatTemplate(t.marketplaceQuotePrefillWithPlanTemplate, {
        title,
        kg,
      });
    } else {
      message = formatTemplate(t.marketplaceQuotePrefillGenericTemplate, {
        label: t.marketplaceVendorCategories[vendor.category],
      });
    }
    setQuoteModalState({ vendor, message });
  };

  const handleDownloadResultsCsv = () => {
    if (!missionCalc) return;
    const periodLabel = `${t.months[reportMonth]} ${reportYear}`;
    const csv = buildResultsCsv({
      result: missionCalc,
      factoryName,
      periodLabel,
      sourceLabel: (src) => t.sources[src],
      unitLabel: (unit) => t.units[unit],
    });
    triggerFileDownload(
      csv,
      `greenawaaz-results-${reportYear}-${reportMonth}.csv`,
      'text/csv;charset=utf-8',
    );
  };

  const handleDownloadResultsJson = () => {
    if (!missionCalc) return;
    const periodLabel = `${t.months[reportMonth]} ${reportYear}`;
    const json = buildResultsJson({
      result: missionCalc,
      planResult: liveWhatIf?.combinedPlan ?? null,
      factoryName,
      periodLabel,
    });
    triggerFileDownload(
      json,
      `greenawaaz-results-${reportYear}-${reportMonth}.json`,
      'application/json;charset=utf-8',
    );
  };

  const hasStartedRun = steps.length > 0;
  const hasFinishedPlan = Boolean(missionCalc && liveWhatIf);
  const activeFactorySources = useMemo<EmissionSourceId[]>(() => {
    if (!missionCalc) return [];
    return missionCalc.bySource
      .filter((s) => s.kgCo2e > 0)
      .map((s) => s.source);
  }, [missionCalc]);

  const stepItems: ReadonlyArray<{
    num: MissionStepNumber;
    label: string;
    enabled: boolean;
    completed: boolean;
  }> = [
    {
      num: 1,
      label: t.mission.step1Label,
      enabled: true,
      completed: hasStartedRun && activeStep > 1,
    },
    {
      num: 2,
      label: t.mission.step2Label,
      enabled: hasStartedRun,
      completed: hasFinishedPlan && activeStep > 2,
    },
    {
      num: 3,
      label: t.mission.step3Label,
      enabled: hasFinishedPlan,
      completed: false,
    },
  ];

  const afterBarWidthPercent =
    liveWhatIf && liveWhatIf.beforeKg > 0
      ? Math.max(
          0,
          Math.min(100, (liveWhatIf.afterKg / liveWhatIf.beforeKg) * 100),
        )
      : 100;

  return (
    <div className="space-y-6">
      {/* Visible 3-Step Bar at the Top */}
      <nav
        aria-label={t.mission.stepBarLabel}
        className="rounded-2xl border border-[#E6DFCE] bg-white p-1.5 print:hidden"
      >
        <ol className="grid grid-cols-3 gap-1.5">
          {stepItems.map((step) => {
            const isCurrent = activeStep === step.num;
            return (
              <li key={step.num}>
                <button
                  type="button"
                  disabled={!step.enabled}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => {
                    if (step.enabled) setActiveStep(step.num);
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-2.5 py-2 text-sm sm:text-base font-extrabold transition-colors ${
                    isCurrent
                      ? 'bg-[#14532D] text-white'
                      : step.enabled
                        ? 'text-[#17261C] hover:bg-[#F3EFE4]'
                        : 'cursor-not-allowed text-[#7C8B81]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                      isCurrent
                        ? 'bg-white text-[#14532D]'
                        : step.completed
                          ? 'bg-[#DCFCE7] text-[#14532D]'
                          : 'bg-[#ECE6D8] text-[#46594C]'
                    }`}
                  >
                    {step.completed ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      step.num
                    )}
                  </span>
                  <span className="truncate">{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* ══════════════════════ STEP 1: TELL US ══════════════════════ */}
      {activeStep === 1 && (
        <section
          aria-labelledby="step1-heading"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingBill(true);
          }}
          onDragLeave={() => setIsDraggingBill(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingBill(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) {
              void handleSelectBillFile(dropped);
            }
          }}
          className={`rounded-3xl border bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] transition-colors space-y-6 ${
            isDraggingBill ? 'border-[#15803D] bg-[#F2FBF4]' : 'border-[#E6DFCE]'
          }`}
        >
          <h1
            id="step1-heading"
            className="max-w-2xl text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#17261C] [text-wrap:balance]"
          >
            {t.mission.step1Heading}
          </h1>

          {/* Text Box + Go Submit */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmitText();
                }
              }}
              placeholder={t.mission.inputPlaceholder}
              aria-label={t.mission.step1Heading}
              className="min-h-[56px] flex-1 rounded-2xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 py-3 text-base font-medium text-[#17261C] placeholder:text-[#5E7164] focus:border-[#14532D] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={!textInput.trim()}
              onClick={handleSubmitText}
              className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-7 text-base font-extrabold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
              <span>{t.mission.step1GoButton}</span>
            </button>
          </div>

          {/* Mic Button + Photo of Bill Button */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleToggleVoice()}
              className={`inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl px-5 text-base font-extrabold transition-colors ${
                isRecording
                  ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'bg-[#ECF7EE] text-[#14532D] border border-[#B8DEC0] hover:bg-[#DCFCE7]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {t.mission.stopTalkButton} ({recordingSeconds}s)
                  </span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>{t.mission.talkButton}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => billFileInputRef.current?.click()}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl border border-[#CFC7B5] bg-white px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
            >
              <Camera className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
              <span>{t.mission.photoButton}</span>
            </button>

            <input
              ref={billFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              capture="environment"
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null;
                e.target.value = '';
                void handleSelectBillFile(chosen);
              }}
              className="hidden"
            />
          </div>

          {/* Input Error Banner (visible right below Talk & Photo buttons) */}
          {inputError && (
            <p
              role="alert"
              className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-base font-bold text-[#B91C1C]"
            >
              {inputError}
            </p>
          )}

          {/* Live Listening Helper: rotating example sentence while mic is active */}
          {isRecording && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-[#B91C1C]/35 bg-[#FEF2F2] p-4 sm:p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-2 text-base font-extrabold text-[#991B1B]">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-[#DC2626] animate-pulse"
                    aria-hidden="true"
                  />
                  <span>{t.mission.listeningSayLikeHeading}</span>
                </p>
                <span className="rounded-lg bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#991B1B] border border-[#FECACA]">
                  {
                    t.mission.exampleLangLabels[
                      TRY_SAYING_EXAMPLES[listeningExampleIdx].langKey
                    ]
                  }
                </span>
              </div>
              <p className="text-lg font-extrabold leading-snug text-[#17261C]">
                “{TRY_SAYING_EXAMPLES[listeningExampleIdx].text}”
              </p>
            </div>
          )}

          {/* What can I say? / Try saying — 4 tappable 48px+ chips with language labels & Speak this hint */}
          <div className="space-y-3 rounded-2xl border border-[#DCE8DD] bg-[#F7FBF7] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold text-[#15803D]">
                  {t.mission.whatCanISayBadge}
                </p>
                <h2 className="text-lg font-extrabold text-[#17261C]">
                  {t.mission.trySayingHeading}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {TRY_SAYING_EXAMPLES.map((example) => (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => handleRunExampleSentence(example.text)}
                  className="flex min-h-[48px] w-full flex-col items-start gap-1.5 rounded-2xl border border-[#CFE4C9] bg-white px-4 py-3 text-left transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="rounded-md bg-[#ECF7EE] px-2 py-0.5 text-xs font-extrabold text-[#14532D]">
                      {t.mission.exampleLangLabels[example.langKey]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#46594C]">
                      <Mic className="h-3.5 w-3.5 text-[#14532D]" aria-hidden="true" />
                      <span>{t.mission.speakThisHint}</span>
                    </span>
                  </span>
                  <span className="text-base font-bold leading-snug text-[#17261C]">
                    “{example.text}”
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* No bill handy? Try a sample — two side-by-side cards even on a phone */}
          <div className="space-y-3 border-t border-[#EFECE3] pt-5">
            <p className="text-base font-extrabold text-[#17261C]">
              {t.mission.sampleSectionHeading}
            </p>

            <div className="grid grid-cols-2 gap-3">
              {/* Electricity Sample Bill Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DFD7C5] bg-[#FAF7F0]">
                <button
                  type="button"
                  disabled={sampleBusyKind !== null}
                  onClick={() => void handleOpenSampleBill('electricity')}
                  className="flex min-h-[76px] w-full flex-col items-start gap-1.5 p-3.5 text-left transition-colors hover:bg-[#ECF7EE] disabled:opacity-60"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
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
                  className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border-t border-[#E6DFCE] bg-white px-2.5 py-2 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#F2F9F3]"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {t.mission.downloadSampleBillLink}
                  </span>
                </button>
              </div>

              {/* Diesel Sample Invoice Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DFD7C5] bg-[#FAF7F0]">
                <button
                  type="button"
                  disabled={sampleBusyKind !== null}
                  onClick={() => void handleOpenSampleBill('diesel')}
                  className="flex min-h-[76px] w-full flex-col items-start gap-1.5 p-3.5 text-left transition-colors hover:bg-[#ECF7EE] disabled:opacity-60"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#C2410C]">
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
                  className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border-t border-[#E6DFCE] bg-white px-2.5 py-2 text-sm font-bold text-[#14532D] transition-colors hover:bg-[#F2F9F3]"
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {t.mission.downloadSampleBillLink}
                  </span>
                </button>
              </div>
            </div>

            {/* Sample CSV Download Link + Upload CSV or JSON Button */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => dataFileInputRef.current?.click()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CFC7B5] bg-white px-4 text-base font-bold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
              >
                <Upload className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                <span>{t.mission.uploadCsvJsonButton}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex min-h-[48px] items-center gap-1.5 px-2 text-base font-bold text-[#14532D] underline decoration-[#14532D]/40 underline-offset-4 hover:decoration-[#14532D]"
              >
                <FileSpreadsheet className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.downloadSampleCsvLink}</span>
              </button>

              <input
                ref={dataFileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  void handleSelectDataFile(chosen);
                }}
                className="hidden"
              />
            </div>
          </div>

          {/* Three Demo Chips */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#EFECE3] pt-4">
            {DEMO_SCENARIOS.map((demo) => {
              const info = t.sampleMeta[demo.id];
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => void startMissionRun({ mode: 'demo', demo })}
                  className="inline-flex min-h-[48px] items-center rounded-xl border border-[#D6CEBC] bg-[#FAF7F0] px-4 py-2 text-base font-bold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
                >
                  {info.name}
                </button>
              );
            })}
          </div>

          {/* Readable Step 1 Asterisk Footnote */}
          <p className="border-t border-[#EFECE3] pt-3 text-sm font-medium text-[#2C3B31]">
            {t.mission.sampleBillFootnote}
          </p>
        </section>
      )}

      {/* ══════════════════════ STEP 2: OUR AGENTS WORK ══════════════════════ */}
      {activeStep === 2 && (
        <section aria-labelledby="step2-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1
              id="step2-heading"
              className="text-2xl font-extrabold text-[#17261C]"
            >
              {t.mission.step2Heading}
            </h1>
            <p className="text-base font-medium text-[#46594C]">
              {t.mission.step2TapToExpandHint}
            </p>
          </div>

          <div className="space-y-2.5">
            {steps.map((step, idx) => {
              const displayIndex = idx + 1;
              return (
                <AgentCard
                  key={step.id}
                  id={step.id}
                  displayIndex={displayIndex}
                  status={step.status}
                  elapsedMs={step.elapsedMs}
                  offlineMode={step.offlineMode}
                  technicalDetails={step.technicalDetails}
                  summaryText={step.summaryText}
                  extraHeaderNote={
                    step.id === 'calculator'
                      ? t.mission.calculatorNoAiBadge
                      : undefined
                  }
                  defaultOpen={step.status === 'needs_you'}
                  lang={lang}
                  t={t}
                >
                  {/* Listener transcript preview inside expanded row */}
                  {step.id === 'listener' && step.transcript && (
                    <p className="rounded-xl border border-[#DCE8DD] bg-[#F7FBF7] px-3.5 py-2.5 text-base font-semibold text-[#17261C]">
                      {formatTemplate(t.mission.listenerTranscriptTemplate, {
                        label: step.transcript,
                      })}
                    </p>
                  )}

                  {/* Bill Reader details */}
                  {step.id === 'bill_reader' &&
                    step.billData &&
                    !step.billReadFailed &&
                    step.billData.amountInr.value !== null && (
                      <p className="text-base font-bold text-[#075985]">
                        {formatTemplate(t.mission.billReaderAmountTemplate, {
                          amount: formatNumber(
                            step.billData.amountInr.value,
                            lang,
                            0,
                          ),
                        })}
                      </p>
                    )}

                  {/* Auditor editable confirm panel (OPEN by default when Needs you) */}
                  {step.id === 'auditor' && step.status === 'needs_you' && (
                    <div className="space-y-4 pt-1">
                      {/* Editable voice transcript text box so the owner can fix speech mistakes before Calculator runs */}
                      {showVoiceTranscriptBox && (
                        <div className="space-y-2 rounded-2xl border border-[#CFE4C9] bg-white p-3.5">
                          <label
                            htmlFor="voice-transcript-edit"
                            className="block text-sm font-extrabold text-[#14532D]"
                          >
                            {t.mission.voiceTranscriptLabel}
                          </label>
                          <div className="flex flex-col gap-2.5 sm:flex-row">
                            <input
                              id="voice-transcript-edit"
                              type="text"
                              value={textInput}
                              onChange={(e) => setTextInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && textInput.trim()) {
                                  e.preventDefault();
                                  void startMissionRun({
                                    mode: 'text',
                                    text: textInput.trim(),
                                  });
                                }
                              }}
                              placeholder={t.mission.inputPlaceholder}
                              className="min-h-[48px] flex-1 rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-3.5 py-2 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={!textInput.trim()}
                              onClick={() =>
                                void startMissionRun({
                                  mode: 'text',
                                  text: textInput.trim(),
                                })
                              }
                              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#14532D] bg-[#ECF7EE] px-4 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                            >
                              {t.mission.voiceReReadButton}
                            </button>
                          </div>
                        </div>
                      )}
                      {/* When no numbers were found, show tappable example chips right away */}
                      {step.auditIssues?.includes('no_entries') && (
                        <div className="space-y-2.5 rounded-2xl border border-[#CFE4C9] bg-white p-4">
                          <p className="text-base font-extrabold text-[#14532D]">
                            {t.mission.noNumbersTryExamplesHeading}
                          </p>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {TRY_SAYING_EXAMPLES.map((example) => (
                              <button
                                key={`fallback-${example.id}`}
                                type="button"
                                onClick={() =>
                                  handleRunExampleSentence(example.text)
                                }
                                className="flex min-h-[48px] w-full flex-col items-start gap-1.5 rounded-xl border border-[#CFE4C9] bg-[#FAF7F0] px-3.5 py-2.5 text-left transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
                              >
                                <span className="flex w-full items-center justify-between gap-2">
                                  <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 text-xs font-extrabold text-[#14532D]">
                                    {
                                      t.mission.exampleLangLabels[
                                        example.langKey
                                      ]
                                    }
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#46594C]">
                                    <Mic
                                      className="h-3.5 w-3.5 text-[#14532D]"
                                      aria-hidden="true"
                                    />
                                    <span>{t.mission.speakThisHint}</span>
                                  </span>
                                </span>
                                <span className="text-base font-bold leading-snug text-[#17261C]">
                                  “{example.text}”
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-3">
                        {auditorRows.map((row, rowIdx) => (
                          <div
                            key={row.id}
                            className={`grid grid-cols-1 gap-2.5 rounded-xl border p-3 sm:grid-cols-12 ${
                              row.flagged
                                ? 'border-[#F59E0B] bg-white'
                                : 'border-[#E5DEC9] bg-white'
                            }`}
                          >
                            <div className="sm:col-span-5">
                              <select
                                aria-label={t.sourceLabel}
                                value={row.source}
                                onChange={(e) => {
                                  const nextSource = e.target
                                    .value as EmissionSourceId;
                                  setAuditorRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            source: nextSource,
                                            unit: EMISSION_FACTORS[nextSource]
                                              .inputUnit,
                                          }
                                        : r,
                                    ),
                                  );
                                }}
                                className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-3 text-base font-bold text-[#17261C]"
                              >
                                {SUPPORTED_SOURCES.map((src) => (
                                  <option key={src} value={src}>
                                    {t.sources[src]}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-4">
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="any"
                                value={row.quantityText}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAuditorRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? {
                                            ...r,
                                            quantityText: val,
                                            flagged: false,
                                          }
                                        : r,
                                    ),
                                  );
                                }}
                                placeholder={t.quantityLabel}
                                aria-label={t.quantityLabel}
                                className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-3 text-base font-mono font-bold text-[#17261C]"
                              />
                            </div>

                            <div className="flex items-center justify-between gap-2 sm:col-span-3">
                              <span className="text-base font-bold text-[#46594C]">
                                {t.units[row.unit]}
                              </span>
                              {auditorRows.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={formatTemplate(
                                    t.removeRowAriaTemplate,
                                    { index: rowIdx + 1 },
                                  )}
                                  onClick={() =>
                                    setAuditorRows((prev) =>
                                      prev.filter((r) => r.id !== row.id),
                                    )
                                  }
                                  className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E5DEC9] text-[#526558] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                                >
                                  <Trash2
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Billing month + year */}
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-sm font-bold text-[#374B3E]">
                            {t.mission.auditorMonthLabel}
                          </span>
                          <select
                            value={reportMonth}
                            onChange={(e) =>
                              onReportMonthChange(e.target.value as MonthKey)
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-white px-3 text-base font-bold text-[#17261C]"
                          >
                            {MONTH_KEYS.map((mk) => (
                              <option key={mk} value={mk}>
                                {t.months[mk]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-sm font-bold text-[#374B3E]">
                            {t.mission.auditorYearLabel}
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={reportYear}
                            onChange={(e) =>
                              onReportYearChange(e.target.value.slice(0, 4))
                            }
                            className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-white px-3 text-base font-mono font-bold text-[#17261C]"
                          />
                        </label>
                      </div>

                      {auditorError && (
                        <p
                          role="alert"
                          className="text-base font-bold text-[#B91C1C]"
                        >
                          {auditorError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleConfirmAuditor()}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#14532D] px-6 text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
                        >
                          <Check className="h-5 w-5" aria-hidden="true" />
                          <span>{t.mission.auditorConfirmButton}</span>
                        </button>

                        {auditorRows.length < MAX_ENTRIES && (
                          <button
                            type="button"
                            onClick={() =>
                              setAuditorRows((prev) => [
                                ...prev,
                                {
                                  id: `audit-row-${Date.now()}-${prev.length + 1}`,
                                  source: 'diesel',
                                  quantityText: '',
                                  unit: EMISSION_FACTORS.diesel.inputUnit,
                                  basis: 'measured' as DataBasis,
                                  label: '',
                                },
                              ])
                            }
                            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#CFC7B5] bg-white px-4 text-base font-bold text-[#17261C] hover:border-[#14532D]"
                          >
                            <Plus className="h-5 w-5" aria-hidden="true" />
                            <span>{t.mission.auditorAddRowButton}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </AgentCard>
              );
            })}
          </div>

          {hasFinishedPlan && !isPipelineRunning && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setActiveStep(3)}
                className="inline-flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#14532D] px-6 text-base font-extrabold text-white transition-colors hover:bg-[#166534] sm:w-auto"
              >
                {t.mission.step2ViewPlanButton}
              </button>
            </div>
          )}
        </section>
      )}

      {/* ══════════════════════ STEP 3: YOUR PLAN ══════════════════════ */}
      {activeStep === 3 && missionCalc && liveWhatIf && (
        <section aria-labelledby="step3-total-heading" className="space-y-6">
          {/* Total Carbon First (Big Number: Tonnes + kg) */}
          <div className="rounded-3xl border border-[#D4E6D6] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:hidden">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <p
                  id="step3-total-heading"
                  className="text-base font-bold text-[#374B3E]"
                >
                  {t.mission.step3TotalHeading}
                </p>
                <p className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14532D] tabular-nums">
                  {formatNumber(missionCalc.totalTonnesCo2e, lang, 2)}{' '}
                  <span className="font-sans text-2xl sm:text-3xl font-extrabold">
                    {t.donutChartShortUnit}*
                  </span>
                </p>
                <p className="font-mono text-lg font-bold text-[#374B3E] tabular-nums">
                  {formatTemplate(t.mission.step3TonnesKgTemplate, {
                    kg: formatNumber(missionCalc.totalKgCo2e, lang, 0),
                  })}
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartOver}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-[#FAF7F0] px-4 text-base font-bold text-[#17261C] hover:border-[#14532D] hover:bg-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t.mission.step3StartAgainButton}</span>
              </button>
            </div>

            {/* Clean source breakdown lines */}
            <div className="divide-y divide-[#EFECE3] border-t border-[#EFECE3] pt-2">
              {missionCalc.bySource.map((src) => (
                <div
                  key={src.source}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-base"
                >
                  <div className="flex items-center gap-1.5 font-bold text-[#17261C]">
                    <span>{t.sources[src.source]}</span>
                    {src.needsReview && (
                      <span
                        className="font-extrabold text-[#D97706]"
                        aria-hidden="true"
                      >
                        *
                      </span>
                    )}
                    <span className="font-normal text-[#46594C]">
                      · {formatNumber(src.totalQuantity, lang, 0)}{' '}
                      {t.units[src.unit]}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-[#17261C] tabular-nums">
                    {formatNumber(src.kgCo2e, lang, 0)} kg ({src.sharePercent}%)
                  </div>
                </div>
              ))}
            </div>

            {/* Prominent Create Detailed Report + Generate Certificate CTAs */}
            <div className="grid grid-cols-1 gap-3 border-t border-[#EFECE3] pt-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={onOpenDetailedReport}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#14532D] px-5 text-base font-extrabold text-white shadow-[0_6px_18px_rgba(20,83,45,0.22)] transition-colors hover:bg-[#166534]"
              >
                <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.step3CreateDetailedReportButton}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCertificate}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-[#14532D] bg-[#ECF7EE] px-5 text-base font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7]"
              >
                <Award className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.step3GenerateCertificateButton}</span>
              </button>
            </div>
          </div>

          {/* Inline "What if?" Planner (Always Visible) */}
          <div className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-6 print:hidden">
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-[#17261C]">
                {t.mission.step3WhatIfHeading}
              </h2>
              <p className="text-base text-[#374B3E]">
                {t.mission.step3WhatIfSubtitle}
              </p>
            </div>

            {/* Live Before vs After Two-Bar Visual */}
            <div className="rounded-2xl border border-[#E2ECE3] bg-[#F7FBF7] p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {liveWhatIf.savedKg > 0 ? (
                  <p className="text-2xl font-extrabold text-[#14532D] tabular-nums">
                    {formatTemplate(t.mission.step3PercentDropTemplate, {
                      percent: formatNumber(liveWhatIf.percentDrop, lang, 1),
                    })}
                  </p>
                ) : (
                  <p className="text-base font-bold text-[#46594C]">
                    {t.mission.step3NoDropYet}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base font-extrabold text-[#14532D] tabular-nums">
                  <span>
                    {formatTemplate(t.mission.step3TotalKgSavedTemplate, {
                      kg: formatNumber(liveWhatIf.savedKg, lang, 0),
                    })}
                  </span>
                  {liveWhatIf.totalRupeesSaved !== null && (
                    <span>
                      ·{' '}
                      {formatTemplate(t.mission.step3TotalRupeesSavedTemplate, {
                        amount: formatNumber(
                          liveWhatIf.totalRupeesSaved,
                          lang,
                          0,
                        ),
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* Two Bars: Before and After */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-base font-bold text-[#17261C]">
                    <span>{t.mission.step3BeforeLabel}</span>
                    <span className="font-mono tabular-nums">
                      {formatNumber(liveWhatIf.beforeTonnes, lang, 2)}{' '}
                      {t.donutChartShortUnit}* (
                      {formatNumber(liveWhatIf.beforeKg, lang, 0)} kg)
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-[#E5DEC9]">
                    <div
                      className="h-full w-full rounded-full bg-[#64748B]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-base font-extrabold text-[#14532D]">
                    <span>{t.mission.step3AfterLabel}</span>
                    <span className="font-mono tabular-nums">
                      {formatNumber(liveWhatIf.afterTonnes, lang, 2)}{' '}
                      {t.donutChartShortUnit}* (
                      {formatNumber(liveWhatIf.afterKg, lang, 0)} kg)
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-[#E2ECE3]">
                    <div
                      className="h-full rounded-full bg-[#15803D] transition-[width] duration-150 motion-reduce:transition-none"
                      style={{
                        width: `${liveWhatIf.afterKg > 0 ? Math.max(4, afterBarWidthPercent) : 0}%`,
                      }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Editable What-If Action Rows (Gemini Suggestions + User Actions) */}
            <div className="space-y-4">
              {liveWhatIf.rows.map((row) => {
                const { action } = row;
                const sliderId = `whatif-slider-${action.id}`;
                return (
                  <div
                    key={action.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition-colors space-y-3.5 ${
                      action.enabled
                        ? 'border-[#CFE4C9] bg-[#FCFDFC]'
                        : 'border-[#E6DFCE] bg-[#FAF7F0]/70 opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-base sm:text-lg font-extrabold leading-snug text-[#17261C]">
                          {action.title}
                        </p>
                        <p className="text-base font-medium text-[#46594C]">
                          <span>{t.sources[action.source]}</span>
                          {row.hasNeedsReviewFactor && (
                            <span
                              className="font-extrabold text-[#D97706]"
                              aria-hidden="true"
                            >
                              *
                            </span>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span>
                            {action.isCustom
                              ? t.mission.step3YourActionTag
                              : t.mission.step3GeminiTag}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={action.enabled}
                          onClick={() => handleToggleWhatIfAction(action.id)}
                          className={`inline-flex min-h-[48px] min-w-[76px] items-center justify-center rounded-xl px-3.5 text-base font-extrabold transition-colors ${
                            action.enabled
                              ? 'bg-[#14532D] text-white hover:bg-[#166534]'
                              : 'border border-[#CFC7B5] bg-white text-[#46594C] hover:border-[#14532D]'
                          }`}
                        >
                          {action.enabled
                            ? t.mission.step3ActionOnLabel
                            : t.mission.step3ActionOffLabel}
                        </button>

                        {action.isCustom && (
                          <button
                            type="button"
                            aria-label={t.mission.step3RemoveActionLabel}
                            onClick={() => handleRemoveWhatIfAction(action.id)}
                            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E5DEC9] bg-white text-[#526558] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-5 w-5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Slider: Reduce by X% (0-30%) */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <label
                          htmlFor={sliderId}
                          className="text-base font-extrabold text-[#17261C] tabular-nums"
                        >
                          {formatTemplate(t.mission.step3ReduceByTemplate, {
                            percent: action.percentReduction,
                          })}
                        </label>

                        <div className="flex flex-wrap items-center gap-x-3 text-base font-bold text-[#14532D] tabular-nums">
                          <span>
                            {formatTemplate(t.mission.step3RowKgSavedTemplate, {
                              kg: formatNumber(row.kgSaved, lang, 0),
                            })}
                          </span>
                          {row.rupeesSaved !== null && (
                            <span>
                              ·{' '}
                              {formatTemplate(
                                t.mission.step3RowRupeesSavedTemplate,
                                {
                                  amount: formatNumber(
                                    row.rupeesSaved,
                                    lang,
                                    0,
                                  ),
                                },
                              )}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex min-h-[48px] items-center gap-3">
                        <span className="font-mono text-sm font-bold text-[#526558]">
                          0%
                        </span>
                        <input
                          id={sliderId}
                          type="range"
                          min={0}
                          max={30}
                          step={1}
                          value={action.percentReduction}
                          onChange={(e) =>
                            handleChangeWhatIfPercent(
                              action.id,
                              Number(e.target.value),
                            )
                          }
                          className="h-3 w-full cursor-pointer accent-[#14532D]"
                        />
                        <span className="font-mono text-sm font-bold text-[#526558]">
                          30%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional Price Inputs (so user sees ₹ saved when they enter their price) */}
            {activeFactorySources.length > 0 && (
              <div className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-4 sm:p-5 space-y-3">
                <p className="text-base font-extrabold text-[#17261C]">
                  {t.mission.step3PriceSectionLabel}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeFactorySources.map((src) => {
                    const unit = EMISSION_FACTORS[src].inputUnit;
                    return (
                      <label key={src} className="block space-y-1">
                        <span className="text-sm font-bold text-[#374B3E]">
                          {formatTemplate(t.mission.step3PricePerUnitTemplate, {
                            source: t.sources[src],
                            unit: t.units[unit],
                          })}
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={userPriceText[src] ?? ''}
                          onChange={(e) => {
                            setPlanSavedToast(false);
                            setUserPriceText((prev) => ({
                              ...prev,
                              [src]: e.target.value,
                            }));
                          }}
                          placeholder={t.mission.step3PricePlaceholder}
                          className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-white px-3.5 text-base font-mono font-bold text-[#17261C] placeholder:font-sans placeholder:font-normal placeholder:text-[#6B7E71]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Add Your Own "What if?" Action */}
            <div className="border-t border-[#EFECE3] pt-4">
              {!showAddOwnForm ? (
                <button
                  type="button"
                  onClick={() => setShowAddOwnForm(true)}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#CFC7B5] bg-white px-4 text-base font-extrabold text-[#14532D] transition-colors hover:border-[#14532D] hover:bg-[#F2F9F3]"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  <span>{t.mission.step3AddOwnButton}</span>
                </button>
              ) : (
                <div className="rounded-2xl border border-[#CFE4C9] bg-[#FAF7F0] p-4 sm:p-5 space-y-4">
                  <h3 className="text-lg font-extrabold text-[#17261C]">
                    {t.mission.step3AddOwnHeading}
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5">
                      <span className="text-base font-bold text-[#17261C]">
                        {t.mission.step3AddOwnSourceLabel}
                      </span>
                      <select
                        value={customSource}
                        onChange={(e) =>
                          setCustomSource(e.target.value as EmissionSourceId)
                        }
                        className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-white px-3.5 text-base font-bold text-[#17261C]"
                      >
                        {(activeFactorySources.length > 0
                          ? activeFactorySources
                          : SUPPORTED_SOURCES
                        ).map((src) => (
                          <option key={src} value={src}>
                            {t.sources[src]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-base font-bold text-[#17261C]">
                        {t.mission.step3AddOwnNameLabel}
                      </span>
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => {
                          setCustomError(null);
                          setCustomName(e.target.value);
                        }}
                        placeholder={t.mission.step3AddOwnNamePlaceholder}
                        className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-white px-3.5 text-base font-medium text-[#17261C] placeholder:text-[#6B7E71]"
                      />
                    </label>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="custom-whatif-percent"
                      className="text-base font-extrabold text-[#17261C] tabular-nums"
                    >
                      {t.mission.step3AddOwnPercentLabel}:{' '}
                      {formatTemplate(t.mission.step3ReduceByTemplate, {
                        percent: customPercent,
                      })}
                    </label>
                    <div className="flex min-h-[48px] items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[#526558]">
                        1%
                      </span>
                      <input
                        id="custom-whatif-percent"
                        type="range"
                        min={1}
                        max={30}
                        step={1}
                        value={customPercent}
                        onChange={(e) =>
                          setCustomPercent(Number(e.target.value))
                        }
                        className="h-3 w-full cursor-pointer accent-[#14532D]"
                      />
                      <span className="font-mono text-sm font-bold text-[#526558]">
                        30%
                      </span>
                    </div>
                  </div>

                  {customError && (
                    <p
                      role="alert"
                      className="text-base font-bold text-[#B91C1C]"
                    >
                      {customError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleAddCustomAction}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#14532D] px-5 text-base font-extrabold text-white hover:bg-[#166534]"
                    >
                      <Plus className="h-5 w-5" aria-hidden="true" />
                      <span>{t.mission.step3AddOwnSubmit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddOwnForm(false);
                        setCustomError(null);
                      }}
                      className="min-h-[48px] rounded-xl border border-[#CFC7B5] bg-white px-4 text-base font-bold text-[#374B3E] hover:border-[#17261C]"
                    >
                      {t.marketplaceQuoteCancelButton}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Required Note Under What-If Planner */}
            <p className="border-t border-[#EFECE3] pt-4 text-base font-bold text-[#17261C]">
              {t.mission.step3GeminiNote}
            </p>
          </div>

          {/* ─── CARD 1: MY PLAN ─── */}
          <section
            aria-labelledby="step3-my-plan-heading"
            className="rounded-3xl border border-[#CFE4C9] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:hidden"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2
                id="step3-my-plan-heading"
                className="text-2xl font-extrabold text-[#17261C]"
              >
                {t.mission.step3MyPlanHeading}
              </h2>
            </div>

            {activeWhatIfRows.length === 0 ? (
              <p className="rounded-2xl bg-[#FAF7F0] p-4 text-base font-medium text-[#46594C]">
                {t.mission.step3MyPlanEmpty}
              </p>
            ) : (
              <div className="space-y-4">
                <ul className="divide-y divide-[#EFECE3] rounded-2xl border border-[#E6DFCE] bg-[#FCFBF8] px-4">
                  {activeWhatIfRows.map((row) => (
                    <li
                      key={row.action.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-4"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <SourceIconBadge source={row.action.source} size="sm" />
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-base font-extrabold text-[#17261C] break-words">
                            {row.action.title}
                            {row.hasNeedsReviewFactor && (
                              <span
                                className="ml-0.5 text-[#D97706]"
                                aria-hidden="true"
                              >
                                *
                              </span>
                            )}
                          </p>
                          <p className="text-sm font-semibold text-[#46594C]">
                            {t.sources[row.action.source]} ·{' '}
                            {formatTemplate(t.mission.step3ReduceByTemplate, {
                              percent: row.action.percentReduction,
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0 space-y-0.5">
                        <p className="text-base font-extrabold text-[#14532D]">
                          {formatTemplate(t.mission.step3RowKgSavedTemplate, {
                            kg: formatNumber(row.kgSaved, lang, 0),
                          })}
                        </p>
                        {row.rupeesSaved !== null && (
                          <p className="text-sm font-bold text-[#15803D]">
                            {formatTemplate(
                              t.mission.step3RowRupeesSavedTemplate,
                              {
                                amount: formatNumber(row.rupeesSaved, lang, 0),
                              },
                            )}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Combined Total Box */}
                <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] px-5 py-4 space-y-1.5">
                  <p className="text-sm font-extrabold text-[#354E3D]">
                    {t.mission.step3MyPlanCombinedTotalLabel}
                  </p>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-2xl font-extrabold text-[#14532D] tabular-nums">
                      {formatTemplate(t.mission.step3TotalKgSavedTemplate, {
                        kg: formatNumber(liveWhatIf.savedKg, lang, 0),
                      })}
                    </span>
                    {liveWhatIf.totalRupeesSaved !== null && (
                      <span className="font-mono text-xl font-extrabold text-[#15803D] tabular-nums">
                        {formatTemplate(
                          t.mission.step3TotalRupeesSavedTemplate,
                          {
                            amount: formatNumber(
                              liveWhatIf.totalRupeesSaved,
                              lang,
                              0,
                            ),
                          },
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleSaveMyPlan}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
              >
                <Save className="h-5 w-5" aria-hidden="true" />
                <span>{t.mission.step3SavePlanButton}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-white px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
              >
                <Download className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                <span>{t.mission.step3DownloadCsvButton}</span>
              </button>
            </div>

            {planSavedToast && (
              <p
                role="status"
                className="text-base font-extrabold text-[#14532D]"
              >
                {t.mission.step3PlanSavedToast}
              </p>
            )}
          </section>

          {/* ─── CARD 2: VENDORS WHO CAN HELP* ─── */}
          <section
            aria-labelledby="step3-vendors-heading"
            className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:hidden"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                  <Store className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <h2
                    id="step3-vendors-heading"
                    className="text-2xl font-extrabold text-[#17261C]"
                  >
                    {t.mission.step3VendorsHeading}
                  </h2>
                  <p className="text-base text-[#374B3E]">
                    {t.mission.step3VendorsSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setVendorSectionToast(null);
                    setQuoteModalState(null);
                    setIsVendorJoinOpen(true);
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#166534] bg-[#F2F9F3] px-4 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white whitespace-nowrap"
                >
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.marketplaceAreYouVendorButton}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenMarketplaceFull}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#CFC7B5] bg-white px-4 text-sm font-bold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5] whitespace-nowrap"
                >
                  <span>{t.mission.step3VendorsBrowseAllButton}</span>
                </button>
              </div>
            </div>

            {vendorSectionToast && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-3 text-sm font-extrabold text-[#14532D]"
              >
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{vendorSectionToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVendorSectionToast(null)}
                  aria-label={t.marketplaceQuoteCancelButton}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#14532D] hover:bg-white/70"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {matchedPlanVendors.length === 0 ? (
              <p className="rounded-2xl bg-[#FAF7F0] p-4 text-base font-medium text-[#46594C]">
                {t.mission.step3VendorsEmpty}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {matchedPlanVendors.map((match) => {
                  const firstScenario =
                    match.matchedScenarioIds.length > 0
                      ? liveWhatIf.combinedPlan.scenarios.find(
                          (s) => s.id === match.matchedScenarioIds[0],
                        )
                      : undefined;
                  const badgeText = firstScenario
                    ? formatTemplate(t.marketplaceMatchesPlanTemplate, {
                        title: describeEvaluatedScenarioTitle(
                          firstScenario,
                          lang,
                          t,
                          customActionTitleMap,
                        ),
                      })
                    : t.marketplaceMatchesTreesLabel;

                  return (
                    <VendorCard
                      key={match.vendor.id}
                      vendor={match.vendor}
                      lang={lang}
                      t={t}
                      matchBadgeText={badgeText}
                      onRequestQuote={() =>
                        openStep3QuoteModal(match.vendor, firstScenario)
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* ─── CARD 3: PLANT TREES* & GREEN POINTS* ─── */}
          <section
            aria-labelledby="step3-trees-heading"
            className="rounded-3xl border border-[#E6DFCE] bg-[#FAF7F0]/70 p-5 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:hidden"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
                <Trees className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2
                id="step3-trees-heading"
                className="text-2xl font-extrabold text-[#17261C]"
              >
                {t.mission.step3PlantTreesHeading}
              </h2>
            </div>

            <TreeAndPointsSection
              lang={lang}
              t={t}
              treePledges={treePledges}
              greenPoints={greenPoints}
              onAddTreePledge={onAddTreePledge}
              onRemoveTreePledge={onRemoveTreePledge}
              customScenarioTitleMap={customActionTitleMap}
              idPrefix="step3"
            />
          </section>

          {/* ─── CARD 4: BUYER REPORT ─── */}
          <section
            aria-labelledby="step3-buyer-report-heading"
            className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:rounded-none print:border-0 print:p-0 print:shadow-none"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between print:hidden">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <h2
                    id="step3-buyer-report-heading"
                    className="text-2xl font-extrabold text-[#17261C]"
                  >
                    {t.mission.step3BuyerReportHeading}
                  </h2>
                  <p className="text-base text-[#374B3E]">
                    {t.mission.step3BuyerReportSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenDetailedReport}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 text-sm font-extrabold text-white transition-colors hover:bg-[#166534] whitespace-nowrap"
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.mission.step3CreateDetailedReportButton}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#14532D] bg-[#ECF7EE] px-4 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7] whitespace-nowrap"
                >
                  <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.mission.step3GenerateCertificateButton}</span>
                </button>
              </div>
            </div>

            <BuyerReportScreen
              embedded
              lang={lang}
              t={t}
              result={missionCalc}
              activeSampleId={activeDemoId}
              planResult={liveWhatIf.combinedPlan}
              factoryName={factoryName}
              reportMonth={reportMonth}
              reportYear={reportYear}
              returnTo="results"
              customScenarioTitleMap={customActionTitleMap}
              onFactoryNameChange={onFactoryNameChange}
              onReportMonthChange={onReportMonthChange}
              onReportYearChange={onReportYearChange}
              onBack={() => {}}
              onGoToHome={() => setActiveStep(1)}
              onStartTalking={() => setActiveStep(1)}
            />
          </section>

          {/* ─── CARD 5: HOW WE CALCULATED (Short Expandable Card) ─── */}
          <div className="print:hidden">
            <HowWeCalculatedSection
              t={t}
              factorsUsed={missionCalc.factorsUsed}
              defaultOpen={false}
              headingId="step3-how-calculated-heading"
            />
          </div>

          {/* ─── CARD 6: WHERE YOUR CARBON COMES FROM (Donut Chart) ─── */}
          <section
            aria-labelledby="step3-donut-heading"
            className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-5 print:hidden"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                <PieChart className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <h2
                  id="step3-donut-heading"
                  className="text-2xl font-extrabold text-[#17261C]"
                >
                  {t.mission.step3CarbonChartHeading}
                </h2>
                <p className="text-base text-[#374B3E]">
                  {t.donutChartSubtitle}
                </p>
              </div>
            </div>

            <DonutChart
              sources={missionCalc.bySource}
              totalTonnesCo2e={missionCalc.totalTonnesCo2e}
              totalKgCo2e={missionCalc.totalKgCo2e}
              lang={lang}
              t={t}
            />
          </section>

          {/* ─── CARD 7: DOWNLOAD RESULTS (CSV & JSON) ─── */}
          <section
            aria-labelledby="step3-downloads-heading"
            className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-7 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-4 print:hidden"
          >
            <h2
              id="step3-downloads-heading"
              className="text-2xl font-extrabold text-[#17261C]"
            >
              {t.mission.step3DownloadsHeading}
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadResultsCsv}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-[#FAF7F0] px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
              >
                <FileSpreadsheet
                  className="h-5 w-5 text-[#14532D]"
                  aria-hidden="true"
                />
                <span>{t.mission.step3DownloadResultsCsvButton}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadResultsJson}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-[#FAF7F0] px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#ECF7EE]"
              >
                <FileJson
                  className="h-5 w-5 text-[#14532D]"
                  aria-hidden="true"
                />
                <span>{t.mission.step3DownloadResultsJsonButton}</span>
              </button>
            </div>
          </section>

          <PageFootnote
            t={t}
            showEstimate
            showIllustration
            className="print:hidden"
          />
        </section>
      )}

      {/* Step 3 Request Quote Modal — mounted ONLY while open */}
      <QuoteRequestModal
        vendor={quoteModalState?.vendor ?? null}
        initialFactoryName={factoryName}
        initialMessage={quoteModalState?.message ?? ''}
        lang={lang}
        t={t}
        onClose={() => setQuoteModalState(null)}
        onSubmitted={(req) => {
          onAddQuoteRequest(req);
          setVendorSectionToast(t.marketplaceQuoteSavedToast);
        }}
      />

      {/* Step 3 Are You a Vendor? Join Modal — mounted ONLY while open */}
      <VendorJoinModal
        isOpen={isVendorJoinOpen}
        t={t}
        onClose={() => setIsVendorJoinOpen(false)}
        onSubmitted={(vendor) => {
          onAddCustomVendor(vendor);
          setVendorSectionToast(t.marketplaceVendorSavedToast);
        }}
      />

      {/* Sample Bill Preview Modal — mounted ONLY while a preview is open */}
      {samplePreview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sample-bill-preview-title"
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
                  id="sample-bill-preview-title"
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
                  onClick={() => void handleUseSampleBill()}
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
                  <Download className="h-5 w-5 text-[#14532D]" aria-hidden="true" />
                  <span>{t.mission.downloadSampleBillLink}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
