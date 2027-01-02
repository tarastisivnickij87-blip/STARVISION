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
      if (rect.top <= viewportH * 1.25 && rect.bottom >= -80) {
        setVisible(true);
        return true;
      }
      return false;
    };

    const initiallyVisible = revealIfInView();
    const rafId = initiallyVisible
      ? 0
      : window.requestAnimationFrame(() => {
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
    if (!initiallyVisible) {
      window.addEventListener('scroll', onViewportChange, { passive: true });
      window.addEventListener('resize', onViewportChange, { passive: true });
      window.addEventListener('orientationchange', onViewportChange, { passive: true });
    }

    let observer: IntersectionObserver | null = null;
    if (!initiallyVisible && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top <= (window.innerHeight || 900) * 1.2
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
        { threshold: 0.01, rootMargin: '140px 0px 140px 0px' }
      );
      observer.observe(el);
    } else if (!initiallyVisible) {
      setVisible(true);
    }

    // Fast safety fallback so sections never stall on restricted mobile WebViews
    const fallbackTimer = initiallyVisible
      ? 0
      : window.setTimeout(() => {
          const rect = el.getBoundingClientRect();
          if (rect.top < (window.innerHeight || 900) * 1.5) {
            setVisible(true);
          }
        }, 260);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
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
