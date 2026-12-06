import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageSquareText,
} from 'lucide-react';
import type { RecommendedMeasure } from '../advisor/types.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { safeParseJsonResponse } from '../utils/http.ts';
import { SourceIconBadge } from './SourceIcon.tsx';

interface ExplainState {
  isOpen: boolean;
  loading: boolean;
  textByLang: Partial<Record<Language, string>>;
  usedFallbackByLang: Partial<Record<Language, boolean>>;
  hadAiResponse: boolean;
}

interface AdvisorSectionProps {
  lang: Language;
  t: TranslationBundle;
  recommendations: RecommendedMeasure[];
  extraMeasureIds: string[];
  onTryInPlanner: (rec: RecommendedMeasure) => void;
  onToggleChecklistMeasure: (measureId: string) => void;
  onOpenPlanner: () => void;
}

export function AdvisorSection({
  lang,
  t,
  recommendations,
  extraMeasureIds,
  onTryInPlanner,
  onToggleChecklistMeasure,
  onOpenPlanner,
}: AdvisorSectionProps) {
  const [explanations, setExplanations] = useState<
    Record<string, ExplainState>
  >({});

  const fetchMeasureExplanation = async (
    rec: RecommendedMeasure,
    targetLang: Language,
  ) => {
    const id = rec.measure.id;
    setExplanations((prev) => {
      const existing = prev[id];
      return {
        ...prev,
        [id]: {
          isOpen: true,
          loading: true,
          textByLang: existing?.textByLang ?? {},
          usedFallbackByLang: existing?.usedFallbackByLang ?? {},
          hadAiResponse: existing?.hadAiResponse ?? false,
        },
      };
    });

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          kind: 'measure',
          language: targetLang,
          measureId: rec.measure.id,
          targetSource: rec.targetSource,
          targetSharePercent: rec.targetSharePercent,
          requiresAudit: rec.measure.requiresAudit,
          hasNeedsReviewFactor: rec.targetNeedsReview,
        }),
      });

      if (!response.ok) {
        throw new Error('Explain endpoint returned error');
      }

      const parsed = await safeParseJsonResponse<{
        explanation: string;
        usedFallback: boolean;
      }>(response);
      if (!parsed.ok) {
        throw new Error(parsed.errorMessage);
      }
      const data = parsed.data;

      setExplanations((prev) => {
        const existing = prev[id];
        return {
          ...prev,
          [id]: {
            isOpen: true,
            loading: false,
            textByLang: {
              ...(existing?.textByLang ?? {}),
              [targetLang]: data.explanation,
            },
            usedFallbackByLang: {
              ...(existing?.usedFallbackByLang ?? {}),
              [targetLang]: data.usedFallback,
            },
            hadAiResponse:
              (existing?.hadAiResponse ?? false) || !data.usedFallback,
          },
        };
      });
    } catch {
      const fallbackText =
        `${rec.measure.whatToDo[targetLang]} ${rec.measure.caution[targetLang]}`.trim();
      setExplanations((prev) => {
        const existing = prev[id];
        return {
          ...prev,
          [id]: {
            isOpen: true,
            loading: false,
            textByLang: {
              ...(existing?.textByLang ?? {}),
              [targetLang]: fallbackText,
            },
            usedFallbackByLang: {
              ...(existing?.usedFallbackByLang ?? {}),
              [targetLang]: true,
            },
            hadAiResponse: existing?.hadAiResponse ?? false,
          },
        };
      });
    }
  };

  // When language switches, immediately ensure any open AI explanation refreshes in the new language
  useEffect(() => {
    for (const rec of recommendations) {
      const state = explanations[rec.measure.id];
      if (
        state?.isOpen &&
        state.hadAiResponse &&
        !state.loading &&
        !state.textByLang[lang]
      ) {
        void fetchMeasureExplanation(rec, lang);
      }
    }
  }, [lang, recommendations, explanations]);

  if (recommendations.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="advisor-heading" className="space-y-5 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <Lightbulb className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2
              id="advisor-heading"
              className="text-2xl font-extrabold text-[#17261C]"
            >
              {t.advisorHeading}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#485B4E]">
              {t.advisorSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPlanner}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#166534] bg-[#F2F9F3] px-4 py-2.5 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white whitespace-nowrap shrink-0"
        >
          <span>{t.openPlannerButton}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {recommendations.map((rec) => {
          const { measure } = rec;
          const explain = explanations[measure.id];
          const inChecklist = extraMeasureIds.includes(measure.id);

          // Always render in current `lang`: cached text for `lang`, or immediate vetted library text in `lang`
          const displayExplainText = explain?.isOpen
            ? (explain.textByLang[lang] ??
              `${measure.whatToDo[lang]} ${measure.caution[lang]}`.trim())
            : undefined;
          const displayExplainIsFallback = explain?.isOpen
            ? explain.textByLang[lang] !== undefined
              ? Boolean(explain.usedFallbackByLang[lang])
              : true
            : false;

          return (
            <article
              key={measure.id}
              className="flex flex-col justify-between rounded-[18px] border border-[#EAE4D5] bg-white p-5 shadow-[0_4px_18px_rgba(23,38,28,0.05)]"
            >
              <div className="space-y-3.5">
                {/* Header + Source Icon */}
                <div className="flex items-start gap-3">
                  <SourceIconBadge source={rec.targetSource} />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-extrabold leading-snug text-[#17261C]">
                      {measure.title[lang]}
                    </h3>
                    <p className="text-xs font-bold text-[#14532D]">
                      {formatTemplate(t.advisorTargetsTemplate, {
                        source: t.sources[rec.targetSource],
                        percent: formatNumber(rec.targetSharePercent, lang, 0),
                      })}
                    </p>
                  </div>
                </div>

                {/* Effort & Cost metadata tags (calm, high contrast, never color alone) */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-[#FAF7F0] px-2.5 py-1 text-[#2A3C30]">
                    {t.advisorEffortLabel} {t.advisorLevels[measure.effort]}
                  </span>
                  <span className="rounded-lg bg-[#FAF7F0] px-2.5 py-1 text-[#2A3C30]">
                    {t.advisorCostLabel} {t.advisorLevels[measure.costBand]}
                  </span>
                </div>

                {/* Vetted 2-sentence action + caution */}
                <p className="text-sm leading-relaxed text-[#2C3E32]">
                  {measure.whatToDo[lang]}
                </p>
                <p className="text-xs leading-relaxed text-[#56695C]">
                  {measure.caution[lang]}
                </p>

                {/* Inline plain-language explanation from /api/explain (updates immediately on language change) */}
                {explain?.isOpen && displayExplainText && (
                  <div className="animate-gentle-fade rounded-xl border border-[#D8E7D6] bg-[#F5FBF4] px-3.5 py-3 text-sm text-[#1F3526] space-y-1">
                    <p className="leading-relaxed font-medium">
                      {displayExplainText}
                    </p>
                    {displayExplainIsFallback && (
                      <p className="text-[11px] font-semibold text-[#526558]">
                        {t.explainFallbackNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex flex-wrap gap-2.5 pt-3 border-t border-[#F0ECE2]">
                {measure.whatIfType !== 'none' && (
                  <button
                    type="button"
                    onClick={() => onTryInPlanner(rec)}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#14532D] whitespace-nowrap"
                  >
                    <span>{t.advisorTryPlannerButton}</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                )}

                {measure.whatIfType === 'none' && (
                  <button
                    type="button"
                    onClick={() => onToggleChecklistMeasure(measure.id)}
                    aria-pressed={inChecklist}
                    className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-colors whitespace-nowrap ${
                      inChecklist
                        ? 'border border-[#166534] bg-[#ECFCCB] text-[#14532D]'
                        : 'border border-[#166534] bg-[#F2F9F3] text-[#14532D] hover:bg-[#166534] hover:text-white'
                    }`}
                  >
                    {inChecklist ? (
                      <>
                        <Check
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.advisorInChecklistLabel}</span>
                      </>
                    ) : (
                      <>
                        <ListChecks
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.advisorAddChecklistButton}</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={explain?.loading}
                  onClick={() => void fetchMeasureExplanation(rec, lang)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-[#D4CFC1] bg-[#FAF7F0] px-3.5 py-2.5 text-sm font-bold text-[#17261C] transition-colors hover:border-[#166534] hover:bg-[#F2F9F3] disabled:opacity-60 whitespace-nowrap"
                >
                  {explain?.loading ? (
                    <Loader2
                      className="h-4 w-4 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageSquareText
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {explain?.loading
                      ? t.explainingButton
                      : t.explainSimplyButton}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
