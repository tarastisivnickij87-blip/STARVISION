import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Image as ImageIcon,
  Link2,
  Maximize2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { updateArchiveDesignImage } from '../../lib/firestoreService';
import { FirestoreArchive } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';

interface SeasonDesignBannerProps {
  archive: FirestoreArchive;
  isAdmin: boolean;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

async function compressDesignImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Не вдалося прочитати зображення.'));
      el.src = objectUrl;
    });

    const maxAttempts = [
      { maxDim: 1280, quality: 0.72 },
      { maxDim: 1024, quality: 0.62 },
      { maxDim: 840, quality: 0.54 },
      { maxDim: 680, quality: 0.46 },
    ];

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
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 290000) return dataUrl;
    }

    throw new Error('Фото занадто складне — спробуйте інше зображення.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SeasonDesignBanner({ archive, isAdmin, notify }: SeasonDesignBannerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const imageUrl = archive.designImageUrl?.trim() || '';
  const seasonLabel = archive.title || archive.contestName;

  useEffect(() => {
    setUrlOpen(false);
    setUrlDraft('');
    setConfirmRemove(false);
    setLightboxOpen(false);
  }, [archive.id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      notify('validation', 'Непідтримуваний формат', 'Оберіть зображення JPG, PNG або WebP.');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await compressDesignImageToDataUrl(file);
      await updateArchiveDesignImage(archive.id, dataUrl);
      notify('success', 'Банер збережено', `Дизайн для «${seasonLabel}» завантажено.`);
    } catch (err) {
      notify(
        'error',
        'Помилка завантаження',
        err instanceof Error ? err.message : 'Не вдалося зберегти банер.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveUrl = async () => {
    const trimmed = urlDraft.trim();
    if (!/^https:\/\/[^\s"<>()]+$/i.test(trimmed)) {
      notify('validation', 'Некоректне посилання', 'Вкажіть пряме посилання, що починається з https://');
      return;
    }
    setBusy(true);
    try {
      await updateArchiveDesignImage(archive.id, trimmed);
      setUrlDraft('');
      setUrlOpen(false);
      notify('success', 'Банер збережено', `Посилання на банер для «${seasonLabel}» збережено.`);
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося зберегти посилання.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await updateArchiveDesignImage(archive.id, '');
      setConfirmRemove(false);
      notify('success', 'Банер видалено', `Банер дизайну сезону «${seasonLabel}» прибрано.`);
    } catch (err) {
      notify(
        'error',
        'Помилка видалення',
        err instanceof Error ? err.message : 'Не вдалося видалити банер.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (!imageUrl && !isAdmin) return null;

  return (
    <div className="space-y-2.5">
      {isAdmin && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
      )}

      {imageUrl ? (
        <div className="relative w-full h-56 sm:h-72 lg:h-80 overflow-hidden bg-[var(--surface-muted)] group">
          <img
            src={imageUrl}
            alt={`Банер дизайну сезону ${seasonLabel}`}
            decoding="async"
            onClick={() => setLightboxOpen(true)}
            className="w-full h-full object-cover cursor-zoom-in transition-transform duration-500 group-hover:scale-[1.015]"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-950/65 hover:bg-slate-950/80 text-white px-3 py-1.5 text-xs font-semibold backdrop-blur-xs transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Відкрити повністю</span>
          </button>

          {isAdmin && (
            <div className="absolute top-3 right-3 flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950/85 text-white px-3 py-1.5 text-xs font-semibold backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{busy ? 'Збереження...' : 'Замінити'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setUrlOpen((prev) => !prev);
                  setUrlDraft(/^https:\/\//i.test(imageUrl) ? imageUrl : '');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950/85 text-white px-3 py-1.5 text-xs font-semibold backdrop-blur-xs transition-colors cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Посилання</span>
              </button>

              {confirmRemove ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRemove}
                    className="inline-flex items-center rounded-xl bg-[var(--danger)] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Видалити?
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmRemove(false)}
                    className="inline-flex items-center rounded-xl bg-slate-950/70 text-white p-1.5 backdrop-blur-xs cursor-pointer"
                    aria-label="Скасувати"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center rounded-xl bg-slate-950/70 hover:bg-[var(--danger)] text-white p-1.5 backdrop-blur-xs transition-colors cursor-pointer"
                  title="Видалити банер"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="px-5 sm:px-7 pt-5 sm:pt-6">
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ImageIcon className="w-5 h-5 text-[var(--ink-muted)] shrink-0" />
              <div className="text-xs text-[var(--ink-secondary)]">
                Банер дизайну сезону ще не завантажено
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="min-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{busy ? 'Збереження...' : 'Завантажити банер'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setUrlOpen((prev) => !prev);
                  setUrlDraft('');
                }}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>За посиланням</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && urlOpen && (
        <div className="px-5 sm:px-7 flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/season-banner.jpg"
            className="min-input flex-1 px-3 py-2 text-xs"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveUrl}
              className="min-btn-primary px-4 py-2 text-xs cursor-pointer"
            >
              Зберегти
            </button>
            <button
              type="button"
              onClick={() => setUrlOpen(false)}
              className="min-btn-secondary px-2.5 py-2 text-xs cursor-pointer"
              aria-label="Закрити"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {lightboxOpen &&
        imageUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={`Банер сезону ${seasonLabel}`}
          >
            <div
              className="relative max-w-6xl w-full flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between gap-3 text-white">
                <span className="font-display text-sm sm:text-base font-bold truncate">
                  {seasonLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 p-2 transition-colors cursor-pointer"
                  aria-label="Закрити перегляд"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <img
                src={imageUrl}
                alt={`Банер сезону ${seasonLabel}`}
                className="max-h-[84vh] w-auto max-w-full rounded-2xl border border-white/15 object-contain shadow-2xl"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
