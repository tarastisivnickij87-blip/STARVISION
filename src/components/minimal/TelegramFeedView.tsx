import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Music,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Terminal,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { copyShareLink } from '../../lib/shareLinks';
import { TelegramMediaItem, TelegramPost } from '../../lib/telegramClient';
import { sanitizeSafeUrl } from '../../shared/scoring';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

type FeedFilter = 'all' | 'photo' | 'video' | 'audio' | 'links';

interface TelegramFeedViewProps {
  initialPostId?: string | null;
  onClearInitialPost?: () => void;
  onBack?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

function formatPostDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('uk-UA', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getPostPreview(post: TelegramPost): { headline: string; body: string } {
  const lines = (post.text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 0) {
    return {
      headline: lines[0],
      body: lines.slice(1).join(' '),
    };
  }

  const photos = post.media.filter((m) => m.type === 'photo').length;
  const videos = post.media.filter((m) => m.type === 'video' || m.type === 'animation').length;
  const audios = post.media.filter((m) => m.type === 'audio').length;
  const docs = post.media.filter((m) => m.type === 'document').length;
  const parts: string[] = [];
  if (photos) parts.push(photos > 1 ? `Фото (${photos})` : 'Фото');
  if (videos) parts.push(videos > 1 ? `Відео (${videos})` : 'Відео');
  if (audios) parts.push(audios > 1 ? `Аудіо (${audios})` : 'Аудіо');
  if (docs) parts.push(docs > 1 ? `Файли (${docs})` : 'Файл');

  return {
    headline: parts.length > 0 ? parts.join(' · ') : 'Допис у Telegram',
    body: post.links[0]?.label || post.links[0]?.url || '',
  };
}

function renderSafeLinkedText(text: string) {
  const parts = text.split(/(https?:\/\/[^\s<>"')]+)/gi);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      const safe = sanitizeSafeUrl(part);
      if (!safe) return <span key={idx}>{part}</span>;
      return (
        <a
          key={idx}
          href={safe}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] underline decoration-[var(--accent)]/40 hover:decoration-[var(--accent)] break-all"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

interface LightboxPhoto {
  url: string;
  alt: string;
}

function PhotoLightbox({
  photos,
  index,
  onChangeIndex,
  onClose,
}: {
  photos: LightboxPhoto[];
  index: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}) {
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const total = photos.length;
  const safeIndex = Math.max(0, Math.min(total - 1, index));
  const current = photos[safeIndex];
  const hasMultiple = total > 1;

  const goPrev = () => {
    if (!hasMultiple) return;
    onChangeIndex((safeIndex - 1 + total) % total);
  };

  const goNext = () => {
    if (!hasMultiple) return;
    onChangeIndex((safeIndex + 1) % total);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!current || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-black/90 flex flex-col items-center justify-center p-3 sm:p-6 select-none"
      onClick={onClose}
      onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touchStartX === null || !hasMultiple) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX;
        const delta = endX - touchStartX;
        setTouchStartX(null);
        if (Math.abs(delta) < 40) return;
        if (delta > 0) goPrev();
        else goNext();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Перегляд зображення"
    >
      {hasMultiple && (
        <div className="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-tabular font-bold">
          {safeIndex + 1} / {total}
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
        aria-label="Закрити"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="relative flex items-center justify-center w-full max-w-5xl flex-1 min-h-0">
        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="absolute left-1 sm:left-3 z-10 p-2.5 sm:p-3 rounded-full bg-black/55 hover:bg-black/75 text-white cursor-pointer transition-colors"
            aria-label="Попереднє фото"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        )}

        <img
          key={current.url}
          src={current.url}
          alt={current.alt}
          onClick={(e) => e.stopPropagation()}
          draggable={false}
          className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl object-contain"
        />

        {hasMultiple && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="absolute right-1 sm:right-3 z-10 p-2.5 sm:p-3 rounded-full bg-black/55 hover:bg-black/75 text-white cursor-pointer transition-colors"
            aria-label="Наступне фото"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        )}
      </div>

      {hasMultiple && (
        <div
          className="mt-4 flex items-center gap-2 flex-wrap justify-center max-w-full px-4"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((p, idx) => (
            <button
              key={`${p.url}_${idx}`}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === safeIndex ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
              }`}
              aria-label={`Фото ${idx + 1}`}
            />
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}

function PhotoCarousel({
  photos,
  onOpenLightbox,
}: {
  photos: TelegramMediaItem[];
  onOpenLightbox: (items: LightboxPhoto[], startIndex: number) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const total = photos.length;
  const safeIdx = Math.max(0, Math.min(total - 1, activeIdx));
  const current = photos[safeIdx];
  const lightboxItems = useMemo<LightboxPhoto[]>(
    () => photos.map((p) => ({ url: p.proxyUrl, alt: p.fileName || 'Фото з Новин' })),
    [photos]
  );

  if (!current) return null;

  if (total === 1) {
    return (
      <button
        type="button"
        onClick={() => onOpenLightbox(lightboxItems, 0)}
        className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] cursor-zoom-in block w-full"
      >
        <img
          src={current.proxyUrl}
          alt={current.fileName || 'Медіа з Новин'}
          loading="lazy"
          className="w-full max-h-[480px] object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </button>
    );
  }

  const goPrev = () => setActiveIdx((prev) => (prev - 1 + total) % total);
  const goNext = () => setActiveIdx((prev) => (prev + 1) % total);

  return (
    <div className="space-y-2.5">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-black/15"
        onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX;
          const delta = endX - touchStartX;
          setTouchStartX(null);
          if (Math.abs(delta) < 35) return;
          if (delta > 0) goPrev();
          else goNext();
        }}
      >
        <button
          type="button"
          onClick={() => onOpenLightbox(lightboxItems, safeIdx)}
          className="block w-full cursor-zoom-in"
          aria-label={`Відкрити фото ${safeIdx + 1} з ${total}`}
        >
          <img
            key={current.fileId}
            src={current.proxyUrl}
            alt={current.fileName || `Фото ${safeIdx + 1}`}
            loading="lazy"
            draggable={false}
            className="w-full h-64 sm:h-80 md:h-[420px] object-cover"
          />
        </button>

        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-tabular font-bold pointer-events-none">
          {safeIdx + 1} / {total}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/55 hover:bg-black/75 text-white cursor-pointer transition-colors"
          aria-label="Попереднє фото"
        >
          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/55 hover:bg-black/75 text-white cursor-pointer transition-colors"
          aria-label="Наступне фото"
        >
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        {photos.map((p, idx) => (
          <button
            key={p.fileId}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`h-1.5 rounded-full transition-all cursor-pointer ${
              idx === safeIdx ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-[var(--border-strong)] hover:bg-[var(--ink-muted)]'
            }`}
            aria-label={`Перейти до фото ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

function MediaGrid({
  media,
  onOpenImage,
}: {
  media: TelegramMediaItem[];
  onOpenImage: (photos: LightboxPhoto[], startIndex: number) => void;
}) {
  if (!media.length) return null;

  const photos = media.filter((m) => m.type === 'photo');
  const videos = media.filter((m) => m.type === 'video' || m.type === 'animation');
  const audios = media.filter((m) => m.type === 'audio');
  const docs = media.filter((m) => m.type === 'document');

  return (
    <div className="space-y-3">
      {photos.length > 0 && <PhotoCarousel photos={photos} onOpenLightbox={onOpenImage} />}

      {videos.length > 0 && (
        <div className="space-y-2.5">
          {videos.map((vid) => (
            <div
              key={vid.fileId}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-black/90"
            >
              <video
                src={vid.proxyUrl}
                poster={vid.thumbProxyUrl}
                controls
                playsInline
                muted={vid.type === 'animation'}
                autoPlay={vid.type === 'animation'}
                loop={vid.type === 'animation'}
                preload="metadata"
                className="w-full max-h-[460px] object-contain"
              />
            </div>
          ))}
        </div>
      )}

      {audios.length > 0 && (
        <div className="space-y-2.5">
          {audios.map((audio) => {
            const label =
              audio.performer && audio.title
                ? `${audio.performer} — ${audio.title}`
                : audio.title || audio.performer || audio.fileName || 'Аудіотрек зі стрічки';
            return (
              <div
                key={audio.fileId}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)] min-w-0">
                  <Music className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">{label}</span>
                </div>
                <audio controls preload="metadata" src={audio.proxyUrl} className="w-full h-9" />
              </div>
            );
          })}
        </div>
      )}

      {docs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {docs.map((doc) => (
            <a
              key={doc.fileId}
              href={doc.proxyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="truncate max-w-[220px]">
                {doc.fileName || 'Завантажити файл'}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function TelegramFeedView({
  initialPostId,
  onClearInitialPost,
  onBack,
  notify,
}: TelegramFeedViewProps) {
  const {
    telegramPosts,
    telegramSongs,
    telegramStatus,
    telegramDesign,
    telegramLoading,
    telegramSyncing,
    telegramNextSyncAt,
    refreshTelegramFeed,
  } = useFirebase();

  const [secondsLeft, setSecondsLeft] = useState(60);
  useEffect(() => {
    const update = () => {
      const diff = Math.ceil((telegramNextSyncAt - Date.now()) / 1000);
      setSecondsLeft(Math.max(1, Math.min(60, diff > 0 ? diff : 60)));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [telegramNextSyncAt]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [lightbox, setLightbox] = useState<{ photos: LightboxPhoto[]; index: number } | null>(null);
  const [focusedPostId, setFocusedPostId] = useState<string | null>(initialPostId || null);

  useEffect(() => {
    setFocusedPostId(initialPostId || null);
  }, [initialPostId]);

  const focusedPost = useMemo(() => {
    if (!focusedPostId) return null;
    return telegramPosts.find((p) => p.id === focusedPostId) || null;
  }, [focusedPostId, telegramPosts]);

  const openSinglePost = (postId: string) => {
    setFocusedPostId(postId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showAllPosts = () => {
    setFocusedPostId(null);
    onClearInitialPost?.();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const songByMessageId = useMemo(() => {
    const map = new Map<number, (typeof telegramSongs)[number]>();
    telegramSongs.forEach((s) => map.set(s.messageId, s));
    return map;
  }, [telegramSongs]);

  const counts = useMemo(
    () => ({
      all: telegramPosts.length,
      photo: telegramPosts.filter((p) => p.media.some((m) => m.type === 'photo')).length,
      video: telegramPosts.filter((p) =>
        p.media.some((m) => m.type === 'video' || m.type === 'animation')
      ).length,
      audio: telegramPosts.filter((p) => p.media.some((m) => m.type === 'audio')).length,
      links: telegramPosts.filter((p) => p.links.length > 0).length,
    }),
    [telegramPosts]
  );

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return telegramPosts.filter((post: TelegramPost) => {
      if (filter === 'photo' && !post.media.some((m) => m.type === 'photo')) return false;
      if (
        filter === 'video' &&
        !post.media.some((m) => m.type === 'video' || m.type === 'animation')
      ) {
        return false;
      }
      if (filter === 'audio' && !post.media.some((m) => m.type === 'audio')) return false;
      if (filter === 'links' && post.links.length === 0) return false;
      if (!q) return true;
      return (
        post.text.toLowerCase().includes(q) ||
        post.links.some(
          (l) => l.label.toLowerCase().includes(q) || l.url.toLowerCase().includes(q)
        )
      );
    });
  }, [telegramPosts, search, filter]);

  // Sequence for flipping between news posts in the full reader view
  const navPosts = useMemo(() => {
    if (focusedPostId && filteredPosts.some((p) => p.id === focusedPostId)) {
      return filteredPosts;
    }
    return telegramPosts;
  }, [focusedPostId, filteredPosts, telegramPosts]);

  const focusedIndex = useMemo(() => {
    if (!focusedPostId) return -1;
    return navPosts.findIndex((p) => p.id === focusedPostId);
  }, [focusedPostId, navPosts]);

  const prevPost = focusedIndex > 0 ? navPosts[focusedIndex - 1] : null;
  const nextPost =
    focusedIndex >= 0 && focusedIndex < navPosts.length - 1 ? navPosts[focusedIndex + 1] : null;

  useEffect(() => {
    if (!focusedPostId || lightbox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft' && prevPost) {
        e.preventDefault();
        openSinglePost(prevPost.id);
      } else if (e.key === 'ArrowRight' && nextPost) {
        e.preventDefault();
        openSinglePost(nextPost.id);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        showAllPosts();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedPostId, lightbox, prevPost, nextPost]);

  const handleManualSync = async () => {
    try {
      const res = await refreshTelegramFeed(true);
      if (res.ok) {
        notify('success', 'Стрічку оновлено', res.message || 'Дані синхронізовано з каналом.');
      } else {
        notify('info', 'Стан синхронізації', res.message || 'Перевірте налаштування каналу.');
      }
    } catch (err) {
      notify(
        'error',
        'Помилка синхронізації',
        err instanceof Error ? err.message : 'Не вдалося оновити живу стрічку.'
      );
    }
  };

  const statusText = (() => {
    switch (telegramStatus.lastSyncStatus) {
      case 'ok':
        return 'Онлайн';
      case 'rate_limited':
        return 'Пауза ліміту';
      case 'error':
        return 'Помилка';
      case 'unreachable':
        return 'Офлайн';
      default:
        return 'Очікування';
    }
  })();

  const syncProgressPct = Math.round(((60 - secondsLeft) / 60) * 100);

  if (focusedPostId) {
    return (
      <div className="max-w-3xl mx-auto -mt-2 space-y-3 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={showAllPosts}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Усі новини"
              title="Усі новини"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>

            {navPosts.length > 1 && focusedIndex >= 0 && (
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-1 text-xs">
                <button
                  type="button"
                  disabled={!prevPost}
                  onClick={() => prevPost && openSinglePost(prevPost.id)}
                  className="p-1 rounded-full text-[var(--ink)] hover:bg-[var(--surface-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  aria-label="Попередня новина"
                  title="Попередня новина"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-tabular font-bold text-[11px] text-[var(--ink-secondary)] px-1.5">
                  {focusedIndex + 1} / {navPosts.length}
                </span>
                <button
                  type="button"
                  disabled={!nextPost}
                  onClick={() => nextPost && openSinglePost(nextPost.id)}
                  className="p-1 rounded-full text-[var(--ink)] hover:bg-[var(--surface-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  aria-label="Наступна новина"
                  title="Наступна новина"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {focusedPost && (
              <button
                type="button"
                onClick={() =>
                  copyShareLink(
                    { post: focusedPost.id },
                    (focusedPost.text || '').split(/\r?\n/)[0]?.slice(0, 40) || 'новину',
                    notify
                  )
                }
                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Поділитися</span>
              </button>
            )}
            {focusedPost?.postUrl && (
              <a
                href={focusedPost.postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Telegram</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {telegramLoading && !focusedPost ? (
          <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
            Завантаження новини...
          </div>
        ) : !focusedPost ? (
          <div className="min-card p-8 sm:p-10 text-center space-y-4">
            <p className="text-sm font-bold text-[var(--ink)]">
              Цю новину не знайдено або її вже видалено.
            </p>
            <button
              type="button"
              onClick={showAllPosts}
              className="min-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Переглянути усі новини</span>
            </button>
          </div>
        ) : (
          <article key={focusedPost.id} className="min-card p-5 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] border-b border-[var(--border)] pb-3.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-display font-bold text-[var(--ink)]">
                  {telegramStatus.channelTitle || 'Новини'}
                </span>
                {focusedPost.channelUsername && (
                  <span className="font-mono text-[11px]">@{focusedPost.channelUsername}</span>
                )}
                <span>·</span>
                <time className="font-tabular" dateTime={focusedPost.publishedAt}>
                  {formatPostDate(focusedPost.publishedAt)}
                </time>
                {focusedPost.editedAt && (
                  <>
                    <span>·</span>
                    <span className="italic">оновлено</span>
                  </>
                )}
              </div>
            </div>

            {focusedPost.text && (
              <div className="text-[15px] sm:text-base text-[var(--ink)] leading-relaxed whitespace-pre-wrap break-words">
                {renderSafeLinkedText(focusedPost.text)}
              </div>
            )}

            <MediaGrid
              media={focusedPost.media}
              onOpenImage={(photos, index) => setLightbox({ photos, index })}
            />

            {songByMessageId.has(focusedPost.messageId) && (() => {
              const song = songByMessageId.get(focusedPost.messageId)!;
              return (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
                  <Music className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                  <span className="font-semibold">Учасник сезону:</span>
                  {song.countryCode && song.countryCode !== 'XX' && (
                    <CountryFlag code={song.countryCode} size="sm" />
                  )}
                  <span>
                    {song.countryNameUk && `${song.countryNameUk} — `}
                    <strong>{song.artist}</strong> · «{song.songTitle}»
                  </span>
                </div>
              );
            })()}

            {focusedPost.links.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-2">
                {focusedPost.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs max-w-full"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate max-w-[260px]">{link.label}</span>
                  </a>
                ))}
              </div>
            )}

            {(prevPost || nextPost) && (
              <div className="pt-4 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {prevPost ? (
                  <button
                    type="button"
                    onClick={() => openSinglePost(prevPost.id)}
                    className="min-btn-secondary flex items-center gap-2.5 px-3.5 py-2.5 text-left cursor-pointer min-w-0"
                  >
                    <ChevronLeft className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Попередня
                      </div>
                      <div className="text-xs font-bold text-[var(--ink)] truncate">
                        {getPostPreview(prevPost).headline}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="hidden sm:block" />
                )}
                {nextPost && (
                  <button
                    type="button"
                    onClick={() => openSinglePost(nextPost.id)}
                    className="min-btn-secondary flex items-center justify-end gap-2.5 px-3.5 py-2.5 text-right cursor-pointer min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Наступна
                      </div>
                      <div className="text-xs font-bold text-[var(--ink)] truncate">
                        {getPostPreview(nextPost).headline}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  </button>
                )}
              </div>
            )}
          </article>
        )}

        {lightbox && (
          <PhotoLightbox
            photos={lightbox.photos}
            index={lightbox.index}
            onChangeIndex={(next) =>
              setLightbox((prev) => (prev ? { ...prev, index: next } : null))
            }
            onClose={() => setLightbox(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sticky Live Broadcast Control Column */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="min-card p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--accent)]">
                <span className="inline-flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  <span>Пряма трансляція</span>
                </span>
                <span className="font-tabular text-[11px] text-[var(--ink-muted)]">
                  {statusText} · {secondsLeft} с
                </span>
              </div>

              <div className="flex items-center gap-3">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="На головну"
                    title="На головну"
                  >
                    <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
                  </button>
                )}
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] leading-tight">
                  Новини
                </h1>
              </div>

              {telegramStatus.channelTitle && (
                <div className="text-xs text-[var(--ink-secondary)] flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--ink)]">
                    {telegramStatus.channelTitle}
                  </span>
                  {telegramStatus.channelUsername && (
                    <>
                      <span className="text-[var(--ink-muted)]">·</span>
                      <a
                        href={`https://t.me/${telegramStatus.channelUsername}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                      >
                        <span>@{telegramStatus.channelUsername}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </div>
              )}

              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Свіжі новини, фотографії, відео та заявки учасників автоматично з’являються тут щохвилини.
              </p>
            </div>

            {/* Live sync progress bar */}
            <div className="space-y-2">
              <div className="h-1 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-500"
                  style={{ width: `${syncProgressPct}%` }}
                />
              </div>
              <button
                type="button"
                disabled={telegramSyncing}
                onClick={handleManualSync}
                className="min-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${telegramSyncing ? 'animate-spin' : ''}`} />
                <span>{telegramSyncing ? 'Синхронізація...' : 'Оновити стрічку зараз'}</span>
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук у дописах..."
                className="min-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            {/* Media Filter Controls */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--border)]">
              <div className="text-[11px] font-semibold text-[var(--ink-muted)] pb-1">
                Формат медіа
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Усі', count: counts.all, Icon: Radio },
                    { id: 'photo', label: 'Фото', count: counts.photo, Icon: ImageIcon },
                    { id: 'video', label: 'Відео', count: counts.video, Icon: Film },
                    { id: 'audio', label: 'Аудіо', count: counts.audio, Icon: Music },
                    { id: 'links', label: 'Лінк', count: counts.links, Icon: Link2 },
                  ] as const
                ).map(({ id, label, count, Icon }) => {
                  const active = filter === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-xl cursor-pointer transition-colors border ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] font-semibold'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="font-tabular text-[11px] opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active /new Design preview card */}
          {telegramDesign?.active && (
            <div className="min-card p-4 flex items-center gap-3">
              <img
                src={telegramDesign.imageUrl}
                alt="Активне оформлення стрічки"
                className="w-12 h-12 rounded-xl object-cover border border-[var(--border)] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[var(--ink)] truncate">
                  Оформлення сезону #{telegramDesign.version}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {telegramDesign.palette.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Right Live Stream Content */}
        <section className="lg:col-span-8 min-w-0 space-y-4">
          {telegramLoading ? (
            <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
              Підключення до Новин...
            </div>
          ) : !telegramStatus.configured && telegramPosts.length === 0 ? (
            <div className="min-card p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-3">
                <Terminal className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                    Стрічка новин ще не підключена
                  </h2>
                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                    {telegramStatus.lastSyncMessage ||
                      'Стрічка показує лише реальні дописи з підключеного каналу — без тестових записів.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
                  <div className="font-mono font-semibold text-[var(--ink)]">TELEGRAM_BOT_TOKEN</div>
                  <p className="text-[var(--ink-muted)]">
                    Токен бота від @BotFather (зберігається лише на сервері).
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
                  <div className="font-mono font-semibold text-[var(--ink)]">TELEGRAM_CHANNEL_ID</div>
                  <p className="text-[var(--ink-muted)]">
                    Публічний @username каналу або числовий ID (-100...).
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
                  <div className="font-mono font-semibold text-[var(--ink)]">
                    TELEGRAM_ADMIN_USER_ID
                  </div>
                  <p className="text-[var(--ink-muted)]">
                    Ваш Telegram user ID для керування оформленням.
                  </p>
                </div>
              </div>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="min-card p-8 sm:p-10 text-center space-y-4">
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-[var(--ink)]">
                  {telegramPosts.length === 0
                    ? `Стрічка «${telegramStatus.channelTitle || 'Новини'}» підключена — очікуємо пости`
                    : 'За вибраним фільтром дописів не знайдено'}
                </p>
                <p className="text-xs text-[var(--ink-muted)] max-w-xl mx-auto leading-relaxed">
                  {telegramPosts.length === 0
                    ? 'Нові публікації в каналі з’являться тут автоматично протягом хвилини, або імпортуйте історію через розділ адміністрування.'
                    : 'Спробуйте змінити пошуковий запит або перемкнути фільтр медіа.'}
                </p>
              </div>
              {telegramPosts.length === 0 && telegramStatus.channelUsername && (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <a
                    href={`https://t.me/${telegramStatus.channelUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                  >
                    <span>Відкрити @{telegramStatus.channelUsername}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => {
                const preview = getPostPreview(post);
                const firstPhoto = post.media.find((m) => m.type === 'photo');
                const photosCount = post.media.filter((m) => m.type === 'photo').length;
                const videosCount = post.media.filter(
                  (m) => m.type === 'video' || m.type === 'animation'
                ).length;
                const audiosCount = post.media.filter((m) => m.type === 'audio').length;
                const docsCount = post.media.filter((m) => m.type === 'document').length;

                return (
                  <article
                    key={post.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openSinglePost(post.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openSinglePost(post.id);
                      }
                    }}
                    className="min-card sv-glass-hover p-4 sm:p-5 space-y-3 cursor-pointer group transition-all"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] border-b border-[var(--border)] pb-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="font-display font-bold text-[var(--ink)]">
                          {telegramStatus.channelTitle || 'Новини'}
                        </span>
                        <span>·</span>
                        <time className="font-tabular" dateTime={post.publishedAt}>
                          {formatPostDate(post.publishedAt)}
                        </time>
                        {post.editedAt && (
                          <>
                            <span>·</span>
                            <span className="italic">оновлено</span>
                          </>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-3 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            copyShareLink(
                              { post: post.id },
                              preview.headline.slice(0, 40) || 'новину',
                              notify
                            )
                          }
                          className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--accent)] font-semibold whitespace-nowrap cursor-pointer"
                          title="Скопіювати пряме посилання на цю новину"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Поділитися</span>
                        </button>
                        {post.postUrl && (
                          <a
                            href={post.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline font-semibold whitespace-nowrap shrink-0"
                          >
                            <span>Telegram</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h2 className="text-[15px] sm:text-base font-extrabold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug line-clamp-2">
                          {preview.headline}
                        </h2>
                        {preview.body && (
                          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed line-clamp-3">
                            {preview.body}
                          </p>
                        )}
                      </div>

                      {firstPhoto && (
                        <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface-muted)] shrink-0">
                          <img
                            src={firstPhoto.thumbProxyUrl || firstPhoto.proxyUrl}
                            alt={firstPhoto.fileName || 'Фото новини'}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {photosCount > 1 && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-tabular font-bold">
                              +{photosCount - 1}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {songByMessageId.has(post.messageId) && (() => {
                      const song = songByMessageId.get(post.messageId)!;
                      return (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink)]">
                          <Music className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                          {song.countryCode && song.countryCode !== 'XX' && (
                            <CountryFlag code={song.countryCode} size="sm" />
                          )}
                          <span className="truncate">
                            {song.countryNameUk && `${song.countryNameUk} — `}
                            <strong>{song.artist}</strong> · «{song.songTitle}»
                          </span>
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--ink-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        {photosCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-[var(--accent)]" />
                            <span>{photosCount} фото</span>
                          </span>
                        )}
                        {videosCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Film className="w-3 h-3 text-[var(--accent)]" />
                            <span>{videosCount} відео</span>
                          </span>
                        )}
                        {audiosCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Music className="w-3 h-3 text-[var(--accent)]" />
                            <span>{audiosCount} аудіо</span>
                          </span>
                        )}
                        {docsCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Download className="w-3 h-3 text-[var(--accent)]" />
                            <span>{docsCount} файл</span>
                          </span>
                        )}
                        {post.links.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="w-3 h-3 text-[var(--accent)]" />
                            <span>{post.links.length} лінк</span>
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 font-bold text-[var(--accent)] group-hover:translate-x-0.5 transition-transform ml-auto">
                        <span>Читати повністю</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Lightbox for photos */}
      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onChangeIndex={(next) =>
            setLightbox((prev) => (prev ? { ...prev, index: next } : null))
          }
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
