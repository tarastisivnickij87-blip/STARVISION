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
