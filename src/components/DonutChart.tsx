import type { SourceSummaryResult } from '../engine/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { SOURCE_STYLES, SourceIcon } from './SourceIcon.tsx';

interface DonutChartProps {
  sources: SourceSummaryResult[];
  totalTonnesCo2e: number;
  totalKgCo2e: number;
  lang: Language;
  t: TranslationBundle;
}

export function DonutChart({
  sources,
  totalTonnesCo2e,
  totalKgCo2e,
  lang,
  t,
}: DonutChartProps) {
  const size = 216;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeSources = sources.filter((s) => s.kgCo2e > 0);
  const gapLength = activeSources.length > 1 ? 3 : 0;

  let cumulativeOffset = 0;
  const segments = activeSources.map((item) => {
    const fraction = totalKgCo2e > 0 ? item.kgCo2e / totalKgCo2e : 0;
    const rawLength = fraction * circumference;
    const dashLength = Math.max(2, rawLength - gapLength);
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += rawLength;
    return {
      item,
      dashLength,
      dashOffset,
      color: SOURCE_STYLES[item.source].hex,
    };
  });

  const formattedTotal = formatNumber(totalTonnesCo2e, lang, 2);
  const valueSizeClass =
    formattedTotal.length > 8
      ? 'text-lg'
      : formattedTotal.length > 6
        ? 'text-xl'
        : 'text-2xl';

  const ariaSummary =
    activeSources.length > 0
      ? activeSources
          .map(
            (s) =>
              `${t.sources[s.source]} ${formatNumber(s.sharePercent, lang, 1)}%`,
          )
          .join(', ')
      : `${formatNumber(0, lang, 0)} ${t.tonnesCo2eUnit}`;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
      {/* SVG Donut */}
      <div className="relative flex h-[216px] w-[216px] max-w-full shrink-0 items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={formatTemplate(t.donutChartAriaTemplate, {
            summary: ariaSummary,
          })}
          className="h-full w-full -rotate-90"
        >
          {/* Base track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EFECE3"
            strokeWidth={strokeWidth}
          />
          {/* Source slices */}
          {segments.map(({ item, dashLength, dashOffset, color }) => (
            <circle
              key={item.source}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${dashLength} ${circumference - dashLength}`}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
            />
          ))}
        </svg>

        {/* Center total readout (two short lines well inside the 176px hole) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex max-w-[136px] flex-col items-center justify-center px-2 text-center">
            <span
              className={`font-mono ${valueSizeClass} font-bold leading-tight text-[#17261C] tabular-nums`}
            >
              {formattedTotal}
            </span>
            <span className="mt-1 whitespace-nowrap text-xs font-bold leading-tight text-[#475B4E]">
              {t.donutChartShortUnit}
            </span>
          </div>
        </div>
      </div>

      {/* Accessible Legend (icon + color + text + percent) */}
      <ul className="w-full flex-1 space-y-2.5">
        {sources.map((item) => {
          const style = SOURCE_STYLES[item.source];
          return (
            <li
              key={item.source}
              className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F0] px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: style.hex }}
                  aria-hidden="true"
                />
                <span className={style.iconColorClass} aria-hidden="true">
                  <SourceIcon source={item.source} className="h-4 w-4" />
                </span>
                <span className="truncate text-sm font-bold text-[#17261C]">
                  {t.sources[item.source]}
                </span>
              </div>
              <span className="font-mono text-sm font-bold text-[#17261C] tabular-nums shrink-0">
                {formatNumber(item.sharePercent, lang, 1)}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
