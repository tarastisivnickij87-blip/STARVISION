import type { ComponentType, SVGProps } from 'react';
import * as FlagIcons from 'country-flag-icons/react/3x2';
import { normalizeIsoAlpha2 } from '../lib/countryIsoMap';

interface CountryFlagProps {
  code: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: 'w-6 h-4',
  md: 'w-9 h-6',
  lg: 'w-12 h-8',
};

type FlagComponent = ComponentType<SVGProps<SVGSVGElement> & { title?: string }>;

const FLAG_MAP = FlagIcons as Record<string, FlagComponent | undefined>;

/**
 * Renders crisp official vector flags for all ISO 3166-1 alpha-2 countries & territories
 * (bundled locally via country-flag-icons) plus custom UK constituent nations.
 */
export function CountryFlag({ code, size = 'md', className = '' }: CountryFlagProps) {
  const iso = normalizeIsoAlpha2(code || '');
  const dim = SIZES[size];

  const renderFlag = () => {
    // Subnational UK flags not included in ISO 3166-1 alpha-2
    if (iso === 'ENG') {
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full" role="img" aria-label="ENG">
          <rect width="36" height="24" fill="#FFFFFF" />
          <rect x="15.5" width="5" height="24" fill="#CE1124" />
          <rect y="9.5" width="36" height="5" fill="#CE1124" />
        </svg>
      );
    }
    if (iso === 'SCT') {
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full" role="img" aria-label="SCT">
          <rect width="36" height="24" fill="#005EB8" />
          <path d="M0,0 L36,24 M36,0 L0,24" stroke="#FFFFFF" strokeWidth="4.6" />
        </svg>
      );
    }
    if (iso === 'WLS') {
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full" role="img" aria-label="WLS">
          <rect width="36" height="12" fill="#FFFFFF" />
          <rect y="12" width="36" height="12" fill="#00AB39" />
          <path d="M11,16 C12,10 17,7 22,9 C24,10 25,13 24,16 L21,15 L18,17 L14,15 Z" fill="#D30731" />
        </svg>
      );
    }
    if (iso === 'NIR') {
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full" role="img" aria-label="NIR">
          <rect width="36" height="24" fill="#FFFFFF" />
          <rect x="15.5" width="5" height="24" fill="#C8102E" />
          <rect y="9.5" width="36" height="5" fill="#C8102E" />
        </svg>
      );
    }

    const FlagComp = iso && iso !== 'XX' ? FLAG_MAP[iso] : undefined;
    if (FlagComp) {
      return <FlagComp title={iso} className="w-full h-full object-cover" />;
    }

    return (
      <div className="w-full h-full flex items-center justify-center bg-[#124a33] text-[#e2bd5d] font-mono text-[10px] font-semibold">
        {iso.slice(0, 3) || '??'}
      </div>
    );
  };

  return (
    <span
      className={`inline-flex overflow-hidden rounded-[3px] border border-white/20 shrink-0 shadow-sm ${dim} ${className}`}
      title={iso}
    >
      {renderFlag()}
    </span>
  );
}
