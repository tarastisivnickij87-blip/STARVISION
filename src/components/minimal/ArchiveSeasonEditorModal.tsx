import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpDown,
  Check,
  CheckCircle2,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { createManualArchive, updateArchiveDetails } from '../../lib/firestoreService';
import {
  ArchiveSemifinal,
  ArchiveSemifinalEntry,
  FirestoreArchive,
} from '../../lib/firestoreTypes';
import { COUNTRY_LOOKUP, resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

interface ArchiveSeasonEditorModalProps {
  archive?: FirestoreArchive | null;
  initialTab?: 'final' | 'semifinals';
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

const SEMIFINAL_PRESETS: Array<{ idPrefix: string; title: string; qualifiersCount: number }> = [
  { idPrefix: 'sf1', title: 'Півфінал 1', qualifiersCount: 10 },
  { idPrefix: 'sf2', title: 'Півфінал 2', qualifiersCount: 10 },
  { idPrefix: 'second_chance', title: 'Другий шанс', qualifiersCount: 3 },
  { idPrefix: 'golden_round', title: 'Золотий тур', qualifiersCount: 3 },
];

export function ArchiveSeasonEditorModal({
  archive,
  initialTab = 'final',
  initialMeta,
  onCreated,
  onSaved,
  onClose,
  notify,
}: ArchiveSeasonEditorModalProps) {
  const isCreate = !archive;
  const [editorTab, setEditorTab] = useState<'final' | 'semifinals'>(initialTab);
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

  const [semifinals, setSemifinals] = useState<ArchiveSemifinal[]>(() =>
    archive?.semifinals
      ? archive.semifinals.map((sf) => ({
          ...sf,
          entries: sf.entries.map((e) => ({ ...e })),
        }))
      : []
  );
  const [activeSfId, setActiveSfId] = useState<string>(
    () => archive?.semifinals?.[0]?.id || ''
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [confirmDeleteSfId, setConfirmDeleteSfId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (semifinals.length > 0 && !semifinals.some((s) => s.id === activeSfId)) {
      setActiveSfId(semifinals[0].id);
    } else if (semifinals.length === 0 && activeSfId) {
      setActiveSfId('');
    }
  }, [semifinals, activeSfId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const activeSemifinal = useMemo(
    () => semifinals.find((s) => s.id === activeSfId) || semifinals[0] || null,
    [semifinals, activeSfId]
  );

  const finalRowByCode = useMemo(() => {
    const map = new Map<string, EditableRow>();
    for (const r of rows) {
      const code = (r.code || '').trim().toUpperCase();
      if (code && code !== 'XX' && !map.has(code)) {
        map.set(code, r);
      }
    }
    return map;
  }, [rows]);

  const filteredCatalog = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    const list = COUNTRY_LOOKUP.filter((c) => {
      if (!q) return true;
      return (
        c.uk.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });
    return list;
  }, [countrySearch]);

  // ---------- Grand Final Standings Actions ----------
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

  // ---------- Semi-finals Actions ----------
  const handleCreateSemifinal = (preset?: { idPrefix: string; title: string; qualifiersCount: number }) => {
    if (semifinals.length >= 8) {
      notify('info', 'Ліміт етапів', 'Максимум 8 півфіналів або відбіркових етапів в одному сезоні.');
      return;
    }
    const baseNum = semifinals.length + 1;
    const rawTitle = preset ? preset.title : `Півфінал ${baseNum}`;
    let finalTitle = rawTitle;
    let suffix = 2;
    while (semifinals.some((s) => s.title.toLowerCase() === finalTitle.toLowerCase())) {
      finalTitle = `${rawTitle} (${suffix})`;
      suffix += 1;
    }
    let id = preset
      ? `${preset.idPrefix}_${Date.now().toString(36).slice(-4)}`
      : `sf_${baseNum}_${Date.now().toString(36).slice(-4)}`;
    while (semifinals.some((s) => s.id === id)) {
      id = `${id}_x`;
    }
    const nextStage: ArchiveSemifinal = {
      id,
      title: finalTitle,
      qualifiersCount: preset ? preset.qualifiersCount : 10,
      entries: [],
    };
    setSemifinals((prev) => [...prev, nextStage]);
    setActiveSfId(id);
    setPickerOpen(true);
    setConfirmDeleteSfId(null);
  };

  const updateActiveSemifinal = (updater: (sf: ArchiveSemifinal) => ArchiveSemifinal) => {
    if (!activeSemifinal) return;
    const targetId = activeSemifinal.id;
    setSemifinals((prev) => prev.map((sf) => (sf.id === targetId ? updater(sf) : sf)));
  };

  const handleDeleteSemifinal = (id: string) => {
    setSemifinals((prev) => prev.filter((sf) => sf.id !== id));
    setConfirmDeleteSfId(null);
  };

  const makeEntryFromCountry = (
    codeRaw: string,
    nameUkRaw: string,
    nameEnRaw: string,
    nextRank: number
  ): ArchiveSemifinalEntry => {
    const code = codeRaw.toUpperCase();
    const fromFinal = finalRowByCode.get(code);
    return {
      rank: nextRank,
      countryId: code !== 'XX' ? code.toLowerCase() : 'xx',
      code,
      nameUk: nameUkRaw,
      nameEn: nameEnRaw,
      artist: fromFinal?.artist || '',
      songTitle: fromFinal?.songTitle || '',
      juryPoints: 0,
      telePoints: 0,
      totalPoints: 0,
      qualified: Boolean(fromFinal),
    };
  };

  const handleToggleCatalogCountry = (c: (typeof COUNTRY_LOOKUP)[number]) => {
    if (!activeSemifinal) return;
    const exists = activeSemifinal.entries.some((e) => e.code.toUpperCase() === c.code);
    if (exists) {
      updateActiveSemifinal((sf) => ({
        ...sf,
        entries: sf.entries.filter((e) => e.code.toUpperCase() !== c.code),
      }));
      return;
    }
    if (activeSemifinal.entries.length >= 60) {
      notify('info', 'Ліміт', 'Максимум 60 учасників у одному півфіналі.');
      return;
    }
    updateActiveSemifinal((sf) => {
      const nextRank = sf.entries.reduce((m, r) => Math.max(m, r.rank), 0) + 1;
      return {
        ...sf,
        entries: [...sf.entries, makeEntryFromCountry(c.code, c.uk, c.en, nextRank)],
      };
    });
  };

  const handleImportFinalistsIntoSemifinal = () => {
    if (!activeSemifinal || rows.length === 0) return;
    let added = 0;
    updateActiveSemifinal((sf) => {
      const existingCodes = new Set(sf.entries.map((e) => e.code.toUpperCase()));
      const additions: ArchiveSemifinalEntry[] = [];
      let nextRank = sf.entries.reduce((m, r) => Math.max(m, r.rank), 0) + 1;
      for (const r of rows) {
        if (sf.entries.length + additions.length >= 60) break;
        const code = (r.code || '').toUpperCase();
        if (!code || code === 'XX' || existingCodes.has(code)) continue;
        existingCodes.add(code);
        additions.push({
          rank: nextRank++,
          countryId: code.toLowerCase(),
          code,
          nameUk: r.nameUk,
          nameEn: r.nameEn,
          artist: r.artist,
          songTitle: r.songTitle,
          juryPoints: 0,
          telePoints: 0,
          totalPoints: 0,
          qualified: true,
        });
        added += 1;
      }
      return {
        ...sf,
        entries: [...sf.entries, ...additions],
      };
    });
    if (added > 0) {
      notify('success', 'Додано фіналістів', `Додано ${added} країн із таблиці фіналу.`);
    } else {
      notify('info', 'Усі вже в списку', 'Усі фіналісти вже додані до цього півфіналу.');
    }
  };

  const handleAddSfManualRow = () => {
    if (!activeSemifinal) return;
    if (activeSemifinal.entries.length >= 60) {
      notify('info', 'Ліміт', 'Максимум 60 учасників у одному півфіналі.');
      return;
    }
    updateActiveSemifinal((sf) => {
      const nextRank = sf.entries.reduce((m, r) => Math.max(m, r.rank), 0) + 1;
      return {
        ...sf,
        entries: [...sf.entries, makeEntryFromCountry('UA', 'Україна', 'Ukraine', nextRank)],
      };
    });
  };

  const updateSfEntry = (idx: number, patch: Partial<ArchiveSemifinalEntry>) => {
    updateActiveSemifinal((sf) => ({
      ...sf,
      entries: sf.entries.map((row, i) => {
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
            const fromFinal = finalRowByCode.get(match.code);
            if (fromFinal) {
              if (!next.artist) next.artist = fromFinal.artist;
              if (!next.songTitle) next.songTitle = fromFinal.songTitle;
            }
          }
        }
        return next;
      }),
    }));
  };

  const handleRemoveSfEntry = (idx: number) => {
    updateActiveSemifinal((sf) => ({
      ...sf,
      entries: sf.entries.filter((_, i) => i !== idx),
    }));
  };

  const handleSfSortByRank = () => {
    updateActiveSemifinal((sf) => ({
      ...sf,
      entries: [...sf.entries].sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints),
    }));
  };

  const handleSfAutoRankByPoints = () => {
    updateActiveSemifinal((sf) => {
      const sorted = [...sf.entries].sort((a, b) => b.totalPoints - a.totalPoints);
      const limit = sf.qualifiersCount;
      return {
        ...sf,
        entries: sorted.map((r, idx) => ({
          ...r,
          rank: idx + 1,
          qualified: limit > 0 ? idx < limit : r.qualified,
        })),
      };
    });
  };

  const handleSfMarkTopQualifiers = () => {
    if (!activeSemifinal) return;
    const limit = Math.max(0, activeSemifinal.qualifiersCount);
    updateActiveSemifinal((sf) => {
      const sorted = [...sf.entries].sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints);
      return {
        ...sf,
        entries: sorted.map((r, idx) => ({
          ...r,
          qualified: idx < limit,
        })),
      };
    });
  };

  // ---------- Save Whole Season (Final + Semi-finals) ----------
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('validation', 'Перевірте дані', 'Вкажіть назву сезону.');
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
        const code =
          resolved.code !== 'XX'
            ? resolved.code
            : row.code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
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

      const normalizedSemifinals: ArchiveSemifinal[] = semifinals.map((sf) => ({
        id: sf.id,
        title: sf.title.trim() || 'Півфінал',
        qualifiersCount: Math.max(0, Math.min(60, Math.round(Number(sf.qualifiersCount) || 0))),
        entries: [...sf.entries]
          .map((row) => {
            const resolved = resolveCountryEntry({
              code: row.code,
              nameUk: row.nameUk,
              nameEn: row.nameEn,
            });
            const code =
              resolved.code !== 'XX'
                ? resolved.code
                : row.code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
            return {
              ...row,
              code,
              countryId: code !== 'XX' ? code.toLowerCase() : row.countryId || 'xx',
              nameUk: resolved.code !== 'XX' ? resolved.uk : row.nameUk || 'Учасник',
              nameEn: resolved.code !== 'XX' ? resolved.en : row.nameEn || 'Entry',
            };
          })
          .sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints),
      }));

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
          semifinals: normalizedSemifinals,
          juryBallotsCount,
          teleBallotsCount,
          public: isPublic,
          ...(parsedOrder !== undefined ? { sortOrder: parsedOrder } : {}),
        });
        await onCreated?.(newId);
        notify(
          'success',
          'Сезон створено',
          'Новий сезон із результатами та півфіналами додано в архів, аналітику та на карту.'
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
          semifinals: normalizedSemifinals,
          juryBallotsCount,
          teleBallotsCount,
          public: isPublic,
          ...(parsedOrder !== undefined ? { sortOrder: parsedOrder } : {}),
        });
        await onSaved?.({ contestDate: cleanDate });
        notify(
          'success',
          'Сезон збережено',
          'Фінал, півфінали, учасники й бали автоматично оновилися в архіві та аналітиці.'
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

  const activeSfCodes = new Set(
    (activeSemifinal?.entries || []).map((e) => e.code.toUpperCase())
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="sv-modal-card w-full max-w-6xl max-h-[93vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--border)] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)] flex items-center gap-2 truncate">
              <Trophy className="w-5 h-5 text-[var(--gold)] shrink-0" />
              <span className="truncate">
                {isCreate
                  ? 'Новий архівний сезон із результатами'
                  : `Редагувати сезон: ${archive.title}`}
              </span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Додавайте результати фіналу та будь-яких півфіналів сезону. Переможець береться з 1-го місця фіналу.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto min-scroll p-4 sm:p-5 space-y-5">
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

          {/* Segmented Stage Switch: Final vs Semi-Finals */}
          <div className="border-t border-[var(--border)] pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
              <button
                type="button"
                onClick={() => setEditorTab('final')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  editorTab === 'final'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Фінал ({rows.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorTab('semifinals')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  editorTab === 'semifinals'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Півфінали ({semifinals.length})</span>
              </button>
            </div>

            {editorTab === 'final' ? (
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
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {SEMIFINAL_PRESETS.map((preset) => (
                  <button
                    key={preset.idPrefix}
                    type="button"
                    onClick={() => handleCreateSemifinal(preset)}
                    className="min-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>{preset.title}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleCreateSemifinal()}
                  className="min-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Свій етап</span>
                </button>
              </div>
            )}
          </div>

          {editorTab === 'final' ? (
            rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
                У фіналі цього сезону поки немає учасників. Натисніть «Додати учасника».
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
            )
          ) : (
            <div className="space-y-4">
              {semifinals.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center space-y-2">
                  <Sparkles className="w-7 h-7 mx-auto text-[var(--accent)] opacity-75" />
                  <p className="text-sm font-bold text-[var(--ink)]">
                    Півфіналів для цього сезону ще немає
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] max-w-lg mx-auto">
                    Натисніть «Півфінал 1», «Півфінал 2», «Другий шанс» або «Свій етап» вище, щоб вказати які країни змагалися у відборі та їхні бали.
                  </p>
                </div>
              ) : (
                <>
                  {/* Stage tabs selector */}
                  <div className="flex flex-wrap items-center gap-2">
                    {semifinals.map((sf) => {
                      const active = sf.id === activeSemifinal?.id;
                      return (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => {
                            setActiveSfId(sf.id);
                            setConfirmDeleteSfId(null);
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent)]/14 text-[var(--ink)]'
                              : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <span>{sf.title}</span>
                          <span className="font-tabular text-[11px] opacity-75">
                            ({sf.entries.length})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeSemifinal && (
                    <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4">
                      {/* Stage settings & delete */}
                      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-3 border-b border-[var(--border)]">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                          <label className="block space-y-1 text-xs">
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              Назва етапу
                            </span>
                            <input
                              value={activeSemifinal.title}
                              maxLength={80}
                              onChange={(e) =>
                                updateActiveSemifinal((sf) => ({ ...sf, title: e.target.value }))
                              }
                              className="min-input w-full px-3 py-2 text-sm"
                              placeholder="Півфінал 1"
                            />
                          </label>
                          <label className="block space-y-1 text-xs">
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              Скільки проходять далі (топ-N)
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={activeSemifinal.qualifiersCount}
                              onChange={(e) =>
                                updateActiveSemifinal((sf) => ({
                                  ...sf,
                                  qualifiersCount: Math.max(
                                    0,
                                    Math.min(60, Number(e.target.value) || 0)
                                  ),
                                }))
                              }
                              className="min-input w-full px-3 py-2 text-sm font-tabular"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {confirmDeleteSfId === activeSemifinal.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteSemifinal(activeSemifinal.id)}
                                className="min-btn-danger px-3 py-2 text-xs font-bold cursor-pointer"
                              >
                                Точно видалити етап?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSfId(null)}
                                className="min-btn-secondary px-2.5 py-2 text-xs cursor-pointer"
                              >
                                Скасувати
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSfId(activeSemifinal.id)}
                              className="min-btn-danger inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Видалити етап</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Toolbar for active semi-final */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-[var(--ink-secondary)] font-tabular">
                          Учасників у етапі: {activeSemifinal.entries.length}/60 · Проходять:{' '}
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            {activeSemifinal.entries.filter((e) => e.qualified).length}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPickerOpen((v) => !v)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer rounded-xl border font-semibold transition-colors ${
                              pickerOpen
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'min-btn-secondary'
                            }`}
                          >
                            <ListChecks className="w-3.5 h-3.5" />
                            <span>{pickerOpen ? 'Сховати вибір країн' : 'Швидкий вибір країн'}</span>
                          </button>
                          {rows.length > 0 && (
                            <button
                              type="button"
                              onClick={handleImportFinalistsIntoSemifinal}
                              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                              <span>Підтягнути фіналістів</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleSfSortByRank}
                            className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                            <span>За місцем</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSfAutoRankByPoints}
                            className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Авто-місця за балами</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSfMarkTopQualifiers}
                            className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Позначити ТОП-{activeSemifinal.qualifiersCount}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleAddSfManualRow}
                            className="min-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Додати рядок</span>
                          </button>
                        </div>
                      </div>

                      {/* Fast Country Picker */}
                      {pickerOpen && (
                        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--ink)]">
                              Оберіть країни для «{activeSemifinal.title}» (артист і пісня фіналістів підтягнуться автоматично)
                            </span>
                            <div className="relative w-full sm:w-64">
                              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="search"
                                value={countrySearch}
                                onChange={(e) => setCountrySearch(e.target.value)}
                                placeholder="Пошук країни або коду..."
                                className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="max-h-52 overflow-y-auto min-scroll grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 pr-1">
                            {filteredCatalog.map((c) => {
                              const selected = activeSfCodes.has(c.code);
                              const isFinalist = finalRowByCode.has(c.code);
                              return (
                                <button
                                  key={c.code}
                                  type="button"
                                  onClick={() => handleToggleCatalogCountry(c)}
                                  className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[var(--accent)] bg-[var(--accent)]/14 text-[var(--ink)] font-bold'
                                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    <CountryFlag code={c.code} size="sm" />
                                    <span className="truncate">{c.uk}</span>
                                  </span>
                                  <span className="shrink-0 flex items-center gap-1">
                                    {isFinalist && (
                                      <span
                                        className="text-[10px] font-bold text-amber-600 dark:text-amber-400"
                                        title="Учасник фіналу"
                                      >
                                        Ф
                                      </span>
                                    )}
                                    {selected && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Editable semi-final entries table */}
                      {activeSemifinal.entries.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
                          У цьому етапі поки немає країн. Відкрийте «Швидкий вибір країн» або натисніть «Додати рядок».
                        </div>
                      ) : (
                        <div className="overflow-x-auto min-scroll rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                          <table className="w-full text-left border-collapse text-xs min-w-[920px]">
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
                                <th className="py-2.5 px-2 w-28 text-center">Статус</th>
                                <th className="py-2.5 px-2 w-10" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)]">
                              {activeSemifinal.entries.map((row, idx) => (
                                <tr
                                  key={`${activeSemifinal.id}_${idx}`}
                                  className={
                                    row.qualified
                                      ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                                      : 'hover:bg-[var(--surface-hover)]'
                                  }
                                >
                                  <td className="p-1.5">
                                    <input
                                      type="number"
                                      min={1}
                                      max={200}
                                      value={row.rank}
                                      onChange={(e) =>
                                        updateSfEntry(idx, {
                                          rank: Math.max(1, Number(e.target.value) || 1),
                                        })
                                      }
                                      className="min-input w-full px-2 py-1.5 text-xs font-tabular font-bold text-center"
                                      aria-label="Місце в півфіналі"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <CountryFlag code={row.code} size="sm" />
                                      <input
                                        value={row.code}
                                        onChange={(e) => updateSfEntry(idx, { code: e.target.value })}
                                        className="min-input w-12 px-1.5 py-1.5 text-[11px] font-mono uppercase text-center"
                                        maxLength={4}
                                        aria-label="Код країни"
                                      />
                                    </div>
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      value={row.nameUk}
                                      onChange={(e) => updateSfEntry(idx, { nameUk: e.target.value })}
                                      className="min-input w-full px-2 py-1.5 text-xs"
                                      placeholder="Назва країни"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      value={row.artist}
                                      onChange={(e) => updateSfEntry(idx, { artist: e.target.value })}
                                      className="min-input w-full px-2 py-1.5 text-xs"
                                      placeholder="Артист"
                                    />
                                  </td>
                                  <td className="p-1.5">
                                    <input
                                      value={row.songTitle}
                                      onChange={(e) =>
                                        updateSfEntry(idx, { songTitle: e.target.value })
                                      }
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
                                        updateSfEntry(idx, {
                                          juryPoints: j,
                                          totalPoints: j + row.telePoints,
                                        });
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
                                        updateSfEntry(idx, {
                                          telePoints: t,
                                          totalPoints: row.juryPoints + t,
                                        });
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
                                        updateSfEntry(idx, {
                                          totalPoints: Math.max(0, Number(e.target.value) || 0),
                                        })
                                      }
                                      className="min-input w-full px-2 py-1.5 text-xs font-tabular font-bold text-right"
                                      aria-label="Разом балів"
                                    />
                                  </td>
                                  <td className="p-1.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSfEntry(idx, { qualified: !row.qualified })
                                      }
                                      className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer w-full ${
                                        row.qualified
                                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                          : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                                      }`}
                                    >
                                      {row.qualified ? (
                                        <>
                                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                          <span>Пройшла</span>
                                        </>
                                      ) : (
                                        <>
                                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                                          <span>Вибула</span>
                                        </>
                                      )}
                                    </button>
                                  </td>
                                  <td className="p-1.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSfEntry(idx)}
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
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3.5 border-t border-[var(--border)] shrink-0 bg-[var(--surface-muted)]">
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
            {saving ? 'Збереження...' : 'Зберегти сезон і етапи'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
