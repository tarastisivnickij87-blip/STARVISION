import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Compass, Maximize2, Minimize2, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

interface FloatingItem {
  id: string;
  label: string;
}

interface FloatingControlsProps {
  items: FloatingItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
}

export function FloatingControls({
  items,
  activeTab,
  onSelectTab,
  presentationMode,
  onTogglePresentation,
}: FloatingControlsProps) {
  const { t } = useI18n();
  const [showTop, setShowTop] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [menuOpen]);

  return (
    <div
      ref={containerRef}
      className={`fixed bottom-4 right-4 flex flex-col items-end gap-2.5 ${
        presentationMode ? 'z-[60]' : 'z-40'
      }`}
    >
      {menuOpen && (
        <div
          className="sv-glass-matte rounded-2xl p-2.5 w-56 max-h-[65dvh] overflow-y-auto overscroll-contain space-y-1 sv-pop"
          role="menu"
          aria-label={t('action.quickMenu')}
        >
          <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            <span>{t('action.quickMenu')}</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="p-0.5 rounded hover:bg-[var(--surface-hover)] cursor-pointer"
              aria-label={t('action.close')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onSelectTab(item.id);
                setMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === item.id
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--ink)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onTogglePresentation();
            }}
            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold text-[var(--accent)] hover:bg-[var(--surface-hover)] flex items-center gap-2 cursor-pointer border-t border-[var(--border)] mt-1 pt-2"
          >
            {presentationMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('action.exitPresentation')}</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('action.presentation')}</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        {showTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="sv-glass-matte w-10 h-10 rounded-xl flex items-center justify-center text-[var(--ink)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition cursor-pointer sv-pop"
            title={t('action.toTop')}
            aria-label={t('action.toTop')}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="sv-glass-matte h-10 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] hover:text-[var(--accent)] hover:border-[var(--accent)] transition cursor-pointer"
          title={t('action.quickMenu')}
          aria-label={t('action.quickMenu')}
          aria-expanded={menuOpen}
        >
          <Compass className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">{t('action.quickMenu')}</span>
        </button>

        {presentationMode && (
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onTogglePresentation();
            }}
            className="sv-glass-matte h-10 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] transition cursor-pointer"
            title={t('action.exitPresentation')}
            aria-label={t('action.exitPresentation')}
          >
            <Minimize2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="whitespace-nowrap">{t('action.exitPresentation')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
