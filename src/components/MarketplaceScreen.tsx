import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Inbox,
  Leaf,
  MapPin,
  MessageSquare,
  Plus,
  Recycle,
  Search,
  Send,
  Sparkles,
  Store,
  Sun,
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
  calculateTreeAdoptionEstimate,
  DEFAULT_KG_CO2_PER_TREE_PER_YEAR,
  matchVendorsToPlan,
  MAX_TREES_PLEDGE,
  validateQuoteFormInput,
  validateVendorListingInput,
} from '../marketplace/engine.ts';
import {
  getVendorFieldText,
  VENDOR_CATEGORIES,
  type GreenPointsSummary,
  type MarketplaceVendor,
  type QuoteRequest,
  type TreePledge,
  type VendorCategory,
} from '../marketplace/types.ts';
import type { CombinedPlanResult, EvaluatedScenario } from '../planner/types.ts';
import { PageFootnote } from './PageFootnote.tsx';

interface MarketplaceScreenProps {
  lang: Language;
  t: TranslationBundle;
  vendors: readonly MarketplaceVendor[];
  planResult: CombinedPlanResult | null;
  factoryName: string;
  quoteRequests: readonly QuoteRequest[];
  treePledges: readonly TreePledge[];
  greenPoints: GreenPointsSummary;
  onAddQuoteRequest: (req: QuoteRequest) => void;
  onAddCustomVendor: (vendor: MarketplaceVendor) => void;
  onAddTreePledge: (pledge: TreePledge) => void;
}

interface CategoryTheme {
  icon: LucideIcon;
  topStrip: string;
  iconCircle: string;
  categoryLabel: string;
  cardBorderHover: string;
  chipIdle: string;
  chipActive: string;
  tagStyle: string;
}

const CATEGORY_THEMES: Record<VendorCategory, CategoryTheme> = {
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

let mpIdCounter = 1;
function makeLocalId(prefix: string): string {
  mpIdCounter += 1;
  return `${prefix}-${Date.now()}-${mpIdCounter}`;
}

export function MarketplaceScreen({
  lang,
  t,
  vendors,
  planResult,
  factoryName,
  quoteRequests,
  treePledges,
  greenPoints,
  onAddQuoteRequest,
  onAddCustomVendor,
  onAddTreePledge,
}: MarketplaceScreenProps) {
  // Filters & search
  const [selectedCategory, setSelectedCategory] = useState<'all' | VendorCategory>('all');
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Tree adoption card state
  const [treeCountText, setTreeCountText] = useState('50');
  const [kgPerTreeText, setKgPerTreeText] = useState(
    String(DEFAULT_KG_CO2_PER_TREE_PER_YEAR),
  );
  const [treeError, setTreeError] = useState<string | null>(null);
  const [treeToast, setTreeToast] = useState<string | null>(null);

  // Request quote modal state
  const [quoteVendor, setQuoteVendor] = useState<MarketplaceVendor | null>(null);
  const [quoteName, setQuoteName] = useState('');
  const [quoteFactory, setQuoteFactory] = useState('');
  const [quoteContact, setQuoteContact] = useState('');
  const [quoteMessage, setQuoteMessage] = useState('');
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteToast, setQuoteToast] = useState<string | null>(null);

  // Vendor listing modal state
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [vendorCategory, setVendorCategory] =
    useState<VendorCategory>('solar_installer');
  const [vendorCity, setVendorCity] = useState('');
  const [vendorOffer, setVendorOffer] = useState('');
  const [vendorPromise, setVendorPromise] = useState('');
  const [vendorCerts, setVendorCerts] = useState('');
  const [vendorError, setVendorError] = useState<string | null>(null);
  const [vendorToast, setVendorToast] = useState<string | null>(null);

  const hasOpenModal = quoteVendor !== null || isVendorModalOpen;

  useEffect(() => {
    if (!hasOpenModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setQuoteVendor(null);
        setIsVendorModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hasOpenModal]);

  const planScenarios = planResult?.scenarios ?? [];

  const describeScenarioTitle = (sc: EvaluatedScenario): string => {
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
  };

  // Match vendors to current My plan items
  const matchedVendors = useMemo(
    () => matchVendorsToPlan(vendors, planScenarios, treePledges),
    [vendors, planScenarios, treePledges],
  );

  // Count vendors per category for the colour-coded filter chips
  const categoryCounts = useMemo(() => {
    const counts: Record<VendorCategory, number> = {
      solar_installer: 0,
      efficient_boilers: 0,
      fuel_supplier: 0,
      energy_auditor: 0,
      waste_heat_recovery: 0,
      tree_partner: 0,
    };
    for (const v of vendors) {
      counts[v.category] += 1;
    }
    return counts;
  }, [vendors]);

  // Unique city options
  const cityOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of vendors) {
      const key = v.city.en.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, getVendorFieldText(v.city, lang));
      }
    }
    return Array.from(seen.entries()).map(([key, label]) => ({ key, label }));
  }, [vendors, lang]);

  // Filtered vendors
  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendors.filter((v) => {
      if (selectedCategory !== 'all' && v.category !== selectedCategory) {
        return false;
      }
      if (
        selectedCity !== 'all' &&
        v.city.en.trim().toLowerCase() !== selectedCity
      ) {
        return false;
      }
      if (!q) return true;
      const tagsText = (v.tags ?? [])
        .map((tag) => `${tag.en} ${tag.hi}`)
        .join(' ');
      const haystack = [
        v.name.en,
        v.name.hi,
        v.city.en,
        v.city.hi,
        v.offer.en,
        v.offer.hi,
        v.greenPromise.en,
        v.greenPromise.hi,
        tagsText,
        t.marketplaceVendorCategories[v.category],
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [vendors, selectedCategory, selectedCity, searchQuery, t]);

  // Live tree adoption calculation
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
      id: makeLocalId('tree'),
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

  const openQuoteModal = (
    vendor: MarketplaceVendor,
    preferredScenario?: EvaluatedScenario,
  ) => {
    setQuoteError(null);
    setQuoteToast(null);
    setIsVendorModalOpen(false);
    setQuoteVendor(vendor);
    setQuoteFactory(factoryName);

    const matchEntry = matchedVendors.find((m) => m.vendor.id === vendor.id);
    const linkedScenario =
      preferredScenario ??
      (matchEntry && matchEntry.matchedScenarioIds.length > 0
        ? planScenarios.find((s) => s.id === matchEntry.matchedScenarioIds[0])
        : planScenarios[0]);

    if (linkedScenario) {
      const title = describeScenarioTitle(linkedScenario);
      const kg = formatNumber(
        Math.max(0, linkedScenario.emissionsAvoidedKg),
        lang,
        0,
      );
      setQuoteMessage(
        formatTemplate(t.marketplaceQuotePrefillWithPlanTemplate, {
          title,
          kg,
        }),
      );
    } else {
      setQuoteMessage(
        formatTemplate(t.marketplaceQuotePrefillGenericTemplate, {
          label: t.marketplaceVendorCategories[vendor.category],
        }),
      );
    }
  };

  const handleQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteVendor) return;
    setQuoteError(null);

    const validated = validateQuoteFormInput({
      requesterName: quoteName,
      factoryName: quoteFactory,
      contact: quoteContact,
      message: quoteMessage,
    });
    if (!validated.ok) {
      setQuoteError(t.marketplaceQuoteValidationError);
      return;
    }

    const req: QuoteRequest = {
      id: makeLocalId('quote'),
      vendorId: quoteVendor.id,
      vendorName: getVendorFieldText(quoteVendor.name, lang),
      vendorCategory: quoteVendor.category,
      vendorCity: getVendorFieldText(quoteVendor.city, lang),
      requesterName: validated.data.requesterName,
      factoryName: validated.data.factoryName,
      contact: validated.data.contact,
      message: validated.data.message,
      createdAt: new Date().toISOString(),
    };
    onAddQuoteRequest(req);
    setQuoteVendor(null);
    setQuoteName('');
    setQuoteContact('');
    setQuoteMessage('');
    setQuoteToast(t.marketplaceQuoteSavedToast);
  };

  const handleVendorSubmit = (e: React.FormEvent) => {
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

    const created: MarketplaceVendor = {
      id: makeLocalId('user-vendor'),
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
    };
    onAddCustomVendor(created);
    setIsVendorModalOpen(false);
    setVendorName('');
    setVendorCity('');
    setVendorOffer('');
    setVendorPromise('');
    setVendorCerts('');
    setVendorToast(t.marketplaceVendorSavedToast);
  };

  const renderVendorCard = (
    vendor: MarketplaceVendor,
    matchBadgeText?: string,
    linkedScenario?: EvaluatedScenario,
  ) => {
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
        key={`${matchBadgeText ? 'rec-' : ''}${vendor.id}`}
        className={`group flex flex-col justify-between overflow-hidden rounded-[20px] border border-[#E6DFCE] bg-white shadow-[0_6px_20px_rgba(23,38,28,0.06)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(23,38,28,0.10)] min-w-0 ${theme.cardBorderHover}`}
      >
        {/* Colour accent bar matching category */}
        <div className={`h-1.5 w-full ${theme.topStrip}`} aria-hidden="true" />

        <div className="flex flex-1 flex-col justify-between p-5 space-y-4 min-w-0">
          <div className="space-y-3.5 min-w-0">
            {/* Large category icon in coloured circle + vendor name & city */}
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

            {/* Plain one-line offer */}
            <p className="text-sm font-medium leading-relaxed text-[#25362B] break-words">
              {vOffer}
            </p>

            {/* Green "Our promise" strip */}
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

            {/* 2 to 3 small benefit tags */}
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

            {/* Certifications */}
            <div className="space-y-0.5 text-xs">
              <p className="font-extrabold text-[#35483B]">
                {t.marketplaceCertificationsLabel}
              </p>
              <p className="text-xs font-medium leading-relaxed text-[#46594C] break-words">
                {vCerts || t.marketplaceNoCertificationsListed}
              </p>
            </div>
          </div>

          {/* Big "Get a quote" button */}
          <div className="pt-2 border-t border-[#F0ECE2]">
            <button
              type="button"
              onClick={() => openQuoteModal(vendor, linkedScenario)}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-3 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(22,101,52,0.18)] transition-colors hover:bg-[#14532D] active:scale-[0.99]"
            >
              <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.marketplaceRequestQuoteButton}</span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="pt-6 space-y-6">
      {/* Header + "Are you a vendor?" button */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#14532D]">
              <Store className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="text-[clamp(1.6rem,3.4vw,2.35rem)] font-extrabold leading-[1.15] tracking-tight text-[#17261C] [text-wrap:balance]">
              {t.marketplaceHeading}
            </h1>
          </div>
          <p className="text-sm sm:text-base leading-relaxed text-[#46594C]">
            {t.marketplaceSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setVendorError(null);
            setQuoteVendor(null);
            setIsVendorModalOpen(true);
          }}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#166534] bg-[#F2F9F3] px-4 py-2.5 text-sm font-extrabold text-[#14532D] transition-colors hover:bg-[#166534] hover:text-white whitespace-nowrap shrink-0"
        >
          <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.marketplaceAreYouVendorButton}</span>
        </button>
      </section>

      {/* Save Toasts */}
      {(quoteToast || vendorToast) && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF3] px-4 py-3 text-sm font-extrabold text-[#14532D]"
        >
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{quoteToast || vendorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setQuoteToast(null);
              setVendorToast(null);
            }}
            aria-label={t.marketplaceQuoteCancelButton}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#14532D] hover:bg-white/70"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Matched to your plan */}
      {matchedVendors.length > 0 && (
        <section
          aria-labelledby="mp-recommended-heading"
          className="rounded-[20px] border border-[#CFE4C9] bg-[#F5FBF3] p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#14532D]">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <h2
                id="mp-recommended-heading"
                className="text-lg sm:text-xl font-extrabold text-[#14532D]"
              >
                {t.marketplaceRecommendedHeading}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-[#354E3D]">
                {t.marketplaceRecommendedSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {matchedVendors.map((match) => {
              const firstScenario =
                match.matchedScenarioIds.length > 0
                  ? planScenarios.find(
                      (s) => s.id === match.matchedScenarioIds[0],
                    )
                  : undefined;
              const badgeText = firstScenario
                ? formatTemplate(t.marketplaceMatchesPlanTemplate, {
                    title: describeScenarioTitle(firstScenario),
                  })
                : t.marketplaceMatchesTreesLabel;
              return renderVendorCard(match.vendor, badgeText, firstScenario);
            })}
          </div>
        </section>
      )}

      {/* Colour-coded Category Filter Chips + Search & City Filter + Vendor Grid */}
      <section aria-label={t.marketplaceHeading} className="space-y-4">
        <div className="rounded-[20px] border border-[#EAE4D5] bg-white p-4 sm:p-5 shadow-[0_4px_16px_rgba(23,38,28,0.05)] space-y-4">
          {/* Category Filter Chips with Counts */}
          <div
            role="group"
            aria-label={t.marketplaceFilterCategoryLabel}
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-extrabold transition-colors ${
                selectedCategory === 'all'
                  ? 'border-[#166534] bg-[#166534] text-white shadow-xs'
                  : 'border-[#D4CFC1] bg-[#FAF7F0] text-[#17261C] hover:border-[#166534] hover:bg-[#F2F9F3]'
              }`}
            >
              <span>
                {formatTemplate(t.marketplaceCategoryCountTemplate, {
                  label: t.marketplaceFilterAllLabel,
                  count: formatNumber(vendors.length, lang, 0),
                })}
              </span>
            </button>

            {VENDOR_CATEGORIES.map((cat) => {
              const theme = CATEGORY_THEMES[cat];
              const ChipIcon = theme.icon;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-extrabold transition-colors ${
                    active ? theme.chipActive : theme.chipIdle
                  }`}
                >
                  <ChipIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {formatTemplate(t.marketplaceCategoryCountTemplate, {
                      label: t.marketplaceVendorCategories[cat],
                      count: formatNumber(categoryCounts[cat], lang, 0),
                    })}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search box + City filter */}
          <div className="grid grid-cols-1 gap-3 border-t border-[#F0ECE2] pt-4 sm:grid-cols-12">
            <div className="space-y-1 sm:col-span-8">
              <label
                htmlFor="mp-search"
                className="block text-xs font-extrabold text-[#25362B]"
              >
                {t.marketplaceSearchLabel}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6D60]"
                  aria-hidden="true"
                />
                <input
                  id="mp-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.marketplaceSearchPlaceholder}
                  className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] pl-10 pr-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1 sm:col-span-4">
              <label
                htmlFor="mp-city-filter"
                className="block text-xs font-extrabold text-[#25362B]"
              >
                {t.marketplaceFilterCityLabel}
              </label>
              <select
                id="mp-city-filter"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3 text-sm font-bold text-[#17261C] focus:border-[#166534] focus:bg-white"
              >
                <option value="all">{t.marketplaceFilterAllCities}</option>
                {cityOptions.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filteredVendors.length === 0 ? (
          <p className="rounded-2xl border border-[#EAE4D5] bg-white p-6 text-center text-sm font-semibold text-[#46594C]">
            {t.marketplaceNoVendorsMatch}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredVendors.map((vendor) => renderVendorCard(vendor))}
          </div>
        )}
      </section>

      {/* Plant Trees + Green Points side-by-side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Plant Trees Card (Teal accent) */}
        <section
          aria-labelledby="mp-trees-heading"
          className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4 lg:col-span-6"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
              <Trees className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <h2
                id="mp-trees-heading"
                className="text-lg sm:text-xl font-extrabold text-[#17261C]"
              >
                {t.marketplaceTreesHeading}
              </h2>
              <p className="text-xs sm:text-sm text-[#485B4E]">
                {t.marketplaceTreesSubtitle}
              </p>
            </div>
          </div>

          <form onSubmit={handlePledgeTrees} noValidate className="space-y-4">
            {/* Preset Buttons: 10, 50, 100 */}
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold text-[#25362B]">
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

            {/* Custom Count + Editable Assumption */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="mp-tree-custom"
                  className="block text-xs font-bold text-[#25362B]"
                >
                  {t.marketplaceTreesCustomLabel}
                </label>
                <input
                  id="mp-tree-custom"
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
                  htmlFor="mp-tree-assumption"
                  className="block text-xs font-bold text-[#25362B]"
                >
                  {t.marketplaceTreesAssumptionLabel}
                </label>
                <input
                  id="mp-tree-assumption"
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

            {/* Indicative Estimate Box */}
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
                className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
              >
                {treeError}
              </p>
            )}

            {treeToast && (
              <p
                role="status"
                className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] px-3.5 py-2.5 text-xs font-extrabold text-[#14532D]"
              >
                {treeToast}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(15,118,110,0.2)] transition-colors hover:bg-[#115E59]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.marketplaceTreesPledgeButton}</span>
            </button>
          </form>
        </section>

        {/* Green Points Card (Amber accent) */}
        <section
          aria-labelledby="mp-points-heading"
          className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4 lg:col-span-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
                <Award className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="mp-points-heading"
                  className="text-lg sm:text-xl font-extrabold text-[#17261C]"
                >
                  {t.marketplacePointsHeading}
                </h2>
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

          {/* Progress bar */}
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

          {/* How points were earned */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold text-[#25362B]">
              {t.marketplacePointsHowEarnedHeading}
            </h3>

            {greenPoints.entries.length === 0 ? (
              <p className="text-xs font-medium leading-relaxed text-[#485B4E]">
                {t.marketplacePointsEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-[#F0ECE2]">
                {greenPoints.entries.map((entry) => {
                  let text = '';
                  if (entry.kind === 'plan_item' && entry.scenario) {
                    text = formatTemplate(t.marketplacePointsEarnedPlanTemplate, {
                      title: describeScenarioTitle(entry.scenario),
                      kg: formatNumber(entry.kgAvoided ?? 0, lang, 0),
                    });
                  } else if (entry.kind === 'bill_upload') {
                    text = formatTemplate(t.marketplacePointsEarnedBillsTemplate, {
                      count: formatNumber(entry.quantity ?? 0, lang, 0),
                    });
                  } else if (entry.kind === 'tree_pledge') {
                    text = formatTemplate(t.marketplacePointsEarnedTreesTemplate, {
                      count: formatNumber(entry.quantity ?? 0, lang, 0),
                    });
                  } else {
                    text = formatTemplate(t.marketplacePointsEarnedQuotesTemplate, {
                      count: formatNumber(entry.quantity ?? 0, lang, 0),
                    });
                  }
                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#25362B] break-words">
                        {text}
                      </span>
                      <span className="font-mono font-extrabold text-[#14532D] tabular-nums shrink-0">
                        +{formatNumber(entry.points, lang, 0)}{' '}
                        {t.marketplacePointsBalanceUnit}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Compact scoring rules reference */}
            <ul className="grid grid-cols-1 gap-1 pt-2 border-t border-[#F0ECE2] text-xs font-semibold text-[#485B4E] sm:grid-cols-2">
              <li>· {t.marketplacePointsRulePlan}</li>
              <li>· {t.marketplacePointsRuleBill}</li>
              <li>· {t.marketplacePointsRuleTrees}</li>
              <li>· {t.marketplacePointsRuleQuote}</li>
            </ul>
          </div>
        </section>
      </div>

      {/* My Requests List */}
      <section
        aria-labelledby="mp-requests-heading"
        className="rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-[0_6px_22px_rgba(23,38,28,0.06)] space-y-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF7F0] text-[#14532D]">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="mp-requests-heading"
            className="text-lg sm:text-xl font-extrabold text-[#17261C]"
          >
            {t.marketplaceMyRequestsHeading} ({quoteRequests.length})
          </h2>
        </div>

        {quoteRequests.length === 0 ? (
          <p className="rounded-2xl bg-[#FAF7F0] p-4 text-sm font-medium text-[#46594C]">
            {t.marketplaceMyRequestsEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-[#F0ECE2]">
            {quoteRequests.map((req) => (
              <li key={req.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#17261C] break-words">
                    {req.vendorName}{' '}
                    <span className="text-xs font-semibold text-[#485B4E]">
                      · {req.vendorCity} ·{' '}
                      {t.marketplaceVendorCategories[req.vendorCategory]}
                    </span>
                  </p>
                  <span className="rounded-md bg-[#ECFDF3] px-2 py-0.5 text-xs font-bold text-[#14532D]">
                    {t.marketplaceQuoteSavedToast}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#46594C] break-words">
                  {req.requesterName} · {req.factoryName} · {req.contact}
                </p>
                <p className="rounded-xl bg-[#FAF7F0] px-3 py-2 text-xs leading-relaxed text-[#25362B] break-words">
                  {req.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Always-visible readable footnote (>=14px, normal contrast) */}
      <PageFootnote showIllustration t={t} className="mt-6 pb-2" />

      {/* Request Quote Modal (portaled to body only while open) */}
      {quoteVendor &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quote-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setQuoteVendor(null);
              }
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/50 p-3 sm:items-center sm:p-4"
          >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-2xl space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h2
                  id="quote-modal-title"
                  className="text-lg font-extrabold text-[#17261C] break-words"
                >
                  {formatTemplate(t.marketplaceQuoteModalTitleTemplate, {
                    name: getVendorFieldText(quoteVendor.name, lang),
                  })}
                </h2>
                <p className="text-xs font-semibold text-[#7A4B0C]">
                  {t.marketplaceQuoteDemoNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteVendor(null)}
                aria-label={t.marketplaceQuoteCancelButton}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFD8C8] bg-[#FAF7F0] text-[#485B4E] hover:border-[#166534]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleQuoteSubmit} noValidate className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="quote-name"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceQuoteNameLabel}
                </label>
                <input
                  id="quote-name"
                  type="text"
                  maxLength={80}
                  value={quoteName}
                  onChange={(e) => setQuoteName(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="quote-factory"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceQuoteFactoryLabel}
                </label>
                <input
                  id="quote-factory"
                  type="text"
                  maxLength={100}
                  value={quoteFactory}
                  onChange={(e) => setQuoteFactory(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="quote-contact"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceQuoteContactLabel}
                </label>
                <input
                  id="quote-contact"
                  type="text"
                  maxLength={100}
                  value={quoteContact}
                  onChange={(e) => setQuoteContact(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="quote-message"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceQuoteMessageLabel}
                </label>
                <textarea
                  id="quote-message"
                  rows={4}
                  maxLength={500}
                  value={quoteMessage}
                  onChange={(e) => setQuoteMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 py-2.5 text-sm font-medium text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              {quoteError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#F5C2C0] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
                >
                  {quoteError}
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
                  onClick={() => setQuoteVendor(null)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#17261C] hover:border-[#166534]"
                >
                  {t.marketplaceQuoteCancelButton}
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}

      {/* Vendor Listing Modal ("Are you a vendor?", portaled to body only while open) */}
      {isVendorModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vendor-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsVendorModalOpen(false);
              }
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#17261C]/50 p-3 sm:items-center sm:p-4"
          >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#EAE4D5] bg-white p-5 sm:p-6 shadow-2xl space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h2
                  id="vendor-modal-title"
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
                onClick={() => setIsVendorModalOpen(false)}
                aria-label={t.marketplaceQuoteCancelButton}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFD8C8] bg-[#FAF7F0] text-[#485B4E] hover:border-[#166534]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleVendorSubmit} noValidate className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="vendor-name"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceVendorNameLabel}
                </label>
                <input
                  id="vendor-name"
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
                    htmlFor="vendor-category"
                    className="block text-xs font-extrabold text-[#25362B]"
                  >
                    {t.marketplaceVendorCategoryLabel}
                  </label>
                  <select
                    id="vendor-category"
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
                    htmlFor="vendor-city"
                    className="block text-xs font-extrabold text-[#25362B]"
                  >
                    {t.marketplaceVendorCityLabel}
                  </label>
                  <input
                    id="vendor-city"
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
                  htmlFor="vendor-offer"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceVendorOfferLabel}
                </label>
                <textarea
                  id="vendor-offer"
                  rows={2}
                  maxLength={240}
                  value={vendorOffer}
                  onChange={(e) => setVendorOffer(e.target.value)}
                  className="w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 py-2.5 text-sm font-medium text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="vendor-promise"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceVendorPromiseLabel}
                </label>
                <input
                  id="vendor-promise"
                  type="text"
                  maxLength={180}
                  value={vendorPromise}
                  onChange={(e) => setVendorPromise(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#D4CFC1] bg-[#FCFBF8] px-3.5 text-sm font-semibold text-[#17261C] focus:border-[#166534] focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="vendor-certs"
                  className="block text-xs font-extrabold text-[#25362B]"
                >
                  {t.marketplaceVendorCertsLabel}
                </label>
                <input
                  id="vendor-certs"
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
                  onClick={() => setIsVendorModalOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#C9C2B2] bg-[#FAF7F0] px-4 py-2.5 text-sm font-bold text-[#17261C] hover:border-[#166534]"
                >
                  {t.marketplaceQuoteCancelButton}
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
