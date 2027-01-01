import type { CSSProperties, ReactNode } from 'react';
import { useScrollReveal } from '../lib/useScrollReveal';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

export function ScrollReveal({ children, className = '', delayMs = 0 }: ScrollRevealProps) {
  const reveal = useScrollReveal<HTMLDivElement>();
  const style =
    delayMs > 0
      ? ({ '--sv-reveal-delay': `${delayMs}ms` } as CSSProperties)
      : undefined;

  return (
    <div
      ref={reveal.ref}
      data-reveal={reveal.visible ? 'visible' : 'pending'}
      className={`sv-reveal-root ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
