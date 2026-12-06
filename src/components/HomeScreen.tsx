import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ClipboardList,
  Factory,
  Mic,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { EMISSION_FACTORS, SUPPORTED_SOURCES } from '../engine/factors.ts';
import type {
  DataBasis,
  EmissionSourceId,
  EmissionUnit,
  SampleFactory,
  ValidationFieldError,
} from '../engine/types.ts';
import { MAX_ENTRIES } from '../engine/validation.ts';
import {
  formatTemplate,
  localizeValidationError,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import { PageFootnote } from './PageFootnote.tsx';
import { SampleFactoryIcon, SourceIconBadge } from './SourceIcon.tsx';

export interface FormEntryRow {
  id: string;
  source: EmissionSourceId;
  quantityText: string;
  unit: EmissionUnit;
  basis: DataBasis;
  label: string;
}

interface HomeScreenProps {
  lang: Language;
  t: TranslationBundle;
  samples: readonly SampleFactory[];
  rows: FormEntryRow[];
  activeSampleId: SampleFactory['id'] | null;
  loadingSampleId: SampleFactory['id'] | null;
  isSubmitting: boolean;
  serverError: string | null;
  fieldErrors: ValidationFieldError[];
  onStartTalking: () => void;
  onLoadSample: (sample: SampleFactory) => void;
  onUpdateRow: (id: string, patch: Partial<FormEntryRow>) => void;
  onAddRow: () => void;
  onRemoveRow: (id: string) => void;
  onResetForm: () => void;
  onSubmit: () => void;
}

export function HomeScreen({
  lang,
  t,
  samples,
  rows,
  activeSampleId,
  loadingSampleId,
  isSubmitting,
  serverError,
  fieldErrors,
  onStartTalking,
  onLoadSample,
  onUpdateRow,
  onAddRow,
  onRemoveRow,
  onResetForm,
  onSubmit,
}: HomeScreenProps) {
  const rowErrorsMap = new Map<number, ValidationFieldError[]>();
  for (const err of fieldErrors) {
    if (typeof err.index === 'number') {
      const existing = rowErrorsMap.get(err.index) ?? [];
      existing.push(err);
      rowErrorsMap.set(err.index, existing);
    }
  }

  const handleSourceChange = (rowId: string, nextSource: EmissionSourceId) => {
    const unit = EMISSION_FACTORS[nextSource].inputUnit;
    onUpdateRow(rowId, { source: nextSource, unit });
  };

  const scrollToManualForm = () => {
    const el = document.getElementById('manual-entry-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-8">
      {/* Warm Energetic Hero with Big Pulsing Microphone CTA */}
      <section className="rounded-[20px] bg-gradient-to-br from-[#14532D] via-[#166534] to-[#0F766E] px-6 py-8 text-white shadow-[0_12px_32px_rgba(20,83,45,0.18)] sm:px-9 sm:py-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-3 text-center lg:col-span-7 lg:text-left">
            <p className="text-sm font-extrabold tracking-wide text-[#D9F99D]">
              {t.appName}
            </p>
            <h1 className="text-[clamp(1.75rem,3.6vw,2.6rem)] font-extrabold leading-[1.15] tracking-tight text-white [text-wrap:balance]">
              {t.heroPromisePrimary}
            </h1>
            <p className="mx-auto max-w-xl text-base leading-relaxed text-[#E7F5EB] lg:mx-0">
              {t.heroPromiseSecondary}
            </p>

            <div className="pt-2 flex justify-center lg:justify-start">
              <button
                type="button"
                onClick={scrollToManualForm}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-white/14 px-4 py-2.5 text-sm font-bold text-white transition-colors duration-150 hover:bg-white/22"
              >
                <span>{t.heroManualJumpLabel}</span>
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Primary Action: Big Pulsing Microphone Button */}
          <div className="flex flex-col items-center justify-center lg:col-span-5">
            <div className="relative flex items-center justify-center">
              <span
                aria-hidden="true"
                className="animate-mic-pulse pointer-events-none absolute h-36 w-36 rounded-full bg-[#BEF264]"
              />
              <button
                type="button"
                onClick={onStartTalking}
                aria-label={`${t.heroMicButtonLabel} — ${t.heroMicButtonSub}`}
                className="relative flex h-32 w-32 flex-col items-center justify-center gap-1.5 rounded-full bg-[#BEF264] text-[#14290C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-transform duration-150 hover:scale-[1.03] hover:bg-[#D9F99D] active:scale-[0.97]"
              >
                <Mic className="h-11 w-11 stroke-[2.3]" aria-hidden="true" />
                <span className="text-sm font-extrabold leading-none">
                  {t.heroMicButtonLabel}
                </span>
              </button>
            </div>
            <p className="mt-4 text-center text-sm font-semibold text-[#E7F5EB]">
              {t.heroMicButtonSub}
            </p>
          </div>
        </div>
      </section>

      {/* Three Example Factories */}
      <section aria-labelledby="samples-heading" className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <Factory className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="samples-heading"
            className="text-xl font-extrabold text-[#17261C]"
          >
            {t.samplesHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {samples.map((sample) => {
            const meta = t.sampleMeta[sample.id];
            const isThisLoading = loadingSampleId === sample.id;
            const isSelected = activeSampleId === sample.id;

            return (
              <article
                key={sample.id}
                className={`flex flex-col justify-between rounded-[20px] border bg-white p-5 shadow-[0_4px_16px_rgba(23,38,28,0.05)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(23,38,28,0.09)] ${
                  isSelected
                    ? 'border-[#166534] ring-1 ring-[#166534]'
                    : 'border-[#EAE4D5] hover:border-[#86EFAC]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <SampleFactoryIcon sampleId={sample.id} />
                    <h3 className="text-base font-extrabold text-[#17261C]">
                      {meta.name}
                    </h3>
                  </div>

                  <p className="text-sm leading-relaxed text-[#415347]">
                    {meta.summary}
                  </p>

                  <p className="font-mono text-xs leading-relaxed text-[#526558] tabular-nums">
                    {meta.mix}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSubmitting || loadingSampleId !== null}
                  onClick={() => onLoadSample(sample)}
                  className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#166534] bg-[#F2F9F3] px-4 py-3 text-sm font-extrabold text-[#14532D] transition-colors duration-150 hover:bg-[#166534] hover:text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {isThisLoading ? t.loadingSampleButton : meta.name}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Manual Entry Form Card */}
      <section
        id="manual-entry-section"
        aria-labelledby="manual-heading"
        className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 shadow-[0_6px_22px_rgba(23,38,28,0.06)] sm:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE3] pb-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2
                id="manual-heading"
                className="text-xl font-extrabold text-[#17261C]"
              >
                {t.manualHeading}
              </h2>
              <p className="text-sm leading-relaxed text-[#485B4E]">
                {t.manualSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetForm}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#415347] transition-colors duration-150 hover:bg-[#EFECE3] hover:text-[#17261C] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.clearFormButton}</span>
          </button>
        </div>

        {/* Server validation error alert */}
        {(serverError || fieldErrors.length > 0) && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-2xl border border-[#F5C2C0] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                {fieldErrors.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-4 font-semibold">
                    {fieldErrors.slice(0, 5).map((err, idx) => (
                      <li key={`${err.code}-${err.index ?? 'all'}-${idx}`}>
                        {localizeValidationError(err, lang)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="font-semibold">{serverError}</p>
                )}
              </div>
            </div>
          </div>
        )}

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="mt-5 space-y-6"
        >
          <div className="divide-y divide-[#EFECE3]">
            {rows.map((row, idx) => {
              const rowErrors = rowErrorsMap.get(idx) ?? [];
              const hasQtyError = rowErrors.some((e) =>
                [
                  'NON_NUMERIC_QUANTITY',
                  'NEGATIVE_QUANTITY',
                  'ABSURD_QUANTITY',
                ].includes(e.code),
              );
              const sourceSelectId = `entry-source-${row.id}`;
              const qtyInputId = `entry-qty-${row.id}`;
              const noteInputId = `entry-note-${row.id}`;
              const basisLabelId = `entry-basis-${row.id}`;

              return (
                <fieldset
                  key={row.id}
                  className={`${idx === 0 ? 'pb-6' : 'py-6'} space-y-4`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <SourceIconBadge source={row.source} size="sm" />
                      <legend className="text-base font-extrabold text-[#17261C]">
                        {formatTemplate(t.rowTitleTemplate, { row: idx + 1 })}
                      </legend>
                    </div>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveRow(row.id)}
                        aria-label={formatTemplate(t.removeRowAriaTemplate, {
                          row: idx + 1,
                        })}
                        className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[#56695C] transition-colors duration-150 hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-5 w-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    {/* Source selector */}
                    <div className="space-y-1.5 sm:col-span-7">
                      <label
                        htmlFor={sourceSelectId}
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.sourceLabel}
                      </label>
                      <select
                        id={sourceSelectId}
                        value={row.source}
                        onChange={(e) =>
                          handleSourceChange(
                            row.id,
                            e.target.value as EmissionSourceId,
                          )
                        }
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 py-2.5 text-base font-semibold text-[#17261C] transition-colors focus:border-[#166534] focus:bg-white"
                      >
                        {SUPPORTED_SOURCES.map((sourceId) => {
                          const cfg = EMISSION_FACTORS[sourceId];
                          return (
                            <option key={sourceId} value={sourceId}>
                              {formatTemplate(t.sourceWithUnitTemplate, {
                                source: t.sources[sourceId],
                                unit: t.units[cfg.inputUnit],
                              })}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {/* Quantity + unit */}
                    <div className="space-y-1.5 sm:col-span-5">
                      <label
                        htmlFor={qtyInputId}
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.quantityLabel}
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id={qtyInputId}
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          placeholder={t.quantityPlaceholder}
                          value={row.quantityText}
                          aria-invalid={hasQtyError}
                          onChange={(e) =>
                            onUpdateRow(row.id, {
                              quantityText: e.target.value,
                            })
                          }
                          className={`min-h-[50px] w-full rounded-xl border py-2.5 pl-4 pr-20 font-mono text-base font-semibold text-[#17261C] tabular-nums transition-colors ${
                            hasQtyError
                              ? 'border-[#DC2626] bg-[#FEF2F2]/60'
                              : 'border-[#D4CFC1] bg-[#FCFBF8] focus:border-[#166534] focus:bg-white'
                          }`}
                        />
                        <span
                          aria-label={formatTemplate(t.unitAriaTemplate, {
                            unit: t.units[row.unit],
                          })}
                          className="pointer-events-none absolute right-3.5 text-xs font-bold text-[#526358]"
                        >
                          {t.units[row.unit]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Basis segmented control + optional note */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="space-y-1.5 sm:col-span-6">
                      <span
                        id={basisLabelId}
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.basisLabel}
                      </span>
                      <div
                        role="group"
                        aria-labelledby={basisLabelId}
                        className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3EEE2] p-1"
                      >
                        {(['measured', 'estimated'] as const).map((option) => {
                          const active = row.basis === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                onUpdateRow(row.id, { basis: option })
                              }
                              className={`min-h-[48px] rounded-lg px-3 py-2 text-sm font-bold transition-colors duration-150 whitespace-nowrap ${
                                active
                                  ? 'bg-white text-[#14532D] shadow-xs'
                                  : 'text-[#4E6154] hover:text-[#17261C]'
                              }`}
                            >
                              {t.basis[option]}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs font-medium text-[#5A6D60]">
                        {t.basisHelp[row.basis]}
                      </p>
                    </div>

                    <div className="space-y-1.5 sm:col-span-6">
                      <label
                        htmlFor={noteInputId}
                        className="block text-sm font-bold text-[#25362B]"
                      >
                        {t.noteLabel}
                      </label>
                      <input
                        id={noteInputId}
                        type="text"
                        maxLength={80}
                        placeholder={t.notePlaceholder}
                        value={t.sampleEntryLabels[row.label] ?? row.label}
                        onChange={(e) =>
                          onUpdateRow(row.id, { label: e.target.value })
                        }
                        className="min-h-[50px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-4 py-2.5 text-sm font-medium text-[#17261C] transition-colors focus:border-[#166534] focus:bg-white"
                      />
                    </div>
                  </div>

                  {rowErrors.length > 0 && (
                    <p className="text-sm font-bold text-[#B91C1C]">
                      {localizeValidationError(rowErrors[0], lang)}
                    </p>
                  )}
                </fieldset>
              );
            })}
          </div>

          {/* Add entry row + count */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={rows.length >= MAX_ENTRIES}
              onClick={onAddRow}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-5 py-2.5 text-sm font-bold text-[#17261C] transition-colors duration-150 hover:border-[#166534] hover:bg-[#F1F8F2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.addSourceButton}</span>
            </button>

            <span className="font-mono text-xs font-semibold text-[#5A6D60] tabular-nums">
              {formatTemplate(t.entryCountTemplate, {
                count: rows.length,
                max: MAX_ENTRIES,
              })}
            </span>
          </div>

          {rows.length >= MAX_ENTRIES && (
            <p className="text-xs font-bold text-[#92400E]">
              {t.maxEntriesNotice}
            </p>
          )}

          {/* Primary CTA */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#166534] px-6 py-3.5 text-base font-extrabold text-white shadow-[0_6px_18px_rgba(22,101,52,0.22)] transition-colors duration-150 hover:bg-[#14532D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {isSubmitting ? t.calculatingButton : t.calculateButton}
              </span>
              <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>

      <PageFootnote showExamples t={t} />
    </div>
  );
}
