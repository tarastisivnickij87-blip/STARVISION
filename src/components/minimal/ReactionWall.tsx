import { useEffect, useState } from 'react';
import { useFirebase } from '../../lib/FirebaseContext';
import { fetchUserReactionVote, toggleEntryReaction } from '../../lib/firestoreService';
import { ReactionKey } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';

interface ReactionWallProps {
  entryKey: string;
  compact?: boolean;
  onSignIn?: () => void;
  notify?: (kind: NotificationKind, title: string, message: string) => void;
}

const REACTION_ITEMS: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: 'fire', emoji: '🔥', label: 'Вогонь' },
  { key: 'cry', emoji: '😭', label: 'Сльози' },
  { key: 'shock', emoji: '😱', label: 'Шок' },
];

export function ReactionWall({ entryKey, compact = false, onSignIn, notify }: ReactionWallProps) {
  const { user, entryReactions } = useFirebase();
  const safeKey = entryKey.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64) || 'entry';
  const counts = entryReactions[safeKey] || { fire: 0, cry: 0, shock: 0 };

  const [mine, setMine] = useState<{ fire: boolean; cry: boolean; shock: boolean }>({
    fire: false,
    cry: false,
    shock: false,
  });
  const [localDelta, setLocalDelta] = useState<{ fire: number; cry: number; shock: number }>({
    fire: 0,
    cry: 0,
    shock: 0,
  });
  const [busyKey, setBusyKey] = useState<ReactionKey | null>(null);
  const [popKey, setPopKey] = useState<ReactionKey | null>(null);

  useEffect(() => {
    setLocalDelta({ fire: 0, cry: 0, shock: 0 });
  }, [safeKey]);

  useEffect(() => {
    let alive = true;
    if (!user?.uid) {
      setMine({ fire: false, cry: false, shock: false });
      return;
    }
    fetchUserReactionVote(safeKey, user.uid).then((v) => {
      if (alive) setMine(v);
    });
    return () => {
      alive = false;
    };
  }, [safeKey, user?.uid]);

  const handleToggle = async (key: ReactionKey) => {
    if (!user) {
      if (onSignIn) {
        onSignIn();
      } else {
        notify?.('info', 'Потрібен вхід', 'Увійдіть через Google, щоб залишити реакцію.');
      }
      return;
    }
    if (busyKey) return;
    setBusyKey(key);
    setPopKey(key);
    window.setTimeout(() => setPopKey((cur) => (cur === key ? null : cur)), 280);

    try {
      const prevActive = mine[key];
      const next = await toggleEntryReaction(safeKey, key, user.uid);
      setMine(next);
      if (next[key] !== prevActive) {
        setLocalDelta((d) => ({ ...d, [key]: d[key] + (next[key] ? 1 : -1) }));
      }
    } catch (err) {
      notify?.(
        'error',
        'Помилка реакції',
        err instanceof Error ? err.message : 'Не вдалося зберегти реакцію.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Стіна реакцій">
      {REACTION_ITEMS.map(({ key, emoji, label }) => {
        const active = mine[key];
        const count = Math.max(0, Number(counts[key] || 0) + localDelta[key]);
        return (
          <button
            key={key}
            type="button"
            disabled={busyKey === key}
            onClick={(e) => {
              e.stopPropagation();
              handleToggle(key);
            }}
            title={label}
            className={`inline-flex items-center gap-1 rounded-xl border font-semibold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
            } ${
              active
                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)]'
                : 'bg-[var(--surface-muted)] border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
            } ${popKey === key ? 'scale-110' : 'active:scale-95'}`}
          >
            <span className="leading-none">{emoji}</span>
            {!compact && <span className="hidden sm:inline">{label}</span>}
            <span className="font-tabular text-[11px] font-bold">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
