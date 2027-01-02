import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Calendar,
  Check,
  ChevronDown,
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
  updateArchiveDetails,
} from '../../lib/firestoreService';
import { SeasonDesignBanner } from './ArchiveDesignTab';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';
import { ConfirmActionModal } from './ConfirmActionModal';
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
  onBack?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface UnifiedEdition {
  key: string;
  archive?: FirestoreArchive;
  history?: ContestHistoryRecord;
  year: string;
  contestDate: string;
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
  contestDate: '',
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
  onBack,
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
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [confirmRepairOpen, setConfirmRepairOpen] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);
  const [editingInitialTab, setEditingInitialTab] = useState<'final' | 'semifinals'>('final');
  const [activeStageTab, setActiveStageTab] = useState<'final' | string>('final');
  const [creatingArchiveMeta, setCreatingArchiveMeta] = useState<{
    linkHistory?: ContestHistoryRecord;
    title?: string;
    contestName?: string;
    contestYear?: string;
    contestDate?: string;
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
        contestDate: hist.contestDate || linked?.contestDate || '',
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
        contestDate: arch.contestDate || '',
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

  useEffect(() => {
    setSwitcherOpen(false);
    setActiveStageTab('final');
  }, [selectedEditionKey]);

  useEffect(() => {
    if (!switcherOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwitcherOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

  const openEditionPage = (key: string) => {
    setSwitcherOpen(false);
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
        ) ||
        ed.archive?.semifinals?.some(
          (sf) =>
            sf.title.toLowerCase().includes(q) ||
            sf.entries.some(
              (s) =>
                s.nameUk.toLowerCase().includes(q) ||
                s.artist.toLowerCase().includes(q) ||
                s.songTitle.toLowerCase().includes(q)
            )
        )
      );
    });
  }, [editions, search]);

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      contestName: config.contestName,
      year: '',
      contestDate: '',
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
      contestDate: ed.contestDate,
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

  const handleExportEditionPng = async (ed: UnifiedEdition, stageId = 'final') => {
    const sf =
      stageId !== 'final'
        ? ed.archive?.semifinals?.find((item) => item.id === stageId)
        : undefined;
    const rawRows = sf ? sf.entries : ed.archive?.standings || [];
    if (rawRows.length === 0) {
      notify('info', 'Немає результатів', 'Додайте таблицю результатів цього етапу, щоб зробити PNG.');
      return;
    }
    setExportingKey(ed.key);
    try {
      const sortedRows = [...rawRows].sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints);
      const subtitleParts = [
        sf ? sf.title : ed.edition,
        ed.contestDate,
        [ed.hostCity, ed.hostCountry].filter(Boolean).join(', '),
        ed.slogan ? `«${ed.slogan}»` : '',
      ].filter(Boolean);
      const seasonNum = extractSeasonNumber(ed.title) ?? extractSeasonNumber(ed.edition);
      const slugBase = seasonNum !== null ? `season-${seasonNum}` : ed.archive?.id.slice(0, 10) || 'season';
      const stageSlug = sf ? `-${sf.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16)}` : '';

      const filename = await exportStandingsToPng({
        title: sf ? `${ed.title} · ${sf.title}` : ed.title,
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
          ...(sf && 'qualified' in row ? { qualified: Boolean(row.qualified) } : {}),
        })),
        focusMetric: 'total',
        filenameSlug: `starvision-${slugBase}${stageSlug}`,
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
      const cleanDate = form.contestDate.trim();
      await saveContestHistory({
        id: form.id || undefined,
        archiveId: form.archiveId,
        contestName: form.contestName,
        edition: form.edition,
        year: form.year,
        contestDate: cleanDate,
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
      if (form.archiveId) {
        const linked = archives.find((a) => a.id === form.archiveId);
        if (linked && (linked.contestDate || '') !== cleanDate) {
          await updateArchiveDetails(linked.id, {
            title: linked.title,
            contestName: linked.contestName,
            contestYear: linked.contestYear,
            contestDate: cleanDate,
            hostCity: linked.hostCity,
            hostCountry: linked.hostCountry,
            standings: linked.standings,
            juryBallotsCount: linked.juryBallotsCount,
            teleBallotsCount: linked.teleBallotsCount,
            public: linked.public,
            ...(typeof linked.sortOrder === 'number' ? { sortOrder: linked.sortOrder } : {}),
          });
        }
      }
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
        <div className="-mt-2.5 sm:-mt-3 space-y-2.5 sm:space-y-3">
          {/* Compact Top Back Bar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedEditionKey(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Назад до конкурсів"
              title="Назад до конкурсів"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div ref={switcherRef} className="relative text-xs text-[var(--ink-muted)] flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedEditionKey(null)}
                className="hover:text-[var(--accent)] cursor-pointer shrink-0"
              >
                Конкурси
              </button>
              <span className="shrink-0">/</span>
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                aria-expanded={switcherOpen}
                aria-haspopup="listbox"
                className="inline-flex items-center gap-1 font-semibold text-[var(--ink)] hover:text-[var(--accent)] transition-colors cursor-pointer min-w-0 rounded-lg px-1.5 py-1 hover:bg-[var(--surface-muted)]"
                title="Переключити конкурс"
              >
                <span className="truncate">{selectedEdition.title}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    switcherOpen ? 'rotate-180 text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                  }`}
                />
              </button>

              {switcherOpen && (
                <div
                  role="listbox"
                  aria-label="Переключити конкурс"
                  className="absolute right-0 top-full mt-2 z-40 w-[min(92vw,24rem)] sv-modal-card overflow-hidden shadow-2xl"
                >
                  <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--surface-muted)] flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-[var(--ink)]">
                      Переключити конкурс
                    </span>
                    <span className="font-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                      {editions.length}
                    </span>
                  </div>

                  <div className="max-h-[58vh] overflow-y-auto min-scroll">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wider text-[var(--ink-muted)] bg-[var(--surface-muted)]/60">
                          <th className="py-2 pl-3 pr-1.5 w-9">№</th>
                          <th className="py-2 px-2">Конкурс</th>
                          <th className="py-2 px-2 text-right">Переможець</th>
                          <th className="py-2 pr-3 pl-1 w-7" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {editions.map((ed, idx) => {
                          const isCurrent = ed.key === selectedEdition.key;
                          const subMeta = [ed.contestDate, ed.hostCity].filter(Boolean).join(' · ');
                          return (
                            <tr
                              key={ed.key}
                              role="option"
                              tabIndex={0}
                              aria-selected={isCurrent}
                              onClick={() => openEditionPage(ed.key)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  openEditionPage(ed.key);
                                }
                              }}
                              className={`cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-[var(--accent)]/12 text-[var(--ink)]'
                                  : 'hover:bg-[var(--surface-hover)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              <td className="py-2.5 pl-3 pr-1.5 font-tabular font-bold text-[var(--accent)] align-middle">
                                #{idx + 1}
                              </td>
                              <td className="py-2.5 px-2 align-middle min-w-0">
                                <div className="font-semibold text-[var(--ink)] truncate max-w-[165px]">
                                  {ed.title}
                                </div>
                                {subMeta && (
                                  <div className="text-[11px] text-[var(--ink-muted)] truncate max-w-[165px]">
                                    {subMeta}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 align-middle text-right">
                                {ed.archive?.winnerNameUk ? (
                                  <span className="inline-flex items-center justify-end gap-1.5 max-w-[110px]">
                                    <CountryFlag code={ed.archive.winnerCode} size="sm" />
                                    <span className="truncate text-[11px] font-medium text-[var(--ink)]">
                                      {ed.archive.winnerNameUk}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[var(--ink-muted)]">—</span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 pl-1 align-middle text-right">
                                {isCurrent && <Check className="w-3.5 h-3.5 text-[var(--accent)] inline" />}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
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
                {(selectedEdition.edition ||
                  selectedEdition.contestDate ||
                  selectedEdition.hostCity ||
                  selectedEdition.hostCountry) && (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                    {selectedEdition.edition && (
                      <span className="font-semibold text-[var(--accent)]">{selectedEdition.edition}</span>
                    )}
                    {selectedEdition.edition && selectedEdition.contestDate && <span>·</span>}
                    {selectedEdition.contestDate && (
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                        <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
                        {selectedEdition.contestDate}
                      </span>
                    )}
                    {(selectedEdition.edition || selectedEdition.contestDate) &&
                      (selectedEdition.hostCity || selectedEdition.hostCountry) && <span>·</span>}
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
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInitialTab('final');
                          setEditingArchive(selectedEdition.archive!);
                        }}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                      >
                        <ListOrdered className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Учасники й місця</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInitialTab('semifinals');
                          setEditingArchive(selectedEdition.archive!);
                        }}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>
                          Півфінали
                          {selectedEdition.archive.semifinals?.length
                            ? ` (${selectedEdition.archive.semifinals.length})`
                            : ''}
                        </span>
                      </button>
                    </>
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
                          contestDate: selectedEdition.contestDate,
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

              {/* Full Archived Standings & Semi-finals Table */}
              {selectedEdition.archive &&
              (selectedEdition.archive.standings.length > 0 ||
                (selectedEdition.archive.semifinals?.length ?? 0) > 0) ? (
                (() => {
                  const arch = selectedEdition.archive!;
                  const semifinals = arch.semifinals || [];
                  const activeSemifinal =
                    activeStageTab !== 'final'
                      ? semifinals.find((sf) => sf.id === activeStageTab) || null
                      : null;
                  const stageRows = activeSemifinal ? activeSemifinal.entries : arch.standings;
                  const isSemifinalView = Boolean(activeSemifinal);
                  const maxPts = Math.max(1, ...stageRows.map((r) => r.totalPoints || 0));
                  const rankTone = (rank: number) => {
                    if (!isSemifinalView) {
                      if (rank === 1)
                        return 'bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-500/35';
                      if (rank === 2)
                        return 'bg-slate-400/18 text-slate-700 dark:text-slate-200 border border-slate-400/35';
                      if (rank === 3)
                        return 'bg-orange-500/16 text-orange-700 dark:text-orange-300 border border-orange-500/35';
                    }
                    return 'bg-[var(--surface-muted)] text-[var(--ink-muted)] border border-transparent';
                  };

                  return (
                    <section className="min-card overflow-hidden">
                      <div className="p-4 sm:p-5 border-b border-[var(--border)] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                          <span className="font-display font-bold text-base text-[var(--ink)]">
                            {activeSemifinal
                              ? `${activeSemifinal.title} — результати відбору`
                              : 'Підсумкова таблиця балів'}
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-tabular">
                              {activeSemifinal ? (
                                <>
                                  Учасників: {activeSemifinal.entries.length} · Пройшли у фінал:{' '}
                                  {activeSemifinal.entries.filter((e) => e.qualified).length}
                                </>
                              ) : (
                                <>
                                  Бюлетенів журі: {arch.juryBallotsCount} · Телеголосів:{' '}
                                  {arch.teleBallotsCount} · Збережено:{' '}
                                  {formatTimestamp(arch.archivedAt)}
                                </>
                              )}
                            </span>
                            {stageRows.length > 0 && (
                              <button
                                type="button"
                                disabled={exportingKey === selectedEdition.key}
                                onClick={() =>
                                  handleExportEditionPng(
                                    selectedEdition,
                                    activeSemifinal ? activeSemifinal.id : 'final'
                                  )
                                }
                                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                                <span>
                                  {exportingKey === selectedEdition.key
                                    ? 'Створення PNG...'
                                    : 'Зробити PNG'}
                                </span>
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingInitialTab(activeSemifinal ? 'semifinals' : 'final');
                                  setEditingArchive(arch);
                                }}
                                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>
                                  {activeSemifinal ? 'Редагувати півфінали' : 'Редагувати таблицю та місця'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {semifinals.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setActiveStageTab('final')}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-tabular ${
                                !activeSemifinal
                                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                              }`}
                            >
                              Фінал ({arch.standings.length})
                            </button>
                            {semifinals.map((sf) => {
                              const active = activeSemifinal?.id === sf.id;
                              return (
                                <button
                                  key={sf.id}
                                  type="button"
                                  onClick={() => setActiveStageTab(sf.id)}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer font-tabular ${
                                    active
                                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                                  }`}
                                >
                                  {sf.title} ({sf.entries.length})
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {stageRows.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[var(--ink-muted)]">
                          У цьому етапі поки немає записів учасників.
                        </div>
                      ) : (
                        <>
                          {/* Mobile compact scoreboard cards */}
                          <div className="md:hidden divide-y divide-[var(--border)]">
                            {stageRows.map((row, idx) => {
                              const widthPct = Math.round(((row.totalPoints || 0) / maxPts) * 100);
                              const qualifiedFlag =
                                isSemifinalView && 'qualified' in row
                                  ? Boolean(row.qualified)
                                  : null;
                              return (
                                <div
                                  key={`${selectedEdition.key}_${activeStageTab}_m_${row.countryId}_${row.rank}_${idx}`}
                                  className={`p-3.5 space-y-2.5 ${
                                    qualifiedFlag === true ? 'bg-emerald-500/6' : ''
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-tabular text-xs font-extrabold shrink-0 ${
                                          qualifiedFlag === true
                                            ? 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                                            : rankTone(row.rank)
                                        }`}
                                      >
                                        {String(row.rank).padStart(2, '0')}
                                      </span>
                                      <CountryFlag code={row.code} size="sm" />
                                      <div className="min-w-0">
                                        <div className="text-sm font-bold text-[var(--ink)] flex items-center gap-1.5 min-w-0">
                                          <span className="truncate">{row.nameUk}</span>
                                          {qualifiedFlag !== null && (
                                            <span
                                              className={`text-[11px] font-bold shrink-0 ${
                                                qualifiedFlag
                                                  ? 'text-emerald-600 dark:text-emerald-400'
                                                  : 'text-[var(--ink-muted)] font-normal'
                                              }`}
                                            >
                                              · {qualifiedFlag ? 'Пройшла' : 'Вибула'}
                                            </span>
                                          )}
                                        </div>
                                        {(row.artist || row.songTitle) && (
                                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                            {row.artist}
                                            {row.songTitle ? ` · «${row.songTitle}»` : ''}
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    <div className="text-right shrink-0 pl-2">
                                      <div
                                        className={`font-tabular text-lg font-extrabold leading-none ${
                                          qualifiedFlag === true
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : !isSemifinalView && row.rank <= 3
                                              ? 'text-[var(--accent)]'
                                              : 'text-[var(--ink)]'
                                        }`}
                                      >
                                        {row.totalPoints}
                                      </div>
                                      <div className="text-[10px] text-[var(--ink-muted)] mt-1 font-tabular">
                                        Ж {row.juryPoints} · Г {row.telePoints}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        qualifiedFlag === true
                                          ? 'bg-emerald-500'
                                          : 'bg-[var(--accent)]'
                                      }`}
                                      style={{ width: `${widthPct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Desktop dense standings table */}
                          <div className="hidden md:block overflow-x-auto min-scroll">
                            <table className="w-full text-left border-collapse text-sm">
                              <thead>
                                <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">
                                  <th className="py-3 px-4 w-16">Місце</th>
                                  <th className="py-3 px-4">Країна</th>
                                  <th className="py-3 px-4">Артист · Пісня</th>
                                  {isSemifinalView && <th className="py-3 px-4 w-28">Результат</th>}
                                  <th className="py-3 px-4 text-right w-24">Журі</th>
                                  <th className="py-3 px-4 text-right w-24">Глядачі</th>
                                  <th className="py-3 px-4 text-right w-28">Разом</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border)]">
                                {stageRows.map((row, idx) => {
                                  const widthPct = Math.round(((row.totalPoints || 0) / maxPts) * 100);
                                  const qualifiedFlag =
                                    isSemifinalView && 'qualified' in row
                                      ? Boolean(row.qualified)
                                      : null;
                                  return (
                                    <tr
                                      key={`${selectedEdition.key}_${activeStageTab}_${row.countryId}_${row.rank}_${idx}`}
                                      className={`transition-colors ${
                                        qualifiedFlag === true
                                          ? 'bg-emerald-500/6 hover:bg-emerald-500/12'
                                          : 'hover:bg-[var(--surface-hover)]'
                                      }`}
                                    >
                                      <td className="py-3 px-4">
                                        <span
                                          className={`inline-flex items-center justify-center w-8 h-7 rounded-lg font-tabular text-xs font-extrabold ${
                                            qualifiedFlag === true
                                              ? 'bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                                              : rankTone(row.rank)
                                          }`}
                                        >
                                          {String(row.rank).padStart(2, '0')}
                                        </span>
                                      </td>
                                      <td className="py-3 px-4 min-w-[200px]">
                                        <div className="flex items-center gap-2.5 font-semibold text-[var(--ink)]">
                                          <CountryFlag code={row.code} size="sm" />
                                          <span>{row.nameUk}</span>
                                        </div>
                                        <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                                          <div
                                            className={`h-full rounded-full transition-all duration-300 ${
                                              qualifiedFlag === true
                                                ? 'bg-emerald-500'
                                                : 'bg-[var(--accent)]'
                                            }`}
                                            style={{ width: `${widthPct}%` }}
                                          />
                                        </div>
                                      </td>
                                      <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">
                                        {row.artist || row.songTitle ? (
                                          <>
                                            <span className="font-semibold text-[var(--ink)]">
                                              {row.artist}
                                            </span>
                                            {row.songTitle ? ` · «${row.songTitle}»` : ''}
                                          </>
                                        ) : (
                                          <span className="text-[var(--ink-muted)]">—</span>
                                        )}
                                      </td>
                                      {isSemifinalView && (
                                        <td className="py-3 px-4 text-xs font-semibold">
                                          {qualifiedFlag ? (
                                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                              Пройшла
                                            </span>
                                          ) : (
                                            <span className="text-[var(--ink-muted)]">Вибула</span>
                                          )}
                                        </td>
                                      )}
                                      <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                                        {row.juryPoints}
                                      </td>
                                      <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                                        {row.telePoints}
                                      </td>
                                      <td className="py-3 px-4 text-right font-tabular text-base font-extrabold text-[var(--ink)]">
                                        {row.totalPoints}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </section>
                  );
                })()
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
            <div className="flex items-start gap-3">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-1"
                  aria-label="На головну"
                  title="На головну"
                >
                  <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
                </button>
              )}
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
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {archives.length > 0 && (
                  <button
                    type="button"
                    disabled={repairing}
                    onClick={() => setConfirmRepairOpen(true)}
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
                        {(ed.edition || ed.contestDate || ed.hostCity || ed.hostCountry) && (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                            {ed.edition && (
                              <span className="font-semibold text-[var(--accent)]">{ed.edition}</span>
                            )}
                            {ed.edition && ed.contestDate && <span>·</span>}
                            {ed.contestDate && (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                                <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
                                {ed.contestDate}
                              </span>
                            )}
                            {(ed.edition || ed.contestDate) && (ed.hostCity || ed.hostCountry) && <span>·</span>}
                            {(ed.hostCity || ed.hostCountry) && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {ed.hostCity}
                                {ed.hostCity && ed.hostCountry ? ', ' : ''}
                                {ed.hostCountry}
                              </span>
                            )}
                            {(ed.archive?.semifinals?.length ?? 0) > 0 && (
                              <span>
                                · Півфіналів: {ed.archive!.semifinals!.length}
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
                <span className="font-semibold text-[var(--ink-secondary)]">Дата конкурсу</span>
                <input
                  type="text"
                  maxLength={64}
                  value={form.contestDate}
                  onChange={(e) => setForm({ ...form, contestDate: e.target.value })}
                  placeholder="напр. 15 травня 2025"
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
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
          initialTab={editingInitialTab}
          initialMeta={{ contestDate: selectedEdition?.contestDate }}
          onSaved={async ({ contestDate }) => {
            const hist = selectedEdition?.history;
            if (!hist || (hist.contestDate || '') === contestDate) return;
            await saveContestHistory({
              id: hist.id,
              archiveId: hist.archiveId,
              contestName: hist.contestName,
              edition: hist.edition,
              year: hist.year,
              contestDate,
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
          }}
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
                contestDate: hist.contestDate || '',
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
      <ConfirmActionModal
        open={confirmRepairOpen}
        title="Ви точно хочете це зробити?"
        description="Система перевірить усі архівні сезони, поточних учасників і профілі країн та оновить коди й назви країн, де знайде розбіжності."
        confirmLabel="Так, виправити країни"
        busy={repairing}
        onCancel={() => setConfirmRepairOpen(false)}
        onConfirm={async () => {
          setRepairing(true);
          try {
            const res = await repairAllArchivesAndCountries({
              archives,
              countries,
              countryHistories,
            });
            const total = res.updatedArchives + res.updatedCountries + res.updatedHistories;
            notify(
              total > 0 ? 'success' : 'info',
              total > 0 ? 'Країни виправлено' : 'Усе вже в порядку',
              total > 0
                ? `Оновлено сезонів в архіві: ${res.updatedArchives}, учасників: ${res.updatedCountries}, профілів: ${res.updatedHistories}.`
                : 'Усі коди та назви країн в архіві вже коректні.'
            );
            setConfirmRepairOpen(false);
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
      />
    </div>
  );
}
