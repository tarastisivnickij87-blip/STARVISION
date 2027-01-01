import { useEffect, useRef, useState } from 'react';

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    const revealIfInView = () => {
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top <= viewportH * 0.96 && rect.bottom >= -40) {
        setVisible(true);
        return true;
      }
      return false;
    };

    const rafId = window.requestAnimationFrame(() => {
      revealIfInView();
    });

    // Guarantee elements already near viewport on fast fling scroll reveal cleanly
    const onScroll = () => {
      if (revealIfInView()) {
        window.removeEventListener('scroll', onScroll);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight * 0.98) {
              setVisible(true);
              observer?.disconnect();
              window.removeEventListener('scroll', onScroll);
              break;
            }
          }
        },
        { threshold: 0.01, rootMargin: '60px 0px 60px 0px' }
      );
      observer.observe(el);
    } else {
      setVisible(true);
    }

    // Safety fallback so nothing ever stays stuck hidden
    const fallbackTimer = window.setTimeout(() => {
      const rect = el.getBoundingClientRect();
      if (rect.top < (window.innerHeight || 900) * 1.15) {
        setVisible(true);
      }
    }, 900);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  return {
    ref,
    visible,
    className: visible ? 'sv-reveal sv-reveal-visible' : 'sv-reveal',
  };
}
