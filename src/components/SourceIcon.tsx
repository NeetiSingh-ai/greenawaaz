import {
  Droplet,
  Factory,
  Flame,
  Package,
  Waves,
  Wheat,
  Zap,
} from 'lucide-react';
import type { EmissionSourceId, SampleFactory } from '../engine/types.ts';

export interface SourceVisualStyle {
  hex: string;
  barClass: string;
  iconBgClass: string;
  iconColorClass: string;
  softBorderClass: string;
}

/**
 * Consistent, accessible SVG icon + color tokens per energy source.
 * Meaning is always paired with icon and text — never conveyed by color alone.
 */
export const SOURCE_STYLES: Record<EmissionSourceId, SourceVisualStyle> = {
  grid_electricity: {
    hex: '#65A30D', // Fresh lime-green
    barClass: 'bg-[#65A30D]',
    iconBgClass: 'bg-[#ECFCCB]',
    iconColorClass: 'text-[#3F6212]',
    softBorderClass: 'border-[#D9F99D]',
  },
  diesel: {
    hex: '#D97706', // Warm saffron / amber
    barClass: 'bg-[#D97706]',
    iconBgClass: 'bg-[#FEF3C7]',
    iconColorClass: 'text-[#92400E]',
    softBorderClass: 'border-[#FDE68A]',
  },
  petrol: {
    hex: '#EA580C', // Warm marigold orange
    barClass: 'bg-[#EA580C]',
    iconBgClass: 'bg-[#FFEDD5]',
    iconColorClass: 'text-[#9A3412]',
    softBorderClass: 'border-[#FED7AA]',
  },
  lpg: {
    hex: '#15803D', // Deep vibrant green
    barClass: 'bg-[#15803D]',
    iconBgClass: 'bg-[#DCFCE7]',
    iconColorClass: 'text-[#166534]',
    softBorderClass: 'border-[#BBF7D0]',
  },
  coal: {
    hex: '#57534E', // Warm charcoal
    barClass: 'bg-[#57534E]',
    iconBgClass: 'bg-[#E7E5E4]',
    iconColorClass: 'text-[#292524]',
    softBorderClass: 'border-[#D6D3D1]',
  },
  piped_natural_gas: {
    hex: '#0D9488', // Fresh teal-green
    barClass: 'bg-[#0D9488]',
    iconBgClass: 'bg-[#CCFBF1]',
    iconColorClass: 'text-[#115E59]',
    softBorderClass: 'border-[#99F6E4]',
  },
};

interface SourceIconProps {
  source: EmissionSourceId;
  className?: string;
}

export function SourceIcon({ source, className = 'h-5 w-5' }: SourceIconProps) {
  switch (source) {
    case 'grid_electricity':
      return <Zap className={className} aria-hidden="true" />;
    case 'diesel':
    case 'petrol':
      return <Droplet className={className} aria-hidden="true" />;
    case 'lpg':
    case 'piped_natural_gas':
      return <Flame className={className} aria-hidden="true" />;
    case 'coal':
      return <Factory className={className} aria-hidden="true" />;
  }
}

interface SourceIconBadgeProps {
  source: EmissionSourceId;
  size?: 'sm' | 'md';
}

export function SourceIconBadge({
  source,
  size = 'md',
}: SourceIconBadgeProps) {
  const style = SOURCE_STYLES[source];
  const boxClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-10 w-10 rounded-xl';
  const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${boxClass} ${style.iconBgClass} ${style.iconColorClass}`}
      aria-hidden="true"
    >
      <SourceIcon source={source} className={iconClass} />
    </span>
  );
}

interface SampleFactoryIconProps {
  sampleId: SampleFactory['id'];
}

export function SampleFactoryIcon({ sampleId }: SampleFactoryIconProps) {
  switch (sampleId) {
    case 'textile_dyeing':
    case 'dyeing_unit':
      return (
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]"
          aria-hidden="true"
        >
          <Waves className="h-5 w-5" />
        </span>
      );
    case 'small_foundry':
    case 'foundry':
      return (
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#9A3412]"
          aria-hidden="true"
        >
          <Flame className="h-5 w-5" />
        </span>
      );
    case 'bakery':
      return (
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]"
          aria-hidden="true"
        >
          <Wheat className="h-5 w-5" />
        </span>
      );
    case 'packaging_unit':
      return (
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFCCB] text-[#3F6212]"
          aria-hidden="true"
        >
          <Package className="h-5 w-5" />
        </span>
      );
  }
}
