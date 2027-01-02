import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  testConnection,
} from './firebase';
import {
  createArchiveWithId,
  DEFAULT_APPEARANCE,
  deleteTelegramOnlyArchives,
  ensureUserProfile,
  initializeCoreDatabase,
  makeDefaultConfig,
  saveCountry,
  saveTelegramPostsToFirestore,
  subscribeToStageVotes,
} from './firestoreService';
import { isPastSeasonSong, parseSongRecord, resolveCountryEntry } from './telegramSongParser';
import { compareSeasons } from './seasonOrder';
import {
  AppearanceConfig,
  ContestEdition,
  ContestHistoryRecord,
  ContestStage,
  CountryHistoryRecord,
  EntryReaction,
  FirestoreArchive,
  FirestoreContestFact,
  FirestoreCountry,
  FirestoreJuryStatus,
  FirestoreJuryVote,
  FirestorePrediction,
  FirestoreQuiz,
  FirestoreTelegramPost,
  FirestoreTeleVote,
  HallRecord,
  NewsPost,
  PersistentContestConfig,
  ScheduleEvent,
  UserPublicProfile,
} from './firestoreTypes';
import {
  fetchTelegramFeed,
  makeUnreachableStatus,
  TELEGRAM_SYNC_INTERVAL_MS,
  TelegramDesignHistoryItem,
  TelegramDesignState,
  TelegramDetectedSong,
  TelegramFeedPayload,
  TelegramPost,
  TelegramStatus,
  triggerTelegramSync,
} from './telegramClient';
import {
  applyThemeToDocument,
  clearLegacyLocalThemeOverride,
  sanitizeToModernTheme,
  SeasonBannerThemeOverride,
  ThemeSettings,
} from './themes';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserPublicProfile | null;
  isAdmin: boolean;
  isCurator: boolean;
  isStaff: boolean;
  config: PersistentContestConfig;
  configExists: boolean;
  themeReady: boolean;
  countries: FirestoreCountry[];
  contests: ContestEdition[];
  news: NewsPost[];
  archives: FirestoreArchive[];
  contestHistories: ContestHistoryRecord[];
  countryHistories: CountryHistoryRecord[];
  entryReactions: Record<string, EntryReaction>;
  scheduleEvents: ScheduleEvent[];
  hallRecords: HallRecord[];
  contestFacts: FirestoreContestFact[];
  juryVotes: FirestoreJuryVote[];
  teleVotes: FirestoreTeleVote[];
  directoryUsers: UserPublicProfile[];
  predictions: FirestorePrediction[];
  juryStatuses: Record<string, FirestoreJuryStatus>;
  quizzes: FirestoreQuiz[];
  stages: ContestStage[];
  activeStage: ContestStage | null;
  activeStageJuryVotes: FirestoreJuryVote[];
  activeStageTeleVotes: FirestoreTeleVote[];
  activeStageJuryStatuses: Record<string, FirestoreJuryStatus>;
  activeTheme: ThemeSettings;
  userSurfaceMode: 'light' | 'dark';
  toggleSurfaceMode: () => void;
  appearance: Omit<AppearanceConfig, 'updatedAt'>;
  previewAppearance: Omit<AppearanceConfig, 'updatedAt'> | null;
  setPreviewAppearance: (next: Omit<AppearanceConfig, 'updatedAt'> | null) => void;
  hasLocalThemeOverride: boolean;
  setLocalTheme: (theme: ThemeSettings) => void;
  resetLocalTheme: () => void;
  seasonBannerTheme: SeasonBannerThemeOverride | null;
  setSeasonBannerTheme: (next: SeasonBannerThemeOverride | null) => void;
  refreshProfile: (p: UserPublicProfile) => void;
  syncVerifiedUserProfile: () => Promise<boolean>;
  // Real-time Telegram channel sync & /new Design state
  telegramPosts: TelegramPost[];
  telegramSongs: TelegramDetectedSong[];
  telegramStatus: TelegramStatus;
  telegramDesign: TelegramDesignState | null;
  telegramDesignHistory: TelegramDesignHistoryItem[];
  telegramLoading: boolean;
  telegramSyncing: boolean;
  telegramNextSyncAt: number;
  autoImportSongs: boolean;
  setAutoImportSongs: (enabled: boolean) => void;
  importTelegramSongs: (songsToImport?: TelegramDetectedSong[]) => Promise<number>;
  importPastSeasonSongs: (
    songsToArchive?: TelegramDetectedSong[],
    options?: { updateExisting?: boolean }
  ) => Promise<{ editions: number; songs: number }>;
  clearTelegramArchives: () => Promise<number>;
  refreshTelegramFeed: (manual?: boolean) => Promise<{ ok: boolean; message: string }>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

const STATIC_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const REACTIONS_CACHE_TTL_MS = 60 * 60 * 1000;
const APPEARANCE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const STATUS_CACHE_TTL_MS = 20 * 60 * 1000;
const COUNTRIES_CACHE_TTL_MS = 15 * 60 * 1000;
const QUOTA_COOLDOWN_MS = 45 * 60 * 1000;
const TG_SYNCED_FPS_KEY = 'sv09_tg_synced_fps_v1';
const CORE_INIT_SENTINEL_KEY = 'sv09_core_init_done_v1';

const PERSISTENT_PUBLIC_CACHE_KEYS = new Set<string>([
  'sv09_cache_tg_posts_v1',
  'sv09_cache_countries_v1',
  'sv09_cache_archives_v1',
  'sv09_cache_contest_history_v1',
  'sv09_cache_country_histories_v1',
  'sv09_cache_reactions_v1',
  'sv09_cache_schedule_v1',
  'sv09_cache_hall_records_v1',
  'sv09_cache_contest_facts_v1',
  'sv09_cache_contests_v1',
  'sv09_cache_news_v1',
  'sv09_cache_quizzes_v1',
  'sv09_cache_stages_v1',
  'sv09_cache_jury_statuses_v1',
  'sv09_cache_jury_votes_v1',
  'sv09_cache_tele_votes_v1',
  'sv09_cache_users_dir_v1',
]);

const memoryCache = new Map<string, { at: number; value: unknown }>();

function tsMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        return obj.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
    if (typeof obj._seconds === 'number') return obj._seconds * 1000;
  }
  return 0;
}

function isQuotaError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 'resource-exhausted') return true;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /quota|resource[-_ ]exhausted/i.test(msg);
}

function postFingerprint(p: TelegramPost): string {
  return `${p.text.length}|${p.editedAt || ''}|${p.media.length}|${p.media[0]?.proxyUrl || ''}|${p.links.length}`;
}

function readSyncedPostFps(): Map<number, string> {
  const map = new Map<number, string>();
  try {
    const raw = window.localStorage.getItem(TG_SYNCED_FPS_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        const num = Number(k);
        if (Number.isFinite(num) && typeof v === 'string') {
          map.set(num, v);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

function writeSyncedPostFps(map: Map<number, string>): void {
  try {
    const entries = Array.from(map.entries()).slice(-300);
    const obj: Record<string, string> = {};
    for (const [k, v] of entries) {
      obj[String(k)] = v;
    }
    window.localStorage.setItem(TG_SYNCED_FPS_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage errors
  }
}

function readCachedDocs<T>(key: string, maxAgeMs: number, allowStale = false): T[] | null {
  const mem = memoryCache.get(key);
  if (mem && Array.isArray(mem.value) && (allowStale || Date.now() - mem.at < maxAgeMs)) {
    return mem.value as T[];
  }
  if (PERSISTENT_PUBLIC_CACHE_KEYS.has(key)) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as { at?: number; value?: unknown };
        if (
          parsed &&
          typeof parsed.at === 'number' &&
          Array.isArray(parsed.value) &&
          (allowStale || Date.now() - parsed.at < maxAgeMs)
        ) {
          memoryCache.set(key, { at: parsed.at, value: parsed.value });
          return parsed.value as T[];
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

function writeCachedDocs<T>(key: string, data: T[]): void {
  const at = Date.now();
  memoryCache.set(key, { at, value: data });
  if (PERSISTENT_PUBLIC_CACHE_KEYS.has(key)) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ at, value: data }));
    } catch {
      // ignore storage quota errors
    }
  }
}

function readCachedMap<T>(
  key: string,
  maxAgeMs: number,
  allowStale = false
): Record<string, T> | null {
  const mem = memoryCache.get(key);
  if (
    mem &&
    mem.value &&
    typeof mem.value === 'object' &&
    (allowStale || Date.now() - mem.at < maxAgeMs)
  ) {
    return mem.value as Record<string, T>;
  }
  if (PERSISTENT_PUBLIC_CACHE_KEYS.has(key)) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as { at?: number; value?: unknown };
        if (
          parsed &&
          typeof parsed.at === 'number' &&
          parsed.value &&
          typeof parsed.value === 'object' &&
          (allowStale || Date.now() - parsed.at < maxAgeMs)
        ) {
          memoryCache.set(key, { at: parsed.at, value: parsed.value });
          return parsed.value as Record<string, T>;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

function writeCachedMap<T>(key: string, data: Record<string, T>): void {
  const at = Date.now();
  memoryCache.set(key, { at, value: data });
  if (PERSISTENT_PUBLIC_CACHE_KEYS.has(key)) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ at, value: data }));
    } catch {
      // ignore storage quota errors
    }
  }
}

const THEME_CACHE_KEY = 'sv09_cached_theme_v1';
const CONFIG_TEXT_CACHE_KEY = 'sv09_cached_config_v1';
const APPEARANCE_CACHE_KEY = 'sv09_cached_appearance_v1';
const ARCHIVES_BACKUP_KEY = 'sv09_offline_archives_v1';
const THEME_HEX_RE = /^#[0-9a-fA-F]{6}$/;

type CachedThemeFields = Pick<
  PersistentContestConfig,
  'themeSurfaceMode' | 'themePreset' | 'themeAccent' | 'themeBg' | 'themeSurface' | 'themeInk'
>;

type CachedConfigTextFields = Pick<
  PersistentContestConfig,
  | 'contestName'
  | 'mainTitle'
  | 'slogan'
  | 'hostCity'
  | 'hostCountry'
  | 'hostCountryCode'
  | 'contestYear'
  | 'headerNote'
  | 'footerText'
  | 'countdownEnabled'
  | 'countdownTitle'
  | 'countdownTarget'
  | 'countdownFinishedText'
>;

function readCachedConfigText(): Partial<CachedConfigTextFields> {
  try {
    const raw = window.localStorage.getItem(CONFIG_TEXT_CACHE_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw) as Partial<CachedConfigTextFields>;
    if (!p || typeof p !== 'object') return {};
    const out: Partial<CachedConfigTextFields> = {};
    const strKeys = [
      'contestName',
      'mainTitle',
      'slogan',
      'hostCity',
      'hostCountry',
      'hostCountryCode',
      'contestYear',
      'headerNote',
      'footerText',
      'countdownTitle',
      'countdownTarget',
      'countdownFinishedText',
    ] as const;
    for (const k of strKeys) {
      if (typeof p[k] === 'string') out[k] = p[k];
    }
    if (typeof p.countdownEnabled === 'boolean') {
      out.countdownEnabled = p.countdownEnabled;
    }
    return out;
  } catch {
    return {};
  }
}

function writeCachedConfigText(cfg: PersistentContestConfig): void {
  try {
    const payload: CachedConfigTextFields = {
      contestName: cfg.contestName,
      mainTitle: cfg.mainTitle,
      slogan: cfg.slogan,
      hostCity: cfg.hostCity,
      hostCountry: cfg.hostCountry,
      hostCountryCode: cfg.hostCountryCode,
      contestYear: cfg.contestYear,
      headerNote: cfg.headerNote,
      footerText: cfg.footerText,
      countdownEnabled: Boolean(cfg.countdownEnabled),
      countdownTitle: cfg.countdownTitle || '',
      countdownTarget: cfg.countdownTarget || '',
      countdownFinishedText: cfg.countdownFinishedText || '',
    };
    window.localStorage.setItem(CONFIG_TEXT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function readCachedArchivesBackup(): FirestoreArchive[] {
  try {
    const raw = window.localStorage.getItem(ARCHIVES_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FirestoreArchive[]) : [];
  } catch {
    return [];
  }
}

function writeCachedArchivesBackup(list: FirestoreArchive[]): void {
  try {
    const stripped = list.map(({ archivedAt: _ignored, ...rest }) => {
      void _ignored;
      return rest;
    });
    window.localStorage.setItem(ARCHIVES_BACKUP_KEY, JSON.stringify(stripped));
  } catch {
    // ignore storage quota errors
  }
}

function readCachedTheme(): Partial<CachedThemeFields> {
  try {
    const raw = window.localStorage.getItem(THEME_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<CachedThemeFields>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Partial<CachedThemeFields> = {};
    if (parsed.themeSurfaceMode === 'light' || parsed.themeSurfaceMode === 'dark') {
      out.themeSurfaceMode = parsed.themeSurfaceMode;
    }
    if (typeof parsed.themePreset === 'string' && parsed.themePreset) {
      out.themePreset = parsed.themePreset;
    }
    if (parsed.themeAccent && THEME_HEX_RE.test(parsed.themeAccent)) {
      out.themeAccent = parsed.themeAccent.toUpperCase();
    }
    if (parsed.themeBg && THEME_HEX_RE.test(parsed.themeBg)) {
      out.themeBg = parsed.themeBg.toUpperCase();
    }
    if (parsed.themeSurface && THEME_HEX_RE.test(parsed.themeSurface)) {
      out.themeSurface = parsed.themeSurface.toUpperCase();
    }
    if (parsed.themeInk && THEME_HEX_RE.test(parsed.themeInk)) {
      out.themeInk = parsed.themeInk.toUpperCase();
    }
    return out;
  } catch {
    return {};
  }
}

function writeCachedTheme(cfg: PersistentContestConfig): void {
  try {
    const payload: CachedThemeFields = {
      themeSurfaceMode: cfg.themeSurfaceMode === 'light' ? 'light' : 'dark',
      themePreset: cfg.themePreset,
      themeAccent: cfg.themeAccent,
      themeBg: cfg.themeBg,
      themeSurface: cfg.themeSurface,
      themeInk: cfg.themeInk,
    };
    window.localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function readCachedAppearanceMeta(): {
  value: Omit<AppearanceConfig, 'updatedAt'>;
  at: number;
} | null {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_CACHE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<AppearanceConfig> & { _cachedAt?: number };
    if (!d || typeof d !== 'object') return null;
    return {
      value: {
        bgImage: typeof d.bgImage === 'string' ? d.bgImage : '',
        bgBlur: typeof d.bgBlur === 'number' ? d.bgBlur : DEFAULT_APPEARANCE.bgBlur,
        bgOpacity: typeof d.bgOpacity === 'number' ? d.bgOpacity : DEFAULT_APPEARANCE.bgOpacity,
      },
      at: typeof d._cachedAt === 'number' ? d._cachedAt : 0,
    };
  } catch {
    return null;
  }
}

function readCachedAppearance(): Omit<AppearanceConfig, 'updatedAt'> | null {
  return readCachedAppearanceMeta()?.value ?? null;
}

function writeCachedAppearance(app: Omit<AppearanceConfig, 'updatedAt'>): void {
  try {
    window.localStorage.setItem(
      APPEARANCE_CACHE_KEY,
      JSON.stringify({ ...app, _cachedAt: Date.now() })
    );
  } catch {
    // ignore storage quota errors on very large base64 backgrounds
  }
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);

  const [config, setConfig] = useState<PersistentContestConfig>(() => ({
    ...makeDefaultConfig(),
    ...readCachedConfigText(),
    ...readCachedTheme(),
  }));
  const [configExists, setConfigExists] = useState(false);
  const [themeReady, setThemeReady] = useState<boolean>(() =>
    Boolean(readCachedTheme().themeAccent)
  );
  const [appearance, setAppearance] = useState<Omit<AppearanceConfig, 'updatedAt'>>(
    () => readCachedAppearance() || DEFAULT_APPEARANCE
  );
  const [previewAppearance, setPreviewAppearanceState] = useState<Omit<
    AppearanceConfig,
    'updatedAt'
  > | null>(null);
  const [seasonBannerTheme, setSeasonBannerThemeState] =
    useState<SeasonBannerThemeOverride | null>(null);
  const [countries, setCountries] = useState<FirestoreCountry[]>([]);
  const [contests, setContests] = useState<ContestEdition[]>([]);
  const [news, setNews] = useState<NewsPost[]>([]);
  const [archives, setArchives] = useState<FirestoreArchive[]>([]);
  const [contestHistories, setContestHistories] = useState<ContestHistoryRecord[]>([]);
  const [countryHistories, setCountryHistories] = useState<CountryHistoryRecord[]>([]);
  const [entryReactions, setEntryReactions] = useState<Record<string, EntryReaction>>({});
  const [scheduleEvents, setScheduleEvents] = useState<ScheduleEvent[]>([]);
  const [hallRecords, setHallRecords] = useState<HallRecord[]>([]);
  const [contestFacts, setContestFacts] = useState<FirestoreContestFact[]>([]);
  const [juryVotes, setJuryVotes] = useState<FirestoreJuryVote[]>([]);
  const [teleVotes, setTeleVotes] = useState<FirestoreTeleVote[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserPublicProfile[]>([]);
  const [predictions, setPredictions] = useState<FirestorePrediction[]>([]);
  const [juryStatuses, setJuryStatuses] = useState<Record<string, FirestoreJuryStatus>>({});
  const [quizzes, setQuizzes] = useState<FirestoreQuiz[]>([]);
  const [stages, setStages] = useState<ContestStage[]>([]);
  const [activeStageJuryVotes, setActiveStageJuryVotes] = useState<FirestoreJuryVote[]>([]);
  const [activeStageTeleVotes, setActiveStageTeleVotes] = useState<FirestoreTeleVote[]>([]);
  const [activeStageJuryStatuses, setActiveStageJuryStatuses] = useState<Record<string, FirestoreJuryStatus>>({});
  // Strictly admin-only live design preview (never saved to visitor localStorage)
  const [adminPreviewTheme, setAdminPreviewTheme] = useState<ThemeSettings | null>(null);
  // Visitor-only Light/Dark surface preference (preserves admin accent color)
  const [surfaceOverride, setSurfaceOverride] = useState<'light' | 'dark' | null>(() => {
    try {
      const saved = window.localStorage.getItem('sv09_surface_mode');
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    // Wipe any old local user overrides so everyone sees only the admin's global design
    clearLegacyLocalThemeOverride();
  }, []);

  // Telegram live sync state (server + permanent Firestore mirror so posts never vanish)
  const [serverTelegramPosts, setServerTelegramPosts] = useState<TelegramPost[]>([]);
  const [firestoreTelegramPosts, setFirestoreTelegramPosts] = useState<TelegramPost[]>([]);
  const [firestoreTelegramPostsReady, setFirestoreTelegramPostsReady] = useState(false);
  const syncedPostFpRef = useRef<Map<number, string>>(readSyncedPostFps());
  const tgWriteCooldownUntilRef = useRef<number>(0);
  const [autoImportSongs, setAutoImportSongsState] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('sv09_auto_import_songs');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [skipAutoTgArchives, setSkipAutoTgArchivesState] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('sv09_skip_auto_tg_archives') === 'true';
    } catch {
      return false;
    }
  });
  const autoImportedIdsRef = useRef<Set<string>>(new Set());
  const importingSongsRef = useRef(false);
  const [countriesReady, setCountriesReady] = useState(false);

  const setAutoImportSongs = useCallback((enabled: boolean) => {
    setAutoImportSongsState(enabled);
    try {
      window.localStorage.setItem('sv09_auto_import_songs', enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, []);

  const setSkipAutoTgArchives = useCallback((skip: boolean) => {
    setSkipAutoTgArchivesState(skip);
    try {
      if (skip) {
        window.localStorage.setItem('sv09_skip_auto_tg_archives', 'true');
      } else {
        window.localStorage.removeItem('sv09_skip_auto_tg_archives');
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const [telegramStatus, setTelegramStatus] = useState<TelegramStatus>(() => ({
    configured: false,
    hasAdminTelegramId: false,
    hasWebhookSecret: false,
    pollingEnabled: false,
    syncIntervalSeconds: 60,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastSyncMessage: '',
    channelTitle: '',
    channelUsername: '',
    postCount: 0,
    hasCustomDesign: false,
  }));
  const [telegramDesign, setTelegramDesign] = useState<TelegramDesignState | null>(null);
  const [telegramDesignHistory, setTelegramDesignHistory] = useState<TelegramDesignHistoryItem[]>([]);
  const [telegramLoading, setTelegramLoading] = useState(true);
  const [telegramSyncing, setTelegramSyncing] = useState(false);
  const [telegramNextSyncAt, setTelegramNextSyncAt] = useState<number>(
    () => Date.now() + TELEGRAM_SYNC_INTERVAL_MS
  );
  const telegramInFlightRef = useRef(false);

  const applyTelegramPayload = useCallback((payload: TelegramFeedPayload) => {
    setTelegramStatus(payload.status);
    setServerTelegramPosts(Array.isArray(payload.posts) ? payload.posts : []);
    setTelegramDesign(payload.activeDesign || null);
    setTelegramDesignHistory(
      Array.isArray(payload.designHistory) ? payload.designHistory : []
    );
    const intervalMs = (payload.status?.syncIntervalSeconds || 60) * 1000;
    setTelegramNextSyncAt(Date.now() + intervalMs);
  }, []);

  const refreshTelegramFeed = useCallback(
    async (manual = false): Promise<{ ok: boolean; message: string }> => {
      if (telegramInFlightRef.current && !manual) {
        return { ok: false, message: 'Синхронізація вже виконується.' };
      }
      telegramInFlightRef.current = true;
      if (manual) {
        setTelegramSyncing(true);
        try {
          const result = await triggerTelegramSync();
          if (result.feed) {
            applyTelegramPayload(result.feed);
          } else if (result.status === 'unreachable') {
            setTelegramStatus(makeUnreachableStatus());
          }
          setTelegramNextSyncAt(Date.now() + TELEGRAM_SYNC_INTERVAL_MS);
          return { ok: Boolean(result.ok), message: result.message || '' };
        } finally {
          telegramInFlightRef.current = false;
          setTelegramSyncing(false);
          setTelegramLoading(false);
        }
      }

      try {
        const payload = await fetchTelegramFeed();
        if (payload) {
          applyTelegramPayload(payload);
          return { ok: true, message: payload.status.lastSyncMessage };
        } else {
          setTelegramStatus(makeUnreachableStatus());
          setTelegramNextSyncAt(Date.now() + TELEGRAM_SYNC_INTERVAL_MS);
          return { ok: false, message: 'Серверний API Telegram недоступний.' };
        }
      } finally {
        telegramInFlightRef.current = false;
        setTelegramLoading(false);
      }
    },
    [applyTelegramPayload]
  );

  // Automatic 60-second Telegram sync (NO 1s root timer so the app stays silky smooth!)
  useEffect(() => {
    refreshTelegramFeed(false);

    const pollTimer = window.setInterval(() => {
      refreshTelegramFeed(false);
    }, TELEGRAM_SYNC_INTERVAL_MS);

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/stream');
      es.addEventListener('telegram:updated', (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(event.data) as { feed?: TelegramFeedPayload };
          if (parsed?.feed) {
            applyTelegramPayload(parsed.feed);
          } else {
            refreshTelegramFeed(false);
          }
        } catch {
          refreshTelegramFeed(false);
        }
      });
      es.onerror = () => {
        es?.close();
        es = null;
      };
    } catch {
      // Static hosts without /api/stream still gracefully use the 60s poll
    }

    return () => {
      window.clearInterval(pollTimer);
      es?.close();
    };
  }, [applyTelegramPayload, refreshTelegramFeed]);

  const serverTheme: ThemeSettings = sanitizeToModernTheme({
    festiveMode: false,
    themeSurfaceMode: config.themeSurfaceMode,
    themePreset: config.themePreset,
    themeAccent: config.themeAccent,
    themeBg: config.themeBg,
    themeSurface: config.themeSurface,
    themeInk: config.themeInk,
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  });

  // Telegram /new Design palette applies automatically when active (admin-only Telegram ID verified on server)
  const designTheme: ThemeSettings | null =
    telegramDesign?.active && telegramDesign.palette
      ? sanitizeToModernTheme({
          ...serverTheme,
          festiveMode: false,
          themeSurfaceMode: telegramDesign.palette.themeSurfaceMode,
          themePreset: `telegram-v${telegramDesign.version}`,
          themeBg: telegramDesign.palette.themeBg,
          themeSurface: telegramDesign.palette.themeSurface,
          themeInk: telegramDesign.palette.themeInk,
          themeAccent: telegramDesign.palette.themeAccent,
        })
      : null;

  const isAdmin = Boolean(
    user?.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isCurator = isAdmin || profile?.role === 'curator';
  const isStaff = isAdmin || profile?.role === 'curator' || profile?.role === 'jury';

  // Firestore mirror of Telegram posts (one-time read with localStorage cache + stale offline fallback)
  useEffect(() => {
    if (!authReady) return;
    let alive = true;
    const storageKey = 'sv09_cache_tg_posts_v1';
    const cached = readCachedDocs<TelegramPost>(storageKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setFirestoreTelegramPosts(cached);
      setFirestoreTelegramPostsReady(true);
      return;
    }
    const q = isAdmin
      ? query(collection(db, 'telegramPosts'), limit(150))
      : query(collection(db, 'telegramPosts'), where('public', '==', true), limit(150));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list: TelegramPost[] = snap.docs
          .map((d) => {
            const data = d.data() as FirestoreTelegramPost;
            return {
              id: data.id || d.id,
              messageId: Number(data.messageId) || 0,
              mediaGroupId: data.mediaGroupId || undefined,
              channelUsername: data.channelUsername || undefined,
              postUrl: data.postUrl || undefined,
              text: data.text || '',
              links: Array.isArray(data.links) ? data.links : [],
              media: Array.isArray(data.media)
                ? data.media.map((m) => ({
                    type: m.type,
                    fileId: m.fileId,
                    mimeType: m.mimeType || undefined,
                    fileName: m.fileName || undefined,
                    title: m.title || undefined,
                    performer: m.performer || undefined,
                    width: m.width || undefined,
                    height: m.height || undefined,
                    duration: m.duration || undefined,
                    proxyUrl: m.proxyUrl,
                    thumbProxyUrl: m.thumbProxyUrl || undefined,
                  }))
                : [],
              publishedAt: data.publishedAt || new Date().toISOString(),
              editedAt: data.editedAt || undefined,
              updatedAt: data.publishedAt || new Date().toISOString(),
            };
          })
          .filter((p) => p.messageId > 0);
        setFirestoreTelegramPosts(list);
        setFirestoreTelegramPostsReady(true);
        writeCachedDocs(storageKey, list);
      })
      .catch((err) => {
        console.error('Telegram posts load error:', err);
        if (isQuotaError(err)) {
          tgWriteCooldownUntilRef.current = Date.now() + QUOTA_COOLDOWN_MS;
        }
        if (!alive) return;
        const stale = readCachedDocs<TelegramPost>(storageKey, STATIC_CACHE_TTL_MS, true);
        if (stale && stale.length > 0) {
          setFirestoreTelegramPosts(stale);
        }
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Persist only genuinely new or modified server posts to Firestore for authenticated admin
  useEffect(() => {
    if (!authReady || !isAdmin || !firestoreTelegramPostsReady || serverTelegramPosts.length === 0) {
      return;
    }
    if (Date.now() < tgWriteCooldownUntilRef.current) return;

    const existingByMsg = new Map<number, string>();
    for (const fp of firestoreTelegramPosts) {
      existingByMsg.set(fp.messageId, postFingerprint(fp));
    }

    const toPersist: TelegramPost[] = [];
    let syncedUpdated = false;
    for (const post of serverTelegramPosts) {
      const fp = postFingerprint(post);
      if (existingByMsg.get(post.messageId) === fp) {
        if (syncedPostFpRef.current.get(post.messageId) !== fp) {
          syncedPostFpRef.current.set(post.messageId, fp);
          syncedUpdated = true;
        }
        continue;
      }
      if (syncedPostFpRef.current.get(post.messageId) !== fp) {
        toPersist.push(post);
      }
    }
    if (syncedUpdated) {
      writeSyncedPostFps(syncedPostFpRef.current);
    }
    if (toPersist.length === 0) return;

    for (const post of toPersist) {
      syncedPostFpRef.current.set(post.messageId, postFingerprint(post));
    }
    saveTelegramPostsToFirestore(toPersist)
      .then(() => {
        writeSyncedPostFps(syncedPostFpRef.current);
        setFirestoreTelegramPosts((prev) => {
          const map = new Map<number, TelegramPost>();
          for (const p of prev) map.set(p.messageId, p);
          for (const p of toPersist) map.set(p.messageId, p);
          const merged = Array.from(map.values());
          writeCachedDocs('sv09_cache_tg_posts_v1', merged);
          return merged;
        });
      })
      .catch((err) => {
        console.error('Failed to persist Telegram posts to Firestore:', err);
        for (const post of toPersist) {
          syncedPostFpRef.current.delete(post.messageId);
        }
        if (isQuotaError(err)) {
          tgWriteCooldownUntilRef.current = Date.now() + QUOTA_COOLDOWN_MS;
        }
      });
  }, [authReady, isAdmin, firestoreTelegramPostsReady, firestoreTelegramPosts, serverTelegramPosts]);

  // Merged deduplicated feed (Firestore cloud + live server updates)
  const telegramPosts = useMemo<TelegramPost[]>(() => {
    const byMsg = new Map<number, TelegramPost>();
    for (const fp of firestoreTelegramPosts) {
      byMsg.set(fp.messageId, fp);
    }
    for (const sp of serverTelegramPosts) {
      const prev = byMsg.get(sp.messageId);
      if (!prev) {
        byMsg.set(sp.messageId, sp);
        continue;
      }
      const spHasBotMedia = sp.media.some((m) => m.fileId && !m.fileId.startsWith('web_'));
      const prevHasBotMedia = prev.media.some((m) => m.fileId && !m.fileId.startsWith('web_'));
      const mergedMedia = spHasBotMedia
        ? sp.media
        : prevHasBotMedia
          ? prev.media
          : sp.media.length >= prev.media.length
            ? sp.media
            : prev.media;
      byMsg.set(sp.messageId, {
        ...prev,
        ...sp,
        text: sp.text && sp.text.length >= prev.text.length ? sp.text : prev.text,
        links: sp.links.length > 0 ? sp.links : prev.links,
        media: mergedMedia,
        postUrl: sp.postUrl || prev.postUrl,
        channelUsername: sp.channelUsername || prev.channelUsername,
        editedAt: sp.editedAt || prev.editedAt,
      });
    }
    return Array.from(byMsg.values()).sort((a, b) => {
      const ta = Date.parse(a.publishedAt) || 0;
      const tb = Date.parse(b.publishedAt) || 0;
      if (tb !== ta) return tb - ta;
      return b.messageId - a.messageId;
    });
  }, [firestoreTelegramPosts, serverTelegramPosts]);

  const telegramSongs = useMemo<TelegramDetectedSong[]>(() => {
    const songs: TelegramDetectedSong[] = [];
    for (const post of telegramPosts) {
      const audio = post.media.find((m) => m.type === 'audio');
      const parsed = parseSongRecord({
        messageId: post.messageId,
        text: post.text || '',
        publishedAt: post.publishedAt,
        postUrl: post.postUrl,
        requireNewCountryTag: true,
        audio: audio
          ? {
              performer: audio.performer,
              title: audio.title,
              fileName: audio.fileName,
              duration: audio.duration,
              proxyUrl: audio.proxyUrl,
            }
          : undefined,
      });
      if (parsed) songs.push(parsed);
    }
    return songs;
  }, [telegramPosts]);

  const effectiveTelegramStatus = useMemo<TelegramStatus>(
    () => ({
      ...telegramStatus,
      postCount: Math.max(telegramStatus.postCount, telegramPosts.length),
    }),
    [telegramStatus, telegramPosts.length]
  );

  const baseTheme: ThemeSettings =
    isAdmin && adminPreviewTheme ? adminPreviewTheme : designTheme || serverTheme;

  const activeTheme: ThemeSettings =
    !(isAdmin && adminPreviewTheme) &&
    surfaceOverride &&
    surfaceOverride !== baseTheme.themeSurfaceMode
      ? surfaceOverride === 'dark'
        ? {
            ...baseTheme,
            themeSurfaceMode: 'dark',
            themeBg: '#121216',
            themeSurface: '#1C1C22',
            themeInk: '#F4F4F6',
          }
        : {
            ...baseTheme,
            themeSurfaceMode: 'light',
            themeBg: '#F4F6FA',
            themeSurface: '#FFFFFF',
            themeInk: '#0F172A',
          }
      : baseTheme;

  const toggleSurfaceMode = useCallback(() => {
    setSurfaceOverride((prev) => {
      const current = prev || baseTheme.themeSurfaceMode;
      const next: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('sv09_surface_mode', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [baseTheme.themeSurfaceMode]);

  const setLocalTheme = (next: ThemeSettings) => {
    // Only the authenticated administrator may preview or change the design
    if (!isAdmin) return;
    setAdminPreviewTheme(sanitizeToModernTheme(next));
  };

  const setPreviewAppearance = useCallback(
    (next: Omit<AppearanceConfig, 'updatedAt'> | null) => {
      if (!isAdmin) return;
      setPreviewAppearanceState(next);
    },
    [isAdmin]
  );

  const resetLocalTheme = () => {
    setAdminPreviewTheme(null);
    setPreviewAppearanceState(null);
    setSurfaceOverride(null);
    try {
      window.localStorage.removeItem('sv09_surface_mode');
    } catch {
      // ignore storage errors
    }
    clearLegacyLocalThemeOverride();
  };

  const setSeasonBannerTheme = useCallback((next: SeasonBannerThemeOverride | null) => {
    setSeasonBannerThemeState((prev) => {
      if (prev === next) return prev;
      if (prev && next && prev.cacheKey === next.cacheKey) return prev;
      if (!prev && !next) return prev;
      return next;
    });
  }, []);

  useEffect(() => {
    if (seasonBannerTheme) {
      applyThemeToDocument(seasonBannerTheme.theme, {
        highlightA: seasonBannerTheme.highlightA,
        highlightB: seasonBannerTheme.highlightB,
      });
      return;
    }
    const highlights =
      !adminPreviewTheme && telegramDesign?.active && telegramDesign.palette
        ? {
            highlightA: telegramDesign.palette.highlightA,
            highlightB: telegramDesign.palette.highlightB,
          }
        : undefined;
    applyThemeToDocument(activeTheme, highlights);
  }, [
    seasonBannerTheme,
    activeTheme.themeSurfaceMode,
    activeTheme.themePreset,
    activeTheme.themeAccent,
    activeTheme.themeBg,
    activeTheme.themeSurface,
    activeTheme.themeInk,
    adminPreviewTheme,
    telegramDesign?.active,
    telegramDesign?.palette?.highlightA,
    telegramDesign?.palette?.highlightB,
  ]);

  useEffect(() => {
    let settled = false;
    const markReady = () => {
      if (!settled) {
        settled = true;
        setAuthReady(true);
      }
    };

    // Guarantee the site always opens even on slow/restricted mobile browsers or WebViews
    const fallbackTimer = window.setTimeout(markReady, 2500);
    if (!readCachedTheme().themeAccent) {
      testConnection().catch(() => undefined);
    }

    const unsub = onAuthStateChanged(
      auth,
      async (nextUser) => {
        setUser(nextUser);
        if (!nextUser) {
          setProfile(null);
          markReady();
          return;
        }

        // Open UI immediately once auth state is known, while syncing verified profile in background
        markReady();
        if (!nextUser.emailVerified) {
          setProfile(null);
          return;
        }
        try {
          const prof = await Promise.race([
            ensureUserProfile(nextUser),
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 6000)),
          ]);
          if (prof) setProfile(prof);
          if (
            nextUser.emailVerified &&
            nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
          ) {
            let coreDone = false;
            try {
              coreDone = window.localStorage.getItem(CORE_INIT_SENTINEL_KEY) === 'true';
            } catch {
              coreDone = false;
            }
            if (!coreDone) {
              initializeCoreDatabase(nextUser.uid)
                .then(() => {
                  try {
                    window.localStorage.setItem(CORE_INIT_SENTINEL_KEY, 'true');
                  } catch {
                    // ignore storage errors
                  }
                })
                .catch(() => undefined);
            }
          }
        } catch (err) {
          console.error('Failed to sync profile:', err);
        }
      },
      (err) => {
        console.error('Auth state error:', err);
        setProfile(null);
        markReady();
      }
    );

    return () => {
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  // Keep own profile live so role promotion to curator/jury updates instantly
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    return onSnapshot(
      doc(db, 'usersPublic', uid),
      (snap) => {
        if (snap.exists()) setProfile(snap.data() as UserPublicProfile);
      },
      (err) => console.error('Profile listener error:', err)
    );
  }, [authReady, uid]);

  // Public global config (single onSnapshot when cached; fast parallel getDoc only on first-ever visit)
  useEffect(() => {
    let alive = true;
    const hasCachedTheme = Boolean(readCachedTheme().themeAccent);
    const applyConfigSnap = (snap: { exists: () => boolean; data: () => unknown }) => {
      if (!alive) return;
      if (snap.exists()) {
        const merged = { ...makeDefaultConfig(), ...(snap.data() as PersistentContestConfig) };
        setConfig(merged);
        setConfigExists(true);
        writeCachedTheme(merged);
        writeCachedConfigText(merged);
      } else {
        setConfigExists(false);
      }
      setThemeReady(true);
    };
    const safetyTimer = window.setTimeout(() => {
      if (alive) setThemeReady(true);
    }, 2500);
    if (!hasCachedTheme) {
      getDoc(doc(db, 'config', 'main'))
        .then(applyConfigSnap)
        .catch((err) => {
          console.error('Config initial read error:', err);
          if (alive) setThemeReady(true);
        });
    }
    const unsub = onSnapshot(
      doc(db, 'config', 'main'),
      applyConfigSnap,
      (err) => {
        console.error('Config listener error:', err);
        if (alive) setThemeReady(true);
      }
    );
    return () => {
      alive = false;
      window.clearTimeout(safetyTimer);
      unsub();
    };
  }, []);

  // Public global appearance/background photo (~276 KB = ~69 read units):
  // live onSnapshot for admin only; visitors use 30-min cached getDoc to preserve daily read quota.
  useEffect(() => {
    let alive = true;
    const applyAppearanceSnap = (snap: { exists: () => boolean; data: () => unknown }) => {
      if (!alive) return;
      if (snap.exists()) {
        const d = snap.data() as Partial<AppearanceConfig>;
        const nextAppearance = {
          bgImage: typeof d.bgImage === 'string' ? d.bgImage : '',
          bgBlur: typeof d.bgBlur === 'number' ? d.bgBlur : DEFAULT_APPEARANCE.bgBlur,
          bgOpacity:
            typeof d.bgOpacity === 'number' ? d.bgOpacity : DEFAULT_APPEARANCE.bgOpacity,
        };
        setAppearance(nextAppearance);
        writeCachedAppearance(nextAppearance);
      } else {
        setAppearance(DEFAULT_APPEARANCE);
        writeCachedAppearance(DEFAULT_APPEARANCE);
      }
    };
    if (authReady && isAdmin) {
      const unsub = onSnapshot(
        doc(db, 'appearance', 'main'),
        applyAppearanceSnap,
        (err) => console.error('Appearance listener error:', err)
      );
      return () => {
        alive = false;
        unsub();
      };
    }
    const meta = readCachedAppearanceMeta();
    if (meta && meta.at > 0 && Date.now() - meta.at < APPEARANCE_CACHE_TTL_MS) {
      return;
    }
    getDoc(doc(db, 'appearance', 'main'))
      .then(applyAppearanceSnap)
      .catch((err) => console.error('Appearance read error:', err));
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Public active countries — live onSnapshot for staff (admin/curators/jury), 15-min cached getDocs for visitors
  useEffect(() => {
    if (!authReady) return;
    let alive = true;
    let received = false;
    const storageKey = 'sv09_cache_countries_v1';
    const q = isAdmin
      ? query(collection(db, 'countries'), limit(100))
      : query(collection(db, 'countries'), where('active', '==', true), limit(100));
    const applyCountries = (docs: Array<{ data: () => unknown }>) => {
      if (!alive) return;
      received = true;
      const list = docs
        .map((d) => d.data() as FirestoreCountry)
        .sort((a, b) => a.runningOrder - b.runningOrder);
      setCountriesReady(true);
      setCountries(list);
      writeCachedDocs(storageKey, list);
    };
    const restoreStaleCountries = () => {
      if (!alive || received) return false;
      const stale = readCachedDocs<FirestoreCountry>(storageKey, COUNTRIES_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) {
        setCountriesReady(true);
        setCountries(stale);
        return true;
      }
      return false;
    };

    if (!isStaff) {
      const cached = readCachedDocs<FirestoreCountry>(storageKey, COUNTRIES_CACHE_TTL_MS);
      if (cached) {
        setCountriesReady(true);
        setCountries(cached);
        return () => {
          alive = false;
        };
      }
      restoreStaleCountries();
      getDocs(q)
        .then((snap) => applyCountries(snap.docs))
        .catch((err) => {
          console.error('Countries read error:', err);
          restoreStaleCountries();
        });
      return () => {
        alive = false;
      };
    }

    const hadStale = restoreStaleCountries();
    const fallbackFetch = () => {
      if (!alive || received) return;
      getDocs(q)
        .then((snap) => applyCountries(snap.docs))
        .catch((err) => {
          console.error('Countries fallback read error:', err);
          restoreStaleCountries();
        });
    };
    const timer = hadStale ? undefined : window.setTimeout(fallbackFetch, 12000);
    const unsub = onSnapshot(
      q,
      (snap) => applyCountries(snap.docs),
      (err) => {
        console.error('Countries listener error:', err);
        if (isQuotaError(err)) {
          restoreStaleCountries();
        } else {
          fallbackFetch();
        }
      }
    );
    return () => {
      alive = false;
      if (timer !== undefined) window.clearTimeout(timer);
      unsub();
    };
  }, [authReady, isAdmin, isStaff]);

  const importTelegramSongs = useCallback(
    async (songsToImport?: TelegramDetectedSong[]): Promise<number> => {
      if (!isAdmin || importingSongsRef.current) return 0;
      const list = songsToImport ?? telegramSongs;
      if (list.length === 0) return 0;

      importingSongsRef.current = true;
      let added = 0;
      try {
        const existingCodes = new Set(countries.map((c) => c.code.toUpperCase()));
        const existingIds = new Set(countries.map((c) => c.id.toLowerCase()));
        const existingTracks = new Set(
          countries.map((c) => `${c.artist.trim().toLowerCase()}::${c.songTitle.trim().toLowerCase()}`)
        );
        let nextOrder = countries.reduce((max, c) => Math.max(max, c.runningOrder || 0), 0) + 1;

        for (const song of list) {
          const resolved = resolveCountryEntry({
            code: song.countryCode,
            nameUk: song.countryNameUk,
            nameEn: song.countryNameEn,
          });
          const cleanCode = resolved.code !== 'XX'
            ? resolved.code
            : (song.countryCode || '').trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
          const artist = (song.artist || '').trim();
          const songTitle = (song.songTitle || '').trim();
          if (!artist || !songTitle) continue;

          const trackKey = `${artist.toLowerCase()}::${songTitle.toLowerCase()}`;
          if (cleanCode !== 'XX' && existingCodes.has(cleanCode)) continue;
          if (existingTracks.has(trackKey)) continue;

          let id = cleanCode !== 'XX' ? cleanCode.toLowerCase() : `song_${song.messageId}`;
          if (existingIds.has(id.toLowerCase())) {
            id = `song_${song.messageId}`;
          }
          if (existingIds.has(id.toLowerCase())) continue;

          if (nextOrder > 200) break;

          const nameUk = (resolved.code !== 'XX' ? resolved.uk : song.countryNameUk || song.countryNameEn || 'Учасник').trim();
          const nameEn = (resolved.code !== 'XX' ? resolved.en : song.countryNameEn || song.countryNameUk || 'Entry').trim();

          await saveCountry({
            id,
            code: cleanCode,
            nameUk,
            nameEn,
            artist,
            nickname: artist.slice(0, 50),
            songTitle,
            duration: (song.duration || '03:00').trim() || '03:00',
            runningOrder: nextOrder,
            performanceInfoUk: 'Автоматично додано з Telegram',
            performanceInfo: 'Auto-imported from Telegram',
            curatorUid: '',
            active: true,
          });

          existingCodes.add(cleanCode);
          existingIds.add(id.toLowerCase());
          existingTracks.add(trackKey);
          nextOrder += 1;
          added += 1;
        }
      } finally {
        importingSongsRef.current = false;
      }
      return added;
    },
    [isAdmin, telegramSongs, countries]
  );

  const importPastSeasonSongs = useCallback(
    async (
      songsToArchive?: TelegramDetectedSong[],
      options?: { updateExisting?: boolean }
    ): Promise<{ editions: number; songs: number }> => {
      if (!isAdmin) return { editions: 0, songs: 0 };
      const list = songsToArchive ?? telegramSongs;
      if (list.length === 0) return { editions: 0, songs: 0 };

      const groups = new Map<string, TelegramDetectedSong[]>();
      for (const song of list) {
        const key = (song.season || (song.year ? `Y${song.year}` : '')).trim();
        if (!key) continue;
        const arr = groups.get(key) || [];
        arr.push(song);
        groups.set(key, arr);
      }

      const existingIds = new Set(archives.map((a) => a.id.toLowerCase()));
      let editionsAdded = 0;
      let songsAdded = 0;

      for (const [key, seasonSongs] of groups.entries()) {
        const safeKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!safeKey) continue;
        const archiveId = `tg_arch_${safeKey}`;
        if (existingIds.has(archiveId) && !options?.updateExisting) continue;

        const bestByKey = new Map<string, TelegramDetectedSong>();
        for (const s of seasonSongs) {
          const resolved = resolveCountryEntry({
            code: s.countryCode,
            nameUk: s.countryNameUk,
            nameEn: s.countryNameEn,
          });
          const code = resolved.code !== 'XX'
            ? resolved.code
            : (s.countryCode || '').trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
          const normalizedSong: TelegramDetectedSong = {
            ...s,
            countryCode: code,
            countryNameUk: resolved.code !== 'XX' ? resolved.uk : s.countryNameUk,
            countryNameEn: resolved.code !== 'XX' ? resolved.en : s.countryNameEn,
          };
          const dedupeKey = code !== 'XX'
            ? code
            : `${s.artist.toLowerCase()}::${s.songTitle.toLowerCase()}`;
          const prev = bestByKey.get(dedupeKey);
          if (!prev) {
            bestByKey.set(dedupeKey, normalizedSong);
          } else {
            const ptsNew = normalizedSong.points ?? (normalizedSong.juryPoints ?? 0) + (normalizedSong.telePoints ?? 0);
            const ptsPrev = prev.points ?? (prev.juryPoints ?? 0) + (prev.telePoints ?? 0);
            const isPhArtist = (v: string) =>
              !v || /^(?:—|–|-|артист|учасник|виконавець|невідомий артист|artist|entry)$/i.test(v.trim());
            const isPhSong = (v: string) =>
              !v || /^(?:—|–|-|пісня|нова заявка|заявка сезону|участь сезону|виступ у фіналі|song|track|entry)$/i.test(v.trim());
            bestByKey.set(dedupeKey, {
              ...prev,
              ...normalizedSong,
              artist: !isPhArtist(normalizedSong.artist)
                ? normalizedSong.artist
                : isPhArtist(prev.artist)
                  ? normalizedSong.artist
                  : prev.artist,
              songTitle: !isPhSong(normalizedSong.songTitle)
                ? normalizedSong.songTitle
                : isPhSong(prev.songTitle)
                  ? normalizedSong.songTitle
                  : prev.songTitle,
              rank: normalizedSong.rank ?? prev.rank,
              points: Math.max(ptsNew, ptsPrev) || undefined,
              juryPoints: normalizedSong.juryPoints ?? prev.juryPoints,
              telePoints: normalizedSong.telePoints ?? prev.telePoints,
            });
          }
        }
        const deduped = Array.from(bestByKey.values());
        if (deduped.length === 0) continue;

        const sorted = [...deduped].sort((a, b) => {
          const ra = a.rank ?? 999;
          const rb = b.rank ?? 999;
          if (ra !== rb) return ra - rb;
          const pa = a.points ?? (a.juryPoints ?? 0) + (a.telePoints ?? 0);
          const pb = b.points ?? (b.juryPoints ?? 0) + (b.telePoints ?? 0);
          if (pb !== pa) return pb - pa;
          return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
        });

        const standings = sorted.slice(0, 60).map((s, idx) => {
          const code = s.countryCode && s.countryCode.length >= 2 ? s.countryCode : 'XX';
          const jury = s.juryPoints ?? 0;
          const tele = s.telePoints ?? 0;
          const total = s.points ?? jury + tele;
          return {
            rank: s.rank ?? idx + 1,
            countryId: code !== 'XX' ? code.toLowerCase() : `song_${s.messageId}`,
            code,
            nameUk: s.countryNameUk || s.countryNameEn || code,
            nameEn: s.countryNameEn || s.countryNameUk || code,
            artist: s.artist,
            songTitle: s.songTitle,
            juryPoints: jury,
            telePoints: tele,
            totalPoints: total,
          };
        });

        const winner = standings[0];
        const seasonYear =
          sorted.find((s) => s.year)?.year ||
          String(new Date(sorted[0].publishedAt).getFullYear());
        const prettyTitle = key.startsWith('SV')
          ? `STARVISION ${key.slice(2)} (${seasonYear})`
          : `Сезон ${seasonYear}`;

        await createArchiveWithId(archiveId, {
          title: prettyTitle,
          contestName: key.startsWith('SV') ? `STARVISION ${key.slice(2)}` : 'STARVISION',
          contestYear: seasonYear,
          hostCity: '',
          hostCountry: 'Telegram архів',
          winnerCountryId: winner.countryId,
          winnerCode: winner.code,
          winnerNameUk: winner.nameUk,
          winnerNameEn: winner.nameEn,
          winnerArtist: winner.artist,
          winnerSong: winner.songTitle,
          winnerTotalPoints: winner.totalPoints,
          standings,
          juryBallotsCount: 0,
          teleBallotsCount: 0,
          public: true,
        });

        existingIds.add(archiveId);
        editionsAdded += 1;
        songsAdded += standings.length;
      }

      if (editionsAdded > 0) {
        setSkipAutoTgArchives(false);
      }
      return { editions: editionsAdded, songs: songsAdded };
    },
    [isAdmin, telegramSongs, archives, setSkipAutoTgArchives]
  );

  const clearTelegramArchives = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const deleted = await deleteTelegramOnlyArchives(archives);
    setSkipAutoTgArchives(true);
    return deleted;
  }, [isAdmin, archives, setSkipAutoTgArchives]);

  // Automatic non-destructive song import for the authenticated admin
  // Current-season songs -> countries; Past-season songs -> archives (preserving all existing records)
  useEffect(() => {
    if (!isAdmin || !configExists || !autoImportSongs || !countriesReady) return;
    if (telegramSongs.length === 0) return;

    const unseen = telegramSongs.filter((s) => !autoImportedIdsRef.current.has(s.id));
    if (unseen.length === 0) return;

    unseen.forEach((s) => autoImportedIdsRef.current.add(s.id));

    const pastSongs = unseen.filter((s) =>
      isPastSeasonSong(s, config.contestName, config.contestYear)
    );
    const currentSongs = unseen.filter(
      (s) => !isPastSeasonSong(s, config.contestName, config.contestYear)
    );

    if (currentSongs.length > 0) {
      importTelegramSongs(currentSongs).catch((err) =>
        console.error('Auto-import Telegram songs failed:', err)
      );
    }
    if (pastSongs.length > 0 && !skipAutoTgArchives) {
      importPastSeasonSongs(pastSongs).catch((err) =>
        console.error('Auto-import past season songs failed:', err)
      );
    }
  }, [
    isAdmin,
    configExists,
    autoImportSongs,
    skipAutoTgArchives,
    countriesReady,
    telegramSongs,
    config.contestName,
    config.contestYear,
    importTelegramSongs,
    importPastSeasonSongs,
  ]);

  // Contests (editions) — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_contests_v1';
    const sortContests = (list: ContestEdition[]) =>
      list.sort((a, b) =>
        compareSeasons(
          { title: a.title, year: a.year, archivedAt: a.createdAt },
          { title: b.title, year: b.year, archivedAt: b.createdAt }
        )
      );
    const restoreStale = () => {
      const stale = readCachedDocs<ContestEdition>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setContests(sortContests([...stale]));
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'contests'), limit(50));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortContests(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContestEdition, 'id'>) }))
          );
          setContests(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Contests listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<ContestEdition>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setContests(cached);
      return;
    }
    const q = query(collection(db, 'contests'), where('visibility', '==', 'public'), limit(50));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortContests(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContestEdition, 'id'>) }))
        );
        setContests(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Contests load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Contest News — live for curator/admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_news_v1';
    const sortNews = (list: NewsPost[]) =>
      list.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return tsMillis(b.createdAt) - tsMillis(a.createdAt);
      });
    const restoreStale = () => {
      const stale = readCachedDocs<NewsPost>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setNews(sortNews([...stale]));
    };
    if (isCurator) {
      restoreStale();
      const q = query(collection(db, 'news'), limit(60));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortNews(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsPost, 'id'>) }))
          );
          setNews(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('News listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<NewsPost>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setNews(cached);
      return;
    }
    const q = query(collection(db, 'news'), where('published', '==', true), limit(60));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortNews(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsPost, 'id'>) }))
        );
        setNews(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('News load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isCurator]);

  // Archives (sorted ascending from 1st to 9th season) — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_archives_v1';
    const sortArchives = (list: FirestoreArchive[]) =>
      list.sort((a, b) =>
        compareSeasons(
          { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
          { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
        )
      );
    const restoreStale = () => {
      const backup = readCachedArchivesBackup();
      if (backup.length > 0) {
        setArchives(sortArchives([...backup]));
        return;
      }
      const stale = readCachedDocs<FirestoreArchive>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setArchives(sortArchives([...stale]));
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'archives'), limit(60));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortArchives(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreArchive, 'id'>) }))
          );
          setArchives(list);
          writeCachedDocs(cacheKey, list);
          writeCachedArchivesBackup(list);
        },
        (err) => {
          console.error('Archives listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<FirestoreArchive>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setArchives(cached);
      return;
    }
    const q = query(collection(db, 'archives'), where('public', '==', true), limit(60));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortArchives(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreArchive, 'id'>) }))
        );
        setArchives(list);
        writeCachedDocs(cacheKey, list);
        writeCachedArchivesBackup(list);
      })
      .catch((err) => {
        console.error('Archives load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Extended Contest History Archive — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_contest_history_v1';
    const sortHist = (list: ContestHistoryRecord[]) =>
      list.sort((a, b) =>
        compareSeasons(
          { sortOrder: a.sortOrder, edition: a.edition, title: a.contestName || a.edition, year: a.year },
          { sortOrder: b.sortOrder, edition: b.edition, title: b.contestName || b.edition, year: b.year }
        )
      );
    const restoreStale = () => {
      const stale = readCachedDocs<ContestHistoryRecord>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setContestHistories(sortHist([...stale]));
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'contestHistory'), limit(60));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortHist(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContestHistoryRecord, 'id'>) }))
          );
          setContestHistories(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Contest history listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<ContestHistoryRecord>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setContestHistories(cached);
      return;
    }
    const q = query(collection(db, 'contestHistory'), where('public', '==', true), limit(60));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortHist(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContestHistoryRecord, 'id'>) }))
        );
        setContestHistories(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Contest history load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Country Histories — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_country_histories_v1';
    const restoreStale = () => {
      const stale = readCachedDocs<CountryHistoryRecord>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setCountryHistories(stale);
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'countryHistories'), limit(120));
      return onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as CountryHistoryRecord)
            .sort((a, b) => a.nameUk.localeCompare(b.nameUk, 'uk'));
          setCountryHistories(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Country histories listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<CountryHistoryRecord>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setCountryHistories(cached);
      return;
    }
    const q = query(collection(db, 'countryHistories'), where('public', '==', true), limit(120));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = snap.docs
          .map((d) => d.data() as CountryHistoryRecord)
          .sort((a, b) => a.nameUk.localeCompare(b.nameUk, 'uk'));
        setCountryHistories(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Country histories load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Shared Entry Emoji Reactions — one-time read with localStorage cache + stale fallback
  useEffect(() => {
    if (!authReady) return;
    let alive = true;
    const cacheKey = 'sv09_cache_reactions_v1';
    const cached = readCachedMap<EntryReaction>(cacheKey, REACTIONS_CACHE_TTL_MS);
    if (cached) {
      setEntryReactions(cached);
      return;
    }
    const q = query(collection(db, 'entryReactions'), where('fire', '>=', 0), limit(300));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const map: Record<string, EntryReaction> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as Omit<EntryReaction, 'id'>;
          map[d.id] = { id: d.id, ...data };
        });
        setEntryReactions(map);
        writeCachedMap(cacheKey, map);
      })
      .catch((err) => {
        console.error('Entry reactions load error:', err);
        if (!alive) return;
        const stale = readCachedMap<EntryReaction>(cacheKey, REACTIONS_CACHE_TTL_MS, true);
        if (stale) setEntryReactions(stale);
      });
    return () => {
      alive = false;
    };
  }, [authReady]);

  // Schedule & Timeline Events — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_schedule_v1';
    const restoreStale = () => {
      const stale = readCachedDocs<ScheduleEvent>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setScheduleEvents(stale);
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'scheduleEvents'), limit(60));
      return onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleEvent, 'id'>) }))
            .sort((a, b) => a.order - b.order);
          setScheduleEvents(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Schedule events listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<ScheduleEvent>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setScheduleEvents(cached);
      return;
    }
    const q = query(collection(db, 'scheduleEvents'), where('public', '==', true), limit(60));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleEvent, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setScheduleEvents(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Schedule events load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Hall of Fame Records — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_hall_records_v1';
    const restoreStale = () => {
      const stale = readCachedDocs<HallRecord>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setHallRecords(stale);
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'hallRecords'), limit(50));
      return onSnapshot(
        q,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<HallRecord, 'id'>) }))
            .sort((a, b) => a.order - b.order);
          setHallRecords(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Hall records listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<HallRecord>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setHallRecords(cached);
      return;
    }
    const q = query(collection(db, 'hallRecords'), where('public', '==', true), limit(50));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HallRecord, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setHallRecords(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Hall records load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Admin-authored Contest Facts — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_contest_facts_v1';
    const sortFacts = (list: FirestoreContestFact[]) =>
      list.sort((a, b) => tsMillis(b.updatedAt) - tsMillis(a.updatedAt));
    const restoreStale = () => {
      const stale = readCachedDocs<FirestoreContestFact>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setContestFacts(sortFacts([...stale]));
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'contestFacts'), limit(100));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortFacts(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreContestFact, 'id'>) }))
          );
          setContestFacts(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Contest facts listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<FirestoreContestFact>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setContestFacts(cached);
      return;
    }
    const q = query(collection(db, 'contestFacts'), where('public', '==', true), limit(100));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortFacts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreContestFact, 'id'>) }))
        );
        setContestFacts(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Contest facts load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Jury votes (live leaderboard, with cached stale fallback if quota hits)
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_jury_votes_v1';
    if ((!configExists || !config.resultsPublic) && !isStaff) {
      setJuryVotes([]);
      return;
    }
    let alive = true;
    const restoreStale = () => {
      if (!alive) return;
      const stale = readCachedDocs<FirestoreJuryVote>(cacheKey, STATUS_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setJuryVotes(stale);
    };
    restoreStale();
    const q = isStaff
      ? query(collection(db, 'juryVotes'), limit(100))
      : query(collection(db, 'juryVotes'), where('locked', '==', true), limit(100));
    const applyJury = (docs: Array<{ data: () => unknown }>) => {
      if (!alive) return;
      const list = docs.map((d) => d.data() as FirestoreJuryVote);
      setJuryVotes(list);
      if (config.resultsPublic || isStaff) {
        writeCachedDocs(cacheKey, list);
      }
    };
    const unsub = onSnapshot(
      q,
      (snap) => applyJury(snap.docs),
      (err) => {
        console.error('Jury votes listener error:', err);
        restoreStale();
        if (isQuotaError(err)) return;
        getDocs(q)
          .then((snap) => applyJury(snap.docs))
          .catch((e) => console.error('Jury votes fallback error:', e));
      }
    );
    return () => {
      alive = false;
      unsub();
    };
  }, [authReady, configExists, config.resultsPublic, isStaff]);

  // Televotes (live leaderboard, with cached stale fallback if quota hits)
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_tele_votes_v1';
    if ((!configExists || !config.resultsPublic) && !isAdmin) {
      setTeleVotes([]);
      return;
    }
    let alive = true;
    const restoreStale = () => {
      if (!alive) return;
      const stale = readCachedDocs<FirestoreTeleVote>(cacheKey, STATUS_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setTeleVotes(stale);
    };
    restoreStale();
    const q = isAdmin
      ? query(collection(db, 'teleVotes'), limit(200))
      : query(
          collection(db, 'teleVotes'),
          where('submittedAt', '>', new Date(0)),
          orderBy('submittedAt', 'desc'),
          limit(200)
        );
    const applyTele = (docs: Array<{ id: string; data: () => unknown }>) => {
      if (!alive) return;
      const list = docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreTeleVote, 'id'>),
      }));
      setTeleVotes(list);
      if (config.resultsPublic || isAdmin) {
        writeCachedDocs(cacheKey, list);
      }
    };
    const unsub = onSnapshot(
      q,
      (snap) => applyTele(snap.docs),
      (err) => {
        console.error('Televotes listener error:', err);
        restoreStale();
        if (isQuotaError(err)) return;
        getDocs(q)
          .then((snap) => applyTele(snap.docs))
          .catch((e) => console.error('Televotes fallback error:', e));
      }
    );
    return () => {
      alive = false;
      unsub();
    };
  }, [authReady, configExists, config.resultsPublic, isAdmin]);

  // User Directory — live for admin, cached one-time read for regular signed-in users, with stale fallback on quota errors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_users_dir_v1';
    if (!uid) {
      setDirectoryUsers([]);
      memoryCache.delete(cacheKey);
      try {
        window.localStorage.removeItem(cacheKey);
      } catch {
        // Ignore storage cleanup errors
      }
      return;
    }
    const sortUsers = (list: UserPublicProfile[]) =>
      list.sort((a, b) => tsMillis(b.joinedAt) - tsMillis(a.joinedAt));
    const restoreStale = () => {
      const stale = readCachedDocs<UserPublicProfile>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setDirectoryUsers(sortUsers([...stale]));
    };
    if (isAdmin) {
      let alive = true;
      restoreStale();
      const q = query(collection(db, 'usersPublic'), limit(200));
      const unsub = onSnapshot(
        q,
        (snap) => {
          if (!alive) return;
          const list = sortUsers(snap.docs.map((d) => d.data() as UserPublicProfile));
          setDirectoryUsers(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Directory users listener error:', err);
          if (isQuotaError(err)) {
            restoreStale();
            return;
          }
          getDocs(q)
            .then((snap) => {
              if (!alive) return;
              const list = sortUsers(snap.docs.map((d) => d.data() as UserPublicProfile));
              setDirectoryUsers(list);
              writeCachedDocs(cacheKey, list);
            })
            .catch((e) => {
              console.error('Directory users fallback error:', e);
              if (alive) restoreStale();
            });
        }
      );
      return () => {
        alive = false;
        unsub();
      };
    }
    let alive = true;
    const cached = readCachedDocs<UserPublicProfile>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setDirectoryUsers(sortUsers([...cached]));
      return;
    }
    const q = query(collection(db, 'usersPublic'), where('active', '==', true), limit(100));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortUsers(snap.docs.map((d) => d.data() as UserPublicProfile));
        setDirectoryUsers(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Directory users load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, uid, isAdmin]);

  // Predictions Tournament (own prediction while open; cached one-time read for visitors once closed/public)
  useEffect(() => {
    if (!authReady) return;
    const isClosedOrPublic =
      isAdmin || (configExists && (config.predictionsOpen === false || config.resultsPublic));
    if (!isClosedOrPublic && !uid) {
      setPredictions([]);
      return;
    }
    let alive = true;
    const applyPredictions = (docs: Array<{ data: () => unknown }>) => {
      if (!alive) return;
      const list = docs
        .map((d) => d.data() as FirestorePrediction)
        .sort((a, b) => tsMillis(b.updatedAt) - tsMillis(a.updatedAt));
      setPredictions(list);
      return list;
    };
    if (!isAdmin && isClosedOrPublic) {
      const cacheKey = 'sv09_cache_predictions_public_v1';
      const cached = readCachedDocs<FirestorePrediction>(cacheKey, STATUS_CACHE_TTL_MS);
      if (cached) {
        setPredictions(cached);
        return;
      }
      const qPublic = query(
        collection(db, 'predictions'),
        where('updatedAt', '>', new Date(0)),
        orderBy('updatedAt', 'desc'),
        limit(200)
      );
      getDocs(qPublic)
        .then((snap) => {
          const list = applyPredictions(snap.docs);
          if (list) writeCachedDocs(cacheKey, list);
        })
        .catch((e) => console.error('Predictions load error:', e));
      return () => {
        alive = false;
      };
    }
    const q = isAdmin
      ? query(collection(db, 'predictions'), limit(200))
      : query(collection(db, 'predictions'), where('uid', '==', uid!), limit(5));
    const unsub = onSnapshot(
      q,
      (snap) => applyPredictions(snap.docs),
      (err) => {
        console.error('Predictions listener error:', err);
        if (isQuotaError(err)) return;
        getDocs(q)
          .then((snap) => applyPredictions(snap.docs))
          .catch((e) => console.error('Predictions fallback error:', e));
      }
    );
    return () => {
      alive = false;
      unsub();
    };
  }, [authReady, uid, isAdmin, configExists, config.predictionsOpen, config.resultsPublic]);

  // Public Jury Ballot Submission Status — live for staff, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_jury_statuses_v1';
    const applyStatuses = (docs: Array<{ id: string; data: () => unknown }>) => {
      const map: Record<string, FirestoreJuryStatus> = {};
      docs.forEach((d) => {
        const data = d.data() as FirestoreJuryStatus;
        map[data.countryId || d.id] = { ...data, countryId: data.countryId || d.id };
      });
      setJuryStatuses(map);
      writeCachedMap(cacheKey, map);
    };
    const restoreStale = () => {
      const stale = readCachedMap<FirestoreJuryStatus>(cacheKey, STATUS_CACHE_TTL_MS, true);
      if (stale) setJuryStatuses(stale);
    };
    const q = query(collection(db, 'juryStatuses'), where('submitted', 'in', [true, false]), limit(150));
    if (isStaff) {
      let alive = true;
      const unsub = onSnapshot(
        q,
        (snap) => {
          if (alive) applyStatuses(snap.docs);
        },
        (err) => {
          console.error('Jury statuses listener error:', err);
          if (isQuotaError(err)) {
            restoreStale();
            return;
          }
          getDocs(q)
            .then((snap) => {
              if (alive) applyStatuses(snap.docs);
            })
            .catch((e) => {
              console.error('Jury statuses fallback error:', e);
              if (alive) restoreStale();
            });
        }
      );
      return () => {
        alive = false;
        unsub();
      };
    }
    let alive = true;
    const cached = readCachedMap<FirestoreJuryStatus>(cacheKey, STATUS_CACHE_TTL_MS);
    if (cached) {
      setJuryStatuses(cached);
      return;
    }
    getDocs(q)
      .then((snap) => {
        if (alive) applyStatuses(snap.docs);
      })
      .catch((e) => {
        console.error('Jury statuses load error:', e);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isStaff]);

  // Admin-authored Quizzes — live for admin, cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_quizzes_v1';
    const sortQuizzes = (list: FirestoreQuiz[]) =>
      list.sort((a, b) => tsMillis(b.updatedAt) - tsMillis(a.updatedAt));
    const restoreStale = () => {
      const stale = readCachedDocs<FirestoreQuiz>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setQuizzes(sortQuizzes([...stale]));
    };
    if (isAdmin) {
      restoreStale();
      const q = query(collection(db, 'quizzes'), limit(100));
      return onSnapshot(
        q,
        (snap) => {
          const list = sortQuizzes(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreQuiz, 'id'>) }))
          );
          setQuizzes(list);
          writeCachedDocs(cacheKey, list);
        },
        (err) => {
          console.error('Quizzes listener error:', err);
          restoreStale();
        }
      );
    }
    let alive = true;
    const cached = readCachedDocs<FirestoreQuiz>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setQuizzes(cached);
      return;
    }
    const q = query(collection(db, 'quizzes'), where('published', '==', true), limit(100));
    getDocs(q)
      .then((snap) => {
        if (!alive) return;
        const list = sortQuizzes(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreQuiz, 'id'>) }))
        );
        setQuizzes(list);
        writeCachedDocs(cacheKey, list);
      })
      .catch((err) => {
        console.error('Quizzes load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  // Admin-configurable competition stages — live for admin, 30-min cached one-time read for visitors
  useEffect(() => {
    if (!authReady) return;
    const cacheKey = 'sv09_cache_stages_v1';
    const restoreStale = () => {
      const stale = readCachedDocs<ContestStage>(cacheKey, STATIC_CACHE_TTL_MS, true);
      if (stale && stale.length > 0) setStages(stale);
    };
    const applyStages = (docs: Array<{ id: string; data: () => unknown }>) => {
      const list = docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ContestStage, 'id'>) }))
        .sort((a, b) => a.order - b.order);
      setStages(list);
      writeCachedDocs(cacheKey, list);
    };
    if (isAdmin) {
      let alive = true;
      restoreStale();
      const q = query(collection(db, 'stages'), limit(40));
      const unsub = onSnapshot(
        q,
        (snap) => {
          if (alive) applyStages(snap.docs);
        },
        (err) => {
          console.error('Stages listener error:', err);
          if (isQuotaError(err)) {
            restoreStale();
            return;
          }
          getDocs(q)
            .then((snap) => {
              if (alive) applyStages(snap.docs);
            })
            .catch((e) => {
              console.error('Stages fallback read error:', e);
              if (alive) restoreStale();
            });
        }
      );
      return () => {
        alive = false;
        unsub();
      };
    }
    let alive = true;
    const cached = readCachedDocs<ContestStage>(cacheKey, STATIC_CACHE_TTL_MS);
    if (cached) {
      setStages(cached);
      return;
    }
    const q = query(collection(db, 'stages'), where('enabled', '==', true), limit(40));
    getDocs(q)
      .then((snap) => {
        if (alive) applyStages(snap.docs);
      })
      .catch((err) => {
        console.error('Stages load error:', err);
        if (alive) restoreStale();
      });
    return () => {
      alive = false;
    };
  }, [authReady, isAdmin]);

  const activeStage = useMemo(
    () =>
      config.activeStageId
        ? stages.find((s) => s.id === config.activeStageId && s.enabled) ?? null
        : null,
    [stages, config.activeStageId]
  );

  // Sync only the currently active stage's votes (1 active listener set at most)
  const activeStageId = activeStage?.id ?? '';
  const activeStageResultsPublic = Boolean(activeStage?.resultsPublic);
  useEffect(() => {
    if (!authReady || !activeStageId) {
      setActiveStageJuryVotes([]);
      setActiveStageTeleVotes([]);
      setActiveStageJuryStatuses({});
      return;
    }
    return subscribeToStageVotes(
      { id: activeStageId, resultsPublic: activeStageResultsPublic },
      { isStaff, isAdmin },
      {
        onJuryVotes: setActiveStageJuryVotes,
        onTeleVotes: setActiveStageTeleVotes,
        onJuryStatuses: setActiveStageJuryStatuses,
      }
    );
  }, [authReady, activeStageId, activeStageResultsPublic, isStaff, isAdmin]);

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        isCurator,
        isStaff,
        config,
        configExists,
        themeReady,
        countries,
        contests,
        news,
        archives,
        contestHistories,
        countryHistories,
        entryReactions,
        scheduleEvents,
        hallRecords,
        contestFacts,
        juryVotes,
        teleVotes,
        directoryUsers,
        predictions,
        juryStatuses,
        quizzes,
        stages,
        activeStage,
        activeStageJuryVotes,
        activeStageTeleVotes,
        activeStageJuryStatuses,
        activeTheme,
        userSurfaceMode: activeTheme.themeSurfaceMode,
        toggleSurfaceMode,
        appearance,
        previewAppearance: isAdmin ? previewAppearance : null,
        setPreviewAppearance,
        hasLocalThemeOverride: Boolean(isAdmin && (adminPreviewTheme || previewAppearance)),
        setLocalTheme,
        resetLocalTheme,
        seasonBannerTheme,
        setSeasonBannerTheme,
        refreshProfile: setProfile,
        syncVerifiedUserProfile: async () => {
          const current = auth.currentUser;
          if (!current) return false;
          await current.reload();
          await current.getIdToken(true);
          setUser(current);
          if (!current.emailVerified) return false;
          const prof = await ensureUserProfile(current);
          setProfile(prof);
          return true;
        },
        telegramPosts,
        telegramSongs,
        telegramStatus: effectiveTelegramStatus,
        telegramDesign,
        telegramDesignHistory,
        telegramLoading,
        telegramSyncing,
        telegramNextSyncAt,
        autoImportSongs,
        setAutoImportSongs,
        importTelegramSongs,
        importPastSeasonSongs,
        clearTelegramArchives,
        refreshTelegramFeed,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebase must be used inside FirebaseProvider');
  return ctx;
}
