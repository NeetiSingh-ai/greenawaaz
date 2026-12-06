import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mic,
  PencilLine,
  Printer,
  ShieldCheck,
  Trees,
} from 'lucide-react';
import { roundTo } from '../engine/calculator.ts';
import type { CalculationResult } from '../engine/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import type {
  GreenPointsSummary,
  TreePledge,
} from '../marketplace/types.ts';
import type { CombinedPlanResult } from '../planner/types.ts';
import {
  buildDetailedReportFilename,
  deriveEffortLevel,
  exportReportPagesToPdf,
  generateReportId,
  resolveScenarioCutPercent,
  type DetailedReportFormValues,
  type PreparedForOption,
} from '../utils/detailedReport.ts';
import { buildResultsCsv } from '../utils/resultsExport.ts';
import { DonutChart } from './DonutChart.tsx';
import {
  describeEvaluatedScenarioTitle,
  describeGreenPointsLedgerAction,
  formatGreenPointsDate,
} from './MarketplaceBlocks.tsx';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

interface DetailedReportScreenProps {
  lang: Language;
  t: TranslationBundle;
  result: CalculationResult | null;
  planResult: CombinedPlanResult | null;
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  isDemoData: boolean;
  initialBusinessName: string;
  initialPeriod: string;
  customScenarioTitleMap?: ReadonlyMap<string, string>;
  onBusinessNameSync: (name: string) => void;
  onBackToMission: () => void;
}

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

export function DetailedReportScreen({
  lang,
  t,
  result,
  planResult,
  treePledges,
  greenPoints,
  isDemoData,
  initialBusinessName,
  initialPeriod,
  customScenarioTitleMap,
  onBusinessNameSync,
  onBackToMission,
}: DetailedReportScreenProps) {
  const [form, setForm] = useState<DetailedReportFormValues>(() => ({
    businessName: initialBusinessName,
    ownerName: '',
    location: '',
    industry: '',
    udyamNumber: '',
    reportingPeriod: initialPeriod,
    preparedFor: 'buyer',
  }));
  const [formError, setFormError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [reportId, setReportId] = useState<string>(() => generateReportId());
  const [generatedDate, setGeneratedDate] = useState<Date>(() => new Date());
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // Measure container width so A4 preview pages scale crisply to 320px phones without horizontal overflow
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(1);

  const page1Ref = useRef<HTMLDivElement | null>(null);
  const page2Ref = useRef<HTMLDivElement | null>(null);
  const page3Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!form.businessName && initialBusinessName) {
      setForm((prev) => ({ ...prev, businessName: initialBusinessName }));
    }
  }, [initialBusinessName, form.businessName]);

  useEffect(() => {
    if (!showPreview) return;
    const node = previewContainerRef.current;
    if (!node) return;
    const updateScale = () => {
      const available = node.clientWidth;
      if (available > 0) {
        setPreviewScale(Math.min(1, available / A4_WIDTH_PX));
      }
    };
    updateScale();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateScale);
      observer.observe(node);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [showPreview]);

  const preparedForLabels: Record<PreparedForOption, string> = useMemo(
    () => ({
      bank: t.mission.detailedReportPreparedForBank,
      government: t.mission.detailedReportPreparedForGov,
      buyer: t.mission.detailedReportPreparedForBuyer,
      other: t.mission.detailedReportPreparedForOther,
    }),
    [t],
  );

  const effortLabels = useMemo(
    () => ({
      low: t.mission.detailedReportEffortLow,
      medium: t.mission.detailedReportEffortMedium,
      high: t.mission.detailedReportEffortHigh,
    }),
    [t],
  );

  if (!result) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[#EAE4D5] bg-white p-8 text-center shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <FileText className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-extrabold text-[#17261C]">
          {t.emptyResultsTitle}
        </h1>
        <p className="text-base leading-relaxed text-[#46594C]">
          {t.emptyResultsBody}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onBackToMission}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-6 text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
          >
            <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.mission.moreBackToMission}</span>
          </button>
        </div>
      </section>
    );
  }

  const periodDisplay = form.reportingPeriod.trim() || initialPeriod;
  const businessDisplay = form.businessName.trim();
  const formattedGenDate = generatedDate.toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : 'en-IN',
    { day: '2-digit', month: 'short', year: 'numeric' },
  );

  const biggestSource =
    result.bySource.length > 0 && result.totalKgCo2e > 0
      ? result.bySource[0]
      : null;

  const planScenarios = planResult?.scenarios ?? [];
  const plannedSavedKg = planResult ? Math.max(0, planResult.netAvoidedKgCo2e) : 0;
  const plannedDropPercent =
    result.totalKgCo2e > 0
      ? roundTo((plannedSavedKg / result.totalKgCo2e) * 100, 1)
      : 0;
  const afterKg = planResult ? planResult.afterKgCo2e : result.totalKgCo2e;
  const afterTonnes = planResult
    ? planResult.afterTonnesCo2e
    : result.totalTonnesCo2e;
  const afterBarWidthPercent =
    result.totalKgCo2e > 0
      ? Math.max(0, Math.min(100, (afterKg / result.totalKgCo2e) * 100))
      : 100;

  const hasRupeeSavings =
    planResult !== null &&
    typeof planResult.totalMonthlyCostSavingsInr === 'number' &&
    Number.isFinite(planResult.totalMonthlyCostSavingsInr);
  const hasAnyRowRupees = planScenarios.some(
    (sc) => typeof sc.monthlyCostSavingsInr === 'number',
  );

  const totalTreesPledged = treePledges.reduce((sum, p) => sum + p.trees, 0);
  const totalTreesKgPerYear = treePledges.reduce(
    (sum, p) => sum + p.estimatedKgPerYear,
    0,
  );

  const handleGeneratePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setPdfError(null);
    if (!form.businessName.trim()) {
      setFormError(t.mission.detailedReportBusinessNameError);
      return;
    }
    onBusinessNameSync(form.businessName.trim());
    setReportId(generateReportId());
    setGeneratedDate(new Date());
    setShowPreview(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = async () => {
    setPdfError(null);
    const pages = [page1Ref.current, page2Ref.current, page3Ref.current].filter(
      (node): node is HTMLDivElement => node !== null,
    );
    if (pages.length === 0) return;

    setIsExportingPdf(true);
    try {
      const filename = buildDetailedReportFilename(
        businessDisplay,
        periodDisplay,
        'pdf',
      );
      await exportReportPagesToPdf(pages, filename);
    } catch {
      setPdfError(t.mission.detailedReportPdfError);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildResultsCsv({
      result,
      factoryName: businessDisplay,
      periodLabel: periodDisplay,
      sourceLabel: (src) => t.sources[src],
      unitLabel: (unit) => t.units[unit],
    });
    const filename = buildDetailedReportFilename(
      businessDisplay,
      periodDisplay,
      'csv',
    );
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
  };

  const handlePrint = () => {
    window.print();
  };

  const renderPageFooter = (pageNum: number, totalPages: number) => (
    <footer className="mt-auto flex items-center justify-between gap-4 border-t border-[#D8D1C0] pt-3 text-[11px] font-semibold text-[#46594C]">
      <span className="font-mono">
        {t.mission.detailedReportIdLabel}: {reportId}
      </span>
      <span>{t.mission.detailedReportFooterGenerated}</span>
      <span className="font-mono tabular-nums">
        {formatTemplate(t.mission.detailedReportFooterPageTemplate, {
          count: pageNum,
          max: totalPages,
        })}
      </span>
    </footer>
  );

  const renderRunningHeader = () => (
    <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#E5DEC9] pb-2.5">
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#14532D]">
          {t.appName}
        </p>
        <p className="truncate text-xs font-bold text-[#2C3B31]">
          {businessDisplay} · {periodDisplay}
        </p>
      </div>
      {isDemoData && (
        <span className="rounded-md border border-[#F59E0B] bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#92400E] shrink-0">
          {t.mission.detailedReportDemoBanner}
        </span>
      )}
    </div>
  );

  const scaledFrameHeight = Math.round(A4_HEIGHT_PX * previewScale);

  return (
    <div className="space-y-6">
      {/* ─── STEP A: SHORT REPORT INPUT FORM ─── */}
      {!showPreview && (
        <section className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-6 print:hidden">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
                {t.mission.detailedReportFormHeading}
              </h1>
            </div>
            <p className="text-base text-[#374B3E]">
              {t.mission.detailedReportFormSubtitle}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] px-4 py-3 text-sm font-bold text-[#14532D]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.mission.detailedReportPrivacyNote}</span>
          </div>

          <form
            onSubmit={handleGeneratePreview}
            noValidate
            className="space-y-4"
          >
            {/* Business name (required) */}
            <div className="space-y-1.5">
              <label
                htmlFor="dr-business-name"
                className="block text-base font-extrabold text-[#17261C]"
              >
                {t.mission.detailedReportBusinessNameLabel}
              </label>
              <input
                id="dr-business-name"
                type="text"
                required
                maxLength={100}
                value={form.businessName}
                onChange={(e) => {
                  setFormError(null);
                  setForm((prev) => ({ ...prev, businessName: e.target.value }));
                }}
                placeholder={t.mission.detailedReportBusinessNamePlaceholder}
                className="min-h-[50px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-semibold text-[#17261C] focus:border-[#14532D] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="dr-owner-name"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportOwnerNameLabel}
                </label>
                <input
                  id="dr-owner-name"
                  type="text"
                  maxLength={80}
                  value={form.ownerName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, ownerName: e.target.value }))
                  }
                  placeholder={t.mission.detailedReportOwnerNamePlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dr-location"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportLocationLabel}
                </label>
                <input
                  id="dr-location"
                  type="text"
                  maxLength={90}
                  value={form.location}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder={t.mission.detailedReportLocationPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dr-industry"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportIndustryLabel}
                </label>
                <input
                  id="dr-industry"
                  type="text"
                  maxLength={80}
                  value={form.industry}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, industry: e.target.value }))
                  }
                  placeholder={t.mission.detailedReportIndustryPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dr-udyam"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportUdyamLabel}
                </label>
                <input
                  id="dr-udyam"
                  type="text"
                  maxLength={40}
                  value={form.udyamNumber}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      udyamNumber: e.target.value,
                    }))
                  }
                  placeholder={t.mission.detailedReportUdyamPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 font-mono text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dr-period"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportPeriodLabel}
                </label>
                <input
                  id="dr-period"
                  type="text"
                  maxLength={60}
                  value={form.reportingPeriod}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      reportingPeriod: e.target.value,
                    }))
                  }
                  placeholder={t.mission.detailedReportPeriodPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="dr-prepared-for"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportPreparedForLabel}
                </label>
                <select
                  id="dr-prepared-for"
                  value={form.preparedFor}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      preparedFor: e.target.value as PreparedForOption,
                    }))
                  }
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-3.5 text-base font-bold text-[#17261C] focus:border-[#14532D] focus:bg-white"
                >
                  <option value="bank">
                    {t.mission.detailedReportPreparedForBank}
                  </option>
                  <option value="government">
                    {t.mission.detailedReportPreparedForGov}
                  </option>
                  <option value="buyer">
                    {t.mission.detailedReportPreparedForBuyer}
                  </option>
                  <option value="other">
                    {t.mission.detailedReportPreparedForOther}
                  </option>
                </select>
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 py-3 text-base font-bold text-[#991B1B]"
              >
                {formError}
              </p>
            )}

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-6 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(20,83,45,0.2)] transition-colors hover:bg-[#166534] sm:w-auto"
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                <span>{t.mission.detailedReportGenerateButton}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ─── STEP B: A4 PREVIEW + DOWNLOAD PDF / CSV / PRINT ─── */}
      {showPreview && (
        <div className="space-y-5">
          {/* Action Toolbar (hidden when printing) */}
          <div className="rounded-2xl border border-[#E6DFCE] bg-white p-4 shadow-[0_4px_14px_rgba(23,38,28,0.05)] space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#14532D]">
                {t.mission.detailedReportPreviewBadge}
              </p>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D4CFC1] bg-[#FAF7F0] px-4 text-sm font-bold text-[#17261C] hover:border-[#14532D]"
              >
                <PencilLine className="h-4 w-4" aria-hidden="true" />
                <span>{t.mission.detailedReportEditDetailsButton}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#14532D] px-5 text-base font-extrabold text-white shadow-[0_4px_14px_rgba(20,83,45,0.22)] transition-colors hover:bg-[#166534] disabled:opacity-65"
              >
                {isExportingPdf ? (
                  <Loader2
                    className="h-5 w-5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isExportingPdf
                    ? t.mission.detailedReportGeneratingPdfButton
                    : t.mission.detailedReportDownloadPdfButton}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-white px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
              >
                <FileSpreadsheet
                  className="h-5 w-5 text-[#14532D] shrink-0"
                  aria-hidden="true"
                />
                <span>{t.mission.detailedReportDownloadCsvButton}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#14532D] bg-[#ECF7EE] px-5 text-base font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7]"
              >
                <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.detailedReportPrintButton}</span>
              </button>
            </div>

            {pdfError && (
              <p
                role="alert"
                className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 py-2.5 text-sm font-bold text-[#991B1B]"
              >
                {pdfError}
              </p>
            )}
          </div>

          {/* 3-Page A4 Preview Container (100% identical to generated PDF) */}
          <div ref={previewContainerRef} className="w-full space-y-6 print:space-y-0">
            {/* ══════════ PAGE 1: COVER + SUMMARY + EMISSIONS BY SOURCE & DONUT ══════════ */}
            <div
              data-a4-frame="true"
              className="mx-auto overflow-hidden rounded-xl border border-[#D4CFC1] bg-white shadow-[0_12px_32px_rgba(23,38,28,0.1)]"
              style={{
                width: Math.round(A4_WIDTH_PX * previewScale),
                height: scaledFrameHeight,
              }}
            >
              <div
                data-a4-scale-wrapper="true"
                style={{
                  width: A4_WIDTH_PX,
                  height: A4_HEIGHT_PX,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <div
                  ref={page1Ref}
                  data-a4-page="true"
                  className="flex h-[1123px] w-[794px] flex-col bg-white px-10 py-9 text-[#17261C]"
                >
                  {/* 1. COVER BLOCK */}
                  <header className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#14532D]">
                            {t.appName}
                          </span>
                          {isDemoData && (
                            <span className="rounded-md border border-[#F59E0B] bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-[#92400E]">
                              {t.mission.detailedReportDemoBanner}
                            </span>
                          )}
                        </div>
                        <h1 className="text-2xl font-extrabold leading-tight text-[#14532D]">
                          {t.mission.detailedReportCoverTitle}
                        </h1>
                      </div>

                      <div className="rounded-xl border border-[#D4E6D6] bg-white px-3.5 py-2 text-right text-xs shrink-0 space-y-0.5">
                        <p className="font-mono font-extrabold text-[#14532D]">
                          {t.mission.detailedReportIdLabel}: {reportId}
                        </p>
                        <p className="font-semibold text-[#46594C]">
                          {t.mission.detailedReportGeneratedDateLabel}:{' '}
                          {formattedGenDate}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-x-5 gap-y-2 border-t border-[#D4E6D6] pt-3 text-xs">
                      <div>
                        <p className="font-bold text-[#46594C]">
                          {t.mission.detailedReportBusinessNameLabel.replace(
                            /\s*\*$/,
                            '',
                          )}
                        </p>
                        <p className="text-sm font-extrabold text-[#17261C]">
                          {businessDisplay}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-[#46594C]">
                          {t.mission.detailedReportPeriodLabel}
                        </p>
                        <p className="text-sm font-extrabold text-[#17261C]">
                          {periodDisplay}
                        </p>
                      </div>
                      <div>
                        <p className="font-bold text-[#46594C]">
                          {t.mission.detailedReportPreparedForLabel}
                        </p>
                        <p className="text-sm font-extrabold text-[#17261C]">
                          {preparedForLabels[form.preparedFor]}
                        </p>
                      </div>

                      {form.ownerName.trim() && (
                        <div>
                          <p className="font-bold text-[#46594C]">
                            {t.mission.detailedReportOwnerNameLabel.replace(
                              /\s*\(.*\)$/,
                              '',
                            )}
                          </p>
                          <p className="font-bold text-[#17261C]">
                            {form.ownerName.trim()}
                          </p>
                        </div>
                      )}

                      {form.location.trim() && (
                        <div>
                          <p className="font-bold text-[#46594C]">
                            {t.mission.detailedReportLocationLabel.replace(
                              /\s*\(.*\)$/,
                              '',
                            )}
                          </p>
                          <p className="font-bold text-[#17261C]">
                            {form.location.trim()}
                          </p>
                        </div>
                      )}

                      {form.industry.trim() && (
                        <div>
                          <p className="font-bold text-[#46594C]">
                            {t.mission.detailedReportIndustryLabel.replace(
                              /\s*\(.*\)$/,
                              '',
                            )}
                          </p>
                          <p className="font-bold text-[#17261C]">
                            {form.industry.trim()}
                          </p>
                        </div>
                      )}

                      {form.udyamNumber.trim() && (
                        <div className="col-span-2">
                          <p className="font-bold text-[#46594C]">
                            {t.mission.detailedReportUdyamLabel.replace(
                              /\s*\(.*\)$/,
                              '',
                            )}
                          </p>
                          <p className="font-mono font-bold text-[#17261C]">
                            {form.udyamNumber.trim()}
                          </p>
                        </div>
                      )}
                    </div>
                  </header>

                  {/* 2. SUMMARY BOX */}
                  <section className="mt-5 space-y-2.5">
                    <h2 className="text-base font-extrabold text-[#17261C]">
                      {t.mission.detailedReportSummaryHeading}
                    </h2>
                    <div
                      className={`grid gap-3 ${
                        hasRupeeSavings ? 'grid-cols-4' : 'grid-cols-3'
                      }`}
                    >
                      <div className="rounded-xl border border-[#D4E6D6] bg-[#FAF7F0] p-3.5">
                        <p className="text-[11px] font-bold text-[#46594C]">
                          {t.mission.detailedReportTotalEmissionsLabel}
                        </p>
                        <p className="mt-1 font-mono text-xl font-extrabold text-[#14532D] tabular-nums">
                          {formatNumber(result.totalTonnesCo2e, lang, 2)}{' '}
                          <span className="font-sans text-xs font-bold">
                            {t.donutChartShortUnit}
                          </span>
                        </p>
                        <p className="font-mono text-xs font-semibold text-[#46594C] tabular-nums">
                          {formatNumber(result.totalKgCo2e, lang, 0)} kg CO₂
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3.5">
                        <p className="text-[11px] font-bold text-[#46594C]">
                          {t.mission.detailedReportBiggestSourceLabel}
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-[#17261C]">
                          {biggestSource ? t.sources[biggestSource.source] : '—'}
                        </p>
                        <p className="font-mono text-xs font-bold text-[#14532D] tabular-nums">
                          {biggestSource
                            ? `${formatNumber(biggestSource.sharePercent, lang, 1)}%`
                            : '0%'}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] p-3.5">
                        <p className="text-[11px] font-bold text-[#354E3D]">
                          {t.mission.detailedReportPlannedCutLabel}
                        </p>
                        <p className="mt-1 font-mono text-xl font-extrabold text-[#14532D] tabular-nums">
                          {formatNumber(plannedSavedKg, lang, 0)}{' '}
                          <span className="font-sans text-xs font-bold">
                            kg
                          </span>
                        </p>
                        <p className="font-mono text-xs font-bold text-[#15803D] tabular-nums">
                          -{formatNumber(plannedDropPercent, lang, 1)}%
                        </p>
                      </div>

                      {hasRupeeSavings && planResult && (
                        <div className="rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] p-3.5">
                          <p className="text-[11px] font-bold text-[#354E3D]">
                            {t.mission.detailedReportRupeesSavedLabel}
                          </p>
                          <p className="mt-1 font-mono text-xl font-extrabold text-[#14532D] tabular-nums">
                            ₹
                            {formatNumber(
                              Math.abs(
                                planResult.totalMonthlyCostSavingsInr ?? 0,
                              ),
                              lang,
                              0,
                            )}
                          </p>
                          <p className="text-xs font-semibold text-[#354E3D]">
                            {t.mission.step3AfterLabel}
                          </p>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* 3. EMISSIONS BY SOURCE TABLE + DONUT CHART */}
                  <section className="mt-5 space-y-3">
                    <h2 className="text-base font-extrabold text-[#17261C]">
                      {t.mission.detailedReportEmissionsTableHeading}
                    </h2>

                    <table className="w-full border-collapse overflow-hidden rounded-xl border border-[#E5DEC9] text-xs">
                      <thead>
                        <tr className="bg-[#FAF7F0] text-left font-extrabold text-[#2C3B31]">
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColSource}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2 text-right">
                            {t.mission.detailedReportColQty}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColUnit}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2 text-right">
                            {t.mission.detailedReportColKgCo2}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2 text-right">
                            {t.mission.detailedReportColShare}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE2]">
                        {result.bySource.map((src) => (
                          <tr key={src.source} className="bg-white">
                            <td className="px-3 py-2 font-bold text-[#17261C]">
                              {t.sources[src.source]}
                              {src.needsReview && (
                                <span className="ml-0.5 text-[#D97706]">*</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                              {formatNumber(src.totalQuantity, lang, 2)}
                            </td>
                            <td className="px-3 py-2 text-[#46594C]">
                              {t.units[src.unit]}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                              {formatNumber(src.kgCo2e, lang, 0)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-[#14532D] tabular-nums">
                              {formatNumber(src.sharePercent, lang, 1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                      <DonutChart
                        sources={result.bySource}
                        totalTonnesCo2e={result.totalTonnesCo2e}
                        totalKgCo2e={result.totalKgCo2e}
                        lang={lang}
                        t={t}
                      />
                    </div>
                  </section>

                  {renderPageFooter(1, 3)}
                </div>
              </div>
            </div>

            {/* ══════════ PAGE 2: REDUCTION PLAN + GREEN ACTIONS & POINTS ══════════ */}
            <div
              data-a4-frame="true"
              className="mx-auto overflow-hidden rounded-xl border border-[#D4CFC1] bg-white shadow-[0_12px_32px_rgba(23,38,28,0.1)]"
              style={{
                width: Math.round(A4_WIDTH_PX * previewScale),
                height: scaledFrameHeight,
              }}
            >
              <div
                data-a4-scale-wrapper="true"
                style={{
                  width: A4_WIDTH_PX,
                  height: A4_HEIGHT_PX,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <div
                  ref={page2Ref}
                  data-a4-page="true"
                  className="flex h-[1123px] w-[794px] flex-col bg-white px-10 py-9 text-[#17261C]"
                >
                  {renderRunningHeader()}

                  {/* 4. REDUCTION PLAN */}
                  <section className="space-y-4">
                    <h2 className="text-lg font-extrabold text-[#14532D]">
                      {t.mission.detailedReportPlanHeading}
                    </h2>

                    {planScenarios.length === 0 ? (
                      <p className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-4 text-sm font-medium text-[#46594C]">
                        {t.mission.detailedReportPlanEmpty}
                      </p>
                    ) : (
                      <table className="w-full border-collapse overflow-hidden rounded-xl border border-[#E5DEC9] text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F0] text-left font-extrabold text-[#2C3B31]">
                            <th className="border-b border-[#E5DEC9] px-3 py-2.5">
                              {t.mission.detailedReportColAction}
                            </th>
                            <th className="border-b border-[#E5DEC9] px-3 py-2.5 text-right">
                              {t.mission.detailedReportColCut}
                            </th>
                            <th className="border-b border-[#E5DEC9] px-3 py-2.5 text-right">
                              {t.mission.detailedReportColKgSaved}
                            </th>
                            {hasAnyRowRupees && (
                              <th className="border-b border-[#E5DEC9] px-3 py-2.5 text-right">
                                {t.mission.detailedReportColRupeesSaved}
                              </th>
                            )}
                            <th className="border-b border-[#E5DEC9] px-3 py-2.5 text-right">
                              {t.mission.detailedReportColEffort}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0ECE2]">
                          {planScenarios.map((sc) => {
                            const title = describeEvaluatedScenarioTitle(
                              sc,
                              lang,
                              t,
                              customScenarioTitleMap,
                            );
                            const effort = deriveEffortLevel(sc);
                            const pctVal = resolveScenarioCutPercent(sc, result);
                            return (
                              <tr key={sc.id} className="bg-white">
                                <td className="px-3 py-2.5">
                                  <p className="font-extrabold text-[#17261C]">
                                    {title}
                                  </p>
                                  <p className="text-[11px] font-semibold text-[#526558]">
                                    {t.sources[sc.targetSource]}
                                  </p>
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                                  {pctVal}%
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-extrabold text-[#14532D] tabular-nums">
                                  {formatNumber(
                                    Math.max(0, sc.emissionsAvoidedKg),
                                    lang,
                                    0,
                                  )}
                                </td>
                                {hasAnyRowRupees && (
                                  <td className="px-3 py-2.5 text-right font-mono font-bold text-[#15803D] tabular-nums">
                                    {typeof sc.monthlyCostSavingsInr ===
                                    'number'
                                      ? `₹${formatNumber(
                                          Math.abs(sc.monthlyCostSavingsInr),
                                          lang,
                                          0,
                                        )}`
                                      : '—'}
                                  </td>
                                )}
                                <td className="px-3 py-2.5 text-right font-bold text-[#2C3B31]">
                                  {effortLabels[effort]}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}

                    {/* Combined Before and After Visual */}
                    <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-5 space-y-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#14532D]">
                          {t.mission.detailedReportBeforeAfterHeading}
                        </h3>
                        <p className="font-mono text-sm font-extrabold text-[#14532D] tabular-nums">
                          -{formatNumber(plannedSavedKg, lang, 0)} kg CO₂ (-
                          {formatNumber(plannedDropPercent, lang, 1)}%)
                          {hasRupeeSavings && planResult
                            ? ` · ₹${formatNumber(
                                Math.abs(
                                  planResult.totalMonthlyCostSavingsInr ?? 0,
                                ),
                                lang,
                                0,
                              )}`
                            : ''}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-bold text-[#2C3B31]">
                            <span>{t.mission.step3BeforeLabel}</span>
                            <span className="font-mono tabular-nums">
                              {formatNumber(result.totalTonnesCo2e, lang, 2)}{' '}
                              {t.donutChartShortUnit} (
                              {formatNumber(result.totalKgCo2e, lang, 0)} kg)
                            </span>
                          </div>
                          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#E5DEC9]">
                            <div className="h-full w-full rounded-full bg-[#64748B]" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-extrabold text-[#14532D]">
                            <span>{t.mission.step3AfterLabel}</span>
                            <span className="font-mono tabular-nums">
                              {formatNumber(afterTonnes, lang, 2)}{' '}
                              {t.donutChartShortUnit} (
                              {formatNumber(afterKg, lang, 0)} kg)
                            </span>
                          </div>
                          <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#DCECE0]">
                            <div
                              className="h-full rounded-full bg-[#15803D]"
                              style={{
                                width: `${afterKg > 0 ? Math.max(4, afterBarWidthPercent) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* 5. GREEN ACTIONS AND POINTS */}
                  <section className="mt-7 space-y-3.5">
                    <h2 className="text-lg font-extrabold text-[#14532D]">
                      {t.mission.detailedReportGreenActionsHeading}
                    </h2>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-2">
                        <div className="flex items-center gap-2 text-[#0F766E]">
                          <Trees className="h-5 w-5" aria-hidden="true" />
                          <h3 className="text-sm font-extrabold">
                            {t.mission.detailedReportTreesPledgedLabel}
                          </h3>
                        </div>
                        {totalTreesPledged > 0 ? (
                          <div className="space-y-1">
                            <p className="font-mono text-2xl font-extrabold text-[#115E59] tabular-nums">
                              {formatNumber(totalTreesPledged, lang, 0)}{' '}
                              <span className="font-sans text-sm font-bold">
                                {t.marketplaceTreesUnitLabel}
                              </span>
                            </p>
                            <p className="text-xs font-semibold text-[#115E59]">
                              {formatTemplate(
                                t.marketplaceTreesEstimateTemplate,
                                {
                                  kg: formatNumber(
                                    totalTreesKgPerYear,
                                    lang,
                                    0,
                                  ),
                                },
                              )}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-[#2F4E4B]">
                            {t.mission.detailedReportTreesNone}
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-1.5">
                        <div className="flex items-center gap-2 text-[#B45309]">
                          <Award className="h-5 w-5" aria-hidden="true" />
                          <h3 className="text-sm font-extrabold">
                            {t.mission.detailedReportGreenPointsLabel}
                          </h3>
                        </div>
                        <p className="font-mono text-2xl font-extrabold text-[#92400E] tabular-nums">
                          {formatNumber(greenPoints.totalPoints, lang, 0)}{' '}
                          <span className="font-sans text-sm font-bold">
                            {t.marketplacePointsBalanceUnit}
                          </span>
                        </p>
                        <p className="text-[11px] font-bold text-[#78350F]">
                          {t.mission.gpEvidenceSelfReported}:{' '}
                          {formatNumber(
                            greenPoints.byEvidence.selfReportedPoints,
                            lang,
                            0,
                          )}{' '}
                          · {t.mission.gpEvidenceDocumentAdded}:{' '}
                          {formatNumber(
                            greenPoints.byEvidence.documentAddedPoints,
                            lang,
                            0,
                          )}{' '}
                          · {t.mission.gpEvidenceThirdParty}:{' '}
                          {t.mission.gpNotAvailableYet}
                        </p>
                        <p className="text-[11px] font-semibold text-[#78350F]">
                          {t.marketplacePointsDisclaimer}
                        </p>
                      </div>
                    </div>

                    {/* Green Points Ledger Table inside PDF */}
                    {greenPoints.ledger.length > 0 && (
                      <div className="space-y-1.5">
                        <h3 className="text-xs font-extrabold text-[#25362B]">
                          {t.mission.gpLedgerHeading}
                        </h3>
                        <table className="w-full border-collapse overflow-hidden rounded-xl border border-[#E5DEC9] text-[11px]">
                          <thead>
                            <tr className="bg-[#FAF7F0] text-left font-extrabold text-[#2C3B31]">
                              <th className="border-b border-[#E5DEC9] px-2.5 py-1.5">
                                {t.mission.gpLedgerColDate}
                              </th>
                              <th className="border-b border-[#E5DEC9] px-2.5 py-1.5">
                                {t.mission.gpLedgerColAction}
                              </th>
                              <th className="border-b border-[#E5DEC9] px-2.5 py-1.5">
                                {t.mission.gpLedgerColEvidence}
                              </th>
                              <th className="border-b border-[#E5DEC9] px-2.5 py-1.5 text-right">
                                {t.mission.gpLedgerColPoints}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE2]">
                            {greenPoints.ledger.slice(0, 6).map((row) => (
                              <tr key={row.id} className="bg-white">
                                <td className="px-2.5 py-1.5 font-mono text-[#526558] whitespace-nowrap">
                                  {formatGreenPointsDate(row.date, lang)}
                                </td>
                                <td className="px-2.5 py-1.5 font-semibold text-[#17261C]">
                                  {describeGreenPointsLedgerAction(
                                    row,
                                    lang,
                                    t,
                                    customScenarioTitleMap,
                                  )}
                                  {row.capped
                                    ? ` (${t.mission.gpCappedBadge})`
                                    : ''}
                                </td>
                                <td className="px-2.5 py-1.5 font-bold text-[#374B3E] whitespace-nowrap">
                                  {row.evidence === 'document_added'
                                    ? t.mission.gpEvidenceDocumentAdded
                                    : t.mission.gpEvidenceSelfReported}
                                </td>
                                <td className="px-2.5 py-1.5 text-right font-mono font-extrabold text-[#14532D] tabular-nums whitespace-nowrap">
                                  {row.capped
                                    ? `0`
                                    : `+${formatNumber(row.points, lang, 0)}`}
                                </td>
                              </tr>
                            ))}
                            <tr className="bg-[#F8F8F6] text-[#6B7280]">
                              <td className="px-2.5 py-1.5 font-mono">—</td>
                              <td className="px-2.5 py-1.5 font-semibold">
                                {t.mission.gpEvidenceThirdParty}
                              </td>
                              <td className="px-2.5 py-1.5 font-bold">
                                {t.mission.gpNotAvailableYet}
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-mono">
                                —
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {renderPageFooter(2, 3)}
                </div>
              </div>
            </div>

            {/* ══════════ PAGE 3: METHODOLOGY + BASIS & STATUS + DECLARATION ══════════ */}
            <div
              data-a4-frame="true"
              className="mx-auto overflow-hidden rounded-xl border border-[#D4CFC1] bg-white shadow-[0_12px_32px_rgba(23,38,28,0.1)]"
              style={{
                width: Math.round(A4_WIDTH_PX * previewScale),
                height: scaledFrameHeight,
              }}
            >
              <div
                data-a4-scale-wrapper="true"
                style={{
                  width: A4_WIDTH_PX,
                  height: A4_HEIGHT_PX,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                }}
              >
                <div
                  ref={page3Ref}
                  data-a4-page="true"
                  className="flex h-[1123px] w-[794px] flex-col bg-white px-10 py-9 text-[#17261C]"
                >
                  {renderRunningHeader()}

                  {/* 6. HOW THE FIGURES WERE CALCULATED */}
                  <section className="space-y-3.5">
                    <h2 className="text-lg font-extrabold text-[#14532D]">
                      {t.mission.detailedReportMethodologyHeading}
                    </h2>

                    <div className="rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] px-4 py-3 text-xs font-bold leading-relaxed text-[#14532D]">
                      {t.mission.detailedReportFormulaNotice}
                    </div>

                    <table className="w-full border-collapse overflow-hidden rounded-xl border border-[#E5DEC9] text-xs">
                      <thead>
                        <tr className="bg-[#FAF7F0] text-left font-extrabold text-[#2C3B31]">
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColSource}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColFactor}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColFactorSource}
                          </th>
                          <th className="border-b border-[#E5DEC9] px-3 py-2">
                            {t.mission.detailedReportColVersion}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE2]">
                        {result.factorsUsed.map((factor) => (
                          <tr key={factor.sourceId} className="bg-white">
                            <td className="px-3 py-2.5 font-extrabold text-[#17261C]">
                              {t.sources[factor.sourceId]}
                              {factor.status === 'needs_review' && (
                                <span className="ml-0.5 text-[#D97706]">*</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold tabular-nums whitespace-nowrap">
                              {factor.value} {t.factorUnits[factor.sourceId]}
                            </td>
                            <td className="px-3 py-2.5 text-[#374B3E]">
                              {t.factorSourceText[factor.sourceId]}
                            </td>
                            <td className="px-3 py-2.5 text-[#46594C] whitespace-nowrap">
                              {t.factorVersionText[factor.sourceId]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>

                  {/* 7. BASIS AND STATUS */}
                  <section className="mt-7 rounded-2xl border border-[#E6C78B] bg-[#FFFBEB] p-5 space-y-1.5">
                    <h2 className="text-sm font-extrabold text-[#78350F]">
                      {t.mission.detailedReportBasisHeading}
                    </h2>
                    <p className="text-sm font-semibold leading-relaxed text-[#5C3D12]">
                      {t.mission.detailedReportBasisBody}
                    </p>
                  </section>

                  {/* 8. DECLARATION WITH NAME, DATE, SIGNATURE LINE */}
                  <section className="mt-7 rounded-2xl border border-[#D4CFC1] bg-[#FAF7F0] p-6 space-y-5">
                    <h2 className="text-base font-extrabold text-[#17261C]">
                      {t.mission.detailedReportDeclarationHeading}
                    </h2>
                    <p className="text-sm font-semibold leading-relaxed text-[#17261C]">
                      “{t.mission.detailedReportDeclarationText}”
                    </p>

                    <div className="grid grid-cols-3 gap-6 pt-6 text-xs">
                      <div>
                        <div className="min-h-[28px] border-b border-[#526558] pb-1 text-sm font-extrabold text-[#17261C]">
                          {form.ownerName.trim() || businessDisplay}
                        </div>
                        <p className="mt-1.5 font-bold text-[#46594C]">
                          {form.ownerName.trim()
                            ? `${form.ownerName.trim()} (${businessDisplay})`
                            : businessDisplay}
                        </p>
                      </div>

                      <div>
                        <div className="min-h-[28px] border-b border-[#526558] pb-1 font-mono text-sm font-bold text-[#17261C]">
                          {formattedGenDate}
                        </div>
                        <p className="mt-1.5 font-bold text-[#46594C]">
                          {t.mission.detailedReportDateLabel}
                        </p>
                      </div>

                      <div>
                        <div className="min-h-[28px] border-b border-[#526558] pb-1" />
                        <p className="mt-1.5 font-bold text-[#46594C]">
                          {t.mission.detailedReportSignatureLabel}
                        </p>
                      </div>
                    </div>
                  </section>

                  {renderPageFooter(3, 3)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
