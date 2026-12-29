import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageSquareText, Star, Trash2, X } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  deleteEntryReview,
  fetchEntryReviews,
  saveEntryReview,
} from '../../lib/firestoreService';
import { EntryReview, formatTimestamp } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';

interface EntryReviewsPanelProps {
  entryKey: string;
  title: string;
  subtitle?: string;
  compact?: boolean;
  onSignIn?: () => void;
  notify?: (kind: NotificationKind, title: string, message: string) => void;
}

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const MAX_COMMENT = 200;

function formatReviewError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    const inner = String(parsed.error || raw);
    if (/permission|insufficient/i.test(inner)) {
      return 'Недостатньо прав доступу. Увійдіть через Google із підтвердженою поштою та оновіть сторінку.';
    }
    if (/quota/i.test(inner)) {
      return 'Перевищено денний ліміт запитів до бази даних. Спробуйте пізніше.';
    }
    return inner.slice(0, 180);
  } catch {
    if (/permission|insufficient/i.test(raw)) {
      return 'Недостатньо прав доступу. Увійдіть через Google із підтвердженою поштою та оновіть сторінку.';
    }
    return raw.slice(0, 180);
  }
}

export function EntryReviewsPanel({
  entryKey,
  title,
  subtitle,
  compact = false,
  onSignIn,
  notify,
}: EntryReviewsPanelProps) {
  const { user, profile, isAdmin } = useFirebase();
  const safeKey = useMemo(
    () =>
      entryKey
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 64) || 'entry',
    [entryKey]
  );

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reviews, setReviews] = useState<EntryReview[]>([]);
  const [rating, setRating] = useState<number>(8);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchEntryReviews(safeKey);
      setReviews(list);
      if (user?.uid) {
        const mine = list.find((r) => r.authorId === user.uid);
        if (mine) {
          setRating(mine.rating);
          setComment(mine.comment);
        }
      }
    } catch (err) {
      setError(formatReviewError(err, 'Не вдалося завантажити рецензії.'));
    } finally {
      setLoading(false);
    }
  }, [safeKey, user?.uid]);

  useEffect(() => {
    if (open) {
      loadReviews();
    } else {
      setConfirmDeleteUid(null);
    }
  }, [open, loadReviews]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  const myReview = useMemo(
    () => (user?.uid ? reviews.find((r) => r.authorId === user.uid) || null : null),
    [reviews, user?.uid]
  );

  const avgScore = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn?.();
      return;
    }
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await saveEntryReview(safeKey, user.uid, {
        authorName: profile?.displayName || profile?.nickname || user.displayName || 'Учасник',
        authorPhoto: profile?.photoURL || user.photoURL || '',
        rating,
        comment: comment.trim().slice(0, MAX_COMMENT),
      });
      await loadReviews();
      notify?.('success', 'Збережено', 'Вашу оцінку й рецензію опубліковано.');
    } catch (err) {
      const msg = formatReviewError(err, 'Не вдалося зберегти рецензію.');
      setError(msg);
      notify?.('error', 'Помилка збереження', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (authorId: string) => {
    if (deletingUid) return;
    setDeletingUid(authorId);
    setError(null);
    try {
      await deleteEntryReview(safeKey, authorId);
      setConfirmDeleteUid(null);
      if (user?.uid === authorId) {
        setComment('');
        setRating(8);
      }
      await loadReviews();
      notify?.('info', 'Видалено', 'Рецензію прибрано.');
    } catch (err) {
      const msg = formatReviewError(err, 'Не вдалося видалити рецензію.');
      setError(msg);
      notify?.('error', 'Помилка видалення', msg);
    } finally {
      setDeletingUid(null);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
        title="Оцінка 1–10 та міні-рецензії"
      >
        <MessageSquareText className={compact ? 'w-3 h-3 text-[var(--accent)]' : 'w-3.5 h-3.5 text-[var(--accent)]'} />
        <span>{compact ? 'Рецензії' : 'Оцінки й рецензії'}</span>
        {reviews.length > 0 && avgScore && (
          <span className="font-tabular font-bold text-[var(--accent)]">
            {avgScore} ({reviews.length})
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm sv-pop"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={`Оцінки й рецензії: ${title}`}
          >
            <div
              className="sv-modal-card w-full max-w-xl max-h-[88dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 p-5 border-b border-[var(--border)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>Оцінки 1–10 та міні-рецензії</span>
                  </div>
                  <h3 className="text-lg font-black text-[var(--ink)] truncate mt-1">
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-xl border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
                  aria-label="Закрити"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto overscroll-contain space-y-5 min-scroll">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Середній бал
                    </div>
                    <div className="mt-1 flex items-baseline gap-1 font-tabular">
                      <span className="text-2xl font-black text-[var(--ink)]">
                        {avgScore ?? '—'}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">/ 10</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Рецензій
                    </div>
                    <div className="mt-1 text-2xl font-black text-[var(--ink)] font-tabular">
                      {reviews.length}
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)] break-words overflow-hidden leading-relaxed">
                    {error}
                  </div>
                )}

                {user ? (
                  <form onSubmit={handleSave} className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-muted)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--ink)]">
                        {myReview ? 'Оновити свою оцінку' : 'Залишити оцінку'}
                      </span>
                      <span className="text-xs font-black font-tabular text-[var(--accent)]">
                        {rating} / 10
                      </span>
                    </div>

                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                      {SCORES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRating(s)}
                          className={`h-9 rounded-lg text-xs font-bold font-tabular border transition cursor-pointer ${
                            rating === s
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] scale-105'
                              : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--accent)]'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1">
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT))}
                        maxLength={MAX_COMMENT}
                        rows={2}
                        placeholder="Короткий коментар (необов’язково, до 200 символів)..."
                        className="min-input w-full px-3 py-2 text-xs resize-none"
                      />
                      <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                        <span>Одна рецензія на учасника для цієї пісні</span>
                        <span className="font-tabular">
                          {comment.length}/{MAX_COMMENT}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-btn-primary px-4 py-2 text-xs cursor-pointer"
                      >
                        {saving ? 'Збереження...' : myReview ? 'Оновити' : 'Опублікувати'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[var(--ink-secondary)]">
                      Увійдіть через Google, щоб поставити оцінку 1–10 і написати міні-рецензію.
                    </div>
                    {onSignIn && (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="min-btn-primary px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
                      >
                        Увійти
                      </button>
                    )}
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Усі відгуки ({reviews.length})
                  </div>

                  {loading ? (
                    <div className="py-6 text-center text-xs text-[var(--ink-muted)]">
                      Завантаження відгуків...
                    </div>
                  ) : reviews.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--ink-muted)]">
                      Поки що немає жодної рецензії. Станьте першим!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {reviews.map((rev) => {
                        const canDelete = isAdmin || (user?.uid && user.uid === rev.authorId);
                        const isConfirming = confirmDeleteUid === rev.authorId;
                        return (
                          <div
                            key={rev.id}
                            className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {rev.authorPhoto && /^https:\/\//i.test(rev.authorPhoto) ? (
                                  <img
                                    src={rev.authorPhoto}
                                    alt=""
                                    className="w-7 h-7 rounded-full object-cover border border-[var(--border)] shrink-0"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-black flex items-center justify-center shrink-0">
                                    {(rev.authorName || '?').slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[var(--ink)] truncate">
                                    {rev.authorName}
                                  </div>
                                  <div className="text-[11px] text-[var(--ink-muted)]">
                                    {formatTimestamp(rev.updatedAt)}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] px-2 py-0.5 text-xs font-black font-tabular">
                                  <Star className="w-3 h-3 fill-current" />
                                  {rev.rating}
                                </span>
                                {canDelete && !isConfirming && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUid(rev.authorId)}
                                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition cursor-pointer"
                                    title="Видалити рецензію"
                                    aria-label="Видалити рецензію"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {rev.comment && (
                              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed break-words">
                                {rev.comment}
                              </p>
                            )}

                            {isConfirming && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                                <span className="text-[11px] font-semibold text-[var(--danger)]">
                                  Точно видалити цю рецензію?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUid(null)}
                                    className="px-2.5 py-1 rounded-lg border border-[var(--border)] text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                                  >
                                    Скасувати
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deletingUid === rev.authorId}
                                    onClick={() => handleDelete(rev.authorId)}
                                    className="px-2.5 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    {deletingUid === rev.authorId ? 'Видалення...' : 'Видалити'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
