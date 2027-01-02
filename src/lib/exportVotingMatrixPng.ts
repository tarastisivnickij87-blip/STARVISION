import * as FlagStrings from 'country-flag-icons/string/3x2';
import { normalizeIsoAlpha2 } from './countryIsoMap';
import {
  FirestoreCountry,
  FirestoreJuryVote,
  FirestoreLeaderboardRow,
  FirestoreTeleVote,
  PersistentContestConfig,
} from './firestoreTypes';

export type MatrixMode = 'all' | 'jury' | 'tele';

export interface MatrixColumn {
  key: string;
  group: 'jury' | 'tele';
  code: string;
  shortLabel: string;
  fullLabel: string;
  subLabel: string;
  homeCountryId?: string;
  scoresByCountryId: Map<string, number>;
}

interface FlagColors {
  type: 'h2' | 'h3' | 'v3' | 'cross' | 'badge';
  colors: string[];
  crossOffsetX?: number;
}

const CANVAS_FLAG_PATTERNS: Record<string, FlagColors> = {
  UA: { type: 'h2', colors: ['#005BBB', '#FFD500'] },
  PL: { type: 'h2', colors: ['#FFFFFF', '#DC143C'] },
  ID: { type: 'h2', colors: ['#CE1126', '#FFFFFF'] },
  MC: { type: 'h2', colors: ['#CE1126', '#FFFFFF'] },
  SM: { type: 'h2', colors: ['#FFFFFF', '#5EB6E4'] },
  CZ: { type: 'h2', colors: ['#FFFFFF', '#D7141A'] },
  AT: { type: 'h3', colors: ['#ED2939', '#FFFFFF', '#ED2939'] },
  DE: { type: 'h3', colors: ['#111111', '#DD0000', '#FFCE00'] },
  NL: { type: 'h3', colors: ['#AE1C28', '#FFFFFF', '#21468B'] },
  LU: { type: 'h3', colors: ['#EF3340', '#FFFFFF', '#00A2E1'] },
  HU: { type: 'h3', colors: ['#CD2A3E', '#FFFFFF', '#436F4D'] },
  BG: { type: 'h3', colors: ['#FFFFFF', '#00966E', '#D62612'] },
  EE: { type: 'h3', colors: ['#0072CE', '#111111', '#FFFFFF'] },
  LT: { type: 'h3', colors: ['#FDB913', '#006A44', '#C1272D'] },
  LV: { type: 'h3', colors: ['#9E3039', '#FFFFFF', '#9E3039'] },
  ES: { type: 'h3', colors: ['#AA151B', '#F1BF00', '#AA151B'] },
  HR: { type: 'h3', colors: ['#FF0000', '#FFFFFF', '#171796'] },
  AZ: { type: 'h3', colors: ['#00B5E2', '#EF3340', '#509E2F'] },
  AM: { type: 'h3', colors: ['#D90012', '#0033A0', '#F2A800'] },
  RS: { type: 'h3', colors: ['#C6363C', '#0C4076', '#FFFFFF'] },
  SK: { type: 'h3', colors: ['#FFFFFF', '#0B4EA2', '#EE1C25'] },
  SI: { type: 'h3', colors: ['#FFFFFF', '#005DA4', '#ED1C24'] },
  UZ: { type: 'h3', colors: ['#1EB53A', '#FFFFFF', '#0099B5'] },
  AR: { type: 'h3', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'] },
  IT: { type: 'v3', colors: ['#008C45', '#F4F5F0', '#CD212A'] },
  FR: { type: 'v3', colors: ['#002395', '#FFFFFF', '#ED2939'] },
  BE: { type: 'v3', colors: ['#111111', '#FAE042', '#ED2939'] },
  IE: { type: 'v3', colors: ['#169B62', '#FFFFFF', '#FF883E'] },
  RO: { type: 'v3', colors: ['#002B7F', '#FCD116', '#CE1126'] },
  MD: { type: 'v3', colors: ['#0046AE', '#FFD200', '#CC092F'] },
  AD: { type: 'v3', colors: ['#10069F', '#FEDD00', '#D50032'] },
  MX: { type: 'v3', colors: ['#006847', '#FFFFFF', '#CE1126'] },
  CA: { type: 'v3', colors: ['#FF0000', '#FFFFFF', '#FF0000'] },
  MT: { type: 'v3', colors: ['#FFFFFF', '#FFFFFF', '#CF142B'] },
  SE: { type: 'cross', colors: ['#006AA7', '#FECC00'], crossOffsetX: 0.34 },
  FI: { type: 'cross', colors: ['#FFFFFF', '#003580'], crossOffsetX: 0.34 },
  DK: { type: 'cross', colors: ['#C60C30', '#FFFFFF'], crossOffsetX: 0.33 },
  NO: { type: 'cross', colors: ['#BA0C2F', '#FFFFFF', '#00205B'], crossOffsetX: 0.34 },
  IS: { type: 'cross', colors: ['#02529C', '#FFFFFF', '#DC1E35'], crossOffsetX: 0.34 },
  GE: { type: 'cross', colors: ['#FFFFFF', '#FF0000'], crossOffsetX: 0.5 },
  ENG: { type: 'cross', colors: ['#FFFFFF', '#CE1124'], crossOffsetX: 0.5 },
  GB: { type: 'cross', colors: ['#012169', '#FFFFFF', '#C8102E'], crossOffsetX: 0.5 },
  CH: { type: 'badge', colors: ['#D52B1E', '#FFFFFF'] },
  TR: { type: 'badge', colors: ['#E30A17', '#FFFFFF'] },
  GR: { type: 'h3', colors: ['#0D5EAF', '#FFFFFF', '#0D5EAF'] },
  PT: { type: 'v3', colors: ['#006600', '#FF0000', '#FF0000'] },
  JP: { type: 'badge', colors: ['#FFFFFF', '#BC002D'] },
  AL: { type: 'badge', colors: ['#E41E20', '#111111'] },
  MK: { type: 'badge', colors: ['#D20000', '#FFE600'] },
  AU: { type: 'badge', colors: ['#00008B', '#FFFFFF'] },
  US: { type: 'h3', colors: ['#3C3B6E', '#FFFFFF', '#B22234'] },
  IL: { type: 'h3', colors: ['#0038B8', '#FFFFFF', '#0038B8'] },
  BR: { type: 'badge', colors: ['#009B3A', '#FEDF00'] },
  XK: { type: 'badge', colors: ['#244AA5', '#D0A650'] },
};

const SUBNATIONAL_FLAG_SVGS: Record<string, string> = {
  ENG: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" width="48" height="32"><rect width="36" height="24" fill="#FFFFFF"/><rect x="15.2" y="0" width="5.6" height="24" fill="#CE1124"/><rect x="0" y="9.2" width="36" height="5.6" fill="#CE1124"/></svg>',
  SCT: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" width="48" height="32"><rect width="36" height="24" fill="#0065BD"/><path d="M0 0L36 24M36 0L0 24" stroke="#FFFFFF" stroke-width="4.8"/></svg>',
  WLS: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" width="48" height="32"><rect width="36" height="12" fill="#FFFFFF"/><rect y="12" width="36" height="12" fill="#00AB39"/><circle cx="18" cy="12" r="4.5" fill="#D30731"/></svg>',
  NIR: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 24" width="48" height="32"><rect width="36" height="24" fill="#FFFFFF"/><rect x="15.6" y="0" width="4.8" height="24" fill="#CF142B"/><rect x="0" y="9.6" width="36" height="4.8" fill="#CF142B"/><circle cx="18" cy="12" r="3" fill="#FFFFFF" stroke="#CF142B" stroke-width="0.8"/></svg>',
};

const FLAG_SVG_MAP = FlagStrings as unknown as Record<string, string | undefined>;
const flagImageCache = new Map<string, HTMLImageElement | null>();

function getFlagSvgString(iso: string): string | null {
  if (!iso || iso === 'TV') return null;
  if (SUBNATIONAL_FLAG_SVGS[iso]) return SUBNATIONAL_FLAG_SVGS[iso];
  const raw = FLAG_SVG_MAP[iso];
  if (!raw || typeof raw !== 'string') return null;
  // Inspect only the root <svg ...> opening tag (inner <rect> elements may have width/height)
  return raw.replace(/^<svg\b([^>]*)>/, (full, attrs: string) => {
    const hasW = /\swidth=/.test(attrs);
    const hasH = /\sheight=/.test(attrs);
    if (hasW && hasH) return full;
    const extra = `${hasW ? '' : ' width="66"'}${hasH ? '' : ' height="44"'}`;
    return `<svg${attrs}${extra}>`;
  });
}

function loadSingleFlagImage(iso: string): Promise<void> {
  if (!iso || iso === 'TV' || flagImageCache.has(iso)) return Promise.resolve();
  const svg = getFlagSvgString(iso);
  if (!svg) {
    flagImageCache.set(iso, null);
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'sync';
    const done = (ok: boolean) => {
      flagImageCache.set(iso, ok ? img : null);
      resolve();
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function preloadFlagImages(rawCodes: string[]): Promise<void> {
  if (typeof Image === 'undefined') return;
  const uniqueIso = new Set<string>();
  for (const raw of rawCodes) {
    const iso = normalizeIsoAlpha2(raw || '');
    if (iso && iso !== 'TV' && !flagImageCache.has(iso)) {
      uniqueIso.add(iso);
    }
  }
  if (uniqueIso.size === 0) return;
  await Promise.all(Array.from(uniqueIso).map((iso) => loadSingleFlagImage(iso)));
}

export function drawMiniFlagOnCanvas(
  ctx: CanvasRenderingContext2D,
  rawCode: string,
  x: number,
  y: number,
  w: number,
  h: number,
  borderColor: string
) {
  const iso = normalizeIsoAlpha2(rawCode || '');
  const cachedImg = flagImageCache.get(iso);
  const pattern = CANVAS_FLAG_PATTERNS[iso];

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.clip();

  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    ctx.drawImage(cachedImg, x, y, w, h);
  } else if (!pattern) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#E2BD5D';
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(iso.slice(0, 3) || '??', x + w / 2, y + h / 2 + 0.5);
  } else if (pattern.type === 'h2') {
    ctx.fillStyle = pattern.colors[0];
    ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = pattern.colors[1];
    ctx.fillRect(x, y + h / 2, w, h / 2);
  } else if (pattern.type === 'h3') {
    const sh = h / 3;
    ctx.fillStyle = pattern.colors[0];
    ctx.fillRect(x, y, w, sh + 0.5);
    ctx.fillStyle = pattern.colors[1];
    ctx.fillRect(x, y + sh, w, sh + 0.5);
    ctx.fillStyle = pattern.colors[2];
    ctx.fillRect(x, y + sh * 2, w, sh + 0.5);
  } else if (pattern.type === 'v3') {
    const sw = w / 3;
    ctx.fillStyle = pattern.colors[0];
    ctx.fillRect(x, y, sw + 0.5, h);
    ctx.fillStyle = pattern.colors[1];
    ctx.fillRect(x + sw, y, sw + 0.5, h);
    ctx.fillStyle = pattern.colors[2];
    ctx.fillRect(x + sw * 2, y, sw + 0.5, h);
  } else if (pattern.type === 'cross') {
    const cx = x + w * (pattern.crossOffsetX ?? 0.35);
    const cy = y + h / 2;
    ctx.fillStyle = pattern.colors[0];
    ctx.fillRect(x, y, w, h);
    const outerThick = Math.max(3, h * 0.28);
    ctx.fillStyle = pattern.colors[1];
    ctx.fillRect(cx - outerThick / 2, y, outerThick, h);
    ctx.fillRect(x, cy - outerThick / 2, w, outerThick);
    if (pattern.colors[2]) {
      const innerThick = Math.max(1.5, h * 0.14);
      ctx.fillStyle = pattern.colors[2];
      ctx.fillRect(cx - innerThick / 2, y, innerThick, h);
      ctx.fillRect(x, cy - innerThick / 2, w, innerThick);
    }
  } else {
    ctx.fillStyle = pattern.colors[0];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = pattern.colors[1];
    if (iso === 'CH') {
      ctx.fillRect(x + w * 0.42, y + h * 0.2, w * 0.16, h * 0.6);
      ctx.fillRect(x + w * 0.25, y + h * 0.39, w * 0.5, h * 0.22);
    } else {
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.stroke();
}

function resolveCssColor(varName: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const pCtx = probe.getContext('2d');
  if (!pCtx) return fallback;
  pCtx.fillStyle = fallback;
  pCtx.fillStyle = raw;
  return pCtx.fillStyle || fallback;
}

function hexOrRgbWithAlpha(color: string, alpha: number): string {
  if (typeof document === 'undefined') return color;
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext('2d');
  if (!ctx) return color;
  ctx.clearRect(0, 0, 1, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${(data[3] / 255).toFixed(3)})`;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

export function buildMatrixColumns(
  mode: MatrixMode,
  countries: FirestoreCountry[],
  juryVotes: FirestoreJuryVote[],
  teleVotes: FirestoreTeleVote[]
): MatrixColumn[] {
  const countryById = new Map(countries.map((c) => [c.id, c]));

  const juryCols: MatrixColumn[] = [...juryVotes]
    .sort((a, b) => {
      const ca = countryById.get(a.fromCountryId);
      const cb = countryById.get(b.fromCountryId);
      const orderA = ca ? ca.runningOrder : 999;
      const orderB = cb ? cb.runningOrder : 999;
      if (orderA !== orderB) return orderA - orderB;
      return (a.voterName || a.fromCountryId).localeCompare(b.voterName || b.fromCountryId, 'uk');
    })
    .map((vote) => {
      const fromCountry = countryById.get(vote.fromCountryId);
      const code = normalizeIsoAlpha2(fromCountry?.code || vote.fromCountryId);
      const map = new Map<string, number>();
      for (const a of vote.allocations) {
        map.set(a.countryId, (map.get(a.countryId) || 0) + a.points);
      }
      return {
        key: `jury_${vote.fromCountryId}`,
        group: 'jury',
        code,
        shortLabel: code.slice(0, 3) || 'JR',
        fullLabel: fromCountry?.nameUk || vote.fromCountryId.toUpperCase(),
        subLabel: vote.voterName || 'Журі',
        homeCountryId: vote.fromCountryId,
        scoresByCountryId: map,
      };
    });

  const teleCols: MatrixColumn[] = teleVotes.map((vote, idx) => {
    const homeCountry = vote.homeCountryId ? countryById.get(vote.homeCountryId) : undefined;
    const code = normalizeIsoAlpha2(homeCountry?.code || vote.homeCountryId || '');
    const map = new Map<string, number>();
    for (const a of vote.allocations) {
      map.set(a.countryId, (map.get(a.countryId) || 0) + a.points);
    }
    const label = (vote.voterLabel || '').trim() || `Глядач ${idx + 1}`;
    return {
      key: `tele_${vote.id || idx}`,
      group: 'tele',
      code: code || 'TV',
      shortLabel: homeCountry ? code.slice(0, 3) : `Г${idx + 1}`,
      fullLabel: label,
      subLabel: homeCountry ? `Глядач · ${homeCountry.nameUk}` : 'Телеголосування',
      homeCountryId: vote.homeCountryId || undefined,
      scoresByCountryId: map,
    };
  });

  if (mode === 'jury') return juryCols;
  if (mode === 'tele') return teleCols;
  return [...juryCols, ...teleCols];
}

export async function exportVotingMatrixToPng(params: {
  mode: MatrixMode;
  rows: FirestoreLeaderboardRow[];
  columns: MatrixColumn[];
  config: PersistentContestConfig;
  maxJuryScore: number;
  juryBallotsCount: number;
  teleBallotsCount: number;
}): Promise<string> {
  const { mode, rows, columns, config, maxJuryScore, juryBallotsCount, teleBallotsCount } = params;

  await preloadFlagImages([
    ...rows.map((r) => r.country.code),
    ...columns.map((c) => c.code),
  ]);

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const bgColor = resolveCssColor('--bg', isDark ? '#0B1120' : '#F3F5F9');
  const surfaceColor = resolveCssColor('--surface', isDark ? '#111827' : '#FFFFFF');
  const inkColor = resolveCssColor('--ink', isDark ? '#F8FAFC' : '#0F172A');
  const inkSecondary = resolveCssColor('--ink-secondary', isDark ? '#CBD5E1' : '#334155');
  const inkMuted = resolveCssColor('--ink-muted', isDark ? '#94A3B8' : '#5B677B');
  const accentColor = resolveCssColor('--accent', '#B91C1C');
  const goldColor = resolveCssColor('--gold', '#D97706');
  const borderColor = isDark ? 'rgba(248, 250, 252, 0.12)' : 'rgba(15, 23, 42, 0.11)';
  const rowAltBg = isDark ? 'rgba(255, 255, 255, 0.028)' : 'rgba(15, 23, 42, 0.025)';
  const headerSubBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.045)';

  const pad = 28;
  const headerH = 88;
  const hasGroupBar = mode === 'all' && columns.some((c) => c.group === 'jury') && columns.some((c) => c.group === 'tele');
  const groupBarH = hasGroupBar ? 26 : 0;
  const colHeaderH = 68;
  const rowH = 34;
  const footerH = 42;

  const rankW = 42;
  const countryW = 216;
  const voteColW = columns.length > 22 ? 42 : 48;
  const juryTotalW = 58;
  const teleTotalW = 58;
  const grandTotalW = 68;

  const tableW =
    rankW + countryW + columns.length * voteColW + juryTotalW + teleTotalW + grandTotalW;
  const minTableW = 860;
  const contentW = Math.max(tableW, minTableW);
  const extraCountryW = contentW - tableW;
  const actualCountryW = countryW + extraCountryW;

  const canvasW = pad * 2 + contentW;
  const tableH = groupBarH + colHeaderH + rows.length * rowH;
  const canvasH = pad * 2 + headerH + tableH + footerH;

  const dpr = Math.min(2.5, Math.max(2, window.devicePixelRatio || 2));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не вдалося створити полотно для експорту PNG.');
  }

  ctx.scale(dpr, dpr);

  // Outer backdrop
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle top accent glow
  const glow = ctx.createLinearGradient(0, 0, canvasW, 0);
  glow.addColorStop(0, hexOrRgbWithAlpha(accentColor, 0.14));
  glow.addColorStop(0.6, hexOrRgbWithAlpha(goldColor, 0.08));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvasW, headerH + pad);

  const modeLabel =
    mode === 'jury'
      ? 'Голосування журі'
      : mode === 'tele'
        ? 'Телеголосування глядачів'
        : 'Повна матриця балів (журі + глядачі)';

  // Title & contest info
  const titleY = pad + 26;
  ctx.fillStyle = inkColor;
  ctx.font = '800 22px "Unbounded", "Montserrat", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${config.mainTitle || 'STAR VISION'} · Матриця балів`, pad, titleY);

  ctx.fillStyle = accentColor;
  ctx.font = '700 13px "Montserrat", system-ui, sans-serif';
  ctx.fillText(modeLabel, pad, titleY + 23);

  ctx.fillStyle = inkMuted;
  ctx.font = '600 12px "Montserrat", system-ui, sans-serif';
  const subParts = [
    config.contestName,
    config.hostCity && config.hostCountry ? `${config.hostCity}, ${config.hostCountry}` : '',
    config.contestYear,
  ].filter(Boolean);
  ctx.fillText(subParts.join(' · '), pad, titleY + 43);

  // Right stats summary
  ctx.textAlign = 'right';
  ctx.fillStyle = inkMuted;
  ctx.font = '600 11px "Montserrat", system-ui, sans-serif';
  ctx.fillText(
    `Учасників: ${rows.length} · Бюлетенів журі: ${juryBallotsCount} · Телеголосів: ${teleBallotsCount}`,
    canvasW - pad,
    titleY + 22
  );
  const nowStr = new Date().toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.fillText(`Згенеровано: ${nowStr}`, canvasW - pad, titleY + 42);

  // Card frame around table
  const tableX = pad;
  const tableY = pad + headerH;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, contentW, tableH, 16);
  ctx.fillStyle = surfaceColor;
  ctx.fill();
  ctx.clip();

  // Optional group banner (Jury vs Televote)
  if (hasGroupBar) {
    ctx.fillStyle = headerSubBg;
    ctx.fillRect(tableX, tableY, contentW, groupBarH);

    const juryColsCount = columns.filter((c) => c.group === 'jury').length;
    const teleColsCount = columns.filter((c) => c.group === 'tele').length;
    const votesStartX = tableX + rankW + actualCountryW;
    const jurySpanW = juryColsCount * voteColW;
    const teleSpanW = teleColsCount * voteColW;

    ctx.fillStyle = hexOrRgbWithAlpha(accentColor, 0.14);
    ctx.fillRect(votesStartX, tableY, jurySpanW, groupBarH);

    ctx.fillStyle = hexOrRgbWithAlpha(goldColor, 0.16);
    ctx.fillRect(votesStartX + jurySpanW, tableY, teleSpanW, groupBarH);

    ctx.font = '700 10px "Montserrat", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = accentColor;
    ctx.fillText(`ЖУРІ (${juryColsCount})`, votesStartX + jurySpanW / 2, tableY + groupBarH / 2);

    ctx.fillStyle = isDark ? goldColor : '#92400E';
    ctx.fillText(
      `ГЛЯДАЧІ (${teleColsCount})`,
      votesStartX + jurySpanW + teleSpanW / 2,
      tableY + groupBarH / 2
    );

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tableX, tableY + groupBarH);
    ctx.lineTo(tableX + contentW, tableY + groupBarH);
    ctx.stroke();
  }

  // Column headers
  const headerY = tableY + groupBarH;
  ctx.fillStyle = headerSubBg;
  ctx.fillRect(tableX, headerY, contentW, colHeaderH);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkMuted;
  ctx.font = '700 11px "Montserrat", system-ui, sans-serif';

  ctx.textAlign = 'center';
  ctx.fillText('№', tableX + rankW / 2, headerY + colHeaderH / 2);

  ctx.textAlign = 'left';
  ctx.fillText('Країна · Учасник', tableX + rankW + 12, headerY + colHeaderH / 2);

  let curX = tableX + rankW + actualCountryW;
  for (const col of columns) {
    // Draw small flag or voter icon badge
    const flagW = 22;
    const flagH = 14;
    if (col.code && col.code !== 'TV') {
      drawMiniFlagOnCanvas(
        ctx,
        col.code,
        curX + (voteColW - flagW) / 2,
        headerY + 10,
        flagW,
        flagH,
        borderColor
      );
    } else {
      ctx.fillStyle = hexOrRgbWithAlpha(goldColor, 0.22);
      ctx.beginPath();
      ctx.roundRect(curX + (voteColW - flagW) / 2, headerY + 10, flagW, flagH, 3);
      ctx.fill();
      ctx.fillStyle = isDark ? goldColor : '#92400E';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TV', curX + voteColW / 2, headerY + 17.5);
    }

    // Voter ISO / label
    ctx.fillStyle = inkColor;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(truncateText(ctx, col.shortLabel, voteColW - 6), curX + voteColW / 2, headerY + 35);

    // Sub caption (jury voter or tele code)
    ctx.fillStyle = inkMuted;
    ctx.font = '600 8.5px "Montserrat", system-ui, sans-serif';
    const captionSource = col.group === 'jury' ? col.subLabel : col.fullLabel;
    ctx.fillText(
      truncateText(ctx, captionSource, voteColW - 6),
      curX + voteColW / 2,
      headerY + 51
    );

    // Vertical column divider
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(curX, headerY);
    ctx.lineTo(curX, tableY + tableH);
    ctx.stroke();

    curX += voteColW;
  }

  // Summary total headers
  const totalsStartX = curX;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(totalsStartX, tableY);
  ctx.lineTo(totalsStartX, tableY + tableH);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = inkMuted;
  ctx.font = '700 10.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText('Журі', totalsStartX + juryTotalW / 2, headerY + colHeaderH / 2);
  ctx.fillText('Гляд.', totalsStartX + juryTotalW + teleTotalW / 2, headerY + colHeaderH / 2);

  ctx.fillStyle = accentColor;
  ctx.font = '800 11px "Montserrat", system-ui, sans-serif';
  ctx.fillText(
    'Разом',
    totalsStartX + juryTotalW + teleTotalW + grandTotalW / 2,
    headerY + colHeaderH / 2
  );

  // Header bottom border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tableX, headerY + colHeaderH);
  ctx.lineTo(tableX + contentW, headerY + colHeaderH);
  ctx.stroke();

  // Rows
  const bodyY = headerY + colHeaderH;
  rows.forEach((row, rIdx) => {
    const ry = bodyY + rIdx * rowH;

    if (rIdx % 2 === 1) {
      ctx.fillStyle = rowAltBg;
      ctx.fillRect(tableX, ry, contentW, rowH);
    }

    // Top 3 subtle highlight
    if (row.rank === 1) {
      ctx.fillStyle = hexOrRgbWithAlpha(goldColor, isDark ? 0.1 : 0.11);
      ctx.fillRect(tableX, ry, rankW + actualCountryW, rowH);
    }

    // Rank
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = row.rank === 1 ? accentColor : inkMuted;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(String(row.rank).padStart(2, '0'), tableX + rankW / 2, ry + rowH / 2);

    // Flag + country name
    drawMiniFlagOnCanvas(
      ctx,
      row.country.code,
      tableX + rankW + 10,
      ry + (rowH - 14) / 2,
      21,
      14,
      borderColor
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = inkColor;
    ctx.font = '700 11.5px "Montserrat", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, row.country.nameUk, actualCountryW - 44),
      tableX + rankW + 38,
      ry + rowH / 2
    );

    // Individual point cells
    let cellX = tableX + rankW + actualCountryW;
    for (const col of columns) {
      const isSelf = col.homeCountryId === row.country.id;
      const pts = col.scoresByCountryId.get(row.country.id) || 0;

      if (pts > 0) {
        const isMax = pts >= maxJuryScore;
        const isHigh = !isMax && pts >= Math.max(8, Math.round(maxJuryScore * 0.65));

        if (isMax) {
          ctx.fillStyle = hexOrRgbWithAlpha(goldColor, isDark ? 0.28 : 0.26);
          ctx.beginPath();
          ctx.roundRect(cellX + 4, ry + 4, voteColW - 8, rowH - 8, 6);
          ctx.fill();
          ctx.fillStyle = isDark ? '#FDE68A' : '#78350F';
          ctx.font = '800 12px "JetBrains Mono", monospace';
        } else if (isHigh) {
          ctx.fillStyle = hexOrRgbWithAlpha(accentColor, isDark ? 0.22 : 0.12);
          ctx.beginPath();
          ctx.roundRect(cellX + 5, ry + 5, voteColW - 10, rowH - 10, 6);
          ctx.fill();
          ctx.fillStyle = isDark ? '#FCA5A5' : accentColor;
          ctx.font = '700 11.5px "JetBrains Mono", monospace';
        } else {
          ctx.fillStyle = inkSecondary;
          ctx.font = '600 11px "JetBrains Mono", monospace';
        }

        ctx.textAlign = 'center';
        ctx.fillText(String(pts), cellX + voteColW / 2, ry + rowH / 2 + 0.5);
      } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = hexOrRgbWithAlpha(inkMuted, isSelf ? 0.45 : 0.28);
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillText(isSelf ? '×' : '·', cellX + voteColW / 2, ry + rowH / 2);
      }

      cellX += voteColW;
    }

    // Row totals
    ctx.textAlign = 'center';
    ctx.fillStyle = inkSecondary;
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillText(String(row.juryPoints), totalsStartX + juryTotalW / 2, ry + rowH / 2);
    ctx.fillText(
      String(row.telePoints),
      totalsStartX + juryTotalW + teleTotalW / 2,
      ry + rowH / 2
    );

    ctx.fillStyle = row.rank === 1 ? accentColor : inkColor;
    ctx.font = '800 12.5px "JetBrains Mono", monospace';
    ctx.fillText(
      String(row.totalPoints),
      totalsStartX + juryTotalW + teleTotalW + grandTotalW / 2,
      ry + rowH / 2
    );

    // Horizontal row border
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(tableX, ry + rowH);
    ctx.lineTo(tableX + contentW, ry + rowH);
    ctx.stroke();
  });

  ctx.restore();

  // Card outer border
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, contentW, tableH, 16);
  ctx.stroke();

  // Footer legend
  const footerY = tableY + tableH + footerH / 2 + 4;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = inkMuted;
  ctx.font = '600 10.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText(
    `Макс. бал журі (${maxJuryScore}) виділено золотом · «×» — країна не голосує за себе`,
    pad,
    footerY
  );

  ctx.textAlign = 'right';
  ctx.fillText(config.footerText || config.contestName || 'STAR VISION', canvasW - pad, footerY);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Не вдалося сформувати PNG-файл.'))),
      'image/png',
      1
    );
  });

  const safeYear = (config.contestYear || 'season').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `starvision-matrix-${mode}-${safeYear || 'live'}.png`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
  }, 150);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return filename;
}

export interface StandingsPngRow {
  rank: number;
  code: string;
  nameUk: string;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
  qualified?: boolean;
}

export async function exportStandingsToPng(params: {
  title: string;
  subtitle: string;
  rows: StandingsPngRow[];
  focusMetric?: 'total' | 'jury' | 'tele';
  filenameSlug: string;
  footerText?: string;
}): Promise<string> {
  const { title, subtitle, rows, focusMetric = 'total', filenameSlug, footerText } = params;

  await preloadFlagImages(rows.map((r) => r.code));

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const bgColor = resolveCssColor('--bg', isDark ? '#0B1120' : '#F3F5F9');
  const surfaceColor = resolveCssColor('--surface', isDark ? '#111827' : '#FFFFFF');
  const inkColor = resolveCssColor('--ink', isDark ? '#F8FAFC' : '#0F172A');
  const inkSecondary = resolveCssColor('--ink-secondary', isDark ? '#CBD5E1' : '#334155');
  const inkMuted = resolveCssColor('--ink-muted', isDark ? '#94A3B8' : '#5B677B');
  const accentColor = resolveCssColor('--accent', '#B91C1C');
  const goldColor = resolveCssColor('--gold', '#D97706');
  const okColor = resolveCssColor('--ok', '#10B981');
  const borderColor = isDark ? 'rgba(248, 250, 252, 0.12)' : 'rgba(15, 23, 42, 0.11)';
  const rowAltBg = isDark ? 'rgba(255, 255, 255, 0.028)' : 'rgba(15, 23, 42, 0.025)';
  const headerSubBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.045)';

  const pad = 28;
  const headerH = 82;
  const colHeaderH = 40;
  const rowH = 38;
  const footerH = 38;
  const tableW = 920;
  const canvasW = pad * 2 + tableW;
  const tableH = colHeaderH + rows.length * rowH;
  const canvasH = pad * 2 + headerH + tableH + footerH;

  const dpr = Math.min(2.5, Math.max(2, window.devicePixelRatio || 2));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити полотно для експорту PNG.');

  ctx.scale(dpr, dpr);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const glow = ctx.createLinearGradient(0, 0, canvasW, 0);
  glow.addColorStop(0, hexOrRgbWithAlpha(accentColor, 0.14));
  glow.addColorStop(0.6, hexOrRgbWithAlpha(goldColor, 0.08));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvasW, headerH + pad);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = inkColor;
  ctx.font = '800 21px "Unbounded", "Montserrat", system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, title, 640), pad, pad + 26);

  ctx.fillStyle = accentColor;
  ctx.font = '700 12.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, subtitle, 640), pad, pad + 49);

  ctx.textAlign = 'right';
  ctx.fillStyle = inkMuted;
  ctx.font = '600 11px "Montserrat", system-ui, sans-serif';
  ctx.fillText(`Учасників: ${rows.length}`, canvasW - pad, pad + 26);
  ctx.fillText(
    new Date().toLocaleDateString('uk-UA'),
    canvasW - pad,
    pad + 48
  );

  const tableX = pad;
  const tableY = pad + headerH;
  const maxVal = Math.max(
    1,
    ...rows.map((r) =>
      focusMetric === 'jury' ? r.juryPoints : focusMetric === 'tele' ? r.telePoints : r.totalPoints
    )
  );

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableH, 16);
  ctx.fillStyle = surfaceColor;
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = headerSubBg;
  ctx.fillRect(tableX, tableY, tableW, colHeaderH);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkMuted;
  ctx.font = '700 11px "Montserrat", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('#', tableX + 26, tableY + colHeaderH / 2);
  ctx.textAlign = 'left';
  ctx.fillText('Країна', tableX + 58, tableY + colHeaderH / 2);
  ctx.fillText('Артист · Пісня', tableX + 290, tableY + colHeaderH / 2);
  ctx.textAlign = 'right';
  ctx.fillText('Журі', tableX + 740, tableY + colHeaderH / 2);
  ctx.fillText('Гляд.', tableX + 815, tableY + colHeaderH / 2);
  ctx.fillStyle = accentColor;
  ctx.fillText('Разом', tableX + tableW - 22, tableY + colHeaderH / 2);

  rows.forEach((row, idx) => {
    const ry = tableY + colHeaderH + idx * rowH;
    const hasQualFlag = typeof row.qualified === 'boolean';
    if (hasQualFlag && row.qualified) {
      ctx.fillStyle = hexOrRgbWithAlpha(okColor, isDark ? 0.12 : 0.1);
      ctx.fillRect(tableX, ry, tableW, rowH);
    } else if (idx % 2 === 1) {
      ctx.fillStyle = rowAltBg;
      ctx.fillRect(tableX, ry, tableW, rowH);
    }
    if (!hasQualFlag && row.rank === 1) {
      ctx.fillStyle = hexOrRgbWithAlpha(goldColor, isDark ? 0.11 : 0.13);
      ctx.fillRect(tableX, ry, tableW, rowH);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = hasQualFlag
      ? row.qualified
        ? okColor
        : inkMuted
      : row.rank === 1
        ? accentColor
        : inkMuted;
    ctx.font = '700 11.5px "JetBrains Mono", monospace';
    ctx.fillText(String(row.rank).padStart(2, '0'), tableX + 26, ry + rowH / 2);

    drawMiniFlagOnCanvas(ctx, row.code, tableX + 58, ry + (rowH - 14) / 2, 22, 14, borderColor);

    ctx.textAlign = 'left';
    ctx.fillStyle = inkColor;
    ctx.font = '700 12px "Montserrat", system-ui, sans-serif';
    const countryLabel = hasQualFlag
      ? `${row.nameUk} ${row.qualified ? '· Пройшла' : '· Вибула'}`
      : row.nameUk;
    ctx.fillText(truncateText(ctx, countryLabel, 195), tableX + 88, ry + rowH / 2 - 4);

    // Subtle score progress bar below country name
    const metricVal =
      focusMetric === 'jury' ? row.juryPoints : focusMetric === 'tele' ? row.telePoints : row.totalPoints;
    const barW = 140;
    ctx.fillStyle = hexOrRgbWithAlpha(inkMuted, 0.16);
    ctx.fillRect(tableX + 88, ry + rowH - 9, barW, 3);
    ctx.fillStyle = hasQualFlag
      ? row.qualified
        ? okColor
        : inkMuted
      : row.rank === 1
        ? goldColor
        : accentColor;
    ctx.fillRect(tableX + 88, ry + rowH - 9, Math.round((metricVal / maxVal) * barW), 3);

    ctx.fillStyle = inkSecondary;
    ctx.font = '500 11.5px "Montserrat", system-ui, sans-serif';
    const artist = (row.artist || '').trim();
    const song = (row.songTitle || '').trim();
    const entryText =
      artist && song ? `${artist} · «${song}»` : artist || (song ? `«${song}»` : '—');
    ctx.fillText(truncateText(ctx, entryText, 370), tableX + 290, ry + rowH / 2);

    ctx.textAlign = 'right';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(String(row.juryPoints), tableX + 740, ry + rowH / 2);
    ctx.fillText(String(row.telePoints), tableX + 815, ry + rowH / 2);

    ctx.fillStyle = hasQualFlag
      ? row.qualified
        ? okColor
        : inkColor
      : row.rank === 1
        ? accentColor
        : inkColor;
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.fillText(String(row.totalPoints), tableX + tableW - 22, ry + rowH / 2);

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(tableX, ry + rowH);
    ctx.lineTo(tableX + tableW, ry + rowH);
    ctx.stroke();
  });

  ctx.restore();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableH, 16);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = inkMuted;
  ctx.font = '600 10.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText(footerText || 'STAR VISION', canvasW - pad, tableY + tableH + footerH / 2 + 2);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Не вдалося сформувати PNG-файл.'))),
      'image/png',
      1
    );
  });

  const safeSlug = filenameSlug.replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `${safeSlug || 'starvision-standings'}.png`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
  }, 150);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return filename;
}

export interface RecordsPngRow {
  rank: number;
  code: string;
  nameUk: string;
  appearances: number;
  wins: number;
  podiums: number;
  bestRank: number;
  streak: number;
  avgPoints: number;
  totalPoints: number;
}

export async function exportRecordsToPng(params: {
  title: string;
  subtitle: string;
  rows: RecordsPngRow[];
  footerText?: string;
}): Promise<string> {
  const { title, subtitle, rows, footerText } = params;

  await preloadFlagImages(rows.map((r) => r.code));

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const bgColor = resolveCssColor('--bg', isDark ? '#0B1120' : '#F3F5F9');
  const surfaceColor = resolveCssColor('--surface', isDark ? '#111827' : '#FFFFFF');
  const inkColor = resolveCssColor('--ink', isDark ? '#F8FAFC' : '#0F172A');
  const inkSecondary = resolveCssColor('--ink-secondary', isDark ? '#CBD5E1' : '#334155');
  const inkMuted = resolveCssColor('--ink-muted', isDark ? '#94A3B8' : '#5B677B');
  const accentColor = resolveCssColor('--accent', '#B91C1C');
  const goldColor = resolveCssColor('--gold', '#D97706');
  const borderColor = isDark ? 'rgba(248, 250, 252, 0.12)' : 'rgba(15, 23, 42, 0.11)';
  const rowAltBg = isDark ? 'rgba(255, 255, 255, 0.028)' : 'rgba(15, 23, 42, 0.025)';
  const headerSubBg = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.045)';

  const pad = 28;
  const headerH = 80;
  const colHeaderH = 38;
  const rowH = 34;
  const footerH = 36;
  const tableW = 920;
  const canvasW = pad * 2 + tableW;
  const tableH = colHeaderH + rows.length * rowH;
  const canvasH = pad * 2 + headerH + tableH + footerH;

  const dpr = Math.min(2.5, Math.max(2, window.devicePixelRatio || 2));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити полотно для експорту PNG.');

  ctx.scale(dpr, dpr);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = inkColor;
  ctx.font = '800 20px "Unbounded", "Montserrat", system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, title, 700), pad, pad + 26);

  ctx.fillStyle = accentColor;
  ctx.font = '700 12.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText(truncateText(ctx, subtitle, 700), pad, pad + 48);

  const tableX = pad;
  const tableY = pad + headerH;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableH, 16);
  ctx.fillStyle = surfaceColor;
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = headerSubBg;
  ctx.fillRect(tableX, tableY, tableW, colHeaderH);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkMuted;
  ctx.font = '700 11px "Montserrat", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('#', tableX + 26, tableY + colHeaderH / 2);
  ctx.textAlign = 'left';
  ctx.fillText('Країна', tableX + 58, tableY + colHeaderH / 2);
  ctx.textAlign = 'right';
  ctx.fillText('Участі', tableX + 430, tableY + colHeaderH / 2);
  ctx.fillText('Перемоги', tableX + 520, tableY + colHeaderH / 2);
  ctx.fillText('Топ-3', tableX + 600, tableY + colHeaderH / 2);
  ctx.fillText('Найкр.', tableX + 680, tableY + colHeaderH / 2);
  ctx.fillText('Серія', tableX + 750, tableY + colHeaderH / 2);
  ctx.fillText('Серед.', tableX + 825, tableY + colHeaderH / 2);
  ctx.fillStyle = accentColor;
  ctx.fillText('Усього', tableX + tableW - 22, tableY + colHeaderH / 2);

  rows.forEach((row, idx) => {
    const ry = tableY + colHeaderH + idx * rowH;
    if (idx % 2 === 1) {
      ctx.fillStyle = rowAltBg;
      ctx.fillRect(tableX, ry, tableW, rowH);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = idx === 0 ? accentColor : inkMuted;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(String(row.rank), tableX + 26, ry + rowH / 2);

    drawMiniFlagOnCanvas(ctx, row.code, tableX + 58, ry + (rowH - 14) / 2, 21, 14, borderColor);
    ctx.textAlign = 'left';
    ctx.fillStyle = inkColor;
    ctx.font = '700 12px "Montserrat", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, row.nameUk, 260), tableX + 88, ry + rowH / 2);

    ctx.textAlign = 'right';
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillStyle = inkSecondary;
    ctx.fillText(String(row.appearances), tableX + 430, ry + rowH / 2);
    ctx.fillStyle = isDark ? goldColor : '#B45309';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.fillText(String(row.wins), tableX + 520, ry + rowH / 2);
    ctx.fillStyle = inkSecondary;
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillText(String(row.podiums), tableX + 600, ry + rowH / 2);
    ctx.fillText(`#${row.bestRank}`, tableX + 680, ry + rowH / 2);
    ctx.fillText(String(row.streak), tableX + 750, ry + rowH / 2);
    ctx.fillText(String(row.avgPoints), tableX + 825, ry + rowH / 2);

    ctx.fillStyle = inkColor;
    ctx.font = '800 12.5px "JetBrains Mono", monospace';
    ctx.fillText(String(row.totalPoints), tableX + tableW - 22, ry + rowH / 2);

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(tableX, ry + rowH);
    ctx.lineTo(tableX + tableW, ry + rowH);
    ctx.stroke();
  });

  ctx.restore();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableH, 16);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = inkMuted;
  ctx.font = '600 10.5px "Montserrat", system-ui, sans-serif';
  ctx.fillText(footerText || 'STAR VISION', canvasW - pad, tableY + tableH + footerH / 2 + 2);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Не вдалося сформувати PNG-файл.'))),
      'image/png',
      1
    );
  });

  const filename = 'starvision-country-records.png';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
  }, 150);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return filename;
}
