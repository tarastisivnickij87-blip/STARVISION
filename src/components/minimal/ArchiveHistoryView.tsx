import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Download,
  ListOrdered,
  MapPin,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  deleteArchive,
  deleteContestHistory,
  repairAllArchivesAndCountries,
  saveContestHistory,
  saveSeasonsOrder,
} from '../../lib/firestoreService';
import { SeasonDesignBanner } from './ArchiveDesignTab';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';
import {
  computeFirestoreLeaderboard,
  ContestHistoryRecord,
  FirestoreArchive,
  formatTimestamp,
} from '../../lib/firestoreTypes';
import { compareSeasons, extractSeasonNumber } from '../../lib/seasonOrder';
import { exportStandingsToPng } from '../../lib/exportVotingMatrixPng';
import { extractBannerThemeFromImage, getCachedBannerTheme } from '../../lib/themes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

interface ArchiveHistoryViewProps {
  initialArchiveId?: string | null;
  onClearInitialArchive?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface UnifiedEdition {
  key: string;
  archive?: FirestoreArchive;
  history?: ContestHistoryRecord;
  year: string;
  title: string;
  edition: string;
  slogan: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  stages: string;
  brandingNotes: string;
  trophyTitle: string;
  keyMoments: string;
  participantsSummary: string;
  sortOrder?: number;
}

const EMPTY_FORM = {
  id: '',
  archiveId: '',
  contestName: '',
  edition: '',
  year: '',
  slogan: '',
  hostCity: '',
  hostCountry: '',
  hostCountryCode: '',
  stages: '',
  brandingNotes: '',
  trophyTitle: '',
  keyMoments: '',
  participantsSummary: '',
  public: true,
  sortOrder: undefined as number | undefined,
};

export function ArchiveHistoryView({
  initialArchiveId,
  onClearInitialArchive,
  notify,
}: ArchiveHistoryViewProps) {
  const {
    isAdmin,
    config,
    countries,
    juryVotes,
    teleVotes,
    archives,
    contestHistories,
    countryHistories,
    setSeasonBannerTheme,
  } = useFirebase();

  const [selectedEditionKey, setSelectedEditionKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);
  const [creatingArchiveMeta, setCreatingArchiveMeta] = useState<{
    linkHistory?: ContestHistoryRecord;
    title?: string;
    contestName?: string;
    contestYear?: string;
    hostCity?: string;
    hostCountry?: string;
  } | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<string | null>(null);

  const currentStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  // Merge real Firestore archives with extended contestHistory metadata
  const editions = useMemo<UnifiedEdition[]>(() => {
    const usedArchiveIds = new Set<string>();
    const list: UnifiedEdition[] = [];

    for (const hist of contestHistories) {
      const linked = hist.archiveId
        ? archives.find((a) => a.id === hist.archiveId)
        : undefined;
      if (linked) usedArchiveIds.add(linked.id);
      list.push({
        key: `h_${hist.id}`,
        history: hist,
        archive: linked,
        year: hist.year || linked?.contestYear || '',
        title: hist.contestName || linked?.title || 'STAR VISION',
        edition: hist.edition,
        slogan: hist.slogan,
        hostCity: hist.hostCity || linked?.hostCity || '',
        hostCountry: hist.hostCountry || linked?.hostCountry || '',
        hostCountryCode: hist.hostCountryCode,
        stages: hist.stages,
        brandingNotes: hist.brandingNotes,
        trophyTitle: hist.trophyTitle,
        keyMoments: hist.keyMoments,
        participantsSummary: hist.participantsSummary,
        sortOrder:
          typeof hist.sortOrder === 'number' && hist.sortOrder > 0
            ? hist.sortOrder
            : linked?.sortOrder,
      });
    }

    for (const arch of archives) {
      if (usedArchiveIds.has(arch.id)) continue;
      list.push({
        key: `a_${arch.id}`,
        archive: arch,
        year: arch.contestYear,
        title: arch.title || arch.contestName,
        edition: '',
        slogan: '',
        hostCity: arch.hostCity,
        hostCountry: arch.hostCountry,
        hostCountryCode: '',
        stages: '',
        brandingNotes: '',
        trophyTitle: '',
        keyMoments: '',
        participantsSummary: `${arch.standings.length} учасників`,
        sortOrder: arch.sortOrder,
      });
    }

    return list.sort((a, b) =>
      compareSeasons(
        {
          sortOrder: a.sortOrder,
          edition: a.edition,
          title: a.title,
          year: a.year,
          archivedAt: a.archive?.archivedAt,
        },
        {
          sortOrder: b.sortOrder,
          edition: b.edition,
          title: b.title,
          year: b.year,
          archivedAt: b.archive?.archivedAt,
        }
      )
    );
  }, [archives, contestHistories]);

  useEffect(() => {
    if (!initialArchiveId) return;
    const match = editions.find((e) => e.archive?.id === initialArchiveId);
    if (match) {
      setSelectedEditionKey(match.key);
      onClearInitialArchive?.();
    }
  }, [initialArchiveId, editions, onClearInitialArchive]);

  const selectedEdition = useMemo(
    () => (selectedEditionKey ? editions.find((e) => e.key === selectedEditionKey) || null : null),
    [selectedEditionKey, editions]
  );

  const activeBannerUrl = selectedEdition?.archive?.designImageUrl?.trim() || '';

  useEffect(() => {
    if (!selectedEditionKey || !activeBannerUrl) {
      setSeasonBannerTheme(null);
      return;
    }
    const cached = getCachedBannerTheme(activeBannerUrl);
    if (cached !== undefined) {
      setSeasonBannerTheme(cached);
      return () => setSeasonBannerTheme(null);
    }
    let cancelled = false;
    // Defer image pixel sampling slightly so the season page paints instantly with zero freeze
    const timer = window.setTimeout(() => {
      extractBannerThemeFromImage(activeBannerUrl).then((extracted) => {
        if (!cancelled) {
          setSeasonBannerTheme(extracted);
        }
      });
    }, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setSeasonBannerTheme(null);
    };
  }, [selectedEditionKey, activeBannerUrl, setSeasonBannerTheme]);

  const openEditionPage = (key: string) => {
    setSelectedEditionKey(key);
    window.scrollTo(0, 0);
  };

  const persistOrderedEditions = async (ordered: UnifiedEdition[], successMsg: string) => {
    setReordering(true);
    try {
      await saveSeasonsOrder(
        ordered.map((ed, i) => ({
          archiveId: ed.archive?.id,
          historyId: ed.history?.id,
          sortOrder: i + 1,
        }))
      );
      notify('success', 'Порядок збережено', successMsg);
    } catch (err) {
      notify(
        'error',
        'Помилка сортування',
        err instanceof Error ? err.message : 'Не вдалося оновити порядок сезонів.'
      );
    } finally {
      setReordering(false);
    }
  };

  const moveEdition = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= editions.length || reordering) return;
    const next = [...editions];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await persistOrderedEditions(next, `«${moved.title}» переміщено на позицію #${target + 1}.`);
  };

  const autoOrderOneToNine = async () => {
    if (editions.length < 2 || reordering) return;
    const next = [...editions].sort((a, b) => {
      const aNum = extractSeasonNumber(a.edition, a.title);
      const bNum = extractSeasonNumber(b.edition, b.title);
      if (aNum !== null && bNum !== null && aNum !== bNum) return aNum - bNum;
      if (aNum !== null && bNum === null) return -1;
      if (bNum !== null && aNum === null) return 1;
      const aTime = a.archive?.archivedAt?.toMillis?.() ?? 0;
      const bTime = b.archive?.archivedAt?.toMillis?.() ?? 0;
      if (aTime > 0 && bTime > 0 && aTime !== bTime) return aTime - bTime;
      return a.title.localeCompare(b.title, 'uk', { numeric: true });
    });
    await persistOrderedEditions(next, 'Усі сезони упорядковано від першого до останнього.');
  };

  const filteredEditions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editions.filter((ed) => {
      if (!q) return true;
      return (
        ed.title.toLowerCase().includes(q) ||
        ed.slogan.toLowerCase().includes(q) ||
        ed.hostCity.toLowerCase().includes(q) ||
        ed.hostCountry.toLowerCase().includes(q) ||
        ed.keyMoments.toLowerCase().includes(q) ||
        ed.archive?.winnerNameUk.toLowerCase().includes(q) ||
        ed.archive?.winnerArtist.toLowerCase().includes(q) ||
        ed.archive?.standings.some(
          (s) =>
            s.nameUk.toLowerCase().includes(q) ||
            s.artist.toLowerCase().includes(q) ||
            s.songTitle.toLowerCase().includes(q)
        )
      );
    });
  }, [editions, search]);

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      contestName: config.contestName,
      year: '',
      hostCity: config.hostCity,
      hostCountry: config.hostCountry,
      hostCountryCode: config.hostCountryCode,
    });
    setFormOpen(true);
  };

  const openEdit = (ed: UnifiedEdition) => {
    setForm({
      id: ed.history?.id || '',
      archiveId: ed.history?.archiveId || ed.archive?.id || '',
      contestName: ed.title,
      edition: ed.edition,
      year: ed.year,
      slogan: ed.slogan,
      hostCity: ed.hostCity,
      hostCountry: ed.hostCountry,
      hostCountryCode: ed.hostCountryCode,
      stages: ed.stages,
      brandingNotes: ed.brandingNotes,
      trophyTitle: ed.trophyTitle,
      keyMoments: ed.keyMoments,
      participantsSummary: ed.participantsSummary,
      public: ed.history ? ed.history.public : true,
      sortOrder: ed.sortOrder,
    });
    setFormOpen(true);
  };

  const handleExportEditionPng = async (ed: UnifiedEdition) => {
    const standings = ed.archive?.standings || [];
    if (standings.length === 0) {
      notify('info', 'Немає результатів', 'Додайте таблицю результатів цього сезону, щоб зробити PNG.');
      return;
    }
    setExportingKey(ed.key);
    try {
      const sortedRows = [...standings].sort((a, b) => a.rank - b.rank);
      const subtitleParts = [
        ed.edition,
        [ed.hostCity, ed.hostCountry].filter(Boolean).join(', '),
        ed.slogan ? `«${ed.slogan}»` : '',
      ].filter(Boolean);
      const seasonNum = extractSeasonNumber(ed.title) ?? extractSeasonNumber(ed.edition);
      const slugBase = seasonNum !== null ? `season-${seasonNum}` : ed.archive?.id.slice(0, 10) || 'season';

      const filename = await exportStandingsToPng({
        title: ed.title,
        subtitle: subtitleParts.join(' · ') || 'Підсумкові результати конкурсу',
        rows: sortedRows.map((row) => ({
          rank: row.rank,
          code: row.code,
          nameUk: row.nameUk,
          artist: row.artist || '',
          songTitle: row.songTitle || '',
          juryPoints: row.juryPoints,
          telePoints: row.telePoints,
          totalPoints: row.totalPoints,
        })),
        focusMetric: 'total',
        filenameSlug: `starvision-${slugBase}`,
        footerText: config.footerText || config.mainTitle || 'STAR VISION',
      });
      notify('success', 'PNG збережено', `Файл ${filename} завантажено.`);
    } catch (err) {
      notify(
        'error',
        'Помилка експорту PNG',
        err instanceof Error ? err.message : 'Не вдалося сформувати зображення.'
      );
    } finally {
      setExportingKey(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.contestName.trim()) {
      notify('validation', 'Заповніть обов’язкові поля', 'Вкажіть назву конкурсу.');
      return;
    }
    setSaving(true);
    try {
      await saveContestHistory({
        id: form.id || undefined,
        archiveId: form.archiveId,
        contestName: form.contestName,
        edition: form.edition,
        year: form.year,
        slogan: form.slogan,
        hostCity: form.hostCity,
        hostCountry: form.hostCountry,
        hostCountryCode: form.hostCountryCode,
        stages: form.stages,
        brandingNotes: form.brandingNotes,
        trophyTitle: form.trophyTitle,
        keyMoments: form.keyMoments,
        participantsSummary: form.participantsSummary,
        public: form.public,
        ...(typeof form.sortOrder === 'number' ? { sortOrder: form.sortOrder } : {}),
      });
      notify('success', 'Конкурс збережено', `Випуск «${form.contestName}» оновлено.`);
      setFormOpen(false);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {selectedEdition ? (
        <div className="space-y-6 sv-enter">
          {/* Top Back Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedEditionKey(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Назад до конкурсів</span>
            </button>

            <div className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedEditionKey(null)}
                className="hover:text-[var(--accent)] cursor-pointer"
              >
                Конкурси
              </button>
              <span>/</span>
              <span className="font-semibold text-[var(--ink)]">{selectedEdition.title}</span>
            </div>
          </div>

          {/* Dedicated Season Hero Card with Design Banner on Top */}
          <section className="min-card overflow-hidden">
            {selectedEdition.archive && (
              <SeasonDesignBanner
                archive={selectedEdition.archive}
                isAdmin={isAdmin}
                notify={notify}
              />
            )}

            <div className="p-5 sm:p-7 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                {(selectedEdition.edition || selectedEdition.hostCity || selectedEdition.hostCountry) && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                    {selectedEdition.edition && (
                      <span className="font-semibold text-[var(--accent)]">{selectedEdition.edition}</span>
                    )}
                    {selectedEdition.edition && (selectedEdition.hostCity || selectedEdition.hostCountry) && (
                      <span>·</span>
                    )}
                    {(selectedEdition.hostCity || selectedEdition.hostCountry) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {selectedEdition.hostCity}
                        {selectedEdition.hostCity && selectedEdition.hostCountry ? ', ' : ''}
                        {selectedEdition.hostCountry}
                      </span>
                    )}
                  </div>
                )}

                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
                  {selectedEdition.title}
                </h1>

                {selectedEdition.slogan && (
                  <p className="text-sm italic text-[var(--ink-secondary)]">
                    «{selectedEdition.slogan}»
                  </p>
                )}
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedEdition.archive && (
                    <button
                      type="button"
                      onClick={() => setEditingArchive(selectedEdition.archive!)}
                      className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                    >
                      <ListOrdered className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Учасники й місця</span>
                    </button>
                  )}
                  {!selectedEdition.archive && selectedEdition.history && (
                    <button
                      type="button"
                      onClick={() =>
                        setCreatingArchiveMeta({
                          linkHistory: selectedEdition.history,
                          title: selectedEdition.title,
                          contestName: selectedEdition.title,
                          contestYear: '',
                          hostCity: selectedEdition.hostCity,
                          hostCountry: selectedEdition.hostCountry,
                        })
                      }
                      className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>Додати результати</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(selectedEdition)}
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Опис</span>
                  </button>
                  {selectedEdition.archive && (
                    confirmDeleteArchiveId === selectedEdition.archive.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteArchive(selectedEdition.archive!.id);
                              setConfirmDeleteArchiveId(null);
                              if (!selectedEdition.history) setSelectedEditionKey(null);
                              notify(
                                'success',
                                'Видалено',
                                `Сезон «${selectedEdition.archive!.title}» видалено з архіву.`
                              );
                            } catch (err) {
                              notify(
                                'error',
                                'Помилка',
                                err instanceof Error ? err.message : 'Не вдалося видалити сезон.'
                              );
                            }
                          }}
                          className="min-btn-danger px-2.5 py-2 text-xs cursor-pointer"
                        >
                          Точно видалити?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteArchiveId(null)}
                          className="min-btn-secondary px-2 py-2 text-xs cursor-pointer"
                          aria-label="Скасувати видалення"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteArchiveId(selectedEdition.archive!.id)}
                        className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-2 text-xs cursor-pointer"
                        title="Видалити сезон з архіву"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                  {selectedEdition.history && !selectedEdition.archive && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteContestHistory(selectedEdition.history!.id);
                          setSelectedEditionKey(null);
                          notify('success', 'Видалено', 'Запис історії видалено.');
                        } catch (err) {
                          notify(
                            'error',
                            'Помилка',
                            err instanceof Error ? err.message : 'Не вдалося видалити запис історії.'
                          );
                        }
                      }}
                      className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-2 text-xs cursor-pointer"
                      title="Видалити метадані"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {selectedEdition.archive && selectedEdition.archive.winnerNameUk && (
              <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center gap-2.5 text-sm text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                  <Trophy className="w-4 h-4 text-[var(--gold)]" />
                  Переможець:
                </span>
                <CountryFlag code={selectedEdition.archive.winnerCode} size="sm" />
                <span className="font-bold text-[var(--ink)]">
                  {selectedEdition.archive.winnerNameUk}
                </span>
                <span>
                  — {selectedEdition.archive.winnerArtist} («{selectedEdition.archive.winnerSong}»)
                </span>
                <span className="font-tabular font-extrabold text-[var(--accent)]">
                  {selectedEdition.archive.winnerTotalPoints} б.
                </span>
              </div>
            )}
            </div>
          </section>

          <div className="space-y-6">
              {/* Metadata Grid */}
              {(selectedEdition.stages ||
                selectedEdition.brandingNotes ||
                selectedEdition.trophyTitle ||
                selectedEdition.keyMoments ||
                selectedEdition.participantsSummary) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {selectedEdition.stages && (
                    <div className="min-card p-5 space-y-1.5">
                      <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                        Етапи конкурсу
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                        {selectedEdition.stages}
                      </p>
                    </div>
                  )}
                  {selectedEdition.trophyTitle && (
                    <div className="min-card p-5 space-y-1.5">
                      <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-[var(--accent)]" />
                        Трофей / нагорода
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--ink)]">
                        {selectedEdition.trophyTitle}
                      </p>
                    </div>
                  )}
                  {selectedEdition.brandingNotes && (
                    <div className="min-card p-5 space-y-1.5">
                      <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
                        Візуальний стиль та брендинг
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                        {selectedEdition.brandingNotes}
                      </p>
                    </div>
                  )}
                  {selectedEdition.participantsSummary && (
                    <div className="min-card p-5 space-y-1.5">
                      <div className="text-xs font-bold text-[var(--ink-muted)]">Учасники</div>
                      <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                        {selectedEdition.participantsSummary}
                      </p>
                    </div>
                  )}
                  {selectedEdition.keyMoments && (
                    <div className="md:col-span-2 min-card p-5 space-y-1.5">
                      <div className="text-xs font-bold text-[var(--ink-muted)]">
                        Ключові моменти
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap leading-relaxed">
                        {selectedEdition.keyMoments}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Full Archived Standings Table */}
              {selectedEdition.archive && selectedEdition.archive.standings.length > 0 ? (
                <section className="min-card overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="font-display font-bold text-base text-[var(--ink)]">
                      Підсумкова таблиця балів
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-tabular">
                        Бюлетенів журі: {selectedEdition.archive.juryBallotsCount} · Телеголосів:{' '}
                        {selectedEdition.archive.teleBallotsCount} · Збережено:{' '}
                        {formatTimestamp(selectedEdition.archive.archivedAt)}
                      </span>
                      <button
                        type="button"
                        disabled={exportingKey === selectedEdition.key}
                        onClick={() => handleExportEditionPng(selectedEdition)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>
                          {exportingKey === selectedEdition.key ? 'Створення PNG...' : 'Зробити PNG'}
                        </span>
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingArchive(selectedEdition.archive!)}
                          className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Редагувати таблицю та місця</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto min-scroll">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs text-[var(--ink-muted)]">
                          <th className="py-3 px-4 w-12">№</th>
                          <th className="py-3 px-4">Країна</th>
                          <th className="py-3 px-4">Артист · Пісня</th>
                          <th className="py-3 px-4 text-right">Журі</th>
                          <th className="py-3 px-4 text-right">Глядачі</th>
                          <th className="py-3 px-4 text-right">Разом</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {selectedEdition.archive.standings.map((row, idx) => (
                          <tr
                            key={`${selectedEdition.key}_${row.countryId}_${row.rank}_${idx}`}
                            className="hover:bg-[var(--surface-hover)] transition-colors"
                          >
                            <td className="py-2.5 px-4 font-tabular font-bold text-xs">
                              {row.rank}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                                <CountryFlag code={row.code} size="sm" />
                                <span>{row.nameUk}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-[var(--ink-secondary)]">
                              <span className="text-[var(--ink)] font-medium">{row.artist}</span>{' '}
                              · «{row.songTitle}»
                            </td>
                            <td className="py-2.5 px-4 text-right font-tabular text-xs">
                              {row.juryPoints}
                            </td>
                            <td className="py-2.5 px-4 text-right font-tabular text-xs">
                              {row.telePoints}
                            </td>
                            <td className="py-2.5 px-4 text-right font-tabular font-bold text-[var(--accent)]">
                              {row.totalPoints}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : (
                <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
                  Таблиця результатів для цього сезону поки порожня.
                </div>
              )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-2">
                <Archive className="w-3.5 h-3.5" />
                <span>Повна історія конкурсу</span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
                Конкурси
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
                Оберіть сезон, щоб відкрити його окрему сторінку з банером дизайну, описом і таблицею результатів.
              </p>
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {archives.length > 0 && (
                  <button
                    type="button"
                    disabled={repairing}
                    onClick={async () => {
                      setRepairing(true);
                      try {
                        const res = await repairAllArchivesAndCountries({
                          archives,
                          countries,
                          countryHistories,
                        });
                        const total =
                          res.updatedArchives + res.updatedCountries + res.updatedHistories;
                        notify(
                          total > 0 ? 'success' : 'info',
                          total > 0 ? 'Країни виправлено' : 'Усе вже в порядку',
                          total > 0
                            ? `Оновлено сезонів в архіві: ${res.updatedArchives}, учасників: ${res.updatedCountries}, профілів: ${res.updatedHistories}.`
                            : 'Усі коди та назви країн в архіві вже коректні.'
                        );
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка виправлення',
                          err instanceof Error ? err.message : 'Спробуйте ще раз.'
                        );
                      } finally {
                        setRepairing(false);
                      }
                    }}
                    className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>{repairing ? 'Виправлення...' : 'Виправити країни в архіві'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setCreatingArchiveMeta({
                      contestName: config.contestName,
                      contestYear: '',
                      hostCity: config.hostCity,
                      hostCountry: config.hostCountry,
                    })
                  }
                  className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
                >
                  <ListOrdered className="w-4 h-4 text-[var(--accent)]" />
                  <span>Додати результати сезону</span>
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Додати запис історії</span>
                </button>
              </div>
            )}
          </div>

          {/* Live current season snapshot card */}
          <section className="min-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div>
                <div className="text-xs font-semibold text-[var(--ok)]">Поточний активний сезон</div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink)] mt-0.5">
                  {config.contestName}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {config.hostCity}, {config.hostCountry} — {config.slogan}
                </p>
              </div>
              {config.resultsPublic && currentStanding.winner && (
                <div className="flex items-center gap-3 shrink-0">
                  <CountryFlag code={currentStanding.winner.country.code} size="md" />
                  <div className="text-right">
                    <div className="text-xs text-[var(--ink-muted)]">Поточний лідер</div>
                    <div className="font-display text-sm font-bold text-[var(--ink)]">
                      {currentStanding.winner.country.nameUk}{' '}
                      <span className="font-tabular text-[var(--accent)]">
                        {currentStanding.winner.totalPoints}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-[var(--ink-muted)]">Учасників</div>
                <div className="font-tabular text-lg font-bold text-[var(--ink)]">{countries.length}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Голосів журі</div>
                <div className="font-tabular text-lg font-bold text-[var(--ink)]">{juryVotes.length}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Телеголосів</div>
                <div className="font-tabular text-lg font-bold text-[var(--ink)]">{teleVotes.length}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">Усього конкурсів</div>
                <div className="font-tabular text-lg font-bold text-[var(--ink)]">{editions.length}</div>
              </div>
            </div>
          </section>

          {/* Search & Auto-Order */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="text-xs font-semibold text-[var(--ink-muted)]">
                Усього сезонів: <span className="font-tabular text-[var(--ink)]">{editions.length}</span>
              </div>
              {isAdmin && editions.length > 1 && (
                <button
                  type="button"
                  disabled={reordering}
                  onClick={autoOrderOneToNine}
                  className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                  title="Автоматично розставити сезони від 1-го до останнього"
                >
                  <ListOrdered className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>{reordering ? 'Збереження...' : 'Упорядкувати 1→9'}</span>
                </button>
              )}
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук випуску, міста, переможця..."
                className="min-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Editions List (each opens a dedicated page) */}
          {filteredEditions.length === 0 ? (
            <div className="min-card p-10 text-center space-y-2">
              <Archive className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-60" />
              <p className="text-sm font-semibold text-[var(--ink)]">
                {editions.length === 0
                  ? 'Конкурси ще не додано'
                  : 'За вашим запитом нічого не знайдено'}
              </p>
              <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
                Адміністратор може додати результати завершеного сезону тут або у розділі «Адмін → Архів та база».
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredEditions.map((ed, idx) => {
                const fullIndex = editions.findIndex((e) => e.key === ed.key);
                const canReorder = isAdmin && !search.trim() && editions.length > 1;
                return (
                  <article
                    key={ed.key}
                    className="min-card sv-card-perf sv-glass-hover p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="font-tabular text-sm font-extrabold text-[var(--accent)] pt-0.5 w-7 shrink-0 text-center">
                        #{fullIndex >= 0 ? fullIndex + 1 : idx + 1}
                      </div>
                      {ed.archive?.designImageUrl?.trim() && (
                        <button
                          type="button"
                          onClick={() => openEditionPage(ed.key)}
                          className="hidden sm:block w-24 h-16 rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface-muted)] shrink-0 cursor-pointer group"
                          title={`Відкрити ${ed.title}`}
                        >
                          <img
                            src={ed.archive.designImageUrl}
                            alt={`Банер ${ed.title}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </button>
                      )}

                      <div className="space-y-1.5 min-w-0">
                        {(ed.edition || ed.hostCity || ed.hostCountry) && (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                            {ed.edition && (
                              <span className="font-semibold text-[var(--accent)]">{ed.edition}</span>
                            )}
                            {ed.edition && (ed.hostCity || ed.hostCountry) && <span>·</span>}
                            {(ed.hostCity || ed.hostCountry) && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {ed.hostCity}
                                {ed.hostCity && ed.hostCountry ? ', ' : ''}
                                {ed.hostCountry}
                              </span>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => openEditionPage(ed.key)}
                          className="text-left font-display text-lg sm:text-xl font-extrabold text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer block"
                        >
                          {ed.title}
                        </button>

                        {ed.slogan && (
                          <p className="text-xs sm:text-sm italic text-[var(--ink-secondary)]">
                            «{ed.slogan}»
                          </p>
                        )}

                        {ed.archive && ed.archive.winnerNameUk && (
                          <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs text-[var(--ink-secondary)]">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                              <Trophy className="w-3.5 h-3.5 text-[var(--gold)]" />
                              Переможець:
                            </span>
                            <CountryFlag code={ed.archive.winnerCode} size="sm" />
                            <span className="font-semibold text-[var(--ink)]">
                              {ed.archive.winnerNameUk}
                            </span>
                            <span>— {ed.archive.winnerArtist} («{ed.archive.winnerSong}»)</span>
                            <span className="font-tabular font-bold text-[var(--accent)]">
                              {ed.archive.winnerTotalPoints} б.
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canReorder && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={reordering || fullIndex <= 0}
                            onClick={() => moveEdition(fullIndex, -1)}
                            className="min-btn-secondary p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                            title="Підняти вище"
                            aria-label="Підняти сезон вище"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={reordering || fullIndex < 0 || fullIndex >= editions.length - 1}
                            onClick={() => moveEdition(fullIndex, 1)}
                            className="min-btn-secondary p-2 rounded-xl disabled:opacity-35 cursor-pointer"
                            title="Опустити нижче"
                            aria-label="Опустити сезон нижче"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      {ed.archive && ed.archive.standings.length > 0 && (
                        <button
                          type="button"
                          disabled={exportingKey === ed.key}
                          onClick={() => handleExportEditionPng(ed)}
                          className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer disabled:opacity-50"
                          title={`Зробити PNG для «${ed.title}»`}
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>{exportingKey === ed.key ? 'Створення...' : 'Зробити PNG'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditionPage(ed.key)}
                        className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                      >
                        <span>Відкрити сезон</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Admin Editor Modal */}
      {formOpen &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setFormOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-2xl max-h-[90vh] overflow-y-auto min-scroll p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                {form.id ? 'Редагувати історію випуску' : 'Новий запис історії конкурсу'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-[var(--ink-secondary)]">Назва конкурсу *</span>
                <input
                  type="text"
                  required
                  value={form.contestName}
                  onChange={(e) => setForm({ ...form, contestName: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Випуск / номер</span>
                <input
                  type="text"
                  value={form.edition}
                  onChange={(e) => setForm({ ...form, edition: e.target.value })}
                  placeholder="напр. Сезон 08"
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Прив’язати до таблиці результатів
                </span>
                <select
                  value={form.archiveId}
                  onChange={(e) => setForm({ ...form, archiveId: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Без прив’язки</option>
                  {[...archives]
                    .sort((a, b) =>
                      compareSeasons(
                        { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
                        { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
                      )
                    )
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Місто</span>
                <input
                  type="text"
                  value={form.hostCity}
                  onChange={(e) => setForm({ ...form, hostCity: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Країна</span>
                <input
                  type="text"
                  value={form.hostCountry}
                  onChange={(e) => setForm({ ...form, hostCountry: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Слоган</span>
              <input
                type="text"
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Етапи</span>
                <textarea
                  rows={2}
                  value={form.stages}
                  onChange={(e) => setForm({ ...form, stages: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Трофей / нагорода</span>
                <input
                  type="text"
                  value={form.trophyTitle}
                  onChange={(e) => setForm({ ...form, trophyTitle: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">
                Візуальний дизайн / брендинг
              </span>
              <textarea
                rows={2}
                value={form.brandingNotes}
                onChange={(e) => setForm({ ...form, brandingNotes: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Учасники (коротко)</span>
              <textarea
                rows={2}
                value={form.participantsSummary}
                onChange={(e) => setForm({ ...form, participantsSummary: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Ключові моменти</span>
              <textarea
                rows={3}
                value={form.keyMoments}
                onChange={(e) => setForm({ ...form, keyMoments: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.public}
                onChange={(e) => setForm({ ...form, public: e.target.checked })}
              />
              <span>Публічно відображати в архіві</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
              >
                {saving ? 'Збереження...' : 'Зберегти'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
      {editingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={editingArchive}
          onClose={() => setEditingArchive(null)}
          notify={notify}
        />
      )}
      {creatingArchiveMeta && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={null}
          initialMeta={creatingArchiveMeta}
          onCreated={async (newArchiveId) => {
            const hist = creatingArchiveMeta.linkHistory;
            if (!hist) return;
            try {
              await saveContestHistory({
                id: hist.id,
                archiveId: newArchiveId,
                contestName: hist.contestName,
                edition: hist.edition,
                year: hist.year,
                slogan: hist.slogan,
                hostCity: hist.hostCity,
                hostCountry: hist.hostCountry,
                hostCountryCode: hist.hostCountryCode,
                stages: hist.stages,
                brandingNotes: hist.brandingNotes,
                trophyTitle: hist.trophyTitle,
                keyMoments: hist.keyMoments,
                participantsSummary: hist.participantsSummary,
                public: hist.public,
                ...(typeof hist.sortOrder === 'number' ? { sortOrder: hist.sortOrder } : {}),
              });
            } catch (err) {
              notify(
                'error',
                'Помилка прив’язки',
                err instanceof Error ? err.message : 'Не вдалося прив’язати таблицю до історії.'
              );
            }
          }}
          onClose={() => setCreatingArchiveMeta(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
