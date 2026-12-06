import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  Download,
  FileText,
  Fuel,
  Loader2,
  Mic,
  PencilLine,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { EMISSION_FACTORS } from '../engine/factors.ts';
import { convertToCanonicalUnit } from '../engine/units.ts';
import type {
  BillPhotoExtractionResponse,
  BillType,
  ConfidenceLevel,
  ConvertedEntry,
  EmissionEntryInput,
  EmissionSourceId,
  IntakeErrorCode,
  IntakeExtractionResponse,
} from '../engine/types.ts';
import { MAX_QUANTITY } from '../engine/validation.ts';
import {
  formatNumber,
  formatTemplate,
  localizeErrorKey,
  TRANSLATIONS,
  type BilingualMessage,
  type Language,
  type ServerErrorKey,
  type TranslationBundle,
} from '../i18n/translations.ts';
import {
  getCachedExtraction,
  setCachedExtraction,
} from '../utils/extractionCache.ts';
import { safeParseJsonResponse } from '../utils/http.ts';
import { validateAndResizeBillImage } from '../utils/image.ts';
import { parseTypedTextOffline } from '../utils/offlineParser.ts';
import {
  generateSampleBillImage,
  type GeneratedSampleBill,
  type SampleBillKind,
} from '../utils/sampleBills.ts';
import {
  isSpeechSynthesisSupported,
  speakAloud,
  stopSpeaking,
} from '../utils/speech.ts';
import { PageFootnote } from './PageFootnote.tsx';
import { SourceIconBadge } from './SourceIcon.tsx';

const MAX_RECORDING_SECONDS = 20;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_TEXT_CHARS = 500;

interface TalkScreenProps {
  lang: Language;
  t: TranslationBundle;
  isConfirming: boolean;
  onConfirmCorrect: (
    entries: EmissionEntryInput[],
    spokenLanguage: 'hi' | 'en',
  ) => Promise<void>;
  onConfirmEdit: (entries: EmissionEntryInput[]) => void;
  onGoToManual: () => void;
  onBillUploaded?: () => void;
}

interface IntakeDebugInfo {
  name?: string;
  status?: number | null;
  message?: string;
  model?: string;
  stack?: string;
}

interface IntakeUiError {
  code:
    | IntakeErrorCode
    | 'RATE_LIMITED'
    | 'NETWORK'
    | 'MIC_TOO_LARGE'
    | 'BILL_INVALID_TYPE'
    | 'BILL_TOO_LARGE'
    | 'BILL_UNREADABLE';
  errorKey?: ServerErrorKey;
  errorParams?: Record<string, string | number>;
  errorLocalized?: BilingualMessage;
  debug?: IntakeDebugInfo;
  showManualFallback: boolean;
}

type IntakeLatencyState =
  | { status: 'understood'; seconds: number }
  | { status: 'failed' }
  | null;

type BillFriendlyNotice = 'read_failed' | 'invalid_type' | 'too_large' | null;

const BILL_TYPE_TO_SOURCE: Record<BillType, EmissionSourceId> = {
  electricity: 'grid_electricity',
  diesel: 'diesel',
  coal: 'coal',
  lpg: 'lpg',
};

const SUPPORTED_BILL_TYPES: readonly BillType[] = [
  'electricity',
  'diesel',
  'coal',
  'lpg',
];

const BILL_TYPE_UNIT_OPTIONS: Record<BillType, readonly string[]> = {
  electricity: ['kWh', 'MWh'],
  diesel: ['litres', 'kilolitres'],
  coal: ['kg', 'tonnes', 'quintals'],
  lpg: ['kg', 'tonnes', 'quintals'],
};

interface BillPhotoDraft {
  billType: BillType | '';
  quantityText: string;
  unit: string;
  billingMonth: string;
  amountInrText: string;
  confidences: {
    billType: ConfidenceLevel;
    quantity: ConfidenceLevel;
    unit: ConfidenceLevel;
    billingMonth: ConfidenceLevel;
    amountInr: ConfidenceLevel;
  };
  convertedFrom?: {
    quantity: number;
    unit: string;
  };
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return 'audio/webm';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode audio.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob.'));
    reader.readAsDataURL(blob);
  });
}

function buildSpokenSummary(
  data: IntakeExtractionResponse,
  spokenLang: 'hi' | 'en',
): string {
  const bundle = TRANSLATIONS[spokenLang];
  const parts: string[] = [];

  if (data.entries.length > 0) {
    const items = data.entries
      .slice(0, 4)
      .map(
        (entry) =>
          `${formatNumber(entry.quantity, spokenLang, 2)} ${bundle.units[entry.unit]} ${bundle.sources[entry.source]}`,
      );
    parts.push(
      formatTemplate(bundle.spokenUnderstoodTemplate, {
        items: items.join(', '),
      }),
    );
  }

  if (data.followUpQuestion) {
    parts.push(data.followUpQuestion);
  }

  return parts.join(' ');
}

export function TalkScreen({
  lang,
  t,
  isConfirming,
  onConfirmCorrect,
  onConfirmEdit,
  onGoToManual,
  onBillUploaded,
}: TalkScreenProps) {
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micDenied, setMicDenied] = useState(false);
  const [micUnsupported, setMicUnsupported] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMode, setProcessingMode] = useState<'voice' | 'photo'>(
    'voice',
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [latencyState, setLatencyState] = useState<IntakeLatencyState>(null);
  const [extraction, setExtraction] =
    useState<IntakeExtractionResponse | null>(null);
  const [billDraft, setBillDraft] = useState<BillPhotoDraft | null>(null);
  const [billConfirmError, setBillConfirmError] = useState<string | null>(null);
  const [billNotice, setBillNotice] = useState<BillFriendlyNotice>(null);
  const [isDraggingBill, setIsDraggingBill] = useState(false);
  const [samplePreview, setSamplePreview] =
    useState<GeneratedSampleBill | null>(null);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [uiError, setUiError] = useState<IntakeUiError | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const recordingStartMsRef = useRef<number>(0);
  const stopTimestampMsRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanupRecorderResources = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecorderResources();
      stopSpeaking();
    };
  }, []);

  const resolveUiErrorMessage = (err: IntakeUiError): string => {
    if (err.code === 'MIC_TOO_LARGE') return t.micTooLargeError;
    if (err.code === 'BILL_INVALID_TYPE') return t.billPhotoInvalidType;
    if (err.code === 'BILL_TOO_LARGE') return t.billPhotoTooLarge;
    if (err.code === 'BILL_UNREADABLE') return t.billPhotoReadFailed;
    if (err.code === 'NETWORK') return t.aiUnavailableFallback;
    if (err.errorLocalized?.[lang]) return err.errorLocalized[lang];
    if (err.errorKey) {
      return localizeErrorKey(err.errorKey, lang, err.errorParams);
    }
    if (err.code === 'QUOTA_EXCEEDED') return t.quotaExceededFallback;
    if (err.code === 'AI_UNAVAILABLE') return t.aiUnavailableFallback;
    if (err.code === 'RATE_LIMITED') return t.rateLimitedFallback;
    return t.tryAgainPrompt;
  };

  const speakExtractionIfSupported = (data: IntakeExtractionResponse) => {
    const spokenLine = buildSpokenSummary(data, data.detectedLanguage);
    if (spokenLine && isSpeechSynthesisSupported()) {
      setIsSpeaking(true);
      const started = speakAloud(spokenLine, data.detectedLanguage, () => {
        setIsSpeaking(false);
      });
      if (!started) {
        setIsSpeaking(false);
      }
    }
  };

  const applyOfflineIntakeFallback = (
    mode: 'text' | 'audio',
    rawTypedText: string | undefined,
    previousEntries: EmissionEntryInput[],
    elapsedSeconds: number,
  ) => {
    setUiError(null);
    setBillDraft(null);
    setBillConfirmError(null);
    setBillNotice(null);
    setIsOfflineFallback(true);

    if (mode === 'text' && rawTypedText) {
      const localData = parseTypedTextOffline(rawTypedText, lang, previousEntries);
      setExtraction(localData);
      setLatencyState(
        localData.entries.length > 0
          ? { status: 'understood', seconds: elapsedSeconds }
          : null,
      );
      setTextInput('');
      return;
    }

    const offlineAudioData: IntakeExtractionResponse = {
      entries: previousEntries.map((entry) => ({ ...entry })),
      missing: [],
      followUpQuestion: t.offlineVoiceHint,
      detectedLanguage: lang,
      transcript: '',
    };
    setExtraction(offlineAudioData);
    setLatencyState(
      offlineAudioData.entries.length > 0
        ? { status: 'understood', seconds: elapsedSeconds }
        : null,
    );
  };

  const sendToIntakeApi = async (
    bodyPayload: Record<string, unknown>,
    latencyStartMs: number,
    rawTypedText?: string,
  ) => {
    setProcessingMode('voice');
    setIsProcessing(true);
    setUiError(null);
    setBillDraft(null);
    setBillConfirmError(null);
    setBillNotice(null);
    setIsOfflineFallback(false);
    setLatencyState(null);
    stopSpeaking();
    setIsSpeaking(false);

    const mode: 'text' | 'audio' =
      bodyPayload.mode === 'audio' ? 'audio' : 'text';
    const previousEntries: EmissionEntryInput[] =
      extraction && extraction.entries.length > 0
        ? stripConversionMeta(extraction.entries)
        : [];

    const requestPayload: Record<string, unknown> = {
      ...bodyPayload,
      languageHint: lang,
      ...(previousEntries.length > 0 ? { previousEntries } : {}),
      ...(extraction?.followUpQuestion
        ? { previousQuestion: extraction.followUpQuestion }
        : {}),
    };

    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(requestPayload),
      });

      const parsed = await safeParseJsonResponse<
        | IntakeExtractionResponse
        | {
            code?: string;
            error?: string;
            errorKey?: ServerErrorKey;
            errorParams?: Record<string, string | number>;
            errorLocalized?: BilingualMessage;
            debug?: IntakeDebugInfo;
          }
      >(response);

      const elapsedSeconds = Math.max(
        0,
        (performance.now() - latencyStartMs) / 1000,
      );

      if (!parsed.ok || !response.ok) {
        applyOfflineIntakeFallback(
          mode,
          rawTypedText,
          previousEntries,
          elapsedSeconds,
        );
        return;
      }

      const data = parsed.data as IntakeExtractionResponse;
      if (!data || !Array.isArray(data.entries)) {
        applyOfflineIntakeFallback(
          mode,
          rawTypedText,
          previousEntries,
          elapsedSeconds,
        );
        return;
      }

      if (mode === 'text' && rawTypedText && data.entries.length > 0) {
        setCachedExtraction(rawTypedText, data, previousEntries);
      }

      setIsOfflineFallback(false);
      setExtraction(data);
      setLatencyState(
        data.entries.length > 0
          ? { status: 'understood', seconds: elapsedSeconds }
          : null,
      );
      setTextInput('');

      speakExtractionIfSupported(data);
    } catch {
      const elapsedSeconds = Math.max(
        0,
        (performance.now() - latencyStartMs) / 1000,
      );
      applyOfflineIntakeFallback(
        mode,
        rawTypedText,
        previousEntries,
        elapsedSeconds,
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    stopTimestampMsRef.current = performance.now();
    setIsRecording(false);
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    recorder.stop();
  };

  const startRecording = async () => {
    setUiError(null);
    setMicDenied(false);
    stopSpeaking();
    setIsSpeaking(false);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicUnsupported(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = pickSupportedAudioMime();
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const stopAt = stopTimestampMsRef.current || performance.now();
        const durationSec = Math.max(
          0.1,
          (stopAt - recordingStartMsRef.current) / 1000,
        );
        const finalMime = recorder.mimeType || mimeType;
        const blob = new Blob(audioChunksRef.current, { type: finalMime });

        cleanupRecorderResources();
        setElapsedSec(0);

        if (blob.size === 0) {
          setLatencyState({ status: 'failed' });
          setUiError({
            code: 'INVALID_INPUT',
            errorKey: 'INTAKE_AUDIO_EMPTY',
            showManualFallback: false,
          });
          return;
        }

        if (blob.size > MAX_AUDIO_BYTES) {
          setLatencyState({ status: 'failed' });
          setUiError({
            code: 'MIC_TOO_LARGE',
            showManualFallback: false,
          });
          return;
        }

        try {
          const audioBase64 = await blobToBase64(blob);
          await sendToIntakeApi(
            {
              mode: 'audio',
              audioBase64,
              mimeType: finalMime,
              durationSeconds: Math.min(durationSec, MAX_RECORDING_SECONDS),
            },
            stopAt,
          );
        } catch {
          setLatencyState({ status: 'failed' });
          setUiError({
            code: 'INVALID_INPUT',
            errorKey: 'INTAKE_EXTRACTION_INVALID_VALUES',
            showManualFallback: false,
          });
        }
      };

      recordingStartMsRef.current = performance.now();
      stopTimestampMsRef.current = 0;
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start();

      timerIntervalRef.current = window.setInterval(() => {
        const sec = (performance.now() - recordingStartMsRef.current) / 1000;
        if (sec >= MAX_RECORDING_SECONDS) {
          setElapsedSec(MAX_RECORDING_SECONDS);
          stopRecording();
        } else {
          setElapsedSec(Math.floor(sec));
        }
      }, 200);
    } catch (err) {
      cleanupRecorderResources();
      setIsRecording(false);
      const errName = (err as { name?: string })?.name ?? '';
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError'
      ) {
        setMicDenied(true);
      } else {
        setMicUnsupported(true);
      }
    }
  };

  const handleMicToggle = () => {
    if (isProcessing || isConfirming) return;
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const handleTextSubmit = async () => {
    const trimmed = textInput.trim();
    if (!trimmed || isProcessing || isConfirming) return;
    const startedAt = performance.now();

    const previousEntries: EmissionEntryInput[] =
      extraction && extraction.entries.length > 0
        ? stripConversionMeta(extraction.entries)
        : [];

    const cached = getCachedExtraction(trimmed, previousEntries);
    if (cached) {
      stopSpeaking();
      setIsSpeaking(false);
      setUiError(null);
      setBillDraft(null);
      setBillConfirmError(null);
      setBillNotice(null);
      setIsOfflineFallback(false);
      setExtraction(cached);
      setLatencyState({
        status: 'understood',
        seconds: Math.max(0, (performance.now() - startedAt) / 1000),
      });
      setTextInput('');
      speakExtractionIfSupported(cached);
      return;
    }

    await sendToIntakeApi({ mode: 'text', text: trimmed }, startedAt, trimmed);
  };

  const handleReplaySpeech = () => {
    if (!extraction) return;
    const spoken = buildSpokenSummary(extraction, extraction.detectedLanguage);
    if (!spoken) return;
    setIsSpeaking(true);
    const started = speakAloud(spoken, extraction.detectedLanguage, () => {
      setIsSpeaking(false);
    });
    if (!started) setIsSpeaking(false);
  };

  const handleStopSpeech = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const processBillFile = async (file: File) => {
    if (!file || isProcessing || isConfirming || isRecording) return;

    setUiError(null);
    setBillConfirmError(null);
    setBillNotice(null);
    setIsOfflineFallback(false);
    setExtraction(null);
    setBillDraft(null);
    setLatencyState(null);
    stopSpeaking();
    setIsSpeaking(false);
    setProcessingMode('photo');
    setIsProcessing(true);

    const startedAt = performance.now();

    try {
      const prepared = await validateAndResizeBillImage(file);
      if (!prepared.ok) {
        setLatencyState({ status: 'failed' });
        if (prepared.reason === 'INVALID_TYPE') {
          setBillNotice('invalid_type');
        } else if (prepared.reason === 'TOO_LARGE') {
          setBillNotice('too_large');
        } else {
          setBillNotice('read_failed');
        }
        return;
      }

      const response = await fetch('/api/intake-bill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          imageBase64: prepared.base64,
          mimeType: prepared.mimeType,
          languageHint: lang,
        }),
      });

      const parsed = await safeParseJsonResponse<
        | BillPhotoExtractionResponse
        | {
            code?: string;
            error?: string;
            errorKey?: ServerErrorKey;
            errorParams?: Record<string, string | number>;
            errorLocalized?: BilingualMessage;
            debug?: IntakeDebugInfo;
          }
      >(response);

      const elapsedSeconds = Math.max(
        0,
        (performance.now() - startedAt) / 1000,
      );

      if (!parsed.ok || !response.ok) {
        setLatencyState({ status: 'failed' });
        setBillNotice('read_failed');
        return;
      }

      const data = parsed.data as BillPhotoExtractionResponse;
      if (!data || !data.billType || !data.quantity) {
        setLatencyState({ status: 'failed' });
        setBillNotice('read_failed');
        return;
      }

      setIsOfflineFallback(false);
      setBillNotice(null);
      setBillDraft({
        billType: data.billType.value,
        quantityText:
          data.quantity.value !== null ? String(data.quantity.value) : '',
        unit:
          data.canonicalUnit ||
          (data.billType.value
            ? EMISSION_FACTORS[BILL_TYPE_TO_SOURCE[data.billType.value]]
                .inputUnit
            : ''),
        billingMonth: data.billingMonth.value,
        amountInrText:
          data.amountInr.value !== null ? String(data.amountInr.value) : '',
        confidences: {
          billType: data.billType.confidence,
          quantity: data.quantity.confidence,
          unit: data.unit.confidence,
          billingMonth: data.billingMonth.confidence,
          amountInr: data.amountInr.confidence,
        },
        convertedFrom: data.convertedFrom,
      });
      onBillUploaded?.();
      setLatencyState({ status: 'understood', seconds: elapsedSeconds });
    } catch {
      setLatencyState({ status: 'failed' });
      setBillNotice('read_failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBillPhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    // Immediately clear input so the file reference is never retained and user can re-pick
    e.target.value = '';
    if (!file) return;
    await processBillFile(file);
  };

  const handleBillDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingBill(false);
    if (isProcessing || isConfirming || isRecording) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      void processBillFile(droppedFile);
    }
  };

  const handleGenerateSampleBill = async (kind: SampleBillKind) => {
    if (isProcessing || isConfirming || isRecording) return;
    try {
      const generated = await generateSampleBillImage(kind);
      setSamplePreview(generated);
    } catch {
      setBillNotice('read_failed');
    }
  };

  const handleDownloadSampleBill = () => {
    if (!samplePreview) return;
    const link = document.createElement('a');
    link.href = samplePreview.dataUrl;
    link.download = samplePreview.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleUseSampleBillNow = async () => {
    if (!samplePreview || isProcessing || isConfirming || isRecording) return;
    const sampleFile = new File([samplePreview.blob], samplePreview.filename, {
      type: 'image/png',
    });
    await processBillFile(sampleFile);
  };

  const buildEntryFromBillDraft = (
    draft: BillPhotoDraft,
  ): EmissionEntryInput | null => {
    if (!draft.billType) return null;
    const source = BILL_TYPE_TO_SOURCE[draft.billType];
    const trimmedQty = draft.quantityText.trim();
    const rawQty = trimmedQty === '' ? Number.NaN : Number(trimmedQty);
    if (!Number.isFinite(rawQty) || rawQty < 0) {
      return null;
    }

    const chosenUnit = draft.unit || EMISSION_FACTORS[source].inputUnit;
    const converted = convertToCanonicalUnit(source, rawQty, chosenUnit);
    if (!converted.ok || converted.quantity > MAX_QUANTITY) {
      return null;
    }

    const labelParts: string[] = [];
    const cleanMonth = draft.billingMonth.trim();
    if (cleanMonth) {
      labelParts.push(cleanMonth);
    }
    const cleanAmt = draft.amountInrText.trim();
    if (cleanAmt && Number.isFinite(Number(cleanAmt)) && Number(cleanAmt) >= 0) {
      labelParts.push(`₹${cleanAmt}`);
    }
    const label = labelParts.join(' · ').slice(0, 80);

    return {
      source,
      quantity: converted.quantity,
      unit: converted.unit,
      basis: 'measured',
      ...(label ? { label } : {}),
    };
  };

  const handleConfirmBillCorrect = async () => {
    if (!billDraft) return;
    const entry = buildEntryFromBillDraft(billDraft);
    if (!entry) {
      setBillConfirmError(t.billPhotoConfirmValidation);
      return;
    }
    setBillConfirmError(null);
    await onConfirmCorrect([entry], lang);
  };

  const handleConfirmBillEdit = () => {
    if (!billDraft) return;
    const entry = buildEntryFromBillDraft(billDraft);
    if (entry) {
      onConfirmEdit([entry]);
    } else {
      onGoToManual();
    }
  };

  const handleResetSession = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setExtraction(null);
    setBillDraft(null);
    setBillConfirmError(null);
    setBillNotice(null);
    setSamplePreview(null);
    setIsOfflineFallback(false);
    setLatencyState(null);
    setUiError(null);
    setTextInput('');
  };

  const stripConversionMeta = (
    entries: ConvertedEntry[],
  ): EmissionEntryInput[] =>
    entries.map(({ convertedFrom: _cf, ...rest }) => rest);

  return (
    <div className="space-y-7">
      {/* Header */}
      <section className="flex items-start gap-3.5 max-w-3xl">
        <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <Mic className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-[clamp(1.75rem,3.4vw,2.45rem)] font-extrabold leading-[1.15] tracking-tight text-[#17261C] [text-wrap:balance]">
            {t.talkHeroTitle}
          </h1>
          <p className="text-base leading-relaxed text-[#46594C]">
            {t.talkHeroSubtitle}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left/Primary: Microphone + Text Box Card */}
        <section
          aria-label={t.navTalk}
          className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-6 lg:col-span-6"
        >
          {/* Push-to-talk Microphone + Photo of Bill */}
          <div className="flex flex-col items-center text-center space-y-4 py-3">
            <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
              {/* Mic button */}
              <div className="relative flex items-center justify-center">
                {isRecording && (
                  <span
                    aria-hidden="true"
                    className="animate-mic-pulse pointer-events-none absolute h-36 w-36 rounded-full bg-[#F59E0B]"
                  />
                )}
                <button
                  type="button"
                  disabled={isProcessing || isConfirming || micUnsupported}
                  onClick={handleMicToggle}
                  aria-pressed={isRecording}
                  aria-label={isRecording ? t.micStopLabel : t.micStartLabel}
                  className={`relative flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                    isRecording
                      ? 'border-[#FDE68A] bg-[#D97706] text-white shadow-[0_10px_24px_rgba(217,119,6,0.3)]'
                      : 'border-[#D9F99D] bg-[#166534] text-white shadow-[0_10px_24px_rgba(22,101,52,0.22)] hover:bg-[#14532D]'
                  }`}
                >
                  {isRecording ? (
                    <Square
                      className="h-9 w-9 fill-current"
                      aria-hidden="true"
                    />
                  ) : (
                    <Mic className="h-11 w-11" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Photo of bill upload + drag-and-drop next to mic */}
              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isProcessing && !isConfirming && !isRecording) {
                    setIsDraggingBill(true);
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isProcessing && !isConfirming && !isRecording) {
                    setIsDraggingBill(true);
                  }
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDraggingBill(false);
                }}
                onDrop={handleBillDrop}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed p-2.5 transition-colors ${
                  isDraggingBill
                    ? 'border-[#166534] bg-[#E8F5E9]'
                    : 'border-transparent'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
                  onChange={(e) => void handleBillPhotoSelected(e)}
                  className="sr-only"
                  aria-label={t.billPhotoButton}
                />
                <button
                  type="button"
                  disabled={isProcessing || isConfirming || isRecording}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-28 w-32 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[#166534] bg-[#F2F9F3] px-3 text-[#14532D] shadow-[0_6px_16px_rgba(22,101,52,0.1)] transition-all duration-150 hover:bg-[#166534] hover:text-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Camera className="h-8 w-8 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-extrabold leading-tight">
                    {isDraggingBill ? t.billPhotoDropActive : t.billPhotoButton}
                  </span>
                </button>
                <span className="text-[11px] font-semibold text-[#5A6D60]">
                  {t.billPhotoDropHint}
                </span>
                <span className="text-[11px] font-medium text-[#5A6D60]">
                  {t.billPhotoHint}
                </span>
              </div>

              {/* Try with a sample bill next to Photo of bill */}
              <div className="flex flex-col items-stretch justify-center gap-2 rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-3 text-left min-w-[205px]">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#25362B]">
                  <FileText
                    className="h-3.5 w-3.5 shrink-0 text-[#166534]"
                    aria-hidden="true"
                  />
                  <span>{t.sampleBillHeading}</span>
                </p>
                <button
                  type="button"
                  disabled={isProcessing || isConfirming || isRecording}
                  onClick={() => void handleGenerateSampleBill('electricity')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-3 py-2 text-xs font-bold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Zap
                    className="h-3.5 w-3.5 shrink-0 text-[#166534]"
                    aria-hidden="true"
                  />
                  <span>{t.sampleElectricityBillButton}</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing || isConfirming || isRecording}
                  onClick={() => void handleGenerateSampleBill('diesel')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-3 py-2 text-xs font-bold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Fuel
                    className="h-3.5 w-3.5 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <span>{t.sampleDieselInvoiceButton}</span>
                </button>
              </div>
            </div>

            {/* Sample bill generated canvas preview with Download + Use this bill now */}
            {samplePreview && (
              <div className="animate-gentle-fade w-full rounded-2xl border border-[#D9E5DA] bg-[#F8FAF8] p-4 text-left space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold text-[#17261C]">
                      {samplePreview.kind === 'electricity'
                        ? t.sampleBillPreviewTitleElectricity
                        : t.sampleBillPreviewTitleDiesel}
                    </p>
                    <p className="text-xs font-medium text-[#526558]">
                      {t.sampleBillPreviewNote}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSamplePreview(null)}
                    aria-label={t.sampleBillClosePreview}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DFD8C8] bg-white text-[#485B4E] hover:border-[#166534] hover:text-[#17261C]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#E5DEC9] bg-white">
                  <img
                    src={samplePreview.dataUrl}
                    alt={
                      samplePreview.kind === 'electricity'
                        ? t.sampleBillPreviewTitleElectricity
                        : t.sampleBillPreviewTitleDiesel
                    }
                    className="mx-auto max-h-72 w-auto object-contain"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isProcessing || isConfirming || isRecording}
                    onClick={() => void handleUseSampleBillNow()}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_12px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.sampleBillUseNowButton}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSampleBill}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#C9C2B2] bg-white px-4 py-2.5 text-sm font-extrabold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.sampleBillDownloadButton}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-lg font-extrabold text-[#17261C]">
                {isRecording ? t.micStopLabel : t.micStartLabel}
              </p>
              <p className="text-sm font-medium text-[#526558]">
                {isRecording ? t.micRecordingHint : t.micMaxDurationHint}
              </p>
              {isRecording && (
                <p
                  role="timer"
                  aria-live="polite"
                  className="font-mono text-base font-bold text-[#B45309] tabular-nums"
                >
                  00:{String(elapsedSec).padStart(2, '0')} / 00:
                  {String(MAX_RECORDING_SECONDS).padStart(2, '0')}
                </p>
              )}
            </div>
          </div>

          {/* Friendly Microphone Blocked / Unsupported Alert */}
          {micDenied && (
            <div
              role="alert"
              className="rounded-2xl border border-[#F2DAA0] bg-[#FFFBEB] p-4 text-sm text-[#78350F]"
            >
              <p className="font-extrabold text-[#92400E]">
                {t.micDeniedTitle}
              </p>
              <p className="mt-1 leading-relaxed">{t.micDeniedBody}</p>
            </div>
          )}

          {micUnsupported && !micDenied && (
            <div
              role="status"
              className="rounded-2xl border border-[#E6DFCE] bg-[#FAF7F0] p-4 text-sm font-medium text-[#3F5145]"
            >
              {t.micUnsupportedBody}
            </div>
          )}

          <div className="border-t border-[#EFECE3] pt-5 space-y-4">
            {/* Example hints */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#526558]">
                {t.textExamplesHeading}
              </p>
              <div className="flex flex-col gap-2">
                {[t.textExample1, t.textExample2].map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setTextInput(example)}
                    className="min-h-[48px] w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-4 py-2.5 text-left text-sm font-semibold text-[#1F3125] transition-colors duration-150 hover:border-[#166534] hover:bg-[#F2F9F3]"
                  >
                    “{example}”
                  </button>
                ))}
              </div>
            </div>

            {/* Text box alternative */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleTextSubmit();
              }}
              className="space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="talk-text-input"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.textInputLabel}
                </label>
                <span className="font-mono text-xs font-semibold text-[#5A6D60] tabular-nums">
                  {textInput.length} / {MAX_TEXT_CHARS}
                </span>
              </div>

              <textarea
                id="talk-text-input"
                rows={3}
                maxLength={MAX_TEXT_CHARS}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t.textInputPlaceholder}
                disabled={isProcessing || isRecording || isConfirming}
                className="w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 py-3 text-base font-medium text-[#17261C] transition-colors focus:border-[#166534] focus:bg-white disabled:bg-[#F3EEE2]"
              />

              <button
                type="submit"
                disabled={
                  isProcessing ||
                  isRecording ||
                  isConfirming ||
                  textInput.trim().length === 0
                }
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#166534] px-5 py-3 text-base font-extrabold text-white shadow-[0_6px_18px_rgba(22,101,52,0.18)] transition-colors duration-150 hover:bg-[#14532D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isProcessing ? t.extractingButton : t.sendTextButton}
                </span>
              </button>
            </form>
          </div>
        </section>

        {/* Right/Secondary: Loading, Latency, Confirmation ("I understood:"), Follow-up & Friendly Error */}
        <section aria-live="polite" className="space-y-4 lg:col-span-6">
          {/* Friendly loading state */}
          {isProcessing && (
            <div className="animate-gentle-fade rounded-[20px] border border-[#D9E8DA] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)]">
              <div className="flex items-center gap-3.5">
                <Loader2
                  className="h-6 w-6 shrink-0 animate-spin text-[#166534]"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-base font-extrabold text-[#17261C]">
                    {processingMode === 'photo'
                      ? t.billPhotoReading
                      : t.extractingButton}
                  </p>
                  <p className="text-sm text-[#4D6053]">
                    {processingMode === 'photo'
                      ? t.billPhotoReadingHint
                      : t.extractingFriendlyHint}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Honest Time-to-Understand Bar (numbers only after understood entries; "—" on failure) */}
          {latencyState !== null && !isProcessing && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EAE4D5] bg-white px-4 py-3 text-sm shadow-[0_2px_10px_rgba(23,38,28,0.04)]">
              <span className="font-semibold text-[#485B4E]">
                {t.responseTimeLabel}{' '}
                {latencyState.status === 'understood' ? (
                  <strong className="font-mono font-bold text-[#17261C] tabular-nums">
                    {latencyState.seconds.toFixed(1)} {t.secondsSuffix}
                  </strong>
                ) : (
                  <strong className="font-mono font-bold text-[#17261C]">
                    —
                  </strong>
                )}
              </span>

              {(extraction || billDraft) && (
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#485B4E] hover:bg-[#FAF7F0] hover:text-[#17261C]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.clearSessionButton}</span>
                </button>
              )}
            </div>
          )}

          {/* Friendly non-error notice when bill reading cannot proceed */}
          {billNotice && !isProcessing && (
            <div
              role="status"
              className="animate-gentle-fade rounded-[20px] border border-[#E6DFCE] bg-white p-5 text-sm text-[#2C3E32] shadow-[0_4px_16px_rgba(23,38,28,0.05)] space-y-4"
            >
              <p className="leading-relaxed font-semibold text-[#17261C]">
                {billNotice === 'invalid_type'
                  ? t.billPhotoInvalidType
                  : billNotice === 'too_large'
                    ? t.billPhotoTooLarge
                    : t.billPhotoReadFailed}
              </p>
              <button
                type="button"
                onClick={onGoToManual}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#14532D]"
              >
                <span>{t.fallbackToManualButton}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Friendly Error / Quota / Busy Alert with Clear Next Step */}
          {uiError && !isProcessing && (
            <div
              role="alert"
              className="animate-gentle-fade rounded-[20px] border border-[#F2DAA0] bg-[#FFFBEB] p-5 text-sm text-[#78350F] shadow-[0_4px_16px_rgba(23,38,28,0.05)] space-y-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="leading-relaxed font-semibold text-[#78350F]">
                    {resolveUiErrorMessage(uiError)}
                  </p>
                  {uiError.debug && (
                    <details className="text-xs text-[#78350F]/85">
                      <summary className="cursor-pointer select-none font-semibold underline decoration-[#B45309]/50 underline-offset-2 hover:text-[#78350F]">
                        {t.technicalDetailsLabel}
                      </summary>
                      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-[#FEF3C7]/80 px-3 py-2 font-mono text-[11px] leading-relaxed text-[#78350F]">
                        {[
                          `name: ${uiError.debug.name || 'Error'}`,
                          `model: ${uiError.debug.model ?? '—'}`,
                          `status: ${uiError.debug.status ?? '—'}`,
                          `message: ${uiError.debug.message ?? '—'}`,
                          `stack: ${uiError.debug.stack || '—'}`,
                        ].join('\n')}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
              {uiError.showManualFallback && (
                <button
                  type="button"
                  onClick={onGoToManual}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#14532D]"
                >
                  <span>{t.fallbackToManualButton}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Understood Confirmation Card */}
          {extraction && !isProcessing && (
            <div className="animate-gentle-fade rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold text-[#17261C]">
                    {t.understoodHeading}
                  </h2>
                  {isOfflineFallback && (
                    <p
                      role="status"
                      className="inline-flex items-center rounded-lg border border-[#E6DFCE] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#485B4E]"
                    >
                      {t.offlineModeNote}
                    </p>
                  )}
                  {extraction.transcript && (
                    <p className="text-xs font-medium leading-relaxed text-[#526558]">
                      {t.understoodTranscriptLabel} “{extraction.transcript}”
                    </p>
                  )}
                </div>

                {isSpeechSynthesisSupported() && (
                  <button
                    type="button"
                    onClick={isSpeaking ? handleStopSpeech : handleReplaySpeech}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D4CFC1] bg-[#FAF7F0] px-3.5 py-2 text-xs font-bold text-[#17261C] hover:border-[#166534] whitespace-nowrap shrink-0"
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.stopSpeakingButton}</span>
                      </>
                    ) : (
                      <>
                        <Volume2
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.speakAgainButton}</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Extracted entries list with SVG source icons */}
              {extraction.entries.length > 0 ? (
                <ul className="divide-y divide-[#F0ECE2]">
                  {extraction.entries.map((entry, idx) => (
                    <li
                      key={`${entry.source}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <SourceIconBadge source={entry.source} />
                        <div className="space-y-0.5">
                          <p className="text-base font-extrabold text-[#17261C]">
                            {t.sources[entry.source]}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4C5F52]">
                            <span
                              className={
                                entry.basis === 'measured'
                                  ? 'font-bold text-[#166534]'
                                  : 'font-bold text-[#92400E]'
                              }
                            >
                              {t.basis[entry.basis]}
                            </span>
                            {entry.label && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{entry.label}</span>
                              </>
                            )}
                            {entry.convertedFrom && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-[#56695C]">
                                  {formatTemplate(t.convertedUnitTemplate, {
                                    quantity: formatNumber(
                                      entry.convertedFrom.quantity,
                                      lang,
                                      2,
                                    ),
                                    unit:
                                      t.convertedUnits[
                                        entry.convertedFrom.unit
                                      ] ?? entry.convertedFrom.unit,
                                  })}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="font-mono text-base font-bold text-[#17261C] tabular-nums">
                        {formatNumber(entry.quantity, lang, 2)}{' '}
                        <span className="font-sans text-sm font-semibold text-[#485B4E]">
                          {t.units[entry.unit]}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#485B4E]">
                    {t.understoodEmpty}
                  </p>
                  {isOfflineFallback && (
                    <button
                      type="button"
                      onClick={onGoToManual}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2 text-sm font-bold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
                    >
                      <span>{t.fallbackToManualButton}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}

              {/* Missing details */}
              {extraction.missing.length > 0 && (
                <div className="rounded-2xl bg-[#FAF7F0] px-4 py-3.5 space-y-1.5">
                  <p className="text-xs font-extrabold text-[#3B4D41]">
                    {t.missingHeading}
                  </p>
                  <ul className="list-disc pl-4 text-xs font-medium leading-relaxed text-[#485B4E] space-y-0.5">
                    {extraction.missing.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Follow-up question */}
              {extraction.followUpQuestion && (
                <div className="rounded-2xl border border-[#CBE4C5] bg-[#F2F9F0] px-4 py-4 space-y-1">
                  <p className="text-xs font-extrabold text-[#166534]">
                    {t.followUpHeading}
                  </p>
                  <p className="text-base font-extrabold text-[#17261C]">
                    {extraction.followUpQuestion}
                  </p>
                  <p className="text-xs font-medium text-[#3F5345]">
                    {t.followUpReplyHint}
                  </p>
                </div>
              )}

              {/* Mandatory confirmation step: Correct vs Edit */}
              {extraction.entries.length > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isConfirming || isProcessing}
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                      void onConfirmCorrect(
                        stripConversionMeta(extraction.entries),
                        extraction.detectedLanguage,
                      );
                    }}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#166534] px-4 py-3 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(22,101,52,0.2)] transition-colors duration-150 hover:bg-[#14532D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>
                      {isConfirming
                        ? t.confirmAddingButton
                        : t.confirmCorrectButton}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isConfirming || isProcessing}
                    onClick={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                      onConfirmEdit(stripConversionMeta(extraction.entries));
                    }}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-3 text-base font-extrabold text-[#17261C] transition-colors duration-150 hover:border-[#166534] hover:bg-[#F2F9F3] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <PencilLine
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t.confirmEditButton}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Same "I understood:" Confirmation Card for Bill Photo Extraction */}
          {billDraft && !isProcessing && (
            <div className="animate-gentle-fade rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold text-[#17261C]">
                    {t.understoodHeading}
                  </h2>
                  {isOfflineFallback && (
                    <p
                      role="status"
                      className="inline-flex items-center rounded-lg border border-[#E6DFCE] bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#485B4E]"
                    >
                      {t.offlineModeNote}
                    </p>
                  )}
                </div>
                {billDraft.billType && (
                  <SourceIconBadge
                    source={BILL_TYPE_TO_SOURCE[billDraft.billType]}
                  />
                )}
              </div>

              {Object.values(billDraft.confidences).includes('low') && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#F2DAA0] bg-[#FFFBEB] px-3.5 py-3 text-xs font-bold text-[#854D0E]">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                    aria-hidden="true"
                  />
                  <span>{t.billPhotoLowConfidenceHint}</span>
                </div>
              )}

              <div className="space-y-3.5">
                {/* Bill Type */}
                <div
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    billDraft.confidences.billType === 'low'
                      ? 'border-[#F59E0B] bg-[#FFFBEB]'
                      : 'border-[#EAE4D5] bg-[#FCFBF8]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="bill-type-input"
                      className="text-xs font-extrabold text-[#25362B]"
                    >
                      {t.billPhotoFieldType}
                    </label>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        billDraft.confidences.billType === 'low'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : billDraft.confidences.billType === 'medium'
                            ? 'bg-[#EFECE3] text-[#415347]'
                            : 'bg-[#DCFCE7] text-[#166534]'
                      }`}
                    >
                      {t.confidenceLabels[billDraft.confidences.billType]}
                    </span>
                  </div>
                  <select
                    id="bill-type-input"
                    value={billDraft.billType}
                    onChange={(e) => {
                      const next = e.target.value as BillType | '';
                      setBillConfirmError(null);
                      setBillDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              billType: next,
                              unit: next
                                ? EMISSION_FACTORS[BILL_TYPE_TO_SOURCE[next]]
                                    .inputUnit
                                : '',
                              convertedFrom: undefined,
                            }
                          : prev,
                      );
                    }}
                    className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-white px-3.5 text-sm font-bold text-[#17261C] focus:border-[#166534]"
                  >
                    <option value="">{t.billPhotoSelectTypePlaceholder}</option>
                    {SUPPORTED_BILL_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {t.billTypes[bt]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity + Unit */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                  <div
                    className={`rounded-xl border p-3.5 space-y-1.5 sm:col-span-7 ${
                      billDraft.confidences.quantity === 'low'
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : 'border-[#EAE4D5] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="bill-qty-input"
                        className="text-xs font-extrabold text-[#25362B]"
                      >
                        {t.billPhotoFieldQuantity}
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          billDraft.confidences.quantity === 'low'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : billDraft.confidences.quantity === 'medium'
                              ? 'bg-[#EFECE3] text-[#415347]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {t.confidenceLabels[billDraft.confidences.quantity]}
                      </span>
                    </div>
                    <input
                      id="bill-qty-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={billDraft.quantityText}
                      onChange={(e) => {
                        setBillConfirmError(null);
                        setBillDraft((prev) =>
                          prev
                            ? { ...prev, quantityText: e.target.value }
                            : prev,
                        );
                      }}
                      className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-white px-3.5 font-mono text-base font-bold text-[#17261C] tabular-nums focus:border-[#166534]"
                    />
                    {billDraft.convertedFrom && (
                      <p className="font-mono text-[11px] font-semibold text-[#56695C] tabular-nums">
                        {formatTemplate(t.convertedUnitTemplate, {
                          quantity: formatNumber(
                            billDraft.convertedFrom.quantity,
                            lang,
                            2,
                          ),
                          unit:
                            t.convertedUnits[billDraft.convertedFrom.unit] ??
                            billDraft.convertedFrom.unit,
                        })}
                      </p>
                    )}
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 space-y-1.5 sm:col-span-5 ${
                      billDraft.confidences.unit === 'low'
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : 'border-[#EAE4D5] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="bill-unit-input"
                        className="text-xs font-extrabold text-[#25362B]"
                      >
                        {t.billPhotoFieldUnit}
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          billDraft.confidences.unit === 'low'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : billDraft.confidences.unit === 'medium'
                              ? 'bg-[#EFECE3] text-[#415347]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {t.confidenceLabels[billDraft.confidences.unit]}
                      </span>
                    </div>
                    {billDraft.billType ? (
                      <select
                        id="bill-unit-input"
                        value={
                          billDraft.unit ||
                          EMISSION_FACTORS[
                            BILL_TYPE_TO_SOURCE[billDraft.billType]
                          ].inputUnit
                        }
                        onChange={(e) => {
                          const nextUnit = e.target.value;
                          setBillConfirmError(null);
                          setBillDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  unit: nextUnit,
                                  convertedFrom: undefined,
                                }
                              : prev,
                          );
                        }}
                        className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-white px-3.5 text-sm font-extrabold text-[#17261C] focus:border-[#166534]"
                      >
                        {BILL_TYPE_UNIT_OPTIONS[billDraft.billType].map(
                          (unitOpt) => (
                            <option key={unitOpt} value={unitOpt}>
                              {t.convertedUnits[unitOpt] ?? unitOpt}
                            </option>
                          ),
                        )}
                      </select>
                    ) : (
                      <p
                        id="bill-unit-input"
                        className="flex min-h-[48px] items-center rounded-xl border border-[#E5DEC9] bg-white px-3.5 text-sm font-extrabold text-[#17261C]"
                      >
                        —
                      </p>
                    )}
                  </div>
                </div>

                {/* Billing Month + Amount (₹) */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      billDraft.confidences.billingMonth === 'low'
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : 'border-[#EAE4D5] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="bill-month-input"
                        className="text-xs font-extrabold text-[#25362B]"
                      >
                        {t.billPhotoFieldMonth}
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          billDraft.confidences.billingMonth === 'low'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : billDraft.confidences.billingMonth === 'medium'
                              ? 'bg-[#EFECE3] text-[#415347]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {t.confidenceLabels[billDraft.confidences.billingMonth]}
                      </span>
                    </div>
                    <input
                      id="bill-month-input"
                      type="text"
                      maxLength={60}
                      placeholder={t.billPhotoMonthPlaceholder}
                      value={billDraft.billingMonth}
                      onChange={(e) =>
                        setBillDraft((prev) =>
                          prev
                            ? { ...prev, billingMonth: e.target.value }
                            : prev,
                        )
                      }
                      className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-white px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534]"
                    />
                  </div>

                  <div
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      billDraft.confidences.amountInr === 'low'
                        ? 'border-[#F59E0B] bg-[#FFFBEB]'
                        : 'border-[#EAE4D5] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="bill-amount-input"
                        className="text-xs font-extrabold text-[#25362B]"
                      >
                        {t.billPhotoFieldAmount}
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          billDraft.confidences.amountInr === 'low'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : billDraft.confidences.amountInr === 'medium'
                              ? 'bg-[#EFECE3] text-[#415347]'
                              : 'bg-[#DCFCE7] text-[#166534]'
                        }`}
                      >
                        {t.confidenceLabels[billDraft.confidences.amountInr]}
                      </span>
                    </div>
                    <input
                      id="bill-amount-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      placeholder={t.billPhotoAmountPlaceholder}
                      value={billDraft.amountInrText}
                      onChange={(e) =>
                        setBillDraft((prev) =>
                          prev
                            ? { ...prev, amountInrText: e.target.value }
                            : prev,
                        )
                      }
                      className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-white px-3.5 font-mono text-base font-bold text-[#17261C] tabular-nums focus:border-[#166534]"
                    />
                  </div>
                </div>
              </div>

              {billConfirmError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
                >
                  {billConfirmError}
                </p>
              )}

              {/* Mandatory confirmation step: Correct vs Edit */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={isConfirming || isProcessing}
                  onClick={() => void handleConfirmBillCorrect()}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#166534] px-4 py-3 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(22,101,52,0.2)] transition-colors duration-150 hover:bg-[#14532D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    {isConfirming
                      ? t.confirmAddingButton
                      : t.confirmCorrectButton}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isConfirming || isProcessing}
                  onClick={handleConfirmBillEdit}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-3 text-base font-extrabold text-[#17261C] transition-colors duration-150 hover:border-[#166534] hover:bg-[#F2F9F3] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <PencilLine
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t.confirmEditButton}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <PageFootnote showTalk t={t} />
    </div>
  );
}
