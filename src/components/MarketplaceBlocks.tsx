import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  Flame,
  Leaf,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Recycle,
  Send,
  Sun,
  Trash2,
  Trees,
  X,
  type LucideIcon,
} from 'lucide-react';
import { getMeasureById } from '../advisor/library.ts';
import {
  formatNumber,
  formatTemplate,
  type Language,
  type TranslationBundle,
} from '../i18n/translations.ts';
import {
  buildGreenPointsLedgerCsv,
  calculateTreeAdoptionEstimate,
  DEFAULT_KG_CO2_PER_TREE_PER_YEAR,
  MAX_TREES_PLEDGE,
  validateQuoteFormInput,
  validateVendorListingInput,
} from '../marketplace/engine.ts';
import {
  getVendorFieldText,
  VENDOR_CATEGORIES,
  type GreenPointsLedgerEntry,
  type GreenPointsSummary,
  type MarketplaceVendor,
  type QuoteRequest,
  type TreePledge,
  type VendorCategory,
} from '../marketplace/types.ts';
import type { EvaluatedScenario } from '../planner/types.ts';

export interface CategoryTheme {
  icon: LucideIcon;
  topStrip: string;
  iconCircle: string;
  categoryLabel: string;
  cardBorderHover: string;
  chipIdle: string;
  chipActive: string;
  tagStyle: string;
}

export const CATEGORY_THEMES: Record<VendorCategory, CategoryTheme> = {
  solar_installer: {
    icon: Sun,
    topStrip: 'bg-[#F59E0B]',
    iconCircle: 'bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#FDE68A]',
    categoryLabel: 'text-[#92400E]',
    cardBorderHover: 'hover:border-[#F59E0B]',
    chipIdle:
      'border-[#FCD34D] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]',
    chipActive: 'border-[#B45309] bg-[#B45309] text-white shadow-xs',
    tagStyle: 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]',
  },
  efficient_boilers: {
    icon: Flame,
    topStrip: 'bg-[#EA580C]',
    iconCircle: 'bg-[#FFEDD5] text-[#C2410C] ring-1 ring-[#FDBA74]',
    categoryLabel: 'text-[#9A3412]',
    cardBorderHover: 'hover:border-[#EA580C]',
    chipIdle:
      'border-[#FDBA74] bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5]',
    chipActive: 'border-[#C2410C] bg-[#C2410C] text-white shadow-xs',
    tagStyle: 'border-[#FED7AA] bg-[#FFF7ED] text-[#7C2D12]',
  },
  fuel_supplier: {
    icon: Leaf,
    topStrip: 'bg-[#16A34A]',
    iconCircle: 'bg-[#DCFCE7] text-[#15803D] ring-1 ring-[#86EFAC]',
    categoryLabel: 'text-[#14532D]',
    cardBorderHover: 'hover:border-[#16A34A]',
    chipIdle:
      'border-[#86EFAC] bg-[#F0FDF4] text-[#14532D] hover:bg-[#DCFCE7]',
    chipActive: 'border-[#15803D] bg-[#15803D] text-white shadow-xs',
    tagStyle: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]',
  },
  energy_auditor: {
    icon: ClipboardCheck,
    topStrip: 'bg-[#2563EB]',
    iconCircle: 'bg-[#DBEAFE] text-[#1D4ED8] ring-1 ring-[#93C5FD]',
    categoryLabel: 'text-[#1E3A8A]',
    cardBorderHover: 'hover:border-[#2563EB]',
    chipIdle:
      'border-[#93C5FD] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]',
    chipActive: 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-xs',
    tagStyle: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]',
  },
  waste_heat_recovery: {
    icon: Recycle,
    topStrip: 'bg-[#9333EA]',
    iconCircle: 'bg-[#F3E8FF] text-[#7E22CE] ring-1 ring-[#D8B4FE]',
    categoryLabel: 'text-[#581C87]',
    cardBorderHover: 'hover:border-[#9333EA]',
    chipIdle:
      'border-[#D8B4FE] bg-[#FAF5FF] text-[#581C87] hover:bg-[#F3E8FF]',
    chipActive: 'border-[#7E22CE] bg-[#7E22CE] text-white shadow-xs',
    tagStyle: 'border-[#E9D5FF] bg-[#FAF5FF] text-[#581C87]',
  },
  tree_partner: {
    icon: Trees,
    topStrip: 'bg-[#0D9488]',
    iconCircle: 'bg-[#CCFBF1] text-[#0F766E] ring-1 ring-[#5EEAD4]',
    categoryLabel: 'text-[#115E59]',
    cardBorderHover: 'hover:border-[#0D9488]',
    chipIdle:
      'border-[#5EEAD4] bg-[#F0FDFA] text-[#115E59] hover:bg-[#CCFBF1]',
    chipActive: 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs',
    tagStyle: 'border-[#99F6E4] bg-[#F0FDFA] text-[#115E59]',
  },
};

const TREE_PRESETS = [10, 50, 100] as const;

let sharedMpIdCounter = 1;
export function makeMarketplaceLocalId(prefix: string): string {
  sharedMpIdCounter += 1;
  return `${prefix}-${Date.now()}-${sharedMpIdCounter}`;
}

export function describeEvaluatedScenarioTitle(
  sc: EvaluatedScenario,
  lang: Language,
  t: TranslationBundle,
  customTitleMap?: ReadonlyMap<string, string>,
): string {
  const custom = customTitleMap?.get(sc.id);
  if (custom) return custom;
  if (sc.measureId) {
    const m = getMeasureById(sc.measureId);
    if (m) return m.title[lang];
  }
  if (sc.type === 'solar') {
    return formatTemplate(t.scenarioTitleSolarTemplate, {
      kwh: formatNumber(sc.details.solarKwh ?? 0, lang, 0),
    });
  }
  if (sc.type === 'fuelSwitch' && sc.newSource) {
    return formatTemplate(t.scenarioTitleFuelSwitchTemplate, {
      oldSource: t.sources[sc.targetSource],
      newSource: t.sources[sc.newSource],
    });
  }
  return formatTemplate(t.scenarioTitlePercentTemplate, {
    source: t.sources[sc.targetSource],
    percent: formatNumber(sc.details.percentReduction ?? 0, lang, 1),
  });
}

interface VendorCardProps {
  vendor: MarketplaceVendor;
  lang: Language;
  t: TranslationBundle;
  matchBadgeText?: string;
  onRequestQuote: () => void;
}

export function VendorCard({
  vendor,
  lang,
  t,
  matchBadgeText,
  onRequestQuote,
}: VendorCardProps) {
  const theme = CATEGORY_THEMES[vendor.category];
  const CategoryIcon = theme.icon;
  const vName = getVendorFieldText(vendor.name, lang);
  const vCity = getVendorFieldText(vendor.city, lang);
  const vOffer = getVendorFieldText(vendor.offer, lang);
  const vPromise = getVendorFieldText(vendor.greenPromise, lang);
  const vCerts = getVendorFieldText(vendor.certifications, lang);
  const vTags = vendor.tags ?? [];

  return (
    <article
      className={`group flex flex-col justify-between overflow-hidden rounded-[20px] border border-[#E6DFCE] bg-white shadow-[0_6px_20px_rgba(23,38,28,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(23,38,28,0.10)] min-w-0 ${theme.cardBorderHover}`}
    >
      <div className={`h-1.5 w-full ${theme.topStrip}`} aria-hidden="true" />

      <div className="flex flex-1 flex-col justify-between p-5 space-y-4 min-w-0">
        <div className="space-y-3.5 min-w-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${theme.iconCircle}`}
            >
              <CategoryIcon className="h-6 w-6" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold leading-snug text-[#17261C] break-words">
                  {vName}
                </h3>
                {vendor.isUserSubmitted && (
                  <span className="rounded-md border border-[#F2DAA0] bg-[#FEF3C7] px-2 py-0.5 text-xs font-extrabold text-[#78350F]">
                    {t.marketplaceNewUnverifiedTag}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold">
                <span className="inline-flex items-center gap-1 text-[#35483B]">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[#485B4E]"
                    aria-hidden="true"
                  />
                  <span>{vCity}</span>
                </span>
                <span className="text-[#8B998F]" aria-hidden="true">
                  ·
                </span>
                <span className={theme.categoryLabel}>
                  {t.marketplaceVendorCategories[vendor.category]}
                </span>
              </div>
            </div>
          </div>

          {matchBadgeText && (
            <p className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-xs font-extrabold text-[#14532D]">
              {matchBadgeText}
            </p>
          )}

          <p className="text-sm font-medium leading-relaxed text-[#25362B] break-words">
            {vOffer}
          </p>

          <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-3.5 py-2.5 space-y-0.5">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#14532D]">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-[#15803D]"
                aria-hidden="true"
              />
              <span>{t.marketplaceGreenPromiseLabel}</span>
            </p>
            <p className="text-sm font-semibold leading-snug text-[#14532D] break-words">
              {vPromise}
            </p>
          </div>

          {vTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {vTags.map((tag, idx) => (
                <span
                  key={`${vendor.id}-tag-${idx}`}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${theme.tagStyle}`}
                >
                  {getVendorFieldText(tag, lang)}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-0.5 text-xs">
            <p className="font-extrabold text-[#35483B]">
              {t.marketplaceCertificationsLabel}
            </p>
            <p className="text-xs font-medium leading-relaxed text-[#46594C] break-words">
              {vCerts || t.marketplaceNoCertificationsListed}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-[#F0ECE2]">
          <button
            type="button"
            onClick={onRequestQuote}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-3 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D] active:scale-[0.99]"
          >
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.marketplaceRequestQuoteButton}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

interface QuoteRequestModalProps {
  vendor: MarketplaceVendor | null;
  initialFactoryName: string;
  initialMessage: string;
  lang: Language;
  t: TranslationBundle;
  onClose: () => void;
  onSubmitted: (req: QuoteRequest) => void;
}

export function QuoteRequestModal({
  vendor,
  initialFactoryName,
  initialMessage,
  lang,
  t,
  onClose,
  onSubmitted,
}: QuoteRequestModalProps) {
  const [name, setName] = useState('');
  const [factory, setFactory] = useState(initialFactoryName);
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!vendor) return;
    setFactory(initialFactoryName);
    setMessage(initialMessage);
    setError(null);
  }, [vendor, initialFactoryName, initialMessage]);

  useEffect(() => {
    if (!vendor) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [vendor, onClose]);

  if (!vendor || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validated = validateQuoteFormInput({
      requesterName: name,
      factoryName: factory,
      contact,
      message,
    });
    if (!validated.ok) {
      setError(t.marketplaceQuoteValidationError);
      return;
    }

    onSubmitted({
      id: makeMarketplaceLocalId('quote'),
      vendorId: vendor.id,
      vendorName: getVendorFieldText(vendor.name, lang),
      vendorCategory: vendor.category,
      vendorCity: getVendorFieldText(vendor.city, lang),
      requesterName: validated.data.requesterName,
      factoryName: validated.data.factoryName,
      contact: validated.data.contact,
      message: validated.data.message,
      createdAt: new Date().toISOString(),
    });
    setName('');
    setContact('');
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-quote-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/50 p-3 sm:items-center sm:p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-2xl space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2
              id="shared-quote-modal-title"
              className="text-lg font-extrabold text-[#17261C] break-words"
            >
              {formatTemplate(t.marketplaceQuoteModalTitleTemplate, {
                name: getVendorFieldText(vendor.name, lang),
              })}
            </h2>
            <p className="text-xs font-semibold text-[#7A4B0C]">
              {t.marketplaceQuoteDemoNote}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.marketplaceQuoteCancelButton}
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-[#DFD8C8] bg-[#FAF7F0] text-[#485B4E] hover:border-[#166534]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1">
            <label
              htmlFor="shared-quote-name"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceQuoteNameLabel}
            </label>
            <input
              id="shared-quote-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-quote-factory"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceQuoteFactoryLabel}
            </label>
            <input
              id="shared-quote-factory"
              type="text"
              maxLength={100}
              value={factory}
              onChange={(e) => setFactory(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-quote-contact"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceQuoteContactLabel}
            </label>
            <input
              id="shared-quote-contact"
              type="text"
              maxLength={100}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-quote-message"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceQuoteMessageLabel}
            </label>
            <textarea
              id="shared-quote-message"
              rows={4}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 py-2.5 text-sm font-medium text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#14532D]"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.marketplaceQuoteSubmitButton}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#17261C] hover:border-[#166534]"
            >
              {t.marketplaceQuoteCancelButton}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

interface VendorJoinModalProps {
  isOpen: boolean;
  t: TranslationBundle;
  onClose: () => void;
  onSubmitted: (vendor: MarketplaceVendor) => void;
}

export function VendorJoinModal({
  isOpen,
  t,
  onClose,
  onSubmitted,
}: VendorJoinModalProps) {
  const [vendorName, setVendorName] = useState('');
  const [vendorCategory, setVendorCategory] =
    useState<VendorCategory>('solar_installer');
  const [vendorCity, setVendorCity] = useState('');
  const [vendorOffer, setVendorOffer] = useState('');
  const [vendorPromise, setVendorPromise] = useState('');
  const [vendorCerts, setVendorCerts] = useState('');
  const [vendorError, setVendorError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVendorError(null);
    const validated = validateVendorListingInput({
      businessName: vendorName,
      category: vendorCategory,
      city: vendorCity,
      offer: vendorOffer,
      greenPromise: vendorPromise,
      certifications: vendorCerts,
    });
    if (!validated.ok) {
      setVendorError(t.marketplaceVendorValidationError);
      return;
    }

    onSubmitted({
      id: makeMarketplaceLocalId('user-vendor'),
      name: { en: validated.data.businessName, hi: validated.data.businessName },
      city: { en: validated.data.city, hi: validated.data.city },
      category: validated.data.category,
      offer: { en: validated.data.offer, hi: validated.data.offer },
      greenPromise: {
        en: validated.data.greenPromise,
        hi: validated.data.greenPromise,
      },
      certifications: {
        en: validated.data.certifications,
        hi: validated.data.certifications,
      },
      tags: [
        { en: 'Local', hi: 'स्थानीय' },
        { en: 'Direct quote', hi: 'सीधा कोटेशन' },
      ],
      isUserSubmitted: true,
    });

    setVendorName('');
    setVendorCity('');
    setVendorOffer('');
    setVendorPromise('');
    setVendorCerts('');
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-vendor-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/50 p-3 sm:items-center sm:p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-2xl space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h2
              id="shared-vendor-modal-title"
              className="text-lg font-extrabold text-[#17261C]"
            >
              {t.marketplaceVendorModalTitle}
            </h2>
            <p className="text-xs font-semibold text-[#7A4B0C]">
              {t.marketplaceVendorModalNote}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.marketplaceQuoteCancelButton}
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-[#DFD8C8] bg-[#FAF7F0] text-[#485B4E] hover:border-[#166534]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div className="space-y-1">
            <label
              htmlFor="shared-vendor-name"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceVendorNameLabel}
            </label>
            <input
              id="shared-vendor-name"
              type="text"
              maxLength={80}
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="shared-vendor-category"
                className="block text-xs font-extrabold text-[#25362B]"
              >
                {t.marketplaceVendorCategoryLabel}
              </label>
              <select
                id="shared-vendor-category"
                value={vendorCategory}
                onChange={(e) =>
                  setVendorCategory(e.target.value as VendorCategory)
                }
                className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3 text-sm font-bold text-[#17261C] focus:border-[#166534] focus:bg-white"
              >
                {VENDOR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.marketplaceVendorCategories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="shared-vendor-city"
                className="block text-xs font-extrabold text-[#25362B]"
              >
                {t.marketplaceVendorCityLabel}
              </label>
              <input
                id="shared-vendor-city"
                type="text"
                maxLength={60}
                value={vendorCity}
                onChange={(e) => setVendorCity(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-vendor-offer"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceVendorOfferLabel}
            </label>
            <textarea
              id="shared-vendor-offer"
              rows={2}
              maxLength={240}
              value={vendorOffer}
              onChange={(e) => setVendorOffer(e.target.value)}
              className="w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 py-2.5 text-sm font-medium text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-vendor-promise"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceVendorPromiseLabel}
            </label>
            <input
              id="shared-vendor-promise"
              type="text"
              maxLength={180}
              value={vendorPromise}
              onChange={(e) => setVendorPromise(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="shared-vendor-certs"
              className="block text-xs font-extrabold text-[#25362B]"
            >
              {t.marketplaceVendorCertsLabel}
            </label>
            <input
              id="shared-vendor-certs"
              type="text"
              maxLength={140}
              placeholder={t.marketplaceVendorCertsPlaceholder}
              value={vendorCerts}
              onChange={(e) => setVendorCerts(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
            />
          </div>

          {vendorError && (
            <p
              role="alert"
              className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
            >
              {vendorError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#14532D]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.marketplaceVendorSubmitButton}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#17261C] hover:border-[#166534]"
            >
              {t.marketplaceQuoteCancelButton}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

interface TreeAndPointsSectionProps {
  lang: Language;
  t: TranslationBundle;
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  onAddTreePledge: (pledge: TreePledge) => void;
  onRemoveTreePledge?: (pledgeId: string) => void;
  customScenarioTitleMap?: ReadonlyMap<string, string>;
  idPrefix?: string;
}

export function TreeAndPointsSection({
  lang,
  t,
  treePledges,
  greenPoints,
  onAddTreePledge,
  onRemoveTreePledge,
  customScenarioTitleMap,
  idPrefix = 'tp',
}: TreeAndPointsSectionProps) {
  const [treeCountText, setTreeCountText] = useState('50');
  const [kgPerTreeText, setKgPerTreeText] = useState(
    String(DEFAULT_KG_CO2_PER_TREE_PER_YEAR),
  );
  const [treeError, setTreeError] = useState<string | null>(null);
  const [treeToast, setTreeToast] = useState<string | null>(null);

  const parsedTreeCount = Number(treeCountText.trim());
  const parsedKgPerTree = Number(kgPerTreeText.trim());
  const treeEstimate = calculateTreeAdoptionEstimate(
    Number.isFinite(parsedTreeCount) ? parsedTreeCount : Number.NaN,
    Number.isFinite(parsedKgPerTree) ? parsedKgPerTree : Number.NaN,
  );

  const handlePledgeTrees = (e: React.FormEvent) => {
    e.preventDefault();
    setTreeError(null);
    setTreeToast(null);
    if (!treeEstimate.ok) {
      setTreeError(t.marketplaceTreesValidationError);
      return;
    }
    const pledge: TreePledge = {
      id: makeMarketplaceLocalId('tree'),
      trees: treeEstimate.trees,
      kgPerTreePerYear: treeEstimate.kgPerTreePerYear,
      estimatedKgPerYear: treeEstimate.estimatedKgPerYear,
      createdAt: new Date().toISOString(),
    };
    onAddTreePledge(pledge);
    setTreeToast(
      formatTemplate(t.marketplaceTreesPledgedToastTemplate, {
        count: formatNumber(pledge.trees, lang, 0),
      }),
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Plant Trees Card (Teal accent) */}
      <div className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4 lg:col-span-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
            <Trees className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h3 className="text-lg sm:text-xl font-extrabold text-[#17261C]">
              {t.marketplaceTreesHeading}
            </h3>
            <p className="text-sm text-[#485B4E]">
              {t.marketplaceTreesSubtitle}
            </p>
          </div>
        </div>

        <form onSubmit={handlePledgeTrees} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-sm font-extrabold text-[#25362B]">
              {t.marketplaceTreesCountLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TREE_PRESETS.map((preset) => {
                const active = treeCountText.trim() === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTreeCountText(String(preset));
                      setTreeError(null);
                    }}
                    className={`min-h-[48px] rounded-xl border px-3 py-2 font-mono text-sm font-extrabold tabular-nums transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D4CFC1] bg-[#FAF7F0] text-[#17261C] hover:border-[#0F766E]'
                    }`}
                  >
                    {preset} {t.marketplaceTreesUnitLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-tree-custom`}
                className="block text-xs font-bold text-[#25362B]"
              >
                {t.marketplaceTreesCustomLabel}
              </label>
              <input
                id={`${idPrefix}-tree-custom`}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_TREES_PLEDGE}
                step={1}
                value={treeCountText}
                onChange={(e) => {
                  setTreeCountText(e.target.value);
                  setTreeError(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 font-mono text-base font-bold text-[#17261C] tabular-nums focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-tree-assumption`}
                className="block text-xs font-bold text-[#25362B]"
              >
                {t.marketplaceTreesAssumptionLabel}
              </label>
              <input
                id={`${idPrefix}-tree-assumption`}
                type="number"
                inputMode="decimal"
                min={1}
                max={100}
                step="any"
                value={kgPerTreeText}
                onChange={(e) => {
                  setKgPerTreeText(e.target.value);
                  setTreeError(null);
                }}
                className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 font-mono text-base font-bold text-[#17261C] tabular-nums focus:border-[#0F766E] focus:bg-white"
              />
            </div>
          </div>

          {treeEstimate.ok && (
            <div className="rounded-2xl border border-[#99F6E4] bg-[#F0FDFA] px-4 py-3">
              <p className="text-sm font-extrabold text-[#115E59] tabular-nums">
                {formatTemplate(t.marketplaceTreesEstimateTemplate, {
                  kg: formatNumber(treeEstimate.estimatedKgPerYear, lang, 0),
                })}
              </p>
            </div>
          )}

          {treeError && (
            <p
              role="alert"
              className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-bold text-[#991B1B]"
            >
              {treeError}
            </p>
          )}

          {treeToast && (
            <p
              role="status"
              className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-3.5 py-2.5 text-sm font-extrabold text-[#14532D]"
            >
              {treeToast}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-base font-extrabold text-white shadow-[0_4px_14px_rgba(15,118,110,0.2)] transition-colors hover:bg-[#115E59]"
          >
            <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.marketplaceTreesPledgeButton}</span>
          </button>
        </form>

        {treePledges.length > 0 && (
          <div className="space-y-2 border-t border-[#EFECE3] pt-3.5">
            <p className="text-sm font-extrabold text-[#17261C]">
              {t.mission.moreTreesPledgedListHeading} ({treePledges.length})
            </p>
            <ul className="divide-y divide-[#F0ECE2]">
              {treePledges.map((pledge) => (
                <li
                  key={pledge.id}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="font-bold text-[#17261C] tabular-nums">
                    {formatNumber(pledge.trees, lang, 0)}{' '}
                    {t.marketplaceTreesUnitLabel} ·{' '}
                    <span className="text-[#0F766E]">
                      ~{formatNumber(pledge.estimatedKgPerYear, lang, 0)} kg
                      CO₂/yr*
                    </span>
                  </span>
                  {onRemoveTreePledge && (
                    <button
                      type="button"
                      onClick={() => onRemoveTreePledge(pledge.id)}
                      aria-label={t.mission.step3RemoveActionLabel}
                      className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E5DEC9] text-[#526558] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Green Points Ledger Card (Amber accent) */}
      <div className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4 lg:col-span-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
              <Award className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#17261C]">
                {t.marketplacePointsHeading}
              </h3>
              <p className="text-xs font-semibold text-[#526558]">
                {formatTemplate(t.marketplacePointsNextGoalTemplate, {
                  count: formatNumber(greenPoints.totalPoints, lang, 0),
                  max: formatNumber(greenPoints.nextMilestone, lang, 0),
                })}
              </p>
            </div>
          </div>

          <p className="font-mono text-2xl sm:text-3xl font-extrabold text-[#14532D] tabular-nums">
            {formatNumber(greenPoints.totalPoints, lang, 0)}{' '}
            <span className="font-sans text-sm font-bold text-[#485B4E]">
              {t.marketplacePointsBalanceUnit}
            </span>
          </p>
        </div>

        {/* Clear note that Green Points are programme points, NOT carbon credits and NOT money */}
        <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-sm font-bold text-[#78350F]">
          {t.marketplacePointsDisclaimer}
        </p>

        <div
          role="progressbar"
          aria-valuenow={greenPoints.totalPoints}
          aria-valuemin={0}
          aria-valuemax={greenPoints.nextMilestone}
          aria-label={t.marketplacePointsHeading}
          className="h-3 w-full overflow-hidden rounded-full bg-[#EFECE3]"
        >
          <div
            className="h-full rounded-full bg-[#166534] transition-all duration-300"
            style={{ width: `${greenPoints.progressPercent}%` }}
          />
        </div>

        {/* Evidence level summary */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3 py-2">
            <p className="text-[11px] font-bold text-[#485B4E]">
              {t.mission.gpEvidenceSelfReported}
            </p>
            <p className="font-mono text-base font-extrabold text-[#17261C] tabular-nums">
              {formatNumber(greenPoints.byEvidence.selfReportedPoints, lang, 0)}{' '}
              <span className="font-sans text-xs font-semibold text-[#526558]">
                {t.marketplacePointsBalanceUnit}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-2">
            <p className="text-[11px] font-bold text-[#14532D]">
              {t.mission.gpEvidenceDocumentAdded}
            </p>
            <p className="font-mono text-base font-extrabold text-[#14532D] tabular-nums">
              {formatNumber(greenPoints.byEvidence.documentAddedPoints, lang, 0)}{' '}
              <span className="font-sans text-xs font-semibold text-[#166534]">
                {t.marketplacePointsBalanceUnit}
              </span>
            </p>
          </div>
          <div
            className="rounded-xl border border-dashed border-[#D6D3CB] bg-[#F5F4F0] px-3 py-2 opacity-75"
            aria-disabled="true"
          >
            <p className="flex items-center gap-1 text-[11px] font-bold text-[#6B7280]">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{t.mission.gpEvidenceThirdParty}</span>
            </p>
            <p className="text-xs font-bold text-[#6B7280] mt-0.5">
              {t.mission.gpNotAvailableYet}
            </p>
          </div>
        </div>

        {/* Dated Ledger */}
        <div className="space-y-2.5">
          <h4 className="text-sm font-extrabold text-[#17261C]">
            {t.mission.gpLedgerHeading}
          </h4>

          {greenPoints.ledger.length === 0 ? (
            <p className="text-sm font-medium leading-relaxed text-[#485B4E]">
              {t.marketplacePointsEmpty}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#EAE4D5]">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#FAF7F0] text-[#374B3E]">
                    <th className="border-b border-[#EAE4D5] px-3 py-2 font-extrabold whitespace-nowrap">
                      {t.mission.gpLedgerColDate}
                    </th>
                    <th className="border-b border-[#EAE4D5] px-3 py-2 font-extrabold">
                      {t.mission.gpLedgerColAction}
                    </th>
                    <th className="border-b border-[#EAE4D5] px-3 py-2 font-extrabold whitespace-nowrap">
                      {t.mission.gpLedgerColEvidence}
                    </th>
                    <th className="border-b border-[#EAE4D5] px-3 py-2 text-right font-extrabold whitespace-nowrap">
                      {t.mission.gpLedgerColPoints}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE2]">
                  {greenPoints.ledger.map((entry) => {
                    const actionText = describeGreenPointsLedgerAction(
                      entry,
                      lang,
                      t,
                      customScenarioTitleMap,
                    );
                    const isDoc = entry.evidence === 'document_added';
                    return (
                      <tr key={entry.id} className="bg-white">
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-[#526558] whitespace-nowrap align-top">
                          {formatGreenPointsDate(entry.date, lang)}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#17261C] align-top">
                          <p>{actionText}</p>
                          {entry.capped && (
                            <p className="mt-0.5 text-[11px] font-bold text-[#B45309]">
                              {t.mission.gpCappedBadge}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                              isDoc
                                ? 'border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                                : 'border border-[#E5DEC9] bg-[#FAF7F0] text-[#475569]'
                            }`}
                          >
                            {isDoc && (
                              <FileCheck2
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {isDoc
                                ? t.mission.gpEvidenceDocumentAdded
                                : t.mission.gpEvidenceSelfReported}
                            </span>
                          </span>
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-extrabold tabular-nums whitespace-nowrap align-top ${
                            entry.capped ? 'text-[#9CA3AF]' : 'text-[#14532D]'
                          }`}
                        >
                          {entry.capped
                            ? `0 ${t.marketplacePointsBalanceUnit}`
                            : `+${formatNumber(entry.points, lang, 0)} ${t.marketplacePointsBalanceUnit}`}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Greyed-out Third-party verified row */}
                  <tr className="bg-[#F8F8F6] text-[#6B7280]">
                    <td className="px-3 py-2 font-mono text-xs">—</td>
                    <td className="px-3 py-2 font-semibold">
                      {t.mission.gpEvidenceThirdParty}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#64748B]">
                        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{t.mission.gpNotAvailableYet}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-bold text-[#94A3B8]">
                      —
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <ul className="grid grid-cols-1 gap-1 pt-2 border-t border-[#F0ECE2] text-xs font-semibold text-[#485B4E] sm:grid-cols-2">
            <li>· {t.mission.gpRulePlanCap}</li>
            <li>· {t.mission.gpRuleBillCap}</li>
            <li>· {t.mission.gpRuleTreeCap}</li>
            <li>· {t.mission.gpRuleQuoteCap}</li>
          </ul>
        </div>
      </div>

      {/* Card: "What your points can be used for" */}
      <div className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4 lg:col-span-12">
        <h3 className="text-lg sm:text-xl font-extrabold text-[#17261C]">
          {t.mission.gpUsesHeading}
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Today */}
          <div className="rounded-2xl border border-[#CFE4C9] bg-[#F5FBF3] p-4 sm:p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <p className="text-sm font-extrabold uppercase tracking-wide text-[#14532D]">
                {t.mission.gpUsesTodayTitle}
              </p>
              <p className="text-base font-medium leading-relaxed text-[#25362B]">
                {t.mission.gpUsesTodayBody}
              </p>
              <p className="text-xs font-bold text-[#375240]">
                {t.mission.gpUsesPdfIncludedNote}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => {
                  const csv = buildGreenPointsLedgerCsv({
                    greenPoints,
                    formatDate: (iso) => formatGreenPointsDate(iso, lang),
                    describeAction: (entry) =>
                      describeGreenPointsLedgerAction(
                        entry,
                        lang,
                        t,
                        customScenarioTitleMap,
                      ),
                    labels: {
                      dateHeader: t.mission.gpLedgerColDate,
                      actionHeader: t.mission.gpLedgerColAction,
                      pointsHeader: t.mission.gpLedgerColPoints,
                      evidenceHeader: t.mission.gpLedgerColEvidence,
                      notesHeader: t.csvNotesHeader,
                      evidenceSelfReported: t.mission.gpEvidenceSelfReported,
                      evidenceDocumentAdded: t.mission.gpEvidenceDocumentAdded,
                      evidenceThirdParty: t.mission.gpEvidenceThirdParty,
                      notAvailableYet: t.mission.gpNotAvailableYet,
                      cappedNote: t.mission.gpCappedBadge,
                      totalRowLabel: t.mission.gpTotalRowLabel,
                      disclaimer: t.marketplacePointsDisclaimer,
                    },
                  });
                  const blob = new Blob([csv], {
                    type: 'text/csv;charset=utf-8',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'GreenAwaaz_Green_Points_Ledger.csv';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#14532D] px-5 text-sm sm:text-base font-extrabold text-white transition-colors hover:bg-[#166534]"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.mission.gpUsesDownloadCsvButton}</span>
              </button>
            </div>
          </div>

          {/* Planned with partners (not available yet) */}
          <div className="rounded-2xl border border-dashed border-[#D6C79C] bg-[#FCFBF7] p-4 sm:p-5 space-y-2.5">
            <p className="text-sm font-extrabold uppercase tracking-wide text-[#78350F]">
              {t.mission.gpUsesPlannedTitle}
            </p>
            <p className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1.5 text-xs font-extrabold text-[#92400E]">
              {t.mission.gpUsesPlannedDisclaimer}
            </p>
            <ul className="space-y-1.5 text-sm font-medium text-[#485B4E] pt-1">
              <li>• {t.mission.gpUsesPlannedItemLoans}</li>
              <li>• {t.mission.gpUsesPlannedItemDiscounts}</li>
              <li>• {t.mission.gpUsesPlannedItemPriority}</li>
            </ul>
          </div>
        </div>

        <p className="text-xs font-semibold text-[#526558]">
          {t.marketplacePointsDisclaimer}
        </p>
      </div>
    </div>
  );
}

export function formatGreenPointsDate(iso: string, lang: Language): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso.slice(0, 10);
  }
  return parsed.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function describeGreenPointsLedgerAction(
  entry: GreenPointsLedgerEntry,
  lang: Language,
  t: TranslationBundle,
  customScenarioTitleMap?: ReadonlyMap<string, string>,
): string {
  if (entry.kind === 'plan_item' && entry.scenario) {
    return formatTemplate(t.mission.gpActionPlanTemplate, {
      title: describeEvaluatedScenarioTitle(
        entry.scenario,
        lang,
        t,
        customScenarioTitleMap,
      ),
      kg: formatNumber(entry.kgAvoided ?? 0, lang, 0),
    });
  }
  if (entry.kind === 'bill_upload') {
    return t.mission.gpActionBillConfirmed;
  }
  if (entry.kind === 'tree_pledge') {
    return formatTemplate(t.mission.gpActionTreeTemplate, {
      count: formatNumber(entry.quantity ?? 0, lang, 0),
    });
  }
  return formatTemplate(t.mission.gpActionQuoteTemplate, {
    name: entry.label || '—',
  });
}
