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

  // Early jury ballot badge (top 3 earliest locked ballots by updatedAt)
  const sortedBallots = [...ctx.juryVotes]
    .filter((v) => v.locked)
    .sort((a, b) => {
      const ams = a.updatedAt ? a.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
      const bms = b.updatedAt ? b.updatedAt.toMillis() : Number.MAX_SAFE_INTEGER;
      return ams - bms;
    });
  if (
    sortedBallots.length > 0 &&
    sortedBallots.slice(0, 3).some((v) => v.memberId === member.uid)
  ) {
    badges.push({
      id: 'early-jury',
      label: 'Серед перших у журі',
      description: 'Здав бюлетень журі одним із перших 3',
      tone: 'accent',
    });
  }

  // Max score (12 points) supporter badge
  const maxPossiblePt = ctx.countries.length > 0 ? 12 : 0;
  const gaveMax = submittedBallots.some((b) =>
    b.allocations?.some((a) => a.points >= maxPossiblePt && maxPossiblePt > 0)
  );
  if (gaveMax) {
    badges.push({
      id: 'twelve-lover',
      label: 'Власник 12 балів',
      description: 'Віддав найвищий бал у своєму голосуванні журі',
      tone: 'warn',
    });
  }

  // Full season activist (both televote + prediction)
  if (memberTeleCount > 0 && hasPred) {
    badges.push({
      id: 'full-season-fan',
      label: 'Активіст сезону',
      description: 'Проголосував у телеголосуванні та зробив прогноз',
      tone: 'ok',
    });
  }

  // Champion, Podium & Veteran delegator badges based on archive history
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
  } else {
    const podiumArchive = ctx.archives.some((a) =>
      a.standings?.some(
        (s) =>
          s.rank >= 1 &&
          s.rank <= 3 &&
          s.code &&
          assignedCodes.has(s.code.toUpperCase())
      )
    );
    if (podiumArchive) {
      badges.push({
        id: 'podium-delegate',
        label: 'Призер історії',
        description: 'Країна учасника входила до Топ-3 в архіві',
        tone: 'gold',
      });
    }
  }

  const archivedAppearances = ctx.archives.filter((a) =>
    a.standings?.some((s) => s.code && assignedCodes.has(s.code.toUpperCase()))
  ).length;
  if (archivedAppearances >= 3) {
    badges.push({
      id: 'veteran',
      label: `Ветеран (${archivedAppearances} сез.)`,
      description: 'Країна учасника виступала у 3+ сезонах',
      tone: 'accent',
    });
  }

  return badges.slice(0, 10);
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

// ---------- Random Contest Facts (70 Facts) ----------
const CURATED_CONTEST_FACTS: Array<Omit<SeasonFact, 'id'>> = [
  { label: 'Система 12 балів', value: '12 PTS', detail: 'Класична шкала 1–8, 10 і 12 балів уперше з’явилася на міжнародному конкурсі в 1975 році.' },
  { label: 'Ліміт тривалості пісні', value: '3:00', detail: 'Традиційний сценічний стандарт для конкурсної композиції — не довше трьох хвилин.' },
  { label: 'Правило «за себе не голосують»', value: 'FAIR PLAY', detail: 'Учасники та журі не можуть віддавати бали власній країні для збереження балансу.' },
  { label: 'Подвійна сила результату', value: '50 / 50', detail: 'Поєднання оцінок національного журі та голосів глядачів створює інтригу до останнього оголошення.' },
  { label: 'Драма останніх балів', value: 'ТЕЛЕБАЛИ', detail: 'Навіть аутсайдер журі може вирватися в топ завдяки потужній підтримці аудиторії.' },
  { label: 'Ефект «Смертельного слота»', value: 'ПОЗИЦІЯ #2', detail: 'Статистично другий виступ у фіналі вважається найскладнішим для запам’ятовування глядачами.' },
  { label: 'Золота кінцівка шоу', value: 'ФІНАЛ СПИСКУ', detail: 'Пісні ближче до завершення шоу зазвичай отримують вищу частку глядацьких балів.' },
  { label: 'Почерк переможців', value: 'ХУК ЗА 15 С', detail: 'Більшість тріумфальних заявок чіпляють слухача вже в першому приспіві або вступі.' },
  { label: 'Символ серця у логотипі', value: '♥', detail: 'Серце всередині логотипа конкурсу символізує єдність музики незалежно від кордонів.' },
  { label: 'Кольори прапорів у сцені', value: 'ДИЗАЙН', detail: 'Багато постановок будують світлову палітру номера навколо відтінків національного прапора.' },
  { label: 'Мова перемоги', value: 'АНГЛ + РІДНА', detail: 'Суміш рідної мови та англійської дозволяє зберегти колорит і бути зрозумілим усій аудиторії.' },
  { label: 'Сила акустичної паузи', value: 'ТИША', detail: 'Коротка пауза перед фінальним приспівом часто викликає найгучніші овації зали.' },
  { label: 'Рівні бали в таблиці', value: 'ТАЙ-БРЕЙК', detail: 'За однакової суми балів перевага надається країні з більшою кількістю оцінок від глядачів або вищих балів.' },
  { label: 'Географія дебютів', value: 'НОВІ ХВИЛІ', detail: 'Поява нової країни в конкурсі майже завжди приносить нестандартне звучання та високий інтерес.' },
  { label: 'Трофей конкурсу', value: 'КУБОК', detail: 'Право приймати наступний конкурс традиційно переходить країні-переможниці.' },
  { label: 'Синергія артиста і куратора', value: 'КОМАНДА', detail: 'Найкращі результати народжуються тоді, коли пісня точно пасує сценічному образу країни.' },
  { label: 'Вокальна витривалість', value: 'LIVE', detail: 'Наживо кожна інтонація вирішує долю високих оцінок журі.' },
  { label: 'Феномен «темної конячки»', value: 'СЮРПРИЗ', detail: 'Заявка з середини прогнозів нерідко стає головним відкриттям фінального вечора.' },
  { label: 'Танцювальний прорив', value: 'BPM 120+', detail: 'Динамічні поп- і денс-треки задають темп першої половини шоу.' },
  { label: 'Сила балади', value: 'ЕМОЦІЯ', detail: 'Глибока лірична балада здатна зупинити час навіть між двома яскравими шоу-номерами.' },
  { label: 'Фольк-модерн', value: 'ЕТНО', detail: 'Поєднання народних інструментів із сучасною електронікою регулярно підкорює серця слухачів.' },
  { label: 'Рок на великій сцені', value: 'ДРАЙВ', detail: 'Гітарні рифи й живі ударні часто збирають рекордні хвилі реакцій «вогонь».' },
  { label: 'Мінімалізм проти піротехніки', value: 'ФОКУС', detail: 'Іноді один промінь світла на вокалісті працює сильніше за складні декорації.' },
  { label: 'Бек-вокальна гармонія', value: 'БАГАТОГОЛОССЯ', detail: 'Щільний гармонічний супровід додає приспіву масштабності та глибини.' },
  { label: 'Рекордна щільність балів', value: 'ТОП-5', detail: 'У напружених сезонах різниця між першим і третім місцем може складати лише кілька балів.' },
  { label: 'Нуль балів як легенда', value: '0 PTS', detail: 'Поодинокі випадки з нулем балів увійшли в історію конкурсу не менше, ніж гучні рекорди.' },
  { label: 'Порядок виступів', value: 'ДРАМАТУРГІЯ', detail: 'Послідовність номерів у фіналі будується так, щоб контрастні жанри не перекривали один одного.' },
  { label: 'Культура репетицій', value: 'ПРОГІН', detail: 'Перед головним шоу артисти перевіряють кожен ракурс камери та перехід світла.' },
  { label: 'Магія модуліції', value: '+1 ТОН', detail: 'Підвищення тональності в останньому приспіві — класичний прийом для емоційної кульмінації.' },
  { label: 'Глядацькі фаворити', value: 'ХІТИ ПІСЛЯ ШОУ', detail: 'Не завжди переможець стає найбільш прослуховуваним треком — інколи перемагають вірусні фаворити.' },
  { label: 'Оцінка кураторів', value: 'МАТРИЦЯ', detail: 'Таблиця голосування показує, які країни мають найближчі музичні смаки.' },
  { label: 'Індекс стабільності', value: 'СТАБІЛЬНІСТЬ', detail: 'Регулярне потрапляння у топ-10 без провалів свідчить про сильну музичну школу країни.' },
  { label: 'Спільна сцена', value: 'ДУЕТИ', detail: 'Дуетні виступи додають взаємодії на сцені й нерідко запам’ятовуються живою хімією.' },
  { label: 'Інструментальне соло', value: 'ЖИВИЙ ЗВУК', detail: 'Яскрава партія скрипки, саксофона чи сопілки робить номер упізнаваним із першої секунди.' },
  { label: 'Постер на 9:16', value: 'АФІША', detail: 'Персональні афіші країн-учасниць перетворюють фінал на справжній фестиваль візуалу.' },
  { label: 'Інтуїція прогнозів', value: 'ТОП-5 СТАВОК', detail: 'Вгадати переможця до початку оголошення балів — головний челендж для знавців конкурсу.' },
  { label: 'Візуальний стиль конкурсу', value: 'АЙДЕНТИКА', detail: 'Кожен новий сезон приносить унікальну палітру, шрифти та атмосферу оформлення.' },
  { label: 'Реакції слухачів', value: '🔥 😭 😲', detail: 'Живі емоції під кожною заявкою показують справжній настрій залу в реальному часі.' },
  { label: 'Сила вступу', value: 'ПЕРШІ 10 С', detail: 'Незвичний початок треку одразу виділяє країну серед десятків інших учасників.' },
  { label: 'Багатомовні хіти', value: 'МОВНЕ РОЗМАЇТТЯ', detail: 'Кожна нова мова на сцені збагачує конкурс і знайомить слухачів із культурою країни.' },
  { label: 'Атмосфера Green Room', value: 'ОЧІКУВАННЯ', detail: 'Реакції артистів під час оголошення 12 балів — окреме шоу всередині фіналу.' },
  { label: 'Символічні числа', value: '12, 10, 8', detail: 'Трійка найвищих балів журі створює первинний каркас турнірної таблиці.' },
  { label: 'Магія фальцету', value: 'ВИСОКА НОТА', detail: 'Чисто взята кульмінаційна нота здатна миттєво переконати скептичне журі.' },
  { label: 'Контраст жанрів', value: 'МІКС', detail: 'На одній сцені можуть сусідити синт-поп, інді-фольк, R&B та альтернативний рок.' },
  { label: 'Секрет запам’ятовування', value: 'ОБРАЗ', detail: 'Костюм, світло та жест на фінальній ноті формують цілісний символ виступу.' },
  { label: 'Антирекорд та камбек', value: 'ПОВЕРНЕННЯ', detail: 'Країни після нижньої половини таблиці часто повертаються вже за рік із реваншем.' },
  { label: 'Колективна пам’ять', value: 'АРХІВ', detail: 'Історія всіх конкурсів зберігає кожне місце, бали та імена авторів виступів.' },
  { label: 'Шлях до перемоги', value: 'СЕРІЯ ТОПІВ', detail: 'Перемога рідко буває випадковою — зазвичай їй передують кілька впевнених виступів у фіналах.' },
  { label: 'Енергія відкриття', value: 'СЛОТ #1', detail: 'Перший номер вечора задає настрій і рівень планки для всіх наступних учасників.' },
  { label: 'Діалог поколінь', value: 'РЕТРО + СИНТ', detail: 'Натхнення 80-ми та сучасний саунд-дизайн залишаються безпрограшним тандемом.' },
  { label: 'Магія речитативу', value: 'РИТМ', detail: 'Вкраплення швидкого речитативу чи репу додає контрасту мелодійним пісням.' },
  { label: 'Сила фінального акорду', value: 'КРАПКА', detail: 'Впевнена фінальна поза артиста закріплює враження перед переходом до наступної заявки.' },
  { label: 'Кубок господарів', value: 'ПОСПІЛЬ', detail: 'Подвійна перемога однієї країни поспіль — одне з найрідкісніших досягнень в історії.' },
  { label: 'Голос нації', value: 'ВІДБІР', detail: 'За кожною заявкою стоїть відбір найкращого треку, що представляє країну цього сезону.' },
  { label: 'Глядацька солідарність', value: 'СУСІДИ Й ФАНИ', detail: 'Підтримка часто поєднує як культурну близькість, так і чисту любов до яскравої музики.' },
  { label: 'Творча сміливість', value: 'АВАНГАРД', detail: 'Експериментальні треки не завжди беруть перше місце, але роками лишаються культовими.' },
  { label: 'Магія хору', value: 'АРЕНА', detail: 'Коли приспів хочеться співати хором уже з другого разу — пісня знайшла свою аудиторію.' },
  { label: 'Карта конкурсу', value: 'ГЕОГРАФІЯ', detail: 'Учасники охоплюють різні континенти, об’єднуючи далекі країни одним шоу.' },
  { label: 'Цифровий відбиток', value: 'СТАТИСТИКА', detail: 'Аналітика всіх балів допомагає побачити закономірності, приховані за емоціями ефіру.' },
  { label: 'Ефект несподіванки', value: 'АПЛОДИСМЕНТИ', detail: 'Щира подача на сцені завжди переважає сухий розрахунок.' },
  { label: 'Найцінніша оцінка', value: '12 ВІД ГЛЯДАЧІВ', detail: 'Найвища оцінка публіки — знак того, що пісня дійсно торкнулася сердець.' },
  { label: 'Світлова архітектура', value: 'СЦЕНОГРАФІЯ', detail: 'Світлові переходи підкреслюють ритм, перетворюючи звук на візуальну історію.' },
  { label: 'Командний дух', value: 'STAR VISION', detail: 'Кожен випуск конкурсу створює власну сторінку музичної історії спільноти.' },
  { label: 'Темп оголошення балів', value: 'САСПЕНС', detail: 'Паузи перед оголошенням 12 балів тримають напругу краще за будь-який трилер.' },
  { label: 'Магія приспіва без слів', value: 'ВОКАЛІЗ', detail: 'Безмовний мелодійний приспів легко об’єднує слухачів будь-якою мовою.' },
  { label: 'Рідкісний 1-й бал', value: 'ЦІНА БАЛА', detail: 'Кожен єдиний бал від журі здатен підняти країну на кілька рядків у загальній таблиці.' },
  { label: 'Ніч великого фіналу', value: 'ШОУ', detail: 'З моменту першого вступу до підняття кубка вся увага прикута лише до сцени.' },
  { label: 'Пам’ятні моменти', value: 'КЛАСИКА', detail: 'Легендарні виступи з попередніх випусків надихають нових учасників на сміливі експерименти.' },
  { label: 'Фан-спільнота', value: 'АУДИТОРІЯ', detail: 'Обговорення, прогнози й рецензії роблять конкурс живим і до, і після фіналу.' },
  { label: 'Музика поза часом', value: 'ХІТИ', detail: 'Найкращі конкурсні пісні залишаються у плейлистах ще багато сезонів поспіль.' },
];

export function computeSeasonFacts(ctx: {
  countries: FirestoreCountry[];
  archives: FirestoreArchive[];
  juryVotes: FirestoreJuryVote[];
  teleVotes: FirestoreTeleVote[];
  jurySubmittedCount: number;
  hostCity: string;
  hostCountry: string;
  predictionsCount: number;
  customFacts?: Array<{ id: string; label: string; value: string; detail: string }>;
}): SeasonFact[] {
  const facts: SeasonFact[] = [];
  if (ctx.customFacts && ctx.customFacts.length > 0) {
    ctx.customFacts.forEach((f) => {
      if (f.label.trim()) {
        facts.push({
          id: `custom-${f.id}`,
          label: f.label.trim(),
          value: f.value.trim() || 'ФАКТ',
          detail: f.detail.trim(),
        });
      }
    });
  }
  const parseSec = (d: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec((d || '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  };

  if (ctx.countries.length > 0) {
    facts.push({
      id: 'total-entries',
      label: 'Учасників у поточному конкурсі',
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
            : 'Усі країни вже виступали у попередніх випусках конкурсу.',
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
        label: 'Найдовша пісня конкурсу',
        value: longest.c.duration,
        detail: `${longest.c.nameUk} — ${longest.c.songTitle}`,
      });
      if (shortest.c.id !== longest.c.id) {
        facts.push({
          id: 'shortest',
          label: 'Найкоротша пісня конкурсу',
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
        detail: `${topWinner.winnerNameUk || topWinner.winnerCode} (${topWinner.contestName || 'STAR VISION'})`,
      });
    }

    const uniqueArchivedCountries = new Set<string>();
    const winsByCountry = new Map<string, { name: string; count: number }>();
    let totalEntriesHistory = 0;
    ctx.archives.forEach((a) => {
      totalEntriesHistory += a.standings?.length || 0;
      a.standings?.forEach((s) => {
        if (s.code) uniqueArchivedCountries.add(s.code.toUpperCase());
      });
      if (a.winnerCode) {
        const key = a.winnerCode.toUpperCase();
        const prev = winsByCountry.get(key);
        winsByCountry.set(key, {
          name: a.winnerNameUk || prev?.name || key,
          count: (prev?.count || 0) + 1,
        });
      }
    });

    const topWins = [...winsByCountry.values()].sort((a, b) => b.count - a.count)[0];
    if (topWins) {
      facts.push({
        id: 'most-wins-country',
        label: 'Рекорд перемог за країною',
        value: `${topWins.count}`,
        detail: `Лідирує в історії конкурсу: ${topWins.name}.`,
      });
    }

    if (uniqueArchivedCountries.size > 0) {
      facts.push({
        id: 'unique-countries-history',
        label: 'Країн в історії конкурсу',
        value: String(uniqueArchivedCountries.size),
        detail: `Загалом зафіксовано ${totalEntriesHistory} конкурсних виступів.`,
      });
    }

    facts.push({
      id: 'contests-count',
      label: 'Конкурсів збережено в історії',
      value: String(ctx.archives.length),
      detail: 'Усі таблиці та переможці доступні у вкладці «Конкурси».',
    });
  }

  if (ctx.teleVotes.length > 0) {
    facts.push({
      id: 'televote-ballots',
      label: 'Голосів у телеголосуванні',
      value: String(ctx.teleVotes.length),
      detail: 'Глядацькі бюлетені формують половину фінальної інтриги.',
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
      label: 'Місто-господар конкурсу',
      value: ctx.hostCity || ctx.hostCountry,
      detail: ctx.hostCountry ? `Країна-приймач: ${ctx.hostCountry}` : 'Головна сцена фіналу.',
    });
  }

  const targetTotal = Math.max(70, (ctx.customFacts?.length || 0) + 70);
  for (let i = 0; i < CURATED_CONTEST_FACTS.length && facts.length < 70 + (ctx.customFacts?.length || 0); i++) {
    facts.push({
      id: `contest-fact-${i + 1}`,
      ...CURATED_CONTEST_FACTS[i],
    });
  }

  return facts.slice(0, targetTotal);
}
