import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Share2, Swords, Trophy } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import { compareSeasons } from '../../lib/seasonOrder';
import { copyShareLink } from '../../lib/shareLinks';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

interface HeadToHeadPanelProps {
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface ParticipantSummary {
  code: string;
  nameUk: string;
  countryId?: string;
  isCurrent: boolean;
  artist?: string;
  songTitle?: string;
  currentRank?: number;
  currentJury?: number;
  currentTele?: number;
  currentTotal?: number;
  appearances: number;
  wins: number;
  podiums: number;
  bestRank: number | null;
  avgRank: number | null;
  archiveTotalPoints: number;
  seasonRanks: Map<
    string,
    { archiveId: string; title: string; year: string; rank: number; points: number; artist: string; song: string }
  >;
}

function getInitialCompareCodes(): [string, string] {
  try {
    const raw = new URLSearchParams(window.location.search).get('compare') || '';
    const parts = raw
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2,3}$/.test(s));
    if (parts.length >= 2 && parts[0] !== parts[1]) {
      return [parts[0], parts[1]];
    }
  } catch {
    // ignore URL parse issues
  }
  return ['', ''];
}

export function HeadToHeadPanel({ notify }: HeadToHeadPanelProps) {
  const { isAdmin, config, countries, archives, juryVotes, teleVotes } = useFirebase();
  const canSeeLiveScores = isAdmin || config.resultsPublic;

  const { leaderboard } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const liveByCode = useMemo(() => {
    const map = new Map<string, (typeof leaderboard)[number]>();
    leaderboard.forEach((row) => map.set(row.country.code.toUpperCase(), row));
    return map;
  }, [leaderboard]);

  const participants = useMemo<ParticipantSummary[]>(() => {
    const map = new Map<string, ParticipantSummary>();

    const ensure = (rawCode: string, fallbackName: string): ParticipantSummary => {
      const resolved = resolveCountryEntry({ code: rawCode, nameUk: fallbackName });
      const code = (resolved.code !== 'XX' ? resolved.code : rawCode || 'XX').toUpperCase();
      let item = map.get(code);
      if (!item) {
        item = {
          code,
          nameUk: resolved.code !== 'XX' ? resolved.uk : fallbackName || code,
          isCurrent: false,
          appearances: 0,
          wins: 0,
          podiums: 0,
          bestRank: null,
          avgRank: null,
          archiveTotalPoints: 0,
          seasonRanks: new Map(),
        };
        map.set(code, item);
      }
      return item;
    };

    countries.forEach((c) => {
      const p = ensure(c.code, c.nameUk);
      p.countryId = c.id;
      p.nameUk = c.nameUk || p.nameUk;
      p.isCurrent = true;
      p.artist = c.artist;
      p.songTitle = c.songTitle;
      const live = liveByCode.get(p.code);
      if (live && canSeeLiveScores) {
        p.currentRank = live.rank;
        p.currentJury = live.juryPoints;
        p.currentTele = live.telePoints;
        p.currentTotal = live.totalPoints;
      }
    });

    archives.forEach((arch) => {
      arch.standings?.forEach((s) => {
        const p = ensure(s.code, s.nameUk);
        p.appearances += 1;
        p.archiveTotalPoints += Number(s.totalPoints || 0);
        if (s.rank === 1) p.wins += 1;
        if (s.rank >= 1 && s.rank <= 3) p.podiums += 1;
        if (s.rank > 0 && (p.bestRank === null || s.rank < p.bestRank)) {
          p.bestRank = s.rank;
        }
        p.seasonRanks.set(arch.id, {
          archiveId: arch.id,
          title: arch.contestName || arch.title,
          year: arch.contestYear || '',
          rank: s.rank,
          points: Number(s.totalPoints || 0),
          artist: s.artist || '',
          song: s.songTitle || '',
        });
      });
    });

    map.forEach((p) => {
      const validRanks = [...p.seasonRanks.values()].map((r) => r.rank).filter((r) => r > 0);
      if (validRanks.length > 0) {
        p.avgRank = Number(
          (validRanks.reduce((acc, r) => acc + r, 0) / validRanks.length).toFixed(1)
        );
      }
    });

    return [...map.values()].sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (b.archiveTotalPoints !== a.archiveTotalPoints) {
        return b.archiveTotalPoints - a.archiveTotalPoints;
      }
      return a.nameUk.localeCompare(b.nameUk, 'uk');
    });
  }, [countries, archives, liveByCode, canSeeLiveScores]);

  const [codeA, setCodeA] = useState<string>(() => getInitialCompareCodes()[0]);
  const [codeB, setCodeB] = useState<string>(() => getInitialCompareCodes()[1]);

  useEffect(() => {
    if (participants.length < 2) return;
    if (!codeA || !participants.some((p) => p.code === codeA)) {
      setCodeA(participants[0].code);
    }
    if (!codeB || !participants.some((p) => p.code === codeB) || codeB === codeA) {
      const alt = participants.find((p) => p.code !== (codeA || participants[0].code));
      if (alt) setCodeB(alt.code);
    }
  }, [participants, codeA, codeB]);

  const sideA = participants.find((p) => p.code === codeA) || null;
  const sideB = participants.find((p) => p.code === codeB) || null;

  const sharedSeasons = useMemo(() => {
    if (!sideA || !sideB) return [];
    const list: Array<{
      archiveId: string;
      title: string;
      year: string;
      aRank: number;
      aPoints: number;
      bRank: number;
      bPoints: number;
    }> = [];
    sideA.seasonRanks.forEach((aRec, archId) => {
      const bRec = sideB.seasonRanks.get(archId);
      if (!bRec) return;
      list.push({
        archiveId: archId,
        title: aRec.title,
        year: aRec.year,
        aRank: aRec.rank,
        aPoints: aRec.points,
        bRank: bRec.rank,
        bPoints: bRec.points,
      });
    });
    return list.sort((x, y) =>
      compareSeasons(
        { title: x.title, year: x.year },
        { title: y.title, year: y.year }
      )
    );
  }, [sideA, sideB]);

  const directVotes = useMemo(() => {
    if (!canSeeLiveScores || !sideA?.countryId || !sideB?.countryId) {
      return { aToB: null as number | null, bToA: null as number | null };
    }
    const voteA = juryVotes.find((v) => v.fromCountryId === sideA.countryId);
    const voteB = juryVotes.find((v) => v.fromCountryId === sideB.countryId);
    const aToB = voteA?.allocations.find((a) => a.countryId === sideB.countryId)?.points ?? 0;
    const bToA = voteB?.allocations.find((a) => a.countryId === sideA.countryId)?.points ?? 0;
    return {
      aToB: voteA ? aToB : null,
      bToA: voteB ? bToA : null,
    };
  }, [canSeeLiveScores, sideA, sideB, juryVotes]);

  const duelWinsA = sharedSeasons.filter((s) => s.aRank < s.bRank).length;
  const duelWinsB = sharedSeasons.filter((s) => s.bRank < s.aRank).length;

  const swapSides = () => {
    setCodeA(codeB);
    setCodeB(codeA);
  };

  if (participants.length < 2) {
    return (
      <div className="min-card p-8 text-center text-sm text-[var(--ink-muted)]">
        Для порівняння потрібно щонайменше 2 країни у поточному сезоні або в архіві.
      </div>
    );
  }

  const statRows: Array<{
    label: string;
    aVal: string;
    bVal: string;
    winner: 'a' | 'b' | 'tie' | 'none';
  }> = sideA && sideB
    ? [
        ...(canSeeLiveScores && (sideA.currentRank || sideB.currentRank)
          ? [
              {
                label: 'Місце зараз',
                aVal: sideA.currentRank ? `#${sideA.currentRank}` : '—',
                bVal: sideB.currentRank ? `#${sideB.currentRank}` : '—',
                winner:
                  sideA.currentRank && sideB.currentRank
                    ? sideA.currentRank < sideB.currentRank
                      ? ('a' as const)
                      : sideB.currentRank < sideA.currentRank
                        ? ('b' as const)
                        : ('tie' as const)
                    : ('none' as const),
              },
              {
                label: 'Бали зараз (Разом)',
                aVal: sideA.currentTotal !== undefined ? String(sideA.currentTotal) : '—',
                bVal: sideB.currentTotal !== undefined ? String(sideB.currentTotal) : '—',
                winner:
                  sideA.currentTotal !== undefined && sideB.currentTotal !== undefined
                    ? sideA.currentTotal > sideB.currentTotal
                      ? ('a' as const)
                      : sideB.currentTotal > sideA.currentTotal
                        ? ('b' as const)
                        : ('tie' as const)
                    : ('none' as const),
              },
              {
                label: 'Оцінки журі зараз',
                aVal: sideA.currentJury !== undefined ? String(sideA.currentJury) : '—',
                bVal: sideB.currentJury !== undefined ? String(sideB.currentJury) : '—',
                winner:
                  sideA.currentJury !== undefined && sideB.currentJury !== undefined
                    ? sideA.currentJury > sideB.currentJury
                      ? ('a' as const)
                      : sideB.currentJury > sideA.currentJury
                        ? ('b' as const)
                        : ('tie' as const)
                    : ('none' as const),
              },
              {
                label: 'Телеголоси зараз',
                aVal: sideA.currentTele !== undefined ? String(sideA.currentTele) : '—',
                bVal: sideB.currentTele !== undefined ? String(sideB.currentTele) : '—',
                winner:
                  sideA.currentTele !== undefined && sideB.currentTele !== undefined
                    ? sideA.currentTele > sideB.currentTele
                      ? ('a' as const)
                      : sideB.currentTele > sideA.currentTele
                        ? ('b' as const)
                        : ('tie' as const)
                    : ('none' as const),
              },
            ]
          : []),
        {
          label: 'Участей в архіві',
          aVal: String(sideA.appearances),
          bVal: String(sideB.appearances),
          winner:
            sideA.appearances > sideB.appearances
              ? 'a'
              : sideB.appearances > sideA.appearances
                ? 'b'
                : 'tie',
        },
        {
          label: 'Перемог',
          aVal: String(sideA.wins),
          bVal: String(sideB.wins),
          winner: sideA.wins > sideB.wins ? 'a' : sideB.wins > sideA.wins ? 'b' : 'tie',
        },
        {
          label: 'Подіумів (Топ-3)',
          aVal: String(sideA.podiums),
          bVal: String(sideB.podiums),
          winner: sideA.podiums > sideB.podiums ? 'a' : sideB.podiums > sideA.podiums ? 'b' : 'tie',
        },
        {
          label: 'Найкраще місце',
          aVal: sideA.bestRank ? `#${sideA.bestRank}` : '—',
          bVal: sideB.bestRank ? `#${sideB.bestRank}` : '—',
          winner:
            sideA.bestRank && sideB.bestRank
              ? sideA.bestRank < sideB.bestRank
                ? 'a'
                : sideB.bestRank < sideA.bestRank
                  ? 'b'
                  : 'tie'
              : 'none',
        },
        {
          label: 'Середнє місце',
          aVal: sideA.avgRank !== null ? `#${sideA.avgRank}` : '—',
          bVal: sideB.avgRank !== null ? `#${sideB.avgRank}` : '—',
          winner:
            sideA.avgRank !== null && sideB.avgRank !== null
              ? sideA.avgRank < sideB.avgRank
                ? 'a'
                : sideB.avgRank < sideA.avgRank
                  ? 'b'
                  : 'tie'
              : 'none',
        },
        {
          label: 'Сума балів в історії',
          aVal: String(sideA.archiveTotalPoints),
          bVal: String(sideB.archiveTotalPoints),
          winner:
            sideA.archiveTotalPoints > sideB.archiveTotalPoints
              ? 'a'
              : sideB.archiveTotalPoints > sideA.archiveTotalPoints
                ? 'b'
                : 'tie',
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="min-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Swords className="w-5 h-5 text-[var(--accent)]" />
              <span>Порівняння двох учасників</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Порівняй місця, бали, перемоги, спільні сезони та взаємне голосування журі.
            </p>
          </div>
          {sideA && sideB && (
            <button
              type="button"
              onClick={() =>
                copyShareLink(
                  { compare: `${sideA.code},${sideB.code}` },
                  `${sideA.nameUk} vs ${sideB.nameUk}`,
                  notify
                )
              }
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Поділитися</span>
            </button>
          )}
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Учасник 1
            </label>
            <select
              value={codeA}
              onChange={(e) => setCodeA(e.target.value)}
              className="min-input w-full px-3.5 py-2.5 text-sm font-semibold"
            >
              {participants.map((p) => (
                <option key={`a_${p.code}`} value={p.code}>
                  {p.nameUk} ({p.code}){p.isCurrent ? ' · зараз' : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapSides}
            className="min-btn-secondary p-2.5 self-end justify-self-center cursor-pointer"
            title="Поміняти місцями"
            aria-label="Поміняти місцями"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Учасник 2
            </label>
            <select
              value={codeB}
              onChange={(e) => setCodeB(e.target.value)}
              className="min-input w-full px-3.5 py-2.5 text-sm font-semibold"
            >
              {participants.map((p) => (
                <option key={`b_${p.code}`} value={p.code}>
                  {p.nameUk} ({p.code}){p.isCurrent ? ' · зараз' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Header VS Showcase */}
        {sideA && sideB && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { side: sideA, duelWins: duelWinsA, label: 'Учасник 1' },
              { side: sideB, duelWins: duelWinsB, label: 'Учасник 2' },
            ].map(({ side, duelWins }) => (
              <div
                key={side.code}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 flex items-center gap-3.5"
              >
                <CountryFlag code={side.code} size="lg" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)] truncate">
                    {side.nameUk}
                  </div>
                  {side.artist ? (
                    <div className="text-xs text-[var(--ink-secondary)] truncate">
                      {side.artist} · «{side.songTitle}»
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--ink-muted)]">
                      Учасник минулих сезонів
                    </div>
                  )}
                  {sharedSeasons.length > 0 && (
                    <div className="text-[11px] font-bold text-[var(--accent)] pt-0.5">
                      Перевага у спільних сезонах: {duelWins} / {sharedSeasons.length}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Comparison Metrics Table */}
        {sideA && sideB && (
          <div className="rounded-2xl border border-[var(--border)] overflow-hidden divide-y divide-[var(--border)]">
            {statRows.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 text-xs sm:text-sm bg-[var(--surface)]/30"
              >
                <div
                  className={`font-tabular font-extrabold text-left ${
                    row.winner === 'a' ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {row.aVal}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-[var(--ink-muted)] text-center">
                  {row.label}
                </div>
                <div
                  className={`font-tabular font-extrabold text-right ${
                    row.winner === 'b' ? 'text-[var(--accent)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {row.bVal}
                </div>
              </div>
            ))}

            {canSeeLiveScores && (directVotes.aToB !== null || directVotes.bToA !== null) && (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 text-xs sm:text-sm bg-[var(--accent-soft)]">
                <div className="font-tabular font-extrabold text-[var(--ink)] text-left">
                  {directVotes.aToB !== null ? `${directVotes.aToB} балів` : 'не здано'}
                </div>
                <div className="text-[11px] sm:text-xs font-bold text-[var(--accent)] text-center">
                  Журі один одному
                </div>
                <div className="font-tabular font-extrabold text-[var(--ink)] text-right">
                  {directVotes.bToA !== null ? `${directVotes.bToA} балів` : 'не здано'}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shared Seasons History */}
      {sideA && sideB && (
        <div className="min-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--accent)]" />
              <span>Спільні сезони ({sharedSeasons.length})</span>
            </h3>
          </div>

          {sharedSeasons.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">
              Ці учасники ще не зустрічалися в одному збереженому сезоні архіву.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
              {sharedSeasons.map((s) => {
                const aWon = s.aRank < s.bRank;
                const bWon = s.bRank < s.aRank;
                return (
                  <div
                    key={s.archiveId}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2.5 px-4 py-3 text-xs bg-[var(--surface)]/25"
                  >
                    <div
                      className={`flex items-center gap-2 ${
                        aWon ? 'font-extrabold text-[var(--accent)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      <CountryFlag code={sideA.code} size="sm" />
                      <span className="font-tabular">#{s.aRank}</span>
                      <span className="font-tabular opacity-80">({s.aPoints} б.)</span>
                      {aWon && <span>· Вище</span>}
                    </div>

                    <div className="text-center font-bold text-[var(--ink)]">
                      {s.title}
                      {s.year ? ` · ${s.year}` : ''}
                    </div>

                    <div
                      className={`flex items-center sm:justify-end gap-2 ${
                        bWon ? 'font-extrabold text-[var(--accent)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {bWon && <span>Вище ·</span>}
                      <span className="font-tabular opacity-80">({s.bPoints} б.)</span>
                      <span className="font-tabular">#{s.bRank}</span>
                      <CountryFlag code={sideB.code} size="sm" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
