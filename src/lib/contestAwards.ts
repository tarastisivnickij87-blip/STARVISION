import { Timestamp } from 'firebase/firestore';
import {
  FirestoreArchive,
  FirestoreCountry,
  FirestoreJuryVote,
  FirestoreLeaderboardRow,
  FirestorePrediction,
  FirestoreTeleVote,
  UserPublicProfile,
} from './firestoreTypes';

export interface ContestBadge {
  id: string;
  label: string;
  description: string;
  tone: 'gold' | 'accent' | 'ok' | 'warn';
}

export interface SeasonNomination {
  id: string;
  title: string;
  winnerLabel: string;
  sublabel: string;
  countryCode?: string;
  valueLabel: string;
}

export interface PredictionStanding {
  uid: string;
  displayName: string;
  photoURL: string;
  countryIds: string[];
  note: string;
  score: number;
  exactHits: number;
  top3Hits: number;
  top5Hits: number;
}

export interface AffinityPair {
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  pointsGiven: number;
  pointsBack: number;
  combined: number;
  isMutual: boolean;
}

export interface StabilityRow {
  country: FirestoreCountry;
  submitted: boolean;
  totalGiven: number;
  maxScore: number;
  avgGiven: number;
  entropy: number;
  stabilityIndex: number; // 0..100 — higher = more balanced / consistent spread
  alignmentPct: number; // 0..100 — how close ballot tracks final standings
}

export interface DiscrepancyRow {
  country: FirestoreCountry;
  juryPoints: number;
  telePoints: number;
  juryRank: number;
  teleRank: number;
  rankDiff: number; // teleRank - juryRank (>0 = Jury favorite, <0 = Viewer favorite)
  jurySharePct: number;
  teleSharePct: number;
  shareDiffPct: number;
}

export interface SeasonFact {
  id: string;
  label: string;
  value: string;
  detail: string;
}

// ---------- Freshness Badge ("Нове" / "Оновлено" within 24h) ----------
export function getFreshnessBadge(
  createdAt?: Timestamp | string | null,
  updatedAt?: Timestamp | string | null
): 'new' | 'updated' | null {
  const toMs = (v?: Timestamp | string | null): number => {
    if (!v) return 0;
    if (typeof v === 'string') {
      const parsed = Date.parse(v);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    try {
      return v.toMillis();
    } catch {
      return 0;
    }
  };
  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const createdMs = toMs(createdAt);
  const updatedMs = toMs(updatedAt);
  if (createdMs && now - createdMs <= DAY_MS) return 'new';
  if (updatedMs && now - updatedMs <= DAY_MS) {
    if (createdMs && updatedMs - createdMs > 5 * 60 * 1000) return 'updated';
    if (!createdMs) return 'updated';
  }
  return null;
}

// ---------- Country Flag Palette Map (for animated ambient glow) ----------
const FLAG_COLOR_MAP: Record<string, [string, string]> = {
  UA: ['#0057B7', '#FFD700'],
  TR: ['#E30A17', '#F8FAFC'],
  SE: ['#006AA7', '#FECC00'],
  NO: ['#BA0C2F', '#00205B'],
  FI: ['#003580', '#38BDF8'],
  IT: ['#009246', '#CE2B37'],
  FR: ['#0055A4', '#EF4135'],
  ES: ['#AA151B', '#F1BF00'],
  PT: ['#006600', '#FF0000'],
  DE: ['#DD0000', '#FFCE00'],
  GB: ['#012169', '#C8102E'],
  IE: ['#169B62', '#FF883E'],
  NL: ['#AE1C28', '#21468B'],
  BE: ['#FDDA24', '#EF3340'],
  CH: ['#D52B1E', '#F8FAFC'],
  AT: ['#ED2939', '#F8FAFC'],
  PL: ['#DC143C', '#F8FAFC'],
  CZ: ['#11457E', '#D7141A'],
  SK: ['#0B4EA2', '#EE1C25'],
  RO: ['#002B7F', '#FCD116'],
  MD: ['#003DA5', '#FFD100'],
  BG: ['#00966E', '#D62612'],
  GR: ['#0D5EAF', '#38BDF8'],
  CY: ['#D57800', '#4E5B31'],
  HR: ['#FF0000', '#171796'],
  SI: ['#005DA4', '#ED1C24'],
  RS: ['#C6363C', '#0C4076'],
  ME: ['#C40308', '#D4AF37'],
  AL: ['#E41E20', '#991B1B'],
  MK: ['#D20000', '#FFE600'],
  LT: ['#FDB913', '#006A44'],
  LV: ['#9E3039', '#F8FAFC'],
  EE: ['#0072CE', '#38BDF8'],
  IS: ['#02529C', '#DC1E35'],
  DK: ['#C60C30', '#F8FAFC'],
  GE: ['#FF0000', '#F8FAFC'],
  AM: ['#D90012', '#F2A800'],
  AZ: ['#00B5E2', '#EF3340'],
  KZ: ['#00AFCA', '#FEC50C'],
  IL: ['#0038B8', '#38BDF8'],
  AU: ['#00008B', '#FF0000'],
  US: ['#3C3B6E', '#B22234'],
  CA: ['#FF0000', '#F8FAFC'],
  BR: ['#009C3B', '#FFDF00'],
  AR: ['#74ACDF', '#F6B40E'],
  JP: ['#BC002D', '#F8FAFC'],
  KR: ['#003478', '#CD2E3A'],
  LU: ['#00A1DE', '#ED2939'],
  MT: ['#CF142B', '#F8FAFC'],
  SM: ['#5EB6E4', '#F8FAFC'],
  EE2: ['#0072CE', '#38BDF8'],
};

export function getCountryFlagColors(code?: string | null): [string, string] | null {
  if (!code) return null;
  const clean = code.trim().toUpperCase();
  if (FLAG_COLOR_MAP[clean]) return FLAG_COLOR_MAP[clean];
  return null;
}

export function applyCountryFlagGlow(code?: string | null) {
  const root = document.documentElement;
  const pair = getCountryFlagColors(code);
  if (pair) {
    root.style.setProperty('--flag-glow-a', pair[0]);
    root.style.setProperty('--flag-glow-b', pair[1]);
    root.setAttribute('data-flag-glow', 'on');
  } else {
    root.style.removeProperty('--flag-glow-a');
    root.style.removeProperty('--flag-glow-b');
    root.removeAttribute('data-flag-glow');
  }
}

// ---------- Predictions Tournament Scorer ----------
export function scorePredictionsTournament(
  predictions: FirestorePrediction[],
  standings: FirestoreLeaderboardRow[]
): PredictionStanding[] {
  const rankMap = new Map<string, number>();
  standings.forEach((row) => {
    rankMap.set(row.country.id, row.rank);
    rankMap.set(row.country.code.toLowerCase(), row.rank);
  });

  const list: PredictionStanding[] = predictions.map((pred) => {
    let score = 0;
    let exactHits = 0;
    let top3Hits = 0;
    let top5Hits = 0;

    pred.countryIds.slice(0, 5).forEach((cid, idx) => {
      const actualRank = rankMap.get(cid) ?? rankMap.get(cid.toLowerCase());
      if (!actualRank) return;
      const predictedRank = idx + 1;
      if (actualRank === predictedRank) {
        exactHits += 1;
        score += predictedRank === 1 ? 12 : 8;
      } else if (Math.abs(actualRank - predictedRank) === 1) {
        score += 5;
      }
      if (actualRank <= 3 && predictedRank <= 3) {
        top3Hits += 1;
        score += 4;
      }
      if (actualRank <= 5) {
        top5Hits += 1;
        score += 2;
      }
    });

    return {
      uid: pred.uid,
      displayName: pred.displayName,
      photoURL: pred.photoURL,
      countryIds: pred.countryIds,
      note: pred.note,
      score,
      exactHits,
      top3Hits,
      top5Hits,
    };
  });

  return list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.exactHits !== a.exactHits) return b.exactHits - a.exactHits;
    return b.top5Hits - a.top5Hits;
  });
}

// ---------- Automatic User Badges / Awards ----------
export function computeUserAwards(
  member: UserPublicProfile,
  ctx: {
    countries: FirestoreCountry[];
    juryVotes: FirestoreJuryVote[];
    teleVotes: FirestoreTeleVote[];
    predictions: FirestorePrediction[];
    leaderboard: FirestoreLeaderboardRow[];
    archives: FirestoreArchive[];
  }
): ContestBadge[] {
  const badges: ContestBadge[] = [];

  if (member.role === 'admin') {
    badges.push({
      id: 'organizer',
      label: 'Головний організатор',
      description: 'Керує сезоном та налаштуваннями конкурсу',
      tone: 'gold',
    });
  } else if (member.role === 'curator') {
    badges.push({
      id: 'curator',
      label: 'Офіційний куратор',
      description: 'Супроводжує делегації та публікує новини',
      tone: 'accent',
    });
  } else if (member.role === 'jury') {
    badges.push({
      id: 'jury',
      label: 'Член журі',
      description: 'Має право подавати офіційні оцінки країн',
      tone: 'accent',
    });
  }

  const assignedCount = member.assignedCountryIds?.length || 0;
  if (assignedCount >= 2) {
    badges.push({
      id: 'multi-delegate',
      label: `Мульти-делегат (${assignedCount})`,
      description: 'Представляє кілька країн у поточному сезоні',
      tone: 'ok',
    });
  }

  const submittedBallots = ctx.juryVotes.filter(
    (v) => v.memberId === member.uid && v.locked
  );
  if (submittedBallots.length > 0) {
    badges.push({
      id: 'voted-jury',
      label: 'Голос зафіксовано',
      description: `Подано ${submittedBallots.length} бюл. журі`,
      tone: 'ok',
    });
  }

  const memberTeleCount = ctx.teleVotes.filter((v) => v.voterId === member.uid).length;
  if (memberTeleCount > 0) {
    badges.push({
      id: 'tele-voter',
      label: 'Активний глядач',
      description: 'Проголосував у телеголосуванні',
      tone: 'warn',
    });
  }

  const hasPred = ctx.predictions.some((p) => p.uid === member.uid);
  if (hasPred) {
    const scored = scorePredictionsTournament(ctx.predictions, ctx.leaderboard);
    const rank = scored.findIndex((s) => s.uid === member.uid) + 1;
    if (rank === 1 && scored[0].score > 0) {
      badges.push({
        id: 'oracle',
        label: 'Оракул сезону #1',
        description: 'Лідер турніру прогнозів',
        tone: 'gold',
      });
    } else if (rank > 0 && rank <= 3 && scored[rank - 1]?.score > 0) {
      badges.push({
        id: 'predictor-top3',
        label: `Топ-${rank} прогнозист`,
        description: 'Входить у трійку найточніших прогнозів',
        tone: 'gold',
      });
    } else {
      badges.push({
        id: 'predictor',
        label: 'У турнірі прогнозів',
        description: 'Зробив ставку на топ сезону',
        tone: 'accent',
      });
    }
  }

  if (member.bio && member.bio.trim().length >= 20 && member.favoriteCountryCode) {
    badges.push({
      id: 'complete-profile',
      label: 'Оформлений профіль',
      description: 'Заповнено опис та улюблену країну',
      tone: 'ok',
    });
  }

  // Champion delegator badge if one of assigned countries won current or archived season
  const assignedIds = new Set(member.assignedCountryIds || []);
  const assignedCodes = new Set(
    ctx.countries
      .filter((c) => assignedIds.has(c.id))
      .map((c) => c.code.toUpperCase())
  );
  const wonArchive = ctx.archives.some(
    (a) =>
      (a.winnerCountryId && assignedIds.has(a.winnerCountryId)) ||
      (a.winnerCode && assignedCodes.has(a.winnerCode.toUpperCase()))
  );
  if (wonArchive) {
    badges.push({
      id: 'champion',
      label: 'Чемпіон архіву',
      description: 'Країна учасника перемагала в минулому сезоні',
      tone: 'gold',
    });
  }

  return badges.slice(0, 6);
}

// ---------- Season Automatic Nominations ----------
export function computeSeasonNominations(
  leaderboard: FirestoreLeaderboardRow[],
  countries: FirestoreCountry[],
  juryVotes: FirestoreJuryVote[],
  teleVotes: FirestoreTeleVote[]
): SeasonNomination[] {
  const nominations: SeasonNomination[] = [];
  if (leaderboard.length === 0) return nominations;

  const leader = leaderboard[0];
  if (leader.totalPoints > 0) {
    nominations.push({
      id: 'overall-leader',
      title: 'Лідер сезону',
      winnerLabel: leader.country.nameUk,
      sublabel: `${leader.country.artist} — ${leader.country.songTitle}`,
      countryCode: leader.country.code,
      valueLabel: `${leader.totalPoints} балів`,
    });
  }

  const byJury = [...leaderboard].sort((a, b) => b.juryPoints - a.juryPoints)[0];
  if (byJury && byJury.juryPoints > 0) {
    nominations.push({
      id: 'jury-fav',
      title: 'Фаворит журі',
      winnerLabel: byJury.country.nameUk,
      sublabel: byJury.country.artist,
      countryCode: byJury.country.code,
      valueLabel: `${byJury.juryPoints} журі`,
    });
  }

  const byTele = [...leaderboard].sort((a, b) => b.telePoints - a.telePoints)[0];
  if (byTele && byTele.telePoints > 0) {
    nominations.push({
      id: 'tele-fav',
      title: 'Улюбленець глядачів',
      winnerLabel: byTele.country.nameUk,
      sublabel: byTele.country.artist,
      countryCode: byTele.country.code,
      valueLabel: `${byTele.telePoints} теле`,
    });
  }

  const byMax = [...leaderboard].sort((a, b) => b.topScoreCount - a.topScoreCount)[0];
  if (byMax && byMax.topScoreCount > 0) {
    nominations.push({
      id: 'max-magnet',
      title: 'Магніт найвищих балів',
      winnerLabel: byMax.country.nameUk,
      sublabel: byMax.country.songTitle,
      countryCode: byMax.country.code,
      valueLabel: `${byMax.topScoreCount}× макс.`,
    });
  }

  // Biggest dark horse (highest tele vs jury rank jump)
  if (juryVotes.length > 0 && teleVotes.length > 0) {
    const disc = computeJuryVsTeleDiscrepancy(leaderboard);
    const peopleChoice = [...disc].sort((a, b) => a.rankDiff - b.rankDiff)[0];
    if (peopleChoice && peopleChoice.rankDiff <= -2) {
      nominations.push({
        id: 'dark-horse',
        title: 'Сенсація глядачів',
        winnerLabel: peopleChoice.country.nameUk,
        sublabel: `Журі #${peopleChoice.juryRank} → Теле #${peopleChoice.teleRank}`,
        countryCode: peopleChoice.country.code,
        valueLabel: `+${Math.abs(peopleChoice.rankDiff)} місць`,
      });
    }
  }

  const parseDur = (d: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((d || '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };
  const longest = [...countries].sort((a, b) => parseDur(b.duration) - parseDur(a.duration))[0];
  if (longest && parseDur(longest.duration) > 0) {
    nominations.push({
      id: 'longest-track',
      title: 'Найдовший номер',
      winnerLabel: longest.nameUk,
      sublabel: longest.songTitle,
      countryCode: longest.code,
      valueLabel: longest.duration,
    });
  }

  return nominations;
}

// ---------- Affinity Matrix & Jury Stability Index ----------
export function computeAffinityMatrix(
  countries: FirestoreCountry[],
  juryVotes: FirestoreJuryVote[]
): { topPairs: AffinityPair[]; mutualPairs: AffinityPair[]; scoreMap: Map<string, number> } {
  const byId = new Map<string, FirestoreCountry>();
  countries.forEach((c) => byId.set(c.id, c));

  const scoreMap = new Map<string, number>();
  for (const vote of juryVotes) {
    for (const alloc of vote.allocations) {
      scoreMap.set(`${vote.fromCountryId}->${alloc.countryId}`, alloc.points);
    }
  }

  const seen = new Set<string>();
  const allPairs: AffinityPair[] = [];

  for (const vote of juryVotes) {
    const fromCountry = byId.get(vote.fromCountryId);
    if (!fromCountry) continue;
    for (const alloc of vote.allocations) {
      const toCountry = byId.get(alloc.countryId);
      if (!toCountry || toCountry.id === fromCountry.id) continue;
      const pairKey = [fromCountry.id, toCountry.id].sort().join('::');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      const pointsGiven = scoreMap.get(`${fromCountry.id}->${toCountry.id}`) || 0;
      const pointsBack = scoreMap.get(`${toCountry.id}->${fromCountry.id}`) || 0;
      const combined = pointsGiven + pointsBack;
      if (combined <= 0) continue;

      allPairs.push({
        fromCode: fromCountry.code,
        fromName: fromCountry.nameUk,
        toCode: toCountry.code,
        toName: toCountry.nameUk,
        pointsGiven,
        pointsBack,
        combined,
        isMutual: pointsGiven > 0 && pointsBack > 0,
      });
    }
  }

  const sorted = allPairs.sort((a, b) => b.combined - a.combined);
  return {
    topPairs: sorted.slice(0, 12),
    mutualPairs: sorted.filter((p) => p.isMutual).slice(0, 12),
    scoreMap,
  };
}

export function computeStabilityIndex(
  countries: FirestoreCountry[],
  juryVotes: FirestoreJuryVote[],
  leaderboard: FirestoreLeaderboardRow[]
): StabilityRow[] {
  const rankMap = new Map<string, number>();
  leaderboard.forEach((row) => rankMap.set(row.country.id, row.rank));
  const voteByFrom = new Map<string, FirestoreJuryVote>();
  juryVotes.forEach((v) => voteByFrom.set(v.fromCountryId, v));

  return countries.map((country) => {
    const vote = voteByFrom.get(country.id);
    if (!vote || !vote.allocations.length) {
      return {
        country,
        submitted: false,
        totalGiven: 0,
        maxScore: 0,
        avgGiven: 0,
        entropy: 0,
        stabilityIndex: 0,
        alignmentPct: 0,
      };
    }

    const pts = vote.allocations.map((a) => a.points);
    const totalGiven = pts.reduce((s, p) => s + p, 0);
    const maxScore = Math.max(...pts);
    const avgGiven = totalGiven / pts.length;

    // Shannon entropy normalized 0..100 for distribution balance
    let entropy = 0;
    if (totalGiven > 0 && pts.length > 1) {
      const raw = pts.reduce((acc, p) => {
        const prob = p / totalGiven;
        return prob > 0 ? acc - prob * Math.log(prob) : acc;
      }, 0);
      entropy = Math.round((raw / Math.log(pts.length)) * 100);
    }

    // Alignment with overall standings
    const maxRank = Math.max(2, leaderboard.length);
    const alignmentScore = vote.allocations.reduce((acc, a) => {
      const r = rankMap.get(a.countryId) ?? maxRank;
      const closeness = 1 - (r - 1) / (maxRank - 1);
      return acc + closeness * a.points;
    }, 0);
    const alignmentPct = totalGiven > 0 ? Math.round((alignmentScore / totalGiven) * 100) : 0;
    const stabilityIndex = Math.round(entropy * 0.45 + alignmentPct * 0.55);

    return {
      country,
      submitted: true,
      totalGiven,
      maxScore,
      avgGiven: Number(avgGiven.toFixed(1)),
      entropy,
      stabilityIndex,
      alignmentPct,
    };
  });
}

// ---------- Jury vs Televote Discrepancy ----------
export function computeJuryVsTeleDiscrepancy(
  leaderboard: FirestoreLeaderboardRow[]
): DiscrepancyRow[] {
  const byJury = [...leaderboard].sort((a, b) => b.juryPoints - a.juryPoints);
  const byTele = [...leaderboard].sort((a, b) => b.telePoints - a.telePoints);
  const juryRankMap = new Map<string, number>();
  const teleRankMap = new Map<string, number>();
  byJury.forEach((r, i) => juryRankMap.set(r.country.id, i + 1));
  byTele.forEach((r, i) => teleRankMap.set(r.country.id, i + 1));

  const totalJuryAll = Math.max(
    1,
    leaderboard.reduce((s, r) => s + r.juryPoints, 0)
  );
  const totalTeleAll = Math.max(
    1,
    leaderboard.reduce((s, r) => s + r.telePoints, 0)
  );

  return leaderboard
    .map((row) => {
      const juryRank = juryRankMap.get(row.country.id) || row.rank;
      const teleRank = teleRankMap.get(row.country.id) || row.rank;
      const jurySharePct = Number(((row.juryPoints / totalJuryAll) * 100).toFixed(1));
      const teleSharePct = Number(((row.telePoints / totalTeleAll) * 100).toFixed(1));
      return {
        country: row.country,
        juryPoints: row.juryPoints,
        telePoints: row.telePoints,
        juryRank,
        teleRank,
        rankDiff: teleRank - juryRank,
        jurySharePct,
        teleSharePct,
        shareDiffPct: Number((teleSharePct - jurySharePct).toFixed(1)),
      };
    })
    .sort((a, b) => Math.abs(b.rankDiff) - Math.abs(a.rankDiff));
}

// ---------- Random Season Facts ----------
export function computeSeasonFacts(ctx: {
  countries: FirestoreCountry[];
  archives: FirestoreArchive[];
  juryVotes: FirestoreJuryVote[];
  teleVotes: FirestoreTeleVote[];
  jurySubmittedCount: number;
  hostCity: string;
  hostCountry: string;
  predictionsCount: number;
}): SeasonFact[] {
  const facts: SeasonFact[] = [];
  const parseSec = (d: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((d || '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };

  if (ctx.countries.length > 0) {
    facts.push({
      id: 'total-entries',
      label: 'Учасників у сезоні',
      value: String(ctx.countries.length),
      detail: `Готуються вийти на сцену ${ctx.hostCity || 'фіналу'}.`,
    });

    const pastCodes = new Set<string>();
    ctx.archives.forEach((a) => {
      a.standings?.forEach((s) => {
        if (s.code) pastCodes.add(s.code.toUpperCase());
      });
    });
    const debutants = ctx.countries.filter((c) => !pastCodes.has(c.code.toUpperCase()));
    if (ctx.archives.length > 0) {
      facts.push({
        id: 'debutants',
        label: 'Нових країн у порівнянні з архівом',
        value: String(debutants.length),
        detail:
          debutants.length > 0
            ? `Зокрема: ${debutants.slice(0, 3).map((d) => d.nameUk).join(', ')}.`
            : 'Усі країни вже виступали у попередніх сезонах.',
      });
    }

    const withDur = ctx.countries
      .map((c) => ({ c, sec: parseSec(c.duration) }))
      .filter((x) => x.sec > 0);
    if (withDur.length > 0) {
      const longest = [...withDur].sort((a, b) => b.sec - a.sec)[0];
      const shortest = [...withDur].sort((a, b) => a.sec - b.sec)[0];
      facts.push({
        id: 'longest',
        label: 'Найдовша пісня сезону',
        value: longest.c.duration,
        detail: `${longest.c.nameUk} — ${longest.c.songTitle}`,
      });
      if (shortest.c.id !== longest.c.id) {
        facts.push({
          id: 'shortest',
          label: 'Найкоротша пісня сезону',
          value: shortest.c.duration,
          detail: `${shortest.c.nameUk} — ${shortest.c.songTitle}`,
        });
      }
      const totalSec = withDur.reduce((s, x) => s + x.sec, 0);
      const mins = Math.round(totalSec / 60);
      facts.push({
        id: 'total-music',
        label: 'Загальний хронометраж',
        value: `~${mins} хв`,
        detail: 'Чистої конкурсної музики без пауз та оголошень.',
      });
    }
  }

  if (ctx.countries.length > 0) {
    const pct = Math.round((ctx.jurySubmittedCount / ctx.countries.length) * 100);
    facts.push({
      id: 'jury-progress',
      label: 'Бюлетенів журі вже здано',
      value: `${ctx.jurySubmittedCount}/${ctx.countries.length}`,
      detail: `Готовність голосування — ${pct}%.`,
    });
  }

  if (ctx.archives.length > 0) {
    const topWinner = [...ctx.archives].sort(
      (a, b) => (b.winnerTotalPoints || 0) - (a.winnerTotalPoints || 0)
    )[0];
    if (topWinner && topWinner.winnerTotalPoints > 0) {
      facts.push({
        id: 'all-time-record',
        label: 'Рекорд балів за всю історію',
        value: `${topWinner.winnerTotalPoints}`,
        detail: `${topWinner.winnerNameUk || topWinner.winnerCode} (${topWinner.contestYear})`,
      });
    }
    facts.push({
      id: 'seasons-count',
      label: 'Архівних сезонів збережено',
      value: String(ctx.archives.length),
      detail: 'Усі результати та переможці доступні у вкладці «Архів».',
    });
  }

  if (ctx.predictionsCount > 0) {
    facts.push({
      id: 'predictions-count',
      label: 'Прогнозів у турнірі',
      value: String(ctx.predictionsCount),
      detail: 'Перевірити лідерів можна в розділі «Інтерактив».',
    });
  }

  if (ctx.hostCity || ctx.hostCountry) {
    facts.push({
      id: 'host',
      label: 'Господар цього сезону',
      value: ctx.hostCity || ctx.hostCountry,
      detail: ctx.hostCountry ? `Країна-приймач: ${ctx.hostCountry}` : 'Головна сцена фіналу.',
    });
  }

  if (facts.length === 0) {
    facts.push({
      id: 'default',
      label: 'Сезон набирає обертів',
      value: 'LIVE',
      detail: 'Додавайте учасників, голосуйте та створюйте афіші!',
    });
  }

  return facts;
}
