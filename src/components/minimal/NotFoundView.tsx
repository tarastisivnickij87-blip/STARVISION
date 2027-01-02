import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

interface NotFoundViewProps {
  contestName: string;
  onGoHome: () => void;
}

export function NotFoundView({ contestName, onGoHome }: NotFoundViewProps) {
  const { t } = useI18n();

  return (
    <div className="min-h-[68vh] flex items-center justify-center px-4 py-12">
      <div className="sv-glass rounded-3xl p-8 sm:p-12 max-w-xl w-full text-center space-y-5 sv-enter relative">
        <button
          type="button"
          onClick={onGoHome}
          className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer absolute left-4 top-4"
          aria-label="На головну"
          title="На головну"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
        </button>
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)]">
          <Compass className="w-8 h-8 sv-float-slow" />
        </div>
        <div className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
          {t('notFound.badge')} · {contestName}
        </div>
        <h1 className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums text-[var(--ink)]">
          404
        </h1>
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
          {t('notFound.title')}
        </h2>
        <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
          {t('notFound.subtitle')}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-sm hover:bg-[var(--accent-hover)] transition cursor-pointer"
          >
            <Home className="w-4 h-4" />
            {t('notFound.cta')}
          </button>
        </div>
      </div>
    </div>
  );
}
