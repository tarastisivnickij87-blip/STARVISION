import { Timestamp } from 'firebase/firestore';

export type AppUserRole = 'participant' | 'jury' | 'curator' | 'admin';

export type ContestStatus = 'upcoming' | 'registration' | 'active' | 'finished';
export type ContestStageKind = 'semifinal' | 'second_chance' | 'golden' | 'final' | 'custom';
export type NewsCategory = 'announcement' | 'results' | 'rules' | 'schedule';
export type HallRecordTone = 'gold' | 'accent' | 'ok' | 'warn';

export interface ContestStage {
  id: string;
  title: string;
  kind: ContestStageKind;
  order: number;
  enabled: boolean;
  participantCountryIds: string[];
  voterCountryIds: string[];
  qualifiersCount: number;
  allowJury: boolean;
  allowTele: boolean;
  juryOpen: boolean;
  teleOpen: boolean;
  resultsPublic: boolean;
  updatedAt?: Timestamp;
}

export interface HallRecord {
  id: string;
  title: string;
  value: string;
  subtitle: string;
  countryCode: string;
  countryNameUk: string;
  tone: HallRecordTone;
  order: number;
  public: boolean;
  updatedAt?: Timestamp;
}

export interface FirestoreContestFact {
  id: string;
  label: string;
  value: string;
  detail: string;
  public: boolean;
  updatedAt?: Timestamp;
}

export interface FirestorePrediction {
  uid: string;
  displayName: string;
  photoURL: string;
  countryIds: string[];
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FirestoreJuryStatus {
  countryId: string;
  submitted: boolean;
  updatedAt?: Timestamp;
}

export interface QuizQuestion {
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FirestoreQuiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  published: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PersistentContestConfig {
  contestName: string;
  mainTitle: string;
  slogan: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  contestYear: string;
  headerNote: string;
  footerText: string;
  juryOpen: boolean;
  teleOpen: boolean;
  juryDeadline: string;
  teleDeadline: string;
  juryPoints: number[];
  teleTotalPoints: number;
  teleCountryCount: number;
  teleMode: 'fixed' | 'flexible';
  teleFixedDistribution: number[];
  teleRestrictOwnCountry: boolean;
  blockTeleTopForJuryTop?: boolean;
  teleRequireCode?: boolean;
  teleBlockedCount?: number;
  resultsPublic: boolean;
  seeded: boolean;
  festiveMode: boolean;
  themeSurfaceMode: 'light' | 'dark';
  themePreset: string;
  themeAccent: string;
  themeBg: string;
  themeSurface: string;
  themeInk: string;
  snowEnabled: boolean;
  lightsEnabled: boolean;
  ornamentsEnabled: boolean;
  countdownEnabled?: boolean;
  countdownTitle?: string;
  countdownTarget?: string;
  countdownFinishedText?: string;
  predictionsOpen?: boolean;
  predictionsDeadline?: string;
  activeStageId?: string;
  updatedAt?: Timestamp;
}

export interface AppearanceConfig {
  bgImage: string;
  bgBlur: number;
  bgOpacity: number;
  updatedAt?: Timestamp;
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  nickname: string;
  photoURL: string;
  role: AppUserRole;
  assignedCountryIds: string[];
  blockedCountryIds?: string[];
  active: boolean;
  notes: string;
  bio?: string;
  favoriteCountryCode?: string;
  telegramHandle?: string;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ReactionKey = 'fire' | 'cry' | 'shock';

export interface EntryReaction {
  id: string;
  fire: number;
  cry: number;
  shock: number;
  updatedAt?: Timestamp;
}

export interface EntryReactionVote {
  fire: boolean;
  cry: boolean;
  shock: boolean;
  updatedAt?: Timestamp;
}

export interface EntryReview {
  id: string;
  entryKey: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  rating: number;
  comment: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ScheduleStatus = 'completed' | 'active' | 'upcoming';

export interface ScheduleEvent {
  id: string;
  title: string;
  stage: string;
  dateLabel: string;
  startDate: string;
  endDate: string;
  status: ScheduleStatus;
  description: string;
  order: number;
  public: boolean;
  updatedAt?: Timestamp;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  updatedAt?: Timestamp;
}

export interface FirestoreCountry {
  id: string;
  code: string;
  nameUk: string;
  nameEn: string;
  artist: string;
  nickname: string;
  songTitle: string;
  duration: string;
  runningOrder: number;
  performanceInfoUk: string;
  performanceInfo: string;
  songUrl?: string;
  curatorUid: string;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface ContestEdition {
  id: string;
  title: string;
  year: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  description: string;
  status: ContestStatus;
  visibility: 'public' | 'draft';
  startDate: string;
  deadline: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  category: NewsCategory;
  pinned: boolean;
  published: boolean;
  contestId: string;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatRoom {
  id: string;
  name: string;
  description: string;
  scope: 'public' | 'staff';
  createdBy: string;
  createdAt?: Timestamp;
  lastMessageAt?: Timestamp;
  messageCount: number;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  authorId: string;
  authorName: string;
  authorRole: AppUserRole;
  authorPhoto: string;
  text: string;
  createdAt?: Timestamp;
}

export interface VoteAllocation {
  countryId: string;
  points: number;
}

export interface FirestoreJuryVote {
  fromCountryId: string;
  memberId: string;
  voterName: string;
  allocations: VoteAllocation[];
  locked: boolean;
  submittedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FirestoreVotingCode {
  code: string;
  label: string;
  homeCountryId: string;
  used: boolean;
  revoked: boolean;
  usedBy: string;
  usedAt: string;
  createdAt?: Timestamp;
}

export interface FirestoreTeleVote {
  id: string;
  code: string;
  homeCountryId: string;
  blockedCountryIds?: string[];
  voterId: string;
  voterLabel: string;
  allocations: VoteAllocation[];
  submittedAt?: Timestamp;
}

export interface ArchiveSemifinalEntry {
  rank: number;
  countryId: string;
  code: string;
  nameUk: string;
  nameEn: string;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
  qualified: boolean;
}

export interface ArchiveSemifinal {
  id: string;
  title: string;
  qualifiersCount: number;
  entries: ArchiveSemifinalEntry[];
}

export interface FirestoreArchive {
  id: string;
  title: string;
  contestName: string;
  contestYear: string;
  hostCity: string;
  hostCountry: string;
  winnerCountryId: string;
  winnerCode: string;
  winnerNameUk: string;
  winnerNameEn: string;
  winnerArtist: string;
  winnerSong: string;
  winnerTotalPoints: number;
  standings: Array<{
    rank: number;
    countryId: string;
    code: string;
    nameUk: string;
    nameEn: string;
    artist: string;
    songTitle: string;
    juryPoints: number;
    telePoints: number;
    totalPoints: number;
  }>;
  semifinals?: ArchiveSemifinal[];
  juryBallotsCount: number;
  teleBallotsCount: number;
  public: boolean;
  designImageUrl?: string;
  contestDate?: string;
  sortOrder?: number;
  archivedAt?: Timestamp;
}

export interface ContestHistoryRecord {
  id: string;
  archiveId: string;
  contestName: string;
  edition: string;
  year: string;
  slogan: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  stages: string;
  brandingNotes: string;
  trophyTitle: string;
  keyMoments: string;
  participantsSummary: string;
  public: boolean;
  contestDate?: string;
  sortOrder?: number;
  updatedAt?: Timestamp;
}

export interface CountryHistoryRecord {
  countryId: string;
  code: string;
  nameUk: string;
  nameEn: string;
  debutYear: string;
  broadcaster: string;
  profileNotes: string;
  milestones: string;
  bestResultNote: string;
  public: boolean;
  updatedAt?: Timestamp;
}

export interface FirestoreTelegramPost {
  id: string;
  messageId: number;
  mediaGroupId?: string;
  channelUsername?: string;
  postUrl?: string;
  text: string;
  links: Array<{ label: string; url: string }>;
  media: Array<{
    type: 'photo' | 'video' | 'animation' | 'audio' | 'document';
    fileId: string;
    mimeType?: string;
    fileName?: string;
    title?: string;
    performer?: string;
    width?: number;
    height?: number;
    duration?: number;
    proxyUrl: string;
    thumbProxyUrl?: string;
  }>;
  publishedAt: string;
  editedAt?: string;
  public: boolean;
  updatedAt?: Timestamp;
}

export interface FirestoreLeaderboardRow {
  rank: number;
  country: FirestoreCountry;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
  juryVotesCount: number;
  teleVotesCount: number;
  topScoreCount: number;
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'щойно';
  try {
    let date: Date | null = null;
    if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      date = ts.toDate();
    } else if (typeof (ts as unknown as { seconds?: number }).seconds === 'number') {
      date = new Date((ts as unknown as { seconds: number }).seconds * 1000);
    } else if (typeof (ts as unknown as { _seconds?: number })._seconds === 'number') {
      date = new Date((ts as unknown as { _seconds: number })._seconds * 1000);
    } else if (typeof (ts as unknown) === 'number') {
      date = new Date(ts as unknown as number);
    }
    if (!date || Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('uk-UA', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function computeFirestoreLeaderboard(
  countries: FirestoreCountry[],
  juryVotes: FirestoreJuryVote[],
  teleVotes: FirestoreTeleVote[],
  juryPointsScale: number[]
) {
  const maxJuryScore = juryPointsScale.length > 0 ? Math.max(...juryPointsScale) : 25;
  const juryTotals = new Map<string, number>();
  const teleTotals = new Map<string, number>();
  const juryCounts = new Map<string, number>();
  const teleCounts = new Map<string, number>();
  const topCounts = new Map<string, number>();

  for (const c of countries) {
    juryTotals.set(c.id, 0);
    teleTotals.set(c.id, 0);
    juryCounts.set(c.id, 0);
    teleCounts.set(c.id, 0);
    topCounts.set(c.id, 0);
  }

  for (const v of juryVotes) {
    for (const a of v.allocations) {
      if (!juryTotals.has(a.countryId)) continue;
      juryTotals.set(a.countryId, (juryTotals.get(a.countryId) || 0) + a.points);
      juryCounts.set(a.countryId, (juryCounts.get(a.countryId) || 0) + 1);
      if (a.points === maxJuryScore) {
        topCounts.set(a.countryId, (topCounts.get(a.countryId) || 0) + 1);
      }
    }
  }

  for (const v of teleVotes) {
    for (const a of v.allocations) {
      if (!teleTotals.has(a.countryId)) continue;
      teleTotals.set(a.countryId, (teleTotals.get(a.countryId) || 0) + a.points);
      teleCounts.set(a.countryId, (teleCounts.get(a.countryId) || 0) + 1);
    }
  }

  const rows: FirestoreLeaderboardRow[] = countries.map((country) => {
    const juryPoints = juryTotals.get(country.id) || 0;
    const telePoints = teleTotals.get(country.id) || 0;
    return {
      rank: 0,
      country,
      juryPoints,
      telePoints,
      totalPoints: juryPoints + telePoints,
      juryVotesCount: juryCounts.get(country.id) || 0,
      teleVotesCount: teleCounts.get(country.id) || 0,
      topScoreCount: topCounts.get(country.id) || 0,
    };
  });

  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.telePoints !== a.telePoints) return b.telePoints - a.telePoints;
    if (b.topScoreCount !== a.topScoreCount) return b.topScoreCount - a.topScoreCount;
    if (b.juryPoints !== a.juryPoints) return b.juryPoints - a.juryPoints;
    return a.country.runningOrder - b.country.runningOrder;
  });

  rows.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  const winner = rows.length > 0 && rows[0].totalPoints > 0 ? rows[0] : null;
  return { leaderboard: rows, winner };
}
