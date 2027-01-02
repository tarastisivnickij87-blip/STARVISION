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
      const viewportH = window.innerHeight || document.documentElement.clientHeight || 900;
      if (rect.top <= viewportH * 1.1 && rect.bottom >= -60) {
        setVisible(true);
        return true;
      }
      return false;
    };

    const rafId = window.requestAnimationFrame(() => {
      revealIfInView();
    });

    // Guarantee elements already near viewport on fast fling scroll or iOS toolbar resize reveal cleanly
    const onViewportChange = () => {
      if (revealIfInView()) {
        window.removeEventListener('scroll', onViewportChange);
        window.removeEventListener('resize', onViewportChange);
        window.removeEventListener('orientationchange', onViewportChange);
      }
    };
    window.addEventListener('scroll', onViewportChange, { passive: true });
    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('orientationchange', onViewportChange, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top <= (window.innerHeight || 900) * 1.05
            ) {
              setVisible(true);
              observer?.disconnect();
              window.removeEventListener('scroll', onViewportChange);
              window.removeEventListener('resize', onViewportChange);
              window.removeEventListener('orientationchange', onViewportChange);
              break;
            }
          }
        },
        { threshold: 0.01, rootMargin: '80px 0px 80px 0px' }
      );
      observer.observe(el);
    } else {
      setVisible(true);
    }

    // Safety fallback so nothing ever stays stuck hidden on restricted WebViews
    const fallbackTimer = window.setTimeout(() => {
      const rect = el.getBoundingClientRect();
      if (rect.top < (window.innerHeight || 900) * 1.25) {
        setVisible(true);
      }
    }, 900);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('scroll', onViewportChange);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
      observer?.disconnect();
    };
  }, []);

  return {
    ref,
    visible,
    className: visible ? 'sv-reveal sv-reveal-visible' : 'sv-reveal',
  };
}
