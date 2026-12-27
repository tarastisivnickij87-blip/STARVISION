import { useState } from 'react';
import { Check, Lock, Moon, RotateCcw, Save, Sun, X } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { saveThemeConfig } from '../../lib/firestoreService';
import {
  getContrastInk,
  isColorDark,
  THEME_PRESETS,
  ThemePresetDefinition,
  ThemeSettings,
} from '../../lib/themes';
import { NotificationKind } from '../../shared/types';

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
  const { isAdmin, config, activeTheme, hasLocalThemeOverride, setLocalTheme, resetLocalTheme } =
    useFirebase();
  const [saving, setSaving] = useState(false);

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
    setLocalTheme({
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
    setSaving(true);
    try {
      await saveThemeConfig(config, {
        ...activeTheme,
        festiveMode: false,
        snowEnabled: false,
        lightsEnabled: false,
        ornamentsEnabled: false,
      });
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
                  setLocalTheme({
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
                    setLocalTheme({
                      ...activeTheme,
                      festiveMode: false,
                      themePreset: 'custom',
                      themeBg: val,
                      themeSurfaceMode: dark ? 'dark' : 'light',
                      themeInk: getContrastInk(val),
                    });
                  } else {
                    setLocalTheme({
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
