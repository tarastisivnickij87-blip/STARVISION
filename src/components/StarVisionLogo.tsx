interface StarVisionLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  customLogoUrl?: string;
}

export function StarVisionLogo({ size = 'md', className = '' }: StarVisionLogoProps) {
  const sizeClass = {
    sm: 'text-[14px]',
    md: 'text-[17px]',
    lg: 'text-[28px] sm:text-[36px]',
  }[size];

  return (
    <span
      className={`inline-flex items-center font-display font-black text-[var(--ink)] leading-none tracking-[0.06em] select-none whitespace-nowrap shrink-0 ${sizeClass} ${className}`}
      aria-label="STAR VISION"
    >
      STAR VISION
    </span>
  );
}
