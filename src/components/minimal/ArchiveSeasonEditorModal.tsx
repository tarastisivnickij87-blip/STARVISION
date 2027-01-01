import { FormEvent, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpDown, Plus, Trash2, Trophy, X } from 'lucide-react';
import { createManualArchive, updateArchiveDetails } from '../../lib/firestoreService';
import { FirestoreArchive } from '../../lib/firestoreTypes';
import { COUNTRY_LOOKUP, resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

interface ArchiveSeasonEditorModalProps {
  archive?: FirestoreArchive | null;
  initialMeta?: {
    title?: string;
    contestName?: string;
    contestYear?: string;
    contestDate?: string;
    hostCity?: string;
    hostCountry?: string;
  };
  onCreated?: (newArchiveId: string) => void | Promise<void>;
  onSaved?: (savedMeta: { contestDate: string }) => void | Promise<void>;
  onClose: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

type EditableRow = FirestoreArchive['standings'][number];

export function ArchiveSeasonEditorModal({
  archive,
  initialMeta,
  onCreated,
  onSaved,
  onClose,
  notify,
}: ArchiveSeasonEditorModalProps) {
  const isCreate = !archive;
  const [title, setTitle] = useState(archive?.title || initialMeta?.title || '');
  const [contestName, setContestName] = useState(
    archive?.contestName || initialMeta?.contestName || 'STAR VISION'
  );
  const [contestYear] = useState(
    archive?.contestYear || initialMeta?.contestYear || ''
  );
  const [contestDate, setContestDate] = useState(
    archive?.contestDate || initialMeta?.contestDate || ''
  );
  const [sortOrderStr, setSortOrderStr] = useState(
    typeof archive?.sortOrder === 'number' && archive.sortOrder > 0
      ? String(archive.sortOrder)
      : ''
  );
  const [hostCity, setHostCity] = useState(archive?.hostCity || initialMeta?.hostCity || '');
  const [hostCountry, setHostCountry] = useState(
    archive?.hostCountry || initialMeta?.hostCountry || ''
  );
  const [juryBallotsCount, setJuryBallotsCount] = useState(archive?.juryBallotsCount || 0);
  const [teleBallotsCount, setTeleBallotsCount] = useState(archive?.teleBallotsCount || 0);
  const [isPublic, setIsPublic] = useState(archive ? archive.public : true);
  const [rows, setRows] = useState<EditableRow[]>(() =>
    archive ? archive.standings.map((r) => ({ ...r })) : []
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const updateRow = (idx: number, patch: Partial<EditableRow>) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.code !== undefined) {
          const clean = patch.code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
          next.code = clean;
          const match = COUNTRY_LOOKUP.find((c) => c.code === clean);
          if (match) {
            next.nameUk = match.uk;
            next.nameEn = match.en;
            next.countryId = match.code.toLowerCase();
          }
        }
        return next;
      })
    );
  };

  const handleAddRow = () => {
    if (rows.length >= 60) {
      notify('info', 'Ліміт', 'Максимум 60 учасників у одному архівному сезоні.');
      return;
    }
    const nextRank = rows.reduce((m, r) => Math.max(m, r.rank), 0) + 1;
    setRows((prev) => [
      ...prev,
      {
        rank: nextRank,
        countryId: 'ua',
        code: 'UA',
        nameUk: 'Україна',
        nameEn: 'Ukraine',
        artist: '',
        songTitle: '',
        juryPoints: 0,
        telePoints: 0,
        totalPoints: 0,
      },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSortByRank = () => {
    setRows((prev) =>
      [...prev].sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return b.totalPoints - a.totalPoints;
      })
    );
  };

  const handleAutoRankByPoints = () => {
    setRows((prev) => {
      const sorted = [...prev].sort((a, b) => b.totalPoints - a.totalPoints);
      return sorted.map((r, idx) => ({ ...r, rank: idx + 1 }));
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('error', 'Перевірте дані', 'Вкажіть назву сезону.');
      return;
    }
    setSaving(true);
    try {
      const normalizedRows = rows.map((row) => {
        const resolved = resolveCountryEntry({
          code: row.code,
          nameUk: row.nameUk,
          nameEn: row.nameEn,
        });
        const code = resolved.code !== 'XX' ? resolved.code : (row.code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX');
        return {
          ...row,
          code,
          countryId: code !== 'XX' ? code.toLowerCase() : row.countryId,
          nameUk: resolved.code !== 'XX' ? resolved.uk : row.nameUk,
          nameEn: resolved.code !== 'XX' ? resolved.en : row.nameEn,
        };
      });
      const ordered = [...normalizedRows].sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        return b.totalPoints - a.totalPoints;
      });
      const parsedOrder = sortOrderStr.trim()
        ? Math.max(0, Math.min(999, Math.round(Number(sortOrderStr) || 0)))
        : undefined;
      if (isCreate) {
        const newId = await createManualArchive({
          title: title.trim(),
          contestName: contestName.trim() || title.trim(),
          contestYear: contestYear.trim(),
          contestDate: contestDate.trim(),
          hostCity: hostCity.trim(),
          hostCountry: hostCountry.trim(),
          standings: ordered,
          juryBallotsCount,
          teleBallotsCount,
          public: isPublic,
          ...(parsedOrder !== undefined ? { sortOrder: parsedOrder } : {}),
        });
        await onCreated?.(newId);
        notify(
          'success',
          'Сезон створено',
          'Новий сезон із результатами додано в конкурси, на карту та в рекорди.'
        );
      } else {
        const cleanDate = contestDate.trim();
        await updateArchiveDetails(archive.id, {
          title: title.trim(),
          contestName: contestName.trim() || title.trim(),
          contestYear: contestYear.trim(),
          contestDate: cleanDate,
          hostCity: hostCity.trim(),
          hostCountry: hostCountry.trim(),
          standings: ordered,
          juryBallotsCount,
          teleBallotsCount,
          public: isPublic,
          ...(parsedOrder !== undefined ? { sortOrder: parsedOrder } : {}),
        });
        await onSaved?.({ contestDate: cleanDate });
        notify(
          'success',
          'Сезон збережено',
          'Оновлені учасники, місця та бали автоматично відобразилися в архіві, на карті й у рекордах.'
        );
      }
      onClose();
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося оновити архівний сезон.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="sv-modal-card w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)] flex items-center gap-2 truncate">
              <Trophy className="w-5 h-5 text-[var(--gold)] shrink-0" />
              <span className="truncate">
                {isCreate
                  ? 'Новий архівний сезон із результатами'
                  : `Редагувати сезон та учасників: ${archive.title}`}
              </span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Переможець сезону, кольори на карті та статистика оновлюються автоматично за 1-м місцем.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto min-scroll p-5 space-y-5">
          {/* Season metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-[var(--ink-secondary)]">Назва сезону</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm"
                placeholder="STARVISION 05"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Бренд / конкурс</span>
              <input
                value={contestName}
                onChange={(e) => setContestName(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm"
                placeholder="STARVISION"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">№ порядку (1–9...)</span>
              <input
                type="number"
                min={1}
                max={999}
                value={sortOrderStr}
                onChange={(e) => setSortOrderStr(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm font-tabular"
                placeholder="Авто"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Дата конкурсу</span>
              <input
                type="text"
                maxLength={64}
                value={contestDate}
                onChange={(e) => setContestDate(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm"
                placeholder="напр. 15 травня 2025"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Місто проведення</span>
              <input
                value={hostCity}
                onChange={(e) => setHostCity(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Країна проведення</span>
              <input
                value={hostCountry}
                onChange={(e) => setHostCountry(e.target.value)}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Бюлетенів журі</span>
              <input
                type="number"
                min={0}
                value={juryBallotsCount}
                onChange={(e) => setJuryBallotsCount(Math.max(0, Number(e.target.value) || 0))}
                className="min-input w-full px-3 py-2 text-sm font-tabular"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Телеголосів</span>
              <input
                type="number"
                min={0}
                value={teleBallotsCount}
                onChange={(e) => setTeleBallotsCount(Math.max(0, Number(e.target.value) || 0))}
                className="min-input w-full px-3 py-2 text-sm font-tabular"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
            />
            <span>Публічно відображати сезон в архіві, на карті й у статистиці</span>
          </label>

          {/* Actions bar for standings */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
            <div className="text-sm font-display font-bold text-[var(--ink)]">
              Учасники та місця ({rows.length}/60)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSortByRank}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>За місцем</span>
              </button>
              <button
                type="button"
                onClick={handleAutoRankByPoints}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Авто-місця за балами</span>
              </button>
              <button
                type="button"
                onClick={handleAddRow}
                className="min-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати учасника</span>
              </button>
            </div>
          </div>

          {/* Editable standings list */}
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
              У цьому сезоні поки немає учасників. Натисніть «Додати учасника».
            </div>
          ) : (
            <div className="overflow-x-auto min-scroll rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]">
              <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                    <th className="py-2.5 px-2.5 w-16">Місце</th>
                    <th className="py-2.5 px-2 w-24">Код</th>
                    <th className="py-2.5 px-2 w-36">Країна</th>
                    <th className="py-2.5 px-2">Артист</th>
                    <th className="py-2.5 px-2">Пісня</th>
                    <th className="py-2.5 px-2 w-20 text-right">Журі</th>
                    <th className="py-2.5 px-2 w-20 text-right">Глядачі</th>
                    <th className="py-2.5 px-2 w-20 text-right">Разом</th>
                    <th className="py-2.5 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--surface-hover)]">
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={row.rank}
                          onChange={(e) =>
                            updateRow(idx, { rank: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="min-input w-full px-2 py-1.5 text-xs font-tabular font-bold text-center"
                          aria-label="Місце"
                        />
                      </td>
                      <td className="p-1.5">
                        <div className="flex items-center gap-1.5">
                          <CountryFlag code={row.code} size="sm" />
                          <input
                            value={row.code}
                            onChange={(e) => updateRow(idx, { code: e.target.value })}
                            className="min-input w-12 px-1.5 py-1.5 text-[11px] font-mono uppercase text-center"
                            maxLength={4}
                            aria-label="Код країни"
                          />
                        </div>
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.nameUk}
                          onChange={(e) => updateRow(idx, { nameUk: e.target.value })}
                          className="min-input w-full px-2 py-1.5 text-xs"
                          placeholder="Назва країни"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.artist}
                          onChange={(e) => updateRow(idx, { artist: e.target.value })}
                          className="min-input w-full px-2 py-1.5 text-xs"
                          placeholder="Артист"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.songTitle}
                          onChange={(e) => updateRow(idx, { songTitle: e.target.value })}
                          className="min-input w-full px-2 py-1.5 text-xs"
                          placeholder="Назва пісні"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={0}
                          value={row.juryPoints}
                          onChange={(e) => {
                            const j = Math.max(0, Number(e.target.value) || 0);
                            updateRow(idx, { juryPoints: j, totalPoints: j + row.telePoints });
                          }}
                          className="min-input w-full px-2 py-1.5 text-xs font-tabular text-right"
                          aria-label="Бали журі"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={0}
                          value={row.telePoints}
                          onChange={(e) => {
                            const t = Math.max(0, Number(e.target.value) || 0);
                            updateRow(idx, { telePoints: t, totalPoints: row.juryPoints + t });
                          }}
                          className="min-input w-full px-2 py-1.5 text-xs font-tabular text-right"
                          aria-label="Бали глядачів"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="number"
                          min={0}
                          value={row.totalPoints}
                          onChange={(e) =>
                            updateRow(idx, { totalPoints: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="min-input w-full px-2 py-1.5 text-xs font-tabular font-bold text-right"
                          aria-label="Разом балів"
                        />
                      </td>
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          className="p-1.5 rounded-lg text-[var(--danger)] hover:bg-[var(--danger)]/10 cursor-pointer"
                          title="Видалити учасника"
                          aria-label="Видалити учасника"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border)] shrink-0 bg-[var(--surface-muted)]">
          <button
            type="button"
            onClick={onClose}
            className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
          >
            {saving ? 'Збереження...' : 'Зберегти сезон і місця'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
