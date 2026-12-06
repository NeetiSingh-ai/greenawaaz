import { useId, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

interface CarbonTooltipProps {
  t: TranslationBundle;
}

export function CarbonTooltip({ t }: CarbonTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <span className="inline-flex flex-col items-start align-middle">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#CFE4C9] bg-[#F2F9F0] px-2.5 py-1 text-xs font-extrabold text-[#14532D] transition-colors hover:bg-[#DCFCE7] print:hidden"
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.carbonTooltipLabel}</span>
      </button>

      {isOpen && (
        <span
          id={panelId}
          role="note"
          className="animate-gentle-fade mt-2 flex max-w-md items-start justify-between gap-2.5 rounded-xl border border-[#CFE4C9] bg-[#F5FBF3] px-3.5 py-2.5 text-sm font-medium leading-relaxed text-[#1F3526] shadow-xs"
        >
          <span>{t.carbonTooltipBody}</span>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={t.sampleBillClosePreview}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#14532D] hover:bg-[#DCFCE7]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </span>
      )}
    </span>
  );
}
