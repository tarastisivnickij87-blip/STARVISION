import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Globe2,
  MapPin,
  Minus,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import type { FirestoreArchive } from '../../lib/firestoreTypes';
import { compareSeasons, extractSeasonNumber } from '../../lib/seasonOrder';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';

type SortMode = 'chronological' | 'most' | 'least';

interface SeasonParticipantRow {
  key: string;
  archiveId?: string;
  orderIndex: number;
  seasonNumber: number | null;
  title: string;
  shortLabel: string;
  year: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  participantsCount: number;
  deltaFromPrev: number | null;
  pctChangeFromPrev: number | null;
  winnerCode?: string;
  winnerNameUk?: string;
  winnerArtist?: string;
  winnerSong?: string;
  winnerPoints?: number;
  avgPoints: number | null;
  semifinalsCount: number;
  finalistsCount: number;
  isCurrent: boolean;
}

interface SeasonsAnalyticsViewProps {
  embedded?: boolean;
  onBack?: () => void;
  onOpenArchive?: (archiveId: string) => void;
  onNavigateToArchive?: () => void;
}

function parseParticipantsFromSummary(summary?: string): number {
  if (!summary) return 0;
  const match = summary.match(/\b(\d{1,3})\b/);
  return match ? Number(match[1]) || 0 : 0;
}

function makeShortSeasonLabel(title: string, seasonNumber: number | null, fallbackIndex: number): string {
  if (seasonNumber !== null && Number.isFinite(seasonNumber)) {
    return `S${String(seasonNumber).padStart(2, '0')}`;
  }
  const trimmed = title.trim();
  if (trimmed.length <= 8) return trimmed;
  return `#${fallbackIndex + 1}`;
}

export function SeasonsAnalyticsView({
  embedded = false,
  onBack,
  onOpenArchive,
  onNavigateToArchive,
}: SeasonsAnalyticsViewProps) {
  const { config, countries, archives, contestHistories } = useFirebase();
  const [sortMode, setSortMode] = useState<SortMode>('chronological');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const analytics = useMemo(() => {
    const usedArchiveIds = new Set<string>();
    const rawItems: Array<{
      key: string;
      archiveId?: string;
      title: string;
      edition: string;
      year: string;
      hostCity: string;
      hostCountry: string;
      hostCountryCode: string;
      participantsCount: number;
      winnerCode?: string;
      winnerNameUk?: string;
      winnerArtist?: string;
      winnerSong?: string;
      winnerPoints?: number;
      avgPoints: number | null;
      sortOrder?: number;
      archivedAt?: FirestoreArchive['archivedAt'];
      countryCodes: string[];
      semifinalsCount: number;
      finalistsCount: number;
      isCurrent: boolean;
    }> = [];

    const collectSeasonCountries = (arch?: FirestoreArchive) => {
      const codes = new Set<string>();
      for (const s of arch?.standings ?? []) {
        const code = resolveCountryEntry({ code: s.code, nameUk: s.nameUk, nameEn: s.nameEn }).code.toUpperCase();
        if (code && code !== 'XX') codes.add(code);
      }
      for (const sf of arch?.semifinals ?? []) {
        for (const e of sf.entries) {
          const code = resolveCountryEntry({ code: e.code, nameUk: e.nameUk, nameEn: e.nameEn }).code.toUpperCase();
          if (code && code !== 'XX') codes.add(code);
        }
      }
      return Array.from(codes);
    };

    for (const hist of contestHistories) {
      const linked = hist.archiveId ? archives.find((a) => a.id === hist.archiveId) : undefined;
      if (linked) usedArchiveIds.add(linked.id);
      const standings = linked?.standings ?? [];
      const sortedStandings = [...standings].sort(
        (a, b) => (a.rank || 999) - (b.rank || 999) || b.totalPoints - a.totalPoints
      );
      const winner = sortedStandings[0];
      const totalPts = standings.reduce((sum, s) => sum + (Number(s.totalPoints) || 0), 0);
      const uniqueSeasonCodes = linked ? collectSeasonCountries(linked) : [];
      const hasSemifinalEntries = (linked?.semifinals ?? []).some((sf) => sf.entries.length > 0);
      const participantsCount =
        uniqueSeasonCodes.length > 0 && hasSemifinalEntries
          ? uniqueSeasonCodes.length
          : standings.length > 0
            ? standings.length
            : parseParticipantsFromSummary(hist.participantsSummary);

      const resolvedWinner = winner
        ? resolveCountryEntry({ code: winner.code, nameUk: winner.nameUk, nameEn: winner.nameEn })
        : null;

      rawItems.push({
        key: `h_${hist.id}`,
        archiveId: linked?.id,
        title: hist.contestName || linked?.title || hist.edition || 'STAR VISION',
        edition: hist.edition || '',
        year: hist.year || linked?.contestYear || '',
        hostCity: hist.hostCity || linked?.hostCity || '',
        hostCountry: hist.hostCountry || linked?.hostCountry || '',
        hostCountryCode: hist.hostCountryCode || '',
        participantsCount,
        winnerCode: resolvedWinner?.code || winner?.code,
        winnerNameUk: resolvedWinner?.uk || winner?.nameUk,
        winnerArtist: winner?.artist,
        winnerSong: winner?.songTitle,
        winnerPoints: winner ? Number(winner.totalPoints) || 0 : undefined,
        avgPoints: standings.length > 0 ? Math.round(totalPts / standings.length) : null,
        sortOrder:
          typeof hist.sortOrder === 'number' && hist.sortOrder > 0 ? hist.sortOrder : linked?.sortOrder,
        archivedAt: linked?.archivedAt,
        countryCodes: uniqueSeasonCodes,
        semifinalsCount: linked?.semifinals?.length ?? 0,
        finalistsCount: standings.length,
        isCurrent: false,
      });
    }

    for (const arch of archives) {
      if (usedArchiveIds.has(arch.id)) continue;
      const sortedStandings = [...arch.standings].sort(
        (a, b) => (a.rank || 999) - (b.rank || 999) || b.totalPoints - a.totalPoints
      );
      const winner = sortedStandings[0];
      const totalPts = arch.standings.reduce((sum, s) => sum + (Number(s.totalPoints) || 0), 0);
      const resolvedWinner = winner
        ? resolveCountryEntry({ code: winner.code, nameUk: winner.nameUk, nameEn: winner.nameEn })
        : null;
      const uniqueSeasonCodes = collectSeasonCountries(arch);
      const hasSemifinalEntries = (arch.semifinals ?? []).some((sf) => sf.entries.length > 0);
      const participantsCount =
        hasSemifinalEntries && uniqueSeasonCodes.length > 0
          ? uniqueSeasonCodes.length
          : arch.standings.length;

      rawItems.push({
        key: `a_${arch.id}`,
        archiveId: arch.id,
        title: arch.title || arch.contestName || 'STAR VISION',
        edition: '',
        year: arch.contestYear || '',
        hostCity: arch.hostCity || '',
        hostCountry: arch.hostCountry || '',
        hostCountryCode: '',
        participantsCount,
        winnerCode: resolvedWinner?.code || winner?.code,
        winnerNameUk: resolvedWinner?.uk || winner?.nameUk,
        winnerArtist: winner?.artist,
        winnerSong: winner?.songTitle,
        winnerPoints: winner ? Number(winner.totalPoints) || 0 : undefined,
        avgPoints: arch.standings.length > 0 ? Math.round(totalPts / arch.standings.length) : null,
        sortOrder: arch.sortOrder,
        archivedAt: arch.archivedAt,
        countryCodes: uniqueSeasonCodes,
        semifinalsCount: arch.semifinals?.length ?? 0,
        finalistsCount: arch.standings.length,
        isCurrent: false,
      });
    }

    rawItems.sort((a, b) =>
      compareSeasons(
        {
          sortOrder: a.sortOrder,
          edition: a.edition,
          title: a.title,
          year: a.year,
          archivedAt: a.archivedAt,
        },
        {
          sortOrder: b.sortOrder,
          edition: b.edition,
          title: b.title,
          year: b.year,
          archivedAt: b.archivedAt,
        }
      )
    );

    // Append current live season if not already archived with the same title or season number
    const currentTitle = (config.contestName || 'STAR VISION').trim();
    const currentSeasonNum = extractSeasonNumber(currentTitle);
    const alreadyArchived = rawItems.some((item) => {
      if (item.title.trim().toLowerCase() === currentTitle.toLowerCase()) return true;
      const itemNum = extractSeasonNumber(item.edition || item.title);
      return currentSeasonNum !== null && itemNum === currentSeasonNum;
    });

    if (!alreadyArchived && (countries.length > 0 || rawItems.length > 0)) {
      rawItems.push({
        key: '__current_season__',
        title: currentTitle,
        edition: '',
        year: config.contestYear || '',
        hostCity: config.hostCity || '',
        hostCountry: config.hostCountry || '',
        hostCountryCode: config.hostCountryCode || '',
        participantsCount: countries.filter((c) => c.active !== false).length || countries.length,
        avgPoints: null,
        countryCodes: countries.map((c) => c.code.toUpperCase()),
        semifinalsCount: 0,
        finalistsCount: countries.filter((c) => c.active !== false).length || countries.length,
        isCurrent: true,
      });
    }

    const uniqueCountries = new Set<string>();
    const rows: SeasonParticipantRow[] = rawItems.map((item, idx) => {
      for (const code of item.countryCodes) {
        if (code && code !== 'XX') uniqueCountries.add(code);
      }
      const prev = idx > 0 ? rawItems[idx - 1] : null;
      const deltaFromPrev =
        prev && prev.participantsCount > 0 && item.participantsCount > 0
          ? item.participantsCount - prev.participantsCount
          : null;
      const pctChangeFromPrev =
        prev && prev.participantsCount > 0 && deltaFromPrev !== null
          ? Math.round((deltaFromPrev / prev.participantsCount) * 100)
          : null;
      const seasonNumber = extractSeasonNumber(item.edition || item.title);

      return {
        key: item.key,
        archiveId: item.archiveId,
        orderIndex: idx + 1,
        seasonNumber,
        title: item.title,
        shortLabel: makeShortSeasonLabel(item.title, seasonNumber, idx),
        year: item.year,
        hostCity: item.hostCity,
        hostCountry: item.hostCountry,
        hostCountryCode: item.hostCountryCode,
        participantsCount: item.participantsCount,
        deltaFromPrev,
        pctChangeFromPrev,
        winnerCode: item.winnerCode,
        winnerNameUk: item.winnerNameUk,
        winnerArtist: item.winnerArtist,
        winnerSong: item.winnerSong,
        winnerPoints: item.winnerPoints,
        avgPoints: item.avgPoints,
        semifinalsCount: item.semifinalsCount,
        finalistsCount: item.finalistsCount,
        isCurrent: item.isCurrent,
      };
    });

    const rowsWithCounts = rows.filter((r) => r.participantsCount > 0);
    const totalEntries = rowsWithCounts.reduce((sum, r) => sum + r.participantsCount, 0);
    const avgParticipants =
      rowsWithCounts.length > 0 ? Math.round((totalEntries / rowsWithCounts.length) * 10) / 10 : 0;
    const maxRow = rowsWithCounts.reduce<SeasonParticipantRow | null>(
      (best, cur) => (!best || cur.participantsCount > best.participantsCount ? cur : best),
      null
    );
    const minRow = rowsWithCounts.reduce<SeasonParticipantRow | null>(
      (best, cur) => (!best || cur.participantsCount < best.participantsCount ? cur : best),
      null
    );

    const biggestGrowth = rows.reduce<SeasonParticipantRow | null>(
      (best, cur) =>
        cur.deltaFromPrev !== null &&
        cur.deltaFromPrev > 0 &&
        (!best || cur.deltaFromPrev > (best.deltaFromPrev ?? 0))
          ? cur
          : best,
      null
    );
    const biggestDrop = rows.reduce<SeasonParticipantRow | null>(
      (best, cur) =>
        cur.deltaFromPrev !== null &&
        cur.deltaFromPrev < 0 &&
        (!best || cur.deltaFromPrev < (best.deltaFromPrev ?? 0))
          ? cur
          : best,
      null
    );

    const firstWithCount = rowsWithCounts[0] ?? null;
    const lastWithCount = rowsWithCounts[rowsWithCounts.length - 1] ?? null;
    const overallDelta =
      firstWithCount && lastWithCount && firstWithCount.key !== lastWithCount.key
        ? lastWithCount.participantsCount - firstWithCount.participantsCount
        : null;

    return {
      rows,
      archivedCount: rows.filter((r) => !r.isCurrent).length,
      hasCurrent: rows.some((r) => r.isCurrent),
      totalEntries,
      avgParticipants,
      maxRow,
      minRow,
      maxCount: maxRow?.participantsCount || 1,
      uniqueCountriesCount: uniqueCountries.size,
      biggestGrowth,
      biggestDrop,
      firstWithCount,
      lastWithCount,
      overallDelta,
    };
  }, [archives, contestHistories, countries, config.contestName, config.contestYear, config.hostCity, config.hostCountry, config.hostCountryCode]);

  const sortedRows = useMemo(() => {
    const list = [...analytics.rows];
    if (sortMode === 'most') {
      return list.sort((a, b) => b.participantsCount - a.participantsCount || a.orderIndex - b.orderIndex);
    }
    if (sortMode === 'least') {
      return list.sort((a, b) => a.participantsCount - b.participantsCount || a.orderIndex - b.orderIndex);
    }
    return list;
  }, [analytics.rows, sortMode]);

  const avgPercent =
    analytics.maxCount > 0 ? Math.min(100, Math.round((analytics.avgParticipants / analytics.maxCount) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header (omitted when embedded inside InteractiveExtrasView) */}
      {!embedded && (
        <ScrollReveal>
          <section className="min-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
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
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] flex items-center gap-2.5">
                  <BarChart3 className="w-6 h-6 text-[var(--accent)] shrink-0" />
                  <span>Учасники за сезонами</span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                  Повна динаміка кількості учасників від першого до останнього сезону STAR VISION із порівнянням та аналітикою.
                </p>
              </div>
            </div>
            {onNavigateToArchive && (
              <button
                type="button"
                onClick={onNavigateToArchive}
                className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
              >
                <span>Відкрити архів</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </section>
        </ScrollReveal>
      )}

      {/* KPI Summary Cards */}
      <ScrollReveal delayMs={40}>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="min-card p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
              <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Усього сезонів</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--ink)]">
              {analytics.rows.length}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
              В архіві: {analytics.archivedCount}
              {analytics.hasCurrent ? ' · +1 поточний' : ''}
            </div>
          </div>

          <div className="min-card p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Усього заявок</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--ink)]">
              {analytics.totalEntries}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
              Унікальних країн: {analytics.uniqueCountriesCount}
            </div>
          </div>

          <div className="min-card p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--ok)]" />
              <span>Середнє за сезон</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--ink)]">
              {analytics.avgParticipants}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
              {analytics.minRow
                ? `Мін: ${analytics.minRow.participantsCount} (${analytics.minRow.shortLabel})`
                : 'За всіма сезонами'}
            </div>
          </div>

          <div className="min-card p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
              <Trophy className="w-3.5 h-3.5 text-[var(--gold)]" />
              <span>Рекорд сезону</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--gold)]">
              {analytics.maxRow ? analytics.maxRow.participantsCount : 0}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] truncate">
              {analytics.maxRow ? analytics.maxRow.title : 'Немає даних'}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {analytics.rows.length === 0 ? (
        <section className="min-card p-10 text-center space-y-2">
          <Users className="w-8 h-8 mx-auto text-[var(--ink-muted)] opacity-60" />
          <p className="font-display text-base font-bold text-[var(--ink)]">
            Дані по сезонах ще завантажуються
          </p>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
            Щойно з’являться архіви сезонів або країни поточного конкурсу, тут автоматично побудується графік і таблиця.
          </p>
        </section>
      ) : (
        <>
          {/* Bar Chart */}
          <ScrollReveal delayMs={70}>
            <section className="min-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">
                    Динаміка кількості учасників
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Пунктирна лінія показує середнє значення ({analytics.avgParticipants} уч.). Натисніть на стовпчик, щоб виділити сезон.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)]" />
                    <span>Архів</span>
                  </span>
                  {analytics.hasCurrent && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[var(--gold)]" />
                      <span>Поточний</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto pb-2 min-scroll">
                <div
                  className="relative h-56 flex items-end gap-2 sm:gap-3 pt-8 px-1 border-b border-[var(--border)]"
                  style={{ minWidth: `${Math.max(320, analytics.rows.length * 52)}px` }}
                >
                  {/* Average reference line */}
                  {analytics.avgParticipants > 0 && (
                    <div
                      className="absolute left-0 right-0 border-t border-dashed border-[var(--ink-muted)]/55 pointer-events-none z-10"
                      style={{ bottom: `calc(${avgPercent}% * 0.82)` }}
                    >
                      <span className="absolute right-0 -top-4 text-[10px] font-tabular font-semibold text-[var(--ink-muted)] bg-[var(--surface)]/80 px-1 rounded">
                        сер. {analytics.avgParticipants}
                      </span>
                    </div>
                  )}

                  {analytics.rows.map((row) => {
                    const heightPct =
                      analytics.maxCount > 0
                        ? Math.max(4, Math.round((row.participantsCount / analytics.maxCount) * 82))
                        : 4;
                    const isSelected = selectedKey === row.key;
                    const isMax = analytics.maxRow?.key === row.key && row.participantsCount > 0;

                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => setSelectedKey(isSelected ? null : row.key)}
                        className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer focus:outline-none min-w-[40px]"
                        title={`${row.title}: ${row.participantsCount} учасників`}
                      >
                        <span
                          className={`text-xs font-tabular font-bold mb-1 transition-transform group-hover:scale-110 ${
                            isMax
                              ? 'text-[var(--gold)]'
                              : row.isCurrent
                              ? 'text-[var(--gold)]'
                              : 'text-[var(--ink)]'
                          }`}
                        >
                          {row.participantsCount}
                        </span>
                        <div
                          className={`w-full max-w-[42px] rounded-t-xl transition-all duration-300 relative ${
                            row.isCurrent
                              ? 'bg-[var(--gold)]/85 hover:bg-[var(--gold)]'
                              : isMax
                              ? 'bg-[var(--accent)] ring-2 ring-[var(--gold)]/60'
                              : 'bg-[var(--accent)]/80 hover:bg-[var(--accent)]'
                          } ${isSelected ? 'ring-2 ring-[var(--ink)] brightness-110' : ''}`}
                          style={{ height: `${row.participantsCount > 0 ? heightPct : 2}%` }}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* X-axis labels */}
                <div
                  className="flex items-start gap-2 sm:gap-3 pt-2 px-1"
                  style={{ minWidth: `${Math.max(320, analytics.rows.length * 52)}px` }}
                >
                  {analytics.rows.map((row) => {
                    const isSelected = selectedKey === row.key;
                    return (
                      <div
                        key={row.key}
                        className={`flex-1 text-center min-w-[40px] transition-colors ${
                          isSelected ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <div className="text-[11px] font-tabular font-semibold truncate">
                          {row.shortLabel}
                        </div>
                        {row.year && (
                          <div className="text-[10px] font-tabular opacity-75 truncate">{row.year}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* Season-by-season Cards */}
          <ScrollReveal delayMs={100}>
            <section className="space-y-4">
              <div className="min-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">
                    Усі сезони у картках
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Кількість учасників, зміна до попереднього сезону та переможець кожного випуску.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1 self-start sm:self-center">
                  {(
                    [
                      { id: 'chronological', label: 'За порядком' },
                      { id: 'most', label: 'Найбільше' },
                      { id: 'least', label: 'Найменше' },
                    ] as Array<{ id: SortMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortMode(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        sortMode === opt.id
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {sortedRows.map((row) => {
                  const barPct =
                    analytics.maxCount > 0
                      ? Math.min(100, Math.round((row.participantsCount / analytics.maxCount) * 100))
                      : 0;
                  const isSelected = selectedKey === row.key;
                  const isMax = analytics.maxRow?.key === row.key && row.participantsCount > 0;

                  return (
                    <article
                      key={row.key}
                      onClick={() => setSelectedKey(isSelected ? null : row.key)}
                      className={`min-card p-4 sm:p-5 space-y-3.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                          : row.isCurrent
                            ? 'border-[var(--gold)]/45'
                            : 'sv-glass-hover'
                      }`}
                    >
                      {/* Top row: Season title & host info */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-tabular text-xs font-bold text-[var(--ink-muted)]">
                              #{String(row.orderIndex).padStart(2, '0')}
                            </span>
                            {row.isCurrent && (
                              <span className="text-[11px] font-bold text-[var(--gold)]">
                                · Поточний
                              </span>
                            )}
                            {isMax && !row.isCurrent && (
                              <span className="text-[11px] font-bold text-[var(--accent)]">
                                · Рекорд
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-base font-extrabold text-[var(--ink)] truncate mt-0.5">
                            {row.title}
                          </h3>
                          <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] mt-1">
                            {row.hostCountryCode && (
                              <CountryFlag code={row.hostCountryCode} size="sm" />
                            )}
                            <span className="font-tabular truncate">
                              {row.year || '—'}
                              {row.hostCity
                                ? ` · ${row.hostCity}`
                                : row.hostCountry
                                  ? ` · ${row.hostCountry}`
                                  : ''}
                              {row.semifinalsCount > 0
                                ? ` · Півфіналів: ${row.semifinalsCount} · Фінал: ${row.finalistsCount}`
                                : ''}
                            </span>
                          </div>
                        </div>

                        {row.archiveId && onOpenArchive && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenArchive(row.archiveId!);
                            }}
                            className="min-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] cursor-pointer shrink-0"
                          >
                            <span>Деталі</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {/* Middle block: Participants count + delta + bar */}
                      <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-display text-2xl font-black font-tabular text-[var(--ink)]">
                              {row.participantsCount}
                            </span>
                            <span className="text-xs text-[var(--ink-muted)] font-medium">
                              учасників
                            </span>
                          </div>

                          <div className="text-xs font-tabular">
                            {row.deltaFromPrev === null ? (
                              <span className="text-[var(--ink-muted)] inline-flex items-center gap-0.5">
                                <Minus className="w-3 h-3" />
                                <span>старт</span>
                              </span>
                            ) : row.deltaFromPrev > 0 ? (
                              <span className="text-[var(--ok)] font-bold inline-flex items-center gap-0.5">
                                <ArrowUpRight className="w-3.5 h-3.5" />
                                <span>+{row.deltaFromPrev}</span>
                                {row.pctChangeFromPrev !== null && (
                                  <span className="font-normal opacity-80 text-[10.5px]">
                                    (+{row.pctChangeFromPrev}%)
                                  </span>
                                )}
                              </span>
                            ) : row.deltaFromPrev < 0 ? (
                              <span className="text-[var(--warn)] font-bold inline-flex items-center gap-0.5">
                                <ArrowDownRight className="w-3.5 h-3.5" />
                                <span>{row.deltaFromPrev}</span>
                                {row.pctChangeFromPrev !== null && (
                                  <span className="font-normal opacity-80 text-[10.5px]">
                                    ({row.pctChangeFromPrev}%)
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)] inline-flex items-center gap-0.5">
                                <Minus className="w-3 h-3" />
                                <span>0</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              row.isCurrent ? 'bg-[var(--gold)]' : 'bg-[var(--accent)]'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Footer: Winner / Status */}
                      <div className="pt-2 border-t border-[var(--border)] text-xs">
                        {row.isCurrent ? (
                          <div className="text-[var(--ink-muted)] inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[var(--gold)] shrink-0" />
                            <span>
                              {row.participantsCount > 0
                                ? 'Триває сезон / реєстрація'
                                : 'Очікує учасників'}
                            </span>
                          </div>
                        ) : row.winnerNameUk ? (
                          <div className="flex items-center gap-2 min-w-0">
                            {row.winnerCode && <CountryFlag code={row.winnerCode} size="sm" />}
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-[var(--ink)] truncate flex items-center gap-1.5">
                                <span className="truncate">{row.winnerNameUk}</span>
                                {typeof row.winnerPoints === 'number' && row.winnerPoints > 0 && (
                                  <span className="font-tabular text-[var(--gold)] font-extrabold shrink-0">
                                    {row.winnerPoints} б.
                                  </span>
                                )}
                              </div>
                              {(row.winnerArtist || row.winnerSong) && (
                                <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                  {row.winnerArtist}
                                  {row.winnerSong ? ` — «${row.winnerSong}»` : ''}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[var(--ink-muted)]">Результати не додані</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </ScrollReveal>

          {/* Extra Analytics */}
          <ScrollReveal delayMs={130}>
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="min-card p-5 space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                  <Globe2 className="w-4 h-4 text-[var(--accent)]" />
                  Загальний тренд росту
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {analytics.firstWithCount &&
                  analytics.lastWithCount &&
                  analytics.overallDelta !== null ? (
                    <>
                      Від сезону <strong className="text-[var(--ink)]">{analytics.firstWithCount.title}</strong> (
                      <span className="font-tabular font-semibold">{analytics.firstWithCount.participantsCount}</span> уч.) до{' '}
                      <strong className="text-[var(--ink)]">{analytics.lastWithCount.title}</strong> (
                      <span className="font-tabular font-semibold">{analytics.lastWithCount.participantsCount}</span> уч.) кількість учасників{' '}
                      {analytics.overallDelta > 0 ? (
                        <strong className="text-[var(--ok)] font-tabular">зросла на +{analytics.overallDelta}</strong>
                      ) : analytics.overallDelta < 0 ? (
                        <strong className="text-[var(--warn)] font-tabular">зменшилась на {analytics.overallDelta}</strong>
                      ) : (
                        <strong className="text-[var(--ink)]">залишилася незмінною</strong>
                      )}
                      . За всю історію участь взяли{' '}
                      <strong className="text-[var(--ink)] font-tabular">{analytics.uniqueCountriesCount}</strong> унікальних країн.
                    </>
                  ) : (
                    <>
                      Поки зафіксовано <strong className="text-[var(--ink)] font-tabular">{analytics.uniqueCountriesCount}</strong> унікальних країн. Додайте більше сезонів в архів, щоб побачити повний тренд росту.
                    </>
                  )}
                </p>
              </div>

              <div className="min-card p-5 space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--ok)]" />
                  Найбільші стрибки між сезонами
                </h3>
                <div className="space-y-1.5 text-xs text-[var(--ink-secondary)]">
                  <div className="flex items-center justify-between gap-2">
                    <span>Найбільший приріст:</span>
                    {analytics.biggestGrowth ? (
                      <span className="font-tabular font-bold text-[var(--ok)]">
                        {analytics.biggestGrowth.title} (+{analytics.biggestGrowth.deltaFromPrev})
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">—</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Найбільше падіння:</span>
                    {analytics.biggestDrop ? (
                      <span className="font-tabular font-bold text-[var(--warn)]">
                        {analytics.biggestDrop.title} ({analytics.biggestDrop.deltaFromPrev})
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">—</span>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </ScrollReveal>
        </>
      )}
    </div>
  );
}
