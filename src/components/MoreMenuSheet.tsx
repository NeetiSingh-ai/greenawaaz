import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Calculator,
  ChevronRight,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  Globe,
  Info,
  Store,
  Trees,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

export type MoreViewId =
  | 'marketplace'
  | 'my_plan'
  | 'trees_points'
  | 'buyer_report'
  | 'detailed_report'
  | 'certificate'
  | 'how_calculated'
  | 'sample_bills'
  | 'upload_data'
  | 'language'
  | 'about';

interface MoreMenuSheetProps {
  isOpen: boolean;
  t: TranslationBundle;
  onSelectView: (view: MoreViewId) => void;
  onClose: () => void;
}

export function MoreMenuSheet({
  isOpen,
  t,
  onSelectView,
  onClose,
}: MoreMenuSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const items: ReadonlyArray<{
    id: MoreViewId;
    title: string;
    desc: string;
    icon: LucideIcon;
    iconBg: string;
  }> = [
    {
      id: 'marketplace',
      title: t.mission.moreItemMarketplace,
      desc: t.mission.moreItemMarketplaceDesc,
      icon: Store,
      iconBg: 'bg-[#DCFCE7] text-[#14532D]',
    },
    {
      id: 'my_plan',
      title: t.mission.moreItemMyPlan,
      desc: t.mission.moreItemMyPlanDesc,
      icon: ClipboardCheck,
      iconBg: 'bg-[#ECFDF3] text-[#15803D]',
    },
    {
      id: 'trees_points',
      title: t.mission.moreItemTreesPoints,
      desc: t.mission.moreItemTreesPointsDesc,
      icon: Trees,
      iconBg: 'bg-[#CCFBF1] text-[#0F766E]',
    },
    {
      id: 'buyer_report',
      title: t.mission.moreItemBuyerReport,
      desc: t.mission.moreItemBuyerReportDesc,
      icon: FileText,
      iconBg: 'bg-[#DBEAFE] text-[#1D4ED8]',
    },
    {
      id: 'detailed_report',
      title: t.mission.moreItemDetailedReport,
      desc: t.mission.moreItemDetailedReportDesc,
      icon: FileDown,
      iconBg: 'bg-[#D1FAE5] text-[#065F46]',
    },
    {
      id: 'certificate',
      title: t.mission.moreItemCertificate,
      desc: t.mission.moreItemCertificateDesc,
      icon: Award,
      iconBg: 'bg-[#FEF3C7] text-[#B45309]',
    },
    {
      id: 'how_calculated',
      title: t.mission.moreItemHowCalculated,
      desc: t.mission.moreItemHowCalculatedDesc,
      icon: Calculator,
      iconBg: 'bg-[#FEF3C7] text-[#B45309]',
    },
    {
      id: 'sample_bills',
      title: t.mission.moreItemSampleBills,
      desc: t.mission.moreItemSampleBillsDesc,
      icon: FileSpreadsheet,
      iconBg: 'bg-[#FFEDD5] text-[#C2410C]',
    },
    {
      id: 'upload_data',
      title: t.mission.moreItemUploadData,
      desc: t.mission.moreItemUploadDataDesc,
      icon: Upload,
      iconBg: 'bg-[#F3E8FF] text-[#7E22CE]',
    },
    {
      id: 'language',
      title: t.mission.moreItemLanguage,
      desc: t.mission.moreItemLanguageDesc,
      icon: Globe,
      iconBg: 'bg-[#E0F2FE] text-[#0369A1]',
    },
    {
      id: 'about',
      title: t.mission.moreItemAbout,
      desc: t.mission.moreItemAboutDesc,
      icon: Info,
      iconBg: 'bg-[#EAE3D2] text-[#2C3B31]',
    },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="more-bottom-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/50 backdrop-blur-[2px] sm:p-4 print:hidden"
    >
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#E6DFCE] bg-[#FAF7F0] shadow-2xl sm:rounded-3xl">
        {/* Mobile grab handle */}
        <div
          className="flex justify-center pt-2.5 pb-1 sm:hidden"
          aria-hidden="true"
        >
          <span className="h-1.5 w-11 rounded-full bg-[#CFC7B5]" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E6DFCE] bg-white px-5 py-3.5">
          <h2
            id="more-bottom-sheet-title"
            className="text-xl font-extrabold text-[#17261C]"
          >
            {t.mission.moreMenuTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.mission.closeDetailsLabel}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#D4CFC1] bg-white text-[#17261C] transition-colors hover:border-[#14532D] hover:bg-[#F2F9F3]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label={t.mission.moreMenuTitle}
          className="flex-1 overflow-y-auto p-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
        >
          <ul className="space-y-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectView(item.id);
                    }}
                    className="flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border border-transparent bg-white px-4 py-3 text-left transition-colors hover:border-[#CFE4C9] hover:bg-[#F5FBF3]"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-extrabold text-[#17261C]">
                        {item.title}
                      </span>
                      <span className="block text-sm font-medium text-[#46594C]">
                        {item.desc}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[#5E7164]"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>,
    document.body,
  );
}
