import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Lock,
  Moon,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { saveAppearanceConfig, saveThemeConfig } from '../../lib/firestoreService';
import {
  getContrastInk,
  isColorDark,
  THEME_PRESETS,
  ThemePresetDefinition,
  ThemeSettings,
} from '../../lib/themes';
import { NotificationKind } from '../../shared/types';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Не вдалося прочитати зображення.'));
      el.src = objectUrl;
    });

    const maxAttempts = [
      { maxDim: 960, quality: 0.58, mime: 'image/webp', limit: 75000 },
      { maxDim: 840, quality: 0.48, mime: 'image/webp', limit: 75000 },
      { maxDim: 720, quality: 0.42, mime: 'image/webp', limit: 75000 },
      { maxDim: 840, quality: 0.52, mime: 'image/jpeg', limit: 75000 },
      { maxDim: 680, quality: 0.44, mime: 'image/jpeg', limit: 75000 },
      { maxDim: 560, quality: 0.4, mime: 'image/jpeg', limit: 75000 },
    ];

    let smallestDataUrl = '';
    for (const attempt of maxAttempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || 1) * scale));
      const h = Math.max(1, Math.round((img.height || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Браузер не підтримує обробку зображень.');
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      if (!smallestDataUrl || dataUrl.length < smallestDataUrl.length) {
        smallestDataUrl = dataUrl;
      }
      if (dataUrl.length <= attempt.limit) return dataUrl;
    }

    if (smallestDataUrl && smallestDataUrl.length <= 290000) return smallestDataUrl;
    throw new Error('Фото занадто складне — спробуйте інше зображення.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function extractPaletteFromImage(src: string): Promise<{
  themeSurfaceMode: 'light' | 'dark';
  themeBg: string;
  themeSurface: string;
  themeInk: string;
  themeAccent: string;
}> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    if (/^https:\/\//i.test(src)) el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Не вдалося проаналізувати кольори зображення.'));
    el.src = src;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступний.');
  ctx.drawImage(img, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  let bestR = 56;
  let bestG = 189;
  let bestB = 248;
  let bestScore = -1;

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
    const midBoost = 1 - Math.abs(lum - 0.54) * 1.4;
    const score = sat * 2.2 + Math.max(0, midBoost);
    if (score > bestScore) {
      bestScore = score;
      bestR = r;
      bestG = g;
      bestB = b;
    }
  }

  const avgR = count ? sumR / count : 15;
  const avgG = count ? sumG / count : 23;
  const avgB = count ? sumB / count : 42;
  const avgLum = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
  const isDark = avgLum < 0.55;

  const mix = (a: number, b: number, w: number) => a + (b - a) * w;
  const themeBg = isDark
    ? rgbToHex(mix(avgR, 8, 0.72), mix(avgG, 12, 0.72), mix(avgB, 22, 0.72))
    : rgbToHex(mix(avgR, 246, 0.85), mix(avgG, 248, 0.85), mix(avgB, 252, 0.85));
  const themeSurface = isDark
    ? rgbToHex(mix(avgR, 18, 0.58), mix(avgG, 26, 0.58), mix(avgB, 42, 0.58))
    : rgbToHex(mix(avgR, 255, 0.9), mix(avgG, 255, 0.9), mix(avgB, 255, 0.9));
  const themeInk = getContrastInk(themeBg);
  const themeAccent = rgbToHex(bestR, bestG, bestB);

  return {
    themeSurfaceMode: isDark ? 'dark' : 'light',
    themeBg,
    themeSurface,
    themeInk,
    themeAccent,
  };
}

interface ThemeStudioProps {
  compact?: boolean;
  onClose?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const ACCENT_SWATCHES = [
  '#38BDF8',
  '#2DD4BF',
  '#818CF8',
  '#A78BFA',
  '#F5B942',
  '#FB7185',
  '#2563EB',
  '#0F766E',
  '#B45309',
  '#111827',
];

export function ThemeStudio({ compact = false, onClose, notify }: ThemeStudioProps) {
  const {
    isAdmin,
    config,
    configExists,
    activeTheme,
    appearance,
    previewAppearance,
    setPreviewAppearance,
    hasLocalThemeOverride,
    setLocalTheme,
    resetLocalTheme,
  } = useFirebase();
  const [saving, setSaving] = useState(false);
  const [bgSaving, setBgSaving] = useState(false);
  const [paletteDirty, setPaletteDirty] = useState(false);
  const [bgDraftUrl, setBgDraftUrl] = useState(appearance.bgImage);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const applyPreviewPalette = (next: ThemeSettings) => {
    setLocalTheme(next);
    setPaletteDirty(true);
  };

  const currentBg = previewAppearance || appearance;

  useEffect(() => {
    if (!previewAppearance && /^https:\/\//i.test(appearance.bgImage || '')) {
      setBgDraftUrl(appearance.bgImage);
    } else if (!previewAppearance && !appearance.bgImage) {
      setBgDraftUrl('');
    }
  }, [appearance.bgImage, previewAppearance]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('error', 'Невірний формат', 'Оберіть зображення PNG, JPG або WebP.');
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const next = {
        bgImage: dataUrl,
        bgBlur: currentBg.bgBlur,
        bgOpacity: currentBg.bgOpacity || 0.45,
      };
      setPreviewAppearance(next);
      setBgDraftUrl('');
      notify(
        'success',
        'Фото підготовлено',
        'Попередній перегляд уже активний. Натисніть «Зберегти фото фону», щоб застосувати для всіх.'
      );
    } catch (err) {
      notify(
        'error',
        'Помилка фото',
        err instanceof Error ? err.message : 'Не вдалося обробити зображення.'
      );
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = bgDraftUrl.trim();
    if (!trimmed) {
      setPreviewAppearance({ ...currentBg, bgImage: '' });
      return;
    }
    if (!/^https:\/\/[^\s"<>()]+$/i.test(trimmed)) {
      notify('error', 'Некоректне посилання', 'Посилання має починатися з https://');
      return;
    }
    setPreviewAppearance({
      bgImage: trimmed,
      bgBlur: currentBg.bgBlur,
      bgOpacity: currentBg.bgOpacity || 0.45,
    });
    notify('info', 'Попередній перегляд', 'Натисніть «Зберегти фото фону», щоб застосувати для всіх.');
  };

  const handleSaveBg = async () => {
    setBgSaving(true);
    try {
      await saveAppearanceConfig(currentBg);
      let savedPaletteToo = false;
      if (paletteDirty && configExists) {
        await saveThemeConfig(config, {
          ...activeTheme,
          festiveMode: false,
          snowEnabled: false,
          lightsEnabled: false,
          ornamentsEnabled: false,
        });
        setPaletteDirty(false);
        savedPaletteToo = true;
      }
      resetLocalTheme();
      notify(
        'success',
        savedPaletteToo ? 'Фон і кольори збережено' : 'Фон збережено',
        savedPaletteToo
          ? 'Фонове фото та кольори теми тепер збережені для всіх відвідувачів.'
          : currentBg.bgImage
            ? 'Ваше фонове фото тепер бачать усі відвідувачі сайту.'
            : 'Фонове фото прибрано для всіх відвідувачів.'
      );
    } catch (err) {
      notify(
        'error',
        'Помилка збереження фону',
        err instanceof Error ? err.message : 'Не вдалося зберегти фон.'
      );
    } finally {
      setBgSaving(false);
    }
  };

  const handleClearBg = async () => {
    setBgSaving(true);
    try {
      await saveAppearanceConfig({ bgImage: '', bgBlur: 18, bgOpacity: 0.42 });
      setPreviewAppearance(null);
      setBgDraftUrl('');
      notify('info', 'Фон прибрано', 'Повернуто стандартний градієнтний фон.');
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося прибрати фон.'
      );
    } finally {
      setBgSaving(false);
    }
  };

  const handleAutoPalette = async () => {
    if (!currentBg.bgImage) return;
    try {
      const palette = await extractPaletteFromImage(currentBg.bgImage);
      applyPreviewPalette({
        ...activeTheme,
        ...palette,
        festiveMode: false,
        themePreset: 'custom',
        snowEnabled: false,
        lightsEnabled: false,
        ornamentsEnabled: false,
      });
      notify(
        'success',
        'Палітру підібрано',
        'Кольори підлаштовано під ваше фото. Натисніть «Зберегти для всіх», щоб зафіксувати їх назавжди.'
      );
    } catch {
      notify(
        'error',
        'Не вдалося зчитати кольори',
        'Для зовнішніх посилань браузер може блокувати аналіз — краще завантажте файл напряму.'
      );
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-card p-6 text-center space-y-2">
        <Lock className="w-6 h-6 text-[var(--accent)] mx-auto" />
        <h2 className="font-display text-base font-bold text-[var(--ink)]">
          Доступ лише для адміністратора
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Змінювати дизайн сайту може виключно головний адміністратор.
        </p>
      </div>
    );
  }

  const darkPresets = THEME_PRESETS.filter((p) => p.themeSurfaceMode === 'dark');
  const lightPresets = THEME_PRESETS.filter((p) => p.themeSurfaceMode === 'light');

  const applyPresetImmediately = async (preset: ThemePresetDefinition) => {
    if (!configExists) {
      notify(
        'error',
        'Налаштування ще завантажуються',
        'Зачекайте, поки завантажаться дані сайту з бази, щоб не перезаписати текст чи кольори.'
      );
      return;
    }
    const next: ThemeSettings = {
      festiveMode: false,
      themeSurfaceMode: preset.themeSurfaceMode,
      themePreset: preset.id,
      themeAccent: preset.themeAccent,
      themeBg: preset.themeBg,
      themeSurface: preset.themeSurface,
      themeInk: preset.themeInk,
      snowEnabled: false,
      lightsEnabled: false,
      ornamentsEnabled: false,
    };
    setLocalTheme(next);
    setSaving(true);
    try {
      await saveThemeConfig(config, next);
      setPaletteDirty(false);
      resetLocalTheme();
      notify('success', 'Дизайн змінено', `Стиль «${preset.label}» застосовано для всіх відвідувачів.`);
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося оновити дизайн.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSurfaceMode = (mode: 'light' | 'dark') => {
    const target =
      mode === 'dark'
        ? THEME_PRESETS.find((p) => p.id === 'obsidian-liquid')!
        : THEME_PRESETS.find((p) => p.id === 'frost-pearl')!;
    applyPreviewPalette({
      festiveMode: false,
      themeSurfaceMode: target.themeSurfaceMode,
      themePreset: target.id,
      themeAccent: target.themeAccent,
      themeBg: target.themeBg,
      themeSurface: target.themeSurface,
      themeInk: target.themeInk,
      snowEnabled: false,
      lightsEnabled: false,
      ornamentsEnabled: false,
    });
  };

  const handleSaveGlobal = async () => {
    if (!configExists) {
      notify(
        'error',
        'Налаштування ще завантажуються',
        'Зачекайте, поки завантажаться дані сайту з бази, щоб не перезаписати текст чи кольори.'
      );
      return;
    }
    setSaving(true);
    try {
      await saveThemeConfig(config, {
        ...activeTheme,
        festiveMode: false,
        snowEnabled: false,
        lightsEnabled: false,
        ornamentsEnabled: false,
      });
      setPaletteDirty(false);
      resetLocalTheme();
      notify('success', 'Дизайн збережено', 'Обраний стиль застосовано глобально для всіх користувачів.');
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося зберегти тему.'
      );
    } finally {
      setSaving(false);
    }
  };

  const renderPresetCard = (preset: ThemePresetDefinition) => {
    const isCurrent = activeTheme.themePreset === preset.id;
    return (
      <button
        key={preset.id}
        type="button"
        disabled={saving}
        onClick={() => applyPresetImmediately(preset)}
        className={`group text-left rounded-2xl p-3 border cursor-pointer transition-all disabled:opacity-60 ${
          isCurrent
            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--accent-soft)]'
            : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)]/60 hover:-translate-y-0.5'
        }`}
      >
        {/* Mini visual preview strip */}
        <div
          className="h-14 rounded-xl mb-2.5 p-2 flex flex-col justify-between overflow-hidden border border-black/15 relative"
          style={{
            background: `linear-gradient(135deg, ${preset.themeBg} 0%, ${preset.themeSurface} 100%)`,
          }}
        >
          <div
            className="absolute -right-4 -top-4 w-16 h-16 rounded-full blur-xl opacity-55"
            style={{ backgroundColor: preset.highlightA }}
          />
          <div
            className="absolute -left-2 -bottom-4 w-14 h-14 rounded-full blur-xl opacity-45"
            style={{ backgroundColor: preset.highlightB }}
          />
          <div className="relative flex items-center justify-between">
            <span
              className="h-1.5 w-8 rounded-full opacity-80"
              style={{ backgroundColor: preset.themeInk }}
            />
            {isCurrent && (
              <span
                className="w-4 h-4 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: preset.themeAccent,
                  color: getContrastInk(preset.themeAccent),
                }}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            )}
          </div>
          <div className="relative flex items-center gap-1.5">
            <span
              className="h-2.5 w-10 rounded-md"
              style={{ backgroundColor: preset.themeAccent }}
            />
            <span
              className="h-2.5 w-6 rounded-md opacity-25"
              style={{ backgroundColor: preset.themeInk }}
            />
          </div>
        </div>

        <div className="font-display text-xs font-bold text-[var(--ink)]">{preset.label}</div>
        <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 line-clamp-2 leading-snug">
          {preset.description}
        </div>
      </button>
    );
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div>
          <h2 className={`font-display font-bold text-[var(--ink)] ${compact ? 'text-base' : 'text-lg'}`}>
            Дизайн сайту (тільки адміністратор)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Натисніть на будь-який стиль, щоб одразу перемкнути оформлення для всіх відвідувачів. Зберігається постійно у базі даних.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Custom Background Photo Uploader (stored globally in Firestore) */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[var(--accent)]" />
              Фон сайту (власне фото)
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 leading-relaxed">
              Завантажте будь-яке фото з телефону чи комп’ютера або вставте посилання{' '}
              <code className="font-mono text-[var(--ink)]">https://</code> — воно автоматично стискається й зберігається для всіх відвідувачів (працює навіть на Vercel).
            </p>
          </div>
          {currentBg.bgImage && (
            <button
              type="button"
              disabled={bgSaving}
              onClick={handleClearBg}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--danger)] hover:underline cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Прибрати фото
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handlePhotoUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={bgSaving}
            onClick={() => fileRef.current?.click()}
            className="min-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Завантажити фото
          </button>

          {currentBg.bgImage && (
            <button
              type="button"
              onClick={handleAutoPalette}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
              Підібрати кольори з фото
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={bgDraftUrl}
            onChange={(e) => setBgDraftUrl(e.target.value)}
            placeholder="Або вставте посилання https://... на картинку"
            className="min-input flex-1 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="min-btn-secondary px-3.5 py-2 text-xs cursor-pointer shrink-0"
          >
            Застосувати посилання
          </button>
        </div>

        {currentBg.bgImage && (
          <div className="space-y-3 pt-1">
            <div className="relative h-28 rounded-xl overflow-hidden border border-[var(--border)]">
              <div
                className="absolute inset-0 bg-cover bg-center scale-105"
                style={{
                  backgroundImage: `url("${currentBg.bgImage}")`,
                  filter: `blur(${currentBg.bgBlur}px) saturate(125%)`,
                  opacity: Math.max(0.25, currentBg.bgOpacity),
                }}
              />
              <div className="relative z-10 h-full flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-xl bg-black/45 backdrop-blur-md text-white text-xs font-semibold">
                  Попередній перегляд фону
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                  <span>Розмиття</span>
                  <span className="font-tabular font-semibold">{currentBg.bgBlur} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={36}
                  step={1}
                  value={currentBg.bgBlur}
                  onChange={(e) =>
                    setPreviewAppearance({ ...currentBg, bgBlur: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                  <span>Яскравість фону</span>
                  <span className="font-tabular font-semibold">
                    {Math.round(currentBg.bgOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={currentBg.bgOpacity}
                  onChange={(e) =>
                    setPreviewAppearance({ ...currentBg, bgOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[var(--ink-muted)]">
            {previewAppearance || paletteDirty
              ? 'Є незбережені зміни (бачите лише ви).'
              : currentBg.bgImage
                ? 'Активне власне фото для всіх відвідувачів.'
                : 'Власне фото не задано.'}
          </span>
          <button
            type="button"
            disabled={bgSaving}
            onClick={handleSaveBg}
            className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {bgSaving
              ? 'Збереження...'
              : paletteDirty
                ? 'Зберегти фото і кольори'
                : 'Зберегти фото фону'}
          </button>
        </div>
      </div>

      {/* Surface Polarity */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[var(--ink-secondary)]">Швидкий режим фону</span>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-xs">
          <button
            type="button"
            onClick={() => handleSurfaceMode('dark')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              activeTheme.themeSurfaceMode === 'dark'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" /> Темний
          </button>
          <button
            type="button"
            onClick={() => handleSurfaceMode('light')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
              activeTheme.themeSurfaceMode === 'light'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" /> Світлий
          </button>
        </div>
      </div>

      {/* Dark Liquid Glass Designs */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-[var(--ink-secondary)]">Темні дизайни</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {darkPresets.map(renderPresetCard)}
        </div>
      </div>

      {/* Light Liquid Glass Designs */}
      <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
        <div className="text-xs font-semibold text-[var(--ink-secondary)]">Світлі дизайни</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {lightPresets.map(renderPresetCard)}
        </div>
      </div>

      {/* Custom Accent Swatches */}
      <div className="space-y-2 pt-3 border-t border-[var(--border)]">
        <div className="text-xs font-semibold text-[var(--ink-secondary)]">
          Точний вибір акцентного кольору
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_SWATCHES.map((hex) => {
            const active = activeTheme.themeAccent.toUpperCase() === hex.toUpperCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  applyPreviewPalette({
                    ...activeTheme,
                    festiveMode: false,
                    themePreset: 'custom',
                    themeAccent: hex,
                  })
                }
                className={`w-7 h-7 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                  active
                    ? 'ring-2 ring-offset-2 ring-[var(--accent)] border-white'
                    : 'border-[var(--border-strong)]'
                }`}
                style={{ backgroundColor: hex }}
                title={hex}
                aria-label={`Акцент ${hex}`}
              />
            );
          })}
        </div>
      </div>

      {/* Custom color pickers */}
      <div className="space-y-2.5 pt-3 border-t border-[var(--border)]">
        <div className="text-xs font-semibold text-[var(--ink-secondary)]">Власні кольори</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { key: 'themeAccent' as const, label: 'Акцент', value: activeTheme.themeAccent },
            { key: 'themeBg' as const, label: 'Фон', value: activeTheme.themeBg },
            { key: 'themeSurface' as const, label: 'Картки', value: activeTheme.themeSurface },
            { key: 'themeInk' as const, label: 'Текст', value: activeTheme.themeInk },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 cursor-pointer"
            >
              <input
                type="color"
                value={item.value}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  if (item.key === 'themeBg') {
                    const dark = isColorDark(val);
                    applyPreviewPalette({
                      ...activeTheme,
                      festiveMode: false,
                      themePreset: 'custom',
                      themeBg: val,
                      themeSurfaceMode: dark ? 'dark' : 'light',
                      themeInk: getContrastInk(val),
                    });
                  } else {
                    applyPreviewPalette({
                      ...activeTheme,
                      festiveMode: false,
                      themePreset: 'custom',
                      [item.key]: val,
                    });
                  }
                }}
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-semibold text-[var(--ink)]">{item.label}</div>
                <div className="text-[10px] font-tabular text-[var(--ink-muted)] truncate">
                  {item.value.toUpperCase()}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
        {hasLocalThemeOverride ? (
          <button
            type="button"
            onClick={() => {
              setPaletteDirty(false);
              resetLocalTheme();
              notify('info', 'Скасовано', 'Повернуто збережений глобальний дизайн.');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Скасувати попередній перегляд
          </button>
        ) : (
          <span className="text-[11px] text-[var(--ink-muted)]">
            Збережено глобально для всіх користувачів
          </span>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveGlobal}
          className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Збереження...' : 'Зберегти для всіх'}
        </button>
      </div>
    </div>
  );
}
