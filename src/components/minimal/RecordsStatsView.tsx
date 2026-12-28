import { useMemo, useState } from 'react';
import { Award, Flame, Medal, TrendingUp, Trophy } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';

type SortCol = 'points' | 'wins' | 'podiums' | 'appearances' | 'avg' | 'streak';

interface CountryRecordRow {
  code: string;
  nameUk: string;
  appearances: number;
  wins: number;
  podiums: number;
  top5: number;
  totalPoints: number;
  avgPoints: number;
  bestRank: number;
  bestPoints: number;
  bestSeasonTitle: string;
  streak: number;
}

export function RecordsStatsView() {
  const { archives, countries } = useFirebase();
  const [sortBy, setSortBy] = useState<SortCol>('points');

  const analytics = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        nameUk: string;
        appearances: number;
        wins: number;
        podiums: number;
        top5: number;
        totalPoints: number;
        bestRank: number;
        bestPoints: number;
        bestSeasonTitle: string;
        seasonIndexes: Set<number>;
      }
    >();

    // Chronological order of archived editions to compute real consecutive streaks
    const orderedArchives = [...archives].sort((a, b) => {
      const ya = Number(a.contestYear) || 0;
      const yb = Number(b.contestYear) || 0;
      if (ya !== yb) return ya - yb;
      return a.title.localeCompare(b.title, 'uk');
    });

    interface SingleScoreRecord {
      code: string;
      nameUk: string;
      artist: string;
      songTitle: string;
      points: number;
      title: string;
    }

    let highestSingleScore: SingleScoreRecord | null = null;

    for (let idx = 0; idx < orderedArchives.length; idx++) {
      const arch = orderedArchives[idx];
      for (const s of arch.standings) {
        const code = normalizeIsoAlpha2(s.code);
        let entry = map.get(code);
        if (!entry) {
          entry = {
            code,
            nameUk: s.nameUk || code,
            appearances: 0,
            wins: 0,
            podiums: 0,
            top5: 0,
            totalPoints: 0,
            bestRank: s.rank,
            bestPoints: s.totalPoints,
            bestSeasonTitle: arch.title,
            seasonIndexes: new Set(),
          };
          map.set(code, entry);
        }
        entry.appearances += 1;
        entry.totalPoints += s.totalPoints;
        if (s.rank === 1) entry.wins += 1;
        if (s.rank <= 3) entry.podiums += 1;
        if (s.rank <= 5) entry.top5 += 1;
        if (s.rank < entry.bestRank) entry.bestRank = s.rank;
        if (s.totalPoints > entry.bestPoints) {
          entry.bestPoints = s.totalPoints;
          entry.bestSeasonTitle = arch.title;
        }
        entry.seasonIndexes.add(idx);

        if (!highestSingleScore || s.totalPoints > highestSingleScore.points) {
          highestSingleScore = {
            code,
            nameUk: s.nameUk || code,
            artist: s.artist,
            songTitle: s.songTitle,
            points: s.totalPoints,
            title: arch.title,
          };
        }
      }
    }

    const rows: CountryRecordRow[] = Array.from(map.values()).map((e) => {
      const sortedIdx = Array.from(e.seasonIndexes).sort((a, b) => a - b);
      let maxStreak = 0;
      let curStreak = 0;
      let prev = -2;
      for (const si of sortedIdx) {
        if (si === prev + 1) curStreak += 1;
        else curStreak = 1;
        if (curStreak > maxStreak) maxStreak = curStreak;
        prev = si;
      }
      return {
        code: e.code,
        nameUk: e.nameUk,
        appearances: e.appearances,
        wins: e.wins,
        podiums: e.podiums,
        top5: e.top5,
        totalPoints: e.totalPoints,
        avgPoints: e.appearances > 0 ? Math.round(e.totalPoints / e.appearances) : 0,
        bestRank: e.bestRank,
        bestPoints: e.bestPoints,
        bestSeasonTitle: e.bestSeasonTitle,
        streak: maxStreak,
      };
    });

    const mostWins = [...rows].sort((a, b) => b.wins - a.wins || b.totalPoints - a.totalPoints)[0] || null;
    const mostPoints = [...rows].sort((a, b) => b.totalPoints - a.totalPoints)[0] || null;
    const mostAppearances = [...rows].sort((a, b) => b.appearances - a.appearances || b.totalPoints - a.totalPoints)[0] || null;
    const longestStreak = [...rows].sort((a, b) => b.streak - a.streak || b.appearances - a.appearances)[0] || null;

    return {
      rows,
      orderedArchives,
      mostWins,
      mostPoints,
      mostAppearances,
      longestStreak,
      highestSingleScore,
    };
  }, [archives]);

  const sortedRows = useMemo(() => {
    return [...analytics.rows].sort((a, b) => {
      if (sortBy === 'wins') return b.wins - a.wins || b.totalPoints - a.totalPoints;
      if (sortBy === 'podiums') return b.podiums - a.podiums || b.totalPoints - a.totalPoints;
      if (sortBy === 'appearances') return b.appearances - a.appearances || b.totalPoints - a.totalPoints;
      if (sortBy === 'avg') return b.avgPoints - a.avgPoints || b.totalPoints - a.totalPoints;
      if (sortBy === 'streak') return b.streak - a.streak || b.appearances - a.appearances;
      return b.totalPoints - a.totalPoints || b.wins - a.wins;
    });
  }, [analytics.rows, sortBy]);

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-[var(--border)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-[var(--gold)]" />
            <span>Рекорди й статистика</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
            Лідери за перемогами, балами, участями, найвищими результатами та серіями фіналів.
          </p>
        </div>
        <div className="text-xs font-tabular text-[var(--ink-muted)]">
          Сезонів в архіві: <strong className="text-[var(--ink)]">{archives.length}</strong> · Поточних країн:{' '}
          <strong className="text-[var(--ink)]">{countries.length}</strong>
        </div>
      </div>

      {analytics.rows.length === 0 ? (
        <div className="min-card p-8 text-center space-y-2">
          <Trophy className="w-8 h-8 text-[var(--ink-muted)] mx-auto" />
          <div className="text-base font-bold text-[var(--ink)]">
            Архів сезонів ще порожній
          </div>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto leading-relaxed">
            Завантажте експорт Telegram-каналу <code className="font-mono">result.json</code> у розділі «Адмін → Telegram і сезони», і тут миттєво з’явиться вся статистика за STARVISION 01–09.
          </p>
        </div>
      ) : (
        <>
          {/* Highlight Record Cards */}
          <ScrollReveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="min-card sv-glass-hover p-5 space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--gold)]">
                  <Trophy className="w-4 h-4" />
                  <span>Найбільше перемог</span>
                </div>
                {analytics.mostWins && (
                  <>
                    <div className="flex items-center gap-2">
                      <CountryFlag code={analytics.mostWins.code} size="md" />
                      <span className="font-display text-lg font-black text-[var(--ink)] truncate">
                        {analytics.mostWins.nameUk}
                      </span>
                    </div>
                    <div className="text-xs font-tabular text-[var(--ink-muted)]">
                      Перемог: <strong className="text-[var(--ink)]">{analytics.mostWins.wins}</strong> · Топ-3:{' '}
                      <strong className="text-[var(--ink)]">{analytics.mostWins.podiums}</strong>
                    </div>
                  </>
                )}
              </div>

              <div className="min-card sv-glass-hover p-5 space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                  <TrendingUp className="w-4 h-4" />
                  <span>Найбільше балів</span>
                </div>
                {analytics.mostPoints && (
                  <>
                    <div className="flex items-center gap-2">
                      <CountryFlag code={analytics.mostPoints.code} size="md" />
                      <span className="font-display text-lg font-black text-[var(--ink)] truncate">
                        {analytics.mostPoints.nameUk}
                      </span>
                    </div>
                    <div className="text-xs font-tabular text-[var(--ink-muted)]">
                      Разом: <strong className="text-[var(--ink)]">{analytics.mostPoints.totalPoints}</strong> · Сер.:{' '}
                      <strong className="text-[var(--ink)]">{analytics.mostPoints.avgPoints}</strong>
                    </div>
                  </>
                )}
              </div>

              <div className="min-card sv-glass-hover p-5 space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ok)]">
                  <Award className="w-4 h-4" />
                  <span>Рекорд за сезон</span>
                </div>
                {analytics.highestSingleScore && (
                  <>
                    <div className="flex items-center gap-2">
                      <CountryFlag code={analytics.highestSingleScore.code} size="md" />
                      <span className="font-display text-lg font-black text-[var(--ink)] font-tabular">
                        {analytics.highestSingleScore.points} балів
                      </span>
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] truncate">
                      {analytics.highestSingleScore.artist} · {analytics.highestSingleScore.title}
                    </div>
                  </>
                )}
              </div>

              <div className="min-card sv-glass-hover p-5 space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--warn)]">
                  <Flame className="w-4 h-4" />
                  <span>Найдовша серія</span>
                </div>
                {analytics.longestStreak && (
                  <>
                    <div className="flex items-center gap-2">
                      <CountryFlag code={analytics.longestStreak.code} size="md" />
                      <span className="font-display text-lg font-black text-[var(--ink)] truncate">
                        {analytics.longestStreak.nameUk}
                      </span>
                    </div>
                    <div className="text-xs font-tabular text-[var(--ink-muted)]">
                      Серія: <strong className="text-[var(--ink)]">{analytics.longestStreak.streak}</strong> поспіль · Усього:{' '}
                      <strong className="text-[var(--ink)]">{analytics.longestStreak.appearances}</strong>
                    </div>
                  </>
                )}
              </div>
            </div>
          </ScrollReveal>

          {/* All-time Country Comparison Table */}
          <ScrollReveal>
            <div className="min-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Medal className="w-4 h-4 text-[var(--accent)]" />
                  <span>Загальний рейтинг країн ({sortedRows.length})</span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(
                    [
                      ['points', 'Бали'],
                      ['wins', 'Перемоги'],
                      ['podiums', 'Топ-3'],
                      ['appearances', 'Участі'],
                      ['avg', 'Середній'],
                      ['streak', 'Серія'],
                    ] as Array<[SortCol, string]>
                  ).map(([col, label]) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSortBy(col)}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        sortBy === col
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto min-scroll">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)] font-bold">
                      <th className="py-3 px-4 w-10">#</th>
                      <th className="py-3 px-4">Країна</th>
                      <th className="py-3 px-3 text-right">Участі</th>
                      <th className="py-3 px-3 text-right">Перемоги</th>
                      <th className="py-3 px-3 text-right">Топ-3</th>
                      <th className="py-3 px-3 text-right">Найкр.</th>
                      <th className="py-3 px-3 text-right">Серія</th>
                      <th className="py-3 px-3 text-right">Серед.</th>
                      <th className="py-3 px-4 text-right">Усього балів</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {sortedRows.map((row, idx) => (
                      <tr key={row.code} className="hover:bg-[var(--surface-hover)] transition-colors">
                        <td className="py-3 px-4 font-tabular font-bold text-[var(--ink-muted)]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <CountryFlag code={row.code} size="sm" />
                            <span className="font-bold text-[var(--ink)]">{row.nameUk}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-semibold text-[var(--ink-secondary)]">
                          {row.appearances}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-black text-[var(--gold)]">
                          {row.wins}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-semibold text-[var(--ink-secondary)]">
                          {row.podiums}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--ink-secondary)]">
                          #{row.bestRank}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--warn)] font-bold">
                          {row.streak}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--ink-secondary)]">
                          {row.avgPoints}
                        </td>
                        <td className="py-3 px-4 text-right font-tabular text-sm font-black text-[var(--ink)]">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </ScrollReveal>
        </>
      )}
    </div>
  );
}
