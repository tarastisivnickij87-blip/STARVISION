import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Download,
  Globe2,
  ListOrdered,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  AlertTriangle,
  HelpCircle,
  IdCard,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  deleteScheduleEvent,
  deleteUserPrediction,
  saveScheduleEvent,
  saveUserPrediction,
} from '../../lib/firestoreService';
import { computeFirestoreLeaderboard, ScheduleStatus } from '../../lib/firestoreTypes';
import { scorePredictionsTournament } from '../../lib/contestAwards';
import { compareSeasons, extractSeasonNumber } from '../../lib/seasonOrder';
import {
  extractBannerThemeFromImage,
  getCachedBannerTheme,
  getContrastInk,
  SeasonBannerThemeOverride,
} from '../../lib/themes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { CountryHistoriesView } from './CountryHistoriesView';
import { EntryReviewsPanel } from './EntryReviewsPanel';
import { HeadToHeadPanel } from './HeadToHeadPanel';
import { MyVibePanel } from './MyVibePanel';
import { PassportCardPanel } from './PassportCardPanel';
import { PosterGeneratorPanel } from './PosterGeneratorPanel';
import { QuizzesPlayPanel } from './QuizzesPlayPanel';
import { ReactionWall } from './ReactionWall';

export type ExtrasSubTab =
  | 'hub'
  | 'compare'
  | 'predict'
  | 'top5'
  | 'timeline'
  | 'duplicates'
  | 'random'
  | 'vibe'
  | 'posters'
  | 'passport'
  | 'quizzes'
  | 'history';

interface InteractiveExtrasViewProps {
  initialSubTab?: ExtrasSubTab;
  onBack?: () => void;
  onOpenArchive?: (archiveId: string) => void;
  onOpenProfile?: (uid: string) => void;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface UnifiedEntry {
  key: string;
  reactionKey: string;
  code: string;
  nameUk: string;
  artist: string;
  songTitle: string;
  seasonLabel: string;
  year: string;
  isCurrent: boolean;
  rank?: number;
  points?: number;
}

const TOP5_STORAGE_KEY = 'sv09_my_top5';
const TOP_BY_SEASON_STORAGE_KEY = 'sv09_my_top_by_season_v1';
const TOP_SEASON_STORAGE_KEY = 'sv09_my_top_season_v1';
const TOP_SIZE_STORAGE_KEY = 'sv09_my_top_size';
const PREDICT_STORAGE_KEY = 'sv09_my_top3';

function readStoredList(key: string, maxLen: number): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return Array(maxLen).fill('');
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return Array(maxLen).fill('');
    return Array.from({ length: maxLen }, (_, i) => (typeof arr[i] === 'string' ? arr[i] : ''));
  } catch {
    return Array(maxLen).fill('');
  }
}

function writeStoredList(key: string, list: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function readStoredTopBySeason(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(TOP_BY_SEASON_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        out[k] = Array.from({ length: 10 }, (_, i) => (typeof v[i] === 'string' ? v[i] : ''));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeStoredTopBySeason(map: Record<string, string[]>) {
  try {
    window.localStorage.setItem(TOP_BY_SEASON_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderShareCardPng(opts: {
  title: string;
  subtitle: string;
  contestName: string;
  items: Array<{ rank: number; code: string; country: string; artist: string; song: string }>;
  accent: string;
  highlightB?: string;
  bg: string;
  surface?: string;
  ink: string;
  isDark?: boolean;
}): Promise<Blob | null> {
  const width = 1080;
  const pad = 64;
  const count = opts.items.length;
  const compactRows = count > 5;
  const rowH = count > 5 ? 112 : count > 3 ? 136 : 168;
  const startY = pad + 312;
  const height =
    count > 5
      ? Math.max(1240, startY + count * rowH + pad + 90)
      : count > 3
        ? 1240
        : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const isDark = opts.isDark !== false;
  const bgBase = opts.bg || '#0B1020';
  const surfaceMid = opts.surface || (isDark ? '#141B33' : '#FFFFFF');
  const accent = opts.accent || '#E2BD5D';
  const glowBColor = opts.highlightB || '#3B82F6';
  const inkMain = opts.ink || (isDark ? '#FFFFFF' : '#0F172A');
  const inkSub = isDark ? 'rgba(255,255,255,0.78)' : 'rgba(15,23,42,0.72)';
  const inkMuted = isDark ? 'rgba(255,255,255,0.52)' : 'rgba(15,23,42,0.52)';

  // Season-themed backdrop gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, bgBase);
  grad.addColorStop(0.55, surfaceMid);
  grad.addColorStop(1, bgBase);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Accent glow orbs from season banner
  const glowA = ctx.createRadialGradient(180, 180, 40, 180, 180, 560);
  glowA.addColorStop(0, `${accent}${isDark ? '66' : '44'}`);
  glowA.addColorStop(1, 'transparent');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(width - 140, height - 180, 30, width - 140, height - 180, 520);
  glowB.addColorStop(0, `${glowBColor}${isDark ? '55' : '38'}`);
  glowB.addColorStop(1, 'transparent');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // Glass border panel
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.68)';
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawRoundRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 42);
  ctx.fill();
  ctx.stroke();

  // Brand / season label
  ctx.fillStyle = accent;
  ctx.font = '800 28px Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.contestName.toUpperCase(), pad + 56, pad + 92);

  // Title
  ctx.fillStyle = inkMain;
  ctx.font = '900 58px Unbounded, Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.title, pad + 56, pad + 178);

  // Subtitle
  ctx.fillStyle = inkSub;
  ctx.font = '600 26px Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.subtitle, pad + 56, pad + 228);

  // Divider
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
  ctx.fillRect(pad + 56, pad + 264, width - pad * 2 - 112, 2);

  // Ranked rows
  opts.items.forEach((item, i) => {
    const y = startY + i * rowH;
    const cardH = rowH - (compactRows ? 16 : 22);
    const badgeSize = compactRows ? 56 : 68;
    ctx.fillStyle =
      i === 0
        ? `${accent}${isDark ? '2B' : '24'}`
        : isDark
          ? 'rgba(255,255,255,0.07)'
          : 'rgba(255,255,255,0.75)';
    ctx.strokeStyle =
      i === 0
        ? `${accent}99`
        : isDark
          ? 'rgba(255,255,255,0.14)'
          : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    drawRoundRect(ctx, pad + 56, y, width - pad * 2 - 112, cardH, compactRows ? 22 : 28);
    ctx.fill();
    ctx.stroke();

    // Rank badge
    const badgeFill = i === 0 ? accent : i === 1 ? glowBColor : i === 2 ? '#D97757' : accent;
    ctx.fillStyle = badgeFill;
    ctx.beginPath();
    drawRoundRect(ctx, pad + 82, y + (cardH - badgeSize) / 2, badgeSize, badgeSize, compactRows ? 15 : 18);
    ctx.fill();
    ctx.fillStyle = getContrastInk(badgeFill);
    ctx.font = compactRows ? '900 28px Unbounded, system-ui, sans-serif' : '900 34px Unbounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.rank), pad + 82 + badgeSize / 2, y + cardH / 2 + (compactRows ? 10 : 12));
    ctx.textAlign = 'left';

    // Country + Song
    const textX = pad + (compactRows ? 164 : 182);
    ctx.fillStyle = inkMain;
    ctx.font = compactRows ? '800 27px Montserrat, system-ui, sans-serif' : '800 32px Montserrat, system-ui, sans-serif';
    ctx.fillText(`${item.code} · ${item.country}`, textX, y + (compactRows ? 40 : 48));

    ctx.fillStyle = inkSub;
    ctx.font = compactRows ? '600 21px Montserrat, system-ui, sans-serif' : '600 24px Montserrat, system-ui, sans-serif';
    const sub = `${item.artist} — «${item.song}»`;
    const clipped = sub.length > 46 ? `${sub.slice(0, 45)}…` : sub;
    ctx.fillText(clipped, textX, y + (compactRows ? 72 : 88));
  });

  // Footer
  ctx.fillStyle = inkMuted;
  ctx.font = '600 22px Montserrat, system-ui, sans-serif';
  ctx.fillText('STARVISION · Збережено для репосту', pad + 56, height - pad - 48);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

const STATUS_LABELS: Record<ScheduleStatus, string> = {
  completed: 'Завершено',
  active: 'Триває зараз',
  upcoming: 'Незабаром',
};

export function InteractiveExtrasView({
  initialSubTab = 'hub',
  onBack,
  onOpenArchive,
  onOpenProfile,
  onSignIn,
  notify,
}: InteractiveExtrasViewProps) {
  const {
    user,
    profile,
    isAdmin,
    config,
    countries,
    archives,
    contestHistories,
    scheduleEvents,
    juryVotes,
    teleVotes,
    predictions,
    quizzes,
    activeTheme,
    appearance,
    telegramDesign,
  } = useFirebase();
  const [subTab, setSubTab] = useState<ExtrasSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const liveStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const myPrediction = useMemo(
    () => (user ? predictions.find((p) => p.uid === user.uid) || null : null),
    [predictions, user]
  );

  const predictionsLocked = useMemo(() => {
    if (config.predictionsOpen === false) return true;
    if (config.predictionsDeadline) {
      const ms = Date.parse(config.predictionsDeadline);
      if (Number.isFinite(ms) && Date.now() >= ms) return true;
    }
    return false;
  }, [config.predictionsOpen, config.predictionsDeadline]);

  const predictionLeaderboard = useMemo(
    () => scorePredictionsTournament(predictions, liveStanding.leaderboard),
    [predictions, liveStanding.leaderboard]
  );

  const [predNote, setPredNote] = useState('');
  const [predSaving, setPredSaving] = useState(false);
  const [confirmClearRanking, setConfirmClearRanking] = useState<'predict' | 'top5' | null>(null);

  useEffect(() => {
    if (!myPrediction) return;
    setPredNote(myPrediction.note || '');
    const mapped = Array.from({ length: 3 }, (_, i) => {
      const cid = myPrediction.countryIds[i];
      return cid ? `cur::${cid}` : '';
    });
    if (mapped.some(Boolean)) {
      setTop3(mapped);
    }
  }, [myPrediction]);

  // Build unified entry pool (current + all archived seasons)
  const allEntries = useMemo<UnifiedEntry[]>(() => {
    const list: UnifiedEntry[] = [];
    for (const c of countries) {
      list.push({
        key: `cur::${c.id}`,
        reactionKey: `cur_${c.id}`,
        code: c.code,
        nameUk: c.nameUk,
        artist: c.artist,
        songTitle: c.songTitle,
        seasonLabel: config.contestName,
        year: config.contestYear,
        isCurrent: true,
      });
    }
    for (const arch of archives) {
      const seenCodes = new Set<string>();
      for (let idx = 0; idx < arch.standings.length; idx++) {
        const s = arch.standings[idx];
        const codeUp = (s.code || '').toUpperCase();
        if (codeUp && codeUp !== 'XX') seenCodes.add(codeUp);
        list.push({
          key: `arch::${arch.id}::${s.code}::${s.artist}::${s.songTitle}::${idx}`,
          reactionKey: `arch_${arch.id}_${s.code}`,
          code: s.code,
          nameUk: s.nameUk,
          artist: s.artist,
          songTitle: s.songTitle,
          seasonLabel: arch.title,
          year: arch.contestYear,
          isCurrent: false,
          rank: s.rank,
          points: s.totalPoints,
        });
      }
      for (const sf of arch.semifinals || []) {
        for (let idx = 0; idx < sf.entries.length; idx++) {
          const s = sf.entries[idx];
          const codeUp = (s.code || '').toUpperCase();
          if (codeUp && codeUp !== 'XX' && seenCodes.has(codeUp)) continue;
          if (codeUp && codeUp !== 'XX') seenCodes.add(codeUp);
          list.push({
            key: `archsf::${arch.id}::${sf.id}::${s.code}::${idx}`,
            reactionKey: `arch_${arch.id}_${s.code}`,
            code: s.code,
            nameUk: s.nameUk,
            artist: s.artist || sf.title,
            songTitle: s.songTitle || sf.title,
            seasonLabel: arch.title,
            year: arch.contestYear,
            isCurrent: false,
          });
        }
      }
    }
    return list;
  }, [countries, archives, config.contestName, config.contestYear]);

  const seasonOptions = useMemo(() => {
    const historyByArchive = new Map<string, (typeof contestHistories)[number]>();
    for (const h of contestHistories) {
      if (h.archiveId) historyByArchive.set(h.archiveId, h);
    }

    const sortedArchives = [...archives].sort((a, b) => {
      const ha = historyByArchive.get(a.id);
      const hb = historyByArchive.get(b.id);
      return compareSeasons(
        {
          sortOrder: a.sortOrder ?? ha?.sortOrder,
          edition: ha?.edition,
          title: a.title || a.contestName,
          year: a.contestYear || ha?.year,
          archivedAt: a.archivedAt,
        },
        {
          sortOrder: b.sortOrder ?? hb?.sortOrder,
          edition: hb?.edition,
          title: b.title || b.contestName,
          year: b.contestYear || hb?.year,
          archivedAt: b.archivedAt,
        }
      );
    });

    const list: Array<{
      id: string;
      title: string;
      subtitle: string;
      bannerUrl: string;
      isCurrent: boolean;
      entries: UnifiedEntry[];
    }> = [];

    for (const arch of sortedArchives) {
      const hasSemis = (arch.semifinals ?? []).some((sf) => sf.entries.length > 0);
      if (arch.standings.length === 0 && !hasSemis) continue;
      const hist = historyByArchive.get(arch.id);
      const city = (arch.hostCity || hist?.hostCity || '').trim();
      const year = (arch.contestYear || hist?.year || '').trim();
      const seenCodes = new Set<string>();
      const entries: UnifiedEntry[] = arch.standings.map((s, idx) => {
        const codeUp = (s.code || '').toUpperCase();
        if (codeUp && codeUp !== 'XX') seenCodes.add(codeUp);
        return {
          key: `arch::${arch.id}::${s.code}::${s.artist}::${s.songTitle}::${idx}`,
          reactionKey: `arch_${arch.id}_${s.code}`,
          code: s.code,
          nameUk: s.nameUk,
          artist: s.artist,
          songTitle: s.songTitle,
          seasonLabel: arch.title || arch.contestName,
          year,
          isCurrent: false,
          rank: s.rank,
          points: s.totalPoints,
        };
      });
      for (const sf of arch.semifinals || []) {
        for (let idx = 0; idx < sf.entries.length; idx++) {
          const s = sf.entries[idx];
          const codeUp = (s.code || '').toUpperCase();
          if (codeUp && codeUp !== 'XX' && seenCodes.has(codeUp)) continue;
          if (codeUp && codeUp !== 'XX') seenCodes.add(codeUp);
          entries.push({
            key: `archsf::${arch.id}::${sf.id}::${s.code}::${idx}`,
            reactionKey: `arch_${arch.id}_${s.code}`,
            code: s.code,
            nameUk: s.nameUk,
            artist: s.artist || sf.title,
            songTitle: s.songTitle || sf.title,
            seasonLabel: arch.title || arch.contestName,
            year,
            isCurrent: false,
          });
        }
      }
      list.push({
        id: arch.id,
        title: arch.title || arch.contestName || 'STAR VISION',
        subtitle: [city, year].filter(Boolean).join(', '),
        bannerUrl: arch.designImageUrl?.trim() || '',
        isCurrent: false,
        entries,
      });
    }

    const currentTitle = (config.contestName || 'STAR VISION').trim();
    const currentNum = extractSeasonNumber(currentTitle);
    const alreadyArchived = list.some((s) => {
      if (s.title.trim().toLowerCase() === currentTitle.toLowerCase()) return true;
      const num = extractSeasonNumber(s.title);
      return currentNum !== null && num === currentNum;
    });

    if (countries.length > 0 && !alreadyArchived) {
      const currentEntries: UnifiedEntry[] = [...countries]
        .sort((a, b) => (a.runningOrder || 999) - (b.runningOrder || 999) || a.nameUk.localeCompare(b.nameUk, 'uk'))
        .map((c) => ({
          key: `cur::${c.id}`,
          reactionKey: `cur_${c.id}`,
          code: c.code,
          nameUk: c.nameUk,
          artist: c.artist,
          songTitle: c.songTitle,
          seasonLabel: currentTitle,
          year: config.contestYear || '',
          isCurrent: true,
        }));
      const currentBanner =
        appearance.bgImage?.trim() ||
        (telegramDesign?.active ? telegramDesign.imageUrl?.trim() || '' : '');
      list.push({
        id: '__current__',
        title: currentTitle,
        subtitle: [config.hostCity?.trim(), config.contestYear?.trim()].filter(Boolean).join(', '),
        bannerUrl: currentBanner,
        isCurrent: true,
        entries: currentEntries,
      });
    }

    return list;
  }, [
    archives,
    contestHistories,
    countries,
    config.contestName,
    config.contestYear,
    config.hostCity,
    appearance.bgImage,
    telegramDesign,
  ]);

  const currentSeasonPool = useMemo(
    () => allEntries.filter((e) => e.isCurrent),
    [allEntries]
  );

  // --- Prediction Card (Top-3) ---
  const [top3, setTop3] = useState<string[]>(() => readStoredList(PREDICT_STORAGE_KEY, 3));
  const [exporting, setExporting] = useState(false);

  const updateTop3 = (idx: number, val: string) => {
    setTop3((prev) => {
      const next = [...prev];
      if (val) {
        for (let i = 0; i < next.length; i++) {
          if (i !== idx && next[i] === val) next[i] = '';
        }
      }
      next[idx] = val;
      writeStoredList(PREDICT_STORAGE_KEY, next);
      return next;
    });
  };

  // --- My Personal Ranking (Top-5 / Top-10 per season + banner palette) ---
  const [rankingSize, setRankingSize] = useState<5 | 10>(() => {
    try {
      return window.localStorage.getItem(TOP_SIZE_STORAGE_KEY) === '10' ? 10 : 5;
    } catch {
      return 5;
    }
  });
  const [selectedRankingSeasonId, setSelectedRankingSeasonId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(TOP_SEASON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [topBySeason, setTopBySeason] = useState<Record<string, string[]>>(() => {
    const map = readStoredTopBySeason();
    if (!map.__current__) {
      const legacy = readStoredList(TOP5_STORAGE_KEY, 10);
      if (legacy.some(Boolean)) {
        map.__current__ = legacy;
      }
    }
    return map;
  });

  const activeRankingSeason = useMemo(() => {
    if (seasonOptions.length === 0) return null;
    const found = seasonOptions.find((s) => s.id === selectedRankingSeasonId);
    if (found) return found;
    return seasonOptions[seasonOptions.length - 1];
  }, [seasonOptions, selectedRankingSeasonId]);

  const activeRankingSeasonKey = activeRankingSeason?.id || '__current__';
  const activeTopListFull = useMemo(
    () =>
      Array.from(
        { length: 10 },
        (_, i) => topBySeason[activeRankingSeasonKey]?.[i] || ''
      ),
    [topBySeason, activeRankingSeasonKey]
  );
  const activeTopList = useMemo(
    () => activeTopListFull.slice(0, rankingSize),
    [activeTopListFull, rankingSize]
  );
  const top5Pool = useMemo(
    () => activeRankingSeason?.entries ?? [],
    [activeRankingSeason]
  );

  const [seasonBannerTheme, setSeasonBannerTheme] = useState<SeasonBannerThemeOverride | null>(null);

  useEffect(() => {
    const url = activeRankingSeason?.bannerUrl?.trim() || '';
    if (!url) {
      setSeasonBannerTheme(null);
      return;
    }
    const cached = getCachedBannerTheme(url);
    if (cached !== undefined) {
      setSeasonBannerTheme(cached);
      return;
    }
    let cancelled = false;
    setSeasonBannerTheme(null);
    extractBannerThemeFromImage(url).then((extracted) => {
      if (!cancelled) {
        setSeasonBannerTheme(extracted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeRankingSeason?.bannerUrl]);

  const rankingCardPalette = useMemo(() => {
    if (subTab === 'top5' && seasonBannerTheme) {
      return {
        accent: seasonBannerTheme.theme.themeAccent,
        highlightB: seasonBannerTheme.highlightB,
        bg: seasonBannerTheme.theme.themeBg,
        surface: seasonBannerTheme.theme.themeSurface,
        ink: seasonBannerTheme.theme.themeInk,
        isDark: seasonBannerTheme.theme.themeSurfaceMode === 'dark',
        backdropUrl: seasonBannerTheme.backdropUrl || activeRankingSeason?.bannerUrl || '',
      };
    }
    const useActive = subTab === 'predict' || Boolean(activeRankingSeason?.isCurrent);
    if (useActive) {
      const dark = activeTheme.themeSurfaceMode === 'dark';
      return {
        accent: activeTheme.themeAccent || '#E2BD5D',
        highlightB: '#3B82F6',
        bg: activeTheme.themeBg || (dark ? '#0B1020' : '#F1F5FB'),
        surface: activeTheme.themeSurface || (dark ? '#151E38' : '#FFFFFF'),
        ink: activeTheme.themeInk || (dark ? '#FFFFFF' : '#0F172A'),
        isDark: dark,
        backdropUrl: activeRankingSeason?.bannerUrl || '',
      };
    }
    return {
      accent: '#E2BD5D',
      highlightB: '#38BDF8',
      bg: '#0B1020',
      surface: '#151E38',
      ink: '#FFFFFF',
      isDark: true,
      backdropUrl: '',
    };
  }, [subTab, seasonBannerTheme, activeRankingSeason, activeTheme]);

  const changeRankingSeason = (seasonId: string) => {
    setSelectedRankingSeasonId(seasonId);
    setConfirmClearRanking(null);
    try {
      window.localStorage.setItem(TOP_SEASON_STORAGE_KEY, seasonId);
    } catch {
      // ignore storage errors
    }
  };

  const changeRankingSize = (size: 5 | 10) => {
    setRankingSize(size);
    try {
      window.localStorage.setItem(TOP_SIZE_STORAGE_KEY, String(size));
    } catch {
      // ignore storage errors
    }
  };

  const updateTop5 = (idx: number, val: string) => {
    setTopBySeason((prev) => {
      const base = Array.from({ length: 10 }, (_, i) => prev[activeRankingSeasonKey]?.[i] || '');
      if (val) {
        for (let i = 0; i < base.length; i++) {
          if (i !== idx && base[i] === val) base[i] = '';
        }
      }
      base[idx] = val;
      const next = { ...prev, [activeRankingSeasonKey]: base };
      writeStoredTopBySeason(next);
      return next;
    });
  };

  const moveTopItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rankingSize) return;
    setTopBySeason((prev) => {
      const base = Array.from({ length: 10 }, (_, i) => prev[activeRankingSeasonKey]?.[i] || '');
      const temp = base[idx];
      base[idx] = base[target];
      base[target] = temp;
      const next = { ...prev, [activeRankingSeasonKey]: base };
      writeStoredTopBySeason(next);
      return next;
    });
  };

  const downloadRankingCard = async (mode: 'top3' | 'top5') => {
    const pickedKeys = (mode === 'top3' ? top3 : activeTopList).filter(Boolean);
    const pool = mode === 'top3' ? currentSeasonPool : top5Pool;
    const items = pickedKeys
      .map((k, idx) => {
        const entry = pool.find((e) => e.key === k) || allEntries.find((e) => e.key === k);
        if (!entry) return null;
        return {
          rank: idx + 1,
          code: entry.code,
          country: entry.nameUk,
          artist: entry.artist,
          song: entry.songTitle,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (items.length === 0) {
      notify('validation', 'Нічого не обрано', 'Оберіть хоча б одну країну для картки.');
      return;
    }

    const seasonTitle =
      mode === 'top3'
        ? config.contestName || 'STAR VISION'
        : activeRankingSeason?.title || config.contestName || 'STAR VISION';
    const seasonSubtitle =
      mode === 'top3'
        ? [config.contestName, [config.hostCity, config.contestYear].filter(Boolean).join(', ')]
            .filter(Boolean)
            .join(' · ')
        : [activeRankingSeason?.title, activeRankingSeason?.subtitle].filter(Boolean).join(' · ');

    setExporting(true);
    try {
      const blob = await renderShareCardPng({
        title: mode === 'top3' ? 'МІЙ ПРОГНОЗ ТОП-3' : `МІЙ ТОП-${rankingSize}`,
        subtitle: seasonSubtitle || seasonTitle,
        contestName: seasonTitle,
        items,
        accent: rankingCardPalette.accent,
        highlightB: rankingCardPalette.highlightB,
        bg: rankingCardPalette.bg,
        surface: rankingCardPalette.surface,
        ink: rankingCardPalette.ink,
        isDark: rankingCardPalette.isDark,
      });
      if (!blob) throw new Error('Не вдалося згенерувати зображення.');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = mode === 'top3' ? 'starvision-top3.png' : `starvision-top${rankingSize}.png`;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => a.remove(), 150);
      window.setTimeout(() => URL.revokeObjectURL(url), 15000);
      notify('success', 'Картку збережено', 'PNG готовий для репосту в Telegram або сторіз.');
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setExporting(false);
    }
  };

  // --- Duplicate Checker ---
  const [dupQuery, setDupQuery] = useState('');
  const dupMatches = useMemo(() => {
    const q = dupQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allEntries.filter(
      (e) =>
        e.artist.toLowerCase().includes(q) ||
        e.songTitle.toLowerCase().includes(q) ||
        e.nameUk.toLowerCase().includes(q)
    );
  }, [allEntries, dupQuery]);

  // --- Random Song ---
  const [randomScope, setRandomScope] = useState<'all' | 'current'>('all');
  const [randomPick, setRandomPick] = useState<UnifiedEntry | null>(null);
  const [spinNonce, setSpinNonce] = useState(0);

  const handleRollRandom = () => {
    const pool =
      randomScope === 'current' && countries.length > 0
        ? allEntries.filter((e) => e.isCurrent)
        : allEntries;
    if (pool.length === 0) {
      notify('info', 'Список порожній', 'Немає учасників для випадкового вибору.');
      return;
    }
    let chosen = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && randomPick && chosen.key === randomPick.key) {
      chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
    }
    setRandomPick(chosen);
    setSpinNonce((n) => n + 1);
  };

  // --- Schedule & Timeline ---
  const [editingEvtId, setEditingEvtId] = useState<string | null>(null);
  const [evtForm, setEvtForm] = useState({
    title: '',
    stage: 'Етап',
    dateLabel: '',
    startDate: '',
    endDate: '',
    status: 'upcoming' as ScheduleStatus,
    description: '',
    order: 1,
  });
  const [evtSaving, setEvtSaving] = useState(false);

  const displayedTimeline = useMemo(() => {
    if (scheduleEvents.length > 0) return scheduleEvents;
    // Graceful live fallback from real contest config deadlines
    return [
      {
        id: 'auto_reg',
        title: 'Подача заявок країн-учасниць',
        stage: 'Заявки',
        dateLabel: `${config.contestYear}`,
        startDate: '',
        endDate: '',
        status: countries.length > 0 ? ('completed' as ScheduleStatus) : ('active' as ScheduleStatus),
        description: `Зареєстровано країн: ${countries.length}.`,
        order: 1,
        public: true,
      },
      {
        id: 'auto_jury',
        title: 'Голосування журі та кураторів',
        stage: 'Журі',
        dateLabel: config.juryDeadline || 'За розкладом',
        startDate: '',
        endDate: '',
        status: config.juryOpen ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.juryOpen
          ? 'Прийом бюлетенів журі відкрито.'
          : 'Голосування журі очікується або вже закрито.',
        order: 2,
        public: true,
      },
      {
        id: 'auto_tele',
        title: 'Телеголосування глядачів',
        stage: 'Глядачі',
        dateLabel: config.teleDeadline || 'За розкладом',
        startDate: '',
        endDate: '',
        status: config.teleOpen ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.teleOpen
          ? 'Прийом кодів телеголосування відкрито.'
          : 'Глядацьке голосування очікується або вже завершено.',
        order: 3,
        public: true,
      },
      {
        id: 'auto_res',
        title: 'Оголошення результатів Гранд-фіналу',
        stage: 'Фінал',
        dateLabel: `${config.hostCity}, ${config.contestYear}`,
        startDate: '',
        endDate: '',
        status: config.resultsPublic ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.resultsPublic
          ? 'Таблиця результатів відкрита для всіх.'
          : 'Результати буде відкрито після завершення голосування.',
        order: 4,
        public: true,
      },
    ];
  }, [scheduleEvents, config, countries.length]);

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!evtForm.title.trim() || !evtForm.dateLabel.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть назву етапу та дату.');
      return;
    }
    setEvtSaving(true);
    try {
      await saveScheduleEvent({
        id: editingEvtId || undefined,
        ...evtForm,
        public: true,
      });
      notify('success', 'Розклад оновлено', 'Етап збережено у базі.');
      setEditingEvtId(null);
      setEvtForm({
        title: '',
        stage: 'Етап',
        dateLabel: '',
        startDate: '',
        endDate: '',
        status: 'upcoming',
        description: '',
        order: scheduleEvents.length + 1,
      });
    } catch (err) {
      notify('error', 'Помилка', err instanceof Error ? err.message : 'Не вдалося зберегти етап.');
    } finally {
      setEvtSaving(false);
    }
  };

  const publishedQuizzesCount = quizzes.filter((q) => q.published).length;

  const toolCards: Array<{
    id: Exclude<ExtrasSubTab, 'hub'>;
    title: string;
    description: string;
    Icon: typeof Search;
    gold?: boolean;
  }> = [
    {
      id: 'compare',
      title: 'Порівняння учасників',
      description: 'Дуель двох країн: місця, бали, перемоги, спільні сезони та взаємне голосування журі.',
      Icon: Swords,
    },
    {
      id: 'top5',
      title: 'Особистий рейтинг',
      description: 'Складай власний Топ-5 або Топ-10, змінюй порядок стрілками та зберігай PNG для репосту.',
      Icon: ListOrdered,
    },
    {
      id: 'predict',
      title: 'Турнір прогнозів',
      description: 'Спрогнозуй Топ-3 поточного сезону та змагайся за бали з іншими глядачами наживо.',
      Icon: Trophy,
      gold: true,
    },
    {
      id: 'passport',
      title: 'Паспорт PNG',
      description: 'Згенеруй власну картку учасника або бейдж голосування у високій якості.',
      Icon: IdCard,
    },
    {
      id: 'posters',
      title: 'Афіші 9:16',
      description: 'Готові вертикальні постери для сторіз, Telegram-каналу та анонсів сезону.',
      Icon: ImageIcon,
    },
    {
      id: 'quizzes',
      title: publishedQuizzesCount > 0 ? `Вікторини (${publishedQuizzesCount})` : 'Вікторини',
      description: 'Перевір свої знання про сезони, переможців та пісні в інтерактивних квізах.',
      Icon: HelpCircle,
    },
    {
      id: 'vibe',
      title: 'Мій «вайб»',
      description: 'Короткий тест настрою, який підбере для тебе ідеальні саундтреки з конкурсу.',
      Icon: Sparkles,
    },
    {
      id: 'duplicates',
      title: 'Перевірка дублікатів',
      description: 'Швидкий пошук артиста або пісні по поточному сезону та всіх архівах STARVISION.',
      Icon: Search,
    },
    {
      id: 'random',
      title: 'Випадкова пісня',
      description: 'Відкрий випадкового учасника з архіву чи поточного сезону та залиш реакцію.',
      Icon: Shuffle,
    },
    {
      id: 'timeline',
      title: 'Розклад',
      description: 'Таймлайн заявок, голосування журі, глядачів та оголошення результатів сезону.',
      Icon: CalendarClock,
    },
    {
      id: 'history',
      title: 'Результати країн за всю історію',
      description: 'Усі виступи, перемоги, подіуми (топ-3/5/10), середні місця, бали та профілі кожної країни.',
      Icon: Globe2,
      gold: true,
    },
  ];

  const activeCard = subTab === 'hub' ? null : toolCards.find((c) => c.id === subTab) || null;

  return (
    <div className="space-y-6 pb-16">
      <div className="pb-4 border-b border-[var(--border)]">
        <div className="flex items-start gap-3">
          {(subTab !== 'hub' || onBack) && (
            <button
              type="button"
              onClick={() => {
                if (subTab !== 'hub') {
                  setSubTab('hub');
                } else {
                  onBack?.();
                }
              }}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-0.5"
              aria-label={subTab !== 'hub' ? 'Усі інструменти' : 'На головну'}
              title={subTab !== 'hub' ? 'Усі інструменти' : 'На головну'}
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
              {activeCard ? (
                <activeCard.Icon className={`w-7 h-7 shrink-0 ${activeCard.gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`} />
              ) : (
                <Sparkles className="w-7 h-7 shrink-0 text-[var(--accent)]" />
              )}
              <span>{activeCard ? activeCard.title : 'Інтерактив STARVISION'}</span>
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
              {activeCard
                ? activeCard.description
                : 'Обирай будь-який інтерактивний інструмент, порівняння або генератор у вигляді карток.'}
            </p>
          </div>
        </div>
      </div>

      {/* HUB CARD GRID (matches Overview bottom quick-launch cards) */}
      {subTab === 'hub' && (
        <ScrollReveal>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {toolCards.map(({ id, title, description, Icon, gold }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-5 h-5 ${gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`} />
                  <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
                </div>
                <div className="font-display text-base font-extrabold text-[var(--ink)]">
                  {title}
                </div>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  {description}
                </p>
              </button>
            ))}
          </section>
        </ScrollReveal>
      )}

      {/* HEAD-TO-HEAD COMPARISON */}
      {subTab === 'compare' && (
        <ScrollReveal>
          <HeadToHeadPanel notify={notify} />
        </ScrollReveal>
      )}

      {/* ALL-TIME COUNTRY RESULTS */}
      {subTab === 'history' && (
        <CountryHistoriesView
          initialViewTab="history"
          onOpenArchive={onOpenArchive ?? (() => {})}
          onOpenProfile={onOpenProfile}
          onSignIn={onSignIn}
          notify={notify}
        />
      )}

      {/* PASSPORT & VOTE BADGE PNG */}
      {subTab === 'passport' && (
        <ScrollReveal>
          <PassportCardPanel />
        </ScrollReveal>
      )}

      {/* POSTERS 9:16 GENERATOR */}
      {subTab === 'posters' && (
        <ScrollReveal>
          <PosterGeneratorPanel />
        </ScrollReveal>
      )}

      {/* ADMIN QUIZZES PLAYER */}
      {subTab === 'quizzes' && (
        <ScrollReveal>
          <QuizzesPlayPanel />
        </ScrollReveal>
      )}

      {/* 1. DUPLICATE CHECKER */}
      {subTab === 'duplicates' && (
        <ScrollReveal>
          <div className="min-card p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                Перевірка дублікатів артиста або пісні
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Миттєво шукає по {allEntries.length} заявках із поточного сезону та всіх архівів STARVISION.
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dupQuery}
                onChange={(e) => setDupQuery(e.target.value)}
                placeholder="Введіть ім'я артиста або назву пісні..."
                className="min-input w-full pl-10 pr-4 py-3 text-sm font-semibold"
              />
            </div>

            {dupQuery.trim().length >= 2 && (
              dupMatches.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ok)]/30 bg-[var(--surface-muted)] p-4 flex items-center gap-3 text-sm text-[var(--ok)] font-bold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Збігів не знайдено — цей артист або трек ще не заявлявся!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 flex items-center gap-2 text-xs font-bold text-[var(--danger)]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Знайдено збігів у базі: {dupMatches.length}</span>
                  </div>
                  <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
                    {dupMatches.slice(0, 40).map((m) => (
                      <div key={m.key} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--glass-bg)]">
                        <div className="flex items-center gap-3 min-w-0">
                          <CountryFlag code={m.code} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--ink)] truncate">
                              {m.artist} — «{m.songTitle}»
                            </div>
                            <div className="text-xs text-[var(--ink-muted)] font-semibold">
                              {m.nameUk} · {m.seasonLabel}
                              {m.rank ? ` · #${m.rank}` : ''}
                              {m.points ? ` (${m.points} балів)` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ReactionWall entryKey={m.reactionKey} compact onSignIn={onSignIn} notify={notify} />
                          <EntryReviewsPanel
                            entryKey={m.reactionKey}
                            title={`${m.artist} — «${m.songTitle}»`}
                            subtitle={`${m.nameUk} · ${m.seasonLabel}`}
                            compact
                            onSignIn={onSignIn}
                            notify={notify}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 2. RANDOM SONG */}
      {subTab === 'random' && (
        <ScrollReveal>
          <div className="min-card p-6 sm:p-8 text-center space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                Випадкова пісня
              </h2>
              <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
                Натисни кнопку — відкриється випадковий учасник для знайомства та швидких реакцій.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRandomScope('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  randomScope === 'all'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                }`}
              >
                Усі сезони ({allEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setRandomScope('current')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  randomScope === 'current'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                }`}
              >
                Поточний сезон ({countries.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleRollRandom}
              className="min-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 text-sm cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>Обрати випадкового учасника</span>
            </button>

            {randomPick && (
              <div
                key={spinNonce}
                className="sv-view-enter max-w-lg mx-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--glass-bg-strong)] p-6 space-y-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <CountryFlag code={randomPick.code} size="lg" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--accent)]">
                      {randomPick.nameUk} · {randomPick.seasonLabel}
                    </div>
                    <div className="font-display text-lg font-black text-[var(--ink)] truncate">
                      {randomPick.artist}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ink-secondary)] truncate">
                      «{randomPick.songTitle}»
                    </div>
                  </div>
                </div>
                {(randomPick.rank || randomPick.points) && (
                  <div className="text-xs font-tabular font-bold text-[var(--ink-muted)]">
                    {randomPick.rank ? `Місце: #${randomPick.rank}` : ''}
                    {randomPick.rank && randomPick.points ? ' · ' : ''}
                    {randomPick.points ? `Бали: ${randomPick.points}` : ''}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ReactionWall entryKey={randomPick.reactionKey} onSignIn={onSignIn} notify={notify} />
                  <EntryReviewsPanel
                    entryKey={randomPick.reactionKey}
                    title={`${randomPick.artist} — «${randomPick.songTitle}»`}
                    subtitle={`${randomPick.nameUk} · ${randomPick.seasonLabel}`}
                    onSignIn={onSignIn}
                    notify={notify}
                  />
                </div>
              </div>
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 3. MY VIBE QUIZ (EXPANDED) */}
      {subTab === 'vibe' && (
        <ScrollReveal>
          <MyVibePanel
            allEntries={allEntries}
            hasCurrentCountries={countries.length > 0}
            contestName={config.mainTitle || config.contestName || 'STAR VISION'}
            onSignIn={onSignIn}
            notify={notify}
          />
        </ScrollReveal>
      )}

      {/* 4. PREDICTION TOURNAMENT (TOP-3 FIRESTORE) & 5. MY TOP-5 */}
      {(subTab === 'predict' || subTab === 'top5') && (
        <ScrollReveal>
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 min-card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                      {subTab === 'predict'
                        ? 'Турнір прогнозів (Топ-3)'
                        : `Особистий рейтинг (Топ-${rankingSize})`}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      {subTab === 'predict'
                        ? 'Збережи прогноз у хмарній базі й змагайся з іншими глядачами. Точне 1-ше місце: 12 б., 2–3 місце: 8 б., похибка ±1: 5 б., потрапляння в Топ-3: +4 б.'
                        : 'Вибір зберігається локально у твоєму браузері. Переставляй місця стрілками та завантажуй PNG для репосту.'}
                    </p>
                  </div>
                  {subTab === 'predict' ? (
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                        predictionsLocked
                          ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                          : 'bg-[var(--ok)]/15 text-[var(--ok)]'
                      }`}
                    >
                      {predictionsLocked && <Lock className="w-3 h-3" />}
                      {predictionsLocked ? 'Закрито' : 'Відкрито'}
                    </span>
                  ) : (
                    <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
                      {([5, 10] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => changeRankingSize(sz)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                            rankingSize === sz
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          Топ-{sz}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {subTab === 'top5' && seasonOptions.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Сезон для рейтингу
                    </label>
                    <select
                      value={activeRankingSeasonKey}
                      onChange={(e) => changeRankingSeason(e.target.value)}
                      className="min-input w-full px-3 py-2.5 text-xs font-semibold"
                    >
                      {seasonOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                          {s.subtitle ? ` (${s.subtitle})` : ''} · {s.entries.length} пісень
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {subTab === 'predict' && config.predictionsDeadline && (
                  <div className="text-[11px] font-semibold text-[var(--ink-muted)] font-tabular">
                    Дедлайн ставок: {new Date(config.predictionsDeadline).toLocaleString('uk-UA')}
                  </div>
                )}

                <div className="space-y-3">
                  {(subTab === 'predict' ? top3 : activeTopList).map((val, idx) => {
                    const rowPool = subTab === 'predict' ? currentSeasonPool : top5Pool;
                    return (
                      <div key={idx} className="flex items-center gap-2 sm:gap-3">
                        <div
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl font-display font-black text-xs sm:text-sm flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[var(--gold)] text-slate-900'
                              : 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          }`}
                        >
                          #{idx + 1}
                        </div>
                        <select
                          disabled={subTab === 'predict' && predictionsLocked && !isAdmin}
                          value={val}
                          onChange={(e) =>
                            subTab === 'predict'
                              ? updateTop3(idx, e.target.value)
                              : updateTop5(idx, e.target.value)
                          }
                          className="min-input flex-1 min-w-0 px-3 py-2.5 text-xs font-semibold disabled:opacity-60"
                        >
                          <option value="">
                            {rowPool.length === 0 ? 'Немає пісень у цьому сезоні...' : 'Оберіть учасника...'}
                          </option>
                          {rowPool.map((e) => (
                            <option key={e.key} value={e.key}>
                              {e.code} — {e.nameUk}: {e.artist} — «{e.songTitle}»
                            </option>
                          ))}
                        </select>
                        {subTab === 'top5' && (
                          <div className="flex flex-col gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveTopItem(idx, -1)}
                              className="p-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-30 cursor-pointer"
                              title="Підняти вище"
                              aria-label="Підняти вище"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === rankingSize - 1}
                              onClick={() => moveTopItem(idx, 1)}
                              className="p-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-30 cursor-pointer"
                              title="Опустити нижче"
                              aria-label="Опустити нижче"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {subTab === 'predict' && (
                  <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                    <input
                      type="text"
                      maxLength={160}
                      disabled={predictionsLocked && !isAdmin}
                      value={predNote}
                      onChange={(e) => setPredNote(e.target.value)}
                      placeholder="Короткий коментар до прогнозу (необов’язково)..."
                      className="min-input w-full px-3 py-2 text-xs disabled:opacity-60"
                    />
                    {user ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={predSaving || (predictionsLocked && !isAdmin)}
                          onClick={async () => {
                            const cids = top3
                              .map((k) => (k.startsWith('cur::') ? k.slice(5) : ''))
                              .filter(Boolean);
                            if (cids.length === 0) {
                              notify(
                                'validation',
                                'Оберіть країни',
                                'Виберіть хоча б одну країну поточного сезону для турніру прогнозів.'
                              );
                              return;
                            }
                            setPredSaving(true);
                            try {
                              await saveUserPrediction(user.uid, {
                                displayName: profile?.displayName || user.displayName || 'Учасник',
                                photoURL: profile?.photoURL || user.photoURL || '',
                                countryIds: cids,
                                note: predNote,
                              });
                              notify(
                                'success',
                                'Прогноз збережено',
                                'Ваш прогноз додано до турнірної таблиці!'
                              );
                            } catch (err) {
                              notify(
                                'error',
                                'Помилка збереження',
                                err instanceof Error
                                  ? err.message
                                  : 'Не вдалося зберегти прогноз.'
                              );
                            } finally {
                              setPredSaving(false);
                            }
                          }}
                          className="min-btn-primary flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {predSaving
                              ? 'Збереження...'
                              : myPrediction
                                ? 'Оновити мій прогноз'
                                : 'Надіслати у турнір'}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="min-btn-primary w-full px-4 py-2.5 text-xs cursor-pointer"
                      >
                        Увійти через Google, щоб зберегти прогноз
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  {confirmClearRanking === subTab ? (
                    <div className="w-full flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs">
                      <span className="font-bold text-[var(--danger)]">
                        Точно видалити всі оцінки?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (subTab === 'predict') {
                              setTop3(['', '', '']);
                              writeStoredList(PREDICT_STORAGE_KEY, ['', '', '']);
                              if (user && myPrediction && (!predictionsLocked || isAdmin)) {
                                try {
                                  await deleteUserPrediction(user.uid);
                                  notify('info', 'Видалено', 'Ваш прогноз прибрано з турніру.');
                                } catch (err) {
                                  notify(
                                    'error',
                                    'Помилка',
                                    err instanceof Error ? err.message : 'Не вдалося видалити.'
                                  );
                                }
                              }
                            } else {
                              const empty = Array(10).fill('');
                              setTopBySeason((prev) => {
                                const next = { ...prev, [activeRankingSeasonKey]: empty };
                                writeStoredTopBySeason(next);
                                return next;
                              });
                            }
                            setConfirmClearRanking(null);
                          }}
                          className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Так, очистити
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearRanking(null)}
                          className="font-medium text-[var(--ink-secondary)] hover:underline cursor-pointer"
                        >
                          Скасувати
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmClearRanking(subTab)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Очистити мій топ</span>
                      </button>
                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => downloadRankingCard(subTab === 'predict' ? 'top3' : 'top5')}
                        className="min-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs cursor-pointer flex-1"
                      >
                        <Download className="w-4 h-4" />
                        <span>{exporting ? 'Генерація...' : 'Зберегти картку PNG'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Live screenshot-ready preview card */}
              <div className="lg:col-span-6">
                {(() => {
                  const previewKicker =
                    subTab === 'predict'
                      ? [config.contestName, config.contestYear].filter(Boolean).join(' · ')
                      : [activeRankingSeason?.title || config.contestName, activeRankingSeason?.subtitle]
                          .filter(Boolean)
                          .join(' · ');
                  const cardDark = rankingCardPalette.isDark;
                  const subTextClass = cardDark ? 'text-white/75' : 'text-slate-700';
                  const emptyTextClass = cardDark ? 'text-white/45' : 'text-slate-500';
                  const rowDefaultStyle = cardDark
                    ? { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.16)' }
                    : { backgroundColor: 'rgba(255,255,255,0.72)', borderColor: 'rgba(15,23,42,0.12)' };

                  return (
                    <div
                      className="relative overflow-hidden rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl border"
                      style={{
                        color: rankingCardPalette.ink,
                        borderColor: cardDark ? 'rgba(255,255,255,0.20)' : 'rgba(15,23,42,0.14)',
                        background: `radial-gradient(circle at 14% 14%, ${rankingCardPalette.accent}55, transparent 58%), radial-gradient(circle at 88% 82%, ${rankingCardPalette.highlightB}44, transparent 58%), linear-gradient(145deg, ${rankingCardPalette.bg} 0%, ${rankingCardPalette.surface} 55%, ${rankingCardPalette.bg} 100%)`,
                      }}
                    >
                      {subTab === 'top5' && rankingCardPalette.backdropUrl && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-cover bg-center"
                          style={{
                            backgroundImage: `url("${rankingCardPalette.backdropUrl}")`,
                            opacity: cardDark ? 0.16 : 0.14,
                            filter: 'blur(18px) saturate(130%)',
                          }}
                        />
                      )}

                      <div className="relative z-10 space-y-1">
                        <div
                          className="text-[11px] font-extrabold tracking-[0.18em] uppercase"
                          style={{ color: rankingCardPalette.accent }}
                        >
                          {previewKicker}
                        </div>
                        <div className="font-display text-2xl font-black tracking-tight">
                          {subTab === 'predict' ? 'МІЙ ПРОГНОЗ ТОП-3' : `МІЙ ТОП-${rankingSize}`}
                        </div>
                      </div>

                      <div className="relative z-10 space-y-2.5">
                        {(subTab === 'predict' ? top3 : activeTopList).map((val, idx) => {
                          const pool = subTab === 'predict' ? currentSeasonPool : top5Pool;
                          const entry = pool.find((e) => e.key === val);
                          return (
                            <div
                              key={idx}
                              className="rounded-2xl px-4 py-3 flex items-center gap-3.5 border transition-colors"
                              style={
                                idx === 0
                                  ? {
                                      backgroundColor: `${rankingCardPalette.accent}24`,
                                      borderColor: `${rankingCardPalette.accent}88`,
                                    }
                                  : rowDefaultStyle
                              }
                            >
                              <div
                                className="font-display text-lg font-black w-7 text-center shrink-0"
                                style={{ color: rankingCardPalette.accent }}
                              >
                                {idx + 1}
                              </div>
                              {entry ? (
                                <div className="flex items-center gap-3 min-w-0">
                                  <CountryFlag code={entry.code} size="sm" />
                                  <div className="min-w-0">
                                    <div className="text-sm font-extrabold truncate">{entry.nameUk}</div>
                                    <div className={`text-xs truncate ${subTextClass}`}>
                                      {entry.artist} — «{entry.songTitle}»
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <span className={`text-xs font-semibold ${emptyTextClass}`}>
                                  Ще не обрано
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Live Predictions Tournament Table */}
            {subTab === 'predict' && (
              <div className="min-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                  <h3 className="font-display text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[var(--gold)]" />
                    <span>Таблиця лідерів турніру ({predictionLeaderboard.length})</span>
                  </h3>
                  <span className="text-xs text-[var(--ink-muted)]">
                    {config.resultsPublic
                      ? 'Оновлюється наживо за поточним рейтингом'
                      : 'Бали відкриються після публікації результатів'}
                  </span>
                </div>

                {predictionLeaderboard.length === 0 ? (
                  <p className="text-sm text-[var(--ink-muted)] py-4 text-center">
                    Поки що немає збережених прогнозів. Стань першим учасником турніру!
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
                    {predictionLeaderboard.map((row, idx) => (
                      <div
                        key={row.uid}
                        className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--glass-bg)]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 font-tabular font-black text-sm text-[var(--accent)] text-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--ink)] truncate">
                              {row.displayName}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[var(--ink-muted)]">
                              {row.countryIds.slice(0, 3).map((cid, cIdx) => {
                                const c = countries.find((x) => x.id === cid);
                                return (
                                  <span key={`${row.uid}_${cid}_${cIdx}`} className="inline-flex items-center gap-1">
                                    {c && <CountryFlag code={c.code} size="sm" />}
                                    <span className="font-semibold text-[var(--ink-secondary)]">
                                      {c ? c.code : cid.toUpperCase()}
                                    </span>
                                  </span>
                                );
                              })}
                              {row.note && <span className="italic truncate max-w-[200px]">«{row.note}»</span>}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-tabular shrink-0">
                          <div className="text-base font-black text-[var(--ink)]">
                            {config.resultsPublic ? `${row.score} б.` : '—'}
                          </div>
                          {config.resultsPublic && (
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              Точних: {row.exactHits} · Топ-3: {row.top3Hits}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 6. SCHEDULE & TIMELINE */}
      {subTab === 'timeline' && (
        <ScrollReveal>
          <div className="space-y-5">
            <div className="min-card p-6 space-y-5">
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)] flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[var(--accent)]" />
                <span>Розклад і таймлайн етапів</span>
              </h2>

              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--border-strong)]">
                {displayedTimeline.map((evt) => {
                  const dotColor =
                    evt.status === 'completed'
                      ? 'bg-[var(--ok)]'
                      : evt.status === 'active'
                        ? 'bg-[var(--accent)] sv-live-pulse'
                        : 'bg-[var(--ink-muted)]';
                  const statusTone =
                    evt.status === 'completed'
                      ? 'text-[var(--ok)]'
                      : evt.status === 'active'
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--ink-muted)]';

                  return (
                    <div key={evt.id} className="relative rounded-2xl border border-[var(--border)] bg-[var(--glass-bg-strong)] p-4 space-y-1.5">
                      <span className={`absolute -left-[22px] top-5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg)] ${dotColor}`} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                            {evt.stage}
                          </span>
                          <span className={`text-[11px] font-bold ${statusTone}`}>
                            · {STATUS_LABELS[evt.status]}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-tabular text-xs font-bold text-[var(--ink)]">
                            {evt.dateLabel}
                          </span>
                          {isAdmin && scheduleEvents.some((s) => s.id === evt.id) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEvtId(evt.id);
                                  setEvtForm({
                                    title: evt.title,
                                    stage: evt.stage,
                                    dateLabel: evt.dateLabel,
                                    startDate: evt.startDate,
                                    endDate: evt.endDate,
                                    status: evt.status,
                                    description: evt.description,
                                    order: evt.order,
                                  });
                                }}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                                aria-label="Редагувати"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await deleteScheduleEvent(evt.id);
                                    notify('success', 'Видалено', 'Етап розкладу видалено.');
                                  } catch (err) {
                                    notify(
                                      'error',
                                      'Помилка',
                                      err instanceof Error ? err.message : 'Не вдалося видалити етап.'
                                    );
                                  }
                                }}
                                className="p-1 text-[var(--danger)] cursor-pointer"
                                aria-label="Видалити"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)]">
                        {evt.title}
                      </div>
                      {evt.description && (
                        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                          {evt.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {isAdmin && (
              <form onSubmit={handleSaveEvent} className="min-card p-6 space-y-4">
                <h3 className="font-display text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[var(--accent)]" />
                  <span>{editingEvtId ? 'Редагувати етап' : 'Додати етап у розклад (Адмін)'}</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={evtForm.title}
                    onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                    placeholder="Назва етапу"
                    className="min-input px-3 py-2 text-xs sm:col-span-2"
                    required
                  />
                  <input
                    type="text"
                    value={evtForm.stage}
                    onChange={(e) => setEvtForm({ ...evtForm, stage: e.target.value })}
                    placeholder="Мітка (напр. Фінал)"
                    className="min-input px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={evtForm.dateLabel}
                    onChange={(e) => setEvtForm({ ...evtForm, dateLabel: e.target.value })}
                    placeholder="Дата (напр. 15 січня)"
                    className="min-input px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={evtForm.status}
                    onChange={(e) => setEvtForm({ ...evtForm, status: e.target.value as ScheduleStatus })}
                    className="min-input px-3 py-2 text-xs"
                  >
                    <option value="upcoming">Незабаром</option>
                    <option value="active">Триває зараз</option>
                    <option value="completed">Завершено</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={evtForm.order}
                    onChange={(e) => setEvtForm({ ...evtForm, order: Number(e.target.value) })}
                    placeholder="Порядок"
                    className="min-input px-3 py-2 text-xs font-tabular"
                  />
                  <input
                    type="text"
                    value={evtForm.description}
                    onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })}
                    placeholder="Короткий опис..."
                    className="min-input px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={evtSaving}
                    className="min-btn-primary px-4 py-2 text-xs cursor-pointer"
                  >
                    {evtSaving ? 'Збереження...' : editingEvtId ? 'Оновити етап' : 'Додати етап'}
                  </button>
                  {editingEvtId && (
                    <button
                      type="button"
                      onClick={() => setEditingEvtId(null)}
                      className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                    >
                      Скасувати
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </ScrollReveal>
      )}
    </div>
  );
}
