import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Ear,
  FileSpreadsheet,
  Lightbulb,
  Loader2,
  ScanLine,
  Store,
  type LucideIcon,
} from 'lucide-react';
import type { Language, TranslationBundle } from '../i18n/translations.ts';
import { formatElapsedMs } from '../mission/engine.ts';
import type { AgentId, AgentStatus } from '../mission/types.ts';
import { redactApiKeys } from '../utils/geminiError.ts';

interface AgentTheme {
  icon: LucideIcon;
  iconBg: string;
}

const AGENT_THEMES: Record<AgentId, AgentTheme> = {
  listener: {
    icon: Ear,
    iconBg: 'bg-[#DCFCE7] text-[#14532D]',
  },
  bill_reader: {
    icon: ScanLine,
    iconBg: 'bg-[#E0F2FE] text-[#075985]',
  },
  auditor: {
    icon: ClipboardCheck,
    iconBg: 'bg-[#FEF3C7] text-[#92400E]',
  },
  calculator: {
    icon: Calculator,
    iconBg: 'bg-[#CCFBF1] text-[#115E59]',
  },
  advisor: {
    icon: Lightbulb,
    iconBg: 'bg-[#EDE9FE] text-[#5B21B6]',
  },
  sourcing: {
    icon: Store,
    iconBg: 'bg-[#FFEDD5] text-[#9A3412]',
  },
  reporter: {
    icon: FileSpreadsheet,
    iconBg: 'bg-[#DBEAFE] text-[#1E3A8A]',
  },
};

interface AgentCardProps {
  id: AgentId;
  displayIndex: number;
  status: AgentStatus;
  elapsedMs: number | null;
  offlineMode?: boolean;
  technicalDetails?: string;
  summaryText?: string;
  extraHeaderNote?: string;
  defaultOpen?: boolean;
  lang: Language;
  t: TranslationBundle;
  children?: ReactNode;
}

/**
 * Compact one-line expandable agent row for Step 2 ("2 Our agents work").
 * Shows icon, name, status, and real ms on a single clean row; tap to expand details.
 * Auditor "Needs you" rows open automatically so the user can confirm immediately.
 */
export function AgentCard({
  id,
  displayIndex,
  status,
  elapsedMs,
  offlineMode,
  technicalDetails,
  summaryText,
  extraHeaderNote,
  defaultOpen = false,
  lang,
  t,
  children,
}: AgentCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen || status === 'needs_you');

  useEffect(() => {
    if (status === 'needs_you') {
      setIsOpen(true);
    }
  }, [status]);

  const theme = AGENT_THEMES[id];
  const Icon = theme.icon;
  const copy = t.mission.agents[id];
  const isNeedsYou = status === 'needs_you';
  const detailsId = `agent-details-${id}`;

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition-colors ${
        isNeedsYou
          ? 'border-[#F59E0B] bg-[#FFFBEB]'
          : 'border-[#E5DEC9] bg-white'
      }`}
    >
      {/* Compact One-Line Row Header (min 56px touch target) */}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAF7F0]/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#14532D]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isNeedsYou ? 'bg-[#FEF3C7] text-[#92400E]' : theme.iconBg
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <span className="block truncate text-base font-extrabold text-[#17261C]">
              {displayIndex}. {copy.name}
            </span>
            {offlineMode && (
              <span className="block truncate text-sm font-bold text-[#92400E]">
                {t.mission.offlineCheckMessage}
              </span>
            )}
          </div>
        </div>

        {/* Status + Real ms + Expand Chevron */}
        <div className="flex shrink-0 items-center gap-2.5 text-sm sm:text-base font-bold">
          {status === 'waiting' && (
            <span className="inline-flex items-center gap-1.5 text-[#526558] whitespace-nowrap">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.mission.statusWaiting}</span>
            </span>
          )}
          {status === 'working' && (
            <span className="inline-flex items-center gap-1.5 text-[#14532D] whitespace-nowrap">
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span>{t.mission.statusWorking}</span>
            </span>
          )}
          {status === 'done' && (
            <span className="inline-flex items-center gap-1.5 text-[#14532D] whitespace-nowrap">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#15803D]"
                aria-hidden="true"
              />
              <span>{t.mission.statusDone}</span>
              {elapsedMs !== null && (
                <span className="font-mono text-sm font-semibold text-[#485B4E] tabular-nums">
                  · {formatElapsedMs(elapsedMs, lang)}
                </span>
              )}
            </span>
          )}
          {status === 'needs_you' && (
            <span className="inline-flex items-center gap-1.5 text-[#92400E] whitespace-nowrap">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[#D97706]"
                aria-hidden="true"
              />
              <span>{t.mission.statusNeedsYou}</span>
              {elapsedMs !== null && (
                <span className="font-mono text-sm font-semibold text-[#78350F] tabular-nums">
                  · {formatElapsedMs(elapsedMs, lang)}
                </span>
              )}
            </span>
          )}

          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[#526558] transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </button>

      {/* Expanded Details */}
      {isOpen && (
        <div
          id={detailsId}
          className={`space-y-3 border-t px-4 py-4 ${
            isNeedsYou ? 'border-[#FDE68A]' : 'border-[#EFECE3]'
          }`}
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-base text-[#374B3E]">
            <p className="font-medium leading-relaxed">{copy.job}</p>
            {extraHeaderNote && (
              <span className="text-sm font-extrabold text-[#0F766E]">
                · {extraHeaderNote}
              </span>
            )}
          </div>

          {offlineMode && (
            <p role="status" className="text-base font-extrabold text-[#92400E]">
              {t.mission.offlineCheckMessage}
            </p>
          )}

          {summaryText && (
            <p className="text-base font-bold leading-relaxed text-[#17261C]">
              {summaryText}
            </p>
          )}

          {technicalDetails && (
            <p className="rounded-lg border border-[#E5DEC9] bg-[#FAF7F0] px-3 py-2 text-xs leading-relaxed text-[#46594C] break-words">
              <span className="font-extrabold text-[#2C3B31]">
                {t.mission.technicalDetailsLabel}{' '}
              </span>
              <span className="font-mono text-[#374B3E]">
                {redactApiKeys(technicalDetails)}
              </span>
            </p>
          )}

          {children}

          <p className="border-t border-[#EFECE3] pt-3 text-sm leading-relaxed text-[#46594C]">
            <span className="font-extrabold text-[#17261C]">
              {t.mission.howThisAgentWorksLabel}{' '}
            </span>
            {copy.howItWorks}
          </p>
        </div>
      )}
    </div>
  );
}
