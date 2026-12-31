export type ThemeSurfaceMode = 'light' | 'dark';

export interface ThemeSettings {
  festiveMode: boolean;
  themeSurfaceMode: ThemeSurfaceMode;
  themePreset: string;
  themeAccent: string;
  themeBg: string;
  themeSurface: string;
  themeInk: string;
  snowEnabled: boolean;
  lightsEnabled: boolean;
  ornamentsEnabled: boolean;
}

export interface ThemePresetDefinition extends ThemeSettings {
  id: string;
  label: string;
  description: string;
  highlightA: string;
  highlightB: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'obsidian-liquid',
    label: 'Обсидіан',
    description: 'Темна сцена Liquid Glass із неоновим ціаном та індиго',
    festiveMode: false,
    themeSurfaceMode: 'dark',
    themePreset: 'obsidian-liquid',
    themeAccent: '#38BDF8',
    themeBg: '#070B14',
    themeSurface: '#0F172A',
    themeInk: '#F1F5F9',
    highlightA: '#38BDF8',
    highlightB: '#818CF8',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'aurora-glass',
    label: 'Аврора',
    description: 'Глибока ніч зі смарагдово-бірюзовим сяйвом',
    festiveMode: false,
    themeSurfaceMode: 'dark',
    themePreset: 'aurora-glass',
    themeAccent: '#2DD4BF',
    themeBg: '#061114',
    themeSurface: '#0D2126',
    themeInk: '#ECFEFF',
    highlightA: '#2DD4BF',
    highlightB: '#38BDF8',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'royal-sapphire',
    label: 'Сапфір',
    description: 'Королівський синій вечір із теплим золотим акцентом',
    festiveMode: false,
    themeSurfaceMode: 'dark',
    themePreset: 'royal-sapphire',
    themeAccent: '#F5B942',
    themeBg: '#081024',
    themeSurface: '#12203F',
    themeInk: '#F8FAFC',
    highlightA: '#3B82F6',
    highlightB: '#F5B942',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'cyber-violet',
    label: 'Ультрафіолет',
    description: 'Нічний фіолетовий стиль із яскравим акцентом',
    festiveMode: false,
    themeSurfaceMode: 'dark',
    themePreset: 'cyber-violet',
    themeAccent: '#A78BFA',
    themeBg: '#0D0818',
    themeSurface: '#1A112E',
    themeInk: '#F5F3FF',
    highlightA: '#A78BFA',
    highlightB: '#F472B6',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'velvet-crimson',
    label: 'Оксамит',
    description: 'Темний графіт із рубіновим акцентом сцени',
    festiveMode: false,
    themeSurfaceMode: 'dark',
    themePreset: 'velvet-crimson',
    themeAccent: '#FB7185',
    themeBg: '#120A0E',
    themeSurface: '#211319',
    themeInk: '#FFF1F2',
    highlightA: '#F43F5E',
    highlightB: '#FB923C',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'frost-pearl',
    label: 'Перлина',
    description: 'Світлий Liquid Glass із кобальтово-синім акцентом',
    festiveMode: false,
    themeSurfaceMode: 'light',
    themePreset: 'frost-pearl',
    themeAccent: '#2563EB',
    themeBg: '#F1F5FB',
    themeSurface: '#FFFFFF',
    themeInk: '#0F172A',
    highlightA: '#2563EB',
    highlightB: '#06B6D4',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'graphite-minimal',
    label: 'Графіт',
    description: 'Світлий мінімалізм із чітким чорно-графітовим акцентом',
    festiveMode: false,
    themeSurfaceMode: 'light',
    themePreset: 'graphite-minimal',
    themeAccent: '#111827',
    themeBg: '#F4F5F7',
    themeSurface: '#FFFFFF',
    themeInk: '#0F172A',
    highlightA: '#475569',
    highlightB: '#94A3B8',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
  {
    id: 'warm-amber',
    label: 'Бронза',
    description: 'Тепла світла естетика з бурштиновим акцентом',
    festiveMode: false,
    themeSurfaceMode: 'light',
    themePreset: 'warm-amber',
    themeAccent: '#B45309',
    themeBg: '#F8F5EF',
    themeSurface: '#FFFFFF',
    themeInk: '#1C1917',
    highlightA: '#D97706',
    highlightB: '#64748B',
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  festiveMode: false,
  themeSurfaceMode: 'dark',
  themePreset: 'obsidian-liquid',
  themeAccent: '#38BDF8',
  themeBg: '#070B14',
  themeSurface: '#0F172A',
  themeInk: '#F1F5F9',
  snowEnabled: false,
  lightsEnabled: false,
  ornamentsEnabled: false,
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(raw: string | undefined, fallback: string): string {
  const val = String(raw || '').trim();
  return HEX_RE.test(val) ? val.toUpperCase() : fallback.toUpperCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, '#0F172A').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(a: string, b: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isColorDark(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.5;
}

export function getContrastInk(bgHex: string): string {
  return isColorDark(bgHex) ? '#FFFFFF' : '#0F172A';
}

export function sanitizeToModernTheme(settings: Partial<ThemeSettings>): ThemeSettings {
  const presetId = settings.themePreset || '';
  const isLegacyFestive =
    Boolean(settings.festiveMode) || presetId.startsWith('christmas-');
  if (isLegacyFestive) {
    return { ...DEFAULT_THEME_SETTINGS };
  }
  const matchedPreset = THEME_PRESETS.find((p) => p.id === presetId);
  if (matchedPreset) {
    return {
      festiveMode: false,
      themeSurfaceMode: matchedPreset.themeSurfaceMode,
      themePreset: matchedPreset.id,
      themeAccent: matchedPreset.themeAccent,
      themeBg: matchedPreset.themeBg,
      themeSurface: matchedPreset.themeSurface,
      themeInk: matchedPreset.themeInk,
      snowEnabled: false,
      lightsEnabled: false,
      ornamentsEnabled: false,
    };
  }
  return {
    festiveMode: false,
    themeSurfaceMode: settings.themeSurfaceMode === 'light' ? 'light' : 'dark',
    themePreset: settings.themePreset || DEFAULT_THEME_SETTINGS.themePreset,
    themeAccent: normalizeHex(settings.themeAccent, DEFAULT_THEME_SETTINGS.themeAccent),
    themeBg: normalizeHex(settings.themeBg, DEFAULT_THEME_SETTINGS.themeBg),
    themeSurface: normalizeHex(settings.themeSurface, DEFAULT_THEME_SETTINGS.themeSurface),
    themeInk: normalizeHex(settings.themeInk, DEFAULT_THEME_SETTINGS.themeInk),
    snowEnabled: false,
    lightsEnabled: false,
    ornamentsEnabled: false,
  };
}

export function applyThemeToDocument(
  settings: ThemeSettings,
  highlights?: { highlightA?: string; highlightB?: string }
): void {
  const root = document.documentElement;
  const matchedPreset = THEME_PRESETS.find((p) => p.id === settings.themePreset);
  const bg = normalizeHex(settings.themeBg, DEFAULT_THEME_SETTINGS.themeBg);
  const surface = normalizeHex(settings.themeSurface, DEFAULT_THEME_SETTINGS.themeSurface);
  const ink = normalizeHex(settings.themeInk, DEFAULT_THEME_SETTINGS.themeInk);
  const accent = normalizeHex(settings.themeAccent, DEFAULT_THEME_SETTINGS.themeAccent);
  const dark = settings.themeSurfaceMode === 'dark' || isColorDark(bg);

  const surfaceMuted = dark ? mixHex(surface, '#FFFFFF', 0.07) : rgba(ink, 0.045);
  const surfaceHover = dark ? rgba('#FFFFFF', 0.065) : rgba(ink, 0.035);
  const border = dark ? rgba('#FFFFFF', 0.12) : rgba(ink, 0.09);
  const borderStrong = dark ? rgba('#FFFFFF', 0.22) : rgba(ink, 0.17);
  const inkSecondary = dark ? mixHex(ink, bg, 0.24) : mixHex(ink, bg, 0.34);
  const inkMuted = dark ? mixHex(ink, bg, 0.42) : mixHex(ink, bg, 0.5);

  const accentInk = getContrastInk(accent);
  const accentHover = isColorDark(accent)
    ? mixHex(accent, '#FFFFFF', 0.14)
    : mixHex(accent, '#000000', 0.12);

  const danger = dark ? '#F87171' : '#B91C1C';
  const dangerBg = dark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(254, 242, 242, 0.88)';
  const dangerBorder = dark ? 'rgba(248, 113, 113, 0.35)' : 'rgba(254, 202, 202, 0.9)';
  const ok = dark ? '#34D399' : '#0F766E';
  const warn = dark ? '#FBBF24' : '#B45309';

  const highlightA = normalizeHex(
    highlights?.highlightA || matchedPreset?.highlightA,
    accent
  );
  const highlightB = normalizeHex(
    highlights?.highlightB || matchedPreset?.highlightB,
    dark ? mixHex(accent, '#6366F1', 0.55) : mixHex(accent, '#06B6D4', 0.55)
  );

  root.classList.toggle('dark', dark);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-festive', 'false');

  root.style.setProperty('--bg', bg);
  root.style.setProperty('--surface', surface);
  root.style.setProperty('--surface-muted', surfaceMuted);
  root.style.setProperty('--surface-hover', surfaceHover);
  root.style.setProperty('--header-bg', rgba(surface, dark ? 0.62 : 0.72));
  root.style.setProperty('--ink', ink);
  root.style.setProperty('--ink-secondary', inkSecondary);
  root.style.setProperty('--ink-muted', inkMuted);
  root.style.setProperty('--border', border);
  root.style.setProperty('--border-strong', borderStrong);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty('--accent-ink', accentInk);
  root.style.setProperty('--accent-soft', rgba(accent, dark ? 0.18 : 0.1));
  root.style.setProperty('--focus-ring', rgba(accent, dark ? 0.35 : 0.2));
  root.style.setProperty('--btn-primary-bg', accent);
  root.style.setProperty('--btn-primary-hover', accentHover);
  root.style.setProperty('--btn-primary-ink', accentInk);
  root.style.setProperty('--danger', danger);
  root.style.setProperty('--danger-bg', dangerBg);
  root.style.setProperty('--danger-border', dangerBorder);
  root.style.setProperty('--ok', ok);
  root.style.setProperty('--warn', warn);
  root.style.setProperty('--gold', accent);

  // Liquid Glass variables tailored to light/dark surface luminance
  root.style.setProperty('--glass-bg', rgba(surface, dark ? 0.54 : 0.66));
  root.style.setProperty('--glass-bg-strong', rgba(surface, dark ? 0.72 : 0.84));
  root.style.setProperty('--glass-border', dark ? rgba('#FFFFFF', 0.2) : rgba('#FFFFFF', 0.82));
  root.style.setProperty('--glass-outer-border', dark ? rgba('#FFFFFF', 0.11) : rgba(ink, 0.085));
  root.style.setProperty('--glass-highlight', dark ? rgba('#FFFFFF', 0.1) : rgba('#FFFFFF', 0.92));
  root.style.setProperty(
    '--glass-shadow',
    dark
      ? '0 22px 48px -24px rgba(0, 0, 0, 0.68), 0 4px 18px -8px rgba(0, 0, 0, 0.42)'
      : '0 18px 42px -24px rgba(15, 23, 42, 0.18), 0 4px 14px -8px rgba(15, 23, 42, 0.08)'
  );
  root.style.setProperty('--tg-highlight-a', highlightA);
  root.style.setProperty('--tg-highlight-b', highlightB);
}

const LOCAL_THEME_KEY = 'sv09_local_theme';

export function clearLegacyLocalThemeOverride(): void {
  try {
    localStorage.removeItem(LOCAL_THEME_KEY);
  } catch {
    // ignore storage errors
  }
}

export interface SeasonBannerThemeOverride {
  cacheKey: string;
  theme: ThemeSettings;
  highlightA: string;
  highlightB: string;
  backdropGradient: string;
  backdropUrl: string;
}

const bannerThemeCache = new Map<string, SeasonBannerThemeOverride | null>();

function getBannerCacheKey(src: string): string {
  const clean = String(src || '').trim();
  if (!clean) return '';
  return `${clean.length}:${clean.slice(0, 48)}:${clean.slice(-48)}`;
}

export function getCachedBannerTheme(src: string): SeasonBannerThemeOverride | null | undefined {
  const key = getBannerCacheKey(src);
  if (!key) return null;
  return bannerThemeCache.get(key);
}

export async function extractBannerThemeFromImage(
  src: string
): Promise<SeasonBannerThemeOverride | null> {
  const cleanSrc = String(src || '').trim();
  if (!cleanSrc) return null;
  const cacheKey = getBannerCacheKey(cleanSrc);
  if (bannerThemeCache.has(cacheKey)) {
    return bannerThemeCache.get(cacheKey) ?? null;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (/^https:\/\//i.test(cleanSrc)) el.crossOrigin = 'anonymous';
      el.decoding = 'async';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = cleanSrc;
    });

    // Small 32x18 canvas keeps decoding/sampling under ~1ms with zero UI stall
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 18;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 32, 18);
    const { data } = ctx.getImageData(0, 0, 32, 18);

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    let bestR = 56;
    let bestG = 189;
    let bestB = 248;
    let bestScore = -1;
    let secR = 129;
    let secG = 140;
    let secB = 248;
    let secScore = -1;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;
      sumR += r;
      sumG += g;
      sumB += b;
      count += 1;

      const max = Math.max(r, g, b) / 255;
      const min = Math.min(r, g, b) / 255;
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const midBoost = 1 - Math.abs(lum - 0.52) * 1.45;
      const score = sat * 2.4 + Math.max(0, midBoost);
      if (score > bestScore) {
        bestScore = score;
        bestR = r;
        bestG = g;
        bestB = b;
      } else {
        const dist = Math.abs(r - bestR) + Math.abs(g - bestG) + Math.abs(b - bestB);
        if (dist > 75 && score > secScore) {
          secScore = score;
          secR = r;
          secG = g;
          secB = b;
        }
      }
    }

    const avgR = count ? sumR / count : 15;
    const avgG = count ? sumG / count : 23;
    const avgB = count ? sumB / count : 42;
    const avgLum = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
    const isDark = avgLum < 0.56;

    const mix = (a: number, b: number, w: number) => a + (b - a) * w;
    // Richer blend so the page background unmistakably mirrors the season banner
    const themeBg = isDark
      ? rgbToHex(mix(avgR, 10, 0.52), mix(avgG, 12, 0.52), mix(avgB, 18, 0.52))
      : rgbToHex(mix(avgR, 244, 0.62), mix(avgG, 246, 0.62), mix(avgB, 250, 0.62));
    const themeSurface = isDark
      ? rgbToHex(mix(avgR, 18, 0.42), mix(avgG, 22, 0.42), mix(avgB, 32, 0.42))
      : rgbToHex(mix(avgR, 255, 0.78), mix(avgG, 255, 0.78), mix(avgB, 255, 0.78));
    const themeInk = getContrastInk(themeBg);
    const themeAccent = rgbToHex(bestR, bestG, bestB);
    const highlightB =
      secScore > 0
        ? rgbToHex(secR, secG, secB)
        : isDark
          ? mixHex(themeAccent, '#FFFFFF', 0.25)
          : mixHex(themeAccent, '#0F172A', 0.2);

    // Pure CSS gradient backdrop (zero blur/decode lag during navigation or scroll)
    const backdropGradient = [
      `radial-gradient(ellipse 80% 55% at 18% 8%, ${rgba(themeAccent, isDark ? 0.34 : 0.24)} 0%, transparent 65%)`,
      `radial-gradient(ellipse 75% 55% at 84% 18%, ${rgba(highlightB, isDark ? 0.30 : 0.22)} 0%, transparent 65%)`,
      `radial-gradient(ellipse 70% 60% at 50% 90%, ${rgba(rgbToHex(avgR, avgG, avgB), isDark ? 0.38 : 0.20)} 0%, transparent 70%)`,
    ].join(', ');

    // Tiny (~1KB) downscaled preview URL instead of huge 290KB base64 background
    let tinyUrl = '';
    try {
      tinyUrl = canvas.toDataURL('image/jpeg', 0.45);
    } catch {
      tinyUrl = '';
    }

    const result: SeasonBannerThemeOverride = {
      cacheKey,
      theme: {
        ...DEFAULT_THEME_SETTINGS,
        themeSurfaceMode: isDark ? 'dark' : 'light',
        themePreset: 'season-banner',
        themeAccent,
        themeBg,
        themeSurface,
        themeInk,
      },
      highlightA: themeAccent,
      highlightB,
      backdropGradient,
      backdropUrl: tinyUrl,
    };
    bannerThemeCache.set(cacheKey, result);
    return result;
  } catch {
    // External image may block CORS pixel reads — keep default theme safely
    bannerThemeCache.set(cacheKey, null);
    return null;
  }
}
