import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  FileCheck2,
  Fingerprint,
  Loader2,
  Lock,
  Mic,
  PencilLine,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { roundTo } from '../engine/calculator.ts';
import type { CalculationResult } from '../engine/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import type { GreenPointsSummary } from '../marketplace/types.ts';
import type { CombinedPlanResult } from '../planner/types.ts';
import {
  exportReportPagesToPdf,
  resolveScenarioCutPercent,
} from '../utils/detailedReport.ts';
import {
  buildCertificateFilename,
  buildCertificateSummaryText,
  computeFiguresFingerprint,
  generateCertificateId,
  type CertificateFiguresPayload,
  type GreenCertificateFormValues,
} from '../utils/greenCertificate.ts';
import { describeEvaluatedScenarioTitle } from './MarketplaceBlocks.tsx';

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

interface GreenCertificateScreenProps {
  lang: Language;
  t: TranslationBundle;
  result: CalculationResult | null;
  planResult: CombinedPlanResult | null;
  greenPoints: GreenPointsSummary;
  isDemoData: boolean;
  initialBusinessName: string;
  initialMonth: string;
  customScenarioTitleMap?: ReadonlyMap<string, string>;
  onBusinessNameSync: (name: string) => void;
  onBackToMission: () => void;
}

export function GreenCertificateScreen({
  lang,
  t,
  result,
  planResult,
  greenPoints,
  isDemoData,
  initialBusinessName,
  initialMonth,
  customScenarioTitleMap,
  onBusinessNameSync,
  onBackToMission,
}: GreenCertificateScreenProps) {
  const [form, setForm] = useState<GreenCertificateFormValues>(() => ({
    businessName: initialBusinessName,
    ownerName: '',
    location: '',
    industry: '',
    udyamNumber: '',
    month: initialMonth,
  }));
  const [formError, setFormError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [certificateId, setCertificateId] = useState<string>(() =>
    generateCertificateId(),
  );
  const [generatedDate, setGeneratedDate] = useState<Date>(() => new Date());
  const [fingerprint, setFingerprint] = useState<string>('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const certPageRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(1);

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

  const monthDisplay = form.month.trim() || initialMonth;
  const businessDisplay = form.businessName.trim();
  const planScenarios = useMemo(
    () => planResult?.scenarios ?? [],
    [planResult],
  );

  const plannedSavedKg = planResult
    ? Math.max(0, planResult.netAvoidedKgCo2e)
    : 0;
  const plannedDropPercent =
    result && result.totalKgCo2e > 0
      ? roundTo((plannedSavedKg / result.totalKgCo2e) * 100, 1)
      : 0;

  const hasRupeeSavings =
    planResult !== null &&
    typeof planResult.totalMonthlyCostSavingsInr === 'number' &&
    Number.isFinite(planResult.totalMonthlyCostSavingsInr);

  const actionRows = useMemo(() => {
    if (!result) return [];
    return planScenarios.map((sc) => ({
      id: sc.id,
      title: describeEvaluatedScenarioTitle(
        sc,
        lang,
        t,
        customScenarioTitleMap,
      ),
      sourceLabel: t.sources[sc.targetSource],
      sourceId: sc.targetSource,
      percentCut: resolveScenarioCutPercent(sc, result),
      kgSaved: Math.max(0, sc.emissionsAvoidedKg),
    }));
  }, [planScenarios, result, lang, t, customScenarioTitleMap]);

  const figuresPayload: CertificateFiguresPayload | null = useMemo(() => {
    if (!result || !businessDisplay) return null;
    return {
      businessName: businessDisplay,
      month: monthDisplay,
      baselineKgCo2e: result.totalKgCo2e,
      baselineTonnesCo2e: result.totalTonnesCo2e,
      plannedReductionKgCo2e: plannedSavedKg,
      plannedReductionPercent: plannedDropPercent,
      actions: actionRows.map((row) => ({
        title: row.title,
        source: row.sourceId,
        percentCut: row.percentCut,
        kgSaved: row.kgSaved,
      })),
      monthlyRupeesSaved:
        hasRupeeSavings && planResult
          ? Math.abs(planResult.totalMonthlyCostSavingsInr ?? 0)
          : null,
      greenPointsTotal: greenPoints.totalPoints,
      selfReportedPoints: greenPoints.byEvidence.selfReportedPoints,
      documentAddedPoints: greenPoints.byEvidence.documentAddedPoints,
      isDemoData,
    };
  }, [
    result,
    businessDisplay,
    monthDisplay,
    plannedSavedKg,
    plannedDropPercent,
    actionRows,
    hasRupeeSavings,
    planResult,
    greenPoints,
    isDemoData,
  ]);

  useEffect(() => {
    if (!figuresPayload) {
      setFingerprint('');
      return;
    }
    let active = true;
    void computeFiguresFingerprint(figuresPayload).then((hash) => {
      if (active) setFingerprint(hash);
    });
    return () => {
      active = false;
    };
  }, [figuresPayload]);

  if (!result) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-[#EAE4D5] bg-white p-8 text-center shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <Award className="h-7 w-7" aria-hidden="true" />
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

  const formattedGenDate = generatedDate.toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : 'en-IN',
    { day: '2-digit', month: 'short', year: 'numeric' },
  );

  const headlineText = formatTemplate(t.mission.certHeadlineTemplate, {
    name: businessDisplay || '—',
    kg: formatNumber(plannedSavedKg, lang, 0),
    percent: formatNumber(plannedDropPercent, lang, 1),
    label: monthDisplay,
  });

  const handleGeneratePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setPdfError(null);
    if (!form.businessName.trim()) {
      setFormError(t.mission.detailedReportBusinessNameError);
      return;
    }
    onBusinessNameSync(form.businessName.trim());
    setCertificateId(generateCertificateId());
    setGeneratedDate(new Date());
    setShowPreview(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = async () => {
    setPdfError(null);
    if (!certPageRef.current) return;
    setIsExportingPdf(true);
    try {
      const filename = buildCertificateFilename(businessDisplay, monthDisplay);
      await exportReportPagesToPdf([certPageRef.current], filename);
    } catch {
      setPdfError(t.mission.detailedReportPdfError);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    const summaryText = buildCertificateSummaryText({
      title: t.mission.certTitle,
      headline: headlineText,
      certificateId,
      generatedDate: formattedGenDate,
      fingerprint: `${t.mission.certFingerprintLabel}: ${fingerprint || '—'}`,
      fingerprintNote: t.mission.certFingerprintNote,
      baselineLine: `${t.mission.certBaselineLabel}: ${formatNumber(result.totalKgCo2e, lang, 0)} kg CO₂ (${formatNumber(result.totalTonnesCo2e, lang, 2)} ${t.donutChartShortUnit})`,
      plannedCutLine: `${t.mission.certPlannedReductionLabel}: ${formatNumber(plannedSavedKg, lang, 0)} kg CO₂ (${formatNumber(plannedDropPercent, lang, 1)}%)`,
      rupeesLine:
        hasRupeeSavings && planResult
          ? `${t.mission.certMonthlyRupeesLabel}: ₹${formatNumber(Math.abs(planResult.totalMonthlyCostSavingsInr ?? 0), lang, 0)}`
          : undefined,
      actionLines: actionRows.map(
        (row) =>
          `${row.title} (${row.sourceLabel}): ${row.percentCut}% · ${formatNumber(row.kgSaved, lang, 0)} kg CO₂`,
      ),
      pointsLine: `${t.mission.certPointsHeading}: ${formatNumber(greenPoints.totalPoints, lang, 0)} ${t.marketplacePointsBalanceUnit}`,
      evidenceLine: `${t.mission.gpEvidenceSelfReported}: ${formatNumber(greenPoints.byEvidence.selfReportedPoints, lang, 0)} | ${t.mission.gpEvidenceDocumentAdded}: ${formatNumber(greenPoints.byEvidence.documentAddedPoints, lang, 0)} | ${t.mission.gpEvidenceThirdParty}: ${t.mission.gpNotAvailableYet}`,
      demoBanner: isDemoData ? t.mission.detailedReportDemoBanner : undefined,
      disclaimer: t.mission.certBottomDisclaimer,
    });

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summaryText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2600);
    } catch {
      // Ignore clipboard permission denials in restricted iframes
    }
  };

  const scaledFrameHeight = Math.round(A4_HEIGHT_PX * previewScale);
  const visibleActions = actionRows.slice(0, 6);
  const extraActionsCount = Math.max(0, actionRows.length - visibleActions.length);

  return (
    <div className="space-y-6">
      {/* ─── STEP A: SHORT BROWSER-ONLY CERTIFICATE FORM ─── */}
      {!showPreview && (
        <section className="rounded-3xl border border-[#E6DFCE] bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(23,38,28,0.05)] space-y-6 print:hidden">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
                <Award className="h-6 w-6" aria-hidden="true" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17261C]">
                {t.mission.certFormHeading}
              </h1>
            </div>
            <p className="text-base text-[#374B3E]">
              {t.mission.certFormSubtitle}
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
                htmlFor="cert-business-name"
                className="block text-base font-extrabold text-[#17261C]"
              >
                {t.mission.detailedReportBusinessNameLabel}
              </label>
              <input
                id="cert-business-name"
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
                  htmlFor="cert-owner-name"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportOwnerNameLabel}
                </label>
                <input
                  id="cert-owner-name"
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
                  htmlFor="cert-location"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportLocationLabel}
                </label>
                <input
                  id="cert-location"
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
                  htmlFor="cert-industry"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportIndustryLabel}
                </label>
                <input
                  id="cert-industry"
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
                  htmlFor="cert-udyam"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.detailedReportUdyamLabel}
                </label>
                <input
                  id="cert-udyam"
                  type="text"
                  maxLength={40}
                  value={form.udyamNumber}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, udyamNumber: e.target.value }))
                  }
                  placeholder={t.mission.detailedReportUdyamPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 font-mono text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="cert-month"
                  className="block text-sm font-bold text-[#25362B]"
                >
                  {t.mission.certMonthLabel}
                </label>
                <input
                  id="cert-month"
                  type="text"
                  maxLength={60}
                  value={form.month}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, month: e.target.value }))
                  }
                  placeholder={t.mission.certMonthPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#CFC7B5] bg-[#FAF7F0] px-4 text-base font-medium text-[#17261C] focus:border-[#14532D] focus:bg-white"
                />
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
                <span>{t.mission.certGenerateButton}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ─── STEP B: ONE-PAGE A4 CERTIFICATE PREVIEW + ACTIONS ─── */}
      {showPreview && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="rounded-2xl border border-[#E6DFCE] bg-white p-4 shadow-[0_4px_14px_rgba(23,38,28,0.05)] space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#14532D]">
                {t.mission.certPreviewBadge}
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
                onClick={handlePrint}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#14532D] bg-[#ECF7EE] px-5 text-base font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7]"
              >
                <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.mission.detailedReportPrintButton}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CFC7B5] bg-white px-5 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F5F9F5]"
              >
                {copiedSummary ? (
                  <Check
                    className="h-5 w-5 text-[#14532D] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy
                    className="h-5 w-5 text-[#14532D] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {copiedSummary
                    ? t.mission.certCopiedToast
                    : t.mission.certCopySummaryButton}
                </span>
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

          {/* 1-Page A4 Certificate Preview (100% identical to exported PDF) */}
          <div ref={previewContainerRef} className="w-full">
            <div
              data-a4-frame="true"
              className="mx-auto overflow-hidden rounded-xl border border-[#D4CFC1] bg-white shadow-[0_12px_32px_rgba(23,38,28,0.12)]"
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
                  ref={certPageRef}
                  data-a4-page="true"
                  className="flex h-[1123px] w-[794px] flex-col bg-white p-8 text-[#17261C]"
                >
                  {/* Outer Decorative Certificate Frame */}
                  <div className="flex h-full flex-col rounded-2xl border-2 border-[#14532D] p-1.5">
                    <div className="flex h-full flex-col rounded-xl border border-[#B7D8BE] bg-white px-8 py-6">
                      {/* Certificate Header */}
                      <header className="flex items-start justify-between gap-4 border-b-2 border-[#E5DEC9] pb-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#14532D] text-white">
                              <Award className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="text-sm font-extrabold uppercase tracking-wider text-[#14532D]">
                              {t.appName}
                            </span>
                            {isDemoData && (
                              <span className="rounded-md border-2 border-[#D97706] bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                                {t.mission.detailedReportDemoBanner}
                              </span>
                            )}
                          </div>
                          <h1 className="text-[28px] font-extrabold leading-tight text-[#14532D]">
                            {t.mission.certTitle}
                          </h1>
                        </div>

                        <div className="rounded-xl border border-[#D4E6D6] bg-[#F5FBF3] px-3.5 py-2 text-right text-xs shrink-0 space-y-0.5">
                          <p className="font-mono font-extrabold text-[#14532D]">
                            {t.mission.certIdLabel}: {certificateId}
                          </p>
                          <p className="font-semibold text-[#46594C]">
                            {t.mission.detailedReportGeneratedDateLabel}:{' '}
                            {formattedGenDate}
                          </p>
                        </div>
                      </header>

                      {/* Headline Statement */}
                      <div className="mt-4 rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] px-5 py-4 text-center">
                        <p className="text-[18px] font-extrabold leading-snug text-[#14532D]">
                          {headlineText}
                        </p>
                      </div>

                      {/* Optional Business Details Strip */}
                      {(form.ownerName.trim() ||
                        form.location.trim() ||
                        form.industry.trim() ||
                        form.udyamNumber.trim()) && (
                        <div className="mt-3.5 grid grid-cols-4 gap-3 rounded-xl border border-[#EAE4D5] bg-[#FAF7F0] px-4 py-2.5 text-[11px]">
                          {form.ownerName.trim() && (
                            <div>
                              <p className="font-bold text-[#526558]">
                                {t.mission.detailedReportOwnerNameLabel.replace(
                                  /\s*\(.*\)$/,
                                  '',
                                )}
                              </p>
                              <p className="font-extrabold text-[#17261C] truncate">
                                {form.ownerName.trim()}
                              </p>
                            </div>
                          )}
                          {form.location.trim() && (
                            <div>
                              <p className="font-bold text-[#526558]">
                                {t.mission.detailedReportLocationLabel.replace(
                                  /\s*\(.*\)$/,
                                  '',
                                )}
                              </p>
                              <p className="font-extrabold text-[#17261C] truncate">
                                {form.location.trim()}
                              </p>
                            </div>
                          )}
                          {form.industry.trim() && (
                            <div>
                              <p className="font-bold text-[#526558]">
                                {t.mission.detailedReportIndustryLabel.replace(
                                  /\s*\(.*\)$/,
                                  '',
                                )}
                              </p>
                              <p className="font-extrabold text-[#17261C] truncate">
                                {form.industry.trim()}
                              </p>
                            </div>
                          )}
                          {form.udyamNumber.trim() && (
                            <div>
                              <p className="font-bold text-[#526558]">
                                {t.mission.detailedReportUdyamLabel.replace(
                                  /\s*\(.*\)$/,
                                  '',
                                )}
                              </p>
                              <p className="font-mono font-extrabold text-[#17261C] truncate">
                                {form.udyamNumber.trim()}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Key Figures Grid (Rupees shown ONLY if owner entered prices) */}
                      <div
                        className={`mt-4 grid gap-3 ${
                          hasRupeeSavings ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-4 py-3">
                          <p className="text-[11px] font-bold text-[#46594C]">
                            {t.mission.certBaselineLabel}
                          </p>
                          <p className="mt-0.5 font-mono text-xl font-extrabold text-[#17261C] tabular-nums">
                            {formatNumber(result.totalKgCo2e, lang, 0)}{' '}
                            <span className="font-sans text-xs font-bold">
                              kg CO₂
                            </span>
                          </p>
                          <p className="font-mono text-xs font-semibold text-[#526558] tabular-nums">
                            {formatNumber(result.totalTonnesCo2e, lang, 2)}{' '}
                            {t.donutChartShortUnit}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] px-4 py-3">
                          <p className="text-[11px] font-bold text-[#354E3D]">
                            {t.mission.certPlannedReductionLabel}
                          </p>
                          <p className="mt-0.5 font-mono text-xl font-extrabold text-[#14532D] tabular-nums">
                            {formatNumber(plannedSavedKg, lang, 0)}{' '}
                            <span className="font-sans text-xs font-bold">
                              kg CO₂
                            </span>
                          </p>
                          <p className="font-mono text-xs font-extrabold text-[#15803D] tabular-nums">
                            -{formatNumber(plannedDropPercent, lang, 1)}%
                          </p>
                        </div>

                        {hasRupeeSavings && planResult && (
                          <div className="rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] px-4 py-3">
                            <p className="text-[11px] font-bold text-[#354E3D]">
                              {t.mission.certMonthlyRupeesLabel}
                            </p>
                            <p className="mt-0.5 font-mono text-xl font-extrabold text-[#14532D] tabular-nums">
                              ₹
                              {formatNumber(
                                Math.abs(
                                  planResult.totalMonthlyCostSavingsInr ?? 0,
                                ),
                                lang,
                                0,
                              )}
                            </p>
                            <p className="text-[11px] font-semibold text-[#354E3D]">
                              {monthDisplay}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Actions in My Plan */}
                      <section className="mt-4 space-y-2">
                        <h2 className="text-sm font-extrabold text-[#14532D]">
                          {t.mission.certActionsHeading}
                        </h2>

                        {visibleActions.length === 0 ? (
                          <p className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-4 py-3 text-xs font-semibold text-[#46594C]">
                            {t.mission.certActionsEmpty}
                          </p>
                        ) : (
                          <table className="w-full border-collapse overflow-hidden rounded-xl border border-[#E5DEC9] text-xs">
                            <thead>
                              <tr className="bg-[#FAF7F0] text-left font-extrabold text-[#2C3B31]">
                                <th className="border-b border-[#E5DEC9] px-3 py-1.5">
                                  {t.mission.detailedReportColAction}
                                </th>
                                <th className="border-b border-[#E5DEC9] px-3 py-1.5 text-right">
                                  {t.mission.detailedReportColCut}
                                </th>
                                <th className="border-b border-[#E5DEC9] px-3 py-1.5 text-right">
                                  {t.mission.detailedReportColKgSaved}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0ECE2]">
                              {visibleActions.map((row) => (
                                <tr key={row.id} className="bg-white">
                                  <td className="px-3 py-1.5">
                                    <span className="font-bold text-[#17261C]">
                                      {row.title}
                                    </span>{' '}
                                    <span className="text-[11px] font-semibold text-[#526558]">
                                      ({row.sourceLabel})
                                    </span>
                                  </td>
                                  <td className="px-3 py-1.5 text-right font-mono font-bold tabular-nums">
                                    {row.percentCut}%
                                  </td>
                                  <td className="px-3 py-1.5 text-right font-mono font-extrabold text-[#14532D] tabular-nums">
                                    {formatNumber(row.kgSaved, lang, 0)} kg
                                  </td>
                                </tr>
                              ))}
                              {extraActionsCount > 0 && (
                                <tr className="bg-[#FAF7F0]">
                                  <td
                                    colSpan={3}
                                    className="px-3 py-1 text-[11px] font-bold text-[#526558]"
                                  >
                                    +{extraActionsCount}
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        )}
                      </section>

                      {/* Green Points & Evidence Level Breakdown */}
                      <section className="mt-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-xs font-extrabold text-[#78350F]">
                            {t.mission.certPointsHeading}
                          </h2>
                          <p className="font-mono text-sm font-extrabold text-[#92400E] tabular-nums">
                            {formatNumber(greenPoints.totalPoints, lang, 0)}{' '}
                            {t.marketplacePointsBalanceUnit}
                          </p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <div className="rounded-lg border border-[#EAE4D5] bg-white px-2.5 py-1.5">
                            <p className="font-bold text-[#475569]">
                              {t.mission.gpEvidenceSelfReported}
                            </p>
                            <p className="font-mono font-extrabold text-[#17261C] tabular-nums">
                              {formatNumber(
                                greenPoints.byEvidence.selfReportedPoints,
                                lang,
                                0,
                              )}{' '}
                              {t.marketplacePointsBalanceUnit}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5">
                            <p className="flex items-center gap-1 font-bold text-[#065F46]">
                              <FileCheck2
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{t.mission.gpEvidenceDocumentAdded}</span>
                            </p>
                            <p className="font-mono font-extrabold text-[#065F46] tabular-nums">
                              {formatNumber(
                                greenPoints.byEvidence.documentAddedPoints,
                                lang,
                                0,
                              )}{' '}
                              {t.marketplacePointsBalanceUnit}
                            </p>
                          </div>
                          <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-[#64748B]">
                            <p className="flex items-center gap-1 font-bold">
                              <Lock
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{t.mission.gpEvidenceThirdParty}</span>
                            </p>
                            <p className="font-bold">
                              {t.mission.gpNotAvailableYet}
                            </p>
                          </div>
                        </div>
                      </section>

                      {/* Figures Fingerprint (12-char SHA-256) */}
                      <section className="mt-4 rounded-xl border border-[#D4E6D6] bg-[#F7FAF7] px-4 py-2.5 flex items-center justify-between gap-4">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Fingerprint
                            className="mt-0.5 h-5 w-5 shrink-0 text-[#14532D]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#14532D]">
                              {t.mission.certFingerprintLabel}:{' '}
                              <span className="font-mono tracking-wider text-[#17261C]">
                                {fingerprint || '—'}
                              </span>
                            </p>
                            <p className="text-[11px] font-semibold text-[#46594C]">
                              {t.mission.certFingerprintNote}
                            </p>
                          </div>
                        </div>
                      </section>

                      {/* Signature Line */}
                      <section className="mt-auto pt-5">
                        <div className="grid grid-cols-3 gap-6 text-xs">
                          <div>
                            <div className="min-h-[24px] border-b border-[#526558] pb-1 font-extrabold text-[#17261C] truncate">
                              {form.ownerName.trim() || businessDisplay}
                            </div>
                            <p className="mt-1 font-bold text-[#46594C] truncate">
                              {form.ownerName.trim()
                                ? `${form.ownerName.trim()} (${businessDisplay})`
                                : businessDisplay}
                            </p>
                          </div>
                          <div>
                            <div className="min-h-[24px] border-b border-[#526558] pb-1 font-mono font-bold text-[#17261C]">
                              {formattedGenDate}
                            </div>
                            <p className="mt-1 font-bold text-[#46594C]">
                              {t.mission.detailedReportDateLabel}
                            </p>
                          </div>
                          <div>
                            <div className="min-h-[24px] border-b border-[#526558] pb-1" />
                            <p className="mt-1 font-bold text-[#46594C]">
                              {t.mission.certOwnerSignatureLabel}
                            </p>
                          </div>
                        </div>

                        {/* Clear Bottom Disclaimer Line */}
                        <footer className="mt-4 border-t border-[#E5DEC9] pt-2.5 text-[10.5px] font-bold leading-snug text-[#46594C]">
                          {t.mission.certBottomDisclaimer}
                        </footer>
                      </section>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
