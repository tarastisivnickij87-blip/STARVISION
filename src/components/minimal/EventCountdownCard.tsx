import { useEffect, useState } from 'react';
import { ArrowRight, Clock, Pencil } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';

interface EventCountdownCardProps {
  onOpenSettings?: () => void;
}

function formatTargetDate(targetMs: number): string {
  try {
    return new Intl.DateTimeFormat('uk-UA', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(targetMs));
  } catch {
    return '';
  }
}

export function EventCountdownCard({ onOpenSettings }: EventCountdownCardProps) {
  const { config, isAdmin } = useFirebase();
  const [now, setNow] = useState(() => Date.now());

  const enabled = Boolean(config.countdownEnabled);
  const rawTarget = (config.countdownTarget || '').trim();
  const targetMs = rawTarget ? new Date(rawTarget).getTime() : NaN;
  const isValidTarget = enabled && Number.isFinite(targetMs);

  useEffect(() => {
    if (!isValidTarget) return;
    setNow(Date.now());
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isValidTarget, rawTarget]);

  if (!isValidTarget) {
    if (!isAdmin || !onOpenSettings) return null;
    return (
      <button
        type="button"
        onClick={onOpenSettings}
        className="w-full text-left rounded-2xl border border-dashed border-[var(--glass-outer-border)] bg-[var(--glass-bg-strong)] backdrop-blur-xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--accent)] transition-colors cursor-pointer group shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Clock className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
              Таймер до події
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] truncate">
              {!enabled
                ? 'Зараз вимкнено — увімкніть і виставте дату в налаштуваннях'
                : 'Оберіть дату й час події в налаштуваннях'}
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] shrink-0 group-hover:translate-x-0.5 transition-transform">
          <span>Налаштувати</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </button>
    );
  }

  const diffMs = Math.max(0, targetMs - now);
  const finished = diffMs <= 0;

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const title = (config.countdownTitle || '').trim() || 'До події';
  const finishedText =
    (config.countdownFinishedText || '').trim() || 'Подія вже триває або розпочалась!';
  const formattedTarget = formatTargetDate(targetMs);

  const cells = [
    { label: 'днів', value: String(days), highlight: false },
    { label: 'год', value: pad(hours), highlight: false },
    { label: 'хв', value: pad(minutes), highlight: false },
    { label: 'сек', value: pad(seconds), highlight: true },
  ];

  return (
    <div
      className="rounded-2xl border border-[var(--glass-outer-border)] bg-[var(--glass-bg-strong)] backdrop-blur-xl px-4 py-3.5 shadow-sm space-y-2.5 shrink-0"
      role="status"
      aria-live="off"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] truncate">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {formattedTarget && (
            <span className="text-[11px] font-tabular font-medium text-[var(--ink-muted)]">
              {formattedTarget}
            </span>
          )}
          {isAdmin && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
              title="Змінити подію і час у налаштуваннях"
              aria-label="Змінити подію"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {finished ? (
        <div className="py-1.5 text-sm font-bold text-[var(--ok)] text-center">
          {finishedText}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {cells.map((cell) => (
            <div
              key={cell.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-2 text-center"
            >
              <div
                className={`font-tabular text-lg sm:text-xl font-black leading-none ${
                  cell.highlight ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
                }`}
              >
                {cell.value}
              </div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                {cell.label}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
