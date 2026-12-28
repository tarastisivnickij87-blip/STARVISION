import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Music,
  Radio,
  RefreshCw,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { TelegramMediaItem, TelegramPost } from '../../lib/telegramClient';
import { sanitizeSafeUrl } from '../../shared/scoring';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

type FeedFilter = 'all' | 'photo' | 'video' | 'audio' | 'links';

interface TelegramFeedViewProps {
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

function MediaGrid({
  media,
  onOpenImage,
}: {
  media: TelegramMediaItem[];
  onOpenImage: (url: string, alt: string) => void;
}) {
  if (!media.length) return null;

  const photos = media.filter((m) => m.type === 'photo');
  const videos = media.filter((m) => m.type === 'video' || m.type === 'animation');
  const audios = media.filter((m) => m.type === 'audio');
  const docs = media.filter((m) => m.type === 'document');

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            photos.length === 1
              ? 'grid-cols-1'
              : photos.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {photos.map((img) => (
            <button
              key={img.fileId}
              type="button"
              onClick={() => onOpenImage(img.proxyUrl, img.fileName || 'Фото з Telegram')}
              className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] cursor-zoom-in block w-full"
            >
              <img
                src={img.proxyUrl}
                alt={img.fileName || 'Медіа з каналу Telegram'}
                loading="lazy"
                className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                  photos.length === 1 ? 'max-h-[480px]' : 'h-48 sm:h-56'
                }`}
              />
            </button>
          ))}
        </div>
      )}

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
                : audio.title || audio.performer || audio.fileName || 'Аудіотрек із Telegram';
            return (
              <div
                key={audio.fileId}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)] min-w-0">
                  <Music className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">{label}</span>
                </div>
                <audio
                  controls
                  preload="metadata"
                  src={audio.proxyUrl}
                  className="w-full h-9"
                />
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

export function TelegramFeedView({ notify }: TelegramFeedViewProps) {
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
  const [lightbox, setLightbox] = useState<{ url: string; alt: string } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox]);

  const songByMessageId = useMemo(() => {
    const map = new Map<number, (typeof telegramSongs)[number]>();
    telegramSongs.forEach((s) => map.set(s.messageId, s));
    return map;
  }, [telegramSongs]);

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

  const handleManualSync = async () => {
    try {
      const res = await refreshTelegramFeed(true);
      if (res.ok) {
        notify('success', 'Стрічку оновлено', res.message || 'Дані синхронізовано з Telegram.');
      } else {
        notify('info', 'Стан синхронізації', res.message || 'Перевірте налаштування Telegram-бота.');
      }
    } catch (err) {
      notify(
        'error',
        'Помилка синхронізації',
        err instanceof Error ? err.message : 'Не вдалося оновити стрічку Telegram.'
      );
    }
  };

  const statusText = (() => {
    switch (telegramStatus.lastSyncStatus) {
      case 'ok':
        return 'Підключено';
      case 'rate_limited':
        return 'Пауза ліміту Telegram';
      case 'error':
        return 'Помилка синхронізації';
      case 'unreachable':
        return 'Backend не підключено';
      default:
        return 'Очікує налаштування';
    }
  })();

  return (
    <div className="space-y-8 pb-16 sv-view-enter">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-2">
            <Radio className="w-3.5 h-3.5" />
            <span>Пряма трансляція каналу Telegram</span>
            {telegramStatus.channelUsername && (
              <>
                <span className="text-[var(--ink-muted)]">·</span>
                <a
                  href={`https://t.me/${telegramStatus.channelUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline text-[var(--ink-secondary)]"
                >
                  @{telegramStatus.channelUsername}
                </a>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
            {telegramStatus.channelTitle || 'Жива стрічка'}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
            Усі публікації, фото, відео, альбоми та посилання синхронізуються напряму з Telegram Bot API кожні 60 секунд без перезавантаження сторінки.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-xs text-[var(--ink-muted)] font-tabular">
            <span>{statusText}</span>
            <span> · </span>
            <span>Оновлення через {secondsLeft} с</span>
          </div>
          <button
            type="button"
            disabled={telegramSyncing}
            onClick={handleManualSync}
            className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${telegramSyncing ? 'animate-spin' : ''}`} />
            <span>{telegramSyncing ? 'Оновлення...' : 'Оновити зараз'}</span>
          </button>
        </div>
      </div>

      {/* Active /new Design indicator banner */}
      {telegramDesign?.active && (
        <div className="min-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={telegramDesign.imageUrl}
              alt="Активний дизайн Telegram"
              className="w-14 h-14 rounded-2xl object-cover border border-[var(--border)] shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[var(--ink)]">
                Активний дизайн v{telegramDesign.version} з Telegram
              </div>
              <p className="text-xs text-[var(--ink-muted)] truncate">
                {telegramDesign.caption || 'Палітру автоматично витягнуто із зображення адміністратора.'}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                {telegramDesign.palette.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="w-4 h-4 rounded-full border border-black/15"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-tabular text-[var(--ink-muted)] shrink-0">
            {formatPostDate(telegramDesign.updatedAt)}
          </span>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'Усі', Icon: Radio },
              { id: 'photo', label: 'Фото', Icon: ImageIcon },
              { id: 'video', label: 'Відео', Icon: Film },
              { id: 'audio', label: 'Аудіо', Icon: Music },
              { id: 'links', label: 'Посилання', Icon: Link2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-xl cursor-pointer transition-colors ${
                  active ? 'min-btn-primary' : 'min-btn-secondary'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук у публікаціях..."
            className="min-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Content */}
      {telegramLoading ? (
        <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
          Підключення до каналу Telegram...
        </div>
      ) : !telegramStatus.configured && telegramPosts.length === 0 ? (
        <div className="min-card p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <Terminal className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                Канал Telegram ще не підключено
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                {telegramStatus.lastSyncMessage ||
                  'Стрічка показує лише реальні дописи з вашого Telegram-каналу — без тестових чи фейкових записів.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
              <div className="font-mono font-semibold text-[var(--ink)]">TELEGRAM_BOT_TOKEN</div>
              <p className="text-[var(--ink-muted)]">
                Токен бота від @BotFather (зберігається лише на сервері, ніколи у frontend).
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
              <div className="font-mono font-semibold text-[var(--ink)]">TELEGRAM_CHANNEL_ID</div>
              <p className="text-[var(--ink-muted)]">
                Публічний @username каналу або числовий ID (-100...). Бот має бути адміністратором каналу.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-1">
              <div className="font-mono font-semibold text-[var(--ink)]">TELEGRAM_ADMIN_USER_ID</div>
              <p className="text-[var(--ink-muted)]">
                Ваш Telegram user ID для команди /new Design (інші користувачі відхиляються).
              </p>
            </div>
          </div>

          <p className="text-xs text-[var(--ink-muted)]">
            Після додавання цих змінних середовища на сервері та перезапуску публікації з каналу почнуть автоматично з’являтися тут кожні 60 секунд.
          </p>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="min-card p-8 sm:p-10 text-center space-y-4">
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-[var(--ink)]">
              {telegramPosts.length === 0
                ? `Канал «${telegramStatus.channelTitle || 'Telegram'}» підключено — очікуємо пости`
                : 'За вибраним фільтром дописів не знайдено'}
            </p>
            <p className="text-xs text-[var(--ink-muted)] max-w-xl mx-auto leading-relaxed">
              {telegramPosts.length === 0
                ? 'Telegram Bot API передає нові дописи після підключення бота. Опублікуйте новий пост у каналі (з’явиться протягом 60 с), перешліть старі пости боту з адмін-акаунта або завантажте result.json в адмінці для всіх сезонів STARVISION 01–09.'
                : 'Спробуйте змінити пошуковий запит або перемкнути фільтр.'}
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
        <div className="space-y-5">
          {filteredPosts.map((post, idx) => (
            <article
              key={post.id}
              className="min-card sv-glass-hover sv-feed-item p-5 sm:p-6 space-y-4"
              style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] border-b border-[var(--border)] pb-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display font-bold text-[var(--ink)]">
                    {telegramStatus.channelTitle || 'Telegram'}
                  </span>
                  {post.channelUsername && (
                    <span className="font-mono">@{post.channelUsername}</span>
                  )}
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

                {post.postUrl && (
                  <a
                    href={post.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline font-semibold"
                  >
                    <span>Відкрити в Telegram</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {post.text && (
                <div className="text-sm sm:text-[15px] text-[var(--ink)] leading-relaxed whitespace-pre-wrap break-words">
                  {renderSafeLinkedText(post.text)}
                </div>
              )}

              <MediaGrid
                media={post.media}
                onOpenImage={(url, alt) => setLightbox({ url, alt })}
              />

              {songByMessageId.has(post.messageId) && (() => {
                const song = songByMessageId.get(post.messageId)!;
                return (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2 text-xs text-[var(--ink)]">
                    <Music className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span className="font-semibold">Розпізнано пісню:</span>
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

              {post.links.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {post.links.map((link) => (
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
            </article>
          ))}
        </div>
      )}

      {/* Lightbox for Telegram photos */}
      {lightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightbox(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Перегляд зображення"
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Закрити"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightbox.url}
              alt={lightbox.alt}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl object-contain"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
