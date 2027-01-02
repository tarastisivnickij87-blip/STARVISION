import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Download,
  Grid3X3,
  Layers,
  Lock,
  Pencil,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeSeasonNominations } from '../../lib/contestAwards';
import { exportStandingsToPng } from '../../lib/exportVotingMatrixPng';
import { subscribeToStageVotes } from '../../lib/firestoreService';
import {
  computeFirestoreLeaderboard,
  FirestoreArchive,
  FirestoreJuryStatus,
  FirestoreJuryVote,
  FirestoreTeleVote,
} from '../../lib/firestoreTypes';
import { useI18n } from '../../lib/i18n';
import { compareSeasons } from '../../lib/seasonOrder';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { AffinityDiscrepancyPanel } from './AffinityDiscrepancyPanel';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';
import { VotingMatrixPanel } from './VotingMatrixPanel';

interface LeaderboardViewProps {
  onBack?: () => void;
  notify?: (kind: NotificationKind, title: string, message: string) => void;
}

type LeaderboardTab = 'hub' | 'combined' | 'jury' | 'tele' | 'matrix' | 'analytics' | 'archive';

interface DisplayStandingRow {
  key: string;
  rank: number;
  code: string;
  nameUk: string;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
  focusPoints: number;
}

function getRankTone(rank: number): string {
  if (rank === 1) return 'bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-500/35';
  if (rank === 2) return 'bg-slate-400/18 text-slate-700 dark:text-slate-200 border border-slate-400/35';
  if (rank === 3) return 'bg-orange-500/16 text-orange-700 dark:text-orange-300 border border-orange-500/35';
  return 'bg-[var(--surface-muted)] text-[var(--ink-muted)] border border-transparent';
}

export function LeaderboardView({ onBack, notify }: LeaderboardViewProps) {
  const {
    config,
    countries,
    juryVotes,
    teleVotes,
    juryStatuses,
    archives,
    stages,
    activeStage,
    activeStageJuryVotes,
    activeStageTeleVotes,
    activeStageJuryStatuses,
    isAdmin,
    isStaff,
  } = useFirebase();
  const { t } = useI18n();
  const [tab, setTab] = useState<LeaderboardTab>('hub');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>('');
  const [selectedStageId, setSelectedStageId] = useState<string>('');
  const [stageTouchedByUser, setStageTouchedByUser] = useState(false);
  const [otherStageJuryVotes, setOtherStageJuryVotes] = useState<FirestoreJuryVote[]>([]);
  const [otherStageTeleVotes, setOtherStageTeleVotes] = useState<FirestoreTeleVote[]>([]);
  const [otherStageJuryStatuses, setOtherStageJuryStatuses] = useState<Record<string, FirestoreJuryStatus>>({});
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  const visibleStages = useMemo(
    () => (isAdmin ? stages : stages.filter((s) => s.enabled)),
    [stages, isAdmin]
  );

  useEffect(() => {
    if (visibleStages.length === 0) {
      setSelectedStageId('__season__');
      return;
    }
    if (!stageTouchedByUser) {
      setSelectedStageId(activeStage?.id || visibleStages[0].id);
      return;
    }
    if (
      selectedStageId &&
      selectedStageId !== '__season__' &&
      !visibleStages.some((s) => s.id === selectedStageId)
    ) {
      setSelectedStageId(activeStage?.id || '__season__');
    }
  }, [visibleStages, activeStage?.id, stageTouchedByUser, selectedStageId]);

  const selectedStage = useMemo(
    () =>
      selectedStageId && selectedStageId !== '__season__'
        ? visibleStages.find((s) => s.id === selectedStageId) ?? null
        : null,
    [visibleStages, selectedStageId]
  );

  const isViewingActiveStage = Boolean(selectedStage && activeStage?.id === selectedStage.id);
  const selectedStageKey = selectedStage?.id ?? '';
  const selectedStageResultsPublic = Boolean(selectedStage?.resultsPublic);

  useEffect(() => {
    if (!selectedStageKey || isViewingActiveStage) {
      setOtherStageJuryVotes([]);
      setOtherStageTeleVotes([]);
      setOtherStageJuryStatuses({});
      return;
    }
    return subscribeToStageVotes(
      { id: selectedStageKey, resultsPublic: selectedStageResultsPublic },
      { isStaff, isAdmin },
      {
        onJuryVotes: setOtherStageJuryVotes,
        onTeleVotes: setOtherStageTeleVotes,
        onJuryStatuses: setOtherStageJuryStatuses,
      }
    );
  }, [selectedStageKey, selectedStageResultsPublic, isViewingActiveStage, isStaff, isAdmin]);

  const boardCountries = useMemo(() => {
    if (!selectedStage) return countries;
    const set = new Set(selectedStage.participantCountryIds);
    return countries.filter((c) => set.has(c.id));
  }, [countries, selectedStage]);

  const boardJuryVotes = selectedStage
    ? isViewingActiveStage
      ? activeStageJuryVotes
      : otherStageJuryVotes
    : juryVotes;

  const boardTeleVotes = selectedStage
    ? isViewingActiveStage
      ? activeStageTeleVotes
      : otherStageTeleVotes
    : teleVotes;

  const boardJuryStatuses = selectedStage
    ? isViewingActiveStage
      ? activeStageJuryStatuses
      : otherStageJuryStatuses
    : juryStatuses;

  const orderedArchives = useMemo(
    () =>
      [...archives].sort((a, b) =>
        compareSeasons(
          { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
          { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
        )
      ),
    [archives]
  );

  useEffect(() => {
    if (orderedArchives.length > 0 && !orderedArchives.some((a) => a.id === selectedArchiveId)) {
      setSelectedArchiveId(orderedArchives[0].id);
    }
  }, [orderedArchives, selectedArchiveId]);

  const { leaderboard, winner } = useMemo(
    () =>
      computeFirestoreLeaderboard(
        boardCountries,
        boardJuryVotes,
        boardTeleVotes,
        config.juryPoints
      ),
    [boardCountries, boardJuryVotes, boardTeleVotes, config.juryPoints]
  );

  const seasonNominations = useMemo(
    () =>
      computeSeasonNominations(leaderboard, boardCountries, boardJuryVotes, boardTeleVotes),
    [leaderboard, boardCountries, boardJuryVotes, boardTeleVotes]
  );

  const sortedRows = useMemo(() => {
    const copy = [...leaderboard];
    if (tab === 'jury') {
      copy.sort(
        (a, b) =>
          b.juryPoints - a.juryPoints ||
          b.topScoreCount - a.topScoreCount ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    } else if (tab === 'tele') {
      copy.sort(
        (a, b) =>
          b.telePoints - a.telePoints ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    }
    return copy.map((row, idx) => ({ ...row, displayRank: idx + 1 }));
  }, [leaderboard, tab]);

  const filteredLiveRows: DisplayStandingRow[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const mapped: DisplayStandingRow[] = sortedRows.map((row) => ({
      key: row.country.id,
      rank: row.displayRank,
      code: row.country.code,
      nameUk: row.country.nameUk,
      artist: row.country.artist,
      songTitle: row.country.songTitle,
      juryPoints: row.juryPoints,
      telePoints: row.telePoints,
      totalPoints: row.totalPoints,
      focusPoints:
        tab === 'jury' ? row.juryPoints : tab === 'tele' ? row.telePoints : row.totalPoints,
    }));
    if (!q) return mapped;
    return mapped.filter(
      (r) =>
        r.nameUk.toLowerCase().includes(q) ||
        r.artist.toLowerCase().includes(q) ||
        r.songTitle.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q)
    );
  }, [sortedRows, searchQuery, tab]);

  const liveMaxScore = useMemo(
    () =>
      Math.max(
        1,
        ...sortedRows.map((r) =>
          tab === 'jury' ? r.juryPoints : tab === 'tele' ? r.telePoints : r.totalPoints
        )
      ),
    [sortedRows, tab]
  );

  const hasAnyLivePoints = useMemo(
    () =>
      sortedRows.some((r) =>
        (tab === 'jury' ? r.juryPoints : tab === 'tele' ? r.telePoints : r.totalPoints) > 0
      ),
    [sortedRows, tab]
  );

  const podiumRows = useMemo(() => {
    if (!hasAnyLivePoints) return [];
    return sortedRows.slice(0, 3).map((row) => ({
      rank: row.displayRank,
      code: row.country.code,
      nameUk: row.country.nameUk,
      artist: row.country.artist,
      songTitle: row.country.songTitle,
      juryPoints: row.juryPoints,
      telePoints: row.telePoints,
      totalPoints: row.totalPoints,
      focusPoints:
        tab === 'jury' ? row.juryPoints : tab === 'tele' ? row.telePoints : row.totalPoints,
    }));
  }, [hasAnyLivePoints, sortedRows, tab]);

  const selectedArchive = useMemo(
    () => orderedArchives.find((a) => a.id === selectedArchiveId) ?? orderedArchives[0] ?? null,
    [orderedArchives, selectedArchiveId]
  );

  const archiveRows: DisplayStandingRow[] = useMemo(() => {
    if (!selectedArchive) return [];
    const q = searchQuery.trim().toLowerCase();
    const mapped = selectedArchive.standings.map((s, idx) => ({
      key: `${s.countryId}_${s.rank}_${idx}`,
      rank: s.rank,
      code: s.code,
      nameUk: s.nameUk,
      artist: s.artist,
      songTitle: s.songTitle,
      juryPoints: s.juryPoints,
      telePoints: s.telePoints,
      totalPoints: s.totalPoints,
      focusPoints: s.totalPoints,
    }));
    if (!q) return mapped;
    return mapped.filter(
      (r) =>
        r.nameUk.toLowerCase().includes(q) ||
        r.artist.toLowerCase().includes(q) ||
        r.songTitle.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q)
    );
  }, [selectedArchive, searchQuery]);

  const archiveMaxScore = useMemo(() => {
    if (!selectedArchive || selectedArchive.standings.length === 0) return 1;
    return Math.max(1, ...selectedArchive.standings.map((s) => s.totalPoints));
  }, [selectedArchive]);

  const visible = selectedStage ? selectedStage.resultsPublic || isAdmin : config.resultsPublic || isAdmin;
  const qualifiersCutoff = selectedStage && selectedStage.qualifiersCount > 0 ? selectedStage.qualifiersCount : 0;
  const canExportPng =
    tab !== 'matrix' &&
    tab !== 'analytics' &&
    ((tab === 'archive' && Boolean(selectedArchive && selectedArchive.standings.length > 0)) ||
      (visible && sortedRows.length > 0));

  const handleExportCurrentTablePng = async () => {
    setExportingPng(true);
    try {
      if (tab === 'archive' && selectedArchive) {
        const filename = await exportStandingsToPng({
          title: `${selectedArchive.title} · Архівні результати`,
          subtitle: `${selectedArchive.hostCity}, ${selectedArchive.hostCountry} · ${selectedArchive.contestYear}`,
          rows: selectedArchive.standings,
          focusMetric: 'total',
          filenameSlug: `starvision-archive-${selectedArchive.contestYear}`,
          footerText: config.footerText || config.contestName,
        });
        notify?.('success', 'PNG збережено', `Файл ${filename} завантажено.`);
      } else {
        const stageSuffix = selectedStage ? `${selectedStage.title} · ` : '';
        const subtitle =
          tab === 'jury'
            ? `${stageSuffix}Голосування журі · ${config.contestName} ${config.contestYear}`
            : tab === 'tele'
              ? `${stageSuffix}Телеголосування глядачів · ${config.contestName} ${config.contestYear}`
              : `${stageSuffix}Підсумкова таблиця · ${config.contestName} ${config.contestYear}`;
        const filename = await exportStandingsToPng({
          title: `${config.mainTitle || 'STAR VISION'}${selectedStage ? ` · ${selectedStage.title}` : ''} · Результати`,
          subtitle,
          rows: sortedRows.map((r) => ({
            rank: r.displayRank,
            code: r.country.code,
            nameUk: r.country.nameUk,
            artist: r.country.artist,
            songTitle: r.country.songTitle,
            juryPoints: r.juryPoints,
            telePoints: r.telePoints,
            totalPoints: r.totalPoints,
          })),
          focusMetric: tab === 'jury' ? 'jury' : tab === 'tele' ? 'tele' : 'total',
          filenameSlug: `starvision-results-${selectedStage ? selectedStage.id + '-' : ''}${tab}-${config.contestYear}`,
          footerText: config.footerText || config.contestName,
        });
        notify?.('success', 'PNG збережено', `Файл ${filename} завантажено.`);
      }
    } catch (err) {
      notify?.(
        'error',
        'Помилка експорту',
        err instanceof Error ? err.message : 'Не вдалося сформувати PNG.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  const tabCards: Array<{
    id: Exclude<LeaderboardTab, 'hub'>;
    label: string;
    description: string;
    icon: typeof Trophy;
    gold?: boolean;
  }> = [
    {
      id: 'combined',
      label: 'Загальний',
      description: 'Підсумкова турнірна таблиця з об’єднаними балами журі та глядачів.',
      icon: Trophy,
      gold: true,
    },
    {
      id: 'jury',
      label: 'Журі',
      description: 'Окремий рейтинг за оцінками професійного журі та країн-учасниць.',
      icon: Award,
    },
    {
      id: 'tele',
      label: 'Глядачі',
      description: 'Результати телеголосування глядачів за поточний сезон чи етап.',
      icon: Users,
    },
    {
      id: 'matrix',
      label: 'Матриця балів',
      description: 'Повна сітка того, яка країна кому і скільки балів поставила.',
      icon: Grid3X3,
    },
    {
      id: 'analytics',
      label: t('analytics.tab'),
      description: 'Порівняння думок журі й глядачів та графіки взаємних симпатій.',
      icon: BarChart3,
    },
    {
      id: 'archive',
      label: `Архів (${archives.length})`,
      description: 'Історичні таблиці та переможці всіх завершених сезонів.',
      icon: Archive,
    },
  ];

  const activeTabCard = tab === 'hub' ? null : tabCards.find((c) => c.id === tab) || null;

  const renderStandingsBoard = (
    rows: DisplayStandingRow[],
    maxPoints: number,
    focusMetric: 'combined' | 'jury' | 'tele',
    boardTitle: string,
    boardMeta: string
  ) => {
    const showSearch = (tab === 'archive' ? selectedArchive?.standings.length ?? 0 : sortedRows.length) > 4;

    return (
      <div className="min-card overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--ink)]">
              {boardTitle}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">{boardMeta}</p>
          </div>

          {showSearch && (
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук країни або пісні..."
                className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--ink)]">Нічого не знайдено</p>
            <p className="text-xs text-[var(--ink-muted)]">
              За запитом «{searchQuery}» учасників не виявлено.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer mt-1"
            >
              Скинути пошук
            </button>
          </div>
        ) : (
          <>
            {/* Mobile compact scoreboard cards */}
            <div className="md:hidden divide-y divide-[var(--border)]">
              {rows.map((row) => {
                const widthPct = Math.round((row.focusPoints / maxPoints) * 100);
                const passesStage = qualifiersCutoff > 0 && row.rank <= qualifiersCutoff;
                return (
                  <div
                    key={row.key}
                    className={`p-3.5 space-y-2.5 ${passesStage ? 'border-l-4 border-l-emerald-500' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-tabular text-xs font-extrabold shrink-0 ${getRankTone(
                            row.rank
                          )}`}
                        >
                          {String(row.rank).padStart(2, '0')}
                        </span>
                        <CountryFlag code={row.code} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ink)] truncate">
                            {row.nameUk}
                            {passesStage && (
                              <span className="ml-1.5 text-[10px] font-bold text-[var(--ok)]">
                                · Проходить
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {row.artist} · «{row.songTitle}»
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <div
                          className={`font-tabular text-lg font-extrabold leading-none ${
                            row.rank <= 3 ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
                          }`}
                        >
                          {row.focusPoints}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)] mt-1 font-tabular">
                          {focusMetric === 'combined'
                            ? `Ж ${row.juryPoints} · Г ${row.telePoints}`
                            : `Разом ${row.totalPoints}`}
                        </div>
                      </div>
                    </div>

                    <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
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
                    <th
                      className={`py-3 px-4 text-right w-24 ${
                        focusMetric === 'jury' ? 'text-[var(--accent)]' : ''
                      }`}
                    >
                      Журі
                    </th>
                    <th
                      className={`py-3 px-4 text-right w-24 ${
                        focusMetric === 'tele' ? 'text-[var(--accent)]' : ''
                      }`}
                    >
                      Глядачі
                    </th>
                    <th
                      className={`py-3 px-4 text-right w-28 ${
                        focusMetric === 'combined' ? 'text-[var(--accent)]' : ''
                      }`}
                    >
                      Разом
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {rows.map((row) => {
                    const widthPct = Math.round((row.focusPoints / maxPoints) * 100);
                    const passesStage = qualifiersCutoff > 0 && row.rank <= qualifiersCutoff;
                    return (
                      <tr
                        key={row.key}
                        className={`hover:bg-[var(--surface-hover)] transition-colors ${
                          passesStage ? 'bg-emerald-500/[0.04]' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center justify-center w-8 h-7 rounded-lg font-tabular text-xs font-extrabold ${getRankTone(
                              row.rank
                            )}`}
                          >
                            {String(row.rank).padStart(2, '0')}
                          </span>
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="flex items-center gap-2.5 font-semibold text-[var(--ink)]">
                            <CountryFlag code={row.code} size="sm" />
                            <span>{row.nameUk}</span>
                            {passesStage && (
                              <span className="text-[10px] font-bold text-[var(--ok)]">
                                · Проходить
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink)]">{row.artist}</span>
                          {' · '}«{row.songTitle}»
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-tabular text-xs ${
                            focusMetric === 'jury'
                              ? 'font-extrabold text-[var(--accent)]'
                              : 'text-[var(--ink-secondary)]'
                          }`}
                        >
                          {row.juryPoints}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-tabular text-xs ${
                            focusMetric === 'tele'
                              ? 'font-extrabold text-[var(--accent)]'
                              : 'text-[var(--ink-secondary)]'
                          }`}
                        >
                          {row.telePoints}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-tabular ${
                            focusMetric === 'combined'
                              ? 'text-base font-extrabold text-[var(--ink)]'
                              : 'text-xs font-semibold text-[var(--ink-secondary)]'
                          }`}
                        >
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
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-16">
      {tab !== 'hub' && (
        <div className="-mt-2 border-b border-[var(--border)] pb-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setTab('hub');
                setSearchQuery('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Усі розділи таблиці"
              title="Усі розділи таблиці"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>

            {canExportPng && (
              <button
                type="button"
                disabled={exportingPng}
                onClick={handleExportCurrentTablePng}
                className="min-btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0"
                title="Зберегти цю таблицю як зображення PNG"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{exportingPng ? 'Формування PNG...' : 'Експорт PNG'}</span>
              </button>
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
              {activeTabCard && (
                <activeTabCard.icon
                  className={`w-7 h-7 ${activeTabCard.gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`}
                />
              )}
              <span>{activeTabCard ? activeTabCard.label : 'Результати'}</span>
            </h1>
            {activeTabCard && (
              <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
                {activeTabCard.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Unified High-Contrast Scoreboard Header + 4-KPI Strip */}
      {tab === 'hub' && (
      <section className="min-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-0.5"
                aria-label="На головну"
                title="На головну"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] tracking-tight">
                Результати
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
                {config.contestName} {config.contestYear} · Синхронізований підрахунок балів журі та телеголосування.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[var(--border)]">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {selectedStage ? `Учасників (${selectedStage.title})` : 'Учасників сезону'}
            </div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {boardCountries.length}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Бюлетені журі
            </div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {boardJuryVotes.length}
              {(selectedStage ? selectedStage.voterCountryIds.length : boardCountries.length) > 0 && (
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  {' '}
                  / {selectedStage ? selectedStage.voterCountryIds.length : boardCountries.length}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Телеголоси
            </div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {boardTeleVotes.length}
            </div>
          </div>

          <div className="space-y-0.5 min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Поточний лідер
            </div>
            {!visible ? (
              <div className="text-sm font-bold text-[var(--ink-muted)]">Приховано</div>
            ) : winner && winner.totalPoints > 0 ? (
              <div className="flex items-center gap-2 min-w-0">
                <CountryFlag code={winner.country.code} size="sm" />
                <span className="text-sm font-bold text-[var(--ink)] truncate">
                  {winner.country.nameUk}
                </span>
                <span className="font-tabular text-sm font-extrabold text-[var(--accent)] shrink-0">
                  {winner.totalPoints}
                </span>
              </div>
            ) : (
              <div className="text-sm font-bold text-[var(--ink-muted)]">
                {boardCountries.length === 0 ? 'Немає учасників' : 'Очікування балів'}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Stage Switcher (flex-wrap so there is no horizontal scrollbar clipping bug) */}
      {visibleStages.length > 0 && tab !== 'archive' && (
        <div className="min-card p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
              <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Етап:</span>
            </span>
            {visibleStages.map((st) => {
              const active = selectedStage?.id === st.id;
              const isLiveNow = activeStage?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStageTouchedByUser(true);
                    setSelectedStageId(st.id);
                    setSearchQuery('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span>{st.title}</span>
                  {isLiveNow && (
                    <span
                      className={`text-[10px] font-semibold ${
                        active ? 'opacity-90' : 'text-[var(--ok)]'
                      }`}
                    >
                      · Зараз
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setStageTouchedByUser(true);
                setSelectedStageId('__season__');
                setSearchQuery('');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                !selectedStage
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              Загальний сезон
            </button>
          </div>
        </div>
      )}

      {/* Overview-style Liquid Glass Card Hub */}
      {tab === 'hub' && (
        <ScrollReveal>
          <section
            aria-label="Розділи результатів"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {tabCards.map(({ id, label, description, icon: Icon, gold }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setSearchQuery('');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-5 h-5 ${gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`} />
                  <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
                </div>
                <div className="font-display text-base font-extrabold text-[var(--ink)]">
                  {label}
                </div>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {description}
                </p>
              </button>
            ))}
          </section>
        </ScrollReveal>
      )}

      {/* Active View Body */}
      {tab === 'hub' ? null : tab === 'analytics' ? (
        <AffinityDiscrepancyPanel
          countriesOverride={boardCountries}
          juryVotesOverride={boardJuryVotes}
          teleVotesOverride={boardTeleVotes}
          juryStatusesOverride={boardJuryStatuses}
          scoresHidden={!visible}
        />
      ) : !visible && tab !== 'archive' ? (
        <div className="min-card p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center mx-auto text-[var(--ink-muted)]">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">
              Результати тимчасово приховані
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
              Таблиця стане доступною одразу після офіційного відкриття адміністратором.
            </p>
          </div>
          {archives.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('archive')}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Переглянути архів ({archives.length})</span>
            </button>
          )}
        </div>
      ) : tab === 'archive' ? (
        archives.length === 0 ? (
          <div className="min-card p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center mx-auto text-[var(--ink-muted)]">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                Архів порожній
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                Завершені сезони з’являться тут автоматично після публікації підсумків.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Wrapped archived contests switcher (ordered 1 -> N, no scrollbar clipping) */}
            <div className="min-card p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {orderedArchives.map((arch) => {
                  const active = selectedArchive?.id === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => {
                        setSelectedArchiveId(arch.id);
                        setSearchQuery('');
                      }}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                        active ? 'min-btn-primary' : 'min-btn-secondary'
                      }`}
                    >
                      <span>{arch.title}</span>
                      {arch.contestYear && (
                        <span className="font-tabular ml-1.5 opacity-70">{arch.contestYear}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedArchive && (
              <div className="space-y-4">
                <div className="min-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CountryFlag code={selectedArchive.winnerCode} size="lg" />
                    <div className="min-w-0">
                      <div className="text-xs text-[var(--ink-muted)]">
                        {[
                          [selectedArchive.hostCity, selectedArchive.hostCountry]
                            .filter(Boolean)
                            .join(', '),
                          selectedArchive.contestYear,
                        ]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        · Учасників:{' '}
                        <span className="font-tabular">{selectedArchive.standings.length}</span>
                      </div>
                      <h2 className="font-display text-lg sm:text-xl font-black text-[var(--ink)] truncate">
                        {selectedArchive.title}
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)] mt-0.5 truncate">
                        Переможець:{' '}
                        <strong className="text-[var(--ink)]">{selectedArchive.winnerNameUk}</strong> ·{' '}
                        {selectedArchive.winnerArtist} — «{selectedArchive.winnerSong}»
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-[var(--border)] shrink-0">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setEditingArchive(selectedArchive)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Змінити результати</span>
                      </button>
                    )}
                    <div className="text-right font-tabular">
                      <div className="text-[11px] text-[var(--ink-muted)]">Переможний бал</div>
                      <div className="text-2xl font-black text-[var(--accent)] leading-tight">
                        {selectedArchive.winnerTotalPoints}
                      </div>
                    </div>
                  </div>
                </div>

                {renderStandingsBoard(
                  archiveRows,
                  archiveMaxScore,
                  'combined',
                  `Підсумкова таблиця · ${selectedArchive.title}`,
                  `Учасників: ${selectedArchive.standings.length} · Журі та глядачі`
                )}
              </div>
            )}
          </div>
        )
      ) : tab === 'matrix' ? (
        <VotingMatrixPanel
          countries={boardCountries}
          juryVotes={boardJuryVotes}
          teleVotes={boardTeleVotes}
          leaderboard={leaderboard}
          config={config}
          notify={notify}
        />
      ) : sortedRows.length === 0 ? (
        <div className="min-card p-8 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center mx-auto text-[var(--accent)]">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-lg font-bold text-[var(--ink)]">
              Поточний сезон ще формується
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
              У «{config.contestName} {config.contestYear}» поки не додано країн-учасниць або голосів. Щойно список буде відкрито, тут з’явиться жива таблиця результатів.
            </p>
          </div>
          {archives.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setTab('archive')}
                className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span>Відкрити архів минулих сезонів ({archives.length})</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top-3 Podium Highlight Strip when votes exist */}
          {podiumRows.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {podiumRows.map((entry) => (
                <div
                  key={`${tab}-podium-${entry.code}`}
                  className="min-card p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-9 h-9 rounded-xl font-tabular text-xs font-black shrink-0 ${getRankTone(
                        entry.rank
                      )}`}
                    >
                      {String(entry.rank).padStart(2, '0')}
                    </span>
                    <CountryFlag code={entry.code} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[var(--ink)] truncate">
                        {entry.nameUk}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                        {entry.artist} · «{entry.songTitle}»
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-tabular shrink-0 pl-2">
                    <div className="text-xl font-black text-[var(--accent)] leading-none">
                      {entry.focusPoints}
                    </div>
                    <div className="text-[10px] text-[var(--ink-muted)] mt-1">
                      {tab === 'combined'
                        ? `Ж ${entry.juryPoints} · Г ${entry.telePoints}`
                        : `Разом ${entry.totalPoints}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {renderStandingsBoard(
            filteredLiveRows,
            liveMaxScore,
            tab === 'jury' ? 'jury' : tab === 'tele' ? 'tele' : 'combined',
            selectedStage
              ? `${selectedStage.title} · ${
                  tab === 'jury'
                    ? 'Рейтинг журі'
                    : tab === 'tele'
                      ? 'Рейтинг глядачів'
                      : 'Турнірна таблиця етапу'
                }`
              : tab === 'jury'
                ? 'Рейтинг професійного журі'
                : tab === 'tele'
                  ? 'Рейтинг телеголосування'
                  : 'Загальна турнірна таблиця',
            `${config.contestName} ${config.contestYear} · Учасників: ${sortedRows.length}${
              qualifiersCutoff > 0 ? ` · Проходять: ТОП-${qualifiersCutoff}` : ''
            }`
          )}

          {seasonNominations.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="min-card px-4 py-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">
                  Автоматичні номінації сезону
                </h2>
                <span className="font-tabular text-xs font-semibold text-[var(--ink-muted)]">
                  {seasonNominations.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {seasonNominations.map((nom) => (
                  <div
                    key={nom.id}
                    className="min-card sv-card-hover p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {nom.countryCode && <CountryFlag code={nom.countryCode} size="sm" />}
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                          {nom.title}
                        </div>
                        <div className="text-sm font-bold text-[var(--ink)] truncate">
                          {nom.winnerLabel}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] truncate">
                          {nom.sublabel}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-[var(--ink)] font-tabular whitespace-nowrap shrink-0">
                      {nom.valueLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {editingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={editingArchive}
          onClose={() => setEditingArchive(null)}
          notify={notify ?? (() => {})}
        />
      )}
    </div>
  );
}
