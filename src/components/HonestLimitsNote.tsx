import { ShieldAlert } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

interface HonestLimitsNoteProps {
  t: TranslationBundle;
}

export function HonestLimitsNote({ t }: HonestLimitsNoteProps) {
  return (
    <aside
      aria-label={t.honestLimitsHeading}
      className="rounded-[18px] border border-[#E6DFCE] bg-[#F3EEE0] px-5 py-4 text-[#3A473E]"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert
          className="mt-0.5 h-5 w-5 shrink-0 text-[#8A5A12]"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[#1D2D22]">
            {t.honestLimitsHeading}
          </h2>
          <p className="text-sm leading-relaxed text-[#425247]">
            {t.honestLimitsBody}
          </p>
        </div>
      </div>
    </aside>
  );
}
