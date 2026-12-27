import { ReactNode } from 'react';
import { useScrollReveal } from '../lib/useScrollReveal';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

export function ScrollReveal({ children, className = '', delayMs = 0 }: ScrollRevealProps) {
  const reveal = useScrollReveal<HTMLDivElement>();

  return (
    <div
      ref={reveal.ref}
      className={`${reveal.className} ${className}`.trim()}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}
