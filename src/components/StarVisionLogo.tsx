import { useState } from 'react';

interface StarVisionLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  customLogoUrl?: string;
}

const DEFAULT_LOGO_SRC = '/assets/aistudio/star_vision_flag_removed_transparent_2ef2d400.png';

export function StarVisionLogo({
  size = 'md',
  className = '',
  customLogoUrl,
}: StarVisionLogoProps) {
  const [failed, setFailed] = useState(false);

  const heightClass = {
    sm: 'h-7',
    md: 'h-10 sm:h-12',
    lg: 'h-[77px] sm:h-24',
  }[size];

  const textSizeClass = {
    sm: 'text-[15px]',
    md: 'text-[20px]',
    lg: 'text-[34px] sm:text-[43px]',
  }[size];

  const src = customLogoUrl?.trim() || DEFAULT_LOGO_SRC;

  if (failed) {
    return (
      <span
        className={`inline-flex items-center font-display font-black text-[var(--ink)] leading-none tracking-[0.06em] select-none whitespace-nowrap shrink-0 ${textSizeClass} ${className}`}
        aria-label="STAR VISION"
      >
        STAR VISION
      </span>
    );
  }

  return (
    <img
      src={src}
      alt="STAR VISION Song Contest"
      width={1475}
      height={525}
      loading="eager"
      decoding="async"
      fetchPriority="high"
      draggable={false}
      onError={() => setFailed(true)}
      className={`block w-auto max-w-none object-contain select-none shrink-0 ${heightClass} ${className}`}
    />
  );
}
