import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Crown,
  Globe,
  MapPin,
  Medal,
  Music2,
  Search,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { compareSeasons, extractSeasonNumber } from '../../lib/seasonOrder';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { CountryFlag } from '../CountryFlag';

interface HallOfFameViewProps {
  onBack?: () => void;
  onOpenArchive: (archiveId: string) => void;
  onOpenCountry: (countryCode: string) => void;
  onOpenRecords?: () => void;
}

type SortMode = 'newest' | 'oldest' | 'points';

interface ChampionEntry {
  archiveId: string;
  seasonNumber: number | null;
  seasonLabel: string;
  title: string;
  contestName: string;
  year: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  slogan: string;
  trophyTitle: string;
  winnerCode: string;
  winnerNameUk: string;
  winnerArtist: string;
  winnerSong: string;
  totalPoints: number;
  juryPoints: number;
  telePoints: number;
  participantsCount: number;
  runnerUpCode: string;
  runnerUpNameUk: string;
  runnerUpPoints: number;
  thirdCode: string;
  thirdNameUk: string;
  thirdPoints: number;
  thirdGap: number | null;
  margin: number | null;
  designImageUrl: string;
  orderIndex: number;
}

function cleanText(val?: string): string {
  const s = (val || '').trim();
  if (!s || /^(?:—|–|-)$/.test(s)) return '';
  return s;
}

export function HallOfFameView({
  onBack,
  onOpenArchive,
  onOpenCountry,
  onOpenRecords,
}: HallOfFameViewProps) {
  const { archives, contestHistories } = useFirebase();
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [queryText, setQueryText] = useState('');

  const { champions, multiWinners, stats, maxPoints } = useMemo(() => {
    const historyByArchive = new Map<string, (typeof contestHistories)[number]>();
    for (const h of contestHistories) {
      if (h.archiveId) historyByArchive.set(h.archiveId, h);
    }

    const ordered = [...archives].sort((a, b) =>
      compareSeasons(
        { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
        { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
      )
    );

    const list: ChampionEntry[] = ordered.map((arch, idx) => {
      const hist = historyByArchive.get(arch.id);
      const sortedStandings = [...(arch.standings || [])].sort((a, b) => {
        if (a.rank > 0 && b.rank > 0 && a.rank !== b.rank) return a.rank - b.rank;
        return (b.totalPoints || 0) - (a.totalPoints || 0);
      });
      const first = sortedStandings[0];
      const second = sortedStandings[1];
      const third = sortedStandings[2];

      const resolvedWinner = resolveCountryEntry({
        code: arch.winnerCode || first?.code || '',
        nameUk: arch.winnerNameUk || first?.nameUk || '',
        nameEn: arch.winnerNameEn || first?.nameEn || '',
      });
      const winnerCode =
        resolvedWinner.code !== 'XX'
          ? resolvedWinner.code
          : normalizeIsoAlpha2(arch.winnerCode || first?.code || '');
      const winnerNameUk =
        resolvedWinner.code !== 'XX'
          ? resolvedWinner.uk
          : cleanText(arch.winnerNameUk) || cleanText(first?.nameUk) || winnerCode || '—';

      const totalPoints = Math.max(
        Number(arch.winnerTotalPoints) || 0,
        Number(first?.totalPoints) || 0
      );
      const juryPoints = Number(first?.juryPoints) || 0;
      const telePoints = Number(first?.telePoints) || 0;

      const resolvedRunner = second
        ? resolveCountryEntry({
            code: second.code || '',
            nameUk: second.nameUk || '',
            nameEn: second.nameEn || '',
          })
        : null;
      const runnerUpCode = second
        ? resolvedRunner && resolvedRunner.code !== 'XX'
          ? resolvedRunner.code
          : normalizeIsoAlpha2(second.code || '')
        : '';
      const runnerUpNameUk = second
        ? resolvedRunner && resolvedRunner.code !== 'XX'
          ? resolvedRunner.uk
          : cleanText(second.nameUk) || runnerUpCode
        : '';
      const runnerUpPoints = second ? Number(second.totalPoints) || 0 : 0;
      const margin =
        second && totalPoints > 0 && runnerUpPoints > 0
          ? totalPoints - runnerUpPoints
          : null;

      const resolvedThird = third
        ? resolveCountryEntry({
            code: third.code || '',
            nameUk: third.nameUk || '',
            nameEn: third.nameEn || '',
          })
        : null;
      const thirdCode = third
        ? resolvedThird && resolvedThird.code !== 'XX'
          ? resolvedThird.code
          : normalizeIsoAlpha2(third.code || '')
        : '';
      const thirdNameUk = third
        ? resolvedThird && resolvedThird.code !== 'XX'
          ? resolvedThird.uk
          : cleanText(third.nameUk) || thirdCode
        : '';
      const thirdPoints = third ? Number(third.totalPoints) || 0 : 0;
      const thirdGap =
        third && totalPoints > 0 && thirdPoints > 0
          ? totalPoints - thirdPoints
          : null;

      const hostCity = cleanText(hist?.hostCity) || cleanText(arch.hostCity);
      const rawHostCountry = cleanText(hist?.hostCountry) || cleanText(arch.hostCountry);
      const hostCountry = rawHostCountry === 'Telegram архів' ? '' : rawHostCountry;
      const hostCountryCode = hist?.hostCountryCode
        ? normalizeIsoAlpha2(hist.hostCountryCode)
        : '';

      const seasonNumber = extractSeasonNumber(hist?.edition, arch.contestName, arch.title);
      const seasonLabel = seasonNumber
        ? `#${String(seasonNumber).padStart(2, '0')}`
        : `#${String(idx + 1).padStart(2, '0')}`;

      return {
        archiveId: arch.id,
        seasonNumber,
        seasonLabel,
        title: arch.title,
        contestName: cleanText(arch.contestName) || arch.title,
        year: cleanText(hist?.year) || cleanText(arch.contestYear),
        hostCity,
        hostCountry,
        hostCountryCode,
        slogan: cleanText(hist?.slogan),
        trophyTitle: cleanText(hist?.trophyTitle),
        winnerCode,
        winnerNameUk,
        winnerArtist: cleanText(arch.winnerArtist) || cleanText(first?.artist) || 'Виконавець',
        winnerSong: cleanText(arch.winnerSong) || cleanText(first?.songTitle) || 'Пісня-переможниця',
        totalPoints,
        juryPoints,
        telePoints,
        participantsCount: sortedStandings.length,
        runnerUpCode,
        runnerUpNameUk,
        runnerUpPoints,
        thirdCode,
        thirdNameUk,
        thirdPoints,
        thirdGap,
        margin,
        designImageUrl: cleanText(arch.designImageUrl),
        orderIndex: idx,
      };
    });

    const winsMap = new Map<
      string,
      { code: string; nameUk: string; wins: number; totalPoints: number; seasons: string[] }
    >();
    for (const c of list) {
      if (!c.winnerCode || c.winnerCode === 'XX') continue;
      const existing = winsMap.get(c.winnerCode) || {
        code: c.winnerCode,
        nameUk: c.winnerNameUk,
        wins: 0,
        totalPoints: 0,
        seasons: [],
      };
      existing.wins += 1;
      existing.totalPoints += c.totalPoints;
      existing.seasons.push(c.seasonLabel);
      winsMap.set(c.winnerCode, existing);
    }

    const sortedWinners = Array.from(winsMap.values()).sort(
      (a, b) => b.wins - a.wins || b.totalPoints - a.totalPoints
    );

    const scored = list.filter((c) => c.totalPoints > 0);
    const highest = scored.length
      ? [...scored].sort((a, b) => b.totalPoints - a.totalPoints)[0]
      : null;
    const withMargin = list.filter((c) => c.margin !== null && c.margin >= 0);
    const biggestMargin = withMargin.length
      ? [...withMargin].sort((a, b) => (b.margin ?? 0) - (a.margin ?? 0))[0]
      : null;
    const avgScore = scored.length
      ? Math.round(scored.reduce((acc, c) => acc + c.totalPoints, 0) / scored.length)
      : 0;

    return {
      champions: list,
      multiWinners: sortedWinners,
      maxPoints: highest?.totalPoints || 1,
      stats: {
        totalSeasons: list.length,
        uniqueCountries: sortedWinners.length,
        topCountry: sortedWinners[0] || null,
        highest,
        biggestMargin,
        avgScore,
      },
    };
  }, [archives, contestHistories]);

  const filteredChampions = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const base = q
      ? champions.filter((c) => {
          return (
            c.title.toLowerCase().includes(q) ||
            c.contestName.toLowerCase().includes(q) ||
            c.winnerNameUk.toLowerCase().includes(q) ||
            c.winnerCode.toLowerCase().includes(q) ||
            c.winnerArtist.toLowerCase().includes(q) ||
            c.winnerSong.toLowerCase().includes(q) ||
            c.hostCity.toLowerCase().includes(q) ||
            c.year.toLowerCase().includes(q)
          );
        })
      : champions;

    if (sortMode === 'oldest') {
      return [...base].sort((a, b) => a.orderIndex - b.orderIndex);
    }
    if (sortMode === 'points') {
      return [...base].sort((a, b) => b.totalPoints - a.totalPoints || b.orderIndex - a.orderIndex);
    }
    return [...base].sort((a, b) => b.orderIndex - a.orderIndex);
  }, [champions, queryText, sortMode]);

  const chartItems = useMemo(() => {
    return [...champions]
      .filter((c) => c.totalPoints > 0)
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [champions]);

  return (
    <div className="space-y-6 pb-16 -mt-2">
      {/* Compact Header with circular back button */}
      <div className="border-b border-[var(--border)] pb-3.5 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Назад"
                title="Назад"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
                <Crown className="w-7 h-7 text-[var(--gold)] shrink-0" />
                <span className="truncate">Зала слави</span>
              </h1>
            </div>
          </div>

          {onOpenRecords && (
            <button
              type="button"
              onClick={onOpenRecords}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[var(--gold)]" />
              <span className="hidden sm:inline">Рекорди й таблиця</span>
              <span className="sm:hidden">Рекорди</span>
            </button>
          )}
        </div>
        <p className="text-sm text-[var(--ink-muted)] font-medium">
          Вітрина переможців усіх минулих сезонів: країна, артист, пісня, місто проведення, бали та порівняння результатів.
        </p>
      </div>

      {champions.length === 0 ? (
        <div className="min-card p-10 text-center space-y-3">
          <Crown className="w-10 h-10 text-[var(--gold)] mx-auto opacity-80" />
          <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
            Ще немає збережених чемпіонів
          </h2>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto leading-relaxed">
            Щойно в архіві з’являться завершені сезони конкурсу, Зала слави автоматично збере всіх переможців та порівняє їхні результати.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="min-card p-4 sm:p-5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[var(--gold)]" />
                <span>Усього сезонів</span>
              </div>
              <div className="font-tabular text-2xl sm:text-3xl font-black text-[var(--ink)]">
                {stats.totalSeasons}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                в архіві переможців
              </div>
            </div>

            <div className="min-card p-4 sm:p-5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Країн-переможниць</span>
              </div>
              <div className="font-tabular text-2xl sm:text-3xl font-black text-[var(--ink)]">
                {stats.uniqueCountries}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {stats.topCountry
                  ? `Лідер: ${stats.topCountry.nameUk} (${stats.topCountry.wins})`
                  : '—'}
              </div>
            </div>

            <div className="min-card p-4 sm:p-5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[var(--gold)]" />
                <span>Рекорд переможця</span>
              </div>
              <div className="font-tabular text-2xl sm:text-3xl font-black text-[var(--gold)]">
                {stats.highest ? stats.highest.totalPoints : '—'}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {stats.highest
                  ? `${stats.highest.winnerNameUk} · ${stats.highest.seasonLabel}`
                  : `Сер. бал: ${stats.avgScore || '—'}`}
              </div>
            </div>

            <div className="min-card p-4 sm:p-5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{stats.biggestMargin ? 'Найбільший відрив' : 'Середній бал'}</span>
              </div>
              <div className="font-tabular text-2xl sm:text-3xl font-black text-[var(--accent)]">
                {stats.biggestMargin
                  ? `+${stats.biggestMargin.margin}`
                  : stats.avgScore || '—'}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                {stats.biggestMargin
                  ? `${stats.biggestMargin.winnerNameUk} · ${stats.biggestMargin.seasonLabel}`
                  : 'серед усіх чемпіонів'}
              </div>
            </div>
          </section>

          {/* Multi-winners / Champions ranking chips */}
          {multiWinners.length > 0 && (
            <section className="min-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Medal className="w-4 h-4 text-[var(--gold)]" />
                  <span>Країни за кількістю титулів</span>
                </h2>
                <span className="text-[11px] font-tabular text-[var(--ink-muted)]">
                  {multiWinners.length} {multiWinners.length === 1 ? 'країна' : 'країн'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {multiWinners.map((w) => (
                  <button
                    key={w.code}
                    type="button"
                    onClick={() => onOpenCountry(w.code)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--gold)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer text-xs"
                  >
                    <CountryFlag code={w.code} size="sm" />
                    <span className="font-bold text-[var(--ink)]">{w.nameUk}</span>
                    <span className="inline-flex items-center gap-1 font-tabular font-black text-[var(--gold)]">
                      <Crown className="w-3 h-3" />
                      {w.wins}
                    </span>
                    <span className="text-[10px] font-tabular text-[var(--ink-muted)] hidden sm:inline">
                      ({w.seasons.join(', ')})
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Filter & Sort Controls */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Пошук переможця, пісні, міста чи року..."
                className="min-input w-full pl-9 pr-9 py-2 text-xs sm:text-sm"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  aria-label="Очистити пошук"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  ['newest', 'Спочатку нові'],
                  ['oldest', 'З 1-го сезону'],
                  ['points', 'За балами'],
                ] as Array<[SortMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  className={`px-3 py-1.5 rounded-xl font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    sortMode === mode
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-[var(--border)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Champions Grid */}
          {filteredChampions.length === 0 ? (
            <div className="min-card p-8 text-center text-xs text-[var(--ink-muted)]">
              За запитом «{queryText}» переможців не знайдено.
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {filteredChampions.map((champ) => {
                const hasBreakdown = champ.juryPoints > 0 || champ.telePoints > 0;
                const breakdownSum = Math.max(1, champ.juryPoints + champ.telePoints);
                const juryPct = Math.round((champ.juryPoints / breakdownSum) * 100);
                const telePct = 100 - juryPct;
                const isRecordScore =
                  stats.highest &&
                  champ.totalPoints > 0 &&
                  champ.totalPoints === stats.highest.totalPoints;

                return (
                  <article
                    key={champ.archiveId}
                    className="relative min-card sv-glass-hover rounded-3xl overflow-hidden flex flex-col justify-between transition-all group"
                  >
                    {champ.designImageUrl ? (
                      <>
                        <div
                          className="absolute inset-0 bg-cover bg-center opacity-55 dark:opacity-55 group-hover:opacity-65 transition-opacity pointer-events-none"
                          style={{ backgroundImage: `url("${champ.designImageUrl}")` }}
                          aria-hidden="true"
                        />
                        <div
                          className="absolute inset-0 bg-gradient-to-b from-[var(--surface)]/10 via-[var(--surface)]/55 to-[var(--surface)]/92 pointer-events-none"
                          aria-hidden="true"
                        />
                      </>
                    ) : (
                      <div
                        className="absolute inset-0 pointer-events-none opacity-65"
                        style={{
                          background:
                            'radial-gradient(circle at 86% 12%, color-mix(in srgb, var(--gold) 22%, transparent) 0%, transparent 56%), radial-gradient(circle at 12% 88%, color-mix(in srgb, var(--accent) 14%, transparent) 0%, transparent 60%)',
                        }}
                        aria-hidden="true"
                      />
                    )}
                    {/* Top section */}
                    <div className="relative z-10 p-5 pb-4 space-y-4">
                      <div className="space-y-4">
                        {/* Season & Host header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-tabular font-black uppercase tracking-wider text-[var(--gold)]">
                                {champ.seasonLabel}
                              </span>
                              {champ.year && (
                                <span className="text-[11px] font-tabular font-semibold text-[var(--ink-muted)]">
                                  {champ.year}
                                </span>
                              )}
                              {isRecordScore && (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--gold)]/15 text-[var(--gold)] border border-[var(--gold)]/30">
                                  Рекорд
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-[var(--ink-secondary)] truncate">
                              {champ.title}
                            </div>
                          </div>

                          <div className="w-8 h-8 rounded-full bg-[var(--gold)]/15 border border-[var(--gold)]/30 flex items-center justify-center shrink-0">
                            <Crown className="w-4 h-4 text-[var(--gold)]" />
                          </div>
                        </div>

                        {/* Champion Identity */}
                        <div className="flex items-center gap-3.5">
                          <CountryFlag code={champ.winnerCode} size="lg" />
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-xl font-black text-[var(--ink)] leading-tight truncate">
                              {champ.winnerNameUk}
                            </div>
                            <div className="text-sm font-bold text-[var(--accent)] truncate">
                              {champ.winnerArtist}
                            </div>
                            <div className="text-xs text-[var(--ink-secondary)] truncate flex items-center gap-1.5 mt-0.5">
                              <Music2 className="w-3 h-3 text-[var(--ink-muted)] shrink-0" />
                              <span className="truncate">{champ.winnerSong}</span>
                            </div>
                          </div>
                        </div>

                        {/* Host location & Participants meta */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ink-muted)]">
                          {(champ.hostCity || champ.hostCountry) && (
                            <span className="inline-flex items-center gap-1 min-w-0">
                              <MapPin className="w-3 h-3 text-[var(--accent)] shrink-0" />
                              {champ.hostCountryCode && (
                                <CountryFlag code={champ.hostCountryCode} size="sm" className="!w-4 !h-3" />
                              )}
                              <span className="truncate">
                                {[champ.hostCity, champ.hostCountry].filter(Boolean).join(', ')}
                              </span>
                            </span>
                          )}
                          {champ.participantsCount > 0 && (
                            <span className="font-tabular">
                              Учасників: {champ.participantsCount}
                            </span>
                          )}
                        </div>

                        {/* Score Block */}
                        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/70 p-3.5 space-y-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                              Підсумковий результат
                            </span>
                            <span className="font-tabular text-2xl font-black text-[var(--gold)]">
                              {champ.totalPoints > 0 ? `${champ.totalPoints} б.` : '—'}
                            </span>
                          </div>

                          {hasBreakdown && (
                            <div className="space-y-1.5">
                              <div className="h-2 rounded-full overflow-hidden bg-[var(--bg)] flex">
                                <div
                                  className="h-full bg-[var(--accent)]"
                                  style={{ width: `${juryPct}%` }}
                                  title={`Журі: ${champ.juryPoints}`}
                                />
                                <div
                                  className="h-full bg-[var(--gold)]"
                                  style={{ width: `${telePct}%` }}
                                  title={`Глядачі: ${champ.telePoints}`}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-tabular">
                                <span className="text-[var(--accent)] font-semibold">
                                  Журі: {champ.juryPoints}
                                </span>
                                <span className="text-[var(--gold)] font-semibold">
                                  Глядачі: {champ.telePoints}
                                </span>
                              </div>
                            </div>
                          )}

                          {(champ.runnerUpNameUk || champ.thirdNameUk) && (
                            <div className="pt-2 border-t border-[var(--border)] space-y-1.5 text-[11px]">
                              {champ.runnerUpNameUk && (
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => champ.runnerUpCode && onOpenCountry(champ.runnerUpCode)}
                                    className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] min-w-0 truncate cursor-pointer transition-colors"
                                  >
                                    <span className="font-bold text-[var(--ink-secondary)]">2.</span>
                                    {champ.runnerUpCode && champ.runnerUpCode !== 'XX' && (
                                      <CountryFlag code={champ.runnerUpCode} size="sm" className="!w-4 !h-3" />
                                    )}
                                    <span className="truncate font-semibold text-[var(--ink-secondary)]">{champ.runnerUpNameUk}</span>
                                    {champ.runnerUpPoints > 0 && (
                                      <span className="font-tabular shrink-0">({champ.runnerUpPoints})</span>
                                    )}
                                  </button>
                                  {champ.margin !== null && (
                                    <span className="font-tabular font-bold text-[var(--ok)] shrink-0">
                                      +{champ.margin} б.
                                    </span>
                                  )}
                                </div>
                              )}
                              {champ.thirdNameUk && (
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => champ.thirdCode && onOpenCountry(champ.thirdCode)}
                                    className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] min-w-0 truncate cursor-pointer transition-colors"
                                  >
                                    <span className="font-bold text-[var(--warn)]">3.</span>
                                    {champ.thirdCode && champ.thirdCode !== 'XX' && (
                                      <CountryFlag code={champ.thirdCode} size="sm" className="!w-4 !h-3" />
                                    )}
                                    <span className="truncate font-semibold text-[var(--ink-secondary)]">{champ.thirdNameUk}</span>
                                    {champ.thirdPoints > 0 && (
                                      <span className="font-tabular shrink-0">({champ.thirdPoints})</span>
                                    )}
                                  </button>
                                  {champ.thirdGap !== null && (
                                    <span className="font-tabular font-semibold text-[var(--ink-muted)] shrink-0">
                                      -{champ.thirdGap} б.
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="relative z-10 px-5 py-3.5 border-t border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--surface-muted)]/45">
                      <button
                        type="button"
                        onClick={() => onOpenCountry(champ.winnerCode)}
                        className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                      >
                        Про країну
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenArchive(champ.archiveId)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        <span>Відкрити сезон</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {/* Winning Points Visual Comparison Chart */}
          {chartItems.length >= 2 && (
            <section className="min-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
                  <span>Порівняння переможних балів</span>
                </h2>
                <span className="text-xs text-[var(--ink-muted)] font-tabular">
                  Максимум: {stats.highest?.totalPoints} б.
                </span>
              </div>

              <div className="space-y-2.5">
                {chartItems.map((item, idx) => {
                  const pct = Math.max(6, Math.round((item.totalPoints / maxPoints) * 100));
                  return (
                    <button
                      key={item.archiveId}
                      type="button"
                      onClick={() => onOpenArchive(item.archiveId)}
                      className="w-full text-left group cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 font-tabular text-[var(--ink-muted)] font-bold shrink-0">
                            {idx + 1}.
                          </span>
                          <CountryFlag code={item.winnerCode} size="sm" />
                          <span className="font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors truncate">
                            {item.winnerNameUk}
                          </span>
                          <span className="text-[var(--ink-muted)] truncate hidden sm:inline">
                            — {item.winnerArtist} ({item.seasonLabel})
                          </span>
                        </div>
                        <span className="font-tabular font-black text-[var(--ink)] shrink-0">
                          {item.totalPoints} б.
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0 ? 'bg-[var(--gold)]' : 'bg-[var(--accent)]'
                          } group-hover:opacity-90`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
