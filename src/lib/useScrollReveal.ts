import { useEffect, useRef, useState } from 'react';

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px 60px 0px' }
    );

    observer.observe(el);
    const safety = window.setTimeout(() => setVisible(true), 420);
    return () => {
      observer.disconnect();
      window.clearTimeout(safety);
    };
  }, []);

  return { ref, className: visible ? 'sv-reveal sv-reveal-visible' : 'sv-reveal' };
}
