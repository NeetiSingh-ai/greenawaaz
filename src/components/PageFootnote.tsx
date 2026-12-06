import type { TranslationBundle } from '../i18n/translations.ts';

interface PageFootnoteProps {
  t: TranslationBundle;
  showEstimate?: boolean;
  showIllustration?: boolean;
  showExamples?: boolean;
  showTalk?: boolean;
  className?: string;
}

/**
 * Always-visible, normal-contrast, >=14px (text-sm) disclosure footnote
 * rendered once at the bottom of each page.
 */
export function PageFootnote({
  t,
  showEstimate = false,
  showIllustration = false,
  showExamples = false,
  showTalk = false,
  className = '',
}: PageFootnoteProps) {
  if (!showEstimate && !showIllustration && !showExamples && !showTalk) {
    return null;
  }

  return (
    <footer
      aria-label={t.honestLimitsHeading}
      className={`border-t border-[#E6DFCE] pt-4 text-sm font-medium leading-relaxed text-[#2C3B31] space-y-1.5 ${className}`}
    >
      {showEstimate && <p>{t.estimateFootnote}</p>}
      {showIllustration && <p>{t.illustrationFootnote}</p>}
      {showTalk && <p>{t.talkFootnote}</p>}
      {showExamples && <p>{t.exampleFactoriesFootnote}</p>}
    </footer>
  );
}
