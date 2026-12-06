import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Car,
  Compass,
  FileText,
  Mic,
  PencilLine,
  PieChart,
  SlidersHorizontal,
  Store,
} from 'lucide-react';
import type { RecommendedMeasure } from '../advisor/types.ts';
import type { CalculationResult, SampleFactory } from '../engine/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { AdvisorSection } from './AdvisorSection.tsx';
import { CarbonTooltip } from './CarbonTooltip.tsx';
import { DonutChart } from './DonutChart.tsx';
import { HowWeCalculatedSection } from './HowWeCalculatedSection.tsx';
import { PageFootnote } from './PageFootnote.tsx';
import { SOURCE_STYLES, SourceIconBadge } from './SourceIcon.tsx';

const CAR_TONNES_CO2_PER_YEAR = 4.6;

interface ResultsScreenProps {
  lang: Language;
  t: TranslationBundle;
  result: CalculationResult | null;
  activeSampleId: SampleFactory['id'] | null;
  recommendations: RecommendedMeasure[];
  extraMeasureIds: string[];
  onEditInputs: () => void;
  onStartTalking: () => void;
  onTryInPlanner: (rec: RecommendedMeasure) => void;
  onToggleChecklistMeasure: (measureId: string) => void;
  onOpenPlanner: () => void;
  onOpenMarketplace: () => void;
  onOpenReport: () => void;
}

export function ResultsScreen({
  lang,
  t,
  result,
  activeSampleId,
  recommendations,
  extraMeasureIds,
  onEditInputs,
  onStartTalking,
  onTryInPlanner,
  onToggleChecklistMeasure,
  onOpenPlanner,
  onOpenMarketplace,
  onOpenReport,
}: ResultsScreenProps) {
  if (!result) {
    return (
      <section className="animate-gentle-fade mx-auto max-w-xl rounded-[22px] border border-[#EAE4D5] bg-white p-8 text-center shadow-[0_6px_22px_rgba(23,38,28,0.06)]">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
          <BarChart3 className="h-7 w-7" aria-hidden="true" />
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
            onClick={onEditInputs}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#C9C2B2] bg-[#FAF7F0] px-6 py-3 text-base font-extrabold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.goToCalculatorButton}</span>
          </button>
        </div>
      </section>
    );
  }

  const biggestSource =
    result.totalKgCo2e > 0 && result.bySource.length > 0
      ? result.bySource[0]
      : null;

  const carsEquivalent = biggestSource
    ? biggestSource.tonnesCo2e / CAR_TONNES_CO2_PER_YEAR
    : 0;
  const carsDisplay =
    carsEquivalent >= 1
      ? formatNumber(Math.round(carsEquivalent), lang, 0)
      : formatNumber(carsEquivalent, lang, 1);
  const headlineTonnesDisplay = biggestSource
    ? biggestSource.tonnesCo2e >= 10
      ? formatNumber(Math.round(biggestSource.tonnesCo2e), lang, 0)
      : formatNumber(biggestSource.tonnesCo2e, lang, 1)
    : '0';

  return (
    <div className="animate-gentle-fade space-y-6">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onEditInputs}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#D4CFC1] bg-white px-4 py-2.5 text-sm font-bold text-[#17261C] shadow-[0_2px_8px_rgba(23,38,28,0.04)] transition-colors duration-150 hover:border-[#166534] hover:bg-[#F2F9F3]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.backToEditButton}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {activeSampleId && (
            <span className="rounded-xl border border-[#CFE4C9] bg-[#F2F9F0] px-3 py-1.5 text-sm font-extrabold text-[#14532D]">
              {formatTemplate(t.sampleBannerHeadingTemplate, {
                name: t.sampleMeta[activeSampleId].name,
              })}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(22,101,52,0.18)] transition-colors duration-150 hover:bg-[#14532D] whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.buyerReportButton}</span>
          </button>
        </div>
      </div>

      {/* Illustrative factory bar */}
      {activeSampleId && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#CFE4C9] bg-[#F2F9F0] px-5 py-4">
          <div className="space-y-0.5">
            <p className="text-sm font-extrabold text-[#14532D]">
              {formatTemplate(t.sampleBannerHeadingTemplate, {
                name: t.sampleMeta[activeSampleId].name,
              })}
            </p>
            <p className="text-sm text-[#354E3D]">{t.sampleBannerSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onEditInputs}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#166534] bg-white px-4 py-2.5 text-sm font-bold text-[#14532D] transition-colors duration-150 hover:bg-[#166534] hover:text-white whitespace-nowrap shrink-0"
          >
            <PencilLine className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.editSampleButton}</span>
          </button>
        </div>
      )}

      {/* Top Hero Summary Card with Plain-Language Car-Comparison Headline */}
      <section
        aria-labelledby="results-total-heading"
        className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_8px_26px_rgba(23,38,28,0.06)] sm:p-7 space-y-5"
      >
        {/* Plain one-line headline above the numbers */}
        {biggestSource && (
          <div className="rounded-2xl border border-[#CFE4C9] bg-gradient-to-r from-[#F0FDF4] via-[#F7FBF6] to-[#FFFBEB] px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
                <Car className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-base sm:text-lg font-extrabold leading-snug text-[#17261C]">
                  {formatTemplate(t.resultsPlainHeadlineTemplate, {
                    source: t.sources[biggestSource.source],
                    tonnes: headlineTonnesDisplay,
                    count: carsDisplay,
                  })}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[#46594C]">
                  {t.resultsCarComparisonNote}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <p
                id="results-total-heading"
                className="text-sm font-bold text-[#35483B]"
              >
                {t.monthlyTotalLabel}
              </p>
              <CarbonTooltip t={t} />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-[clamp(2.6rem,6vw,4rem)] font-bold leading-none tracking-tight text-[#14532D] tabular-nums">
                {formatNumber(result.totalTonnesCo2e, lang, 2)}*
              </span>
              <span className="text-xl font-extrabold text-[#293B2F]">
                {t.tonnesCo2eUnit}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#526558] tabular-nums">
              <span className="font-mono">
                {formatNumber(result.totalKgCo2e, lang, 2)} {t.kgCo2eUnit}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {result.bySource.length} {t.sourcesCountLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {result.entries.length} {t.entriesCountLabel}
              </span>
            </div>

            {/* Plain one-line explanation */}
            <p className="max-w-2xl text-sm leading-relaxed text-[#46594C]">
              {t.tonnesExplainer}
            </p>
          </div>

          {/* Biggest Source Spotlight */}
          <div className="space-y-3 lg:col-span-5">
            {biggestSource && (
              <div className="rounded-2xl border border-[#DFEAD9] bg-[#F5FBF3] p-4">
                <div className="flex items-center gap-3.5">
                  <SourceIconBadge source={biggestSource.source} />
                  <div className="min-w-0">
                    <p className="text-base font-extrabold text-[#17261C]">
                      {formatTemplate(t.biggestSourceTemplate, {
                        source: t.sources[biggestSource.source],
                        percent: formatNumber(
                          biggestSource.sharePercent,
                          lang,
                          0,
                        ),
                      })}
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#475B4E] tabular-nums">
                      {formatNumber(biggestSource.tonnesCo2e, lang, 2)}{' '}
                      {t.tonnesCo2eUnit}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {result.totalKgCo2e === 0 && (
              <p className="rounded-2xl bg-[#FAF7F0] px-4 py-3 text-sm font-medium text-[#415347]">
                {t.zeroTotalNotice}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* "What should I do next?" 3-Step Action Guide */}
      <section
        aria-labelledby="results-next-steps-heading"
        className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="results-next-steps-heading"
            className="text-lg sm:text-xl font-extrabold text-[#17261C]"
          >
            {t.resultsNextStepsHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <button
            type="button"
            onClick={onEditInputs}
            className="group flex flex-col justify-between rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#D97706] hover:shadow-md"
          >
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <PencilLine className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-base font-extrabold text-[#17261C]">
                {t.resultsNextStep1Title}
              </p>
              <p className="text-sm leading-relaxed text-[#46594C]">
                {t.resultsNextStep1Body}
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E] group-hover:translate-x-0.5 transition-transform">
              <span>{t.backToEditButton}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenPlanner}
            className="group flex flex-col justify-between rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#166534] hover:shadow-md"
          >
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
                <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-base font-extrabold text-[#17261C]">
                {t.resultsNextStep2Title}
              </p>
              <p className="text-sm leading-relaxed text-[#354E3D]">
                {t.resultsNextStep2Body}
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#14532D] group-hover:translate-x-0.5 transition-transform">
              <span>{t.openPlannerButton}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMarketplace}
            className="group flex flex-col justify-between rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0F766E] hover:shadow-md"
          >
            <div className="space-y-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
                <Store className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-base font-extrabold text-[#17261C]">
                {t.resultsNextStep3Title}
              </p>
              <p className="text-sm leading-relaxed text-[#2F4E4B]">
                {t.resultsNextStep3Body}
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[#0F766E] group-hover:translate-x-0.5 transition-transform">
              <span>{t.myPlanOpenMarketplaceButton}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Main 2-column desktop results grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left/Main: Donut Chart + Ranked Horizontal Bars */}
        <div className="space-y-6 lg:col-span-7">
          {/* Donut Chart Card */}
          <section
            aria-labelledby="donut-chart-heading"
            className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)]"
          >
            <div className="mb-5 flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
                <PieChart className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <h2
                  id="donut-chart-heading"
                  className="text-lg font-extrabold text-[#17261C]"
                >
                  {t.donutChartHeading}
                </h2>
                <p className="text-sm text-[#485B4E]">
                  {t.donutChartSubtitle}
                </p>
              </div>
            </div>
            <DonutChart
              sources={result.bySource}
              totalTonnesCo2e={result.totalTonnesCo2e}
              totalKgCo2e={result.totalKgCo2e}
              lang={lang}
              t={t}
            />
          </section>

          {/* Ranked Horizontal Bar Breakdown per Source */}
          <section
            aria-labelledby="ranked-breakdown-heading"
            className="rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)]"
          >
            <div className="flex items-start gap-3 border-b border-[#EFECE3] pb-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
                <BarChart3 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-0.5">
                <h2
                  id="ranked-breakdown-heading"
                  className="text-lg font-extrabold text-[#17261C]"
                >
                  {t.rankedBreakdownHeading}
                </h2>
                <p className="text-sm text-[#485B4E]">
                  {t.rankedBreakdownSubtitle}
                </p>
              </div>
            </div>

            <ol className="mt-2 divide-y divide-[#F0ECE2]">
              {result.bySource.map((item) => {
                const style = SOURCE_STYLES[item.source];
                const barWidthPercent =
                  result.totalKgCo2e > 0
                    ? Math.max(item.sharePercent > 0 ? 3 : 0, item.sharePercent)
                    : 0;

                return (
                  <li key={item.source} className="py-5 first:pt-4 last:pb-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <SourceIconBadge source={item.source} />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="font-mono text-xs font-bold text-[#5A6D60] tabular-nums">
                              {String(item.rank).padStart(2, '0')}.
                            </span>
                            <h3 className="text-base font-extrabold text-[#17261C]">
                              {t.sources[item.source]}
                              {item.needsReview && (
                                <span
                                  className="ml-0.5 text-[#D97706]"
                                  aria-hidden="true"
                                >
                                  *
                                </span>
                              )}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4C5F52]">
                            <span className="font-mono font-semibold tabular-nums">
                              {formatNumber(item.totalQuantity, lang, 2)}{' '}
                              {t.units[item.unit]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-bold ${
                                item.basis === 'measured'
                                  ? 'text-[#166534]'
                                  : 'text-[#92400E]'
                              }`}
                            >
                              {t.basisSummary[item.basis]}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <p className="text-base font-bold text-[#17261C]">
                          {formatNumber(item.sharePercent, lang, 1)}%
                        </p>
                        <p className="text-xs font-semibold text-[#526558]">
                          {formatNumber(item.tonnesCo2e, lang, 2)}{' '}
                          {t.tonnesCo2eUnit}
                        </p>
                      </div>
                    </div>

                    {/* Horizontal Bar */}
                    <div
                      role="img"
                      aria-label={formatTemplate(t.barChartAriaTemplate, {
                        source: t.sources[item.source],
                        percent: formatNumber(item.sharePercent, lang, 1),
                        tonnes: formatNumber(item.tonnesCo2e, lang, 2),
                      })}
                      className="mt-3.5 h-3.5 w-full overflow-hidden rounded-full bg-[#EFECE3]"
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${style.barClass}`}
                        style={{ width: `${barWidthPercent}%` }}
                      />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs font-medium text-[#5A6D60] tabular-nums">
                      <span>
                        {formatNumber(item.kgCo2e, lang, 2)} {t.kgCo2eUnit}
                      </span>
                      {item.entries.length === 1 && item.entries[0].label && (
                        <span className="font-sans text-xs font-medium text-[#526558]">
                          {t.sampleEntryLabels[item.entries[0].label] ??
                            item.entries[0].label}
                        </span>
                      )}
                    </div>

                    {/* Individual entries when a source appears more than once */}
                    {item.entries.length > 1 && (
                      <ul className="mt-3 space-y-1.5 border-t border-[#F3EFE5] pt-2.5 text-xs text-[#415347]">
                        {item.entries.map((entry) => (
                          <li
                            key={entry.index}
                            className="flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="flex flex-wrap items-center gap-x-2">
                              <span className="font-semibold">
                                {entry.label
                                  ? (t.sampleEntryLabels[entry.label] ??
                                    entry.label)
                                  : formatTemplate(t.rowTitleTemplate, {
                                      row: entry.index + 1,
                                    })}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatNumber(entry.quantity, lang, 2)}{' '}
                                {t.units[entry.unit]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  entry.basis === 'measured'
                                    ? 'font-bold text-[#166534]'
                                    : 'font-bold text-[#92400E]'
                                }
                              >
                                {t.basis[entry.basis]}
                              </span>
                            </div>
                            <span className="font-mono font-semibold tabular-nums text-[#25362B]">
                              {formatNumber(entry.kgCo2e, lang, 2)}{' '}
                              {t.kgCo2eUnit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Right/Secondary: Collapsible "How we calculated" panel */}
        <HowWeCalculatedSection
          t={t}
          factorsUsed={result.factorsUsed}
          defaultOpen={false}
          headingId="how-calculated-heading"
          className="lg:col-span-5"
        />
      </div>

      {/* Deterministic Advisor ("Your quickest wins") */}
      {recommendations.length > 0 && (
        <AdvisorSection
          lang={lang}
          t={t}
          recommendations={recommendations}
          extraMeasureIds={extraMeasureIds}
          onTryInPlanner={onTryInPlanner}
          onToggleChecklistMeasure={onToggleChecklistMeasure}
          onOpenPlanner={onOpenPlanner}
        />
      )}

      {/* Single always-visible readable footnote (>=14px, normal contrast) */}
      <PageFootnote showEstimate t={t} />
    </div>
  );
}
