import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

interface FloatingControlsProps {
  presentationMode?: boolean;
}

export function FloatingControls({ presentationMode = false }: FloatingControlsProps) {
  const { t } = useI18n();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!showTop) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 flex flex-col items-end gap-2.5 ${
        presentationMode ? 'z-[60]' : 'z-40'
      }`}
    >
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="sv-glass-matte w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition cursor-pointer sv-pop"
        title={t('action.toTop')}
        aria-label={t('action.toTop')}
      >
        <ArrowUp className="w-4 h-4" />
      </button>
    </div>
  );
}
