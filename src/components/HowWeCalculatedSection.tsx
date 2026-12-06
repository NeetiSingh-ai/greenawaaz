import { useState } from 'react';
import { Calculator, ChevronDown } from 'lucide-react';
import type { FactorUsedItem } from '../engine/types.ts';
import {
  formatTemplate,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { SourceIconBadge } from './SourceIcon.tsx';

interface HowWeCalculatedSectionProps {
  t: TranslationBundle;
  factorsUsed: FactorUsedItem[];
  defaultOpen?: boolean;
  headingId?: string;
  className?: string;
}

export function HowWeCalculatedSection({
  t,
  factorsUsed,
  defaultOpen = false,
  headingId = 'how-calculated-heading',
  className = '',
}: HowWeCalculatedSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = `${headingId}-content`;

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-[20px] border border-[#EAE4D5] bg-white p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] print:shadow-none print:border-[#D4CFC1] ${className}`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E] print:hidden">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2
              id={headingId}
              className="text-lg font-extrabold text-[#17261C]"
            >
              {t.howCalculatedTitle}
            </h2>
            <p className="text-xs font-semibold text-[#526558]">
              {formatTemplate(t.factorsCountTemplate, {
                count: factorsUsed.length,
              })}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-[#415347] transition-transform duration-150 print:hidden ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          id={contentId}
          className="mt-4 space-y-4 border-t border-[#EFECE3] pt-4"
        >
          <p className="text-sm text-[#485B4E]">{t.howCalculatedSubtitle}</p>

          <div className="rounded-2xl bg-[#FAF7F0] px-4 py-3.5">
            <p className="text-xs font-extrabold text-[#3B4D41]">
              {t.formulaLabel}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold leading-relaxed text-[#17261C]">
              {t.formulaText}
            </p>
          </div>

          <ul className="divide-y divide-[#F0ECE2]">
            {factorsUsed.map((factor) => {
              const isReview = factor.status === 'needs_review';
              return (
                <li
                  key={factor.sourceId}
                  className="space-y-2 py-4 first:pt-2 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <SourceIconBadge source={factor.sourceId} size="sm" />
                      <h3 className="text-sm font-extrabold text-[#17261C]">
                        {t.sources[factor.sourceId]}
                        {isReview && (
                          <span
                            className="ml-0.5 text-[#D97706]"
                            aria-hidden="true"
                          >
                            *
                          </span>
                        )}
                      </h3>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#17261C] tabular-nums">
                      {factor.value} {t.factorUnits[factor.sourceId]}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#46594C]">
                    {t.factorSourceText[factor.sourceId]}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#5A6D60]">
                      {t.versionPrefix} {t.factorVersionText[factor.sourceId]}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
