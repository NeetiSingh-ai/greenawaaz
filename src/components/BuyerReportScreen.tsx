import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  Mic,
  Printer,
} from 'lucide-react';
import type { CalculationResult, SampleFactory } from '../engine/types.ts';
import type { CombinedPlanResult, EvaluatedScenario } from '../planner/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { CarbonTooltip } from './CarbonTooltip.tsx';
import { HowWeCalculatedSection } from './HowWeCalculatedSection.tsx';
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

interface BuyerReportScreenProps {
  lang: Language;
  t: TranslationBundle;
  result: CalculationResult | null;
  activeSampleId: SampleFactory['id'] | null;
  planResult: CombinedPlanResult | null;
  factoryName: string;
  reportMonth: MonthKey;
  reportYear: string;
  returnTo: 'results' | 'planner';
  onFactoryNameChange: (value: string) => void;
  onReportMonthChange: (value: MonthKey) => void;
  onReportYearChange: (value: string) => void;
  onBack: () => void;
  onGoToHome: () => void;
  onStartTalking: () => void;
  embedded?: boolean;
  backLabel?: string;
  customScenarioTitleMap?: ReadonlyMap<string, string>;
}

function describeScenarioTitle(
  sc: EvaluatedScenario,
  lang: Language,
  t: TranslationBundle,
  customTitleMap?: ReadonlyMap<string, string>,
): string {
  const custom = customTitleMap?.get(sc.id);
  if (custom) return custom;
  if (sc.type === 'solar') {
    return formatTemplate(t.scenarioTitleSolarTemplate, {
      kwh: formatNumber(sc.details.solarKwh ?? 0, lang, 0),
    });
  }
  if (sc.type === 'fuelSwitch') {
    return formatTemplate(t.scenarioTitleFuelSwitchTemplate, {
      oldSource: t.sources[sc.targetSource],
      newSource: sc.newSource ? t.sources[sc.newSource] : '',
    });
  }
  return formatTemplate(t.scenarioTitlePercentTemplate, {
    source: t.sources[sc.targetSource],
    percent: formatNumber(sc.details.percentReduction ?? 0, lang, 1),
  });
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback for iframe restrictions
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function BuyerReportScreen({
  lang,
  t,
  result,
  activeSampleId,
  planResult,
  factoryName,
  reportMonth,
  reportYear,
  returnTo,
  onFactoryNameChange,
  onReportMonthChange,
  onReportYearChange,
  onBack,
  onGoToHome,
  onStartTalking,
  embedded = false,
  backLabel,
  customScenarioTitleMap,
}: BuyerReportScreenProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );

  useEffect(() => {
    if (copyStatus === 'idle') return;
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2600);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  if (!result) {
    return (
      <section className="animate-gentle-fade mx-auto max-w-xl rounded-[22px] border border-[#EAE4D5] bg-white p-8 text-center shadow-[0_6px_22px_rgba(23,38,28,0.06)]">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <FileText className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-extrabold text-[#17261C]">
          {t.emptyResultsTitle}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-[#46594C]">
          {t.emptyResultsBody}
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
    );
  }

  const top3Sources = result.bySource.slice(0, 3);
  const planScenarios = planResult?.scenarios ?? [];
  const monthPeriodLabel = `${t.months[reportMonth]} ${reportYear}`;
  const displayFactoryName = factoryName.trim() || t.reportFactoryNameUnset;

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 5 }, (_, i) =>
    String(currentYear - 2 + i),
  );
  if (!yearOptions.includes(reportYear)) {
    yearOptions.push(reportYear);
  }

  const buildPlainTextSummary = (): string => {
    const lines: string[] = [];
    lines.push(
      formatTemplate(t.reportSummaryHeaderTemplate, {
        name: displayFactoryName,
        label: monthPeriodLabel,
      }),
    );
    if (activeSampleId) {
      lines.push(t.sampleNotRealLabel);
    }
    lines.push('');
    lines.push(
      formatTemplate(t.reportSummaryTotalTemplate, {
        tonnes: formatNumber(result.totalTonnesCo2e, lang, 2),
        kg: formatNumber(result.totalKgCo2e, lang, 2),
      }),
    );
    lines.push('');
    lines.push(`${t.reportTopSourcesHeading}:`);
    top3Sources.forEach((src, idx) => {
      lines.push(
        formatTemplate(t.reportSummarySourceLineTemplate, {
          row: idx + 1,
          source: t.sources[src.source],
          percent: formatNumber(src.sharePercent, lang, 1),
          tonnes: formatNumber(src.tonnesCo2e, lang, 2),
          quantity: formatNumber(src.totalQuantity, lang, 2),
          unit: t.units[src.unit],
        }),
      );
    });

    if (planScenarios.length > 0 && planResult) {
      lines.push('');
      lines.push(`${t.reportMyPlanHeading}:`);
      for (const sc of planScenarios) {
        const title = describeScenarioTitle(sc, lang, t, customScenarioTitleMap);
        const kgStr = formatNumber(Math.abs(sc.emissionsAvoidedKg), lang, 2);
        if (sc.monthlyCostSavingsInr !== undefined) {
          lines.push(
            formatTemplate(t.reportSummaryPlanLineWithSavingsTemplate, {
              title,
              kg: kgStr,
              amount: formatNumber(Math.abs(sc.monthlyCostSavingsInr), lang, 2),
            }),
          );
        } else {
          lines.push(
            formatTemplate(t.reportSummaryPlanLineTemplate, {
              title,
              kg: kgStr,
            }),
          );
        }
      }
      lines.push(
        `${t.myPlanTotalEmissionsLabel}: ${formatNumber(
          planResult.netAvoidedKgCo2e,
          lang,
          2,
        )} ${t.kgCo2eUnit}`,
      );
      if (planResult.totalMonthlyCostSavingsInr !== undefined) {
        const savingsLabel =
          planResult.totalMonthlyCostSavingsInr >= 0
            ? t.myPlanTotalSavingsLabel
            : t.myPlanTotalExtraCostLabel;
        lines.push(
          `${savingsLabel}: ${formatTemplate(t.inrPerMonthTemplate, {
            amount: formatNumber(
              Math.abs(planResult.totalMonthlyCostSavingsInr),
              lang,
              2,
            ),
          })}`,
        );
      }
    }

    lines.push('');
    lines.push(`${t.howCalculatedTitle}:`);
    for (const factor of result.factorsUsed) {
      const statusText =
        factor.status === 'needs_review'
          ? t.factorStatusUnderReview
          : t.factorStatusVerified;
      lines.push(
        formatTemplate(t.reportSummaryFactorLineTemplate, {
          source: t.sources[factor.sourceId],
          quantity: factor.value,
          unit: t.factorUnits[factor.sourceId],
          label: `${t.factorSourceText[factor.sourceId]} — ${statusText}`,
        }),
      );
    }

    lines.push('');
    lines.push(t.reportFooter);
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    const ok = await copyTextSafely(buildPlainTextSummary());
    setCopyStatus(ok ? 'copied' : 'error');
  };

  const handleDownloadReport = () => {
    const content = buildPlainTextSummary();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `greenawaaz-buyer-report-${reportYear}-${reportMonth}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className={
        embedded
          ? 'space-y-4'
          : 'animate-gentle-fade mx-auto max-w-4xl space-y-6'
      }
    >
      {/* Top Action Bar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        {!embedded && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-4 py-2.5 text-sm font-bold text-[#17261C] shadow-[0_2px_8px_rgba(23,38,28,0.04)] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {backLabel ??
                (returnTo === 'planner'
                  ? t.reportBackToPlanner
                  : t.reportBackToResults)}
            </span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D]"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.mission.step3BuyerReportDownloadButton}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#166534] bg-[#F2F9F3] px-4 py-2.5 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.reportPrintButton}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-4 py-2.5 text-sm font-bold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
          >
            {copyStatus === 'copied' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'copied'
                ? t.reportCopiedButton
                : t.reportCopyButton}
            </span>
          </button>
        </div>
      </div>

      {copyStatus === 'error' && (
        <p
          role="alert"
          className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-4 py-3 text-sm font-bold text-[#991B1B] print:hidden"
        >
          {t.reportCopyError}
        </p>
      )}

      {/* Printable Buyer Report Sheet */}
      <article
        className={
          embedded
            ? 'rounded-2xl border border-[#EAE4D5] bg-[#FCFBF8] p-5 space-y-6 sm:p-6 print:rounded-none print:border-none print:bg-white print:p-0'
            : 'rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_8px_26px_rgba(23,38,28,0.06)] space-y-6 sm:p-8 print:rounded-none print:border-none print:p-0 print:shadow-none'
        }
      >
        {/* Report Header */}
        <header className="space-y-4 border-b border-[#EFECE3] pb-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-extrabold tracking-wide text-[#166534]">
                {t.appName}
              </p>
              <h1 className="text-2xl font-extrabold text-[#17261C] sm:text-3xl">
                {t.reportHeading}
              </h1>
            </div>
          </div>

          {/* Factory Name & Month Controls (screen) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 print:hidden">
            <div className="space-y-1.5 sm:col-span-6">
              <label
                htmlFor="report-factory-name"
                className="block text-sm font-bold text-[#25362B]"
              >
                {t.reportFactoryNameLabel}
              </label>
              <input
                id="report-factory-name"
                type="text"
                maxLength={100}
                placeholder={t.reportFactoryNamePlaceholder}
                value={factoryName}
                onChange={(e) => onFactoryNameChange(e.target.value)}
                className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 text-base font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-4">
              <label
                htmlFor="report-month"
                className="block text-sm font-bold text-[#25362B]"
              >
                {t.reportMonthLabel}
              </label>
              <select
                id="report-month"
                value={reportMonth}
                onChange={(e) =>
                  onReportMonthChange(e.target.value as MonthKey)
                }
                className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-base font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
              >
                {MONTH_KEYS.map((m) => (
                  <option key={m} value={m}>
                    {t.months[m]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="report-year"
                className="block text-sm font-bold text-[#25362B]"
              >
                {t.reportYearLabel}
              </label>
              <select
                id="report-year"
                value={reportYear}
                onChange={(e) => onReportYearChange(e.target.value)}
                className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3 font-mono text-base font-semibold text-[#17261C] tabular-nums focus:border-[#166534] focus:bg-white"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Print-only clean metadata bar */}
          <dl className="hidden grid-cols-2 gap-4 rounded-xl border border-[#D4CFC1] bg-[#FAF7F0] px-4 py-3 text-sm print:grid">
            <div>
              <dt className="text-xs font-bold text-[#526558]">
                {t.reportFactoryNameLabel}
              </dt>
              <dd className="mt-0.5 text-base font-extrabold text-[#17261C]">
                {displayFactoryName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#526558]">
                {t.reportMonthLabel}
              </dt>
              <dd className="mt-0.5 text-base font-extrabold text-[#17261C]">
                {monthPeriodLabel}
              </dd>
            </div>
          </dl>
        </header>

        {/* Total tCO2e Summary */}
        <section
          aria-labelledby="report-total-heading"
          className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="report-total-heading"
                  className="text-sm font-bold text-[#354E3D]"
                >
                  {t.reportTotalHeading}
                </h2>
                <CarbonTooltip t={t} />
              </div>
              <p className="text-xs font-semibold text-[#526558]">
                {displayFactoryName} · {monthPeriodLabel}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="flex flex-wrap items-baseline gap-2 sm:justify-end">
                <span className="font-mono text-4xl font-bold leading-none text-[#14532D] tabular-nums">
                  {formatNumber(result.totalTonnesCo2e, lang, 2)}*
                </span>
                <span className="text-lg font-extrabold text-[#17261C]">
                  {t.reportTonnesShortUnit}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs font-semibold text-[#526558] tabular-nums">
                {formatNumber(result.totalKgCo2e, lang, 2)} {t.kgCo2eUnit}
              </p>
            </div>
          </div>
        </section>

        {/* Top 3 Sources with Share % */}
        <section
          aria-labelledby="report-top-sources-heading"
          className="space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E] print:hidden">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="report-top-sources-heading"
              className="text-lg font-extrabold text-[#17261C]"
            >
              {t.reportTopSourcesHeading}
            </h2>
          </div>

          <ol className="divide-y divide-[#F0ECE2] rounded-2xl border border-[#EAE4D5] bg-[#FCFBF8] px-4">
            {top3Sources.map((src, idx) => (
              <li
                key={src.source}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[#5A6D60] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <SourceIconBadge source={src.source} size="sm" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold text-[#17261C]">
                      {t.sources[src.source]}
                      {src.needsReview && (
                        <span
                          className="ml-0.5 text-[#D97706]"
                          aria-hidden="true"
                        >
                          *
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-xs font-medium text-[#526558] tabular-nums">
                      {formatNumber(src.totalQuantity, lang, 2)}{' '}
                      {t.units[src.unit]} · {t.basisSummary[src.basis]}
                    </p>
                  </div>
                </div>

                  <div className="text-right font-mono tabular-nums">
                    <p className="text-base font-bold text-[#17261C]">
                      {formatNumber(src.sharePercent, lang, 1)}%
                    </p>
                    <p className="text-xs font-semibold text-[#526558]">
                      {formatNumber(src.tonnesCo2e, lang, 2)}{' '}
                      {t.reportTonnesShortUnit}
                    </p>
                  </div>
                </li>
            ))}
          </ol>
        </section>

        {/* My Plan Items */}
        <section
          aria-labelledby="report-my-plan-heading"
          className="space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D] print:hidden">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="report-my-plan-heading"
              className="text-lg font-extrabold text-[#17261C]"
            >
              {t.reportMyPlanHeading}
            </h2>
          </div>

          {planScenarios.length === 0 || !planResult ? (
            <p className="rounded-2xl bg-[#FAF7F0] p-4 text-sm font-medium text-[#485B4E]">
              {t.reportMyPlanEmpty}
            </p>
          ) : (
            <div className="space-y-3">
              <ul className="divide-y divide-[#F0ECE2] rounded-2xl border border-[#EAE4D5] bg-[#FCFBF8] px-4">
                {planScenarios.map((sc) => {
                  const title = describeScenarioTitle(
                    sc,
                    lang,
                    t,
                    customScenarioTitleMap,
                  );
                  return (
                    <li
                      key={sc.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <SourceIconBadge source={sc.targetSource} size="sm" />
                        <div className="space-y-0.5">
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
                          {sc.monthlyCostSavingsInr !== undefined && (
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
                          )}
                        </div>
                      </div>

                      <span className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
                        {sc.emissionsAvoidedKg >= 0 ? '-' : '+'}
                        {formatNumber(
                          Math.abs(sc.emissionsAvoidedKg),
                          lang,
                          2,
                        )}
                        * {t.kgCo2eUnit}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] px-4 py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-bold text-[#25362B]">
                    {t.myPlanTotalEmissionsLabel}
                  </span>
                  <span className="font-mono font-extrabold text-[#14532D] tabular-nums">
                    {formatNumber(planResult.netAvoidedKgCo2e, lang, 2)}*{' '}
                    {t.kgCo2eUnit}
                  </span>
                </div>
                {planResult.totalMonthlyCostSavingsInr !== undefined && (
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
                )}
              </div>
            </div>
          )}
        </section>

        {/* Collapsible "How we calculated" Section */}
        <HowWeCalculatedSection
          t={t}
          factorsUsed={result.factorsUsed}
          defaultOpen={false}
          headingId="report-how-calculated-heading"
        />

        {/* Single Full Disclaimer Footer (>=14px, normal contrast, never hidden) */}
        <footer className="border-t border-[#EFECE3] pt-4 text-center text-sm font-medium leading-relaxed text-[#2C3B31]">
          <p>{t.reportFooter}</p>
        </footer>
      </article>
    </div>
  );
}
